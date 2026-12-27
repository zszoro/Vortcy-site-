// Curtir, reagir, comentar e denunciar a partir do feed. Tudo mora na própria mensagem do corte e no tópico dela, então não precisa de banco.
import { APP, countOf, discord, heart, json, mood, MOODS, open, place, signedUser, token, VALID } from './_discord.js';
import { clean, read, write } from './_texto.js';

const votes = new Map(), told = new Map(), spoke = new Map(); // memória curta: quem já votou, o que já foi denunciado e o ritmo dos comentários
let boss;
const owner = async () => { if (!boss) { const app = await discord('/oauth2/applications/@me'); boss = app.team?.owner_user_id ?? app.owner?.id; } return boss; };
const trim = (map, max) => { if (map.size > max) map.clear(); };
// Um voto por conta, quando o Discord assina o pedido. Sem assinatura, a call não vota mais vezes do que tem de gente.
function vote(key, who, up, people) {
  const seen = votes.get(key) ?? new Set(), id = who ?? (up ? `n${seen.size}` : [...seen].at(-1));
  if (up ? seen.has(id) || (!who && seen.size >= people) : !seen.has(id)) return false;
  if (up) seen.add(id); else seen.delete(id);
  trim(votes, 5000);
  votes.set(key, seen);
  return true;
}
function pace(key, wait, hour) {
  const now = Date.now(), list = (spoke.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (list.length >= hour || now - (list.at(-1) ?? 0) < wait) return false;
  trim(spoke, 5000);
  spoke.set(key, [...list, now]);
  return true;
}
async function comments(cut) {
  // O tópico de comentários tem o mesmo número da mensagem do corte. Só entram os escritos pelo feed, e nunca conversa solta do servidor.
  const list = await discord(`/channels/${cut.message}/messages?limit=60`).catch((e) => { if (e.status === 404 || e.status === 403) return []; throw e; });
  return list.filter((m) => m.author?.id === APP).map((m) => ({ id: m.id, em: Date.parse(m.timestamp), ...read(m.content) })).filter((m) => m.texto).reverse();
}
async function dm(content, buttons) {
  const to = await discord('/users/@me/channels', { method: 'POST', body: { recipient_id: await owner() } });
  await discord(`/channels/${to.id}/messages`, { method: 'POST', body: { content, allowed_mentions: { parse: [] }, components: [{ type: 1, components: buttons }] } });
}

export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const b = await request.json().catch(() => null), cut = open(b?.chave), instance = String(b?.instance ?? '');
  if (!cut || !VALID.test(instance)) return json({ erro: 'fora' }, 400);
  try {
    const at = await place(instance), signed = await signedUser(request);
    if (!at || (signed?.guild && signed.guild !== at.guild)) return json({ erro: 'fora' }, 403);
    const route = `/channels/${cut.channel}/messages/${cut.message}`, id = cut.message, who = signed?.user;
    if (b.acao === 'comentarios') return json({ lista: await comments(cut) });
    if (['curtir', 'descurtir', 'reagir'].includes(b.acao)) {
      const kind = b.acao === 'reagir' ? b.tipo : 'curtir', up = b.acao === 'reagir' ? b.liga === true : b.acao === 'curtir';
      if (b.acao === 'reagir' && !MOODS.includes(kind)) return json({ erro: 'fora' }, 400);
      const m = await discord(route), button = kind === 'curtir' ? heart(m) : mood(m, kind);
      if (!button) return json({ erro: 'saiu' }, 409);
      if (!vote(`${who ? '' : instance} ${id} ${kind}`, who, up, at.pessoas)) return json({ total: countOf(button) });
      const total = Math.max(0, countOf(button) + (up ? 1 : -1));
      button.label = String(total);
      await discord(route, { method: 'PATCH', body: { components: m.components } });
      return json({ total });
    }
    if (b.acao === 'comentar') {
      const { texto, erro } = clean(b.texto);
      if (erro) return json({ erro: 'texto', aviso: erro }, 400);
      if (!pace(who ?? instance, who ? 8000 : 5000, 30)) return json({ erro: 'texto', aviso: 'Calma. Espere alguns segundos.' }, 429);
      const [m, guild, person] = await Promise.all([discord(route), discord(`/guilds/${at.guild}`), who ? discord(`/guilds/${at.guild}/members/${who}`).catch(() => null) : null]);
      if (!heart(m)) return json({ erro: 'saiu' }, 409);
      if (!m.thread) await discord(`${route}/threads`, { method: 'POST', body: { name: '💬 Comentários', auto_archive_duration: 10_080 } }).catch((e) => { if (e.status !== 400) throw e; });
      const name = (person?.nick ?? person?.user?.global_name ?? person?.user?.username ?? 'Alguém').slice(0, 40);
      await discord(`/channels/${id}/messages`, { method: 'POST', body: { content: write(name, guild.name.slice(0, 60), texto), allowed_mentions: { parse: [] } } });
      return json({ lista: await comments(cut) });
    }
    if (b.acao === 'denunciar') {
      const note = /^\d{15,22}$/.test(b.comentario ?? '') ? b.comentario : null, key = note ?? id;
      if (Date.now() - (told.get(key) ?? 0) < 6 * 3_600_000) return json({ ok: true });
      const m = await discord(note ? `/channels/${id}/messages/${note}` : route);
      if (note ? m.author?.id !== APP : !heart(m)) return json({ ok: true });
      trim(told, 2000);
      told.set(key, Date.now());
      const no = { type: 2, style: 2, label: 'Deixar', custom_id: 'feed:deixar' };
      if (note) await dm(`🚩 **Denunciaram um comentário do feed.**\n${m.content}`.slice(0, 1900), [{ type: 2, style: 4, label: 'Apagar comentário', custom_id: `feed:calar:${id}:${note}` }, no]);
      else await dm(`🚩 **Denunciaram um corte do feed.** Veja e decida:\n${m.attachments?.[0]?.url ?? ''}`, [{ type: 2, style: 4, label: 'Tirar do feed', custom_id: `feed:tirar:${cut.channel}:${id}` }, no]);
      return json({ ok: true });
    }
    return json({ erro: 'fora' }, 400);
  } catch (e) {
    console.error('Ação:', e.message);
    if (b?.acao === 'comentar' && e.status === 403) return json({ erro: 'texto', aviso: 'O servidor deste corte não deixa o bot abrir comentários.' }, 403);
    return json({ erro: 'discord' }, 502);
  }
}
