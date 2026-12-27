// Feed de vários servidores: só entra quem ligou, sem nome de pessoa; curtir e denunciar só com corte assinado e call aberta.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { APP, LIKE, open, seal } = await import('../api/_discord.js');
const tv = await import('../api/tv.js'), acao = await import('../api/acao.js');
const real = globalThis.fetch;
const like = (n) => [{ type: 1, components: [{ type: 2, style: 2, label: String(n), custom_id: LIKE }] }];
const cut = (id, day, extra = {}) => ({ id, author: { id: APP }, timestamp: `2026-12-${day}T18:00:00Z`, mentions: [{ global_name: 'Isac Segredo' }], components: like(3), attachments: [{ id: `a${id}`, content_type: 'video/mp4', url: `https://cdn.discordapp.com/attachments/1/${id}/corte.mp4`, proxy_url: `https://media.discordapp.net/attachments/1/${id}/corte.mp4`, width: 720, height: 1280 }], ...extra });
const hall = (id, extra = {}) => [{ id, type: 0, name: '🎞️・cortes-prontos', permission_overwrites: [], ...extra }];
const world = {
  '/users/@me/guilds?limit=200': [{ id: '1', name: 'Alfa', icon: 'abc' }, { id: '2', name: 'Beta' }, { id: '3', name: 'Fechado' }, { id: '4', name: 'Adulto' }, { id: '5', name: 'Caiu' }],
  '/guilds/1/channels': hall('10'), '/guilds/2/channels': hall('20'), '/guilds/3/channels': hall('30', { permission_overwrites: [{ id: '3', deny: '1024' }] }), '/guilds/4/channels': hall('40', { nsfw: true }),
  '/channels/10/messages?limit=60': [cut('101', '20'), cut('102', '26'), cut('103', '25', { components: [] })],
  '/channels/20/messages?limit=60': [cut('201', '24')],
  '/channels/30/messages?limit=60': [cut('301', '24')], '/channels/40/messages?limit=60': [cut('401', '24')],
  '/channels/20/messages/201': cut('201', '24'), '/channels/10/messages/103': cut('103', '25', { components: [] }),
  [`/applications/${APP}/activity-instances/i-boa-12345`]: { location: { guild_id: '1' }, users: ['u1', 'u2'] },
  '/oauth2/applications/@me': { owner: { id: 'dono' } }, '/users/@me/channels': { id: '99' }, '/channels/99/messages': {},
};
const sent = [];
globalThis.fetch = async (url, o = {}) => {
  const route = String(url).replace('https://discord.com/api/v10', '');
  if (o.method && o.method !== 'GET') { sent.push([o.method, route, JSON.parse(o.body)]); if (o.method === 'PATCH') world[route].components = JSON.parse(o.body).components; }
  return world[route] ? Response.json(structuredClone(world[route])) : new Response('{}', { status: 404 });
};
test.after(() => { globalThis.fetch = real; });
const ask = async (q) => (await tv.GET(new Request(`https://x/api/tv?instance=i-boa-12345&${q}`))).json();
const post = async (body) => { const r = await acao.POST(new Request('https://x/api/acao', { method: 'POST', body: JSON.stringify({ instance: 'i-boa-12345', ...body }) })); return [r.status, await r.json()]; };

test('feed: um de cada servidor por vez; fora quem não ligou, canal fechado, adulto ou com erro', async () => {
  const { cortes } = await ask('feed=todos'), raw = JSON.stringify(cortes);
  assert.deepEqual(cortes.map((c) => [c.casa, c.id, c.curtidas]), [['Alfa', 'a102', 3], ['Beta', 'a201', 3], ['Alfa', 'a101', 3]]);
  assert.doesNotMatch(raw, /Isac|segredo-do/);
  assert.ok(cortes.every((c) => c.video.startsWith('/api/video?') && open(c.chave)));
});

test('curtir: conta no botão do corte, até o número de pessoas na call, e volta atrás', async () => {
  const chave = seal('20', '201');
  const [um, dois, tres] = ['aparelho-1', 'aparelho-2', 'aparelho-3'];
  assert.deepEqual(await post({ acao: 'curtir', chave, eu: um }), [200, { total: 4, meu: true }]);
  assert.deepEqual(await post({ acao: 'curtir', chave, eu: um }), [200, { total: 4, meu: true }]); // o mesmo aparelho não soma de novo
  assert.deepEqual(await post({ acao: 'curtir', chave, eu: dois }), [200, { total: 5, meu: true }]);
  assert.deepEqual(await post({ acao: 'curtir', chave, eu: tres }), [200, { total: 5, meu: false }]); // só duas pessoas
  assert.deepEqual(await post({ acao: 'descurtir', chave, eu: um }), [200, { total: 4, meu: false }]);
  assert.deepEqual(await post({ acao: 'descurtir', chave, eu: um }), [200, { total: 4, meu: false }]);
  assert.deepEqual(await post({ acao: 'curtir', chave, eu: um }), [200, { total: 5, meu: true }]); // e volta a curtir
  // Dois toques no mesmo instante contam os dois.
  assert.deepEqual((await Promise.all([post({ acao: 'reagir', tipo: 'fogo', liga: true, chave, eu: um }), post({ acao: 'reagir', tipo: 'fogo', liga: true, chave, eu: dois })])).map((x) => x[1].erro), ['saiu', 'saiu']);
  assert.equal((await post({ acao: 'curtir', chave: seal('10', '103') }))[0], 409); // saiu do feed
});

test('ação recusada: assinatura trocada, call que não existe, ação inventada', async () => {
  const before = sent.length, chave = seal('20', '201');
  assert.equal((await post({ acao: 'curtir', chave: chave.replace('.201.', '.202.') }))[0], 400);
  assert.equal((await post({ acao: 'curtir', chave: 'x' }))[0], 400);
  assert.equal((await post({ acao: 'curtir', chave, instance: 'i-falsa-99999' }))[0], 502);
  assert.equal((await post({ acao: 'apagar', chave }))[0], 400);
  assert.equal(sent.length, before);
});

test('denúncia: vai uma vez para o dono do bot, com o botão de tirar', async () => {
  const before = sent.length, chave = seal('20', '201');
  await post({ acao: 'denunciar', chave });
  await post({ acao: 'denunciar', chave });
  const made = sent.slice(before);
  assert.deepEqual(made.map((x) => x[1]), ['/users/@me/channels', '/channels/99/messages']);
  assert.equal(made[0][2].recipient_id, 'dono');
  assert.match(JSON.stringify(made[1][2]), /feed:tirar:20:201/);
});

// ---------- nichos, reações, comentários e patrocinado ----------
const { heart, markOf } = await import('../api/_discord.js'), { serve, wants } = tv, { clean, read, write } = await import('../api/_texto.js');
const full = (niche, until = '') => [{ type: 1, components: [{ type: 2, label: '3', custom_id: `feed:curtir:${niche}${until && `:${until}`}` }, { type: 2, label: '2', custom_id: 'feed:r:riso', emoji: { id: '9', name: 'riso' } }] }];

test('marca do corte: nicho, patrocínio com fim, reações; botão antigo continua valendo', () => {
  const soon = Math.floor(Date.now() / 1000 + 60).toString(36), past = Math.floor(Date.now() / 1000 - 60).toString(36);
  assert.deepEqual(markOf({ components: full('jogos', soon) }), { nicho: 'jogos', patrocinado: true, reacoes: { riso: 2 } });
  assert.equal(markOf({ components: full('jogos', past) }).patrocinado, false);
  assert.deepEqual(markOf({ components: like(1) }), { nicho: 'outros', patrocinado: false, reacoes: {} });
  assert.equal(heart({ components: full('x') }).label, '3');
  // Convite só enquanto o anúncio está pago. Vídeo do próprio Vortcy não leva nome de servidor.
  assert.equal(markOf({ components: full('jogos', `${soon}:abcDEF`) }).convite, 'abcDEF');
  assert.equal('convite' in markOf({ components: full('jogos', `${past}:abcDEF`) }), false);
  assert.equal(markOf({ components: full('jogos', `${soon}:a b/c`) }).convite, undefined);
  assert.equal(markOf({ components: [{ type: 1, components: [{ type: 2, label: '0', custom_id: 'feed:curtir:jogos:::v' }] }] }).oficial, true);
});

test('servidor escolhe os nichos; patrocinado entra um a cada cinco, sem repetir colado e só no nicho dele', () => {
  assert.deepEqual(wants('Os melhores cortes.\nNichos do feed: Jogos, Música'), ['jogos', 'musica']);
  assert.deepEqual([wants(''), wants(null), wants('nada')], [[], [], []]);
  const list = Array.from({ length: 14 }, (_, k) => ({ id: `c${k}`, nicho: k % 2 ? 'jogos' : 'estudo', patrocinado: k === 1 })), all = serve(list);
  assert.deepEqual(all.filter((c) => c.corte).map((c) => c.corte), ['c1']); // no quinto lugar ele tinha acabado de passar
  assert.equal(all.length, 15);
  const study = serve(list, ['estudo']);
  assert.ok(study.every((c) => c.nicho === 'estudo') && study.length === 7);
});

test('texto do comentário: sem link, telefone, marcação nem ofensa; nada escapa da formatação', () => {
  for (const bad of ['', 'x'.repeat(141), 'entra em site.com', 'discord.gg/abc', '@everyone oi', '<@123> oi', 'me chama 11 98888-7777', 'seu v1ad0', 's e'.repeat(0) + 'vai se matar']) assert.ok(clean(bad).erro, bad);
  assert.equal(clean('  muito   bom \u200b!').texto, 'muito bom !');
  const raw = write('**Isac** `x`', 'Loja > *top*', 'a_b [link](x) \\ fim');
  assert.deepEqual(read(raw), { nome: '**Isac** `x`', casa: 'Loja > *top*', texto: 'a_b [link](x) \\ fim' });
  assert.equal(read('conversa solta'), null);
});

test('reagir e comentar: conta na mensagem, abre o tópico, assina com o servidor e respeita o ritmo', async () => {
  const chave = seal('20', '201'), r = '/channels/20/messages/201';
  world[r] = cut('201', '24', { components: full('jogos') });
  world['/guilds/1'] = { name: 'Alfa' };
  world[`${r}/threads`] = { id: '201' };
  world['/channels/201/messages'] = {};
  assert.deepEqual(await post({ acao: 'reagir', tipo: 'riso', liga: true, chave }), [200, { total: 3, meu: true }]);
  assert.equal((await post({ acao: 'reagir', tipo: 'inventado', liga: true, chave }))[0], 400);
  assert.equal(world[r].components[0].components[1].emoji.id, '9');
  assert.deepEqual(await post({ acao: 'comentarios', chave }), [200, { lista: [] }]);
  world['/channels/201/messages?limit=60'] = [
    { id: '3', author: { id: 'membro' }, timestamp: '2026-12-26T18:02:00Z', content: 'papo do servidor' },
    { id: '2', author: { id: APP }, timestamp: '2026-12-26T18:01:00Z', content: write('Alguém', 'Alfa', 'brabo') },
  ];
  const before = sent.length, [code, out] = await post({ acao: 'comentar', texto: 'brabo', chave });
  assert.equal(code, 200);
  assert.deepEqual(out.lista.map((x) => [x.nome, x.casa, x.texto]), [['Alguém', 'Alfa', 'brabo']]); // conversa do servidor não sai dele
  assert.deepEqual(sent.slice(before).map((x) => x[1]), [`${r}/threads`, '/channels/201/messages']);
  assert.deepEqual(sent.at(-1)[2].allowed_mentions, { parse: [] });
  assert.equal((await post({ acao: 'comentar', texto: 'de novo', chave }))[0], 429);
  assert.match((await post({ acao: 'comentar', texto: 'olha site.com', chave }))[1].aviso, /link/);
  await post({ acao: 'denunciar', comentario: '1234567890123456', chave });
});

test('aba do servidor mostra todos os cortes, até os que não estão no feed; espera curta do Discord não perde a curtida', async () => {
  const { cortes } = await ask('feed=casa');
  assert.deepEqual(cortes.map((c) => [c.id, c.feed]), [['a101', true], ['a102', true], ['a103', false]]);
  assert.match(cortes[0].fundo ?? '/api/video', /^\/api\/video/);
  world['/channels/10/messages/102'] = cut('102', '26');
  const inner = globalThis.fetch;
  let blocked = 1;
  globalThis.fetch = async (url, o = {}) => (o.method === 'PATCH' && blocked-- > 0 ? Response.json({ retry_after: 0.05 }, { status: 429 }) : inner(url, o));
  try { assert.deepEqual(await post({ acao: 'curtir', chave: seal('10', '102'), eu: 'aparelho-9' }), [200, { total: 4, meu: true }]); assert.equal(blocked, -1); } finally { globalThis.fetch = inner; }
});
