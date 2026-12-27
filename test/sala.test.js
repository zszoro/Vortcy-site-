// Sala de música: só o bot grava, a página lê, e todos tocam no mesmo ponto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { clock, offset, onNow } from '../musica/fila.js';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { clean, GET, POST, stamp } = await import('../api/sala.js');
const sala = 'sala-de-teste-0001', post = (x) => POST(new Request('https://x/api/sala', { method: 'POST', body: JSON.stringify(x) })), get = async (q) => (await GET(new Request(`https://x/api/sala?${q}`))).json();
const faixa = (ini, extra) => ({ id: 'abcdefghijk', titulo: 'Uma', canal: 'C', ini, dur: 100, ...extra });

test('gravar: sem a assinatura do bot, velho ou repetido, não entra', async () => {
  const hora = Date.now(), corpo = JSON.stringify([faixa(hora), faixa(hora - 900_000)]), sinal = stamp(sala, hora, corpo);
  assert.equal((await post({ sala, hora, corpo, sinal: 'x' })).status, 403);
  assert.equal((await post({ sala: 'outra-sala-teste-1', hora, corpo, sinal })).status, 403);
  assert.equal((await post({ sala, hora: hora - 300_000, corpo, sinal: stamp(sala, hora - 300_000, corpo) })).status, 400);
  assert.equal((await post({ sala, hora, corpo, sinal })).status, 200);
  assert.equal((await post({ sala, hora, corpo, sinal })).status, 409);
  const x = await get(`s=${sala}`);
  assert.deepEqual([x.v, x.faixas.length, x.faixas[0].titulo], [hora, 1, 'Uma']); // a que já acabou não vai
  assert.deepEqual((await get('s=sala-que-nao-existe')).faixas, []);
  assert.ok(Math.abs((await get('hora=1')).agora - Date.now()) < 1000);
  assert.equal((await GET(new Request('https://x/api/sala?s=../a'))).status, 400);
  assert.deepEqual(clean([{ id: '"><script>', ini: 1, dur: 1 }, faixa(5, { alt: ['ruim', 'zzzzzzzzzzz'], outro: 1 })]), [{ id: 'abcdefghijk', titulo: 'Uma', canal: 'C', ini: 5, dur: 100, alt: ['zzzzzzzzzzz'] }]);
});
test('ponto da música: igual para todos, com contagem antes de começar', () => {
  const list = [faixa(10_000), faixa(112_000, { titulo: 'Duas' })];
  assert.deepEqual([onNow(list, 40_000).segundo, onNow(list, 4000).antes, onNow(list, 111_000).faixa.titulo, onNow(list, 111_000).antes], [30, 6, 'Duas', 1]);
  assert.equal(onNow(list, 999_999).faixa, null);
  assert.equal(clock(245.9), '4:05');
  assert.equal(offset([{ demora: 90, erro: 5 }, { demora: 20, erro: 7 }]), 7);
});
