import './dados.js';
import { calmo, gorila, imprime, reticula } from './vida.js';

const $ = (id) => document.getElementById(id), API = '/api/assinar', TELAS = ['carregando', 'fechado', 'busca', 'escolha', 'pix', 'pago'];
const reais = (c) => `R$ ${(c / 100).toFixed(2).replace('.', ',')}`, meses = (n) => `${n} ${n === 1 ? 'mês' : 'meses'}`;
let conta = null, servidor = null, atual = null, relogio, olho, vez = 0;
const chefe = gorila($('chefe'));
reticula($('cena')); imprime(document.querySelector('h1'));
window.vivo = true;
const mostra = (qual) => { for (const t of TELAS) $(t).hidden = t !== qual; $('adicionar').hidden = true; avisa(''); };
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
const guarda = (v) => { try { if (v) sessionStorage.setItem('pix', JSON.stringify(v)); else sessionStorage.removeItem('pix'); } catch { /* aba sem memória */ } };
const lembra = () => { try { return JSON.parse(sessionStorage.getItem('pix')); } catch { return null; } };

async function acha(texto) {
  const d = await pede(`${API}?servidor=${encodeURIComponent(texto)}`);
  if (d.adicionar) { mostra('busca'); $('adicionar').href = d.adicionar; $('adicionar').hidden = false; return avisa('O Vortcy ainda não está nesse servidor. Adicione e teste antes de pagar.'); }
  if (d.servidor.cortesia) { mostra('busca'); return avisa(`${d.servidor.nome} usa o Vortcy de graça. Não precisa pagar.`); }
  servidor = d.servidor;
  $('nome').textContent = servidor.nome; $('icone').hidden = !servidor.icone; if (servidor.icone) $('icone').src = servidor.icone;
  mostra('escolha'); chefe.cumprimenta();
}
function tempos() {
  $('tempos').replaceChildren(...conta.meses.map((n, i) => {
    const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'meses', value: n, checked: i === 0 });
    l.append(r, Object.assign(document.createElement('b'), { textContent: meses(n) }), Object.assign(document.createElement('span'), { textContent: reais(conta.preco * n) }));
    return l;
  }));
}
function abre(x) {
  atual = x; guarda(x); mostra('pix');
  $('valor').textContent = reais(x.cents); $('tempo').textContent = meses(x.meses); $('destino').textContent = x.nome;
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
    if (d?.status === 'approved') return pronto(x);
  }
  if (Date.now() < x.vence + 5 * 60_000) olho = setTimeout(vigia, 5000, minha);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('pix').hidden) { clearTimeout(olho); vigia(++vez); } });
function pronto(x) {
  vez++; clearInterval(relogio); guarda(null); mostra('pago');
  $('fim').textContent = `${x.nome} ganhou mais ${x.meses * 30} dias.`; $('pago').focus({ preventScroll: true }); $('inicio').scrollIntoView({ behavior: calmo() ? 'auto' : 'smooth' }); setTimeout(chefe.comemora, 350);
}
const volta = () => { vez++; clearInterval(relogio); guarda(null); mostra(servidor ? 'escolha' : 'busca'); };

for (const e of [$('servidor'), $('tempos')]) { e.addEventListener('focusin', () => chefe.olha(e)); e.addEventListener('focusout', () => chefe.olha(null)); }
$('servidor').addEventListener('input', () => chefe.acena());
$('busca').onsubmit = (e) => { e.preventDefault(); $('adicionar').hidden = true; ocupa($('achar'), 'Procurando', () => acha($('servidor').value)); };
$('escolha').onsubmit = (e) => { e.preventDefault(); ocupa($('gerar'), 'Gerando o Pix', async () => { const n = Number(new FormData($('escolha')).get('meses')); abre({ ...await pede(API, { servidor: servidor.id, meses: n }), nome: servidor.nome }); }); };
$('trocar').onclick = () => { servidor = null; mostra('busca'); $('servidor').focus(); };
$('voltar').onclick = volta;
$('copiar').onclick = async () => {
  try { await navigator.clipboard.writeText(atual.codigo); } catch { $('codigo').select(); if (!document.execCommand?.('copy')) return avisa('Não consegui copiar. Segure o código abaixo e copie.'); }
  $('copiar').textContent = 'Copiado'; setTimeout(() => { $('copiar').textContent = 'Copiar o código Pix'; }, 2500);
};

try {
  conta = await pede(API);
  const pix = lembra(), s = new URLSearchParams(location.search).get('s');
  if (!conta.ligado) mostra('fechado');
  else {
    tempos();
    if (pix?.vence > Date.now() - 5 * 60_000 && (!s || pix.pedido.split('-')[1] === s)) abre(pix);
    else if (s) await acha(s).catch((e) => { mostra('busca'); avisa(e.message); });
    else mostra('busca');
  }
} catch (e) { mostra('busca'); $('busca').hidden = true; avisa(e.message); }
