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
  assert.deepEqual(await post({ acao: 'curtir', chave }), [200, { curtidas: 4 }]);
  assert.deepEqual(await post({ acao: 'curtir', chave }), [200, { curtidas: 5 }]);
  assert.deepEqual(await post({ acao: 'curtir', chave }), [200, { curtidas: 5 }]); // só duas pessoas
  assert.deepEqual(await post({ acao: 'descurtir', chave }), [200, { curtidas: 4 }]);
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
