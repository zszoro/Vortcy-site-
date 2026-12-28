// Assinatura pelo site: acha o servidor, gera o Pix na conta do dono e diz quando caiu. Quem libera é o bot, pelo extrato do Mercado Pago.
import { randomUUID } from 'node:crypto';
import { getCache } from '@vercel/functions';
import { readTicket, ticket, unwrap } from './_caixa.js';
import { APP, discord, json, token } from './_discord.js';

const MP = 'https://api.mercadopago.com/v1/payments', HOUR = 3_600_000, HOLD = 30 * 60_000, ID = /^\d{15,22}$/;
const store = () => getCache({ namespace: 'vortcy-caixa' });
let kept = null; // última conta que este processo recebeu
const tries = new Map(), open = new Map();

// O bot manda a conta cifrada. Aqui ela só fica na memória, vale 1 hora e nunca sai para a página.
async function box() {
  const read = (x) => { const d = x && unwrap(token(), x); return d && Date.now() - d.em < HOUR ? { x, d } : null; };
  const all = [read(kept), read(await store().get('conta').catch(() => null))].filter(Boolean).sort((a, b) => b.d.em - a.d.em);
  if (all[0]) kept = all[0].x;
  return all[0]?.d ?? null;
}
async function receive(x) {
  const d = typeof x === 'string' && x.length < 60_000 ? unwrap(token(), x) : null;
  if (typeof d?.chave !== 'string' || !(Math.abs(Date.now() - d.em) < 2 * 60_000)) return json({ erro: 'fora' }, 403);
  const now = await box();
  if (now && now.em > d.em) return json({ erro: 'velha' }, 409);
  kept = x;
  await store().set('conta', x, { ttl: HOUR / 1000 });
  return json({ ok: true });
}

// Aceita convite (link ou só o código) e o número do servidor.
export const codeOf = (raw) => { const s = String(raw ?? '').trim(); return ID.test(s) ? { id: s } : { convite: /^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([\w-]{2,40})\/?(?:\?\S*)?$/i.exec(s)?.[1] ?? /^[\w-]{2,40}$/.exec(s)?.[0] }; };
async function find(raw) {
  const { id, convite } = codeOf(raw);
  if (!id && !convite) return { erro: 'Cole o link de convite do servidor, como discord.gg/abc123.' };
  let guild = id;
  if (convite) {
    const inv = await discord(`/invites/${encodeURIComponent(convite)}`).catch((e) => { if (e.status === 404 || e.status === 400) return null; throw e; });
    if (!inv?.guild) return { erro: 'Esse convite não existe ou já venceu. Crie outro no Discord e cole aqui.' };
    guild = inv.guild.id;
  }
  const g = await discord(`/guilds/${guild}`).catch((e) => { if (e.status === 404 || e.status === 403) return null; throw e; });
  if (!g) return { fora: guild };
  return { servidor: { id: g.id, nome: g.name, icone: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.webp?size=128` : null } };
}

function pace(who, most) {
  const now = Date.now(), list = (tries.get(who) ?? []).filter((t) => now - t < 10 * 60_000);
  if (tries.size > 3000) tries.clear();
  tries.set(who, [...list, now]);
  return list.length < most;
}
async function pay(chave, route = '', init = {}) {
  const res = await fetch(MP + route, { ...init, headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json', ...init.headers }, signal: AbortSignal.timeout(20_000) });
  const p = await res.json().catch(() => null);
  if (!res.ok || !p) throw new Error(`Mercado Pago ${res.status}: ${p?.message ?? 'sem detalhes'}`);
  return p;
}
const paid = async (chave, pix) => { const p = await pay(chave, `/${encodeURIComponent(pix.id)}`); if (p.external_reference !== pix.pedido) return null; return p.status; };

async function charge(conta, servidor, meses, nome) {
  // O mesmo Pix vale para quem recarrega a página ou toca duas vezes.
  const slot = `pix:${servidor}:${meses}`, old = open.get(slot) ?? await store().get(slot).catch(() => null);
  if (old && old.vence - Date.now() > 5 * 60_000 && old.cents === conta.preco * meses && await paid(conta.chave, old).catch(() => null) === 'pending') return old;
  const cents = conta.preco * meses, pedido = ticket(token(), { servidor, meses, cents }), vence = Date.now() + HOLD;
  const p = await pay(conta.chave, '', {
    method: 'POST', headers: { 'x-idempotency-key': randomUUID() },
    body: JSON.stringify({
      transaction_amount: cents / 100, description: `Vortcy por ${meses} ${meses === 1 ? 'mês' : 'meses'}: ${nome}`.slice(0, 250), payment_method_id: 'pix', external_reference: pedido,
      date_of_expiration: new Date(vence - 3 * HOUR).toISOString().replace('Z', '-03:00'), payer: { email: `servidor.${servidor}@example.com` },
    }),
  });
  const t = p.point_of_interaction?.transaction_data;
  if (!p.id || !t?.qr_code) throw new Error('Mercado Pago não devolveu o Pix');
  const pix = { id: String(p.id), pedido, cents, meses, vence, codigo: t.qr_code, qr: t.qr_code_base64 ?? '' };
  if (open.size > 500) open.clear();
  open.set(slot, pix);
  await store().set(slot, pix, { ttl: HOLD / 1000 }).catch(() => {});
  return pix;
}

export async function GET(request) {
  if (!token()) return json({ ligado: false });
  const q = new URL(request.url).searchParams, conta = await box();
  try {
    if (q.has('pix')) {
      const pix = { id: q.get('pix'), pedido: q.get('pedido') };
      if (!/^\d{4,20}$/.test(pix.id) || !readTicket(token(), pix.pedido)) return json({ erro: 'fora' }, 400);
      if (!conta) return json({ status: 'pending' });
      return json({ status: await paid(conta.chave, pix) ?? 'fora' });
    }
    const base = { ligado: Boolean(conta), ...(conta && { preco: conta.preco, meses: conta.meses }) };
    if (!q.has('servidor')) return json(base);
    if (!pace(`v:${request.headers.get('x-real-ip') ?? ''}`, 30)) return json({ ...base, erro: 'Muitas buscas seguidas. Espere alguns minutos.' }, 429);
    const x = await find(q.get('servidor'));
    if (x.fora) return json({ ...base, adicionar: `https://discord.com/oauth2/authorize?client_id=${APP}&scope=bot+applications.commands&permissions=1409021242551&guild_id=${x.fora}` });
    if (x.servidor && conta?.cortesia.includes(x.servidor.id)) x.servidor.cortesia = true;
    return json({ ...base, ...x });
  } catch (e) { console.error('Assinar:', e.message); return json({ erro: 'Não consegui conferir agora. Tente de novo em um minuto.' }, 502); }
}

export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const b = await request.json().catch(() => null);
  if (b?.caixa) return receive(b.caixa);
  const conta = await box(), meses = Number(b?.meses), servidor = String(b?.servidor ?? '');
  if (!conta) return json({ erro: 'O pagamento pelo site está fora do ar. Use /assinar no seu servidor.' }, 503);
  if (!ID.test(servidor) || !conta.meses.includes(meses)) return json({ erro: 'Escolha o servidor e o tempo.' }, 400);
  if (!pace(`p:${request.headers.get('x-real-ip') ?? ''}`, 8)) return json({ erro: 'Muitos pedidos seguidos. Espere alguns minutos.' }, 429);
  try {
    const x = await find(servidor);
    if (!x.servidor) return json({ erro: 'O Vortcy não está nesse servidor.' }, 400);
    if (conta.cortesia.includes(servidor)) return json({ erro: 'Esse servidor usa o Vortcy de graça. Não precisa pagar.' }, 400);
    return json(await charge(conta, servidor, meses, x.servidor.nome));
  } catch (e) { console.error('Assinar:', e.message); return json({ erro: 'Não consegui gerar o Pix agora. Tente de novo em um minuto.' }, 502); }
}
