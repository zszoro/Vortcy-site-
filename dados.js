// Edite aqui: preço que aparece no site, link do bot e quem vende. O valor cobrado vem do painel do dono, no computador.
export const SITE = {
  adicionar: 'https://discord.com/api/oauth2/authorize?client_id=1585752587347562559&scope=bot+applications.commands&permissions=1409021242551',
  preco: 'R$ 9,90',
  cara: 'R$ 14,90', // key que também deixa o bot com a cara do cliente
  vendedor: '', // nome, CPF ou CNPJ e contato de quem vende. Vazio: a linha não aparece.
};
for (const a of document.querySelectorAll('[data-testar]')) { Object.assign(a, { href: SITE.adicionar, target: '_blank', rel: 'noopener' }); a.textContent ||= 'Testar 3 dias grátis'; }
for (const e of document.querySelectorAll('[data-preco]')) e.textContent = SITE.preco;
for (const e of document.querySelectorAll('[data-cara]')) e.textContent = SITE.cara;
if (SITE.vendedor) for (const e of document.querySelectorAll('[data-vendedor]')) Object.assign(e, { hidden: false, textContent: SITE.vendedor });
import './toque.js';
