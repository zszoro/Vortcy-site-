// Conta no site: ninguém entra como outra pessoa, e o pedido só vai para o bot com a conta certa.
import assert from 'node:assert/strict';
import { test } from 'node:test';
process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { unwrap, wrap } = await import('../api/_caixa.js'), { GET, POST } = await import('../api/conta.js'), { POST: BOT } = await import('../api/linha.js'), { APP } = await import('../api/_discord.js');
const S = 'segredo-do-teste', U = '111111111111111111', V = '222222222222222222', state = { app: APP, redirect: [], rings: [], reply: null, bell: 200 };
const call = async (h, r) => { const x = await h(r); return { s: x.status, cookie: x.headers.get('set-cookie')?.split(';')[0], raw: x.headers.get('set-cookie'), ...await x.json() }; };
const bot = (d) => call(BOT, new Request('https://vortcy.tech/api/linha', { method: 'POST', body: JSON.stringify({ caixa: wrap(S, { em: Date.now(), ...d }) }) }));
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  if (u.endsWith('/oauth2/@me')) return o.headers.authorization === 'Bearer token-bom-do-discord' ? Response.json({ application: { id: state.app }, user: { id: U, username: 'ana', global_name: 'Ana', avatar: 'a'.repeat(32) } }) : Response.json({}, { status: 401 });
  if (u.endsWith('/applications/@me')) return Response.json({ redirect_uris: state.redirect });
  if (u.includes('/channels/10/messages/20')) {
    if (state.bell !== 200) return Response.json({}, { status: state.bell });
    const id = /`([\w-]+)`$/.exec(JSON.parse(o.body).content)[1]; state.rings.push(id);
    const ask = unwrap(S, (await bot({ tipo: 'pegar', id })).caixa); state.ask = ask;
    if (state.reply) await bot({ tipo: 'resposta', id, u: ask.u, dados: state.reply(ask) });
    return Response.json({});
  }
  throw new Error(u);
};
const post = (b, { cookie, origin = 'https://vortcy.tech' } = {}) => call(POST, new Request('https://vortcy.tech/api/conta', { method: 'POST', headers: { host: 'vortcy.tech', ...(origin && { origin }), ...(cookie && { cookie }) }, body: JSON.stringify(b) }));
const get = (q = '', cookie) => call(GET, new Request(`https://vortcy.tech/api/conta${q}`, { headers: cookie ? { cookie } : {} }));
const pass = (x = {}) => wrap(S, { tipo: 'entrar', u: V, n: 'Bia', a: '', em: Date.now(), x: Math.random().toString(36), ...x });

test('entrar: só com token dado a este bot, ou com o link do bot, uma vez', async () => {
  assert.equal((await get()).eu, null);
  assert.equal((await post({ discord: 'token-de-outro-lugar' })).s, 400);
  state.app = '999'; assert.equal((await post({ discord: 'token-bom-do-discord' })).s, 400); state.app = APP; // token de outro aplicativo
  const a = await post({ discord: 'token-bom-do-discord' });
  assert.deepEqual([a.s, a.eu.id, a.eu.nome], [200, U, 'Ana']);
  assert.match(a.raw, /HttpOnly; Secure; SameSite=Lax/);
  assert.doesNotMatch(decodeURIComponent(a.cookie), new RegExp(U));
  assert.equal((await get('', a.cookie)).eu.id, U);
  const link = pass();
  assert.equal((await post({ ver: link })).quem.nome, 'Bia'); // olhar não gasta
  assert.equal((await post({ link })).eu.id, V);
  assert.match((await post({ link })).erro, /já foi usado/);
  assert.equal((await post({ link: pass({ em: Date.now() - 11 * 60_000 }) })).s, 400);
  assert.equal((await post({ link: wrap('outro', { tipo: 'entrar', u: V, em: Date.now(), x: '1' }) })).s, 400);
  assert.equal((await post({ link: pass() }, { origin: 'https://golpe.com' })).s, 403);
  assert.equal((await post({ link: pass() }, { origin: null })).s, 403);
  // Recado cifrado de outro tipo não serve de sessão, e sessão velha cai.
  for (const d of [{ tipo: 'entrar', u: U, em: Date.now() }, { tipo: 'sessao', u: U, em: Date.now() - 31 * 86_400_000 }]) assert.equal((await get('', `__Host-vortcy=${encodeURIComponent(wrap(S, d))}`)).eu, null);
});

test('pedido: vai com a conta da sessão, e a resposta é só de quem pediu', async () => {
  const { cookie: ana } = await post({ discord: 'token-bom-do-discord' }), { cookie: bia } = await post({ link: pass() });
  assert.equal((await post({ acao: 'eu' })).s, 401);
  assert.match((await post({ acao: 'eu' }, { cookie: ana })).erro, /reiniciando/); // o bot ainda não disse onde está o sino
  assert.equal((await bot({ tipo: 'sino', canal: '10', mensagem: '20' })).ok, true);
  state.reply = (ask) => ({ eco: ask.acao });
  assert.equal((await post({ acao: 'eu', u: V, id: 'x', tipo: 'sino' }, { cookie: ana })).eco, 'eu');
  assert.deepEqual([state.ask.u, state.ask.tipo], [U, 'pedido']);
  await post({ acao: 'ia', g: '5', texto: 'oi', botao: 'sim:1', u: V, extra: 1 }, { cookie: ana });
  assert.deepEqual([state.ask.g, state.ask.texto, state.ask.botao, state.ask.u, state.ask.extra], ['5', 'oi', 'sim:1', U, undefined]);
  assert.equal((await get(`?resposta=${state.rings.at(-1)}`, bia)).erro, 'fora');
  assert.equal((await get(`?resposta=${state.rings.at(-1)}`, ana)).eco, 'ia');
  assert.equal((await get(`?resposta=${state.rings.at(-1)}`)).s, 401);
  assert.equal((await bot({ tipo: 'pegar', id: state.rings.at(-1) })).caixa, null); // o pedido sai uma vez
  assert.equal((await post({ acao: 'constructor' }, { cookie: ana })).s, 400);
  assert.equal((await post({ acao: 'cara', g: '5', foto: `data:image/png;base64,${'A'.repeat(700_000)}` }, { cookie: ana })).s, 400);
  state.bell = 404; assert.match((await post({ acao: 'eu' }, { cookie: ana })).erro, /Não consegui falar/); state.bell = 200;
  assert.match((await post({ acao: 'eu' }, { cookie: ana })).erro, /reiniciando/);
});

test('linha: só o bot escreve', async () => {
  const bad = (caixa) => call(BOT, new Request('https://x/', { method: 'POST', body: JSON.stringify({ caixa }) }));
  assert.equal((await bad(wrap('outro', { tipo: 'sino', canal: '1', mensagem: '2', em: Date.now() }))).s, 403);
  assert.equal((await bad(wrap(S, { tipo: 'sino', canal: '1', mensagem: '2', em: Date.now() - 300_000 }))).s, 403);
  assert.equal((await bad(null)).s, 403);
});

test('loja: a vitrine abre sem entrar, nome que não existe não chama o bot e o pedido é só de quem comprou', async () => {
  const { cookie: ana } = await post({ discord: 'token-bom-do-discord' }), { cookie: bia } = await post({ link: pass() });
  await bot({ tipo: 'sino', canal: '10', mensagem: '20', lojas: ['ze', 'loja-do-ze', '../x'] });
  state.reply = (ask) => (ask.passo === 'vitrine' ? { nome: 'Zé', grupos: [] } : { pedido: { id: 'v0123456789', eco: ask } });
  let rings = state.rings.length;
  const v = await get('?loja=loja-do-ze');
  assert.deepEqual([v.s, v.eu, v.loja.nome, state.ask.u, state.ask.passo], [200, null, 'Zé', '0'.repeat(18), 'vitrine']);
  await get('?loja=loja-do-ze'); assert.equal(state.rings.length, rings + 1); // a segunda visita não toca o sino
  for (const x of ['nao-tem', '../x', '', 'LOJA']) assert.equal((await get(`?loja=${encodeURIComponent(x)}`)).s, 404, x);
  assert.equal(state.rings.length, rings + 1);
  assert.equal((await post({ acao: 'loja', loja: 'loja-do-ze', passo: 'comprar', produto: 'p1', qtd: 1 })).s, 401);
  const d = await post({ acao: 'loja', loja: 'loja-do-ze', passo: 'comprar', produto: 'p1', qtd: '2', u: V, g: '9' }, { cookie: ana }), e = d.pedido.eco;
  assert.deepEqual([e.u, e.loja, e.passo, e.produto, e.qtd, e.g], [U, 'loja-do-ze', 'comprar', 'p1', 2, undefined]);
  rings = state.rings.length; await get('?loja=loja-do-ze'); assert.equal(state.rings.length, rings + 1); // vendeu: o estoque é buscado de novo
  assert.equal((await post({ acao: 'loja', loja: 'loja-do-ze', passo: 'vitrine' }, { cookie: ana })).pedido.eco.passo, ''); // passo fora da lista não passa
  // O aviso do bot chega sem sino, e só a conta certa lê.
  assert.equal((await bot({ tipo: 'pedido', pedido: 'v0123456789', u: U, dados: { pedido: { estado: 'entregue' } } })).ok, true);
  rings = state.rings.length;
  assert.equal((await get('?pedido=v0123456789', ana)).pedido.estado, 'entregue');
  assert.equal((await get('?pedido=v0123456789', bia)).nada, true);
  assert.equal((await get('?pedido=v0123456789')).s, 401);
  assert.equal(state.rings.length, rings);
  // O visual mudou: a vitrine guardada sai, e o pedido à IA vai com a conta certa.
  rings = state.rings.length; await get('?loja=loja-do-ze'); await bot({ tipo: 'vitrine', loja: 'loja-do-ze' }); await get('?loja=loja-do-ze'); assert.equal(state.rings.length, rings + 1);
  const c = (await post({ acao: 'loja', loja: 'loja-do-ze', passo: 'conversar', texto: 'x'.repeat(5000), u: V }, { cookie: ana })).pedido.eco; assert.deepEqual([c.u, c.passo, c.texto.length], [U, 'conversar', 1200]);
  assert.equal((await bot({ tipo: 'pedido', pedido: '../a', u: U, dados: {} })).s, 403);
});
