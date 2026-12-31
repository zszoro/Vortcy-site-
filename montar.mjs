// Monta a pasta pública. O Discord guarda os arquivos da atividade por 4 horas: com a versão no endereço, cada publicação chega na hora.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'public', TV = path.join(OUT, 'tv');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const x of ['index.html', 'assinar.html', 'assinar.js', 'conta.html', 'conta.js', 'pago.html', 'loja.html', 'loja.js', 'loja.css', 'loja-arte.js', 'loja-fundo.js', 'loja-qr.js', 'avisos.html', 'avisos.js', 'avisos-sw.js', 'avisos.webmanifest', 'dados.js', 'toque.js', 'termos.html', 'privacidade.html', 'estilo.css', 'animacao.css', 'vida.js', 'site.js', 'arte.js', 'nichos.js', 'img', 'fontes', 'tv', 'musica']) fs.cpSync(x, path.join(OUT, x), { recursive: true });
const files = fs.readdirSync(TV).filter((f) => /\.(js|css|html)$/.test(f)), v = createHash('sha256').update(files.map((f) => fs.readFileSync(path.join(TV, f))).join('')).digest('hex').slice(0, 10);
for (const f of files.filter((x) => x !== 'sdk.js')) {
  const at = path.join(TV, f), text = fs.readFileSync(at, 'utf8');
  fs.writeFileSync(at, f.endsWith('.html') ? text.replace(/((?:src|href)="\/tv\/[\w-]+\.(?:js|css))"/g, `$1?v=${v}"`) : f.endsWith('.js') ? text.replace(/((?:from |import\()'\.\/[\w-]+\.js)'/g, `$1?v=${v}'`) : text);
}
console.log('Versão da TV:', v);
