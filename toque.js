// Conta visitas e toques, sem cookie e sem saber quem é. E ajuda quem abriu o site dentro do TikTok ou do Instagram.
const q = new URLSearchParams(location.search), guarda = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { /* aba sem memória */ } return null; };
const de = q.has('ttclid') || /tiktok/i.test(q.get('utm_source') ?? '') ? 'tiktok' : q.has('fbclid') || /insta|face|meta|^ig$|^fb$/i.test(q.get('utm_source') ?? '') ? 'meta' : guarda('vortcy-de') ?? 'outro';
guarda('vortcy-de', de);
export const conta = (oque) => { if (!navigator.webdriver) navigator.sendBeacon?.('/api/toque', `${oque}:${de}`); };

// Visita é página aberta e na frente por 3 segundos. Toque sem querer e robô simples não chegam a isso.
if (!guarda('vortcy-visita')) {
  let resta = 3;
  const relogio = setInterval(() => { if (document.visibilityState !== 'visible' || --resta > 0) return; clearInterval(relogio); guarda('vortcy-visita', '1'); conta('visita'); }, 1000);
}

const app = /BytedanceWebview|musical_ly|trill|TikTok/i.test(navigator.userAgent) ? 'TikTok' : /Instagram/i.test(navigator.userAgent) ? 'Instagram' : '';
function ajuda(link) {
  if (link.nextElementSibling?.classList.contains('foraDoApp')) return link.nextElementSibling.scrollIntoView({ block: 'nearest' });
  const e = document.createElement('div'), p = document.createElement('p'), copia = document.createElement('button'), segue = document.createElement('a');
  e.className = 'foraDoApp'; e.setAttribute('role', 'status');
  p.textContent = `Você está dentro do ${app}, e aqui o Discord costuma pedir a sua senha de novo. É mais fácil copiar o link e abrir no navegador.`;
  Object.assign(copia, { type: 'button', className: 'botao', textContent: 'Copiar o link' });
  copia.onclick = async () => { const url = 'https://vortcy.tech/testar'; copia.textContent = await navigator.clipboard?.writeText(url).then(() => 'Copiado. Cole no navegador', () => 'vortcy.tech/testar') ?? 'vortcy.tech/testar'; };
  Object.assign(segue, { href: link.href, textContent: 'Continuar por aqui' }); segue.onclick = () => conta('seguiu');
  e.append(p, copia, segue); link.after(e); e.scrollIntoView({ block: 'nearest' });
  return undefined;
}
for (const a of document.querySelectorAll('[data-testar]')) a.addEventListener('click', (e) => { conta('testar'); if (app) { e.preventDefault(); ajuda(a); } });
for (const a of document.querySelectorAll('a[href="/assinar"]')) a.addEventListener('click', () => conta('comprar'));
document.getElementById('comando')?.addEventListener('submit', () => conta('montar'));
