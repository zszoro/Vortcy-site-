// Conta do cliente no site: entra com o Discord e fala com o bot. O site só garante quem é a pessoa.
// O que ela pode fazer em cada servidor, quem confere é o bot.
import { getCache } from '@vercel/functions';
import { unwrap, wrap } from './_caixa.js';
import { APP, cached, discord, json, token } from './_discord.js';
import { answerOf, askBot, orderNews, shelf, SHOP, sold } from './_linha.js';

const DAY = 86_400_000, LIFE = 30 * DAY, COOKIE = '__Host-vortcy', BACK = 'https://vortcy.tech/conta';
const app = new Map(), tries = new Map(), used = () => getCache({ namespace: 'vortcy-entradas' });
const ID = /^\d{15,22}$/, HASH = /^(?:a_)?[0-9a-f]{32}$/;

function session(request) {
  const raw = (request.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1), d = raw && unwrap(token(), decodeURIComponent(raw));
  return d?.tipo === 'sessao' && ID.test(d.u ?? '') && Date.now() - d.em < LIFE ? d : null;
}
const cookie = (value, age) => `${COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const who = (d) => ({ id: d.u, nome: d.n, foto: HASH.test(d.a ?? '') ? `https://cdn.discordapp.com/avatars/${d.u}/${d.a}.webp?size=96` : 'https://cdn.discordapp.com/embed/avatars/0.png' });
function open({ u, n, a }) {
  const d = { tipo: 'sessao', u, n: String(n ?? '').slice(0, 60), a: HASH.test(a ?? '') ? a : '', em: Date.now() }, res = json({ eu: who(d) });
  res.headers.set('set-cookie', cookie(wrap(token(), d), LIFE / 1000));
  return res;
}
function pace(k, most, time) {
  const now = Date.now(), list = (tries.get(k) ?? []).filter((t) => now - t < time);
  if (tries.size > 3000) tries.clear();
  tries.set(k, [...list, now]);
  return list.length < most;
}
// O botão do Discord só aparece quando o endereço de volta está cadastrado no portal. Até lá, a entrada é pelo link do /assinar.
const door = () => cached(app, 'volta', 60_000, async () => ((await discord('/applications/@me')).redirect_uris ?? []).includes(BACK)).catch(() => false);
// O token do Discord só serve se foi dado para este bot. Sem isso, outro site poderia entrar com o token que recebeu.
async function byDiscord(raw) {
  if (typeof raw !== 'string' || !/^[\w.-]{10,300}$/.test(raw)) return null;
  const res = await fetch('https://discord.com/api/v10/oauth2/@me', { headers: { authorization: `Bearer ${raw}` }, signal: AbortSignal.timeout(8000) }), d = res.ok ? await res.json() : null;
  return d?.application?.id === APP && ID.test(d.user?.id ?? '') ? { u: d.user.id, n: d.user.global_name ?? d.user.username, a: d.user.avatar } : null;
}
// Link que o bot dá no /assinar: 10 minutos, uma vez.
const read = (raw) => { const d = typeof raw === 'string' && raw.length < 1000 ? unwrap(token(), raw) : null; return d?.tipo === 'entrar' && ID.test(d.u ?? '') && Date.now() - d.em < 10 * 60_000 && Date.now() - d.em > -60_000 ? d : null; };
async function byLink(raw) {
  const d = read(raw);
  if (!d || await used().get(d.x).catch(() => null)) return null;
  await used().set(d.x, 1, { ttl: 900 });
  return d;
}

export async function GET(request) {
  if (!token()) return json({ eu: null, discord: false });
  const me = session(request), q = new URL(request.url).searchParams;
  if (q.has('resposta')) return me ? json(await answerOf(q.get('resposta'), me.u)) : json({ erro: 'Entre de novo.', sair: true }, 401);
  if (q.has('pedido')) return me ? json(await orderNews(q.get('pedido'), me.u)) : json({ erro: 'Entre de novo.', sair: true }, 401);
  if (q.has('loja')) {
    if (!pace(`v:${request.headers.get('x-real-ip') ?? ''}`, 40, 60_000)) return json({ erro: 'Muitas visitas seguidas. Espere um minuto.' }, 429);
    const [loja, discord] = await Promise.all([shelf(q.get('loja')).catch((e) => { console.error('Vitrine:', e.message); return { erro: 'Não consegui abrir a loja agora. Tente de novo em um minuto.' }; }), door()]);
    return json({ eu: me && who(me), discord, app: APP, volta: BACK, loja }, loja.fora ? 404 : 200);
  }
  return json({ eu: me && who(me), discord: await door(), app: APP, volta: BACK });
}

const ACTS = {
  eu: () => ({}), teste: () => ({}), comecar: (b) => ({ g: b.g }), ativar: (b) => ({ g: b.g, key: String(b.key ?? '').slice(0, 60) }),
  cara: (b) => ({ g: b.g, ...(b.normal === true ? { normal: true } : { nome: text(b.nome, 40), bio: text(b.bio, 220), foto: b.foto, capa: b.capa }) }),
  ia: (b) => ({ g: b.g, texto: text(b.texto, 1500), botao: b.botao === undefined ? undefined : String(b.botao).slice(0, 80), ...(b.desfazer === true && { desfazer: true }) }),
};
const STEPS = ['meus', 'comprar', 'ver', 'pagar', 'desistir', 'gerar', 'conversar', 'voltar'];
ACTS.loja = (b) => ({ loja: SHOP.test(b.loja ?? '') ? b.loja : '', passo: STEPS.includes(b.passo) ? b.passo : '', produto: text(b.produto, 20), qtd: Number(b.qtd) || 1, pedido: text(b.pedido, 20), forma: text(b.forma, 40), moeda: text(b.moeda, 20), texto: text(b.texto, 1200) });
const text = (x, most) => (x === undefined ? undefined : String(x).slice(0, most));
const picture = (x) => x === undefined || x === null || (typeof x === 'string' && x.length <= 600_000 && x.startsWith('data:image/'));
export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  // Só esta página manda pedido em nome de quem está dentro.
  const from = request.headers.get('origin'), host = request.headers.get('host');
  if (!from || !URL.canParse(from) || new URL(from).host !== host) return json({ erro: 'fora' }, 403);
  const b = await request.json().catch(() => null), ip = request.headers.get('x-real-ip') ?? '';
  if (b?.sair) { const res = json({ eu: null }); res.headers.set('set-cookie', cookie('', 0)); return res; }
  if (b?.ver) { const d = read(b.ver); return d ? json({ quem: who(d) }) : json({ erro: 'Este link já venceu. Peça outro com /assinar, em Abrir no site.' }, 400); }
  if (b?.discord || b?.link) {
    if (!pace(`e:${ip}`, 12, 10 * 60_000)) return json({ erro: 'Muitas entradas seguidas. Espere alguns minutos.' }, 429);
    const d = await (b.link ? byLink(b.link) : byDiscord(b.discord)).catch((e) => { console.error('Entrada:', e.message); return null; });
    return d ? open(d) : json({ erro: b.link ? 'Este link já foi usado ou venceu. Peça outro com /assinar, em Abrir no site.' : 'O Discord não confirmou a sua conta. Tente entrar de novo.' }, 400);
  }
  const me = session(request);
  if (!me) return json({ erro: 'Entre de novo.', sair: true }, 401);
  if (!Object.hasOwn(ACTS, b?.acao ?? '')) return json({ erro: 'fora' }, 400);
  if (!picture(b.foto) || !picture(b.capa)) return json({ erro: 'A imagem ficou grande demais. Escolha outra.' }, 400);
  if (!pace(`p:${me.u}`, 30, 60_000)) return json({ erro: 'Muitos pedidos seguidos. Espere um minuto.' }, 429);
  try { const d = await askBot(me.u, { ...ACTS[b.acao](b), acao: b.acao }); if (b.acao === 'loja' && ['comprar', 'desistir'].includes(b.passo) && SHOP.test(b.loja ?? '')) await sold(b.loja); return json(d); } catch (e) { console.error('Conta:', e.message); return json({ erro: 'Não consegui falar com o bot agora. Tente de novo em um minuto.' }, 502); }
}
