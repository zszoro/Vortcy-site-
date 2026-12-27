// Arte do site: colore as peças 3D em cinza e escreve o nome por cima, tudo no navegador do visitante.
const CAP = { Anton: 0.859, 'Bowlby One': 0.742, 'Dela Gothic One': 0.726, 'Titan One': 0.71, 'Russo One': 0.7, 'Racing Sans One': 0.635 };
const LADO = 520;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const luz = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function paleta(cor, brilho) {
  const l = luz(cor);
  const main = l < 0.05 ? mix(cor, '#ffffff', 0.25) : l > 0.4 ? mix(cor, '#000000', 0.35) : cor;
  return { main, glow: brilho, deep: mix(main, '#000000', 0.55), night: mix(main, '#050508', 0.86), bright: mix(main, '#ffffff', 0.35) };
}
export const semAcento = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');
export function sorteio(texto) {
  let h = 2166136261; for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h += 0x6d2b79f5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const imagens = new Map();
const abre = (src) => { if (!imagens.has(src)) imagens.set(src, new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { imagens.delete(src); erro(new Error(`Imagem não carregou: ${src}`)); }; i.src = src; })); return imagens.get(src); };
function curva(tons) {
  const t = tons.map(rgb), n = t.length - 1, lut = new Uint8Array(768);
  for (let v = 0; v < 256; v++) { const p = (v / 255) * n, i = Math.min(n - 1, Math.floor(p)); for (let c = 0; c < 3; c++) lut[v * 3 + c] = t[i][c] + (t[i + 1][c] - t[i][c]) * (p - i); }
  return lut;
}
function pinta(ctx, w, h, lut) {
  const d = ctx.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const v = a[i] * 3; a[i] = lut[v]; a[i + 1] = lut[v + 1]; a[i + 2] = lut[v + 2]; }
  ctx.putImageData(d, 0, 0);
}
const prontas = new Map();
function guarda(chave, faz) {
  if (!prontas.has(chave)) { if (prontas.size > 40) prontas.delete(prontas.keys().next().value); prontas.set(chave, faz().catch((e) => { prontas.delete(chave); throw e; })); }
  return prontas.get(chave);
}
const tons = (c) => [mix(c, '#000000', 0.92), mix(c, '#000000', 0.5), c, mix(c, '#ffffff', 0.38), '#ffffff'];
export const objeto = (nome, p) => guarda(`o ${nome} ${p.main} ${p.glow}`, async () => {
  const img = await abre(`img/obj/${nome}.webp`), fim = tela(LADO, LADO), f = fim.getContext('2d');
  [p.main, p.glow, null].forEach((cor, i) => {
    const c = tela(LADO, LADO), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, i * LADO, 0, LADO, LADO, 0, 0, LADO, LADO);
    if (cor) pinta(x, LADO, LADO, curva(tons(cor)));
    f.drawImage(c, 0, 0);
  });
  return fim;
});
export const cenario = (nome, p) => guarda(`c ${nome} ${p.main} ${p.glow}`, async () => {
  const img = await abre(`img/cena/${nome}.webp`), c = tela(1280, 600), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  pinta(x, 1280, 600, curva([mix(p.night, '#000000', 0.4), mix(p.main, '#000000', 0.6), mix(p.main, '#000000', 0.08), mix(p.main, p.glow, 0.6), mix(p.glow, '#ffffff', 0.55)]));
  return c;
});

const medidor = tela(1, 1).getContext('2d');
const mede = (t, fonte) => { medidor.font = `100px "${fonte}"`; return medidor.measureText(t).width / 100; };
export function quebra(t, fonte, curto = 6) {
  const w = t.split(' ');
  if (w.length === 1 || t.length <= curto) return [t];
  const larga = (o) => Math.max(...o.map((l) => mede(l, fonte)));
  return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).sort((a, b) => larga(a) - larga(b))[0];
}
// Letreiro com volume. Cada linha ocupa a largura toda e cresce na altura até o limite.
export function letreiro(x, linhas, { cx, topo, area, altura, fonte, p, jeito = 'bloco', lado = 'center', estica = 1.7 }) {
  const cap = CAP[fonte], vao = altura * 0.055, cabe = (altura - vao * (linhas.length - 1)) / linhas.length;
  const tam = linhas.map((l) => Math.min(cabe / cap, (area * 0.96) / mede(l, fonte)));
  const alto = tam.map((s) => Math.min(cabe, s * cap * estica)), soma = alto.reduce((a, b) => a + b, 0) + vao * (linhas.length - 1);
  let y = topo + (altura - soma) / 2;
  linhas.forEach((l, i) => {
    const s = tam[i], k = alto[i] / (s * cap), fundo = Math.max(3, Math.round(s * cap * 0.075));
    y += alto[i] + (i ? vao : 0);
    x.save(); x.translate(cx, y); x.scale(1, k); x.font = `${s}px "${fonte}"`; x.textAlign = lado; x.textBaseline = 'alphabetic';
    const poe = (dx, dy, cor) => { x.fillStyle = cor; x.fillText(l, dx, dy); };
    if (jeito === 'chapado') { // tinta chapada: contorno preto e a cor do cliente saindo por baixo, fora do registro
      const d = Math.max(4, s * 0.05), t = Math.max(6, s * 0.055); x.lineJoin = 'round'; x.lineWidth = t; x.strokeStyle = '#12061f';
      x.strokeText(l, d, d); x.strokeText(l, 0, 0); poe(d, d, p.sombra); x.lineWidth = t * 0.55; x.strokeText(l, 0, 0); poe(0, 0, '#fbf6ff'); x.restore(); return;
    }
    x.save(); x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = fundo * 2.4; x.shadowOffsetY = fundo; poe(fundo, fundo, p.night); x.restore();
    if (jeito === 'contorno') { x.lineWidth = Math.max(2, s * 0.024); x.lineJoin = 'round'; x.strokeStyle = p.glow; x.strokeText(l, fundo * 1.25, fundo * 1.25); poe(0, 0, '#ffffff'); }
    else {
      for (let d = fundo; d > 0; d--) poe(d, d, mix(p.main, p.deep, d / fundo));
      const g = x.createLinearGradient(0, -s * cap, 0, 0);
      if (jeito === 'brilho') { g.addColorStop(0, mix(p.glow, '#ffffff', 0.55)); g.addColorStop(1, p.glow); } else { g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, mix(p.glow, '#ffffff', 0.62)); }
      poe(0, 0, jeito === 'duas' && i === linhas.length - 1 ? p.glow : g);
    }
    x.restore();
  });
  return y;
}
function etiqueta(x, p, nome, X, Y, h, area, lado) {
  if (!nome) return;
  const t = nome.toLocaleUpperCase('pt-BR'); let s = h * 0.52;
  const larg = (q) => { x.font = `800 ${q}px Figtree`; return x.measureText(t).width + h * 0.9; };
  while (larg(s) > area && s > 8) s -= 1;
  const w = larg(s), e = X - { left: 0, center: w / 2, right: w }[lado];
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(e, Y, w, h, h * 0.14); x.fill();
  x.fillStyle = mix(p.main, '#000000', 0.62); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, e + h * 0.45, Y + h * 0.54);
}
const halo = (x, p, X, Y, r, o) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, p.glow); g.addColorStop(1, `${p.glow}00`); x.globalAlpha = o; x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); x.globalAlpha = 1; };

export const CENAS = ['cristais', 'tunel', 'fios', 'seda', 'plastico', 'cidade', 'metal', 'cubos', 'hexa', 'muro'];
const JEITOS = ['bloco', 'contorno', 'duas', 'brilho'];
// Banner de painel. n muda a composição, o cenário, o acabamento e o lado.
export async function banner(alvo, { titulo, nome, p, fonte, motivo, n }) {
  const W = 960, H = 368, r = sorteio(`${titulo} ${n}`), lay = ['cena', 'gigante', 'fatias', 'dupla', 'recorte'][n % 5];
  const [fundo, obj] = await Promise.all([cenario(CENAS[(n * 3 + Math.floor(n / 10)) % CENAS.length], p), objeto(motivo, p), document.fonts.load(`40px "${fonte}"`), document.fonts.load('800 20px Figtree')]);
  const c = tela(W, H), x = c.getContext('2d'), vira = r() < 0.5, lado = (v) => (vira ? W - v : v), t = titulo.toLocaleUpperCase('pt-BR');
  const cena = (z = 1.1, dx = 0) => { const w = W * z, h = w * 600 / 1280; x.drawImage(fundo, (W - w) / 2 + dx, (H - h) / 2, w, h); if (!dx) borda(); };
  const poe = (X, Y, s, ang = 0, borra = 0, op = 1) => { x.save(); x.globalAlpha = op; x.translate(X, Y); x.rotate(ang * Math.PI / 180); if (vira) x.scale(-1, 1); if (borra && 'filter' in x) x.filter = `blur(${borra}px)`; if (!borra) { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 26; x.shadowOffsetY = 14; } x.drawImage(obj, -s / 2, -s / 2, s, s); x.restore(); };
  const borda = () => { const b = x.createRadialGradient(W / 2, H / 2, H * 0.6, W / 2, H / 2, W * 0.62); b.addColorStop(0, '#0000'); b.addColorStop(1, '#0009'); x.fillStyle = b; x.fillRect(0, 0, W, H); };
  const veu = (de, ate, o) => { const g = x.createLinearGradient(lado(de), 0, lado(ate), 0), cor = mix(p.night, '#000000', 0.35); g.addColorStop(0, `${cor}00`); g.addColorStop(1, cor); x.globalAlpha = o; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1; };
  const faiscas = (X, Y, R, q = 26) => { x.fillStyle = mix(p.glow, '#ffffff', 0.4); for (let i = 0; i < q; i++) { const a = r() * 6.28, d = R * (0.5 + r() * 0.7), s = 1 + r() ** 4 * 5; x.globalAlpha = 0.4 + r() * 0.6; x.beginPath(); x.ellipse(X + Math.cos(a) * d * 1.2, Y + Math.sin(a) * d, s * 1.6, s, a, 0, 6.3); x.fill(); } x.globalAlpha = 1; };
  const texto = (X, area, o = {}) => { const l = quebra(t, fonte, 7), al = o.lado || 'left'; const y = letreiro(x, l, { cx: X, topo: H * 0.1, area, altura: H * (l.length > 1 ? 0.62 : 0.5) + (o.mais || 0), fonte, p, jeito: JEITOS[Math.floor(r() * 4)], lado: al, ...o.extra }); etiqueta(x, p, nome, X, Math.min(H * 0.83, y + H * 0.09), H * 0.115, area, al); };
  const inc = -9 + r() * 18, livre = () => (vira ? W * 0.05 : W * 0.46), area = W * 0.48;
  if (lay === 'cena') { cena(1.2); veu(W * 0.2, W * 0.75, 0.92); halo(x, p, lado(W * 0.23), H / 2, H * 0.75, 0.55); faiscas(lado(W * 0.23), H / 2, H * 0.55); poe(lado(W * 0.23), H * 0.5, H * 1.08, inc); poe(lado(W * 0.02), H * 0.98, H * 0.5, -30, 7); texto(livre(), area); }
  if (lay === 'gigante') { cena(1.05); x.fillStyle = `${p.night}99`; x.fillRect(0, 0, W, H); halo(x, p, W / 2, H / 2, H, 0.4); faiscas(W / 2, H / 2, W * 0.36, 34); letreiro(x, quebra(t, fonte, 11), { cx: W / 2, topo: H * 0.08, area: W * 0.9, altura: H * 0.7, fonte, p, jeito: JEITOS[Math.floor(r() * 4)], estica: 2 }); poe(lado(W * 0.1), H * 0.72, H * 0.72, inc); poe(lado(W * 0.97), H * 0.1, H * 0.42, 24, 5); etiqueta(x, p, nome, vira ? W * 0.05 : W * 0.95, H * 0.83, H * 0.115, W * 0.6, vira ? 'left' : 'right'); }
  if (lay === 'fatias') {
    x.fillStyle = mix(p.night, '#000000', 0.2); x.fillRect(0, 0, W, H); x.globalAlpha = 0.3; cena(1.1); x.globalAlpha = 1;
    [[-0.2, 0.2, 1.1], [0.225, 0.36, 1.5], [0.385, 0.45, 1.8]].forEach(([a, b, z], i) => { x.save(); if (vira) { x.translate(W, 0); x.scale(-1, 1); } x.beginPath(); x.moveTo(W * a, 0); x.lineTo(W * b, 0); x.lineTo(W * (b - 0.12), H); x.lineTo(W * (a - 0.12), H); x.clip(); x.fillStyle = i === 1 ? p.glow : p.main; x.fillRect(0, 0, W, H); x.globalAlpha = i === 1 ? 0.6 : 0.95; cena(z, -W * 0.15); x.restore(); });
    halo(x, p, lado(W * 0.23), H / 2, H * 0.7, 0.4); poe(lado(W * 0.235), H * 0.5, H * 1.04, inc); texto(vira ? W * 0.05 : W * 0.49, W * 0.46);
  }
  if (lay === 'dupla') { cena(1.1); x.fillStyle = `${p.night}aa`; x.fillRect(0, 0, W, H); halo(x, p, W * 0.12, H / 2, H * 0.7, 0.5); halo(x, p, W * 0.88, H / 2, H * 0.7, 0.5); faiscas(W / 2, H / 2, W * 0.38, 40); poe(W * 0.13, H * 0.53, H * 0.86, -9); x.save(); x.translate(W, 0); x.scale(-1, 1); poe(W * 0.12, H * 0.47, H * 0.8, -9); x.restore(); texto(W / 2, W * 0.5, { lado: 'center' }); }
  if (lay === 'recorte') {
    cena(1.1); x.fillStyle = `${mix(p.night, '#000000', 0.2)}d8`; x.fillRect(0, 0, W, H);
    const forma = (d) => { x.beginPath(); x.moveTo(-20, -20); x.lineTo(W * 0.31 + d, -20); x.bezierCurveTo(W * 0.46 + d, H * 0.22, W * 0.46 + d, H * 0.78, W * 0.31 + d, H + 20); x.lineTo(-20, H + 20); x.closePath(); };
    x.save(); if (vira) { x.translate(W, 0); x.scale(-1, 1); } x.shadowColor = '#000'; x.shadowBlur = 30; forma(12); x.fillStyle = p.glow; x.fill(); x.shadowBlur = 0; forma(0); x.clip(); x.fillStyle = p.main; x.fillRect(0, 0, W, H); x.globalAlpha = 0.8; cena(1.3, -W * 0.2); x.restore();
    faiscas(lado(W * 0.22), H / 2, H * 0.5, 18); poe(lado(W * 0.225), H * 0.5, H * 1.05, inc); texto(vira ? W * 0.05 : W * 0.485, W * 0.465);
  }

  alvo.width = W; alvo.height = H; alvo.getContext('2d').drawImage(c, 0, 0);
}
