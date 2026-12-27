// Lista dos cortes. Só responde para uma call onde a atividade está mesmo aberta.
// Sem feed: os cortes daquele servidor. feed=todos: os cortes dos servidores que entraram no feed.
import { APP, cached, discord, heart, json, likesOf, markOf, NICHES, pack, place, seal, token, VALID } from './_discord.js';

const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z-]/g, '').replace(/^-+|-+$/g, '');
const HALL = /^(cortes|clipes)-(prontos|publicados)$/, VIEW = 1024n, SERVERS = 100, EACH = 15;
const VORTCY = '/img/gorila/rosto.webp';
const halls = new Map(), lengths = new Map(), rooms = new Map(), posts = new Map(), servers = new Map();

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

// O servidor escolhe os nichos no /painel, e o bot escreve no tópico do canal. Vazio: todos.
export const wants = (topic) => { const list = /nichos do feed:([^\n]*)/i.exec(topic ?? '')?.[1].split(',').map(plain).map((x) => NICHES.find((n) => x.startsWith(n.slice(0, 5)))).filter(Boolean) ?? []; return list; };
// Canal que nem todo mundo vê, ou marcado como adulto, não passa.
const hallOf = (guild) => cached(rooms, guild, 5 * 60_000, async () => {
  const c = (await discord(`/guilds/${guild}/channels`)).find((x) => x.type === 0 && HALL.test(plain(x.name)) && !x.nsfw && !(BigInt(x.permission_overwrites?.find((o) => o.id === guild)?.deny ?? 0) & VIEW));
  return c ? { id: c.id, name: c.name, nichos: wants(c.topic) } : null;
});
const cutsOf = (hall) => cached(posts, hall.id, 30_000, async () => (await discord(`/channels/${hall.id}/messages?limit=60`)).filter((m) => m.author?.id === APP).flatMap((m) => (m.attachments ?? []).filter((a) => /^video\//.test(a.content_type ?? '')).slice(0, 1).map((a) => ({ a, m }))));
const shape = ({ a, m }, hall) => ({ id: a.id, em: Date.parse(m.timestamp), largura: a.width, altura: a.height, url: a.url, capa: a.proxy_url, chave: seal(hall.id, m.id), curtidas: likesOf(m), comentarios: m.thread?.message_count ?? 0, feed: Boolean(heart(m)), ...markOf(m) });
const who = (m) => m.mentions?.[0]?.global_name ?? m.mentions?.[0]?.username ?? '';

// Aba do servidor: todos os cortes do canal, sem medir a duração, que só o Assistir junto usa.
async function homeOf(guild) {
  const hall = await hallOf(guild);
  return hall ? (await cutsOf(hall)).slice(0, 40).map((x) => ({ ...shape(x, hall), por: who(x.m) })) : [];
}
const program = (guild) => cached(halls, guild, 30_000, () => make(guild));
async function make(guild) {
  const [info, hall] = await Promise.all([discord(`/guilds/${guild}`), hallOf(guild)]);
  const cuts = hall ? (await cutsOf(hall)).slice(0, 30) : [];
  const items = (await Promise.all(cuts.map(async (x) => ({ ...shape(x, hall), por: who(x.m), tempo: await measure(x.a) })))).filter((x) => x.tempo > 1);
  return { servidor: info.name, canal: hall?.name ?? '', cortes: items };
}

// Um corte de cada servidor por vez, do mais novo para o mais antigo: ninguém domina o feed.
export function weave(lists) {
  const left = lists.filter((l) => l.length).map((l) => [...l].sort((a, b) => b.em - a.em)).sort((a, b) => b[0].em - a[0].em), out = [];
  while (left.some((l) => l.length)) for (const l of left) if (l.length) out.push(l.shift());
  return out;
}
const everyone = () => cached(servers, 'todos', 60_000, async () => {
  const guilds = (await discord('/users/@me/guilds?limit=200')).slice(0, SERVERS), lists = [];
  for (let k = 0; k < guilds.length; k += 8) {
    lists.push(...await Promise.all(guilds.slice(k, k + 8).map(async (g) => {
      const hall = await hallOf(g.id), cuts = hall ? await cutsOf(hall) : [];
      // Fora do próprio servidor aparece só o nome do servidor, nunca o da pessoa.
      return cuts.map((x) => shape(x, hall)).filter((x) => x.feed).slice(0, EACH).map((x) => ({ ...x, ...(x.oficial ? { casa: 'Vortcy', icone: VORTCY } : { casa: g.name, icone: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.webp?size=96` : null }) }));
    }).map((p) => p.catch((e) => { console.error('Feed:', e.message); return []; }))));
  }
  // Os três mais curtidos dos últimos sete dias ganham o selo.
  const week = Date.now() - 7 * 86_400_000;
  lists.flat().filter((c) => c.em > week && c.curtidas > 0).sort((a, b) => b.curtidas - a.curtidas || a.em - b.em).slice(0, 3).forEach((c, k) => { c.posicao = k + 1; });
  return weave(lists);
});
// Tira o que o servidor não quer e repete os patrocinados no meio, um a cada cinco, sempre com o aviso.
export function serve(list, nichos = [], every = 5) {
  const fit = list.filter((c) => !nichos.length || nichos.includes(c.nicho)), ads = fit.filter((c) => c.patrocinado), out = [];
  fit.forEach((c, k) => {
    out.push(c);
    const ad = ads.length && (k + 1) % every === 0 ? ads[Math.floor(k / every) % ads.length] : null;
    if (ad && !out.slice(-every).some((x) => (x.corte ?? x.id) === ad.id) && fit[k + 1]?.id !== ad.id) out.push({ ...ad, id: `${ad.id}-${k}`, corte: ad.id });
  });
  return out;
}

// Demonstração aberta em qualquer navegador: cortes de exemplo, feitos com a arte do próprio bot.
const DEMO = [[8, 'Isac'], [9, 'Fred'], [7, 'Bia'], [8, 'Caio', 960, 540]].map(([tempo, por, largura = 540, altura = 960], k) => ({ id: `demo${k + 1}`, tempo, por, em: 0, largura, altura, curtidas: [12, 48, 7, 31][k], comentarios: [2, 0, 1, 0][k], nicho: ['engracado', 'jogos', 'podcast', 'musica'][k], patrocinado: k === 2, posicao: [3, 1, undefined, 2][k], reacoes: { riso: 4 + k, fogo: 9 - k, caveira: k, choque: 0 }, casa: `Servidor de exemplo ${k + 1}`, icone: null, chave: '', feed: true, video: `/tv/demo/${k + 1}.mp4`, capa: `/tv/demo/${k + 1}.webp` }));

export { DEMO, program };
// fundo: miniatura de poucos pontos. Esticada, já fica borrada, e o celular não precisa borrar nada.
const ready = ({ url, capa, icone, ...x }) => {
  const thumb = (long) => { const k = long / Math.max(x.largura || 9, x.altura || 16); return pack(`${capa}${capa.includes('?') ? '&' : '?'}format=webp&width=${Math.max(8, Math.round((x.largura || 9) * k))}&height=${Math.max(8, Math.round((x.altura || 16) * k))}`); };
  return { ...x, video: pack(url), capa: capa ? thumb(640) : null, fundo: capa ? thumb(40) : null, ...(icone !== undefined && { icone: icone?.startsWith('https:') ? pack(icone) : icone }) };
};
export async function GET(request) {
  const q = new URL(request.url).searchParams, instance = q.get('instance') ?? '';
  if (q.has('demo')) return json({ servidor: 'seu servidor', canal: 'cortes-prontos', demo: true, agora: Date.now(), cortes: DEMO });
  if (!token()) return json({ erro: 'desligada' }, 503);
  if (!VALID.test(instance)) return json({ erro: 'fora' }, 400);
  try {
    const at = await place(instance);
    if (!at) return json({ erro: 'fora' }, 403);
    if (q.get('feed') === 'todos') return json({ agora: Date.now(), cortes: serve(await everyone(), (await hallOf(at.guild).catch(() => null))?.nichos).map(ready) });
    if (q.get('feed') === 'casa') return json({ agora: Date.now(), cortes: (await homeOf(at.guild)).map(ready) });
    const p = await program(at.guild);
    return json({ ...p, agora: Date.now(), cortes: p.cortes.map(ready) });
  } catch (e) {
    console.error(e.message);
    return json({ erro: e.status === 404 ? 'fora' : 'discord' }, e.status === 404 ? 403 : 502);
  }
}
