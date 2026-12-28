import assert from 'node:assert/strict';
import test from 'node:test';
process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { GET, POST } = await import('../api/estado.js');
const caixa = await import('../api/assinar.js');
const { wrap } = await import('../api/_caixa.js');
const post = (x, api = { POST }) => api.POST(new Request('https://x', { method: 'POST', body: JSON.stringify({ caixa: x }) })).then((r) => r.status);
test('estado: só o bot escreve, e a versão aparece sem mais nada', async () => {
  assert.deepEqual(await (await GET()).json(), { ligado: false });
  const d = { tipo: 'estado', em: Date.now(), desde: Date.now() - 5000, versao: 'abc1234', falhou: null, extra: 'x' };
  assert.equal(await post(wrap('outro', d)), 403);
  assert.equal(await post(wrap('segredo-do-teste', { ...d, em: Date.now() - 600_000 })), 403);
  assert.equal(await post(wrap('segredo-do-teste', { ...d, tipo: 'conta' })), 403);
  assert.equal(await post(wrap('segredo-do-teste', d), caixa), 403); // recado de estado não vira conta
  assert.equal(await post(wrap('segredo-do-teste', d)), 200);
  const out = await (await GET()).json();
  assert.deepEqual(Object.keys(out), ['ligado', 'versao', 'desde', 'visto', 'conta']);
  assert.equal(out.versao, 'abc1234');
});
