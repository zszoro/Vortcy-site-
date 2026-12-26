// Curtir e denunciar a partir do feed. A contagem mora no botão da própria mensagem do corte, então não precisa de banco.
import { discord, heart, json, likesOf, open, place, token, VALID } from './_discord.js';

const votes = new Map(), told = new Map(); // corte + call -> quantas curtidas; corte -> quando foi denunciado
let boss;
const owner = async () => { if (!boss) { const app = await discord('/oauth2/applications/@me'); boss = app.team?.owner_user_id ?? app.owner?.id; } return boss; };

export async function POST(request) {
  if (!token()) return json({ erro: 'desligada' }, 503);
  const b = await request.json().catch(() => null), cut = open(b?.chave), instance = String(b?.instance ?? '');
  if (!cut || !VALID.test(instance)) return json({ erro: 'fora' }, 400);
  try {
    const at = await place(instance);
    if (!at) return json({ erro: 'fora' }, 403);
    const route = `/channels/${cut.channel}/messages/${cut.message}`, id = cut.message;
    if (b.acao === 'curtir' || b.acao === 'descurtir') {
      const key = `${instance} ${id}`, mine = votes.get(key) ?? 0, up = b.acao === 'curtir', m = await discord(route), button = heart(m);
      if (!button) return json({ erro: 'saiu' }, 409);
      // Uma call não curte mais vezes do que tem de gente.
      if (up ? mine >= at.pessoas : mine < 1) return json({ curtidas: likesOf(m) });
      const total = Math.max(0, likesOf(m) + (up ? 1 : -1));
      button.label = String(total);
      await discord(route, { method: 'PATCH', body: { components: m.components } });
      if (votes.size > 5000) votes.clear();
      votes.set(key, mine + (up ? 1 : -1));
      return json({ curtidas: total });
    }
    if (b.acao === 'denunciar') {
      if (Date.now() - (told.get(id) ?? 0) < 6 * 3_600_000) return json({ ok: true });
      const m = await discord(route);
      if (!heart(m)) return json({ ok: true });
      if (told.size > 2000) told.clear();
      told.set(id, Date.now());
      const dm = await discord('/users/@me/channels', { method: 'POST', body: { recipient_id: await owner() } });
      await discord(`/channels/${dm.id}/messages`, { method: 'POST', body: {
        content: `🚩 **Denunciaram um corte do feed.** Veja e decida:\n${m.attachments?.[0]?.url ?? ''}`, allowed_mentions: { parse: [] },
        components: [{ type: 1, components: [{ type: 2, style: 4, label: 'Tirar do feed', custom_id: `feed:tirar:${cut.channel}:${id}` }, { type: 2, style: 2, label: 'Deixar', custom_id: 'feed:deixar' }] }],
      } });
      return json({ ok: true });
    }
    return json({ erro: 'fora' }, 400);
  } catch (e) {
    console.error('Ação:', e.message);
    return json({ erro: 'discord' }, 502);
  }
}
