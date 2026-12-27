// Pagamento pelo site: só vale a conta que o bot mandou, o Pix sai com o valor certo e a chave nunca aparece.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { codeOf, GET, POST } = await import('../api/assinar.js');
const { readTicket, wrap } = await import('../api/_caixa.js');
const G = '123456789012345678', F = '223456789012345678', C = '323456789012345678', made = [], bills = new Map();
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), res = (x, status = 200) => Response.json(x, { status });
  if (u.includes('/invites/bom')) return res({ guild: { id: G } });
  if (u.includes('/invites/semBot')) return res({ guild: { id: F } });
  if (u.includes('/invites/')) return res({}, 404);
  if (u.endsWith(`/guilds/${G}`)) return res({ id: G, name: 'Loja', icon: null });
  if (u.endsWith(`/guilds/${C}`)) return res({ id: C, name: 'Amigo', icon: 'x' });
  if (u.includes('/guilds/')) return res({}, 404);
  if (u.endsWith('/v1/payments')) { const b = JSON.parse(o.body), id = 1000 + made.length; made.push({ b, h: o.headers }); bills.set(String(id), { id, status: 'pending', external_reference: b.external_reference }); return res({ id, point_of_interaction: { transaction_data: { qr_code: `PIX-${id}`, qr_code_base64: 'AA' } } }); }
  const id = u.split('/').at(-1);
  return bills.has(id) ? res(bills.get(id)) : res({}, 404);
};
const post = async (x, ip = '1') => { const r = await POST(new Request('https://x/api/assinar', { method: 'POST', headers: { 'x-real-ip': ip }, body: JSON.stringify(x) })); return { s: r.status, ...await r.json() }; };
const get = async (q = '') => (await GET(new Request(`https://x/api/assinar?${q}`))).json();
const conta = (x) => ({ em: Date.now(), chave: 'CHAVE-SECRETA', preco: 990, meses: [1, 3], cortesia: [C], ...x });

test('convite: link, código e número do servidor', () => {
  assert.deepEqual(['https://discord.gg/abc123', 'discord.com/invite/abc123?event=1', ' abc123 '].map((x) => codeOf(x).convite), ['abc123', 'abc123', 'abc123']);
  assert.equal(codeOf(G).id, G);
  for (const x of ['', 'https://site.com/abc', '../guilds', 'a b']) assert.equal(codeOf(x).convite, undefined);
});
test('conta: sem o bot não vende; falsa ou velha não entra', async () => {
  assert.deepEqual(await get(), { ligado: false });
  assert.equal((await post({ servidor: G, meses: 1 })).s, 503);
  assert.equal((await post({ caixa: wrap('outro', conta()) })).s, 403);
  assert.equal((await post({ caixa: wrap('segredo-do-teste', conta({ em: Date.now() - 300_000 })) })).s, 403);
  assert.equal((await post({ caixa: 'lixo' })).s, 403);
  assert.equal((await post({ caixa: wrap('segredo-do-teste', conta()) })).s, 200);
  assert.deepEqual(await get(), { ligado: true, preco: 990, meses: [1, 3] });
});
test('servidor: acha pelo convite, pede para adicionar o bot e reconhece cortesia', async () => {
  assert.equal((await get('servidor=discord.gg/bom')).servidor.nome, 'Loja');
  assert.match((await get('servidor=semBot')).adicionar, new RegExp(`guild_id=${F}`));
  assert.match((await get('servidor=vencido')).erro, /não existe/);
  assert.equal((await get(`servidor=${C}`)).servidor.cortesia, true);
  assert.match((await post({ servidor: C, meses: 1 })).erro, /de graça/);
});
test('Pix: valor do dono, mesmo Pix ao recarregar, novo depois de pago, e nada de chave na resposta', async () => {
  const a = await post({ servidor: G, meses: 3, cents: 1, preco: 1 });
  assert.equal(a.s, 200);
  assert.equal(made[0].b.transaction_amount, 29.7);
  assert.equal(made[0].h.authorization, 'Bearer CHAVE-SECRETA');
  assert.deepEqual(readTicket('segredo-do-teste', a.pedido), { servidor: G, meses: 3, cents: 2970 });
  assert.doesNotMatch(JSON.stringify([a, await get(), await get(`servidor=${G}`)]), /SECRETA/);
  assert.equal((await post({ servidor: G, meses: 3 })).id, a.id);
  assert.equal(made.length, 1);
  assert.equal((await get(`pix=${a.id}&pedido=${a.pedido}`)).status, 'pending');
  bills.get(a.id).status = 'approved';
  assert.equal((await get(`pix=${a.id}&pedido=${a.pedido}`)).status, 'approved');
  assert.equal((await get(`pix=${a.id}&pedido=${a.pedido.slice(0, -1)}`)).erro, 'fora');
  bills.set('5555', { id: 5555, status: 'approved', external_reference: 'outra venda' });
  assert.equal((await get(`pix=5555&pedido=${a.pedido}`)).status, 'fora'); // venda de outra pessoa não aparece
  assert.notEqual((await post({ servidor: G, meses: 3 })).id, a.id);
  assert.equal((await post({ servidor: G, meses: 2 })).s, 400);
  assert.equal((await post({ servidor: F, meses: 1 })).s, 400);
});
test('limite: a mesma pessoa não abre Pix sem parar', async () => {
  for (let n = 0; n < 8; n++) await post({ servidor: G, meses: 1 }, '9');
  assert.equal((await post({ servidor: G, meses: 1 }, '9')).s, 429);
});
