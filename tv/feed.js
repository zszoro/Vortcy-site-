// Feed de cortes: um por tela, deslizando. Só carrega o vídeo que está na tela e o próximo.
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), demo = params.has('demo'), fila = $('fila');
let instance = params.get('instance_id') ?? '', feed = 'todos', cuts = [], now = null, sound = false, asked = 0;
// Preferências deste aparelho. O navegador pode negar: aí valem só enquanto a tela está aberta.
const keep = (k, list) => { try { localStorage.setItem(k, JSON.stringify(list.slice(-400))); } catch { /* sem gaveta */ } };
const kept = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? []; } catch { return []; } };
const liked = new Set(kept('curtidos')), gone = new Set(kept('escondidos'));

const MOODS = { riso: 'Engraçado', fogo: 'Pegou fogo', caveira: 'Morri', choque: 'Que isso' }, TALK = 'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-6 5v-5H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z';
const me = (() => { try { return localStorage.eu ??= crypto.randomUUID(); } catch { return crypto.randomUUID(); } })();
let sdk = null;
const NICHES = { engracado: 'Engraçados', jogos: 'Jogos', podcast: 'Podcasts', musica: 'Música', esporte: 'Esportes', estudo: 'Estudos', outros: 'Outros' };
const felt = new Set(kept('reacoes'));
let every = [], niche = kept('nicho')[0] ?? '';
const UP = 'M12 5l8 9h-5.500v5h-5v-5H4z', DOWN = 'M12 19l-8-9h5.500V5h5v5H20z';
const HEART = 'M12 21s-7.5-4.7-9.6-9C.9 8.6 2.6 4.5 6.5 4.5c2.3 0 4.1 1.2 5.5 3.2 1.4-2 3.2-3.2 5.5-3.2 3.9 0 5.6 4.1 4.1 7.5C19.5 16.3 12 21 12 21z', FLAG = 'M5 3h2v18H5zM8 4h11l-2.500 4L19 12H8z';
const svg = (d, name = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (name) s.setAttribute('class', name); p.setAttribute('d', d); s.append(p); return s; };
const el = (tag, className, props = {}) => Object.assign(document.createElement(tag), { className }, props);
const short = (n) => (n < 1000 ? String(n) : `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`);

const SAY = {
  abrindo: ['Abrindo o feed', ''],
  todos: ['O feed ainda está vazio', 'Os cortes entram aqui quando o servidor liga o feed no painel da fábrica de cortes.', 'Ver os cortes deste servidor', () => pick('casa')],
  casa: ['Este servidor ainda não tem corte', 'Mande um vídeo no canal de cortes. O corte aparece aqui sozinho.', 'Ver o feed de todos', () => pick('todos')],
  nicho: ['Nada desse assunto por enquanto', 'Escolha outro assunto ali em cima.', 'Ver tudo', () => choose('')],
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
  const mine = ++asked, q = demo ? 'demo=1' : `instance=${encodeURIComponent(instance)}&feed=${feed}`;
  const data = await fetch(`/api/tv?${q}`).then((r) => r.json()).catch(() => null);
  if (mine !== asked) return; // trocou de aba no meio
  if (!data || data.erro) { if (!cuts.length) show(SAY[data?.erro] ? data.erro : 'erro'); return; }
  every = data.cortes.filter((c) => !gone.has(c.corte ?? c.id));
  topics();
  const list = fit();
  if (!cuts.length) { cuts = list; build(); return; }
  // Números novos entram no que já está na tela.
  const latest = new Map(every.map((c) => [c.id, c]));
  for (const s of fila.children) { const c = latest.get(s.cut.id); if (c && !s.busy) { Object.assign(s.cut, { curtidas: c.curtidas, reacoes: c.reacoes, comentarios: Math.max(c.comentarios, s.cut.comentarios), posicao: c.posicao }); s.draw(); } }
  // Corte novo entra logo depois do que está na tela, sem mexer no que a pessoa vê.
  const known = new Set(cuts.map((c) => c.id)), fresh = list.filter((c) => !known.has(c.id));
  if (!fresh.length) return;
  // Entra logo depois do que está na tela.
  const at = now ? cuts.indexOf(now.cut) + 1 : 0, made = at > 0 && at <= fila.children.length;
  cuts.splice(at || cuts.length, 0, ...fresh);
  if (made) { now.after(...fresh.map(card)); arrows(); } else grow();
}
// O celular não aguenta centenas de cortes de uma vez: monta de pouco em pouco, conforme a pessoa desce.
const STEP = 8;
function grow() {
  const from = fila.children.length, left = now ? from - 1 - [...fila.children].indexOf(now) : 0;
  if (left < 4 && from < cuts.length) fila.append(...cuts.slice(from, from + STEP).map(card));
  arrows();
}
function arrows() { $('volta').disabled = !now?.previousElementSibling; $('passa').disabled = !now?.nextElementSibling; }
let hush;
function warn(words) { $('recado').textContent = words; $('recado').hidden = false; clearTimeout(hush); hush = setTimeout(() => { $('recado').hidden = true; }, 3200); }
const fit = () => every.filter((c) => feed !== 'todos' || !niche || c.nicho === niche);
// Só aparecem os assuntos que têm corte.
function topics() {
  const has = Object.keys(NICHES).filter((k) => every.some((c) => c.nicho === k)), row = $('nichos');
  row.hidden = feed !== 'todos' || has.length < 2;
  if (niche && !has.includes(niche)) niche = '';
  row.replaceChildren(...['', ...has].map((k) => { const b = el('button', '', { type: 'button', textContent: k ? NICHES[k] : 'Tudo' }); b.setAttribute('aria-pressed', String(k === niche)); b.onclick = () => choose(k); return b; }));
}
function choose(k) { niche = k; keep('nicho', [k]); topics(); cuts = fit(); build(); }
function build() {
  now = null;
  fila.replaceChildren();
  grow();
  fila.scrollTop = 0;
  show(cuts.length ? 'no-ar' : every.length ? 'nicho' : feed);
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
  if (cut.capa) { const back = el('img', cut.fundo ? 'fundo' : 'fundo borrado', { src: cut.fundo ?? cut.capa, alt: '', loading: 'lazy', decoding: 'async' }); back.onerror = () => back.remove(); s.append(back); v.poster = cut.capa; }
  const letter = () => el('span', 'icone', { textContent: [...((feed === 'todos' ? title : cut.por) || '?')][0].toUpperCase() });
  let face = letter();
  if (cut.icone && feed === 'todos') { face = el('img', 'icone', { src: cut.icone, alt: '' }); face.onerror = () => face.replaceWith(letter()); }
  const words = el('div', '', { textContent: title });
  if (feed === 'todos' && demo) words.append(el('small', '', { textContent: 'Demonstração' }));
  home.append(face, words);
  s.draw = () => {};
  if (cut.feed) {
    const key = cut.corte ?? cut.id, tags = el('div', 'selos'), feel = el('div', 'humor');
    const like = el('button', 'curtir', { type: 'button' }), count = el('span', ''), talk = el('button', '', { type: 'button' }), said = el('span', ''), flag = el('button', '', { type: 'button', ariaLabel: 'Denunciar' });
    const faces = Object.entries(MOODS).filter(([k]) => cut.reacoes?.[k] !== undefined).map(([k, name]) => {
      const b = el('button', '', { type: 'button' }), n = el('span', '');
      b.append(el('img', '', { src: `/tv/emoji/${k}.svg`, alt: '' }), n);
      b.onclick = () => send(b, felt, `${key} ${k}`, 'reacoes', (d) => { cut.reacoes[k] = Math.max(0, cut.reacoes[k] + d); }, (n) => { cut.reacoes[k] = n; }, (on) => ['reagir', { tipo: k, liga: on }]);
      return { b, draw: () => { const on = felt.has(`${key} ${k}`); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', `${name}. ${cut.reacoes[k]}`); n.textContent = short(cut.reacoes[k]); } };
    });
    s.draw = () => {
      const on = liked.has(key);
      like.setAttribute('aria-pressed', String(on));
      like.setAttribute('aria-label', `${on ? 'Tirar a curtida' : 'Curtir'}. ${cut.curtidas} curtidas`);
      count.textContent = short(cut.curtidas);
      said.textContent = short(cut.comentarios);
      talk.setAttribute('aria-label', `Comentários. ${cut.comentarios}`);
      faces.forEach((f) => f.draw());
      tags.replaceChildren(...[cut.patrocinado && ['', 'Patrocinado'], cut.posicao && ['premio', `${cut.posicao}º da semana`]].filter(Boolean).map(([c, t]) => el('span', c, { textContent: t })));
      tags.hidden = !tags.children.length;
    };
    // A tela responde na hora. Se o servidor recusar, volta como estava.
    const send = async (_b, set, name, drawer, add, exact, ask, on = !set.has(name)) => {
      if (s.busy || on === set.has(name)) return;
      s.busy = true;
      if (on) set.add(name); else set.delete(name);
      add(on ? 1 : -1);
      s.draw();
      if (!demo) {
        const [what, more] = ask(on), r = await act(what, cut, more);
        const mine = Number.isInteger(r?.total) ? r.meu ?? on : !on;
        if (mine) set.add(name); else set.delete(name);
        if (Number.isInteger(r?.total)) exact(r.total); else { add(on ? -1 : 1); warn(r?.erro === 'saiu' ? 'Este corte saiu do feed.' : 'Não salvou. Tente de novo.'); }
        s.draw();
      }
      keep(drawer, [...set]);
      s.busy = false;
    };
    s.like = (on) => send(like, liked, key, 'curtidos', (d) => { cut.curtidas = Math.max(0, cut.curtidas + d); }, (t) => { cut.curtidas = t; }, (up) => [up ? 'curtir' : 'descurtir'], on);
    like.append(svg(HEART), count);
    like.onclick = () => s.like();
    talk.append(svg(TALK), said);
    talk.onclick = () => chat(s);
    flag.append(svg(FLAG));
    flag.onclick = () => report(s, cut);
    side.append(like, talk, flag);
    feel.append(...faces.map((f) => f.b));
    const who = el('div', 'quem');
    who.append(face, words);
    home.append(tags, who, feel);
    // Link de servidor é anúncio pago: só vem do site enquanto o corte está patrocinado.
    if (cut.convite) { const go = el('button', 'visitar', { type: 'button', textContent: 'Entrar no servidor' }); go.onclick = () => visit(`https://discord.gg/${cut.convite}`); home.append(go); }
    s.draw();
  }
  bar.append(run);
  base.append(home, side);
  frame.append(v, el('span', 'parado', { textContent: 'Pausado' }), el('span', 'girando'), el('span', 'quebrou', { textContent: 'Este vídeo não abriu' }));
  s.append(frame, base, bar);
  // Um toque pausa. Dois toques curtem.
  let tap;
  v.onclick = (e) => {
    if (tap) { clearTimeout(tap); tap = null; if (s.like) { s.like(true); const h = svg(HEART, 'estouro'); h.style.left = `${e.clientX}px`; h.style.top = `${e.clientY - s.getBoundingClientRect().top}px`; h.addEventListener('animationend', () => h.remove()); s.append(h); } return; }
    tap = setTimeout(() => { tap = null; if (v.paused) play(s); else { v.pause(); s.classList.add('pausado'); } }, 230);
  };
  v.onwaiting = () => s.classList.add('buscando');
  v.onplaying = v.onpause = () => s.classList.remove('buscando');
  v.onerror = () => { if (v.getAttribute('src')) { s.classList.remove('buscando'); s.classList.add('falhou'); } };
  v.ontimeupdate = () => { if (v.duration) run.style.transform = `scaleX(${v.currentTime / v.duration})`; };
  Object.assign(s, { cut, video: v });
  eye.observe(s);
  return s;
}
const act = (acao, cut, more) => fetch('/api/acao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao, chave: cut.chave, instance, eu: me, ...more }) }).then((r) => r.json()).catch(() => null);
function visit(url) { if (sdk) sdk.commands.openExternalLink({ url }).catch(() => warn('O Discord não abriu o link.')); else open(url, '_blank', 'noopener'); }
function report(s, cut) {
  const box = $('denuncia');
  box.returnValue = '';
  box.onclose = () => {
    if (box.returnValue !== 'sim') return;
    gone.add(cut.corte ?? cut.id);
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

// ---------- comentários ----------
let talking = null;
const DEMO_TALK = { demo1: [{ id: '1', nome: 'Bia', casa: 'Servidor de exemplo 2', texto: 'essa espada ficou absurda' }, { id: '2', nome: 'Caio', casa: 'Servidor de exemplo 4', texto: 'quero uma igual' }], demo3: [{ id: '3', nome: 'Isac', casa: 'Servidor de exemplo 1', texto: 'rindo até agora' }] };
function tell(words = 'Todos os servidores do feed veem o que você escrever.', bad = false) { $('fala-aviso').textContent = words; $('fala-aviso').className = bad ? 'ruim' : ''; }
function lines(list, s) {
  const seen = list.filter((x) => !gone.has(x.id));
  s.cut.comentarios = list.length;
  s.draw();
  $('falas').replaceChildren(...(seen.length ? seen.map((x) => {
    const li = el('li', ''), who = el('b', '', { textContent: x.nome }), flag = el('button', '', { type: 'button', ariaLabel: `Denunciar o comentário de ${x.nome}` });
    who.append(el('small', '', { textContent: x.casa }));
    flag.append(svg(FLAG));
    flag.onclick = () => { gone.add(x.id); keep('escondidos', [...gone]); li.remove(); if (!demo) act('denunciar', s.cut, { comentario: x.id }); tell('Denunciado. Ele sumiu para você, e o dono do bot vai conferir.'); };
    li.append(who, el('p', '', { textContent: x.texto }), flag);
    return li;
  }) : [el('li', '', { textContent: 'Ninguém comentou ainda. Comece você.' })]));
  $('falas').scrollTop = 1e6;
}
async function chat(s) {
  talking = s;
  tell();
  $('falas').replaceChildren(el('li', '', { textContent: 'Buscando os comentários...' }));
  $('conversa').showModal();
  if (matchMedia('(hover: hover)').matches) $('fala').focus();
  if (demo) { lines(DEMO_TALK[s.cut.corte ?? s.cut.id] ?? [], s); return; }
  const r = await act('comentarios', s.cut);
  if (talking !== s) return;
  if (r?.lista) lines(r.lista, s); else { $('falas').replaceChildren(); tell('Não consegui buscar os comentários. Feche e abra de novo.', true); }
}
$('falar').onsubmit = async (e) => {
  e.preventDefault();
  const s = talking, texto = $('fala').value.trim(), go = $('falar').querySelector('button');
  if (!s || !texto || go.disabled) return;
  if (demo) { const id = s.cut.corte ?? s.cut.id; (DEMO_TALK[id] ??= []).push({ id: `m${Date.now()}`, nome: 'Você', casa: 'Demonstração', texto }); $('fala').value = ''; lines(DEMO_TALK[id], s); return; }
  go.disabled = true;
  const r = await act('comentar', s.cut, { texto });
  go.disabled = false;
  if (r?.lista) { $('fala').value = ''; tell(); if (talking === s) lines(r.lista, s); } else tell(r?.aviso ?? 'Não foi. Tente de novo.', true); // o texto continua no campo
};
$('conversa-fechar').onclick = () => $('conversa').close();
$('conversa').onclick = (e) => { if (e.target === $('conversa')) $('conversa').close(); };
$('conversa').onclose = () => { talking = null; };

function play(s) {
  const v = s.video;
  s.classList.remove('pausado');
  v.muted = !sound;
  v.play().catch(() => { if (v.muted || now !== s) return; sound = false; v.muted = true; v.play().catch(() => {}); $('som').hidden = false; });
}
const fill = (s) => { if (s && !s.video.getAttribute('src')) { s.classList.remove('falhou'); s.video.preload = 'auto'; s.video.src = s.cut.video; } };
function enter(s) {
  if (now === s) return;
  if (now) { now.video.pause(); now.video.currentTime = 0; }
  now = s;
  if (!s.video.getAttribute('src')) s.classList.add('buscando');
  fill(s);
  grow();
  play(s);
  $('som').hidden = sound;
  // Guarda o próximo pronto e solta os que ficaram longe, para não gastar internet nem memória.
  const all = [...fila.children], at = all.indexOf(s);
  // O próximo só começa a baixar quando o atual já tem folga: no 4G, os dois juntos travam.
  const calm = () => { if (now !== s) return; const v = s.video, b = v.buffered, ahead = b.length ? b.end(b.length - 1) - v.currentTime : 0; if (ahead > 6 || (v.duration && ahead >= v.duration - v.currentTime - 0.3)) fill(s.nextElementSibling); else setTimeout(calm, 700); };
  setTimeout(calm, 500);
  all.forEach((x, k) => { if ((k < at - 1 || k > at + 1) && x.video.getAttribute('src')) { x.video.removeAttribute('src'); x.video.load(); x.classList.remove('buscando'); } });
}
const eye = new IntersectionObserver((list) => { for (const x of list) if (x.intersectionRatio > 0.6) enter(x.target); }, { root: fila, threshold: [0.61] });

const go = (n) => { const s = n > 0 ? now?.nextElementSibling : now?.previousElementSibling; s?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
addEventListener('keydown', (e) => {
  if ($('denuncia').open || $('conversa').open || e.target.closest?.('button,a,input')) return;
  const f = { ArrowDown: () => go(1), ArrowUp: () => go(-1), ' ': () => now?.video.click(), l: () => now?.like?.() }[e.key];
  if (f) { e.preventDefault(); f(); }
});
document.addEventListener('visibilitychange', () => { if (!now) return; if (document.hidden) now.video.pause(); else if (!now.classList.contains('pausado')) play(now); });
$('som').onclick = () => { sound = true; $('som').hidden = true; if (now) play(now); };
$('volta').append(svg(UP)); $('passa').append(svg(DOWN));
$('volta').onclick = () => go(-1);
$('passa').onclick = () => go(1);
for (const b of document.querySelectorAll('[data-feed]')) b.onclick = () => pick(b.dataset.feed);
setInterval(() => { if (!document.hidden) load(); }, 90_000);

show('abrindo');
if (params.has('frame_id')) {
  try {
    const { DiscordSDK } = await import('./sdk.js'), kit = new DiscordSDK('1585752587347562559');
    await kit.ready();
    sdk = kit;
    instance = kit.instanceId;
    // Janelinha do Discord: fica só o vídeo.
    await kit.subscribe('ACTIVITY_LAYOUT_MODE_UPDATE', (x) => { document.body.classList.toggle('mini', x?.layout_mode === 1 || x?.layout_mode === 2); }).catch(() => {});
  } catch (e) { console.error(e); }
}
$('junto').href = `/tv/junto.html?${demo ? 'demo' : `instance_id=${encodeURIComponent(instance)}`}`;
if (instance || demo) await load(); else show('fora');
