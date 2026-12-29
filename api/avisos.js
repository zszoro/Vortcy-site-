// Liga as notificações de venda no celular do dono. A página manda o código e o endereço do aparelho; quem confere o código é o bot.
import { createECDH, createHash } from 'node:crypto';
import { json, token } from './_discord.js';
import { answerOf, askBot } from './_linha.js';

const GUEST = '0'.repeat(18), tries = new Map();
// A mesma conta existe no bot, em src/avisos.js. Mude os dois juntos. Daqui só sai a parte pública.
const pub = () => { const e = createECDH('prime256v1'); e.setPrivateKey(createHash('sha256').update(`avisos:${token()}`).digest()); return e.getPublicKey().toString('base64url'); };
const kind = (ua) => (/iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Computador');

export async function GET(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const id = new URL(request.url).searchParams.get('resposta');
  return id ? json(await answerOf(id, GUEST)) : json({ chave: pub() });
}
export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const from = request.headers.get('origin'), host = request.headers.get('host');
  if (!from || !URL.canParse(from) || new URL(from).host !== host) return json({ erro: 'fora' }, 403);
  const ip = request.headers.get('x-real-ip') ?? '', now = Date.now(), list = (tries.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (tries.size > 3000) tries.clear();
  tries.set(ip, [...list, now]);
  if (list.length >= 8) return json({ erro: 'Muitas tentativas seguidas. Espere 10 minutos.' }, 429);
  const b = await request.json().catch(() => null), s = b?.aparelho;
  if (typeof b?.codigo !== 'string' || b.codigo.replace(/[^a-z0-9]/gi, '').length !== 8) return json({ erro: 'O código tem 8 letras e números. Ele aparece no Discord, em /gerar avisos.' }, 400);
  if (typeof s?.endpoint !== 'string' || s.endpoint.length > 1000 || typeof s.keys?.p256dh !== 'string' || typeof s.keys?.auth !== 'string') return json({ erro: 'Este navegador não mandou os dados certos.' }, 400);
  try { return json(await askBot(GUEST, { acao: 'aviso', codigo: b.codigo.slice(0, 20), lugar: s.endpoint, p256dh: s.keys.p256dh.slice(0, 200), auth: s.keys.auth.slice(0, 100), nome: kind(request.headers.get('user-agent') ?? '') })); } catch (e) { console.error('Avisos:', e.message); return json({ erro: 'Não consegui falar com o bot agora. Tente de novo em um minuto.' }, 502); }
}
