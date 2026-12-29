// Fala com o bot, que fica em outra máquina e não aceita visita. O pedido fica na memória do site e o sino toca:
// o site edita uma mensagem fixa na DM do dono, o bot vê a edição, busca o pedido e devolve a resposta. Tudo cifrado.
import { randomBytes } from 'node:crypto';
import { getCache } from '@vercel/functions';
import { unwrap, wrap } from './_caixa.js';
import { discord, token } from './_discord.js';
import { counts } from './_toques.js';

const store = () => getCache({ namespace: 'vortcy-linha' }), ID = /^[\w-]{20,40}$/;
const here = new Map(); // o mesmo processo costuma atender os dois lados: mais rápido do que a memória dividida
export const BELL = '🌐 **Ligação do site com o bot.** Não apague: é por aqui que o vortcy.tech fala comigo. Pode silenciar.';
const put = async (k, v, ttl) => { if (here.size > 400) here.clear(); here.set(k, { v, until: Date.now() + ttl * 1000 }); await store().set(k, v, { ttl }); };
const get = async (k) => { const h = here.get(k); return h && h.until > Date.now() ? h.v : await store().get(k).catch(() => null); };
const drop = async (k) => { here.delete(k); await store().delete(k).catch(() => {}); };
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

// Recados do bot: onde está o sino, buscar um pedido e entregar a resposta.
export async function fromBot(raw) {
  const d = token() && typeof raw === 'string' && raw.length < 400_000 ? unwrap(token(), raw) : null;
  if (!d || !(Math.abs(Date.now() - d.em) < 2 * 60_000)) return null;
  if (d.tipo === 'sino' && /^\d+$/.test(d.canal) && /^\d+$/.test(d.mensagem)) { await put('sino', { canal: d.canal, mensagem: d.mensagem }, 25 * 60); return { ok: true, toques: await counts().catch(() => ({})) }; }
  if (!ID.test(d.id ?? '')) return null;
  if (d.tipo === 'pegar') { const caixa = await get(`p:${d.id}`); if (caixa) await drop(`p:${d.id}`); return { caixa: caixa ?? null }; }
  if (d.tipo === 'resposta') { await put(`r:${d.id}`, wrap(token(), { u: d.u, dados: d.dados }), 10 * 60); return { ok: true }; }
  return null;
}
export const linked = async () => Boolean(await get('sino'));
// Espera a resposta. A que é de outra pessoa não existe para quem perguntou.
export async function answerOf(id, user, ms = 20_000) {
  if (!ID.test(id ?? '')) return { erro: 'fora' };
  for (const end = Date.now() + ms; ;) {
    const d = await get(`r:${id}`), x = d && unwrap(token(), d);
    if (x) return x.u === user ? x.dados : { erro: 'fora' };
    if (Date.now() >= end) return { espera: id };
    await rest(350);
  }
}
export async function askBot(user, body, ms) {
  const bell = await get('sino'), id = randomBytes(18).toString('base64url');
  if (!bell) return { erro: 'O bot está reiniciando. Tente de novo em um minuto.' };
  await put(`p:${id}`, wrap(token(), { ...body, tipo: 'pedido', id, u: user, em: Date.now() }), 90);
  try { await discord(`/channels/${bell.canal}/messages/${bell.mensagem}`, { method: 'PATCH', body: { content: `${BELL}\n-# \`${id}\`` } }, 3); } catch (e) {
    console.error('Sino:', e.message);
    if (e.status === 404) await drop('sino');
    return { erro: 'Não consegui falar com o bot agora. Tente de novo em um minuto.' };
  }
  return answerOf(id, user, ms);
}
