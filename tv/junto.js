// Assistir junto: a call inteira no mesmo corte. Quem assiste vota para passar ou voltar.
import { guide, onAir, PAUSE } from './grade.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), tubo = document.querySelector('.tubo');
const videos = [$('a'), $('b')], light = $('luz').getContext('2d', { alpha: false });
let list = [], air = null, skew = 0, front = 0, playing = null, solo = null, sound = false, drawn = '', instance = params.get('instance_id') ?? '';
const demo = params.has('demo'), all = new Map();
const me = (() => { try { return localStorage.eu ??= crypto.randomUUID(); } catch { return crypto.randomUUID(); } })();
const now = () => Date.now() + skew;
const hour = (t) => new Date(t - skew).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const SAY = {
  abrindo: ['Ligando a TV', ''],
  vazia: ['Ainda não tem corte para passar', 'Mande um vídeo no canal de cortes. Assim que o corte sair, ele entra na TV sozinho.'],
  fora: ['Abra a TV pelo Discord', 'Entre em uma call do servidor e toque em "Feed de cortes na call".'],
  desligada: ['A TV ainda não foi ligada', 'Falta o dono do bot terminar a configuração do site.'],
  erro: ['A TV perdeu o sinal', 'O Discord não respondeu. Eu continuo tentando sozinho.'],
};
function show(name) {
  document.body.dataset.tela = name;
  if (!SAY[name]) return;
  [$('aviso-titulo').textContent, $('aviso-texto').textContent] = SAY[name];
  $('de-novo').hidden = name !== 'erro';
}

// Os vídeos da lista. Endereço novo só troca quando o corte não está na tela.
async function load() {
  const data = await fetch(demo ? '/api/tv?demo=1' : `/api/tv?instance=${encodeURIComponent(instance)}`).then((r) => r.json()).catch(() => null);
  if (!data || data.erro) { if (!list.length) show(SAY[data?.erro] ? data.erro : 'erro'); return; }
  $('servidor').textContent = `TV do ${data.servidor}`;
  for (const c of data.cortes) all.set(c.id, all.has(c.id) ? Object.assign(all.get(c.id), c) : c);
}
// O que está no ar e a votação.
let busy = 0, wanted = null, tries = 0;
async function sync(body) {
  const mine = ++busy, asked = Date.now(), who = { instance, eu: me, ...(demo && { demo: true }) };
  const data = await (body ? fetch('/api/votos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...who, ...body }) }) : fetch(`/api/votos?${new URLSearchParams({ instance, eu: me, ...(demo && { demo: 1 }) })}`)).then((r) => r.json()).catch(() => null);
  if (mine !== busy) return;
  if (!data || data.erro) { if (!list.length) show(SAY[data?.erro] ? data.erro : 'erro'); return; }
  skew = data.agora - (asked + Date.now()) / 2; // relógio do computador errado não tira ninguém do ponto
  if (data.vazia) { list = []; show('vazia'); return; }
  if (data.ordem.some((id) => !all.has(id))) await load();
  const order = data.ordem.map((id) => all.get(id)).filter(Boolean);
  if (!order.length) { show('erro'); return; }
  list = order;
  air = data;
  show('no-ar');
  // Dois votos no mesmo instante podem se atropelar: se o meu sumiu, manda de novo.
  if (wanted && wanted.rodada === data.desde && wanted.voto !== data.meu && tries++ < 3) { sync({ acao: 'votar', ...wanted }); return; }
  if (!wanted || wanted.rodada !== data.desde) wanted = null;
  ballot();
}
function cast(way) {
  if (!air || solo || air.desde > now()) return;
  const voto = (wanted?.voto ?? air.meu) === way ? 0 : way; // tocar de novo tira o voto
  wanted = { rodada: air.desde, voto };
  tries = 0;
  ballot();
  sync({ acao: 'votar', ...wanted });
}
function ballot() {
  const mine = wanted?.voto ?? air.meu, wait = air.desde > now();
  for (const [id, way, had, name] of [['menos', -1, air.votos.menos, 'Anterior'], ['mais', 1, air.votos.mais, 'Próximo']]) {
    const b = $(id), n = Math.max(0, had + (mine === way) - (air.meu === way));
    b.setAttribute('aria-pressed', String(mine === way));
    b.setAttribute('aria-label', `${name}. ${n} de ${air.precisa} votos`);
    b.disabled = wait;
    b.querySelector('small').textContent = `${n} de ${air.precisa}`;
    b.style.setProperty('--cheio', Math.min(1, n / air.precisa));
  }
  $('quorum').textContent = wait ? 'Votação encerrada. Trocando...' : air.pessoas === 1 ? 'Só você está assistindo, então seu voto decide.' : `${air.pessoas} pessoas assistindo. Com ${air.precisa} votos, o corte troca para todos.`;
}

function arrange(v, cut, at) {
  if (v.dataset.id !== cut.id) { v.dataset.id = cut.id; v.src = cut.video; }
  if (at > 0.3) { if (v.readyState) v.currentTime = at; else v.addEventListener('loadedmetadata', () => { v.currentTime = at; }, { once: true }); }
}
function start(cut, at) {
  // O próximo já estava carregado no outro vídeo: troca sem tela preta.
  if (videos[1 - front].dataset.id === cut.id) front = 1 - front; else if (videos[front].dataset.id && videos[front].dataset.id !== cut.id) front = 1 - front;
  const v = videos[front], old = videos[1 - front];
  arrange(v, cut, at);
  old.pause();
  v.classList.add('no-ar');
  old.classList.remove('no-ar');
  v.muted = !sound;
  v.volume = $('volume').value / 100;
  v.play().catch(() => { sound = false; v.muted = true; $('som').hidden = false; v.play().catch(() => {}); });
  tubo.classList.toggle('deitado', cut.largura > cut.altura);
  playing = cut;
}
function tick() {
  if (!list.length || !air) return undefined;
  let cut, at, left, next;
  if (solo) {
    const v = videos[front];
    if (playing?.id !== solo.id) start(solo, 0);
    else if (v.ended) { solo = null; return tick(); }
    cut = solo;
    at = v.currentTime;
  } else {
    const live = onAir(list, now(), air);
    // Aviso da votação: o corte antigo congela até a hora marcada, e todos trocam juntos.
    if (live.espera && playing) {
      const v2 = videos[1 - front], soon = list[live.index];
      videos[front].pause();
      if (soon.id !== playing.id && v2.dataset.id !== soon.id) { v2.dataset.id = soon.id; v2.src = soon.video; v2.load(); }
      return undefined;
    }
    if (air.desde !== live.inicio && !live.espera) { air = { ...air, id: list[live.index].id, desde: live.inicio, votos: { mais: 0, menos: 0 }, meu: 0 }; wanted = null; ballot(); }
    cut = list[live.index];
    ({ at, left } = live);
    next = list[(live.index + 1) % list.length];
    const v = videos[front];
    if (playing?.id !== cut.id) { start(cut, at); ballot(); }
    else if (v.paused && !v.ended && !document.hidden && at < cut.tempo - 0.5) { v.currentTime = at; v.play().catch(() => {}); ballot(); }
    else if (list.length === 1 && v.ended && left > PAUSE) { v.currentTime = at; v.play().catch(() => {}); }
    else if (v.readyState > 1 && !v.seeking && at < cut.tempo - 0.5 && Math.abs(v.currentTime - at) > 1.2) v.currentTime = at;
    if (next.id !== cut.id && left < 8 && videos[1 - front].dataset.id !== next.id) { const v2 = videos[1 - front]; v2.dataset.id = next.id; v2.src = next.video; v2.load(); }
  }
  $('linha').style.transform = `scaleX(${Math.min(1, at / cut.tempo)})`;
  draw(cut);
  return undefined;
}

const item = (cut, time, text, live) => {
  const li = document.createElement('li'), b = document.createElement('button'), h = Object.assign(document.createElement('span'), { className: 'hora', textContent: time }), cover = document.createElement(cut.capa ? 'img' : 'span'), words = document.createElement('span');
  cover.className = 'capa';
  if (cut.capa) { cover.src = cut.capa; cover.alt = ''; cover.loading = 'lazy'; cover.onerror = () => cover.replaceWith(Object.assign(document.createElement('span'), { className: 'capa' })); }
  words.append(cut.por ? `Corte de ${cut.por}` : 'Corte', Object.assign(document.createElement('small'), { textContent: text }));
  b.append(h, cover, words);
  b.type = 'button';
  b.onclick = () => { solo = cut; tick(); };
  li.append(b);
  li.className = live ? 'agora' : '';
  return li;
};
function draw(cut) {
  const rows = guide(list, now(), 6, air).filter((r) => list[r.index].id !== cut.id), key = `${cut.id} ${Boolean(solo)} ${rows.map((r) => list[r.index].id).join()}`;
  if (key === drawn) return;
  drawn = key;
  $('estado').textContent = solo ? 'Você está vendo um corte sozinho.' : demo ? 'Demonstração. Abra no PC e no celular e vote nos dois.' : 'Todo mundo na call está vendo junto.';
  $('voltar').hidden = !solo;
  $('votos').hidden = Boolean(solo);
  $('grade').replaceChildren(item(cut, 'Agora', `${Math.round(cut.tempo)} segundos`, true), ...rows.map((r) => item(list[r.index], hour(r.when), `${Math.round(list[r.index].tempo)} segundos`)));
}

$('som').onclick = () => { sound = true; $('som').hidden = true; const v = videos[front]; v.muted = false; v.volume = $('volume').value / 100; v.play().catch(() => {}); };
$('volume').oninput = () => { if (!sound) $('som').click(); videos[front].volume = $('volume').value / 100; };
$('voltar').onclick = () => { solo = null; playing = null; tick(); };
$('de-novo').onclick = () => { show('abrindo'); load().then(() => sync()); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
setInterval(() => { const v = videos[front]; if (v.readyState > 1 && !document.hidden && !(calm.matches && drawn === light.last)) { light.drawImage(v, 0, 0, 32, 18); light.last = drawn; } }, 160);
setInterval(tick, 200);
setInterval(load, 5 * 60_000);
// Tela escondida não gasta internet. Ao voltar, já pega o ponto certo.
// Com mais gente, confere rápido: a troca precisa chegar a todos antes da hora marcada.
let beat = 0;
setInterval(() => { if (!document.hidden && (instance || demo) && ++beat % (air?.pessoas > 1 ? 1 : 3) === 0) sync(); }, 1400);
document.addEventListener('visibilitychange', () => { if (!document.hidden && (instance || demo)) sync(); });
addEventListener('pagehide', () => navigator.sendBeacon('/api/votos', JSON.stringify({ acao: 'sair', instance, eu: me, demo })));
$('mais').onclick = () => cast(1);
$('menos').onclick = () => cast(-1);
addEventListener('keydown', (e) => { if (e.target.closest?.('button,input,a')) return; if (e.key === 'ArrowDown') cast(1); else if (e.key === 'ArrowUp') cast(-1); });
// Deslizar também vota: para cima passa, para baixo volta.
let from = null;
tubo.addEventListener('pointerdown', (e) => { from = e.clientY; });
tubo.addEventListener('pointerup', (e) => { const move = from === null ? 0 : e.clientY - from; from = null; if (Math.abs(move) > 60) cast(move < 0 ? 1 : -1); });
tubo.addEventListener('pointercancel', () => { from = null; });

show('abrindo');
if (params.has('frame_id')) {
  try {
    const { DiscordSDK } = await import('./sdk.js'), sdk = new DiscordSDK('1585752587347562559');
    await sdk.ready();
    instance = sdk.instanceId;
  } catch (e) { console.error(e); }
}
$('feed').href = `/tv/index.html?${demo ? 'demo' : `instance_id=${encodeURIComponent(instance)}`}`;
if (instance || demo) { await load(); await sync(); } else show('fora');
