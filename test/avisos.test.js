// Avisos no celular: a página só entrega ao bot, e ele é quem confere o código.
import assert from 'node:assert/strict';
import { test } from 'node:test';
process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { unwrap, wrap } = await import('../api/_caixa.js'), { GET, POST } = await import('../api/avisos.js'), { POST: BOT } = await import('../api/linha.js');
const S = 'segredo-do-teste', state = { ask: null };
const bot = (d) => BOT(new Request('https://vortcy.tech/api/linha', { method: 'POST', body: JSON.stringify({ caixa: wrap(S, { em: Date.now(), ...d }) }) })).then((r) => r.json());
globalThis.fetch = async (_u, o) => { const id = /`([\w-]+)`$/.exec(JSON.parse(o.body).content)[1]; state.ask = unwrap(S, (await bot({ tipo: 'pegar', id })).caixa); await bot({ tipo: 'resposta', id, u: state.ask.u, dados: { ok: true } }); return Response.json({}); };
const good = { codigo: 'abcd-2345', aparelho: { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'p', auth: 'a' } } };
const post = async (b, h = {}) => { const r = await POST(new Request('https://vortcy.tech/api/avisos', { method: 'POST', headers: { host: 'vortcy.tech', origin: 'https://vortcy.tech', 'user-agent': 'Mozilla/5.0 (iPhone; CPU)', 'x-real-ip': h.ip ?? '1', ...h }, body: JSON.stringify(b) })); return { s: r.status, ...await r.json() }; };

test('avisos: só sai a chave pública, e o pedido chega ao bot com o tipo do aparelho', async () => {
  const { chave } = await (await GET(new Request('https://vortcy.tech/api/avisos'))).json();
  assert.equal(Buffer.from(chave, 'base64url').length, 65);
  assert.equal(Buffer.from(chave, 'base64url')[0], 4);
  await bot({ tipo: 'sino', canal: '10', mensagem: '20' });
  assert.equal((await post(good)).ok, true);
  assert.deepEqual([state.ask.acao, state.ask.u, state.ask.nome, state.ask.lugar], ['aviso', '0'.repeat(18), 'iPhone', good.aparelho.endpoint]);
});
test('avisos: outro site, código torto e insistência não passam', async () => {
  assert.equal((await post(good, { origin: 'https://golpe.com' })).s, 403);
  assert.equal((await post({ ...good, codigo: '123' }, { ip: '2' })).s, 400);
  assert.equal((await post({ codigo: 'abcd-2345' }, { ip: '2' })).s, 400);
  for (let n = 0; n < 8; n++) await post(good, { ip: '3' });
  assert.equal((await post(good, { ip: '3' })).s, 429);
});
