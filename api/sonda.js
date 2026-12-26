import { getCache } from '@vercel/functions';
const id = Math.random().toString(36).slice(2, 7), z = (ms) => new Promise((r) => setTimeout(r, ms));
export async function GET() {
  const c = getCache({ namespace: 'sonda' }), out = [], k = `k${Math.floor(Date.now() / 60000)}`;
  for (let n = 1; n <= 5; n++) {
    const v = `${id}-${n}`, t = Date.now(), seen = [];
    await c.set(k, v, { ttl: 300 });
    const wrote = Date.now() - t;
    for (const ms of [0, 50, 100, 200, 400, 800, 1200]) { await z(ms); seen.push([Date.now() - t, await c.get(k)]); }
    out.push({ v, wrote, certo: seen.find(([, x]) => x === v)?.[0] ?? 'nunca', lido: seen.map(([a, x]) => `${a}:${x}`).join(' ') });
  }
  return Response.json({ id, regiao: process.env.VERCEL_REGION, out });
}
