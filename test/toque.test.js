// Contagem: só números conhecidos entram, robô declarado não conta, e o bot recebe a soma do dia.
import assert from 'node:assert/strict';
import { test } from 'node:test';
process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { wrap } = await import('../api/_caixa.js'), { POST } = await import('../api/toque.js'), { POST: BOT } = await import('../api/linha.js'), { dayOf } = await import('../api/_toques.js');
const hit = (body, h = {}) => POST(new Request('https://vortcy.tech/api/toque', { method: 'POST', headers: { host: 'vortcy.tech', origin: 'https://vortcy.tech', 'user-agent': 'Mozilla/5.0 (iPhone)', 'x-real-ip': '1', ...h }, body })).then((r) => r.status);
test('toques: soma por dia e por origem, e recusa o que não conhece', async () => {
  assert.deepEqual(await Promise.all(['visita:tiktok', 'visita:tiktok', 'testar:tiktok', 'visita:outro'].map((x) => hit(x))), [204, 204, 204, 204]);
  assert.equal(await hit('visita:<script>'), 400);
  assert.equal(await hit('__proto__:tiktok'), 400);
  assert.equal(await hit('visita:tiktok', { origin: 'https://golpe.com' }), 403);
  assert.equal(await hit('visita:tiktok', { 'user-agent': 'Bytespider' }), 204);
  const r = await (await BOT(new Request('https://vortcy.tech/api/linha', { method: 'POST', body: JSON.stringify({ caixa: wrap('segredo-do-teste', { em: Date.now(), tipo: 'sino', canal: '1', mensagem: '2' }) }) }))).json();
  assert.deepEqual(r.toques[dayOf()], { 'visita:tiktok': 2, 'testar:tiktok': 1, 'visita:outro': 1 });
  for (let n = 0; n < 30; n++) await hit('montar:meta', { 'x-real-ip': '9' });
  assert.equal(await hit('montar:meta', { 'x-real-ip': '9' }), 429);
});
