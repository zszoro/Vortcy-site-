// Cópia da pasta de erros do bot. Só ele escreve aqui, com o recado cifrado.
// Mora dentro de /api/estado: o plano grátis do Vercel aceita 12 funções, e já são 12.
// Quem abre /api/estado?erros vê apenas a quantidade. O conteúdo sai nos registros do Vercel, que só a equipe abre.
import { getCache } from '@vercel/functions';
import { unwrap } from './_caixa.js';
import { json, token } from './_discord.js';

const store = () => getCache({ namespace: 'vortcy-erros' }), LIFE = 3 * 24 * 3600, PIECE = 3000;
let kept = null, shown = 0;
// d: o recado já aberto e com a hora conferida. caixa: o mesmo recado cifrado, que é como ele fica guardado.
export async function keepErrors(d, caixa) {
  if (!Array.isArray(d.lista)) return json({ erro: 'fora' }, 403);
  kept = caixa;
  await store().set('agora', caixa, { ttl: LIFE });
  return json({ ok: true });
}
export async function showErrors() {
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
