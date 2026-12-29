import assert from 'node:assert/strict';
import test from 'node:test';
process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { GET, POST } = await import('../api/estado.js');
const { wrap } = await import('../api/_caixa.js');
const post = (x) => POST(new Request('https://x', { method: 'POST', body: JSON.stringify({ caixa: x }) })).then((r) => r.status);
test('erros: só o bot escreve, a página mostra só a quantidade e o conteúdo vai para os registros', async (t) => {
  const said = []; t.mock.method(console, 'log', (s) => said.push(s));
  assert.deepEqual(await (await GET(new Request('https://x/api/estado?erros'))).json(), { ligado: false });
  const d = { tipo: 'erros', em: Date.now(), lista: [{ id: 1, resumo: 'o .play não toca' }], mapa: { nome: 'x'.repeat(7000) } };
  assert.equal(await post(wrap('outro', d)), 403);
  assert.equal(await post(wrap('segredo-do-teste', { ...d, em: Date.now() - 600_000 })), 403);
  assert.equal(await post(wrap('segredo-do-teste', d)), 200);
  const out = await (await GET(new Request('https://x/api/estado?erros'))).json();
  assert.deepEqual(Object.keys(out), ['ligado', 'abertos', 'partes', 'em']); assert.equal(out.abertos, 1);
  assert.match(said[0], /1\/5\n.*\.play/); assert.equal(said.length, 1);
  await GET(new Request('https://x/api/estado?erros')); assert.equal(said.length, 1, 'abrir de novo em seguida não repete');
  await GET(new Request('https://x/api/estado?erros=5')); assert.match(said[1], /5\/5/);
});
