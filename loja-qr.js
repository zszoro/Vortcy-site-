// Desenha o QR Code do jeito da loja, em SVG. Os quadradinhos chegam prontos do bot; aqui muda só a forma e a cor.
const NS = 'http://www.w3.org/2000/svg', svg = (tag, at = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); return e; };
// Retângulo com um raio em cada canto: cima-esquerda, cima-direita, baixo-direita, baixo-esquerda.
const caixa = (x, y, l, [a, b, c, d]) => `M${x + a} ${y}H${x + l - b}${b ? `a${b} ${b} 0 0 1 ${b} ${b}` : ''}V${y + l - c}${c ? `a${c} ${c} 0 0 1 ${-c} ${c}` : ''}H${x + d}${d ? `a${d} ${d} 0 0 1 ${-d} ${-d}` : ''}V${y + a}${a ? `a${a} ${a} 0 0 1 ${a} ${-a}` : ''}z`;
const bola = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
let conta = 0;
export function desenhaQr({ n, m }, c, { imagem } = {}) {
  const lado = n + 8, meio = c.centro !== 'nenhum' && (imagem || c.emoji) ? Math.floor(n * .2 / 2) * 2 + 1 : 0, de = (n - meio) / 2, ate = de + meio;
  const olho = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7), tem = (x, y) => x >= 0 && y >= 0 && x < n && y < n && m[y * n + x] === '1' && !olho(x, y) && !(meio && x >= de && x < ate && y >= de && y < ate);
  let d = '', o = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!tem(x, y)) continue;
    const X = x + 4, Y = y + 4;
    if (c.pontos === 'redondo') d += bola(X + .5, Y + .5, .47);
    else if (c.pontos === 'losango') d += `M${X + .5} ${Y - .12}L${X + 1.12} ${Y + .5}L${X + .5} ${Y + 1.12}L${X - .12} ${Y + .5}z`;
    else if (c.pontos === 'estrela') d += `M${X + .5} ${Y - .14}Q${X + .86} ${Y + .14} ${X + 1.14} ${Y + .5}Q${X + .86} ${Y + .86} ${X + .5} ${Y + 1.14}Q${X + .14} ${Y + .86} ${X - .14} ${Y + .5}Q${X + .14} ${Y + .14} ${X + .5} ${Y - .14}z`;
    else if (c.pontos === 'junto') { const a = tem(x, y - 1), b = tem(x + 1, y), e = tem(x, y + 1), f = tem(x - 1, y); d += caixa(X, Y, 1.01, [a || f ? 0 : .42, a || b ? 0 : .42, e || b ? 0 : .42, e || f ? 0 : .42]); }
    else d += caixa(X, Y, 1.01, [0, 0, 0, 0]);
  }
  // Olhos: os três cantos que a câmera procura primeiro.
  for (const [x, y, k] of [[4, 4, 0], [n - 3, 4, 1], [4, n - 3, 3]]) {
    const r = (v) => (c.olhos === 'redondo' ? [v, v, v, v] : c.olhos === 'folha' ? [0, 1, 2, 3].map((i) => (i === k || i === (k + 2) % 4 ? 0 : v)) : [0, 0, 0, 0]);
    o += caixa(x, y, 7, r(1.7)) + caixa(x + 1, y + 1, 5, r(1)) + caixa(x + 2, y + 2, 3, r(.8));
  }
  const id = `qr${++conta}`, e = svg('svg', { viewBox: `0 0 ${lado} ${lado}`, role: 'img', 'aria-label': 'QR Code para pagar' }), g = svg('linearGradient', { id, x1: 0, y1: 0, x2: lado, y2: lado, gradientUnits: 'userSpaceOnUse' });
  g.append(svg('stop', { offset: 0, 'stop-color': c.cor }), svg('stop', { offset: 1, 'stop-color': c.cor2 }));
  e.append(g, svg('rect', { width: lado, height: lado, rx: 3, fill: c.fundo }), svg('path', { d, fill: `url(#${id})` }), svg('path', { d: o, fill: `url(#${id})`, 'fill-rule': 'evenodd' }));
  if (meio) {
    const p = de + 4, r = meio / 2;
    if (imagem) { const corte = svg('clipPath', { id: `${id}c` }); corte.append(svg('circle', { cx: p + r, cy: p + r, r: r - .3 })); e.append(corte, svg('image', { href: imagem, x: p + .3, y: p + .3, width: meio - .6, height: meio - .6, 'clip-path': `url(#${id}c)`, preserveAspectRatio: 'xMidYMid slice' })); }
    else { const t = svg('text', { x: p + r, y: p + r, 'font-size': meio * .8, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = c.emoji; e.append(t); }
  }
  return e;
}
