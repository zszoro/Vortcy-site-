// O que se mexe no site: o gorila, a retícula do fundo e tudo o que é "impresso" quando entra na tela.
// Regras: só transform, opacity e clip-path; nada fica escondido se a animação não rodar; quem pede menos movimento recebe a página parada.
const raiz = document.documentElement, menos = matchMedia('(prefers-reduced-motion: reduce)');
export const calmo = () => menos.matches || raiz.classList.contains('parado');
const limita = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- Botão de parar ---------- */
for (const b of document.querySelectorAll('[data-parar]')) {
  const escreve = () => { b.textContent = raiz.classList.contains('parado') ? 'Ligar animações' : 'Parar animações'; };
  b.onclick = () => { const p = raiz.classList.toggle('parado'); try { localStorage.setItem('parado', p ? '1' : ''); } catch { /* sem memória */ } escreve(); dispatchEvent(new Event('ritmo')); };
  b.hidden = menos.matches; escreve();
}

/* ---------- Quem entra na tela é impresso ---------- */
const olho = new IntersectionObserver((l) => {
  // Vários juntos entram um atrás do outro, na ordem da página.
  l.filter((e) => e.isIntersecting).forEach((e, i) => { e.target.style.setProperty('--fila', i); e.target.classList.add('viu'); olho.unobserve(e.target); });
}, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
export const imprime = (...alvos) => alvos.flat().forEach((e) => olho.observe(e));

/* ---------- Retícula ---------- */
// Fundo chapado com sombra de pontos, como em gibi. Os pontos incham perto do dedo ou do mouse e respiram a 12 quadros por segundo.
const PONTOS = `precision highp float;uniform vec2 tam,alvo;uniform float k,t,forca,cresce,passo,alcance,vivo;
void main(){vec2 p=vec2(gl_FragCoord.x,tam.y*k-gl_FragCoord.y)/k,g=vec2(p.x+p.y,p.x-p.y)/passo,c0=floor(g);float tinta=0.;
for(int n=0;n<4;n++){vec2 q=c0+vec2(n==1||n==3?1.:0.,n>1?1.:0.),c=vec2(q.x+q.y,q.x-q.y)*passo*.5;
float f=c.x/tam.x*.9+c.y/tam.y*.55-.42;f+=vivo*sin(c.x*.012+c.y*.02-t*1.5)*.07;float d=max(0.,1.-distance(c,alvo)/alcance);f=(f+vivo*d*d*.85*forca)*cresce;
if(f>.03){float r=min(passo*.56,passo*.62*f);tinta=max(tinta,smoothstep(.5,-.5,(distance(p,c)-r)*k));}}
gl_FragColor=vec4(mix(vec3(.416,.118,.878),vec3(.247,.051,.6),tinta),1.);}`;
// A placa de vídeo desenha os pontos. Sem ela, o fundo é pintado uma vez e fica parado.
function prancha(c) {
  const g = c.getContext('webgl', { antialias: false, powerPreference: 'low-power' }); if (!g) return null;
  const parte = (tipo, texto) => { const s = g.createShader(tipo); g.shaderSource(s, texto); g.compileShader(s); return s; }, pr = g.createProgram();
  g.attachShader(pr, parte(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); g.attachShader(pr, parte(g.FRAGMENT_SHADER, PONTOS)); g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) return null;
  g.useProgram(pr); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(pr, 'a'), 2, g.FLOAT, false, 0, 0);
  const u = (n) => g.getUniformLocation(pr, n), us = Object.fromEntries(['tam', 'alvo', 'k', 't', 'forca', 'cresce', 'passo', 'alcance', 'vivo'].map((n) => [n, u(n)]));
  return (v) => { g.viewport(0, 0, c.width, c.height); g.uniform2f(us.tam, v.w, v.h); g.uniform2f(us.alvo, v.x, v.y); for (const n of ['k', 't', 'forca', 'cresce', 'passo', 'alcance', 'vivo']) g.uniform1f(us[n], v[n]); g.drawArrays(g.TRIANGLES, 0, 3); };
}
function aMao(c) {
  const x = c.getContext('2d'); if (!x) return () => {};
  return ({ w, h, k, passo }) => {
    x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = '#6a1ee0'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f0d99'; x.beginPath();
    for (let j = 0, y = 0; y < h + passo; y += passo * 0.5, j++) for (let i = (j % 2) * passo / 2; i < w + passo; i += passo) {
      const f = (i / w) * 0.9 + (y / h) * 0.55 - 0.42; if (f <= 0.03) continue;
      const r = Math.min(passo * 0.56, passo * 0.62 * f); x.moveTo(i + r, y); x.arc(i, y, r, 0, 6.3);
    }
    x.fill();
  };
}
export function reticula(c) {
  const placa = prancha(c), desenha = placa ?? aMao(c), dono = c.parentElement, alvo = { x: -999, y: -999, f: 0 };
  let visto = true, ultimo = 0, comeco = 0;
  function pinta(t, cresce) {
    const k = Math.min(1.5, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return;
    const W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    desenha({ w, h, k, t, cresce, x: alvo.x, y: alvo.y, forca: alvo.f, passo: w < 700 ? 9 : 13, alcance: w < 700 ? 90 : 170, vivo: calmo() ? 0 : 1 });
  }
  function quadro(t) {
    if (!visto || calmo()) return;
    requestAnimationFrame(quadro);
    if (t - ultimo < 80) return; // 12 quadros por segundo, como desenho animado
    ultimo = t; comeco ||= t; alvo.f *= alvo.x < 0 ? 0.8 : 0.985;
    pinta(t / 1000, limita((t - comeco) / 650, 0, 1));
  }
  const toca = (e) => { const r = c.getBoundingClientRect(); alvo.x = e.clientX - r.left; alvo.y = e.clientY - r.top; alvo.f = 1; };
  dono.addEventListener('pointermove', toca, { passive: true }); dono.addEventListener('pointerdown', toca, { passive: true }); dono.addEventListener('pointerleave', () => { alvo.x = -999; });
  const liga = () => { if (calmo() || !placa) pinta(0, 1); else requestAnimationFrame(quadro); };
  c.addEventListener('webglcontextlost', (e) => e.preventDefault());
  new IntersectionObserver((e) => { const v = e.at(-1).isIntersecting; if (v && !visto) { visto = true; liga(); } else visto = v; }).observe(dono);
  new ResizeObserver(() => pinta(ultimo / 1000, calmo() || !placa || comeco ? 1 : 0)).observe(c);
  addEventListener('ritmo', liga); liga();
}

/* ---------- Gorila ---------- */
// A arte é uma só, recortada em corpo, cabeça, chapéu e pálpebras. Ele acompanha o mouse ou o dedo, pisca e cumprimenta com o chapéu.
const ponteiro = { x: innerWidth / 2, y: innerHeight / 2, em: 0 };
for (const n of ['pointermove', 'pointerdown']) addEventListener(n, (e) => { ponteiro.x = e.clientX; ponteiro.y = e.clientY; ponteiro.em = performance.now(); }, { passive: true });
export function gorila(el) {
  const p = (n) => el.querySelector(`.${n}`), cabeca = p('cabeca'), chapeu = p('chapeu'), lid = p('palpebra');
  let visto = false, x = 0, y = 0, fixo = null, acaso = { x: 0, y: 0, ate: 0 }, antes = scrollY, pisca = 0, rodando = false;
  function quadro(t) {
    if (!visto || calmo()) { rodando = false; for (const e of [cabeca, chapeu]) e.style.translate = e.style.rotate = ''; return; }
    requestAnimationFrame(quadro);
    const r = el.getBoundingClientRect(), cx = r.left + r.width * 0.56, cy = r.top + r.height * 0.42;
    let ax, ay;
    if (fixo) { const f = fixo.getBoundingClientRect(); ax = (f.left + f.width / 2 - cx) / (r.width * 0.7); ay = (f.top + f.height / 2 - cy) / (r.width * 0.7); }
    else if (t - ponteiro.em < 3500) { ax = (ponteiro.x - cx) / (innerWidth * 0.5); ay = (ponteiro.y - cy) / (innerHeight * 0.5); }
    else { if (t > acaso.ate) acaso = { x: Math.random() * 1.8 - 0.9, y: Math.random() * 0.9 - 0.3, ate: t + 1400 + Math.random() * 2600 }; ax = acaso.x; ay = acaso.y; }
    // Rolar a página puxa a cabeça junto.
    const v = limita((scrollY - antes) / 30, -1, 1); antes = scrollY;
    x += (limita(ax, -1, 1) - x) * 0.09; y += (limita(ay + v * 1.4, -1, 1) - y) * 0.09;
    const respira = Math.sin(t / 900) * 0.18, mexe = `${(x * 0.72).toFixed(3)}% ${(y * 0.7 + respira).toFixed(3)}%`, vira = `${(x * 2.6).toFixed(3)}deg`;
    cabeca.style.translate = chapeu.style.translate = mexe; cabeca.style.rotate = chapeu.style.rotate = vira;
    if (t > pisca) { if (pisca) lid.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 130 }); pisca = t + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 3600); }
  }
  const liga = () => { if (!rodando && visto && !calmo()) { rodando = true; antes = scrollY; requestAnimationFrame(quadro); } };
  new IntersectionObserver((e) => { visto = e.at(-1).isIntersecting; liga(); }, { rootMargin: '80px' }).observe(el); addEventListener('ritmo', liga);
  const eu = {
    olha: (alvo) => { fixo = alvo; },
    olhos: () => { if (calmo()) return; el.classList.remove('troca'); void el.offsetWidth; el.classList.add('troca'); },
    // Levanta o chapéu e devolve. Enquanto isso, a cabeça abaixa um pouco.
    cumprimenta: () => {
      if (calmo()) return Promise.resolve();
      p('copa').animate([{ transform: 'none' }, { transform: 'translateY(1%)', offset: 0.12 }, { transform: 'translate(-2%,-4.4%) rotate(-8deg)', offset: 0.42, easing: 'steps(2)' }, { transform: 'translate(-2%,-4%) rotate(-6deg)', offset: 0.68 }, { transform: 'translateY(.8%)', offset: 0.88 }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.3,.9,.3,1)' });
      return p('testa').animate([{ transform: 'none' }, { transform: 'translateY(1.6%)', offset: 0.45 }, { transform: 'translateY(1.6%)', offset: 0.7 }, { transform: 'none' }], { duration: 820, easing: 'ease-out' }).finished.catch(() => {});
    },
    // Joga o chapéu para cima e pega de volta.
    comemora: () => { eu.olhos(); if (!calmo()) p('copa').animate([{ transform: 'none' }, { transform: 'translateY(2%)', offset: 0.1 }, { transform: 'translateY(-46%) rotate(-190deg)', offset: 0.5, easing: 'ease-in' }, { transform: 'translateY(1.5%) rotate(-360deg)', offset: 0.9 }, { transform: 'rotate(-360deg)' }], { duration: 1300, easing: 'cubic-bezier(.2,.7,.4,1)' }); },
    acena: () => { if (!calmo()) p('testa').animate([{ transform: 'none' }, { transform: 'translateY(1.3%)' }, { transform: 'none' }], { duration: 170, easing: 'steps(3)' }); },
  };
  el.addEventListener('click', () => { eu.cumprimenta(); eu.olhos(); });
  return eu;
}
