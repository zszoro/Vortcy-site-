// node --test. Discord de mentira: confere que a TV só mostra os cortes da call certa e que todos veem o mesmo ponto.
import assert from 'node:assert/strict';
import test from 'node:test';
import { guide, onAir, PAUSE, total } from '../tv/grade.js';

process.env.DISCORD_TOKEN = 'segredo-do-teste';
const { APP, pack, unpack } = await import('../api/_discord.js');
const tv = await import('../api/tv.js'), video = await import('../api/video.js');
const mvhd = (scale, n, long = false) => { const b = Buffer.alloc(80); b.write('mvhd', 20); if (long) { b[24] = 1; b.writeUInt32BE(scale, 44); b.writeBigUInt64BE(BigInt(n), 48); } else { b.writeUInt32BE(scale, 36); b.writeUInt32BE(n, 40); } return b; };

test('grade: no mesmo instante, a mesma cena; dá a volta e mostra a hora certa do próximo', () => {
  const list = [{ tempo: 10 }, { tempo: 20 }, { tempo: 5 }], turn = Math.round(total(list) * 1000), base = Math.ceil(1.7e12 / turn) * turn;
  assert.equal(onAir([], 5), null);
  const a = onAir(list, base + 12_000), b = onAir(list, base + 12_000 + turn * 7);
  assert.equal(a.index, 1);
  assert.ok(Math.abs(a.at - (12 - 10 - PAUSE)) < 0.01 && Math.abs(a.at - b.at) < 0.01);
  assert.ok(onAir(list, base + 10_300).at <= 10); // no respiro, segura o fim
  const g = guide(list, base + 12_000);
  assert.deepEqual(g.map((x) => x.index), [2, 0]);
  assert.equal(onAir(list, g[0].when + 5).index, 2);
  assert.equal(onAir(list, g[1].when + 5).index, 0);
});

test('endereço assinado: não aceita outro site, assinatura trocada nem link vencido', () => {
  const now = Date.now(), q = (s) => new URL(s, 'https://x').searchParams, good = pack('https://cdn.discordapp.com/attachments/1/2/corte.mp4?ex=1', now);
  assert.equal(unpack(q(good), now), 'https://cdn.discordapp.com/attachments/1/2/corte.mp4?ex=1');
  assert.equal(unpack(q(good), now + 9 * 3_600_000), null);
  assert.equal(unpack(q(good.replace(/s=(.)/, (_m, c) => `s=${c === 'A' ? 'B' : 'A'}`)), now), null);
  for (const u of ['http://cdn.discordapp.com/attachments/1', 'https://evil.com/attachments/1', 'https://cdn.discordapp.com/emojis/1', 'https://169.254.169.254/attachments/x']) assert.equal(unpack(q(pack(u, now)), now), null, u);
  assert.equal(unpack(q('/api/video'), now), null);
});

test('duração lida do MP4, nas duas versões do formato', () => {
  assert.equal(tv.lengthOf(mvhd(1000, 17_200)), 17.2);
  assert.equal(tv.lengthOf(mvhd(600, 6000, true)), 10);
  assert.equal(tv.lengthOf(Buffer.from('nada')), 0);
});

const real = globalThis.fetch;
function discord({ channels, messages, instances = { 'i-boa-12345': 'g1' } }) {
  const asked = [];
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url);
    asked.push(u);
    if (u.startsWith('https://cdn.discordapp.com/')) { assert.equal(o.headers?.Authorization, undefined); return new Response(mvhd(1000, 12_000), { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 0-79/80' } }); }
    assert.equal(o.headers.Authorization, 'Bot segredo-do-teste');
    const inst = /activity-instances\/(.+)$/.exec(u)?.[1];
    if (inst) return instances[inst] ? Response.json({ location: { guild_id: instances[inst] } }) : new Response('{}', { status: 404 });
    if (/\/guilds\/\w+$/.test(u)) return Response.json({ name: 'Loja do Fred' });
    if (/\/channels$/.test(u)) return Response.json(channels);
    if (/\/messages/.test(u)) return Response.json(messages);
    throw new Error(u);
  };
  return asked;
}
const ask = (i) => tv.GET(new Request(`https://vortcy.vercel.app/api/tv?instance=${i}`));
const cut = (id, extra = {}) => ({ author: { id: APP }, timestamp: '2026-12-26T18:00:00Z', mentions: [{ global_name: 'Isac' }], attachments: [{ id, content_type: 'video/mp4', url: `https://cdn.discordapp.com/attachments/1/${id}/corte.mp4`, proxy_url: `https://media.discordapp.net/attachments/1/${id}/corte.mp4`, width: 720, height: 1280 }], ...extra });

test('TV: só os cortes do bot, do canal público daquela call; sem call de verdade, nada', async (t) => {
  t.after(() => { globalThis.fetch = real; });
  const asked = discord({
    channels: [{ id: '9', type: 0, name: '🎞️・cortes-prontos', permission_overwrites: [{ id: 'g1', deny: '2048' }] }, { id: '8', type: 0, name: 'segredos' }],
    messages: [cut('a1'), cut('a2', { author: { id: 'outro' } }), cut('a3', { attachments: [{ id: 'x', content_type: 'image/png' }] })],
  });
  assert.equal((await ask('i-falsa-999')).status, 403);
  assert.equal((await ask('../guilds/1')).status, 400);
  const res = await ask('i-boa-12345'), body = await res.json(), raw = JSON.stringify(body);
  assert.equal(body.servidor, 'Loja do Fred');
  assert.deepEqual(body.cortes.map((c) => [c.id, c.tempo, c.por]), [['a1', 12, 'Isac']]);
  assert.doesNotMatch(raw, /segredo|discordapp/);
  assert.ok(asked.some((u) => u.includes('/channels/9/messages')) && !asked.some((u) => u.includes('/channels/8')));
  const play = await video.GET(new Request(`https://vortcy.vercel.app${body.cortes[0].video}`, { headers: { range: 'bytes=0-79' } }));
  assert.deepEqual([play.status, play.headers.get('content-type'), play.headers.get('content-range')], [206, 'video/mp4', 'bytes 0-79/80']);
  assert.equal((await video.GET(new Request('https://vortcy.vercel.app/api/video?u=x&e=9&s=y'))).status, 403);
});

test('demonstração: abre sem chave e sem Discord, e não traz corte de ninguém', async (t) => {
  t.after(() => { process.env.DISCORD_TOKEN = 'segredo-do-teste'; });
  delete process.env.DISCORD_TOKEN;
  const body = await (await tv.GET(new Request('https://vortcy.vercel.app/api/tv?demo=1'))).json();
  assert.ok(body.demo && body.cortes.length === 4 && body.cortes.every((c) => c.video.startsWith('/tv/demo/')));
});

test('TV: canal de cortes fechado para o público não passa; sem chave, avisa', async (t) => {
  t.after(() => { globalThis.fetch = real; process.env.DISCORD_TOKEN = 'segredo-do-teste'; });
  discord({ instances: { 'i-outra-123': 'g2' }, channels: [{ id: '7', type: 0, name: 'cortes-prontos', permission_overwrites: [{ id: 'g2', deny: '1024' }] }], messages: [cut('b1')] });
  assert.deepEqual((await (await ask('i-outra-123')).json()).cortes, []);
  delete process.env.DISCORD_TOKEN;
  assert.equal((await (await ask('i-outra-123')).json()).erro, 'desligada');
});
