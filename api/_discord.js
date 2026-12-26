// Conversa com o Discord pelo token do bot, que fica só nas variáveis do Vercel.
import { createHmac, createPublicKey, timingSafeEqual, verify } from 'node:crypto';

export const APP = '1585752587347562559';
const API = 'https://discord.com/api/v10', HOUR = 3_600_000;
export const token = () => process.env.DISCORD_TOKEN?.trim();
export async function discord(route, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${route}`, { method, headers: { Authorization: `Bot ${token()}`, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Object.assign(new Error(`Discord ${res.status}`), { status: res.status });
  return res.json();
}
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });
// Guarda respostas por um tempo, para a TV cheia não estourar o limite do Discord.
export async function cached(map, key, time, make) {
  const hit = map.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await make();
  if (map.size > 500) map.clear();
  map.set(key, { value, until: Date.now() + time });
  return value;
}
// Call onde a atividade está aberta de verdade: { guild, pessoas }. null: não existe.
const places = new Map();
export const place = (instance) => cached(places, instance, 60_000, async () => {
  const x = await discord(`/applications/${APP}/activity-instances/${instance}`);
  return x.location?.guild_id ? { guild: x.location.guild_id, pessoas: Math.max(1, x.users?.length ?? 1) } : null;
});
export const VALID = /^[\w-]{8,120}$/;
// O bot põe este botão nos cortes dos servidores que entraram no feed. O número é a contagem de curtidas.
export const LIKE = 'feed:curtir';
export const heart = (m) => (m.components ?? []).flatMap((r) => r.components ?? []).find((c) => c.custom_id === LIKE);
export const likesOf = (m) => Math.max(0, Number.parseInt(heart(m)?.label, 10) || 0);
// Endereço assinado: a página só abre os arquivos que este site listou, e por pouco tempo.
const sign = (s) => createHmac('sha256', `tv:${token()}`).update(s).digest('base64url').slice(0, 32);
// Corte assinado: só dá para curtir ou denunciar o que este site listou.
export const seal = (channel, message) => `${channel}.${message}.${sign(`corte:${channel}.${message}`)}`;
export function open(raw) {
  const [channel, message] = String(raw ?? '').split('.'), good = Buffer.from(seal(channel, message)), mine = Buffer.from(String(raw ?? ''));
  return /^\d+$/.test(channel) && /^\d+$/.test(message ?? '') && mine.length === good.length && timingSafeEqual(mine, good) ? { channel, message } : null;
}
export function pack(url, now = Date.now()) {
  const until = (Math.floor(now / HOUR) + 7) * HOUR, u = Buffer.from(url).toString('base64url');
  return `/api/video?u=${u}&e=${until}&s=${sign(`${u}.${until}`)}`;
}
export function unpack(q, now = Date.now()) {
  const u = q.get('u') ?? '', e = q.get('e') ?? '', s = Buffer.from(q.get('s') ?? ''), good = Buffer.from(sign(`${u}.${e}`));
  if (s.length !== good.length || !timingSafeEqual(s, good) || !(Number(e) > now)) return null;
  const url = new URL(Buffer.from(u, 'base64url').toString());
  return url.protocol === 'https:' && ['cdn.discordapp.com', 'media.discordapp.net'].includes(url.hostname) && url.pathname.startsWith('/attachments/') ? url.href : null;
}

// Quem fez o pedido, assinado pelo Discord (Autenticação de proxy, no portal). null: veio sem assinatura válida.
let key;
const lock = async () => (key ??= createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from((await discord('/applications/@me')).verify_key, 'hex')]), format: 'der', type: 'spki' }));
export async function signedUser(request, now = Date.now()) {
  const raw = request.headers.get('x-discord-proxy-payload'), signed = request.headers.get('x-signature-ed25519'), when = request.headers.get('x-signature-timestamp') ?? '';
  if (!raw || !signed || raw.length > 4000 || signed.length > 200) return null;
  try {
    const body = Buffer.from(raw, 'base64'), mark = Buffer.from(signed, /^[\da-f]{128}$/i.test(signed) ? 'hex' : 'base64'), k = await lock();
    // A documentação mostra a assinatura sobre o conteúdo; alguns pedidos trazem a hora na frente.
    if (![body, Buffer.concat([Buffer.from(when), body]), Buffer.from(raw), Buffer.from(when + raw)].some((x) => verify(null, x, k, mark))) return null;
    const p = JSON.parse(body), ends = typeof p.expires_at === 'number' ? p.expires_at * (p.expires_at < 1e12 ? 1000 : 1) : Date.parse(p.expires_at);
    return String(p.application_id ?? APP) === APP && /^\d+$/.test(String(p.user_id)) && !(ends < now) ? { user: String(p.user_id), guild: p.guild_id ? String(p.guild_id) : null } : null;
  } catch (e) { console.error('Assinatura:', e.message); return null; }
}
