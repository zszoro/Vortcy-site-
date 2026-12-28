// Porta do bot na ligação com o site. Só ele tem a chave que cifra estes recados.
import { json } from './_discord.js';
import { fromBot } from './_linha.js';

export async function POST(request) {
  const b = await request.json().catch(() => null), out = await fromBot(b?.caixa);
  return out ? json(out) : json({ erro: 'fora' }, 403);
}
