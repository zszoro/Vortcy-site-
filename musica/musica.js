// Sala de música: toca no player oficial do YouTube, no mesmo ponto para todos. A fila vem do bot.
import { clock, EASE, offset, onNow } from './fila.js';

const $ = (id) => document.getElementById(id), sala = new URLSearchParams(location.search).get('s') ?? '', POLL = 4000;
let faixas = [], skew = 0, player, ready = false, inside = false, playing = '', chosen = '', failed = new Map(), solo = false, moved = 0, seen = -1;
const now = () => Date.now() + skew, put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

async function sync() {
  const all = [];
  for (let k = 0; k < 3; k++) {
    const t = Date.now();
    try { const { agora } = await (await fetch('/api/sala?hora=1', { cache: 'no-store' })).json(), demora = Date.now() - t; all.push({ demora, erro: agora + demora / 2 - Date.now() }); } catch { /* tenta de novo na próxima */ }
  }
  if (all.length) skew = offset(all);
}
async function pull() {
  try {
    const r = await fetch(`/api/sala?s=${encodeURIComponent(sala)}`, { cache: 'no-store' });
    if (r.status === 400) { put('capa-texto', 'Este link está incompleto. Peça uma música no Discord e abra o botão de novo.'); $('entrar').hidden = true; return; }
    if (!r.ok) throw new Error(r.status);
    const x = await r.json();
    if (x.v >= seen) { seen = x.v; faixas = x.faixas; }
    put('recado', '');
  } catch { put('recado', 'Sem conexão com a fila. Tentando de novo.'); }
  draw();
}

// Se o dono do vídeo não deixa tocar fora do YouTube, tenta outra versão da mesma música.
const versions = (f) => [f.id, ...(f.alt ?? [])], pickOf = (f) => versions(f).find((id) => !failed.has(id));
function draw() {
  const { faixa, segundo, antes, depois } = onNow(faixas, now());
  put('titulo', faixa?.titulo ?? 'Fila vazia');
  put('canal', faixa?.canal ?? '');
  put('capa', faixa?.titulo ?? 'Ouvir junto');
  if (ready && !$('entrar').hidden) put('capa-texto', !faixa ? 'A fila está vazia. Peça no Discord: @Vortcy nome da música.' : antes ? 'Começa agora.' : `Já tocou ${clock(segundo)}. Você entra no mesmo ponto da galera.`);
  $('fila').hidden = !depois.length;
  const next = depois.slice(0, 12), key = next.map((f) => f.id + f.ini).join();
  if ($('lista').dataset.key !== key) {
    $('lista').dataset.key = key;
    $('lista').replaceChildren(...next.map((f) => { const li = document.createElement('li'), a = document.createElement('span'), t = document.createElement('time'); a.textContent = f.titulo; t.textContent = clock(f.dur); li.append(a, t); return li; }));
  }
  $('linha').style.transform = `scaleX(${faixa && !antes ? Math.min(1, segundo / faixa.dur) : 0})`;
}

function follow() {
  draw();
  if (!inside || !ready) return;
  const { faixa, segundo, antes } = onNow(faixas, now());
  if (!faixa) { if (playing) { player.stopVideo(); playing = ''; } $('junto').hidden = $('fora').hidden = true; return; }
  const key = `${faixa.id}${faixa.ini}`, id = pickOf(faixa);
  $('fora').hidden = Boolean(id);
  if (!id) { $('fora').href = `https://www.youtube.com/watch?v=${faixa.id}`; put('canal', 'O dono deste vídeo só deixa tocar no YouTube.'); if (playing) { player.stopVideo(); playing = ''; } return; }
  if (playing !== key || chosen !== id) {
    if (antes > 1) { if (chosen !== id) { player.cueVideoById(id); chosen = id; playing = ''; } return; }
    playing = key; chosen = id; solo = false; moved = Date.now();
    player.loadVideoById({ videoId: id, startSeconds: segundo });
    $('junto').hidden = true;
    return;
  }
  const state = player.getPlayerState(), at = player.getCurrentTime?.() ?? 0;
  if (state === 2 && Date.now() - moved > 2500) solo = true; // a pessoa pausou: não força
  $('junto').hidden = !solo;
  // Só corrige com o vídeo tocando, e com folga entre uma correção e outra: anúncio e internet lenta também atrasam.
  if (!solo && state === 1 && segundo < faixa.dur - 4 && Math.abs(at - segundo) > EASE && Date.now() - moved > 6000) { moved = Date.now(); player.seekTo(segundo + 0.3, true); }
}
function join() {
  const { faixa, segundo } = onNow(faixas, now());
  solo = false;
  moved = Date.now();
  $('junto').hidden = true;
  if (faixa && playing) { player.seekTo(segundo, true); player.playVideo(); }
}

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    playerVars: { playsinline: 1, rel: 0, origin: location.origin },
    events: {
      onReady: () => { ready = true; $('entrar').disabled = false; follow(); },
      // 2 é pedido mal feito, e não vídeo trancado: não culpa a música.
      onError: ({ data }) => { if (data === 2) return; if (chosen) failed.set(chosen, 1); chosen = ''; playing = ''; follow(); },
    },
  });
};
$('entrar').onclick = () => { inside = true; document.body.dataset.tela = 'sala'; follow(); };
$('junto').onclick = join;
addEventListener('visibilitychange', () => { if (!document.hidden) sync().then(pull).then(follow); });

const api = document.createElement('script');
api.src = 'https://www.youtube.com/iframe_api';
api.onerror = () => put('capa-texto', 'O player do YouTube não carregou. Confira a internet ou o bloqueador de anúncios.');
document.head.append(api);
await sync();
await pull();
setInterval(pull, POLL);
setInterval(follow, 500);
