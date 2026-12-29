// Cópia da pasta de erros do bot. Só ele escreve aqui, com o recado cifrado.
// Quem abre o endereço vê apenas a quantidade. O conteúdo sai nos registros do Vercel, que só a equipe abre.
import { getCache } from '@vercel/functions';
import { unwrap } from './_caixa.js';
import { json, token } from './_discord.js';

const store = () => getCache({ namespace: 'vortcy-erros' }), LIFE = 3 * 24 * 3600, PIECE = 3000;
let kept = null, shown = 0;
export async function POST(request) {
  const b = await request.json().catch(() => null), d = token() && typeof b?.caixa === 'string' && b.caixa.length < 400_000 ? unwrap(token(), b.caixa) : null;
  if (d?.tipo !== 'erros' || !Array.isArray(d.lista) || !(Math.abs(Date.now() - d.em) < 2 * 60_000)) return json({ erro: 'fora' }, 403);
  kept = b.caixa; // fica guardado cifrado
  await store().set('agora', b.caixa, { ttl: LIFE });
  return json({ ok: true });
}
export async function GET() {
  if (!token()) return json({ ligado: false });
  const far = await store().get('agora').catch(() => null), d = [kept, far].filter(Boolean).map((x) => unwrap(token(), x)).filter(Boolean).sort((a, b) => b.em - a.em)[0];
  if (!d) return json({ ligado: false });
  if (Date.now() - shown > 20_000) {
    shown = Date.now();
    for (const x of d.lista) console.log(`ERRO ${JSON.stringify(x)}`.slice(0, PIECE));
    const map = d.mapa ? JSON.stringify(d.mapa) : '';
    for (let n = 0; n * PIECE < map.length; n++) console.log(`MAPA ${n + 1} ${map.slice(n * PIECE, (n + 1) * PIECE)}`);
  }
  return json({ ligado: true, abertos: d.lista.length, em: new Date(d.em).toISOString() });
}
