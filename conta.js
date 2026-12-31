import './dados.js';

const $ = (id) => document.getElementById(id), API = '/api/conta', DIA = 86_400_000, TELAS = ['carregando', 'entrar', 'confirma', 'dentro'];
const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos.filter((x) => x !== null && x !== undefined)); return e; };
const reais = (c) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`, dias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const dia = (t) => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const papos = new Map(); // conversa de cada servidor, só enquanto a página está aberta
let base = null, eu = null, conta = null, atual = null;
const avisa = (t, bom = false) => { $('aviso').textContent = t; $('aviso').hidden = !t; $('aviso').classList.toggle('bom', bom); if (t) $('aviso').scrollIntoView({ block: 'nearest' }); };
const mostra = (qual) => { for (const t of TELAS) $(t).hidden = t !== qual; $('quem').hidden = qual !== 'dentro'; };

async function vai(url, corpo) {
  const r = await fetch(url, corpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null), d = await r?.json().catch(() => null);
  if (!d) throw new Error('Sem conexão com o site. Confira a internet e tente de novo.');
  if (d.sair) { fora(); throw new Error('A sua entrada venceu. Entre de novo.'); }
  if (d.erro) throw new Error(d.erro);
  return d;
}
// O bot pode demorar: enquanto não responde, a página pergunta de novo.
async function pede(acao, mais = {}) {
  let d = await vai(API, { acao, ...mais });
  for (const fim = Date.now() + 6 * 60_000; d.espera;) {
    if (Date.now() > fim) throw new Error('O bot demorou demais. Confira no Discord se a mudança já foi feita antes de pedir de novo.');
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
const le = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

// ---------- entrada ----------
function fora() { eu = conta = atual = null; papos.clear(); $('comDiscord').hidden = !base?.discord; mostra('entrar'); }
$('comDiscord').onclick = () => {
  const x = crypto.randomUUID();
  try { sessionStorage.setItem('vortcy-volta', x); } catch { /* aba sem memória */ }
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: base.app, response_type: 'token', scope: 'identify', redirect_uri: base.volta, state: x })}`;
};
$('sair').onclick = async () => { await vai(API, { sair: true }).catch(() => {}); fora(); };
// Quem entrou por uma loja volta para ela.
const LOJA = /^\/loja\/[a-z0-9-]{3,30}(?:\?(?:p=\w{1,20}|editar=1))?$/;
function voltaLoja() { let x = null; try { x = sessionStorage.getItem('vortcy-loja'); sessionStorage.removeItem('vortcy-loja'); } catch { /* aba sem memória */ } if (!LOJA.test(x ?? '')) return false; location.replace(x); return true; }
async function entra(corpo) { const d = await vai(API, corpo); eu = d.eu; if (!voltaLoja()) await dentro(); }
async function dentro() {
  $('foto').src = eu.foto; $('nome').textContent = eu.nome;
  mostra('carregando'); $('carregando').textContent = 'Procurando os seus servidores.';
  await atualiza(); mostra('dentro');
}
async function atualiza() { conta = await pede('eu'); desenha(); }

// ---------- servidores ----------
const ESTADO = { cortesia: 'Cortesia', livre: 'Liberado', novo: 'Falta ativar', pausado: 'Pausado', teste: 'Teste grátis', pago: 'Key ativa' };
const resta = (t) => Math.max(0, Math.ceil((t - Date.now()) / DIA));
function desenha() {
  const lista = conta.servidores;
  $('nenhum').hidden = lista.length > 0;
  $('gratis').hidden = !conta.teste.livre || lista.some((s) => s.podeTestar);
  $('gratisTexto').textContent = conta.teste.key ? 'Esta é a sua key de 3 dias. Coloque o bot no seu servidor e use ela lá.' : 'Você tem 3 dias grátis. É uma key por conta, sem cartão.';
  $('gratisKey').hidden = !conta.teste.key; $('gratisKey').value = conta.teste.key ?? ''; $('pegar').hidden = Boolean(conta.teste.key);
  $('servidores').hidden = lista.length < 2;
  $('servidores').replaceChildren(...lista.map((s) => {
    const b = el('button', { type: 'button', role: 'tab', id: `s${s.id}`, onclick: () => escolhe(s.id) }, s.icone ? el('img', { src: s.icone, alt: '', width: 44, height: 44 }) : el('span', { className: 'semIcone', textContent: [...s.nome][0]?.toUpperCase() ?? '?' }), el('span', {}, el('b', { textContent: s.nome }), el('small', { textContent: s.ate > Date.now() ? `Faltam ${dias(resta(s.ate))}` : ESTADO[s.estado] })));
    return b;
  }));
  $('painel').hidden = !lista.length;
  if (lista.length) escolhe(lista.some((s) => s.id === atual?.id) ? atual.id : lista[0].id);
}
function troca(s) { conta.servidores = conta.servidores.map((x) => (x.id === s.id ? s : x)); desenha(); }
function escolhe(id) {
  const mudou = atual?.id !== id, s = atual = conta.servidores.find((x) => x.id === id);
  for (const b of $('servidores').children) b.setAttribute('aria-selected', String(b.id === `s${id}`));
  const n = resta(s.ate), sem = ['cortesia', 'livre'].includes(s.estado);
  $('dias').textContent = sem ? 'Livre' : n;
  $('diasTexto').textContent = sem ? s.nome : `${n === 1 ? 'dia' : 'dias'} em ${s.nome}`;
  $('regua').hidden = sem;
  // Um risco por dia, até 30. Os últimos 3 ficam marcados, que é quando o bot avisa.
  $('regua').replaceChildren(...Array.from({ length: 30 }, (_x, k) => el('i', { className: k < n ? (k < 3 ? 'vem fim' : 'vem') : '' })));
  $('ate').textContent = s.estado === 'cortesia' ? 'Este servidor é cortesia: usa tudo sem key.' : s.estado === 'livre' ? 'Nada é cobrado por enquanto.' : s.estado === 'novo' ? 'O bot está esperando uma key para começar aqui.' : s.estado === 'pausado' ? 'O bot está pausado. Nada foi apagado: ative uma key e volta tudo.' : `${s.estado === 'teste' ? 'Teste grátis' : 'Key'} até ${dia(s.ate)}. O bot avisa na sua DM antes de acabar.`;
  $('comecar').hidden = !(s.podeTestar && conta.teste.livre);
  $('minhas').replaceChildren(...(Array.isArray(le('vortcy-keys')) ? le('vortcy-keys') : []).filter((k) => typeof k?.key === 'string').map((k) => el('option', { value: k.key })));
  cara(s, mudou); if (mudou) conversa();
}
$('atualizar').onclick = () => ocupa($('atualizar'), 'Procurando', atualiza);
$('pegar').onclick = () => ocupa($('pegar'), 'Pegando', async () => { const d = await pede('teste'); conta.teste.key = d.key; desenha(); });
$('comecar').onclick = () => ocupa($('comecar'), 'Ativando', async () => { const d = await pede('comecar', { g: atual.id }); conta.teste = { livre: false }; troca(d.servidor); avisa(`Pronto, o bot está liberado em ${d.servidor.nome} até ${dia(d.ate)}. No Discord, digite /montar para ele montar tudo.`, true); });
$('usar').onsubmit = (e) => {
  e.preventDefault(); const key = $('key').value.trim();
  if (!key) return $('key').focus();
  ocupa(e.submitter ?? $('usar').querySelector('button'), 'Ativando', async () => { const d = await pede('ativar', { g: atual.id, key }); $('key').value = ''; if (d.teste) conta.teste = { livre: false }; troca(d.servidor); avisa(`Key de ${dias(d.dias)} ativada em ${d.servidor.nome}.${d.cara ? ' Agora você pode deixar o bot com a sua cara, mais abaixo.' : ''}`, true); });
};

// ---------- cara do bot ----------
const novas = {}; // imagens escolhidas e ainda não salvas
function amostra() {
  $('aNome').textContent = $('caraNome').value.trim() || 'Vortcy';
  $('aFoto').src = novas.foto || atual.bot.foto || '/img/icone.png';
  $('aCapa').style.backgroundImage = novas.capa ? `url("${novas.capa}")` : ''; $('aCapa').hidden = !novas.capa;
}
function cara(s, mudou) {
  const tem = s.cara > Date.now();
  $('caraTexto').textContent = tem ? `Liberado até ${dia(s.cara)}. Quando acabar, o bot volta a ser o Vortcy e as suas escolhas ficam guardadas.` : `Por ${reais(conta.cara)} a cada 30 dias, o bot usa o nome, a foto e a capa da sua loja neste servidor. Vem com tudo o que a key normal tem.`;
  $('caraForma').hidden = !tem; $('caraComprar').hidden = tem; $('caraNormal').hidden = !s.rosto.no_ar;
  if (mudou) { delete novas.foto; delete novas.capa; $('caraForma').reset(); $('caraNome').value = s.rosto.nome; $('caraBio').value = s.rosto.bio; }
  amostra();
}
// Corta no meio e diminui aqui mesmo: a foto grande do celular nem sai do aparelho.
async function imagem(arquivo, w, h) {
  const url = URL.createObjectURL(arquivo), i = new Image();
  try {
    i.src = url; await i.decode().catch(() => { throw new Error('Não consegui abrir essa imagem. Use PNG ou JPG.'); });
    const c = el('canvas', { width: w, height: h }), x = c.getContext('2d'), z = Math.max(w / i.width, h / i.height);
    x.imageSmoothingQuality = 'high'; x.drawImage(i, (w - i.width * z) / 2, (h - i.height * z) / 2, i.width * z, i.height * z);
    const png = c.toDataURL('image/png');
    return png.length < 560_000 ? png : c.toDataURL('image/jpeg', 0.9);
  } finally { URL.revokeObjectURL(url); }
}
for (const [id, qual, w, h] of [['caraFoto', 'foto', 512, 512], ['caraCapa', 'capa', 1020, 360]]) $(id).onchange = async (e) => { const f = e.target.files[0]; avisa(''); try { if (f) novas[qual] = await imagem(f, w, h); else delete novas[qual]; } catch (x) { e.target.value = ''; delete novas[qual]; avisa(x.message); } amostra(); };
$('caraNome').oninput = amostra;
const salva = (botao, texto, mais, pronto) => ocupa(botao, texto, async () => { const d = await pede('cara', { g: atual.id, ...mais }); delete novas.foto; delete novas.capa; $('caraFoto').value = $('caraCapa').value = ''; troca(d.servidor); avisa(pronto, true); });
$('caraForma').onsubmit = (e) => { e.preventDefault(); salva(e.submitter ?? $('caraForma').querySelector('button'), 'Salvando', { nome: $('caraNome').value, bio: $('caraBio').value, ...(novas.foto && { foto: novas.foto }), ...(novas.capa && { capa: novas.capa }) }, 'Pronto, o bot já está com a sua cara nesse servidor. Se a foto velha aparecer, feche e abra o Discord.'); };
$('caraNormal').onclick = () => salva($('caraNormal'), 'Voltando', { normal: true }, 'O bot voltou a ser o Vortcy nesse servidor. As suas escolhas ficaram guardadas.');

// ---------- conversa ----------
const IDEIAS = ['Quem tem cargo de administrador?', 'O que falta no meu servidor?', 'Cria um canal de sorteios'];
const papo = () => { if (!papos.has(atual.id)) papos.set(atual.id, { falas: [], segue: null, ocupado: false }); return papos.get(atual.id); };
// Só negrito, código e quebra de linha do Discord. O texto entra como texto, nunca como página.
function rico(t) {
  return t.split('\n').flatMap((l, n) => {
    const s = l.replace(/^(?:-#|#{1,3}|>>>|>)\s+/, ''), out = n ? [el('br')] : [];
    for (const p of s.split(/(\*\*[^*]+\*\*|`[^`]+`)/)) if (p) out.push(p.startsWith('**') ? el('b', { textContent: p.slice(2, -2) }) : p.startsWith('`') && p.length > 2 ? el('code', { textContent: p.slice(1, -1) }) : p);
    return out;
  });
}
function conversa() {
  const p = papo();
  $('falas').replaceChildren(...p.falas.map((f, n) => {
    const m = el('div', { className: f.eu ? 'dito minha' : `dito${f.erro ? ' ruim' : ''}` }, el('p', {}, ...rico(f.texto)));
    if (f.lista) m.append(el('details', {}, el('summary', { textContent: 'Ver a lista completa' }), el('p', {}, ...rico(f.lista))));
    if (f.botoes?.length && n === p.falas.length - 1 && !p.ocupado) m.append(el('div', { className: 'opcoes' }, ...f.botoes.map((b) => el('button', { type: 'button', className: `botao fino ${b.cor}`, textContent: b.rotulo, onclick: () => aperta(b) }))));
    return m;
  }), ...(p.ocupado ? [el('div', { className: 'dito pensa' }, el('p', { textContent: p.ocupado }))] : []));
  if (p.falas.length || p.ocupado) $('falas').hidden = false; else $('falas').hidden = true;
  $('ideias').hidden = p.ocupado || p.falas.length > 0;
  $('papo').querySelector('button').disabled = Boolean(p.ocupado);
  $('falas').scrollTop = $('falas').scrollHeight;
}
async function manda(texto, mais, espera = 'Pensando') {
  const p = papo(), g = atual.id;
  if (p.ocupado) return;
  if (texto) p.falas.push({ eu: true, texto });
  p.ocupado = espera; p.segue = null; if (atual.id === g) conversa();
  try {
    const d = await pede('ia', { g, ...mais }), ajuste = d.botoes?.find((b) => b.id.startsWith('ajuste:'));
    // Resposta sem prévia: o que a pessoa escrever em seguida continua o assunto.
    p.segue = ajuste && d.botoes.length === 1 ? ajuste.id : null;
    p.falas.push({ texto: d.texto, lista: d.lista, botoes: p.segue ? [] : d.botoes });
  } catch (e) { p.falas.push({ erro: true, texto: e.message }); }
  p.ocupado = false; if (atual?.id === g) conversa();
}
function aperta(b) {
  const p = papo();
  if (b.id.startsWith('ajuste:')) { p.segue = b.id; $('texto').placeholder = 'Diga o que mudar no plano'; $('texto').focus(); return; }
  manda(b.rotulo, { botao: b.id }, b.id.startsWith('sim:') ? 'Fazendo no servidor' : 'Cancelando');
}
$('papo').onsubmit = (e) => {
  e.preventDefault(); const t = $('texto').value.trim(), p = papo();
  if (!t || p.ocupado) return;
  $('texto').value = ''; $('texto').placeholder = 'Escreva aqui';
  manda(t, { texto: t, ...(p.segue && { botao: p.segue }) });
};
$('texto').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('papo').requestSubmit(); } };
$('ideias').replaceChildren(...IDEIAS.map((t) => el('button', { type: 'button', textContent: t, onclick: () => manda(t, { texto: t }) })), el('button', { type: 'button', textContent: 'Desfazer a última mudança', onclick: () => manda('Desfazer a última mudança', { desfazer: true }) }));

// ---------- começo ----------
const veio = new URLSearchParams(location.hash.slice(1));
if (location.hash) history.replaceState(null, '', location.pathname); // a entrada não fica no histórico
try {
  base = await vai(API); eu = base.eu;
  let volta = null; try { volta = sessionStorage.getItem('vortcy-volta'); sessionStorage.removeItem('vortcy-volta'); } catch { /* aba sem memória */ }
  if (veio.get('access_token')) { if (volta && veio.get('state') === volta) await entra({ discord: veio.get('access_token') }); else throw new Error('A entrada não veio desta página. Tente de novo.'); }
  else if (veio.get('entrar')) {
    const { quem } = await vai(API, { ver: veio.get('entrar') });
    if (eu?.id === quem.id) await dentro();
    else {
      $('confirmaNome').textContent = quem.nome; mostra('confirma');
      $('confirmaSim').onclick = () => ocupa($('confirmaSim'), 'Entrando', () => entra({ link: veio.get('entrar') }));
      $('confirmaNao').onclick = () => (eu ? dentro().catch((e) => avisa(e.message)) : fora());
    }
  } else if (eu) await dentro(); else fora();
} catch (e) { if (!eu) fora(); else { mostra('carregando'); $('carregando').textContent = 'Recarregue a página para tentar de novo.'; $('quem').hidden = false; } avisa(e.message); }
