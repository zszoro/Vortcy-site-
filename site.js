import { banner, letreiro, luz, mix, paleta, quebra, semAcento, sorteio } from './arte.js';
import { NICHOS } from './nichos.js';

// Edite aqui: preço, link do bot e quem vende.
const SITE = {
  adicionar: 'https://discord.com/api/oauth2/authorize?client_id=1585752587347562559&scope=bot+applications.commands&permissions=1409021242551',
  preco: 'R$ 9,90',
  vendedor: '', // nome, CPF ou CNPJ e contato de quem vende. Vazio: a linha não aparece.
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

for (const a of document.querySelectorAll('[data-testar]')) { Object.assign(a, { href: SITE.adicionar, target: '_blank', rel: 'noopener' }); a.textContent ||= 'Testar 3 dias grátis'; }
for (const e of document.querySelectorAll('[data-preco]')) e.textContent = SITE.preco;
if (SITE.vendedor) Object.assign($('vendedor'), { hidden: false, textContent: SITE.vendedor });
{ const [reais, centavos] = SITE.preco.replace('R$', '').trim().split(','); document.querySelector('.reais').textContent = reais; document.querySelector('.centavos').textContent = `,${centavos}`; }

/* ---------- Palco ---------- */
async function escreveNome() {
  const n = nicho(), c = $('nomao');
  await document.fonts.load(`60px "${n.fonte}"`);
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  if (!w || n !== nicho()) return;
  c.width = w * k; c.height = h * k;
  const x = c.getContext('2d'); x.scale(k, k);
  const t = semAcento(nome()).toLocaleUpperCase('pt-BR'), linhas = quebra(t, n.fonte, 3);
  letreiro(x, linhas, { cx: 8, topo: 8, area: w - 26, altura: h - 26, fonte: n.fonte, p: { ...p(), sombra: estado.cor === n.cor ? n.brilho : estado.cor }, jeito: 'chapado', lado: 'left', estica: 1.55 });
}
function pintaPalco(troca) {
  const n = nicho(), cores = p();
  // A página é sempre roxa. A cor escolhida vale para o servidor de exemplo e para o nome.
  const s = $('servidor').style;
  s.setProperty('--main', cores.main); s.setProperty('--glow', cores.glow); s.setProperty('--night', cores.night); s.setProperty('--fonte', `"${n.fonte}"`);
  $('comando').style.setProperty('--cliente', cores.main);
  if (troca && !calmo) { const o = $('chefe'); o.classList.remove('troca'); void o.offsetWidth; o.classList.add('troca'); }
  return escreveNome();
}
// Fundo chapado com sombra de retícula, como em gibi impresso.
function pintaFundo() {
  const c = $('cena'), k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d');
  if (!w) return;
  c.width = w * k; c.height = h * k; x.scale(k, k);
  x.fillStyle = '#6a1ee0'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f0d99';
  const passo = w < 700 ? 9 : 13;
  for (let j = 0, y = 0; y < h + passo; y += passo * 0.5, j++) for (let i = (j % 2) * passo / 2; i < w + passo; i += passo) {
    const f = (i / w) * 0.9 + (y / h) * 0.55 - 0.42; if (f <= 0.03) continue;
    x.beginPath(); x.arc(i, y, Math.min(passo * 0.52, passo * 0.62 * f), 0, 6.3); x.fill();
  }
}
new ResizeObserver(() => { pintaFundo(); escreveNome().catch(erro); }).observe($('inicio'));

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
  $('frase').textContent = `Montando ${n}`; $('capa-nome').textContent = n; $('leve').textContent = estado.nome.trim() ? `Bora montar ${n}?` : 'Bora montar o seu?';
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

/* ---------- Parede ---------- */
$('muro').append(...['bots', 'drops', 'keys', 'musica', 'gemas', 'espadas', 'sites', 'frutas', 'vip'].map((x) => cria('img', { src: `img/arte/${x}.webp`, alt: '', width: 900, height: 345, loading: 'lazy', decoding: 'async' })));

/* ---------- Esteira ---------- */
// Nunca escreva avaliação de cliente aqui. As de verdade vêm do canal do Discord, por /api/avaliacoes.
const EU = [
  'Nota 5. Fui eu que dei.',
  'Me chama de gorila na call que eu respondo.',
  'As artes ali de cima fui eu que fiz. A minha foto, não.',
  'Pode cantar errado. Eu acho a música.',
  'Não gostou do que eu montei? Usa o /desfazer, sem ressentimento.',
  'Manda o vídeo longo que eu corto e ponho a legenda.',
  'Cobro no Pix sem vergonha nenhuma. O dinheiro vai para o dono.',
];
function carrega(lista) {
  const papel = (r, copia) => { const f = cria('figure', { className: 'recado' }, cria('blockquote', { textContent: r.texto }), cria('figcaption', { textContent: r.nome })); if (copia) f.setAttribute('aria-hidden', 'true'); return f; };
  // Duas metades iguais: quando a primeira sai, a segunda está no mesmo lugar.
  const volta = []; while (volta.length < 8) volta.push(...lista);
  $('carga').replaceChildren(...[0, 1].flatMap((m) => volta.map((r, i) => papel(r, m > 0 || i >= lista.length))));
  $('carga').style.setProperty('--tempo', `${volta.length * 6}s`);
}
carrega(EU.map((texto) => ({ texto, nome: 'Vortcy, falando dele mesmo' })));
fetch('/api/avaliacoes').then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!(d?.avaliacoes?.length >= 3)) return;
  $('falas-titulo').textContent = 'Agora quem fala são eles'; $('falas-texto').textContent = 'Direto do canal de avaliações do nosso Discord.';
  carrega(d.avaliacoes);
}).catch(() => {});

/* ---------- Convite fixo no celular ---------- */
// Aparece quando nenhum outro botão de testar está na tela.
{
  const vendo = new Set(), outros = [...document.querySelectorAll('main [data-testar]')];
  const olho = new IntersectionObserver((l) => { for (const e of l) vendo[e.isIntersecting ? 'add' : 'delete'](e.target); const some = vendo.size > 0 || scrollY < 200; $('fixo').classList.toggle('sobe', !some); $('fixo').inert = some; });
  outros.forEach((b) => olho.observe(b));
}
