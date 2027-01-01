// Qual versão do bot está no ar. Só ele escreve aqui, com o recado cifrado. Quem lê vê versão e horário, mais nada.
import { getCache } from '@vercel/functions';
import { unwrap } from './_caixa.js';
import { json, token } from './_discord.js';
import { keepErrors, showErrors } from './_erros.js';
import { linked } from './_linha.js';

// Conferência de música e emojis que o bot faz ao ligar: só palavras curtas e números.
const tests = (d) => ({ ...(d.musica && typeof d.musica === 'object' && { musica: Object.fromEntries(['nome', 'audius', 'som', 'perfil', 'paineis', 'papo', 'pag', 'ponto', 'guia', 'oficial', 'novidades', 'montagem', 'ia', 'site'].filter((k) => d.musica[k] !== undefined).map((k) => [k, (typeof d.musica[k] === 'object' ? JSON.stringify(d.musica[k]) : String(d.musica[k])).slice(0, k === 'site' ? 12_000 : ['papo', 'guia', 'ia', 'site'].includes(k) ? 1100 : k === 'ponto' || k === 'pag' ? 700 : 140)])) }), ...(Number.isInteger(d.emojis) && { emojis: d.emojis }) });
const store = () => getCache({ namespace: 'vortcy-estado' }), LIFE = 25 * 60_000;
let kept = null;
export async function POST(request) {
  const b = await request.json().catch(() => null), d = token() && typeof b?.caixa === 'string' && b.caixa.length < 400_000 ? unwrap(token(), b.caixa) : null;
  const now = Math.abs(Date.now() - d?.em) < 2 * 60_000;
  if (d?.tipo === 'erros' && now) return keepErrors(d, b.caixa);
  if (d?.tipo !== 'estado' || !now) return json({ erro: 'fora' }, 403);
  kept = { em: d.em, desde: d.desde, versao: d.versao, falhou: d.falhou ?? null, ...tests(d) };
  await store().set('agora', kept, { ttl: LIFE / 1000 });
  return json({ ok: true });
}
export async function GET(request) {
  const part = request && new URL(request.url).searchParams.get('erros');
  if (typeof part === 'string') return showErrors(Number(part) || 1);
  const far = await store().get('agora').catch(() => null), d = [kept, far].filter(Boolean).sort((a, b) => b.em - a.em)[0];
  if (!d || Date.now() - d.em > LIFE) return json({ ligado: false });
  return json({ ligado: true, versao: d.versao, desde: new Date(d.desde).toISOString(), visto: new Date(d.em).toISOString(), conta: await linked(), ...(d.falhou && { falhou: d.falhou }), ...tests(d) });
}
