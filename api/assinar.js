// Venda da key: gera o Pix na conta do dono e, quando ele cai, mostra a key. Quem libera o servidor é o bot, com /ativar.
import { randomUUID } from 'node:crypto';
import { getCache } from '@vercel/functions';
import { keyOf, readTicket, ticket, unwrap } from './_caixa.js';
import { json, token } from './_discord.js';

const MP = 'https://api.mercadopago.com/v1/payments', HOUR = 3_600_000, HOLD = 30 * 60_000;
const store = () => getCache({ namespace: 'vortcy-caixa' });
let kept = null; // última conta que este processo recebeu
const tries = new Map();

// O bot manda a conta cifrada. Aqui ela só fica na memória, vale 1 hora e nunca sai para a página.
export async function box() {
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

const EMAIL = /^[a-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/;
async function charge(conta, meses, cara, email) {
  const cents = (cara ? conta.cara : conta.preco) * meses, pedido = ticket(token(), { meses, cents, cara }), vence = Date.now() + HOLD;
  const ask = (payer) => pay(conta.chave, '', {
    method: 'POST', headers: { 'x-idempotency-key': randomUUID() },
    body: JSON.stringify({
      transaction_amount: cents / 100, description: `Key do Vortcy: ${meses * 30} dias${cara ? ', com a sua cara' : ''}`, payment_method_id: 'pix', external_reference: pedido,
      date_of_expiration: new Date(vence - 3 * HOUR).toISOString().replace('Z', '-03:00'), payer: { email: payer }, metadata: { email },
    }),
  });
  // O Mercado Pago recusa o e-mail do próprio vendedor, entre outros. O contato segue junto do pedido, e a venda não para.
  const p = await ask(email).catch((e) => { if (!/Mercado Pago 4\d\d/.test(e.message) || /40[13]:/.test(e.message)) throw e; return ask(`cliente.${pedido.split('-')[3]}@example.com`); });
  const t = p.point_of_interaction?.transaction_data;
  if (!p.id || !t?.qr_code) throw new Error('Mercado Pago não devolveu o Pix');
  return { id: String(p.id), pedido, cents, meses, cara, vence, codigo: t.qr_code, qr: t.qr_code_base64 ?? '' };
}
// A key só sai daqui com o pagamento aprovado, no valor certo e deste pedido.
async function look(conta, id, pedido, t) {
  const p = await pay(conta.chave, `/${encodeURIComponent(id)}`);
  if (p.external_reference !== pedido) return { status: 'fora' };
  if (p.status !== 'approved' || Math.round(Number(p.transaction_amount) * 100) < t.cents) return { status: p.status === 'approved' ? 'pending' : p.status };
  return { status: 'approved', key: keyOf(token(), pedido), meses: t.meses, cara: Boolean(t.cara), ...(conta.correio && { correio: true }) };
}

export async function GET(request) {
  if (!token()) return json({ ligado: false });
  const q = new URL(request.url).searchParams, conta = await box();
  try {
    if (q.has('pix')) {
      const id = q.get('pix'), pedido = q.get('pedido'), t = readTicket(token(), pedido);
      if (!/^\d{4,20}$/.test(id) || !t) return json({ erro: 'fora' }, 400);
      return json(conta ? await look(conta, id, pedido, t) : { status: 'pending' });
    }
    return json({ ligado: Boolean(conta), ...(conta && { preco: conta.preco, cara: conta.cara ?? 0, meses: conta.meses }) });
  } catch (e) { console.error('Assinar:', e.message); return json({ erro: 'Não consegui conferir agora. Tente de novo em um minuto.' }, 502); }
}

export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const b = await request.json().catch(() => null);
  if (b?.caixa) return receive(b.caixa);
  const conta = await box(), meses = Number(b?.meses), cara = b?.tipo === 'cara';
  if (!conta) return json({ erro: 'A venda está fechada agora. Tente de novo mais tarde.' }, 503);
  if (cara && !conta.cara) return json({ erro: 'Essa key ainda não está à venda.' }, 400);
  if (!conta.meses.includes(meses)) return json({ erro: 'Escolha por quanto tempo.' }, 400);
  const email = String(b?.email ?? '').trim().toLowerCase();
  if (email.length > 100 || !EMAIL.test(email)) return json({ erro: 'Escreva o seu e-mail completo, como voce@gmail.com.' }, 400);
  if (!pace(`p:${request.headers.get('x-real-ip') ?? ''}`, 8)) return json({ erro: 'Muitos pedidos seguidos. Espere alguns minutos.' }, 429);
  try {
    return json(await charge(conta, meses, cara, email));
  } catch (e) { console.error('Assinar:', e.message); return json({ erro: 'Não consegui gerar o Pix agora. Tente de novo em um minuto.' }, 502); }
}
