// Venda da key: só vale a conta que o bot mandou, o Pix sai com o valor certo e a key só aparece depois de paga.
import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { GET, POST } = await import('../api/assinar.js');
const { keyOf, readTicket, wrap } = await import('../api/_caixa.js');
const made = [], bills = new Map();
globalThis.fetch = async (url, o = {}) => {
  const u = String(url), res = (x, status = 200) => Response.json(x, { status });
  if (u.endsWith('/v1/payments')) { const b = JSON.parse(o.body), id = 1000 + made.length; if (b.payer.email === 'dono@loja.com') return res({ message: 'payer igual ao vendedor' }, 400); made.push({ b, h: o.headers }); bills.set(String(id), { id, status: 'pending', external_reference: b.external_reference, transaction_amount: b.transaction_amount }); return res({ id, point_of_interaction: { transaction_data: { qr_code: `PIX-${id}`, qr_code_base64: 'AA' } } }); }
  const id = u.split('/').at(-1);
  return bills.has(id) ? res(bills.get(id)) : res({}, 404);
};
const post = async (x, ip = '1') => { const r = await POST(new Request('https://x/api/assinar', { method: 'POST', headers: { 'x-real-ip': ip }, body: JSON.stringify(x.caixa ? x : { email: 'ana@gmail.com', ...x }) })); return { s: r.status, ...await r.json() }; };
const get = async (q = '') => (await GET(new Request(`https://x/api/assinar?${q}`))).json();
const conta = (x) => ({ em: Date.now(), chave: 'CHAVE-SECRETA', preco: 990, cara: 1490, meses: [1, 3], ...x });

test('conta: sem o bot não vende; falsa ou velha não entra', async () => {
  assert.deepEqual(await get(), { ligado: false });
  assert.equal((await post({ meses: 1 })).s, 503);
  assert.equal((await post({ caixa: wrap('outro', conta()) })).s, 403);
  assert.equal((await post({ caixa: wrap('segredo-do-teste', conta({ em: Date.now() - 300_000 })) })).s, 403);
  assert.equal((await post({ caixa: 'lixo' })).s, 403);
  assert.equal((await post({ caixa: wrap('segredo-do-teste', conta()) })).s, 200);
  assert.deepEqual(await get(), { ligado: true, preco: 990, cara: 1490, meses: [1, 3] });
});
test('key: só aparece com o Pix aprovado, no valor certo e do pedido certo', async () => {
  const a = await post({ meses: 3, cents: 1, preco: 1 }), ver = (id = a.id, pedido = a.pedido) => get(`pix=${id}&pedido=${pedido}`);
  assert.equal(a.s, 200);
  assert.equal(made[0].b.transaction_amount, 29.7);
  assert.equal(made[0].h.authorization, 'Bearer CHAVE-SECRETA');
  assert.deepEqual(readTicket('segredo-do-teste', a.pedido), { meses: 3, cents: 2970 });
  assert.doesNotMatch(JSON.stringify([a, await get(), await ver()]), /SECRETA|VORTCY-/);
  assert.deepEqual(await ver(), { status: 'pending' });
  const bill = bills.get(a.id);
  Object.assign(bill, { status: 'approved', transaction_amount: 1 });
  assert.deepEqual(await ver(), { status: 'pending' }); // pagou menos
  bill.transaction_amount = 29.7;
  const d = await ver();
  assert.deepEqual(d, { status: 'approved', key: keyOf('segredo-do-teste', a.pedido), meses: 3, cara: false });
  assert.match(d.key, /^VORTCY(-[0-9A-HJKMNP-TV-Z]{4}){4}$/);
  assert.equal((await ver()).key, d.key); // recarregar mostra a mesma
  assert.equal((await ver(a.id, a.pedido.slice(0, -1))).erro, 'fora');
  assert.equal((await ver(a.id, a.pedido.replace('k-3-', 'k-9-'))).erro, 'fora');
  bills.set('5555', { id: 5555, status: 'approved', external_reference: 'outra venda', transaction_amount: 99 });
  assert.deepEqual(await ver('5555'), { status: 'fora' }); // venda de outra pessoa não vira key
  bill.status = 'refunded';
  assert.deepEqual(await ver(), { status: 'refunded' });
  assert.notEqual((await post({ meses: 3 })).pedido, a.pedido);
  assert.equal((await post({ meses: 2 })).s, 400);
});
test('limite: a mesma pessoa não abre Pix sem parar', async () => {
  for (let n = 0; n < 8; n++) await post({ meses: 1 }, '9');
  assert.equal((await post({ meses: 1 }, '9')).s, 429);
});

test('key com a cara do cliente: preço próprio, e o tipo vai assinado no pedido', async () => {
  const a = await post({ meses: 1, tipo: 'cara', cara: 1 });
  assert.equal(made.at(-1).b.transaction_amount, 14.9);
  assert.deepEqual(readTicket('segredo-do-teste', a.pedido), { meses: 1, cents: 1490, cara: true });
  Object.assign(bills.get(a.id), { status: 'approved' });
  assert.equal((await get(`pix=${a.id}&pedido=${a.pedido}`)).cara, true);
});

test('e-mail: obrigatório, vai no pedido, e o do próprio vendedor não trava a venda', async () => {
  for (const email of ['', 'ana', 'ana@', 'ana@gmail', 'a b@gmail.com', '<x>@gmail.com', `${'a'.repeat(99)}@gmail.com`, 5, null]) assert.equal((await post({ meses: 1, email }, '20')).s, 400, String(email));
  assert.equal((await post({ meses: 1, email: ' Bia.Lima+x@Hotmail.com.br ' }, '20')).s, 200);
  assert.deepEqual([made.at(-1).b.payer.email, made.at(-1).b.metadata], ['bia.lima+x@hotmail.com.br', { email: 'bia.lima+x@hotmail.com.br' }]);
  const a = await post({ meses: 1, email: 'dono@loja.com' }, '20');
  assert.equal(a.s, 200);
  assert.match(made.at(-1).b.payer.email, /^cliente\.\w+@example\.com$/); assert.equal(made.at(-1).b.metadata.email, 'dono@loja.com');
  assert.doesNotMatch(JSON.stringify(a), /loja\.com/);
});
