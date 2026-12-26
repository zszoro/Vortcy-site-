import { guide, onAir, PAUSE } from './grade.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), tubo = document.querySelector('.tubo');
const videos = [$('a'), $('b')], light = $('luz').getContext('2d', { alpha: false });
let list = [], fresh = null, skew = 0, front = 0, playing = null, solo = null, sound = false, drawn = '', instance = params.get('instance_id') ?? '';
const demo = params.has('demo');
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

async function load() {
  const asked = Date.now(), res = await fetch(demo ? '/api/tv?demo=1' : `/api/tv?instance=${encodeURIComponent(instance)}`).catch(() => null), data = await res?.json().catch(() => null);
  if (!data || data.erro) { if (!list.length) show(SAY[data?.erro] ? data.erro : 'erro'); return; }
  skew = data.agora - (asked + Date.now()) / 2; // relógio do computador errado não tira ninguém do ponto
  $('servidor').textContent = `TV do ${data.servidor}`;
  // Lista nova só entra quando o corte de agora acaba, para não cortar no meio.
  if (!list.length) list = data.cortes; else fresh = data.cortes;
  if (list.length || fresh?.length) show('no-ar'); else show('vazia');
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
  if (!list.length) { if (fresh?.length) { list = fresh; fresh = null; } else return; }
  let cut, at, left, next;
  if (solo) {
    const v = videos[front];
    if (playing?.id !== solo.id) start(solo, 0);
    else if (v.ended) { solo = null; return tick(); }
    cut = solo;
    at = v.currentTime;
  } else {
    let live = onAir(list, now());
    if (fresh && playing && list[live.index]?.id !== playing.id) { list = fresh; fresh = null; if (!list.length) { show('vazia'); return undefined; } live = onAir(list, now()); }
    cut = list[live.index];
    ({ at, left } = live);
    next = list[(live.index + 1) % list.length];
    const v = videos[front];
    if (playing?.id !== cut.id) start(cut, at);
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
  const rows = guide(list, now(), 6).filter((r) => list[r.index].id !== cut.id), key = `${cut.id} ${Boolean(solo)} ${rows.map((r) => list[r.index].id).join()}`;
  if (key === drawn) return;
  drawn = key;
  $('estado').textContent = solo ? 'Você está vendo um corte sozinho.' : demo ? 'Demonstração. Abra em dois aparelhos: os dois passam a mesma cena.' : 'Todo mundo na call está vendo junto.';
  $('voltar').hidden = !solo;
  $('grade').replaceChildren(item(cut, 'Agora', `${Math.round(cut.tempo)} segundos`, true), ...rows.map((r) => item(list[r.index], hour(r.when), `${Math.round(list[r.index].tempo)} segundos`)));
}

$('som').onclick = () => { sound = true; $('som').hidden = true; const v = videos[front]; v.muted = false; v.volume = $('volume').value / 100; v.play().catch(() => {}); };
$('volume').oninput = () => { if (!sound) $('som').click(); videos[front].volume = $('volume').value / 100; };
$('voltar').onclick = () => { solo = null; playing = null; tick(); };
$('de-novo').onclick = () => { show('abrindo'); load(); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
setInterval(() => { const v = videos[front]; if (v.readyState > 1 && !document.hidden && !(calm.matches && drawn === light.last)) { light.drawImage(v, 0, 0, 32, 18); light.last = drawn; } }, 160);
setInterval(tick, 200);
setInterval(load, 60_000);

show('abrindo');
if (params.has('frame_id')) {
  try {
    const { DiscordSDK } = await import('./sdk.js'), sdk = new DiscordSDK('1585752587347562559');
    await sdk.ready();
    instance = sdk.instanceId;
  } catch (e) { console.error(e); }
}
$('feed').href = `/tv/index.html?${demo ? 'demo' : `instance_id=${encodeURIComponent(instance)}`}`;
if (instance || demo) await load(); else show('fora');
