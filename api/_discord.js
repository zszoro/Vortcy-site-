// Conversa com o Discord pelo token do bot, que fica só nas variáveis do Vercel.
import { createHmac, createPublicKey, timingSafeEqual, verify } from 'node:crypto';

export const APP = '1585752587347562559';
const API = 'https://discord.com/api/v10', HOUR = 3_600_000;
export const token = () => process.env.DISCORD_TOKEN?.trim();
export async function discord(route, { method = 'GET', body } = {}, tries = 2) {
  const res = await fetch(`${API}${route}`, { method, headers: { Authorization: `Bot ${token()}`, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) });
  // Muita gente curtindo ao mesmo tempo: o Discord pede uma espera curta. Esperar é melhor do que perder a curtida.
  if (res.status === 429 && tries > 0) {
    const wait = Number((await res.json().catch(() => null))?.retry_after);
    if (wait <= 3) { await new Promise((r) => setTimeout(r, wait * 1000 + 50)); return discord(route, { method, body }, tries - 1); }
  }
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
// Call onde a atividade está aberta de verdade: { guild, pessoas, so }. null: não existe. so: a conta, quando só uma pessoa está com ela aberta.
const places = new Map();
export const place = (instance, now = false) => (now && places.delete(instance), cached(places, instance, 20_000, async () => {
  const x = await discord(`/applications/${APP}/activity-instances/${instance}`);
  const users = x.users ?? [], only = users.length === 1 && /^\d{15,22}$/.test(users[0]) ? users[0] : null;
  return x.location?.guild_id ? { guild: x.location.guild_id, pessoas: Math.max(1, users.length), so: only } : null;
}));
export const VALID = /^[\w-]{8,120}$/;
// O bot põe esta linha de botões nos cortes dos servidores que entraram no feed. Ela guarda tudo:
// feed:curtir:<nicho>:<até quando é patrocinado>:<convite pago>:<v, se foi o próprio Vortcy> e feed:r:<reação>. O texto de cada botão é a contagem.
export const LIKE = 'feed:curtir', MOODS = ['riso', 'fogo', 'caveira', 'choque'], NICHES = ['engracado', 'jogos', 'podcast', 'musica', 'esporte', 'estudo', 'outros'];
const all = (m) => (m.components ?? []).flatMap((r) => r.components ?? []);
export const heart = (m) => all(m).find((c) => c.custom_id?.startsWith(LIKE));
export const mood = (m, name) => all(m).find((c) => c.custom_id === `feed:r:${name}`);
export const countOf = (button) => Math.max(0, Number.parseInt(button?.label, 10) || 0);
export const likesOf = (m) => countOf(heart(m));
export function markOf(m, now = Date.now()) {
  const [, , niche, until, code, by] = heart(m)?.custom_id.split(':') ?? [], paid = until ? Number.parseInt(until, 36) * 1000 > now : false;
  // Link de servidor só aparece enquanto o anúncio está pago.
  return { nicho: NICHES.includes(niche) ? niche : 'outros', patrocinado: paid, ...(paid && /^[\w-]{2,32}$/.test(code ?? '') && { convite: code }), ...(by === 'v' && { oficial: true }), reacoes: Object.fromEntries(MOODS.map((x) => [x, mood(m, x)]).filter(([, b]) => b).map(([x, b]) => [x, countOf(b)])) };
}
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
  return url.protocol === 'https:' && ['cdn.discordapp.com', 'media.discordapp.net'].includes(url.hostname) && /^\/(attachments|icons)\//.test(url.pathname) ? url.href : null;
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
