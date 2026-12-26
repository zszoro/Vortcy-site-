// Votação do assistir junto: maioria de quem assiste troca o corte para todos, no mesmo instante.
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import test from 'node:test';
import { guide, need, onAir, PAUSE } from '../tv/grade.js';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { APP } = await import('../api/_discord.js');
const { count, follow, GET, merge, newest, POST, vote } = await import('../api/votos.js');
const L = [{ id: 'a', tempo: 10 }, { id: 'b', tempo: 20 }, { id: 'c', tempo: 5 }];

test('maioria: 1 decide sozinho, 2 precisam dos dois, 3 de 2, 4 de 3, 10 de 6', () => {
  assert.deepEqual([1, 2, 3, 4, 10].map(need), [1, 2, 2, 3, 6]);
});

test('grade com ponto de partida: conta do corte marcado, dá a volta e espera a hora da troca', () => {
  const from = { id: 'b', desde: 1000 };
  assert.deepEqual([onAir(L, 1000, from).index, onAir(L, 1000 + 21_000, from).index, onAir(L, 1000 + 27_000, from).index], [1, 2, 0]);
  assert.equal(onAir(L, 1000 + 21_000, from).inicio, 1000 + (20 + PAUSE) * 1000);
  const lap = (35 + 3 * PAUSE) * 1000;
  assert.equal(onAir(L, 1000 + lap * 5 + 3000, from).inicio, 1000 + lap * 5);
  const wait = onAir(L, 0, from);
  assert.deepEqual([wait.index, wait.at, wait.espera], [1, 0, 1]);
  assert.deepEqual(guide(L, 1000, 6, from).map((x) => x.index), [2, 0]);
});

test('voto: conta só quem está assistindo, troca de lado, e a maioria passa ou volta', () => {
  let s = follow(null, L, 0);
  assert.equal(s.id, 'a');
  s = vote(s, 'x', 1, ['x', 'y', 'z'], 100);
  s = vote(s, 'saiu', 1, ['x', 'y', 'z'], 100); // já foi embora
  assert.deepEqual([s.id, count(s, ['x', 'y', 'z'])], ['a', { mais: 1, menos: 0 }]);
  s = vote(s, 'x', -1, ['x', 'y', 'z'], 200);
  s = vote(s, 'y', -1, ['x', 'y', 'z'], 300);
  assert.deepEqual([s.id, s.desde, s.votos], ['c', 2300, {}]); // antes do primeiro vem o último
  s = vote(s, 'x', 1, ['x'], 5000);
  assert.equal(s.id, 'a');
});

test('corte acaba: a votação zera; corte novo só entra na troca; corte apagado sai na hora', () => {
  const s = vote(follow(null, L, 0), 'x', 1, ['x', 'y'], 100), more = [{ id: 'n', tempo: 8 }, ...L];
  assert.equal(follow(s, more, 5000), s);
  const next = follow(s, more, 12_000);
  assert.deepEqual([next.id, next.desde, next.votos, next.lista.length], ['b', 10_600, {}, 4]);
  const gone = follow(s, L.slice(1), 5000);
  assert.deepEqual([gone.id, gone.desde], ['b', 5000]);
  assert.equal(follow(s, [], 5000), null);
});

// ---------- pela API, com Discord de mentira ----------
const real = globalThis.fetch, keys = generateKeyPairSync('ed25519'), mvhd = Buffer.alloc(80);
mvhd.write('mvhd', 20); mvhd.writeUInt32BE(1000, 36); mvhd.writeUInt32BE(12_000, 40);
const cut = (id) => ({ id, author: { id: APP }, timestamp: '2026-12-26T18:00:00Z', attachments: [{ id: `v${id}`, content_type: 'video/mp4', url: `https://cdn.discordapp.com/attachments/1/${id}/c.mp4`, proxy_url: 'https://media.discordapp.net/attachments/1/x' }] });
globalThis.fetch = async (url) => {
  const u = String(url).replace('https://discord.com/api/v10', '');
  if (u.startsWith('https://cdn')) return new Response(mvhd, { status: 206 });
  if (/activity-instances\/i-(boa|outra)-/.test(u)) return Response.json({ location: { guild_id: '1' }, users: ['1', '2'] });
  const r = { '/guilds/1': { name: 'Loja' }, '/guilds/1/channels': [{ id: '9', type: 0, name: 'cortes-prontos' }], '/channels/9/messages?limit=60': [cut('1'), cut('2'), cut('3')], '/applications/@me': { verify_key: keys.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex') } }[u];
  return r ? Response.json(r) : new Response('{}', { status: 404 });
};
test.after(() => { globalThis.fetch = real; });
const headers = (user, { guild = '1', ends = Date.now() + 1e6, key = keys.privateKey } = {}) => { const raw = Buffer.from(JSON.stringify({ application_id: APP, user_id: user, guild_id: guild, expires_at: Math.floor(ends / 1000) })); return { 'x-discord-proxy-payload': raw.toString('base64'), 'x-signature-ed25519': sign(null, raw, key).toString('hex'), 'x-signature-timestamp': '1' }; };
const see = async (instance, eu, h) => (await GET(new Request(`https://x/api/votos?instance=${instance}&eu=${eu}`, { headers: h }))).json();
const cast = async (instance, eu, body, h) => { const r = await POST(new Request('https://x/api/votos', { method: 'POST', headers: h, body: JSON.stringify({ instance, eu, acao: 'votar', ...body }) })); return { status: r.status, ...await r.json() }; };

test('sem assinatura: um voto por aparelho; voto atrasado não conta; quem sai deixa de pesar', async () => {
  const a = 'aparelho-a', b = 'aparelho-b', c = 'aparelho-c', at = 'i-boa-12345';
  const one = await see(at, a);
  assert.deepEqual([one.id, one.ordem, one.pessoas, one.precisa], ['v1', ['v1', 'v2', 'v3'], 1, 1]);
  await see(at, b); await see(at, c);
  let r = await cast(at, a, { rodada: one.desde, voto: 1 });
  assert.deepEqual([r.id, r.pessoas, r.precisa, r.votos, r.meu], ['v1', 3, 2, { mais: 1, menos: 0 }, 1]);
  r = await cast(at, a, { rodada: one.desde, voto: 1 });
  assert.equal(r.votos.mais, 1); // votar duas vezes não soma
  r = await cast(at, b, { rodada: one.desde, voto: 1 });
  assert.equal(r.id, 'v2');
  assert.ok(r.desde > r.agora); // hora marcada para todos
  const late = await cast(at, c, { rodada: one.desde, voto: 1 });
  assert.deepEqual([late.id, late.votos], ['v2', { mais: 0, menos: 0 }]);
  await cast(at, b, { acao: 'sair' }); await cast(at, c, { acao: 'sair' });
  assert.equal((await see(at, a)).precisa, 1);
  assert.equal((await see('i-falsa-12345', a)).erro, 'fora');
});

test('com assinatura: um voto por conta, mesmo em dois aparelhos; assinatura falsa ou vencida não vota', async () => {
  const at = 'i-outra-12345', fake = generateKeyPairSync('ed25519').privateKey, now = await see(at, 'aparelho-a', headers('111'));
  await see(at, 'aparelho-b', headers('222'));
  let r = await cast(at, 'aparelho-a', { rodada: now.desde, voto: 1 }, headers('111'));
  r = await cast(at, 'outro-aparelho', { rodada: now.desde, voto: 1 }, headers('111'));
  assert.deepEqual([r.id, r.pessoas, r.votos.mais], ['v1', 2, 1]);
  for (const h of [undefined, headers('222', { key: fake }), headers('222', { ends: Date.now() - 1e6 })]) assert.equal((await cast(at, 'aparelho-z', { rodada: now.desde, voto: 1 }, h)).status, 401);
  assert.equal((await cast(at, 'aparelho-b', { rodada: now.desde, voto: 1 }, headers('222', { guild: '9' }))).status, 403);
  r = await cast(at, 'aparelho-b', { rodada: now.desde, voto: 1 }, headers('222'));
  assert.equal(r.id, 'v2');
});

test('leitura velha não desfaz: vale a gravação de maior número, e quem saiu não volta', () => {
  const old = { v: 3, id: 'a', desde: 10 }, now = { v: 4, id: 'b', desde: 20 };
  assert.equal(newest([old, null, now, old]), now);
  assert.equal(newest([null, undefined]), null);
  assert.deepEqual(merge({ x: 100, y: -200 }, { x: 90, y: 150, z: 50 }), { x: 100, y: -200, z: 50 });
});

test('memória que falha: 1 em cada 4 leituras vem atrasada e nenhum voto se perde', async () => {
  const saved = new Map(), past = new Map();
  let n = 0;
  globalThis[Symbol.for('@vercel/request-context')] = { get: () => ({ cache: { get: async (k) => structuredClone((++n % 4 === 0 ? past.get(k) : saved.get(k)) ?? saved.get(k)), set: async (k, v) => { past.set(k, saved.get(k)); saved.set(k, structuredClone(v)); }, delete: async () => {}, expireTag: async () => {} } }) };
  try {
    const at = 'i-boa-memoria', ids = ['pessoa-um-1', 'pessoa-dois', 'pessoa-tres'];
    for (const x of ids) await see(at, x);
    for (let k = 0, order = ['v1', 'v2', 'v3', 'v1', 'v2']; k < 4; k++) {
      const s = await see(at, ids[0]);
      assert.deepEqual([s.id, s.pessoas], [order[k], 3]);
      await cast(at, ids[k % 3], { rodada: s.desde, voto: 1 });
      const r = await cast(at, ids[(k + 1) % 3], { rodada: s.desde, voto: 1 });
      assert.equal(r.id, order[k + 1]);
    }
    assert.ok(saved.size && n > 20);
  } finally { delete globalThis[Symbol.for('@vercel/request-context')]; }
});
