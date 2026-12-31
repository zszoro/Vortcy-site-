// Contagem do site por dia: quantas visitas de verdade e quantos toques nos botões. Só números, sem nada de quem visitou.
// A memória do Vercel é passageira: a cada 10 minutos o bot leva a contagem e guarda (src/numeros.js do bot).
import { getCache } from '@vercel/functions';

export const WHAT = ['visita', 'montar', 'testar', 'seguiu', 'comprar'], FROM = ['tiktok', 'meta', 'outro', 'loja'];
const store = () => getCache({ namespace: 'vortcy-toques' }), here = new Map(), DAY = 86_400_000;
export const dayOf = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
let turn = Promise.resolve();
const read = async (d) => { const far = await store().get(d).catch(() => null) ?? {}, near = here.get(d) ?? {}, out = { ...far }; for (const [k, n] of Object.entries(near)) out[k] = Math.max(n, out[k] ?? 0); return out; };
// Um por vez neste processo, para dois toques juntos não virarem um.
export const count = (what, from) => (turn = turn.catch(() => {}).then(async () => {
  const d = dayOf(), now = await read(d), k = `${what}:${from}`;
  now[k] = (now[k] ?? 0) + 1;
  if (here.size > 3) here.clear();
  here.set(d, now);
  await store().set(d, now, { ttl: 3 * DAY / 1000 });
}));
export async function counts() { const days = [dayOf(), dayOf(Date.now() - DAY)], all = await Promise.all(days.map(read)); return Object.fromEntries(days.map((d, n) => [d, all[n]]).filter(([, x]) => Object.keys(x).length)); }
