// Sala de música: guarda a fila que o bot montou para cada call. Só o bot grava; a página só lê.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getCache } from '@vercel/functions';
import { json, token } from './_discord.js';

const HOURS = 12 * 3600, LATE = 2 * 60_000, ROOM = /^[\w-]{16,40}$/;
const store = () => getCache({ namespace: 'vortcy-musica' }), known = new Map();
export const stamp = (room, when, body) => createHmac('sha256', `musica:${token()}`).update(`${room}.${when}.${body}`).digest('base64url');
const ID = /^[\w-]{11}$/, cut = (s, n) => String(s ?? '').slice(0, n);
// Guarda só o que a página usa, no formato certo.
export const clean = (list) => (Array.isArray(list) ? list : []).slice(0, 60).filter((x) => ID.test(x?.id) && x.ini > 0 && x.dur > 0).map((x) => ({ id: x.id, titulo: cut(x.titulo, 120), canal: cut(x.canal, 60), ini: Math.round(x.ini), dur: Math.round(x.dur), alt: (Array.isArray(x.alt) ? x.alt : []).filter((y) => ID.test(y)).slice(0, 3), ...(x.lote === true && { lote: true }) }));
const newer = (a, b) => (!a ? b : !b ? a : b.v > a.v ? b : a);
async function recall(room) {
  const best = newer(known.get(room), await store().get(room));
  if (best) { known.delete(room); known.set(room, best); if (known.size > 500) known.delete(known.keys().next().value); }
  return best;
}

export async function GET(request) {
  const q = new URL(request.url).searchParams, room = q.get('s') ?? '';
  // A hora certa, para todos tocarem no mesmo ponto.
  if (q.has('hora')) return json({ agora: Date.now() });
  if (!ROOM.test(room)) return json({ erro: 'fora' }, 400);
  const now = Date.now(), x = await recall(room);
  return Response.json({ v: x?.v ?? 0, faixas: (x?.faixas ?? []).filter((f) => f.ini + f.dur * 1000 > now - 5000) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=1' } });
}
export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const b = await request.json().catch(() => null), { sala, hora, corpo, sinal } = b ?? {};
  if (!ROOM.test(sala ?? '') || typeof corpo !== 'string' || corpo.length > 40_000 || !(Math.abs(Date.now() - hora) < LATE)) return json({ erro: 'fora' }, 400);
  const good = Buffer.from(stamp(sala, hora, corpo)), mine = Buffer.from(String(sinal ?? ''));
  if (good.length !== mine.length || !timingSafeEqual(good, mine)) return json({ erro: 'fora' }, 403);
  const old = await recall(sala);
  if (old && old.v >= hora) return json({ erro: 'velha' }, 409);
  const next = { v: hora, faixas: clean(JSON.parse(corpo)) };
  known.set(sala, next);
  await store().set(sala, next, { ttl: HOURS });
  return json({ ok: true, faixas: next.faixas.length });
}
