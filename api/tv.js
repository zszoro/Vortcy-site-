// Lista dos cortes da TV. Só responde para uma call onde a atividade está mesmo aberta, e só com os cortes daquele servidor.
import { APP, discord, pack, token } from './_discord.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z-]/g, '').replace(/^-+|-+$/g, '');
const HALL = /^(cortes|clipes)-(prontos|publicados)$/, VIEW = 1024n;
const places = new Map(), halls = new Map(), lengths = new Map();
const cached = async (map, key, time, make) => {
  const hit = map.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = await make();
  if (map.size > 500) map.clear();
  map.set(key, { value, until: Date.now() + time });
  return value;
};

// Duração lida do começo do próprio MP4: a TV só anda junta se todos souberem o tempo exato.
export function lengthOf(head) {
  const at = head.indexOf('mvhd');
  if (at < 0 || head.length < at + 36) return 0;
  const long = head[at + 4] === 1, scale = head.readUInt32BE(at + (long ? 24 : 16)), n = long ? Number(head.readBigUInt64BE(at + 28)) : head.readUInt32BE(at + 20);
  return scale ? Math.round((n / scale) * 100) / 100 : 0;
}
const measure = (a) => cached(lengths, a.id, 24 * 3_600_000, async () => {
  const res = await fetch(a.url, { headers: { range: 'bytes=0-65535' }, signal: AbortSignal.timeout(8000) });
  return res.ok ? lengthOf(Buffer.from(await res.arrayBuffer())) : 0;
}).catch(() => 0);

async function program(guild) {
  const [info, channels] = await Promise.all([discord(`/guilds/${guild}`), discord(`/guilds/${guild}/channels`)]);
  // Canal que nem todo mundo vê não vira TV.
  const hall = channels.find((c) => c.type === 0 && HALL.test(plain(c.name)) && !(BigInt(c.permission_overwrites?.find((o) => o.id === guild)?.deny ?? 0) & VIEW));
  const list = hall ? await discord(`/channels/${hall.id}/messages?limit=60`) : [];
  const cuts = list.filter((m) => m.author?.id === APP).flatMap((m) => (m.attachments ?? []).filter((a) => /^video\//.test(a.content_type ?? '')).slice(0, 1).map((a) => ({ a, m }))).slice(0, 30);
  const items = (await Promise.all(cuts.map(async ({ a, m }) => ({ id: a.id, tempo: await measure(a), por: m.mentions?.[0]?.global_name ?? m.mentions?.[0]?.username ?? '', em: Date.parse(m.timestamp), largura: a.width, altura: a.height, url: a.url, capa: a.proxy_url })))).filter((x) => x.tempo > 1);
  return { servidor: info.name, canal: hall?.name ?? '', cortes: items };
}

// Demonstração aberta em qualquer navegador: cortes de exemplo, feitos com a arte do próprio bot.
const DEMO = [[8, 'Isac'], [9, 'Fred'], [7, 'Bia'], [8, 'Caio', 960, 540]].map(([tempo, por, largura = 540, altura = 960], k) => ({ id: `demo${k + 1}`, tempo, por, em: 0, largura, altura, video: `/tv/demo/${k + 1}.mp4`, capa: `/tv/demo/${k + 1}.webp` }));

export async function GET(request) {
  const q = new URL(request.url).searchParams, instance = q.get('instance') ?? '';
  if (q.has('demo')) return json({ servidor: 'seu servidor', canal: 'cortes-prontos', demo: true, agora: Date.now(), cortes: DEMO });
  if (!token()) return json({ erro: 'desligada' }, 503);
  if (!/^[\w-]{8,120}$/.test(instance)) return json({ erro: 'fora' }, 400);
  try {
    const guild = await cached(places, instance, 60_000, async () => (await discord(`/applications/${APP}/activity-instances/${instance}`)).location?.guild_id);
    if (!guild) return json({ erro: 'fora' }, 403);
    const p = await cached(halls, guild, 30_000, () => program(guild));
    return json({ ...p, agora: Date.now(), cortes: p.cortes.map(({ url, capa, ...x }) => ({ ...x, video: pack(url), capa: capa ? pack(`${capa}${capa.includes('?') ? '&' : '?'}format=webp&width=180&height=320`) : null })) });
  } catch (e) {
    console.error(e.message);
    return json({ erro: e.status === 404 ? 'fora' : 'discord' }, e.status === 404 ? 403 : 502);
  }
}
