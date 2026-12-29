// Recebe "alguém visitou" e "alguém tocou no botão". O endereço de internet só serve para barrar abuso e não é guardado.
import { FROM, WHAT, count } from './_toques.js';

const tries = new Map(), done = (s) => new Response(null, { status: s, headers: { 'cache-control': 'no-store' } });
export async function POST(request) {
  const from = request.headers.get('origin'), host = request.headers.get('host');
  if (!from || !URL.canParse(from) || new URL(from).host !== host) return done(403);
  if (/bot|crawl|spider|headless|preview/i.test(request.headers.get('user-agent') ?? 'bot')) return done(204);
  const ip = request.headers.get('x-real-ip') ?? '', now = Date.now(), list = (tries.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (tries.size > 5000) tries.clear();
  tries.set(ip, [...list, now]);
  if (list.length >= 30) return done(429);
  const [what, where] = (await request.text().catch(() => '')).slice(0, 40).split(':');
  if (!WHAT.includes(what) || !FROM.includes(where)) return done(400);
  await count(what, where).catch((e) => console.error('Toque:', e.message));
  return done(204);
}
