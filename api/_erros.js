// Cópia da pasta de erros do bot. Só ele escreve aqui, com o recado cifrado.
// Mora dentro de /api/estado: o plano grátis do Vercel aceita 12 funções, e já são 12.
// Quem abre /api/estado?erros vê apenas a quantidade. O conteúdo sai nos registros do Vercel, que só a equipe abre.
import { getCache } from '@vercel/functions';
import { unwrap } from './_caixa.js';
import { json, token } from './_discord.js';

const store = () => getCache({ namespace: 'vortcy-erros' }), LIFE = 3 * 24 * 3600, PIECE = 1600; // cada visita ao registro mostra pouco: ?erros=2 traz a segunda parte
const shown = new Map();
let kept = null;
// d: o recado já aberto e com a hora conferida. caixa: o mesmo recado cifrado, que é como ele fica guardado.
export async function keepErrors(d, caixa) {
  if (!Array.isArray(d.lista)) return json({ erro: 'fora' }, 403);
  kept = caixa;
  await store().set('agora', caixa, { ttl: LIFE });
  return json({ ok: true });
}
export async function showErrors(part = 1) {
  if (!token()) return json({ ligado: false });
  const far = await store().get('agora').catch(() => null), d = [kept, far].filter(Boolean).map((x) => unwrap(token(), x)).filter(Boolean).sort((a, b) => b.em - a.em)[0];
  if (!d) return json({ ligado: false });
  const all = [...d.lista.map((x) => JSON.stringify(x)), d.mapa && `MAPA ${JSON.stringify(d.mapa)}`].filter(Boolean).join('\n'), partes = Math.max(1, Math.ceil(all.length / PIECE)), n = Math.min(partes, Math.max(1, part));
  if (Date.now() - (shown.get(n) ?? 0) > 20_000) { shown.set(n, Date.now()); console.log(`PASTA DE ERROS ${n}/${partes}\n${all.slice((n - 1) * PIECE, n * PIECE)}`); }
  return json({ ligado: true, abertos: d.lista.length, partes, em: new Date(d.em).toISOString() });
}
