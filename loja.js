// Página da loja de um servidor. Preço, estoque e pagamento vêm do bot; esta página só mostra e pergunta.
import { festa } from './loja-fundo.js';
import { arteDoCartao, el, entra as chega, qr as quadroQr, texto, veste } from './loja-arte.js';

const $ = (id) => document.getElementById(id), API = '/api/conta', NOME = location.pathname.split('/')[2] ?? '';
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ABERTO = ['escolhendo', 'criando', 'pix', 'manual'], ESTADO = { escolhendo: 'Falta escolher como pagar', criando: 'Gerando a cobrança', pix: 'Esperando o pagamento', manual: 'A equipe vai conferir', revisao: 'Em conferência com a equipe', entregue: 'Entregue', expirado: 'Venceu', cancelado: 'Cancelado' };
const T = (k, padrao) => loja?.arte?.textos?.[k] || padrao;
let base = null, eu = null, loja = null, atual = null, relogio = 0, espia = 0;

const avisa = (t) => { $('aviso').textContent = t; $('aviso').hidden = !t; if (t) $('aviso').scrollIntoView({ block: 'nearest' }); };
const mostra = (qual) => { for (const t of ['carregando', 'fechada', 'pedido', 'pedidos', 'vitrine']) $(t).hidden = t !== qual; document.body.classList.toggle('pagando', qual !== 'vitrine'); };
async function vai(url, corpo) {
  const r = await fetch(url, corpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null), d = await r?.json().catch(() => null);
  if (!d) throw new Error('Sem conexão com o site. Confira a internet e tente de novo.');
  if (d.sair) { eu = null; pessoa(); throw new Error('A sua entrada venceu. Entre de novo.'); }
  if (d.erro) throw new Error(d.erro);
  return d;
}
async function pede(passo, mais = {}) {
  let d = await vai(API, { acao: 'loja', loja: NOME, passo, ...mais });
  for (const fim = Date.now() + 90_000; d.espera;) {
    if (Date.now() > fim) throw new Error('O bot demorou demais. Olhe em Meus pedidos antes de tentar de novo.');
    d = await vai(`${API}?resposta=${d.espera}`);
  }
  return d;
}
async function ocupa(botao, texto, faz) {
  if (botao.disabled) return;
  const antes = botao.textContent;
  botao.disabled = true; botao.textContent = texto; avisa('');
  try { await faz(); } catch (e) { avisa(e.message); } finally { botao.disabled = false; botao.textContent = antes; }
}
async function copia(botao, texto) {
  const antes = botao.dataset.antes ??= botao.textContent;
  let foi = await navigator.clipboard?.writeText(texto).then(() => true, () => false);
  if (!foi) { const t = el('textarea', { value: texto, className: 'fora' }); document.body.append(t); t.select(); foi = document.execCommand('copy'); t.remove(); botao.focus(); }
  botao.textContent = foi ? 'Copiado' : 'Não copiou. Selecione o texto'; setTimeout(() => { botao.textContent = antes; }, 2200);
}

const comLinks = (t) => t.split(/(https?:\/\/[^\s<>"']+)/).map((x, n) => (n % 2 ? el('a', { href: x, target: '_blank', rel: 'noopener noreferrer', textContent: x }) : x));

// ---------- entrada ----------
function pessoa() {
  $('quem').hidden = $('abrePedidos').hidden = !eu; $('entrar').hidden = Boolean(eu) || !base?.discord || !loja?.grupos?.length;
  if (eu) { $('foto').src = eu.foto; $('foto').title = eu.nome; }
}
function entra(produto, editar) {
  if (!base.discord) return avisa(loja.convite ? 'A entrada pelo site está fechada agora. Compre pelo servidor no Discord.' : 'A entrada pelo site está fechada agora. Tente mais tarde.');
  const x = crypto.randomUUID();
  try { sessionStorage.setItem('vortcy-volta', x); sessionStorage.setItem('vortcy-loja', `/loja/${NOME}${produto ? `?p=${produto}` : editar ? '?editar=1' : ''}`); } catch { /* aba sem memória */ }
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: base.app, response_type: 'token', scope: 'identify', redirect_uri: base.volta, state: x })}`;
}
$('entrar').onclick = () => entra();
$('sair').onclick = async () => { await vai(API, { sair: true }).catch(() => {}); eu = null; para(); pessoa(); if (loja) vitrine(); };

// ---------- vitrine ----------
function cartao(p, sozinho) {
  const extra = loja.arte.produtos[p.id] ?? {}, escrito = extra.texto || p.texto; let qtd = 1;
  const conta = el('output', { textContent: '1', ariaLive: 'polite' }), preco = el('p', { className: 'cartao-preco', textContent: reais(p.cents) });
  const muda = (n) => { qtd = Math.min(p.max, Math.max(1, qtd + n)); conta.textContent = qtd; menos.disabled = qtd === 1; mais.disabled = qtd === p.max; preco.textContent = reais(p.cents * qtd); };
  const menos = el('button', { type: 'button', textContent: '−', ariaLabel: `Menos um de ${p.nome}`, disabled: true, onclick: () => muda(-1) }), mais = el('button', { type: 'button', textContent: '+', ariaLabel: `Mais um de ${p.nome}`, onclick: () => muda(1) });
  const compra = el('button', { type: 'button', className: 'comprar', textContent: p.max ? T('comprar', 'Comprar') : loja.paga ? T('esgotado', 'Esgotado') : 'Em breve', disabled: !p.max, onclick: () => (eu ? ocupa(compra, 'Separando', async () => abre((await pede('comprar', { produto: p.id, qtd })).pedido)) : entra(p.id)) });
  const linhas = texto(escrito), longo = escrito.length > 130 || linhas.length > 3, sobre = linhas.length > 0 && el('div', { className: `cartao-texto${longo ? ' curto' : ''}` }, linhas);
  const ver = longo && el('button', { type: 'button', className: 'leve', textContent: 'Ver tudo', ariaExpanded: 'false', onclick: () => { const abriu = !sobre.classList.toggle('curto'); ver.textContent = abriu ? 'Ver menos' : 'Ver tudo'; ver.ariaExpanded = String(abriu); } });
  return chega(el('article', { className: `cartao${p.max ? '' : ' sem'}${extra.destaque || sozinho ? ' destaque' : ''}`, id: `p-${p.id}` }, loja.arte.cartao.arte && arteDoCartao(p, loja.arte), extra.selo && el('span', { className: 'selo', textContent: extra.selo }),
    el('div', { className: 'cartao-corpo' }, el('h3', { className: 'cartao-nome', textContent: `${!loja.arte.cartao.arte && p.emoji ? `${p.emoji} ` : ''}${p.nome}` }), sobre, ver,
      el('div', { className: 'cartao-pe' }, el('div', {}, preco, p.max > 0 && p.resta !== undefined && el('p', { className: 'resta', textContent: p.resta === 1 ? 'Só resta 1' : `${p.resta} em estoque` })), p.max > 1 && el('div', { className: 'qtd', role: 'group', ariaLabel: 'Quantidade' }, menos, conta, mais), compra))));
}
function desenha() {
  $('grupos').replaceChildren(...loja.grupos.map((g) => ({ ...g, itens: g.itens.filter((p) => !loja.arte.produtos[p.id]?.esconder) })).filter((g) => g.itens.length).map((g) => el('section', { className: 'grupo' }, el('h2', { className: 'grupo-nome', textContent: g.nome }), g.texto && el('div', { className: 'intro' }, texto(g.texto)), el('div', { className: 'cartoes' }, g.itens.map((p) => cartao(p, g.itens.length === 1))))));
  $('busca').hidden = loja.grupos.reduce((a, g) => a + g.itens.length, 0) < 9; filtra();
}
function vitrine() { para(); atual = null; mostra('vitrine'); desenha(); }
const limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function filtra() {
  const q = limpo($('procura').value.trim()); let achou = 0;
  for (const g of $('grupos').children) { let aqui = 0; for (const x of g.querySelectorAll('.cartao')) { x.hidden = Boolean(q) && !limpo(x.querySelector('h3').textContent).includes(q); aqui += !x.hidden; } g.hidden = !aqui; achou += aqui; }
  $('nada').hidden = achou > 0;
}
$('procura').oninput = filtra;

// ---------- pedido ----------
const para = () => { clearInterval(relogio); clearTimeout(espia); };
const linhaCopia = (rotulo, valor, botao) => el('div', { className: 'dado' }, el('span', { textContent: rotulo }), el('code', { textContent: valor }), botao && el('button', { type: 'button', className: 'leve', textContent: 'Copiar', ariaLabel: `Copiar ${rotulo.toLowerCase()}`, onclick: (e) => copia(e.currentTarget, valor) }));
const servidor = (frase) => (loja.convite ? el('a', { href: loja.convite, target: '_blank', rel: 'noopener', textContent: frase }) : frase);
function forma(o, f) {
  const paga = (b, moeda) => ocupa(b, 'Gerando', async () => abre((await pede('pagar', { pedido: o.id, forma: f.id, moeda })).pedido));
  const b = el('button', { type: 'button', className: 'forma' }, f.icone && el('img', { src: `https://cdn.discordapp.com/emojis/${f.icone}.webp?size=64`, alt: '', width: 32, height: 32, onerror: (e) => e.target.remove() }), el('span', {}, el('b', { textContent: f.nome }), el('small', { textContent: f.auto ? `${f.empresa.split(':')[0]}. Entrega sozinha` : `${f.empresa}. A equipe confere` })), f.valor && el('b', { className: 'quanto', textContent: f.valor }));
  if (!f.moedas) { b.onclick = async () => { for (const x of document.querySelectorAll('.forma')) x.disabled = true; avisa(''); b.classList.add('indo'); try { abre((await pede('pagar', { pedido: o.id, forma: f.id })).pedido); } catch (e) { avisa(e.message); for (const x of document.querySelectorAll('.forma')) x.disabled = false; b.classList.remove('indo'); } }; return b; }
  const moedas = el('div', { className: 'moedas', hidden: true }, f.moedas.map((m) => { const x = el('button', { type: 'button', className: 'comprar', textContent: m.nome, onclick: () => paga(x, m.id) }); return x; }));
  b.ariaExpanded = 'false'; b.onclick = () => { moedas.hidden = !moedas.hidden; b.ariaExpanded = String(!moedas.hidden); };
  return el('div', {}, b, moedas);
}
function cobranca(o) {
  const total = el('div', {}, el('p', { className: 'total-nome', textContent: T('pague', 'Pague') }), el('p', { className: 'total', textContent: o.cobrado ?? reais(o.cents) }), o.cobrado && el('p', { textContent: `Equivale a ${reais(o.cents)}` }));
  const copiar = o.codigo && el('button', { type: 'button', className: 'comprar', textContent: T('copiar', 'Copiar o código Pix'), onclick: (e) => copia(e.currentTarget, o.codigo) }), qr = o.qr && el('div', { className: 'qr' });
  if (qr) quadroQr(o, loja).then((x) => qr.replaceWith(x), (e) => console.error(e));
  const vez = el('p', { className: 'vez', role: 'status', textContent: o.analise ? 'Pagamento em análise na empresa' : o.estado === 'manual' ? 'Esperando a equipe conferir' : 'Esperando o seu pagamento' });
  const passos = (...x) => el('ol', { className: 'rapido' }, x.map((t) => el('li', {}, t)));
  if (o.conta) return [total, copiar, linhaCopia(o.conta.pix ? 'Chave Pix' : `Conta em ${o.conta.banco}`, o.conta.chave, true), o.conta.titular && linhaCopia('Titular', o.conta.titular), vez, qr, passos('Pague o valor certo.', ['Mande o comprovante e o número ', el('b', { textContent: o.id }), ' em um ticket ', servidor('no servidor da loja'), '.'], 'A equipe confere e libera. A entrega aparece aqui e no seu privado.')];
  if (o.url) return [total, el('a', { className: 'comprar', href: o.url, target: '_blank', rel: 'noopener', textContent: `Pagar em ${o.empresa}` }), vez, passos('O botão abre a página segura da empresa em outra aba.', 'Pague lá e volte para cá.', 'A entrega aparece aqui e no seu privado.')];
  if (o.endereco) return [total, linhaCopia(`Valor exato em ${o.endereco.moeda}`, String(o.endereco.valor), true), linhaCopia('Endereço', o.endereco.para, true), o.endereco.extra && linhaCopia('Memo', String(o.endereco.extra), true), vez, qr, passos('Envie exatamente este valor, nesta moeda e nesta rede. Em outra rede, o dinheiro se perde.', 'A confirmação leva alguns minutos.')];
  return [total, copiar, vez, qr, passos('Copie o código, ou aponte a câmera do banco para o QR.', ['No aplicativo do banco, escolha ', el('b', { textContent: 'Pix copia e cola' }), '.'], 'Volte para cá. A entrega aparece sozinha.')];
}
function entrega(o) {
  const e = o.entrega;
  if (!e) return [el('p', { className: 'grande', textContent: 'Pagamento confirmado. A equipe da loja faz a entrega.' })];
  if (e.falhou) return [el('p', { className: 'grande' }, 'Não consegui abrir a entrega agora. Digite /compras ', servidor('no servidor da loja'), ' ou abra um ticket com o número ', el('b', { textContent: o.id }), '.')];
  const tudo = e.itens?.join('\n') ?? e.texto;
  return [el('p', { className: 'grande', textContent: `${o.qtd}x ${o.nome}` }), tudo && el('div', { className: 'recebido', tabIndex: 0 }, e.itens ? e.itens.map((x) => el('p', {}, comLinks(x))) : e.texto.split('\n').map((x) => el('p', {}, comLinks(x)))), tudo && el('button', { type: 'button', className: 'comprar', textContent: 'Copiar tudo', onclick: (x) => copia(x.currentTarget, tudo) }),
    e.arquivos?.length ? el('p', {}, `${e.arquivos.length === 1 ? 'O arquivo' : 'Os arquivos'} `, el('b', { textContent: e.arquivos.join(', ') }), e.privado ? ' já foi para o seu privado no Discord.' : ' não chegou: o seu privado está fechado para o bot. ', !e.privado && servidor('Entre no servidor da loja'), !e.privado && ' e digite /compras para baixar.')
      : el('p', { textContent: e.privado ? 'Também mandei no seu privado no Discord. Fica guardado em Meus pedidos.' : 'Fica guardado em Meus pedidos. O seu privado está fechado, então não mandei no Discord.' })];
}
function abre(o) {
  para(); atual = o; mostra('pedido');
  const caixa = $('pedido'), aberto = ABERTO.includes(o.estado), pago = o.estado === 'entregue', resumo = `${o.qtd}x ${o.nome}`;
  const falta = el('b', { className: 'relogio', role: 'timer', ariaLabel: 'Tempo para pagar' }), corda = el('i'), cancela = ['escolhendo', 'manual'].includes(o.estado) && el('button', { type: 'button', className: 'leve', textContent: 'Cancelar o pedido', onclick: (e) => ocupa(e.currentTarget, 'Cancelando', async () => { await pede('desistir', { pedido: o.id }); await recarrega(); vitrine(); }) });
  const paguei = o.estado === 'pix' && el('button', { type: 'button', className: 'leve', textContent: 'Já paguei', onclick: (e) => ocupa(e.currentTarget, 'Conferindo', async () => { const d = (await pede('ver', { pedido: o.id })).pedido; abre(d); if (d.estado === 'pix') avisa('Ainda não caiu. Eu continuo conferindo sozinho.'); }) });
  const volta = el('button', { type: 'button', className: 'leve', textContent: 'Voltar para a loja', onclick: vitrine });
  const papel = o.estado === 'escolhendo' ? [el('div', {}, el('p', { className: 'total-nome', textContent: resumo }), el('p', { className: 'total', textContent: reais(o.cents) })), el('h2', { textContent: 'Como você quer pagar?' }), el('div', { className: 'formas' }, o.formas.map((f) => forma(o, f)))]
    : aberto ? o.estado === 'criando' ? [el('p', { className: 'vez', role: 'status', textContent: 'Gerando a cobrança' })] : cobranca(o)
      : pago ? entrega(o) : [el('p', { className: 'grande', textContent: { revisao: 'O pagamento chegou, mas com algo diferente do pedido. A equipe da loja vai conferir. Não pague de novo.', expirado: 'O tempo para pagar acabou e o produto voltou para a loja. Se você já pagou, espere: o bot continua conferindo por um tempo.', cancelado: 'Pedido cancelado. Nada foi cobrado por esta página.' }[o.estado] ?? 'Este pedido não está mais aberto.' })];
  caixa.replaceChildren(el('div', { className: 'pagar-topo' }, el('p', { textContent: aberto ? (o.estado === 'escolhendo' ? 'O produto fica separado por' : `${resumo}. Vence em`) : pago ? 'Pagamento confirmado' : resumo }), aberto ? falta : el('b', { className: 'relogio', textContent: pago ? T('pago', 'Pago!') : ESTADO[o.estado].split(' ')[0] }), aberto && el('div', { className: 'corda', ariaHidden: 'true' }, corda)),
    el('div', { className: `pagar-papel${qrTem(o) ? ' com-qr' : ''}` }, o.nota && el('p', { className: 'nota', textContent: o.nota }), papel), el('div', { className: 'pagar-pe' }, paguei, cancela, volta, el('span', { textContent: `Pedido ${o.id}` })));
  caixa.focus({ preventScroll: true }); requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'instant' }));
  if (!aberto) return;
  const inteiro = o.estado === 'escolhendo' ? 600_000 : 31 * 60_000;
  const tique = () => { const s = Math.max(0, Math.round((o.vence - Date.now()) / 1000)); falta.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; corda.style.transform = `scaleX(${Math.min(1, (s * 1000) / inteiro)})`; };
  tique(); relogio = setInterval(tique, 1000);
  olha(o);
}
const qrTem = (o) => Boolean(o.qr) && !['escolhendo', 'criando'].includes(o.estado);
// O bot avisa o site quando o pedido muda. De vez em quando a página pergunta direto, para o aviso perdido não travar ninguém.
function olha(o, vez = 1) {
  espia = setTimeout(async () => {
    if (atual !== o) return;
    let novo = null;
    if (!document.hidden) try {
      novo = vez % 12 === 0 ? (await pede('ver', { pedido: o.id })).pedido : (await vai(`${API}?pedido=${o.id}`)).pedido;
    } catch { /* tenta de novo na próxima */ }
    if (atual !== o || !$('pedido').isConnected) return;
    if (novo && (novo.estado !== o.estado || Boolean(novo.analise) !== Boolean(o.analise)) && !(novo.estado === 'escolhendo')) { await recarrega(); abre(novo); if (novo.estado === 'entregue') { festa(loja.arte.cores); setTimeout(() => bolinha(true), 5000); } return undefined; }
    olha(o, vez + 1);
  }, 4000);
}
async function pedidos() {
  para(); atual = null; mostra('carregando'); $('carregando').textContent = 'Buscando os seus pedidos.';
  const { pedidos: l } = await pede('meus');
  $('lista').replaceChildren(...(l.length ? l.map((o) => { const b = el('button', { type: 'button', className: 'comprar', textContent: o.estado === 'entregue' ? 'Ver a entrega' : 'Continuar', onclick: () => ocupa(b, 'Abrindo', async () => abre((await pede('ver', { pedido: o.id })).pedido)) }); return el('li', {}, el('div', {}, el('b', { textContent: `${o.qtd}x ${o.nome}` }), el('span', { textContent: `${reais(o.cents)}, ${new Date(o.quando).toLocaleDateString('pt-BR')}. ${ESTADO[o.estado]}` })), b); }) : [el('li', { textContent: 'Você ainda não comprou nesta loja.' })]));
  mostra('pedidos');
}
$('abrePedidos').onclick = () => { avisa(''); pedidos().catch((e) => { vitrine(); avisa(e.message); }); };
for (const b of document.querySelectorAll('[data-loja]')) b.onclick = vitrine;
const recarrega = async () => { try { const d = await vai(`${API}?loja=${NOME}`); if (d.loja?.grupos) loja = { ...d.loja, arte: loja.arte }; } catch { /* fica com a vitrine que já estava */ } };

// ---------- editor do dono ----------
const IDEIAS = ['Tema de anime, bem colorido', 'Deixa mais escuro e elegante', 'QR Code redondo com estrela no meio', 'Chuva de emojis do meu tema', 'Letra maior e mais forte na capa', 'Coloca uma contagem para uma promoção'];
const falas = [{ t: 'Me diga o que quer no site. Eu mudo qualquer parte: cores, letras, animação, capa, textos, cartões e até o QR Code.' }];
let desfaz = false;
function vesteDeNovo(arte) { const faz = () => { loja = { ...loja, arte }; veste(loja); if (!$('vitrine').hidden) desenha(); else if (atual) abre(atual); }; if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(faz); else faz(); }
function editor(aberto) {
  const caixa = $('editor'); caixa.hidden = false; document.body.classList.toggle('editando', aberto); $('bolinha')?.style.setProperty('display', aberto ? 'none' : 'block', 'important'); dispatchEvent(new Event('resize'));
  if (!aberto) return caixa.replaceChildren(el('button', { type: 'button', className: 'ed-abre', textContent: '🎨 Editar o site', onclick: () => editor(true) }));
  const lista = el('div', { className: 'ed-falas', role: 'log' }), campo = el('textarea', { placeholder: 'Ex.: deixa azul, com neve caindo e o QR redondo', maxLength: 1200, ariaLabel: 'O que mudar no site' }), manda = el('button', { type: 'submit', textContent: 'Mudar' });
  const outro = el('button', { type: 'button', textContent: '🎲 Gerar outro' }), volta = el('button', { type: 'button', textContent: '↩️ Desfazer', disabled: !desfaz });
  const pinta = () => { lista.replaceChildren(...falas.map((f) => el('p', { className: f.minha ? 'minha' : f.ruim ? 'ruim' : f.pensa ? 'pensa' : '', textContent: f.t }))); lista.scrollTop = lista.scrollHeight; };
  async function faz(pedido, passo, mais = {}) {
    if (manda.disabled) return;
    for (const b of [manda, outro, volta]) b.disabled = true;
    if (pedido) falas.push({ t: pedido, minha: true });
    const espera = { t: passo === 'conversar' ? 'Mudando o site' : 'Um instante', pensa: true }; falas.push(espera); pinta();
    try { const r = await pede(passo, mais); falas.splice(falas.indexOf(espera), 1, { t: r.fala }); if (r.mudou !== false) { desfaz = passo !== 'voltar' || desfaz; vesteDeNovo(r.arte); } } catch (e) { falas.splice(falas.indexOf(espera), 1, { t: e.message, ruim: true }); if (/desfazer/.test(e.message)) desfaz = false; }
    manda.disabled = outro.disabled = false; volta.disabled = !desfaz; pinta();
  }
  outro.onclick = () => faz('Gerar outro site', 'gerar'); volta.onclick = () => faz('Desfazer', 'voltar');
  const envia = () => { const t = campo.value.trim(); if (!t || manda.disabled) return; campo.value = ''; faz(t, 'conversar', { texto: t }); };
  campo.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); envia(); } };
  caixa.replaceChildren(el('div', { className: 'ed-caixa' }, el('div', { className: 'ed-topo' }, el('b', { textContent: 'IA do site' }), el('button', { type: 'button', textContent: '×', ariaLabel: 'Fechar', onclick: () => editor(false) })), lista, el('div', { className: 'ed-ideias' }, IDEIAS.map((t) => el('button', { type: 'button', textContent: t, onclick: () => { campo.value = t; campo.focus(); } }))), el('form', { className: 'ed-forma', onsubmit: (e) => { e.preventDefault(); envia(); } }, campo, manda), el('div', { className: 'ed-pe' }, outro, volta)));
  pinta(); if (matchMedia('(pointer:fine)').matches) campo.focus();
  return undefined;
}

// ---------- bolinha ----------
// Fica numa caixa própria para o CSS da loja não esconder nem bagunçar.
let abreBolinha = null;
function bolinha(abre) {
  if (!abreBolinha) {
    const casa = el('div'); casa.style.cssText = 'all:initial!important;position:fixed!important;right:18px!important;bottom:18px!important;z-index:49!important;display:block!important;visibility:visible!important;opacity:1!important';
    const raiz = casa.attachShadow({ mode: 'closed' }), fala = el('div', { className: 'fala', hidden: true }), b = el('button', { type: 'button', ariaLabel: 'Quem fez este site', ariaExpanded: 'false' }, el('img', { src: '/img/bolinha.webp', alt: '', width: 58, height: 58 }));
    const link = el('a', { href: 'https://discord.com/api/oauth2/authorize?client_id=1585752587347562559&scope=bot+applications.commands&permissions=1409021242551', target: '_blank', rel: 'noopener', textContent: 'Me leve para o seu servidor', onclick: () => navigator.sendBeacon?.('/api/toque', 'testar:loja') });
    fala.append(el('p', {}, el('b', { textContent: 'Curtiu? Fui eu que fiz.' })), el('p', { textContent: 'Monto o servidor, a loja e um site desses para você também. Os 3 primeiros dias são grátis.' }), link);
    raiz.append(el('style', { textContent: `*{box-sizing:border-box}.fala{font:16px/1.45 Figtree,sans-serif}button{display:block;width:58px;height:58px;padding:0;border:0;border-radius:50%;overflow:hidden;cursor:pointer;box-shadow:0 6px 24px #0009,0 0 0 2px #a970ff;animation:b 5s ease-in-out infinite}button:focus-visible,a:focus-visible{outline:3px solid #fff;outline-offset:3px}img{display:block;width:100%;height:100%;transition:transform .3s}button:hover img{transform:scale(1.12)}@keyframes b{0%,86%,100%{transform:none}90%{transform:rotate(-9deg) scale(1.06)}95%{transform:rotate(8deg) scale(1.06)}}.fala{position:absolute;right:0;bottom:72px;width:min(290px,calc(100vw - 36px));padding:16px 18px 18px;border-radius:18px 18px 4px 18px;background:#fff;color:#140a22;box-shadow:0 14px 50px #0009;animation:f .35s cubic-bezier(.2,1.4,.4,1)}.fala[hidden]{display:none}@keyframes f{from{transform:translateY(14px) scale(.92);opacity:0}}p{margin:0 0 10px}p b{font-size:19px}a{display:flex;align-items:center;justify-content:center;min-height:48px;padding:8px 14px;border-radius:12px;background:#6a1ee0;color:#fff;font-weight:800;text-decoration:none;text-align:center}@media(prefers-reduced-motion:reduce){*{animation:none!important}}` }), fala, b);
    const muda = (x) => { fala.hidden = !x; b.ariaExpanded = String(x); };
    b.onclick = () => muda(fala.hidden);
    addEventListener('pointerdown', (e) => { if (!e.composedPath().includes(casa)) muda(false); });
    casa.id = 'bolinha'; document.documentElement.append(casa); abreBolinha = () => muda(true);
  }
  if (abre) abreBolinha();
}

// ---------- começo ----------
function fechada(titulo, frase, botao) { $('fechadaTitulo').textContent = titulo; $('fechadaTexto').textContent = frase; if (botao) Object.assign($('fechadaBotao'), { hidden: false, href: botao[1], textContent: botao[0] }); mostra('fechada'); }
const icone = (src) => { if (!src) return; $('icone').src = src; $('icone').hidden = false; $('aba').href = src; };
$('inicio').onclick = (e) => { e.preventDefault(); if (loja?.grupos?.length && $('vitrine').hidden) vitrine(); scrollTo({ top: 0 }); };
try {
  base = await vai(`${API}?loja=${encodeURIComponent(NOME)}`); eu = base.eu; loja = base.loja;
  if (loja.erro) { fechada('Não abri esta loja', loja.erro, loja.fora ? null : ['Tentar de novo', location.pathname]); pessoa(); } else {
    document.title = loja.nome; $('nome').textContent = $('vendedor').textContent = loja.nome; icone(loja.icone);
    if (loja.convite) $('porta').append(', ', servidor('no servidor do Discord'));
    $('denuncia').href = `mailto:zszoro818@gmail.com?subject=${encodeURIComponent(`Denúncia da loja ${NOME}`)}`;
    $('rodape').hidden = $('loja').hidden = false;
    veste(loja); pessoa(); bolinha();
    const vazia = !loja.grupos.length, editar = new URLSearchParams(location.search).has('editar');
    if (loja.fechada || vazia) fechada(loja.fechada ? 'A loja está pausada' : 'Ainda não há produtos aqui', loja.fechada ? 'Volte mais tarde. Quem já comprou acha a entrega em /compras, no servidor.' : 'Os produtos aparecem assim que a loja publicar.', loja.convite && ['Ir para o servidor', loja.convite]);
    else {
      vitrine();
      const quer = new URLSearchParams(location.search).get('p'), alvo = quer && document.getElementById(`p-${quer}`);
      if (alvo) { alvo.classList.add('viu', 'alvo'); setTimeout(() => alvo.scrollIntoView({ block: 'center' }), 500); }
    }
    document.body.classList.remove('abrindo');
    if (eu) {
      const d = await pede('meus').catch(() => ({ pedidos: [] })), o = d.pedidos.find((x) => ABERTO.includes(x.estado));
      if (d.dono) { desfaz = d.desfaz; editor(editar); } else if (editar) avisa('Só quem administra o servidor muda o site. Entre com a conta certa.');
      // Pedido aberto não se perde se a página fechar.
      if (o && !atual && !loja.fechada) abre((await pede('ver', { pedido: o.id })).pedido);
    } else if (editar) entra('', true);
  }
} catch (e) { if (loja?.grupos?.length) avisa(e.message); else fechada('Não abri esta loja', e.message, ['Tentar de novo', location.pathname]); }
