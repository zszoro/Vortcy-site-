// Veste a loja: cores, letras, capa, cartões e blocos. Tudo vem de dados conferidos pelo bot.
// Código próprio de bloco livre roda numa moldura isolada, sem acesso à conta de quem visita nem à internet.
import { luz, mix, paleta as escura } from './arte.js';
import { fundo } from './loja-fundo.js';
import { desenhaQr } from './loja-qr.js';

const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos.flat().filter((x) => x !== null && x !== undefined && x !== false && x !== '')); return e; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
export const sobre = (c) => (contraste('#ffffff', c) >= 4.2 ? '#ffffff' : contraste('#0d0716', c) >= contraste('#ffffff', c) ? '#0d0716' : '#ffffff');
const legivel = (c, em, precisa) => { const para = luz(em) > .32 ? '#000000' : '#ffffff'; let x = c; for (let t = .1; contraste(x, em) < precisa && t <= 1; t += .1) x = mix(c, para, t); return x; };

// Cor clara fica clara: amarelo escurecido viraria marrom.
const paleta = (cor, brilho) => { const p = escura(cor, brilho); return luz(cor) > .4 ? { ...p, main: mix(cor, '#000000', .1) } : p; };

// ---------- peças 3D, pintadas na cor da loja ----------
const fotos = new Map();
const abre = (src) => { if (!fotos.has(src)) fotos.set(src, new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { fotos.delete(src); erro(new Error(src)); }; i.src = src; })); return fotos.get(src); };
function pinta(x, w, h, tons) {
  const t = tons.map(rgb), n = t.length - 1, l = new Uint8Array(768), d = x.getImageData(0, 0, w, h), a = d.data;
  for (let v = 0; v < 256; v++) { const p = (v / 255) * n, i = Math.min(n - 1, Math.floor(p)); for (let c = 0; c < 3; c++) l[v * 3 + c] = t[i][c] + (t[i + 1][c] - t[i][c]) * (p - i); }
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const v = a[i] * 3; a[i] = l[v]; a[i + 1] = l[v + 1]; a[i + 2] = l[v + 2]; }
  x.putImageData(d, 0, 0);
}
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), tons = (c) => [mix(c, '#000000', .92), mix(c, '#000000', .5), c, mix(c, '#ffffff', .38), '#ffffff'];
export async function objeto3d(nome, p, lado = 520) {
  const i = await abre(`/img/obj/${nome}.webp`), fim = tela(lado, lado), f = fim.getContext('2d');
  for (const [k, cor] of [p.main, p.glow, null].entries()) { const c = tela(lado, lado), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, k * 520, 0, 520, 520, 0, 0, lado, lado); if (cor) pinta(x, lado, lado, tons(cor)); f.drawImage(c, 0, 0); }
  return fim;
}
async function cena3d(nome, p, w, h, claro) {
  const i = await abre(`/img/cena/${nome}.webp`), c = tela(w, h), x = c.getContext('2d', { willReadFrequently: true }), k = Math.max(w / 1280, h / 600);
  x.drawImage(i, (w - 1280 * k) / 2, (h - 600 * k) / 2, 1280 * k, 600 * k);
  pinta(x, w, h, claro ? [mix(p.main, '#ffffff', .72), mix(p.main, '#ffffff', .5), mix(p.main, '#ffffff', .2), mix(p.glow, '#ffffff', .55), '#ffffff'] : [mix(p.night, '#000000', .4), mix(p.main, '#000000', .6), mix(p.main, '#000000', .08), mix(p.main, p.glow, .6), mix(p.glow, '#ffffff', .55)]);
  return c;
}
const quando = 'IntersectionObserver' in window ? new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { quando.unobserve(x.target); x.target.pinta?.(); } }, { rootMargin: '500px' }) : null;
const depois = (e, faz) => { e.pinta = () => faz().catch(() => {}); if (quando) quando.observe(e); else e.pinta(); return e; };

// ---------- texto ----------
const linha = (t) => t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') ? el('b', { textContent: x.slice(2, -2) }) : x.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 $2').replace(/[`_*~|]{1,3}(?=\S)|(?<=\S)[`_*~|]{1,3}/g, '')));
export const texto = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => el('p', { className: /^#{1,3} /.test(x) ? 'forte' : /^[-*] /.test(x) ? 'ponto' : '' }, linha(x.replace(/^(?:#{1,3}|>|-#|[-*]) /, ''))));

// ---------- entrada das peças na tela ----------
const olho = 'IntersectionObserver' in window ? new IntersectionObserver((l) => { let n = 0; for (const x of l) if (x.isIntersecting) { olho.unobserve(x.target); x.target.style.setProperty('--vez', `${Math.min(n++, 6) * 70}ms`); x.target.classList.add('viu'); } }, { rootMargin: '0px 0px -8%' }) : null;
export function entra(e) { e.classList.add('entra'); if (olho) olho.observe(e); else e.classList.add('viu'); return e; }

// ---------- cartão ----------
export function arteDoCartao(p, arte) {
  const extra = arte.produtos[p.id] ?? {}, c = extra.cor ?? p.tons?.[0] ?? arte.cores.marca, pal = paleta(c, extra.cor ? mix(c, '#ffffff', .55) : p.tons?.[1] ?? arte.cores.brilho), caixa = el('div', { className: 'cartao-arte', ariaHidden: 'true' });
  if (extra.imagem) { caixa.append(el('img', { src: extra.imagem, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: (e) => e.target.remove() })); caixa.style.background = pal.deep; return caixa; }
  caixa.style.background = `radial-gradient(circle at 50% 40%,${pal.main},${pal.night})`;
  return depois(caixa, async () => {
    const [f, o] = await Promise.all([cena3d(arte.capa.cena === 'palco' ? 'seda' : arte.capa.cena, pal, 480, 270), objeto3d(extra.objeto ?? (p.objeto || (arte.capa.objeto === 'nenhum' ? 'sacola' : arte.capa.objeto)), pal, 300)]);
    f.className = 'cena'; o.className = 'peca'; caixa.replaceChildren(f, o); caixa.classList.add('pronta');
  });
}

// ---------- blocos ----------
const LIVRE = (b) => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';img-src data:;media-src data:;font-src data:;base-uri 'none';form-action 'none'"><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;font-family:sans-serif;color:${b.cores.texto};--fundo:${b.cores.fundo};--papel:${b.cores.papel};--texto:${b.cores.texto};--marca:${b.cores.marca};--brilho:${b.cores.brilho}}*{box-sizing:border-box}${b.css.replace(/<\//g, '<\\/')}</style><body>${b.html}<script>const cores=${JSON.stringify(b.cores)};for(const k of['fillStyle','strokeStyle','shadowColor']){const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,k);Object.defineProperty(CanvasRenderingContext2D.prototype,k,{...d,set(v){d.set.call(this,typeof v==='string'?v.replace(/var\\(--(\\w+)\\)/g,(a,n)=>cores[n]??a):v)}})}</script><script>${b.js.replace(/<\/script/gi, '<\\/script')}</script>`;
const moldura = (b, cores, nome) => { const f = el('iframe', { className: 'livre', title: b.titulo || nome, loading: 'lazy' }); f.setAttribute('sandbox', 'allow-scripts'); let vezes = 0; f.onload = () => { if (++vezes > 1) f.remove(); }; f.srcdoc = LIVRE({ html: '', css: '', js: '', ...b, cores }); f.style.height = b.onde === 'fundo' ? '100%' : `${b.altura}px`; return f; };
const relogios = new Set();
function bloco(id, b, arte) {
  const caixa = el('section', { className: `bloco bloco-${b.tipo}`, id: `b-${id}` }), titulo = b.titulo && el('h2', { className: 'bloco-titulo', textContent: b.titulo }), t = b.texto && el('div', { className: 'bloco-texto' }, texto(b.texto));
  if (b.tipo === 'faixa') { const f = () => el('div', { className: 'faixa-fila' }, b.itens.map((i) => el('span', { textContent: `${i.emoji ? `${i.emoji} ` : ''}${i.titulo}` }))); const v = Math.max(1, Math.ceil(9 / b.itens.length)), fila = () => Array.from({ length: v }, f), copia = el('div', { className: 'faixa-meia' }, fila()); copia.ariaHidden = 'true'; caixa.classList.add('faixa'); caixa.append(el('div', { className: 'faixa-corre' }, el('div', { className: 'faixa-meia' }, fila()), copia)); return caixa; }
  caixa.append(...[titulo, t].filter(Boolean));
  if (b.tipo === 'passos') caixa.append(el('ol', { className: 'passos' }, b.itens.map((i) => entra(el('li', { className: 'item' }, i.emoji && el('span', { className: 'marca', textContent: i.emoji, ariaHidden: 'true' }), el('h3', { textContent: i.titulo }), i.texto && el('p', { textContent: i.texto }))))));
  if (b.tipo === 'lista') caixa.append(el('ul', { className: 'lista' }, b.itens.map((i) => entra(el('li', { className: 'item' }, i.emoji && el('span', { className: 'marca', textContent: i.emoji, ariaHidden: 'true' }), el('div', {}, el('h3', { textContent: i.titulo }), i.texto && el('p', { textContent: i.texto })))))));
  if (b.tipo === 'perguntas') caixa.append(el('div', { className: 'perguntas' }, b.itens.map((i) => el('details', { className: 'item' }, el('summary', { textContent: i.titulo }), el('p', { textContent: i.texto })))));
  if (b.tipo === 'botoes') caixa.append(el('div', { className: 'botoes' }, b.itens.map((i) => el('a', { className: 'comprar', href: i.link, target: '_blank', rel: 'noopener nofollow ugc', textContent: `${i.emoji ? `${i.emoji} ` : ''}${i.titulo}` }))));
  if (b.tipo === 'imagem') caixa.append(el('img', { src: b.imagem, alt: b.titulo, loading: 'lazy', referrerPolicy: 'no-referrer', onerror: () => caixa.remove() }));
  if (b.tipo === 'contagem') { const n = el('p', { className: 'contagem', role: 'timer' }), faz = () => { const s = Math.max(0, Math.floor((Date.parse(b.ate) - Date.now()) / 1000)); n.replaceChildren(...[[Math.floor(s / 86400), 'dias'], [Math.floor(s / 3600) % 24, 'horas'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'seg']].map(([v, r]) => el('span', {}, el('b', { textContent: String(v).padStart(2, '0') }), r))); }; faz(); relogios.add(setInterval(faz, 1000)); caixa.append(n); }
  if (b.tipo === 'livre') caixa.append(moldura(b, arte.cores, id));
  return caixa;
}

// ---------- letreiro da capa ----------
const medidor = tela(1, 1).getContext('2d');
let ajusta = () => {};
addEventListener('resize', () => ajusta());
function letreiro(h, t, arte) {
  h.textContent = ''; h.ariaLabel = t;
  h.append(...t.split(' ').map((w, n) => { const s = el('span', { className: 'palavra' }, el('span', { textContent: w })); s.ariaHidden = 'true'; s.style.setProperty('--n', n); return [s, ' ']; }).flat());
  ajusta = () => {
    const larga = h.parentElement.clientWidth, teto = arte.capa.jeito === 'poster' ? 230 : arte.capa.jeito === 'lado' ? 132 : 158, alto = innerHeight * (innerWidth < 760 ? .34 : arte.capa.jeito === 'poster' ? .5 : arte.capa.jeito === 'centro' ? .32 : .42);
    medidor.font = `${arte.titulo === 'Figtree' || arte.titulo === 'Franklin' ? 900 : 400} 100px "${arte.titulo}"`;
    const maior = Math.max(...t.split(' ').map((w) => medidor.measureText(w).width / 100), .5);
    let s = Math.min(teto, (larga * .985) / maior); h.style.fontSize = `${s}px`;
    for (let n = 0; n < 24 && h.offsetHeight > alto && s > 34; n++) { s *= .93; h.style.fontSize = `${s}px`; }
  };
  document.fonts.load(`100px "${arte.titulo}"`, t).finally(() => ajusta());
  ajusta();
}
let mexe = null;
addEventListener('pointermove', (e) => { if (mexe && e.pointerType === 'mouse') mexe((e.clientX / innerWidth - .5) * 2, (e.clientY / innerHeight - .5) * 2); }, { passive: true });

let ordem = 0;
export function veste(loja) {
  const { arte } = loja, c = arte.cores, eu = ++ordem, claro = luz(c.fundo) > .32, corpo = document.body, raiz = corpo.style;
  const v = { fundo: c.fundo, papel: c.papel, texto: c.texto, marca: c.marca, brilho: c.brilho, sobre: sobre(c.marca), preco: legivel(c.marca, c.papel, 4.5), destaque: legivel(c.brilho, c.fundo, 3.2), canto: `${arte.cartao.canto}px`, colunas: arte.cartao.colunas, titulo: `"${arte.titulo}"`, corpo: `"${arte.corpo}"` };
  for (const [k, x] of Object.entries(v)) raiz.setProperty(`--${k}`, x);
  Object.assign(corpo.dataset, { capa: arte.capa.jeito, altura: arte.capa.altura, cartao: arte.cartao.jeito, colunas: arte.cartao.colunas ? 'sim' : '', botao: arte.botao.forma, toque: arte.botao.efeito, entrada: arte.entrada, claro: claro ? 'sim' : '', letra: arte.titulo.replaceAll(' ', '') });
  document.documentElement.style.background = c.fundo; document.querySelector('meta[name=theme-color]').content = c.fundo;
  $('cssLoja').textContent = Object.values(arte.css).join('\n');
  // Capa
  const pal = paleta(c.marca, c.brilho), capa = $('capaFundo'), lugar = $('capaObjeto');
  letreiro($('capaTitulo'), arte.capa.titulo || loja.nome, arte); $('capaFrase').textContent = arte.capa.frase; $('capaBotao').textContent = arte.capa.botao || 'Ver produtos';
  capa.replaceChildren(); lugar.replaceChildren(); $('capa').dataset.fundo = arte.capa.fundo; $('capa').dataset.objeto = arte.capa.objeto === 'nenhum' ? '' : 'sim';
  if (arte.capa.fundo === 'imagem' && arte.capa.imagem) capa.append(el('img', { src: arte.capa.imagem, alt: '', referrerPolicy: 'no-referrer', onerror: (e) => e.target.remove() }));
  if (arte.capa.fundo === 'cena') cena3d(arte.capa.cena, pal, 1280, 600, claro).then((x) => { if (eu === ordem) capa.replaceChildren(x); }, () => {});
  const nomes = [...new Set(loja.grupos.flatMap((g) => g.itens.map((i) => arte.produtos[i.id]?.objeto ?? i.objeto)).filter((x) => x && x !== arte.capa.objeto))].slice(0, 2);
  if (arte.capa.objeto !== 'nenhum') Promise.all([objeto3d(arte.capa.objeto, pal), ...nomes.map((n) => objeto3d(n, paleta(c.brilho, c.marca), 260))]).then((l) => { if (eu !== ordem) return; lugar.replaceChildren(...l.map((x, n) => { x.className = `obj obj${n}`; return x; })); }, () => {});
  mexe = (x, y) => { lugar.style.transform = `translate3d(${x * -14}px,${y * -10}px,0) rotate(${x * 1.6}deg)`; capa.style.transform = `scale(1.06) translate3d(${x * 9}px,${y * 6}px,0)`; };
  // Blocos
  for (const t of relogios) clearInterval(t); relogios.clear();
  const lista = Object.entries(arte.blocos).sort((a, b) => a[1].ordem - b[1].ordem);
  for (const onde of ['topo', 'antes', 'depois']) $(`em-${onde}`).replaceChildren(...lista.filter(([, b]) => b.onde === onde).map(([id, b]) => bloco(id, b, arte)));
  $('fundoLivre').replaceChildren(...lista.filter(([, b]) => b.onde === 'fundo').slice(0, 1).map(([id, b]) => moldura(b, c, id)));
  fundo($('fundo'), arte.efeito, c, claro);
}

// ---------- QR ----------
export async function qr(o, loja) {
  const c = loja.arte.qr, caixa = el('figure', { className: 'qr' }); caixa.dataset.moldura = c.moldura;
  let imagem = '';
  if (c.centro === 'icone' && loja.icone) imagem = loja.icone;
  if (c.centro === 'objeto') { const nome = c.objeto || loja.arte.capa.objeto; if (nome !== 'nenhum') imagem = await objeto3d(nome, paleta(loja.arte.cores.marca, loja.arte.cores.brilho), 200).then((x) => x.toDataURL(), () => ''); }
  caixa.append(el('div', { className: 'qr-placa' }, desenhaQr(o.qr, c, { imagem })), c.legenda && !o.endereco && el('figcaption', { textContent: c.legenda }));
  return caixa;
}
