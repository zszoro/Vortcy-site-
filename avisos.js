// Liga a notificação de venda neste aparelho.
const $ = (id) => document.getElementById(id), API = '/api/avisos', MARCA = 'vortcy-avisos';
const mostra = (qual) => { for (const t of ['carregando', 'iphone', 'ligar', 'ligado', 'semjeito']) $(t).hidden = t !== qual; };
const avisa = (t, bom = false) => { $('aviso').textContent = t; $('aviso').hidden = !t; $('aviso').classList.toggle('bom', bom); };
const nao = (t) => { $('motivo').textContent = t; mostra('semjeito'); };
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const naTela = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const doLink = /^#([A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(location.hash)?.[1]?.toUpperCase() ?? '';
if (doLink && !apple) history.replaceState(null, '', location.pathname); // no iPhone fica no endereço, para copiar

async function vai(url, corpo) {
  const r = await fetch(url, corpo && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null), d = await r?.json().catch(() => null);
  if (!d) throw new Error('Sem conexão com o site. Confira a internet e tente de novo.');
  if (d.erro) throw new Error(d.erro);
  return d;
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const marca = (v) => { try { if (v) localStorage.setItem(MARCA, '1'); else localStorage.removeItem(MARCA); return true; } catch { return false; } };
const marcado = () => { try { return localStorage.getItem(MARCA) === '1'; } catch { return true; } };
const registro = async () => { await navigator.serviceWorker.register('/avisos-sw.js', { scope: '/avisos' }); return navigator.serviceWorker.ready; };

$('ligar').onsubmit = async (e) => {
  e.preventDefault();
  const botao = $('ligar').querySelector('button'), codigo = $('codigo').value.trim();
  botao.disabled = true; botao.textContent = 'Ligando'; avisa('');
  let nova = null;
  try {
    // A permissão vem primeiro: o navegador só pergunta logo depois do toque.
    if (await Notification.requestPermission() !== 'granted') throw new Error('Você não deixou o Vortcy mandar notificações. Libere nos ajustes do navegador ou do aparelho e tente de novo.');
    const [{ chave }, r] = await Promise.all([vai(API), registro()]);
    await (await r.pushManager.getSubscription())?.unsubscribe();
    nova = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) }).catch(() => { throw new Error('O navegador não conseguiu ligar as notificações. Se for o Brave, libere em Configurações, Privacidade, serviços do Google para mensagens push.'); });
    let d = await vai(API, { codigo, aparelho: nova.toJSON() });
    for (const fim = Date.now() + 90_000; d.espera;) { if (Date.now() > fim) throw new Error('O bot demorou demais. Tente de novo em um minuto.'); d = await vai(`${API}?resposta=${d.espera}`); }
    marca(true); mostra('ligado'); avisa('Pronto. Um aviso de teste deve chegar agora.', true);
  } catch (x) { await nova?.unsubscribe().catch(() => {}); avisa(x.message); } finally { botao.disabled = false; botao.textContent = 'Ligar avisos'; }
};
$('desligar').onclick = async () => { const r = await navigator.serviceWorker.getRegistration('/avisos'); await (await r?.pushManager.getSubscription())?.unsubscribe(); marca(false); mostra('ligar'); avisa('Desligado neste aparelho.', true); };

$('codigo').value = doLink;
if (apple && !naTela) { $('mostrado').textContent = doLink; $('guardar').hidden = !doLink; mostra('iphone'); }
else if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) nao(apple ? 'Este iPhone precisa do iOS 16.4 ou mais novo para receber avisos.' : 'Este navegador não recebe avisos. Abra no Chrome, no Edge ou no Firefox.');
else {
  const r = await navigator.serviceWorker.getRegistration('/avisos').catch(() => null), s = await r?.pushManager.getSubscription().catch(() => null);
  mostra(s && Notification.permission === 'granted' && marcado() ? 'ligado' : 'ligar');
}
