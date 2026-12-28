import './dados.js';
import { calmo, gorila, imprime, reticula } from './vida.js';

const $ = (id) => document.getElementById(id), API = '/api/assinar', TELAS = ['carregando', 'fechado', 'escolha', 'pix', 'pago'];
const reais = (c) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`;
let conta = null, atual = null, relogio, olho, vez = 0;
const chefe = gorila($('chefe'));
reticula($('cena')); imprime(document.querySelector('h1'));
window.vivo = true;
const mostra = (qual) => { for (const t of TELAS) $(t).hidden = t !== qual; avisa(''); };
const avisa = (t) => { $('aviso').textContent = t; $('aviso').hidden = !t; };
async function pede(url, corpo) {
  const r = await fetch(url, corpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null), d = await r?.json().catch(() => null);
  if (!d) throw new Error('Sem conexão com o site. Confira a internet e tente de novo.');
  if (d.erro) throw new Error(d.erro);
  return d;
}
// Um pedido por vez, com o botão contando o que está acontecendo.
async function ocupa(botao, texto, faz) {
  if (botao.disabled) return;
  const antes = botao.textContent;
  botao.disabled = true; botao.textContent = texto; avisa('');
  try { await faz(); } catch (e) { avisa(e.message); } finally { botao.disabled = false; botao.textContent = antes; }
}
// O Pix aberto e as keys compradas ficam neste aparelho: fechar a aba não perde a compra.
const le = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const grava = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* aba sem memória */ } };
const guarda = (v) => grava('vortcy-pix', v), DIA = 86_400_000;
const minhas = () => { const l = le('vortcy-keys'); return Array.isArray(l) ? l.filter((k) => typeof k?.key === 'string') : []; };
async function copia(texto, botao, campo) {
  try { await navigator.clipboard.writeText(texto); } catch { campo?.select(); if (!campo || !document.execCommand?.('copy')) return avisa('Não consegui copiar. Segure o código e copie.'); }
  const antes = botao.dataset.antes ??= botao.textContent;
  botao.textContent = 'Copiado'; setTimeout(() => { botao.textContent = antes; }, 2500);
}
function desenhaKeys(fora) {
  const l = minhas().filter((k) => k.key !== fora);
  $('guardadas').hidden = !l.length;
  $('keys').replaceChildren(...l.map((k) => {
    const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button', className: 'trocar', textContent: 'Copiar' });
    b.setAttribute('aria-label', `Copiar a key ${k.key}`); b.onclick = () => copia(k.key, b);
    li.append(Object.assign(document.createElement('code'), { textContent: k.key }), Object.assign(document.createElement('span'), { textContent: `${k.meses * 30} dias, comprada em ${new Date(k.em).toLocaleDateString('pt-BR')}` }), b);
    return li;
  }));
}

const TIPOS = [['normal', 'Completa', 'Tudo o que o Vortcy faz, com o nome e a foto dele.'], ['cara', 'Com a sua cara', 'Tudo, e o bot usa o nome, a foto e a capa da sua loja.']];
const tipo = () => new FormData($('escolha')).get('tipo') ?? 'normal', precoDe = (t) => (t === 'cara' ? conta.cara : conta.preco);
function tipos() {
  const quer = location.hash === '#cara' && conta.cara ? 'cara' : 'normal';
  $('tipos').replaceChildren(...TIPOS.filter(([t]) => t === 'normal' || conta.cara).map(([t, nome, frase]) => {
    const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'tipo', value: t, checked: t === quer, onchange: tempos });
    l.append(r, Object.assign(document.createElement('b'), { textContent: nome }), Object.assign(document.createElement('span'), { textContent: reais(precoDe(t)) }), Object.assign(document.createElement('small'), { textContent: frase }));
    return l;
  }));
}
function tempos() {
  const antes = Number(new FormData($('escolha')).get('meses')) || conta.meses[0], preco = precoDe(tipo());
  $('tempos').replaceChildren(...conta.meses.map((n) => {
    const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'meses', value: n, checked: n === antes });
    l.append(r, Object.assign(document.createElement('b'), { textContent: `${n * 30} dias` }), Object.assign(document.createElement('span'), { textContent: reais(preco * n) }));
    return l;
  }));
}
function abre(x) {
  atual = x; guarda(x); mostra('pix');
  $('valor').textContent = reais(x.cents); $('tempo').textContent = `${x.meses * 30} dias${x.cara ? ', com o bot com a sua cara' : ''}`;
  $('qr').hidden = !x.qr; if (x.qr) $('qr').src = `data:image/png;base64,${x.qr}`;
  $('codigo').value = x.codigo;
  clearInterval(relogio); relogio = setInterval(conta_tempo, 1000); conta_tempo();
  clearTimeout(olho); olho = setTimeout(vigia, 4000, ++vez);
}
function conta_tempo() {
  const s = Math.max(0, Math.round((atual.vence - Date.now()) / 1000));
  $('espera').textContent = s ? `Esperando o pagamento. Vence em ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.` : 'Esse Pix venceu. Volte e gere outro.';
}
async function vigia(minha) {
  if (minha !== vez) return;
  const x = atual;
  // Com a aba escondida (no aplicativo do banco) a pergunta espera a pessoa voltar.
  if (!document.hidden) {
    const d = await pede(`${API}?pix=${x.id}&pedido=${x.pedido}`).catch(() => null);
    if (minha !== vez) return;
    if (d?.key) return pronto(d);
  }
  if (Date.now() < x.vence + 5 * 60_000) olho = setTimeout(vigia, 5000, minha);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('pix').hidden) { clearTimeout(olho); vigia(++vez); } });
function pronto({ key, meses: n, cara }) {
  vez++; clearInterval(relogio); guarda(null); mostra('pago');
  if (!minhas().some((k) => k.key === key)) grava('vortcy-keys', [{ key, meses: n, em: Date.now() }, ...minhas()].slice(0, 20));
  desenhaKeys(key);
  $('key').value = key; $('fim').textContent = `Vale ${n * 30} dias, em um servidor.${cara ? ' Depois de ativar, troque o nome e a foto do bot em Minha conta.' : ''}`;
  $('pago').focus({ preventScroll: true }); $('inicio').scrollIntoView({ behavior: calmo() ? 'auto' : 'smooth' }); setTimeout(chefe.comemora, 350);
}
const volta = () => { vez++; clearInterval(relogio); guarda(null); mostra('escolha'); };

$('tempos').addEventListener('focusin', () => chefe.olha($('tempos'))); $('tempos').addEventListener('focusout', () => chefe.olha(null));
$('escolha').onsubmit = (e) => { e.preventDefault(); ocupa($('gerar'), 'Gerando o Pix', async () => { const n = Number(new FormData($('escolha')).get('meses')); abre(await pede(API, { meses: n, tipo: tipo() })); }); };
$('voltar').onclick = volta;
$('copiar').onclick = () => copia(atual.codigo, $('copiar'), $('codigo'));
$('copiarKey').onclick = () => copia($('key').value, $('copiarKey'), $('key'));
$('outra').onclick = () => { mostra('escolha'); desenhaKeys(); };

try {
  conta = await pede(API);
  const pix = le('vortcy-pix');
  if (conta.ligado) { tipos(); tempos(); }
  mostra(conta.ligado ? 'escolha' : 'fechado'); desenhaKeys();
  // Pagou e fechou a aba? Ao voltar, a key aparece. Vale por um dia.
  if (pix?.pedido && Date.now() < pix.vence + DIA) {
    const d = await pede(`${API}?pix=${pix.id}&pedido=${pix.pedido}`).catch(() => null);
    if (d?.key) pronto(d); else if (conta.ligado && Date.now() < pix.vence) abre(pix); else if (['cancelled', 'refunded', 'fora'].includes(d?.status)) guarda(null);
  } else guarda(null);
} catch (e) { mostra('fechado'); $('fechado').hidden = true; avisa(e.message); }
