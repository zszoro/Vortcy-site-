// Página da loja de um servidor. Preço, estoque e pagamento vêm do bot; esta página só mostra e pergunta.
const $ = (id) => document.getElementById(id), API = '/api/conta', NOME = location.pathname.split('/')[2] ?? '';
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e; };
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ABERTO = ['escolhendo', 'criando', 'pix', 'manual'], ESTADO = { escolhendo: 'Falta escolher como pagar', criando: 'Gerando a cobrança', pix: 'Esperando o pagamento', manual: 'A equipe vai conferir', revisao: 'Em conferência com a equipe', entregue: 'Entregue', expirado: 'Venceu', cancelado: 'Cancelado' };
let base = null, eu = null, loja = null, atual = null, relogio = 0, espia = 0;

const avisa = (t) => { $('aviso').textContent = t; $('aviso').hidden = !t; if (t) $('aviso').scrollIntoView({ block: 'nearest' }); };
const mostra = (qual) => { for (const t of ['carregando', 'fechada', 'pedido', 'pedidos', 'vitrine']) $(t).hidden = t !== qual; };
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

// ---------- cor da loja ----------
const canais = (h) => [1, 3, 5].map((n) => parseInt(h.slice(n, n + 2), 16)), luz = (c) => { const [r, g, b] = c.map((x) => { const v = x / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
function pinta([cor] = []) {
  if (!cor) return;
  let c = canais(cor);
  // A cor da loja precisa aguentar letra branca em cima: escurece até dar para ler.
  while (contraste(c, [255, 255, 255]) < 5) c = c.map((x) => Math.floor(x * .92));
  document.body.style.setProperty('--loja', `rgb(${c.join(' ')})`);
  document.querySelector('meta[name=theme-color]').content = `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

// ---------- texto do produto ----------
function linha(t) { return t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((x) => (x.startsWith('**') ? el('b', { textContent: x.slice(2, -2) }) : x.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 $2').replace(/[`_*~|]{1,3}(?=\S)|(?<=\S)[`_*~|]{1,3}/g, ''))); }
const texto = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => el('p', { className: /^#{1,3} /.test(x) ? 'forte' : /^[-*] /.test(x) ? 'ponto' : '' }, linha(x.replace(/^(?:#{1,3}|>|-#|[-*]) /, ''))));
const comLinks = (t) => t.split(/(https?:\/\/[^\s<>"']+)/).map((x, n) => (n % 2 ? el('a', { href: x, target: '_blank', rel: 'noopener noreferrer', textContent: x }) : x));

// ---------- entrada ----------
function pessoa() {
  $('quem').hidden = $('sair').hidden = $('abrePedidos').hidden = !eu; $('entrar').hidden = Boolean(eu) || !base?.discord || !loja || Boolean(loja.fechada);
  if (eu) { $('foto').src = eu.foto; $('eu').textContent = eu.nome; }
}
function entra(produto) {
  if (!base.discord) return avisa(loja.convite ? 'A entrada pelo site está fechada agora. Compre pelo servidor no Discord.' : 'A entrada pelo site está fechada agora. Tente mais tarde.');
  const x = crypto.randomUUID();
  try { sessionStorage.setItem('vortcy-volta', x); sessionStorage.setItem('vortcy-loja', `/loja/${NOME}${produto ? `?p=${produto}` : ''}`); } catch { /* aba sem memória */ }
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: base.app, response_type: 'token', scope: 'identify', redirect_uri: base.volta, state: x })}`;
}
$('entrar').onclick = () => entra();
$('sair').onclick = async () => { await vai(API, { sair: true }).catch(() => {}); eu = null; para(); pessoa(); if (loja) vitrine(); };

// ---------- vitrine ----------
function etiqueta(p) {
  let qtd = 1;
  const conta = el('output', { textContent: '1', ariaLive: 'polite' }), preco = el('p', { className: 'custa', textContent: reais(p.cents) });
  const muda = (n) => { qtd = Math.min(p.max, Math.max(1, qtd + n)); conta.textContent = qtd; menos.disabled = qtd === 1; mais.disabled = qtd === p.max; preco.textContent = reais(p.cents * qtd); };
  const menos = el('button', { type: 'button', textContent: '−', ariaLabel: `Menos um de ${p.nome}`, disabled: true, onclick: () => muda(-1) }), mais = el('button', { type: 'button', textContent: '+', ariaLabel: `Mais um de ${p.nome}`, onclick: () => muda(1) });
  const compra = el('button', { type: 'button', className: 'botao', textContent: p.max ? 'Comprar' : loja.paga ? 'Esgotado' : 'Em breve', disabled: !p.max, onclick: () => (eu ? ocupa(compra, 'Separando', async () => abre((await pede('comprar', { produto: p.id, qtd })).pedido)) : entra(p.id)) });
  const corpo = texto(p.texto), longo = p.texto.length > 190 || corpo.length > 4, sobre = el('div', { className: `sobre${longo ? ' curto' : ''}` }, corpo);
  const ver = longo && el('button', { type: 'button', className: 'trocar', textContent: 'Ver tudo', ariaExpanded: 'false', onclick: () => { const abriu = !sobre.classList.toggle('curto'); ver.textContent = abriu ? 'Ver menos' : 'Ver tudo'; ver.ariaExpanded = String(abriu); } });
  return el('article', { className: `etiqueta${p.max ? '' : ' sem'}`, id: `p-${p.id}` }, el('h3', {}, p.emoji && el('span', { textContent: p.emoji, ariaHidden: 'true' }), p.nome), sobre, ver,
    el('div', { className: 'pe' }, el('div', {}, preco, p.max > 0 && p.resta !== undefined && el('p', { className: 'resta', textContent: p.resta === 1 ? 'Só resta 1' : `${p.resta} em estoque` })), p.max > 1 && el('div', { className: 'qtd', role: 'group', ariaLabel: 'Quantidade' }, menos, conta, mais), compra));
}
function vitrine() {
  para(); atual = null; mostra('vitrine');
  const aberto = document.createDocumentFragment();
  for (const g of loja.grupos) aberto.append(el('section', { className: 'grupo' }, el('h2', { textContent: g.nome }), g.texto && el('div', { className: 'intro' }, texto(g.texto)), el('div', { className: 'etiquetas' }, g.itens.map(etiqueta))));
  $('grupos').replaceChildren(aberto);
  $('busca').hidden = loja.grupos.reduce((a, g) => a + g.itens.length, 0) < 9; filtra();
}
const limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function filtra() {
  const q = limpo($('procura').value.trim()); let achou = 0;
  for (const g of $('grupos').children) { let aqui = 0; for (const x of g.querySelectorAll('.etiqueta')) { x.hidden = Boolean(q) && !limpo(x.querySelector('h3').textContent).includes(q); aqui += !x.hidden; } g.hidden = !aqui; achou += aqui; }
  $('nada').hidden = achou > 0;
}
$('procura').oninput = filtra;

// ---------- pedido ----------
const para = () => { clearInterval(relogio); clearTimeout(espia); };
const linhaCopia = (rotulo, valor, botao) => el('div', { className: 'dado' }, el('span', { textContent: rotulo }), el('code', { textContent: valor }), botao && el('button', { type: 'button', className: 'trocar', textContent: 'Copiar', ariaLabel: `Copiar ${rotulo.toLowerCase()}`, onclick: (e) => copia(e.currentTarget, valor) }));
const servidor = (frase) => (loja.convite ? el('a', { href: loja.convite, target: '_blank', rel: 'noopener', textContent: frase }) : frase);
function forma(o, f) {
  const paga = (b, moeda) => ocupa(b, 'Gerando', async () => abre((await pede('pagar', { pedido: o.id, forma: f.id, moeda })).pedido));
  const b = el('button', { type: 'button', className: 'forma' }, f.icone && el('img', { src: `https://cdn.discordapp.com/emojis/${f.icone}.webp?size=64`, alt: '', width: 32, height: 32, onerror: (e) => e.target.remove() }), el('span', {}, el('b', { textContent: f.nome }), el('small', { textContent: f.auto ? `${f.empresa.split(':')[0]}. Entrega sozinha` : `${f.empresa}. A equipe confere` })), f.valor && el('b', { className: 'quanto', textContent: f.valor }));
  if (!f.moedas) { b.onclick = async () => { for (const x of document.querySelectorAll('.forma')) x.disabled = true; avisa(''); b.classList.add('indo'); try { abre((await pede('pagar', { pedido: o.id, forma: f.id })).pedido); } catch (e) { avisa(e.message); for (const x of document.querySelectorAll('.forma')) x.disabled = false; b.classList.remove('indo'); } }; return b; }
  const moedas = el('div', { className: 'moedas', hidden: true }, f.moedas.map((m) => { const x = el('button', { type: 'button', className: 'botao claro', textContent: m.nome, onclick: () => paga(x, m.id) }); return x; }));
  b.ariaExpanded = 'false'; b.onclick = () => { moedas.hidden = !moedas.hidden; b.ariaExpanded = String(!moedas.hidden); };
  return el('div', {}, b, moedas);
}
function cobranca(o) {
  const total = el('div', { className: 'conta' }, el('p', { textContent: 'Pague' }), el('p', { className: 'total', textContent: o.cobrado ?? reais(o.cents) }), o.cobrado && el('p', { textContent: `Equivale a ${reais(o.cents)}` }));
  const copiar = o.codigo && el('button', { type: 'button', className: 'botao', textContent: 'Copiar o código Pix', onclick: (e) => copia(e.currentTarget, o.codigo) }), qr = o.qr && el('img', { id: 'qr', src: o.qr, alt: o.endereco ? 'QR Code do endereço' : 'QR Code do Pix', width: 240, height: 240 });
  const vez = el('p', { className: 'vez', role: 'status', textContent: o.analise ? 'Pagamento em análise na empresa' : o.estado === 'manual' ? 'Esperando a equipe conferir' : 'Esperando o seu pagamento' });
  const passos = (...x) => el('ol', { className: 'rapido' }, x.map((t) => el('li', {}, t)));
  if (o.conta) return [total, copiar, linhaCopia(o.conta.pix ? 'Chave Pix' : `Conta em ${o.conta.banco}`, o.conta.chave, true), o.conta.titular && linhaCopia('Titular', o.conta.titular), vez, qr, passos('Pague o valor certo.', ['Mande o comprovante e o número ', el('b', { textContent: o.id }), ' em um ticket ', servidor('no servidor da loja'), '.'], 'A equipe confere e libera. A entrega aparece aqui e no seu privado.')];
  if (o.url) return [total, el('a', { className: 'botao', href: o.url, target: '_blank', rel: 'noopener', textContent: `Pagar em ${o.empresa}` }), vez, passos('O botão abre a página segura da empresa em outra aba.', 'Pague lá e volte para cá.', 'A entrega aparece aqui e no seu privado.')];
  if (o.endereco) return [total, linhaCopia(`Valor exato em ${o.endereco.moeda}`, String(o.endereco.valor), true), linhaCopia('Endereço', o.endereco.para, true), o.endereco.extra && linhaCopia('Memo', String(o.endereco.extra), true), vez, qr, passos('Envie exatamente este valor, nesta moeda e nesta rede. Em outra rede, o dinheiro se perde.', 'A confirmação leva alguns minutos.')];
  return [total, copiar, vez, qr, passos('Copie o código, ou aponte a câmera do banco para o QR.', ['No aplicativo do banco, escolha ', el('b', { textContent: 'Pix copia e cola' }), '.'], 'Volte para cá. A entrega aparece sozinha.')];
}
function entrega(o) {
  const e = o.entrega;
  if (!e) return [el('p', { className: 'grande', textContent: 'Pagamento confirmado. A equipe da loja faz a entrega.' })];
  if (e.falhou) return [el('p', { className: 'grande' }, 'Não consegui abrir a entrega agora. Digite /compras ', servidor('no servidor da loja'), ' ou abra um ticket com o número ', el('b', { textContent: o.id }), '.')];
  const tudo = e.itens?.join('\n') ?? e.texto;
  return [el('p', { className: 'grande', textContent: `${o.qtd}x ${o.nome}` }), tudo && el('div', { className: 'recebido', tabIndex: 0 }, e.itens ? e.itens.map((x) => el('p', {}, comLinks(x))) : e.texto.split('\n').map((x) => el('p', {}, comLinks(x)))), tudo && el('button', { type: 'button', className: 'botao', textContent: 'Copiar tudo', onclick: (x) => copia(x.currentTarget, tudo) }),
    e.arquivos?.length ? el('p', {}, `${e.arquivos.length === 1 ? 'O arquivo' : 'Os arquivos'} `, el('b', { textContent: e.arquivos.join(', ') }), e.privado ? ' já foi para o seu privado no Discord.' : ' não chegou: o seu privado está fechado para o bot. ', !e.privado && servidor('Entre no servidor da loja'), !e.privado && ' e digite /compras para baixar.')
      : el('p', { textContent: e.privado ? 'Também mandei no seu privado no Discord. Fica guardado em Meus pedidos.' : 'Fica guardado em Meus pedidos. O seu privado está fechado, então não mandei no Discord.' })];
}
function abre(o) {
  para(); atual = o; mostra('pedido');
  const caixa = $('pedido'), aberto = ABERTO.includes(o.estado), pago = o.estado === 'entregue', resumo = `${o.qtd}x ${o.nome}`;
  const falta = el('b', { role: 'timer', ariaLabel: 'Tempo para pagar' }), corda = el('i'), cancela = ['escolhendo', 'manual'].includes(o.estado) && el('button', { type: 'button', className: 'trocar', textContent: 'Cancelar o pedido', onclick: (e) => ocupa(e.currentTarget, 'Cancelando', async () => { await pede('desistir', { pedido: o.id }); await recarrega(); vitrine(); }) });
  const paguei = o.estado === 'pix' && el('button', { type: 'button', className: 'trocar', textContent: 'Já paguei', onclick: (e) => ocupa(e.currentTarget, 'Conferindo', async () => { const d = (await pede('ver', { pedido: o.id })).pedido; abre(d); if (d.estado === 'pix') avisa('Ainda não caiu. Eu continuo conferindo sozinho.'); }) });
  const volta = el('button', { type: 'button', className: 'trocar', textContent: 'Voltar para a loja', onclick: vitrine });
  const papel = o.estado === 'escolhendo' ? [el('div', { className: 'conta' }, el('p', { textContent: resumo }), el('p', { className: 'total', textContent: reais(o.cents) })), el('h2', { textContent: 'Como você quer pagar?' }), el('div', { className: 'formas' }, o.formas.map((f) => forma(o, f)))]
    : aberto ? o.estado === 'criando' ? [el('p', { className: 'vez', role: 'status', textContent: 'Gerando a cobrança' })] : cobranca(o)
      : pago ? entrega(o) : [el('p', { className: 'grande', textContent: { revisao: 'O pagamento chegou, mas com algo diferente do pedido. A equipe da loja vai conferir. Não pague de novo.', expirado: 'O tempo para pagar acabou e o produto voltou para a loja. Se você já pagou, espere: o bot continua conferindo por um tempo.', cancelado: 'Pedido cancelado. Nada foi cobrado por esta página.' }[o.estado] ?? 'Este pedido não está mais aberto.' })];
  caixa.className = `guiche${aberto || pago ? '' : ' fim'}`;
  caixa.replaceChildren(el('div', { className: 'relogio' }, el('p', { textContent: aberto ? (o.estado === 'escolhendo' ? 'O produto fica separado por' : `${resumo}. Vence em`) : pago ? 'Pagamento confirmado' : resumo }), aberto ? falta : el('b', { textContent: pago ? 'PAGO!' : ESTADO[o.estado].split(' ')[0] }), aberto && el('div', { className: 'corda', ariaHidden: 'true' }, corda)),
    el('div', { className: `bilhete ${qrTem(o) ? 'comQr' : ''}` }, o.nota && el('p', { className: 'nota', textContent: o.nota }), papel), el('div', { className: 'linha' }, paguei, cancela, volta), el('p', { className: 'miudo', textContent: `Pedido ${o.id}` }));
  caixa.focus({ preventScroll: true }); caixa.scrollIntoView({ block: 'start' });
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
    if (novo && (novo.estado !== o.estado || Boolean(novo.analise) !== Boolean(o.analise)) && !(novo.estado === 'escolhendo')) { await recarrega(); return abre(novo); }
    olha(o, vez + 1);
  }, 4000);
}
async function pedidos() {
  para(); atual = null; mostra('carregando'); $('carregando').textContent = 'Buscando os seus pedidos.';
  const { pedidos: l } = await pede('meus');
  $('lista').replaceChildren(...(l.length ? l.map((o) => { const b = el('button', { type: 'button', className: 'botao', textContent: o.estado === 'entregue' ? 'Ver a entrega' : 'Continuar', onclick: () => ocupa(b, 'Abrindo', async () => abre((await pede('ver', { pedido: o.id })).pedido)) }); return el('li', {}, el('div', {}, el('b', { textContent: `${o.qtd}x ${o.nome}` }), el('span', { textContent: `${reais(o.cents)}, ${new Date(o.quando).toLocaleDateString('pt-BR')}. ${ESTADO[o.estado]}` })), b); }) : [el('li', { textContent: 'Você ainda não comprou nesta loja.' })]));
  mostra('pedidos');
}
$('abrePedidos').onclick = () => { avisa(''); pedidos().catch((e) => { vitrine(); avisa(e.message); }); };
for (const b of document.querySelectorAll('[data-loja]')) b.onclick = vitrine;
const recarrega = async () => { try { const d = await vai(`${API}?loja=${NOME}`); if (d.loja?.grupos) loja = d.loja; } catch { /* fica com a vitrine que já estava */ } };

// ---------- começo ----------
function fechada(titulo, frase, botao) { $('fechadaTitulo').textContent = titulo; $('fechadaTexto').textContent = frase; if (botao) { Object.assign($('fechadaBotao'), { hidden: false, href: botao[1], textContent: botao[0] }); } mostra('fechada'); }
try {
  base = await vai(`${API}?loja=${encodeURIComponent(NOME)}`); eu = base.eu; loja = base.loja;
  if (loja.erro) { $('nome').textContent = 'Loja'; fechada('Não abri esta loja', loja.erro, loja.fora ? ['Conhecer o Vortcy', '/'] : ['Tentar de novo', location.pathname]); $('vendedor').textContent = 'a loja'; pessoa(); } else {
    document.title = loja.nome; $('nome').textContent = $('vendedor').textContent = loja.nome; pinta(loja.cores);
    if (loja.icone) { $('icone').src = loja.icone; $('icone').hidden = false; }
    if (loja.convite) $('porta').append(', ', servidor('no servidor do Discord'));
    $('denuncia').href = `mailto:zszoro818@gmail.com?subject=${encodeURIComponent(`Denúncia da loja ${NOME}`)}`;
    pessoa();
    if (loja.fechada || !loja.grupos.length) fechada(loja.fechada ? 'A loja está pausada' : 'Ainda não há produtos aqui', loja.fechada ? 'Volte mais tarde. Quem já comprou acha a entrega em /compras, no servidor.' : 'Os produtos aparecem assim que a loja publicar.', loja.convite && ['Ir para o servidor', loja.convite]);
    else {
      $('formas').textContent = loja.paga ? `Aceita ${loja.formas.join(', ')}. ${loja.paga === 'auto' ? 'A entrega sai sozinha depois do pagamento.' : 'A equipe confere o pagamento e entrega.'}` : 'A loja ainda não abriu as vendas.'; $('formas').hidden = false;
      vitrine();
      const quer = new URLSearchParams(location.search).get('p'), alvo = quer && document.getElementById(`p-${quer}`);
      if (alvo) { alvo.classList.add('alvo'); alvo.scrollIntoView({ block: 'center' }); }
      // Pedido aberto não se perde se a página fechar.
      if (eu) { const { pedidos: l } = await pede('meus').catch(() => ({ pedidos: [] })), o = l.find((x) => ABERTO.includes(x.estado)); if (o && !atual) abre((await pede('ver', { pedido: o.id })).pedido); }
    }
  }
} catch (e) { if (loja?.grupos?.length) avisa(e.message); else { $('nome').textContent = 'Loja'; fechada('Não abri esta loja', e.message, /não existe/.test(e.message) ? ['Conhecer o Vortcy', '/'] : ['Tentar de novo', location.pathname]); } }
