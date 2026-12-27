import test from 'node:test';
import assert from 'node:assert/strict';
import { escolhe, limpa } from '../api/avaliacoes.js';

const m = (id, content, extra = {}) => ({ type: 0, content, author: { id, username: `u${id}`, global_name: `Pessoa ${id}` }, ...extra });
test('avaliações: limpa o texto e guarda só a mais nova de cada pessoa, sem bot', () => {
  assert.equal(limpa('**Muito bom** <@123> https://x.com/a <:gg:99> @everyone'), 'Muito bom');
  const r = escolhe([m('1', 'chegou na hora, recomendo'), m('1', 'mensagem antiga da mesma pessoa'), m('2', 'ok'), m('3', 'https://golpe.com'), { ...m('4', 'sou um robô falando bem'), author: { id: '4', username: 'b', bot: true } }, m('5', 'x'.repeat(400)), m('6', 'entrou no servidor agora', { type: 7 })]);
  assert.deepEqual(r.map((x) => x.nome), ['Pessoa 1', 'Pessoa 5']);
  assert.ok(r[1].texto.length <= 180);
});
