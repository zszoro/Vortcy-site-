// Avaliações de verdade, lidas do canal do Discord. Sem canal escolhido, a lista vem vazia e a página mostra o gorila.
import { cached, discord } from './_discord.js';

export const CANAL = ''; // id do canal de avaliações do servidor oficial
const VIEW = 1024n, ONE = new Map();

// Fica só o texto que a pessoa escreveu: sem link, menção, emoji do servidor nem marcação.
export const limpa = (s) => String(s ?? '').replace(/https?:\/\/\S+|discord\.gg\/\S+/gi, '').replace(/<a?:\w+:\d+>|<[@#][!&]?\d+>|@everyone|@here/g, '').replace(/[*_~`>|]/g, '').replace(/\s+/g, ' ').trim();
export function escolhe(mensagens) {
  const vistos = new Set();
  return mensagens.filter((m) => !m.author?.bot && [0, 19].includes(m.type)).map((m) => ({ id: m.author.id, texto: limpa(m.content), nome: limpa(m.author.global_name || m.author.username).slice(0, 32) }))
    .filter((r) => r.texto.length >= 8 && r.nome && !vistos.has(r.id) && vistos.add(r.id))
    .slice(0, 20).map(({ texto, nome }) => ({ nome, texto: texto.length > 180 ? `${texto.slice(0, 177).trimEnd()}...` : texto }));
}
async function busca(canal) {
  const c = await discord(`/channels/${canal}`);
  // Canal fechado para o público não vai para o site.
  if (BigInt(c.permission_overwrites?.find((o) => o.id === c.guild_id)?.deny ?? 0) & VIEW) return [];
  return escolhe(await discord(`/channels/${canal}/messages?limit=100`));
}
export async function GET() {
  let avaliacoes = [];
  try { if (CANAL) avaliacoes = await cached(ONE, CANAL, 5 * 60_000, () => busca(CANAL)); } catch (e) { console.error('Avaliações:', e.message); }
  return Response.json({ avaliacoes }, { headers: { 'cache-control': 'public, max-age=60, s-maxage=300' } });
}
