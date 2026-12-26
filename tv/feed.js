// Feed de cortes: um por tela, deslizando. Só carrega o vídeo que está na tela e o próximo.
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), demo = params.has('demo'), fila = $('fila');
let instance = params.get('instance_id') ?? '', feed = 'todos', cuts = [], now = null, sound = false, asked = 0;
// Preferências deste aparelho. O navegador pode negar: aí valem só enquanto a tela está aberta.
const keep = (k, list) => { try { localStorage.setItem(k, JSON.stringify(list.slice(-400))); } catch { /* sem gaveta */ } };
const kept = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? []; } catch { return []; } };
const liked = new Set(kept('curtidos')), gone = new Set(kept('escondidos'));

const HEART = 'M12 21s-7.5-4.7-9.6-9C.9 8.6 2.6 4.5 6.5 4.5c2.3 0 4.1 1.2 5.5 3.2 1.4-2 3.2-3.2 5.5-3.2 3.9 0 5.6 4.1 4.1 7.5C19.5 16.3 12 21 12 21z', FLAG = 'M5 3h2v18H5zM8 4h11l-2.500 4L19 12H8z';
const svg = (d, name = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (name) s.setAttribute('class', name); p.setAttribute('d', d); s.append(p); return s; };
const el = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className }, props);
const short = (n) => (n < 1000 ? String(n) : `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`);

const SAY = {
  abrindo: ['Abrindo o feed', ''],
  todos: ['O feed ainda está vazio', 'Os cortes entram aqui quando o servidor liga o feed no painel da fábrica de cortes.', 'Ver os cortes deste servidor', () => pick('casa')],
  casa: ['Este servidor ainda não tem corte', 'Mande um vídeo no canal de cortes. O corte aparece aqui sozinho.', 'Ver o feed de todos', () => pick('todos')],
  fora: ['Abra pelo Discord', 'Entre em uma call do servidor e toque em "Feed de cortes na call".'],
  desligada: ['O feed ainda não foi ligado', 'Falta o dono do bot terminar a configuração do site.'],
  erro: ['Não consegui buscar os cortes', 'O Discord não respondeu.', 'Tentar de novo', () => load()],
};
function show(name) {
  document.body.dataset.tela = name;
  const said = SAY[name];
  if (!said) return;
  [$('aviso-titulo').textContent, $('aviso-texto').textContent] = said;
  $('aviso-botao').hidden = !said[2];
  $('aviso-botao').textContent = said[2] ?? '';
  $('aviso-botao').onclick = said[3] ?? null;
}

async function load() {
  const mine = ++asked, q = demo ? 'demo=1' : `instance=${encodeURIComponent(instance)}${feed === 'todos' ? '&feed=todos' : ''}`;
  const data = await fetch(`/api/tv?${q}`).then((r) => r.json()).catch(() => null);
  if (mine !== asked) return; // trocou de aba no meio
  if (!data || data.erro) { if (!cuts.length) show(SAY[data?.erro] ? data.erro : 'erro'); return; }
  const list = data.cortes.filter((c) => !gone.has(c.id));
  if (!cuts.length) { cuts = list; build(); return; }
  // Corte novo entra logo depois do que está na tela, sem mexer no que a pessoa vê.
  const known = new Set(cuts.map((c) => c.id)), fresh = list.filter((c) => !known.has(c.id));
  if (!fresh.length) return;
  cuts.push(...fresh);
  const at = now ?? fila.firstElementChild;
  at?.after(...fresh.map(card));
}
function build() {
  now = null;
  fila.replaceChildren(...cuts.map(card));
  fila.scrollTop = 0;
  show(cuts.length ? 'no-ar' : feed);
}
function pick(name) {
  feed = name;
  cuts = [];
  fila.replaceChildren();
  for (const b of document.querySelectorAll('[data-feed]')) b.setAttribute('aria-pressed', String(b.dataset.feed === name));
  show('abrindo');
  load();
}

function card(cut) {
  const s = el('article', `corte${cut.largura > cut.altura ? ' deitado' : ''}`), frame = el('div', 'quadro'), v = el('video', '', { playsInline: true, loop: true, muted: true, preload: 'none' });
  const base = el('div', 'base'), home = el('div', 'casa'), side = el('div', 'lado'), bar = el('div', 'linha'), run = el('i', ''), title = feed === 'todos' ? cut.casa : `Corte de ${cut.por || 'alguém'}`;
  if (cut.capa) { const back = el('img', 'fundo', { src: cut.capa, alt: '', loading: 'lazy' }); back.onerror = () => back.remove(); s.append(back); v.poster = cut.capa; }
  const letter = () => el('span', 'icone', { textContent: [...((feed === 'todos' ? title : cut.por) || '?')][0].toUpperCase() });
  let face = letter();
  if (cut.icone && feed === 'todos') { face = el('img', 'icone', { src: cut.icone, alt: '' }); face.onerror = () => face.replaceWith(letter()); }
  const words = el('div', '', { textContent: title });
  if (feed === 'todos' && demo) words.append(el('small', '', { textContent: 'Demonstração' }));
  home.append(face, words);
  if (cut.feed) {
    const like = el('button', 'curtir', { type: 'button' }), count = el('span', '');
    const draw = () => { const on = liked.has(cut.id); like.setAttribute('aria-pressed', String(on)); like.setAttribute('aria-label', `${on ? 'Tirar a curtida' : 'Curtir'}. ${cut.curtidas} curtidas`); count.textContent = short(cut.curtidas); };
    like.append(svg(HEART), count);
    s.like = async (on = !liked.has(cut.id)) => {
      if (s.busy || on === liked.has(cut.id)) return;
      s.busy = true;
      if (on) liked.add(cut.id); else liked.delete(cut.id);
      cut.curtidas = Math.max(0, cut.curtidas + (on ? 1 : -1));
      draw();
      if (!demo) {
        const r = await act(on ? 'curtir' : 'descurtir', cut);
        if (Number.isInteger(r?.curtidas)) cut.curtidas = r.curtidas; else { cut.curtidas += on ? -1 : 1; if (on) liked.delete(cut.id); else liked.add(cut.id); } // não foi: volta como estava
        draw();
      }
      keep('curtidos', [...liked]);
      s.busy = false;
    };
    like.onclick = () => s.like();
    draw();
    const flag = el('button', '', { type: 'button', ariaLabel: 'Denunciar' });
    flag.append(svg(FLAG));
    flag.onclick = () => report(s, cut);
    side.append(like, flag);
  }
  bar.append(run);
  base.append(home, side);
  frame.append(v, el('span', 'parado', { textContent: 'Pausado' }));
  s.append(frame, base, bar);
  // Um toque pausa. Dois toques curtem.
  let tap;
  v.onclick = (e) => {
    if (tap) { clearTimeout(tap); tap = null; if (s.like) { s.like(true); const h = svg(HEART, 'estouro'); h.style.left = `${e.clientX}px`; h.style.top = `${e.clientY - s.getBoundingClientRect().top}px`; h.addEventListener('animationend', () => h.remove()); s.append(h); } return; }
    tap = setTimeout(() => { tap = null; if (v.paused) play(s); else { v.pause(); s.classList.add('pausado'); } }, 230);
  };
  v.ontimeupdate = () => { if (v.duration) run.style.transform = `scaleX(${v.currentTime / v.duration})`; };
  Object.assign(s, { cut, video: v });
  eye.observe(s);
  return s;
}
const act = (acao, cut) => fetch('/api/acao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao, chave: cut.chave, instance }) }).then((r) => r.json()).catch(() => null);
function report(s, cut) {
  const box = $('denuncia');
  box.returnValue = '';
  box.onclose = () => {
    if (box.returnValue !== 'sim') return;
    gone.add(cut.id);
    keep('escondidos', [...gone]);
    if (!demo) act('denunciar', cut);
    cuts = cuts.filter((c) => c !== cut);
    s.video.pause();
    if (now === s) now = null;
    eye.unobserve(s);
    s.remove();
    if (!cuts.length) show(feed);
  };
  box.showModal();
}

function play(s) {
  const v = s.video;
  s.classList.remove('pausado');
  v.muted = !sound;
  v.play().catch(() => { if (v.muted || now !== s) return; sound = false; v.muted = true; v.play().catch(() => {}); $('som').hidden = false; });
}
const fill = (s) => { if (s && !s.video.src) { s.video.src = s.cut.video; s.video.preload = 'auto'; } };
function enter(s) {
  if (now === s) return;
  if (now) { now.video.pause(); now.video.currentTime = 0; }
  now = s;
  fill(s);
  play(s);
  $('som').hidden = sound;
  // Guarda o próximo pronto e solta os que ficaram longe, para não gastar internet nem memória.
  const all = [...fila.children], at = all.indexOf(s);
  setTimeout(() => { if (now === s) fill(all[at + 1]); }, 900);
  all.forEach((x, k) => { if (Math.abs(k - at) > 2 && x.video.src) { x.video.removeAttribute('src'); x.video.load(); } });
}
const eye = new IntersectionObserver((list) => { for (const x of list) if (x.intersectionRatio > 0.6) enter(x.target); }, { root: fila, threshold: [0.61] });

const go = (n) => { const s = n > 0 ? now?.nextElementSibling : now?.previousElementSibling; s?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
addEventListener('keydown', (e) => {
  if ($('denuncia').open || e.target.closest?.('button,a')) return;
  const f = { ArrowDown: () => go(1), ArrowUp: () => go(-1), ' ': () => now?.video.click(), l: () => now?.like?.() }[e.key];
  if (f) { e.preventDefault(); f(); }
});
document.addEventListener('visibilitychange', () => { if (!now) return; if (document.hidden) now.video.pause(); else if (!now.classList.contains('pausado')) play(now); });
$('som').onclick = () => { sound = true; $('som').hidden = true; if (now) play(now); };
for (const b of document.querySelectorAll('[data-feed]')) b.onclick = () => pick(b.dataset.feed);
setInterval(() => { if (!document.hidden) load(); }, 90_000);

show('abrindo');
if (params.has('frame_id')) {
  try {
    const { DiscordSDK } = await import('./sdk.js'), sdk = new DiscordSDK('1585752587347562559');
    await sdk.ready();
    instance = sdk.instanceId;
  } catch (e) { console.error(e); }
}
$('junto').href = `/tv/junto.html?${demo ? 'demo' : `instance_id=${encodeURIComponent(instance)}`}`;
if (instance || demo) await load(); else show('fora');
