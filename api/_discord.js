// Conversa com o Discord pelo token do bot, que fica só nas variáveis do Vercel.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const APP = '1585752587347562559';
const API = 'https://discord.com/api/v10', HOUR = 3_600_000;
export const token = () => process.env.DISCORD_TOKEN?.trim();
export async function discord(route) {
  const res = await fetch(`${API}${route}`, { headers: { Authorization: `Bot ${token()}` }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Object.assign(new Error(`Discord ${res.status}`), { status: res.status });
  return res.json();
}
// Endereço assinado: a página só abre os arquivos que este site listou, e por pouco tempo.
const sign = (s) => createHmac('sha256', `tv:${token()}`).update(s).digest('base64url').slice(0, 32);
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
