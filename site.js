import { banner, letreiro, luz, mix, paleta, quebra, semAcento, sorteio } from './arte.js';
import { NICHOS } from './nichos.js';

// Edite aqui: preço, texto do plano e convite do servidor onde o cliente contrata.
const SITE = {
  adicionar: 'https://discord.com/api/oauth2/authorize?client_id=1585752587347562559&scope=bot+applications.commands&permissions=1099783335095',
  contratar: '', // vazio: o botão leva para adicionar o bot
  preco: 'R$ 9,90',
  obs: 'Com tudo o que você viu nesta página.',
};

const $ = (id) => document.getElementById(id);
const cria = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos.filter((f) => f != null)); return e; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const estado = { nicho: 0, cor: NICHOS[0].cor, brilho: NICHOS[0].brilho, nome: '', mexeu: false, montado: false, vez: 0, atual: null, artes: {}, extras: [], pedido: 1041 };
const nicho = () => NICHOS[estado.nicho];
const nome = () => estado.nome.trim().replace(/\s+/g, ' ') || 'Vortcy Bot';
const p = () => paleta(estado.cor, estado.brilho);
const erro = (e) => console.warn(e.message);

for (const a of document.querySelectorAll('[data-adicionar]')) Object.assign(a, { href: SITE.adicionar, target: '_blank', rel: 'noopener' });
for (const a of document.querySelectorAll('[data-contratar]')) Object.assign(a, { href: SITE.contratar || SITE.adicionar, target: '_blank', rel: 'noopener', textContent: SITE.contratar ? 'Contratar no Discord' : 'Adicionar ao Discord' });
for (const e of document.querySelectorAll('[data-preco]')) e.textContent = SITE.preco;
$('valor').textContent = `${SITE.preco} por mês`; $('obs').textContent = SITE.obs;

/* ---------- Palco ---------- */
const palco = $('inicio');
async function escreveNome() {
  const n = nicho(), c = $('nomao');
  await document.fonts.load(`60px "${n.fonte}"`);
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (!w || n !== nicho()) return;
  c.width = w * k; c.height = h * k;
  const x = c.getContext('2d'); x.scale(k, k);
  const t = semAcento(nome()).toLocaleUpperCase('pt-BR'), linhas = quebra(t, n.fonte, w < 700 ? 8 : 14);
  letreiro(x, linhas, { cx: w / 2 - 4, topo: 8, area: Math.min(w * 0.93, 1240), altura: h - 34, fonte: n.fonte, p: p(), estica: 1.9 });
}
function pintaPalco(troca) {
  const n = nicho(), cores = p();
  // A página é sempre roxa. A cor escolhida vale para o servidor de exemplo e para o nome.
  const s = $('servidor').style;
  s.setProperty('--main', cores.main); s.setProperty('--glow', cores.glow); s.setProperty('--night', cores.night); s.setProperty('--fonte', `"${n.fonte}"`);
  $('comando').style.setProperty('--cliente', cores.main);
  if (troca && !calmo) { const o = $('chefe'); o.classList.remove('troca'); void o.offsetWidth; o.classList.add('troca'); estouro = 1; }
  return escreveNome();
}
let estouro = 0;
// Fundo: retícula de quadrinho, com os pontos maiores perto do gorila.
function pintaFundo() {
  const c = $('cena'), k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d');
  if (!w) return;
  c.width = w * k; c.height = h * k; x.scale(k, k);
  const X = w / 2, Y = h * 0.4, R = Math.min(w * 0.78, h * 0.82), passo = w < 700 ? 13 : 17;
  const g = x.createRadialGradient(X, Y, 0, X, Y, R);
  g.addColorStop(0, '#6a1ee0'); g.addColorStop(0.45, '#40128f'); g.addColorStop(1, '#12061f');
  x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#9b5cff';
  for (let j = 0, y = 0; y < h + passo; y += passo * 0.866, j++) for (let i = (j % 2) * passo / 2; i < w + passo; i += passo) {
    const f = 1 - Math.hypot(i - X, y - Y) / R; if (f <= 0) continue;
    x.globalAlpha = Math.min(0.85, f * 1.3); x.beginPath(); x.arc(i, y, passo * 0.52 * f ** 0.8, 0, 6.3); x.fill();
  }
}
{ // Brasas subindo atrás do nome
  const c = $('brasa'), x = c.getContext('2d'), r = sorteio('brasa'); let visivel = true, w = 0, h = 0;
  const pts = Array.from({ length: innerWidth < 700 ? 46 : 90 }, () => ({ x: r(), y: r(), s: 0.8 + r() ** 3 * 4.5, v: 0.02 + r() * 0.07, f: r() * 6 }));
  const mede = () => { w = c.width = c.clientWidth; h = c.height = c.clientHeight; };
  new ResizeObserver(() => { mede(); pintaFundo(); escreveNome().catch(erro); }).observe(c);
  let antes = 0;
  const quadro = (t) => {
    if (!visivel) return;
    const dt = Math.min(0.05, (t - antes) / 1000); antes = t; estouro *= 0.94;
    x.clearRect(0, 0, w, h); x.fillStyle = '#dccbff';
    for (const q of pts) {
      q.y -= q.v * dt * (1 + estouro * 26); if (q.y < -0.02) { q.y = 1.02; q.x = r(); }
      x.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t / 900 + q.f));
      x.beginPath(); x.ellipse((q.x + Math.sin(t / 2600 + q.f) * 0.012) * w, q.y * h, q.s, q.s * (1 + estouro * 7), 0, 0, 6.3); x.fill();
    }
    if (!calmo) requestAnimationFrame(quadro);
  };
  new IntersectionObserver(([e]) => { const v = visivel; visivel = e.isIntersecting; if (visivel && !v) requestAnimationFrame(quadro); }).observe(palco);
  mede(); requestAnimationFrame(quadro);
}
if (!calmo) palco.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || innerWidth <= 820) return; palco.style.setProperty('--x', (e.clientX / innerWidth - 0.5) * 2); palco.style.setProperty('--y', (e.clientY / innerHeight - 0.5) * 2); });

function escolheNicho(i) {
  Object.assign(estado, { nicho: i, cor: NICHOS[i].cor, brilho: NICHOS[i].brilho });
  $('cor').value = estado.cor;
  [...$('nichos').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  pintaPalco(true).catch(erro);
}
NICHOS.forEach((n, i) => $('nichos').append(cria('button', { type: 'button', textContent: n.id, onclick: () => { estado.mexeu = true; escolheNicho(i); } })));
$('nome').oninput = (e) => { estado.nome = e.target.value; estado.mexeu = true; escreveNome().catch(erro); };
$('comando').addEventListener('focusin', () => { estado.mexeu = true; });
$('cor').oninput = (e) => {
  estado.mexeu = true; estado.cor = e.target.value;
  if (Math.abs(luz(estado.cor) - luz(estado.brilho)) < 0.15) estado.brilho = '#ffffff';
  clearTimeout(estado.t); estado.t = setTimeout(() => pintaPalco().catch(erro), 60);
};
escolheNicho(0);

/* ---------- Servidor de exemplo ---------- */
const FIXOS = { regras: ['📜', 'regras'], avaliacoes: ['⭐', 'avaliações'], ticket: ['🎫', 'abrir-ticket'] };
const CARGOS = ['✦ Dono', '✧ Gerente', '❖ Equipe', '⟡ Vendedor', '✪ VIP', '◈ Cliente', '⬡ Parceiro', '○ Membro'];
function mapa() {
  const c = nicho().canais.map((x) => ({ ...x, id: `p-${x.nome}` })), f = (id) => ({ id, emoji: FIXOS[id][0], nome: FIXOS[id][1] });
  return [['⤷・início', [f('regras'), f('avaliacoes')]], ['⤷・loja', c.slice(0, 5)], ['⤷・mais produtos', c.slice(5)], ['⤷・atendimento', [f('ticket'), ...estado.extras]]];
}
const acha = (id) => mapa().flatMap(([, l]) => l).find((c) => c.id === id);
const botaoCanal = (c, novo) => cria('button', { type: 'button', className: `canal${novo ? ' nasce' : ''}`, textContent: `${c.emoji}・${c.nome}`, onclick: () => abreCanal(c.id) });
const marca = () => $('lista').querySelectorAll('.canal').forEach((b) => b.setAttribute('aria-current', b.dataset.id === estado.atual));
function listaTudo(novo) {
  $('lista').replaceChildren(...mapa().flatMap(([cat, l]) => [cria('div', { className: 'categoria', textContent: cat }), ...l.map((c) => { const b = botaoCanal(c, c.id === novo); b.dataset.id = c.id; return b; })]));
  marca();
}
const rosto = () => cria('img', { className: 'rosto', src: 'img/gorila/rosto.webp', alt: '', width: 192, height: 192 });
function fala(...corpo) { const m = cria('div', { className: 'msg' }, rosto(), cria('b', { textContent: 'Vortcy' }), cria('div', { className: 'corpo' }, ...corpo)); $('mensagens').append(m); desce(m); return m; }
function voce(...corpo) { const m = cria('div', { className: 'msg' }, cria('span', { className: 'voce', textContent: 'V' }), cria('b', { textContent: 'Você' }), cria('div', { className: 'corpo' }, ...corpo)); m.firstChild.setAttribute('aria-hidden', 'true'); $('mensagens').append(m); desce(m); return m; }
const desce = (m) => { const c = $('mensagens'); if (c.children.length > 1) c.scrollTo({ top: m.offsetTop - c.offsetTop - 16, behavior: calmo ? 'auto' : 'smooth' }); };
const par = (t) => cria('p', { textContent: t });
const botao = (t, onclick) => cria('button', { type: 'button', className: 'botao fino', textContent: t, onclick });
const acoes = (...b) => cria('div', { className: 'acoes' }, ...b);

function abreCanal(id, foca = true) {
  const c = acha(id); if (!c) return;
  estado.atual = id; marca();
  $('titulo-canal').textContent = `${c.emoji}・${c.nome}`; $('mensagens').replaceChildren(); $('mensagens').scrollTop = 0;
  $('outra').hidden = !c.produtos; $('janela').dataset.vista = 'chat';
  if (foca && innerWidth <= 820) $('volta').focus({ preventScroll: true });
  if (c.produtos) return painel(c);
  ({ regras, avaliacoes, ticket }[id] ?? (() => conversaTicket(c)))();
}
function painel(c) {
  const arte = cria('canvas'); arte.setAttribute('role', 'img'); arte.setAttribute('aria-label', `Banner do canal ${c.nome} com o nome ${nome()}`);
  const caixa = cria('div', { className: 'painel' }, arte, ...c.produtos.map(([n, v]) => cria('button', { type: 'button', className: 'produto', onclick: () => compra(n, v) }, cria('span', { textContent: n }), cria('span', { textContent: `R$ ${v}` }))));
  fala(caixa, par('Toque em um produto para simular a compra.'));
  const desenha = () => banner(arte, { titulo: c.nome.replace(/-/g, ' '), nome: nome(), p: p(), fonte: nicho().fonte, motivo: c.objeto, n: estado.artes[c.id] ?? nicho().canais.findIndex((x) => x.nome === c.nome) }).catch(erro);
  desenha();
  $('outra').onclick = () => { estado.artes[c.id] = (estado.artes[c.id] ?? nicho().canais.findIndex((x) => x.nome === c.nome)) + 1; desenha(); $('mensagens').scrollTo({ top: 0 }); };
}
// Desenho que parece um QR, sem dados e com aviso em cima.
function qrFalso() {
  const c = cria('canvas', { width: 290, height: 290 }), x = c.getContext('2d'), r = sorteio(`qr ${estado.pedido}`), q = 10;
  x.fillStyle = '#fff'; x.fillRect(0, 0, 290, 290); x.fillStyle = '#0c1a17';
  for (let i = 2; i < 27; i++) for (let j = 2; j < 27; j++) if (r() < 0.48) x.fillRect(i * q, j * q, q, q);
  x.fillStyle = '#fff'; x.fillRect(0, 112, 290, 66); x.fillStyle = '#0c1a17'; x.font = '800 40px Figtree'; x.textAlign = 'center'; x.fillText('EXEMPLO', 145, 159);
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Lugar do QR Code do PIX'); return c;
}
function compra(produto, valor) {
  const n = ++estado.pedido;
  voce(par(`Quero ${produto}`));
  const pagar = botao('Simular pagamento', async () => {
    pagar.disabled = true; pagar.textContent = 'Conferindo o PIX';
    await espera(900); if (!m.isConnected) return;
    pagar.remove(); fala(par(`Pagamento aprovado. Mandei ${produto} no seu privado.`), acoes(botao('Abrir o privado', () => privado(produto, n))));
  });
  const m = fala(cria('div', { className: 'pix' }, qrFalso(), cria('div', {}, par(`Pedido ${n}`), cria('strong', { textContent: `R$ ${valor}` }), par('No bot, aqui vêm o QR Code e o copia e cola. O item fica reservado por 30 minutos.'))), pagar);
}
function privado(produto, n) {
  const volta = estado.atual; estado.atual = null; marca();
  $('titulo-canal').textContent = 'Mensagem privada do Vortcy'; $('outra').hidden = true; $('mensagens').replaceChildren();
  fala(cria('div', { className: 'painel solta' }, cria('b', { textContent: `Sua compra em ${nome()} chegou` }), par(`${produto}, pedido ${n}.`), par('O conteúdo que o dono colocou no estoque aparece aqui: link, código ou texto.')), par('Ficou guardado em /compras, caso precise de novo.'), acoes(botao('Voltar para a loja', () => abreCanal(volta))));
}
function regras() {
  fala(cria('div', { className: 'painel solta' }, cria('b', { textContent: `Regras de ${nome()}` }), cria('ol', {}, ...['Respeite todo mundo. Ofensa e ameaça dão banimento.', 'Compre só pelos painéis da loja.', 'A equipe nunca pede sua senha.', 'Sem divulgação sem autorização.', 'Problema com pedido? Abra um ticket com o número.'].map((t) => cria('li', { textContent: t })))), par('Eu escrevo e publico as regras junto com o servidor. Você muda o texto quando quiser.'));
}
function avaliacoes() {
  const inicio = fala(par('Eu cuido deste canal com IA. Teste o que acontece com cada avaliação.'), acoes(
    botao('Mandar um elogio', () => { voce(par('Chegou na hora, recomendo a loja.')); setTimeout(() => inicio.isConnected && fala(par('Elogio fica no canal. Obrigado por avaliar.')), 700); }),
    botao('Mandar uma reclamação', async () => {
      const t = par('Paguei e o produto não funcionou.'); voce(t); await espera(1100); if (!t.isConnected) return; t.className = 'segura';
      const m = fala(par('Tirei a mensagem do canal enquanto a equipe confere e te chamei no privado para abrir um ticket. O texto ficou guardado.'), acoes(botao('Equipe confirma o problema', (e) => { e.target.remove(); t.className = ''; fala(par('O problema era real, então a avaliação voltou para o canal.')); }))); return m;
    })));
}
function ticket() {
  fala(par('Como podemos ajudar? Escolha o motivo e eu abro um canal só seu com a equipe.'), acoes(...[['🛒', 'Compra'], ['🛠️', 'Suporte'], ['⭐', 'Avaliação'], ['🤝', 'Parceria']].map(([emoji, m]) => botao(`${emoji} ${m}`, () => {
    const c = { id: `t-${Date.now()}`, emoji, nome: `${m.toLocaleLowerCase('pt-BR')}-${1 + estado.extras.length}`, motivo: m };
    estado.extras.push(c); listaTudo(c.id); abreCanal(c.id);
  }))));
}
function conversaTicket(c) {
  fala(par(`Ticket aberto: ${c.motivo}. Só você e a equipe de ${nome()} veem este canal.`), par('Conte o que aconteceu. Se for uma compra, mande o número do pedido.'), acoes(botao('Fechar o ticket', () => { estado.extras = estado.extras.filter((x) => x !== c); listaTudo(); abreCanal('ticket'); })));
}
$('volta').onclick = () => { $('janela').dataset.vista = 'lista'; $('lista').querySelector('[aria-current=true]')?.focus({ preventScroll: true }); };

async function monta(rolar) {
  const vez = ++estado.vez; estado.montado = true; Object.assign(estado, { artes: {}, extras: [], atual: null });
  const n = nome(), planos = mapa(), total = planos.reduce((s, [, l]) => s + l.length + 1, 0) + CARGOS.length;
  $('frase').textContent = `Montando ${n}`; $('capa-nome').textContent = n; $('leve').textContent = estado.nome.trim() ? `Leve ${n} para o Discord` : 'Leve a sua loja para o Discord';
  $('lista').replaceChildren(); $('mensagens').replaceChildren(); $('membros').replaceChildren(cria('b', { textContent: 'Cargos' })); $('outra').hidden = true; $('titulo-canal').textContent = '/montar'; $('janela').dataset.vista = 'lista';
  $('obra').hidden = false; $('barra').style.width = '0';
  if (rolar) $('servidor').scrollIntoView({ behavior: calmo ? 'auto' : 'smooth' });
  banner($('capa'), { titulo: semAcento(n), nome: '', p: p(), fonte: nicho().fonte, motivo: nicho().objeto, n: 1 }).catch(erro);
  voce(par(`/montar ${n}`));
  const cargos = cria('div', { className: 'cargos' }), conta = par('Criando os cargos'); fala(conta, cargos);
  let feito = 0; const passo = async (t, ms) => { feito++; $('passo').textContent = t; $('barra').style.width = `${(feito / total) * 100}%`; if (!calmo) await espera(ms); return vez === estado.vez; };
  if (rolar && !calmo) await espera(650);
  const cores = p();
  for (const [i, c] of CARGOS.entries()) { for (const onde of [cargos, $('membros')]) onde.append(cria('span', { className: 'nasce', textContent: c, style: `color:${mix(cores.glow, '#ffffff', i / 9)}` })); if (!await passo(`Cargo ${c}`, 90)) return; }
  conta.textContent = `${CARGOS.length} cargos criados. Agora os canais.`;
  for (const [cat, l] of planos) {
    $('lista').append(cria('div', { className: 'categoria nasce', textContent: cat })); if (!await passo(cat, 90)) return;
    for (const c of l) { const b = botaoCanal(c, true); b.dataset.id = c.id; $('lista').append(b); $('lista').scrollTop = 1e5; if (!await passo(`Canal ${c.emoji}・${c.nome}`, 130)) return; }
  }
  conta.textContent = `Pronto: ${CARGOS.length} cargos, ${planos.reduce((s, [, l]) => s + l.length, 0)} canais e 10 painéis com arte.`;
  $('passo').textContent = 'Pronto'; $('frase').textContent = `${n} está de pé`;
  if (!calmo) await espera(700); if (vez !== estado.vez) return;
  $('obra').hidden = true; $('lista').scrollTo({ top: 0, behavior: 'smooth' }); listaTudo(); abreCanal(planos[1][1][0].id, false);
}
$('comando').onsubmit = (e) => { e.preventDefault(); estado.mexeu = true; $('nome').blur(); monta(true).catch(erro); };
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); if (!estado.montado) { estado.mexeu = true; monta(false).catch(erro); } } }, { threshold: 0.3 }).observe($('janela'));

/* ---------- Mural ---------- */
{
  for (const fila of [['bots', 'drops', 'frutas', 'gemas', 'musica', 'vip'], ['espadas', 'keys', 'contas', 'roupas', 'sites', 'design']]) {
    const l = fila.map((x) => `img/arte/${x}.webp`);
    $('fitas').append(cria('div', { className: 'fita' }, ...[...l, ...l].map((src) => cria('img', { src, alt: '', width: 900, height: 345, loading: 'lazy', decoding: 'async' }))));
  }
}
