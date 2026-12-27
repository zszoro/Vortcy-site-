# Site do Vortcy

O visitante escreve o nome da loja, escolhe o nicho e a cor, e vê um servidor de exemplo ser montado.

- `site.js`: comportamento da página. Preço, texto do plano e link para contratar ficam no bloco `SITE`, no começo.
- `nichos.js`: canais e produtos de exemplo de cada nicho.
- `arte.js`: desenha o nome e os banners no navegador.
- `img/obj` e `img/cena`: peças 3D em cinza, coloridas na hora. `img/arte`: banners feitos pelo bot. `img/gorila`: o pet, recortado da imagem dele.
- Cores da página (sempre roxa): `#6a1ee0`, `#12061f`, `#c6adff`, `#a56bff`, em `estilo.css`. A cor que o visitante escolhe só muda o servidor de exemplo e o nome.

A Vercel publica sozinha a cada mudança na branch `main`.

## TV dos cortes (`tv/` e `api/`)

Atividade do Discord: abre dentro da call e passa os cortes do servidor, com todo mundo no mesmo ponto.

- `api/tv.js` confere no Discord em qual servidor a atividade está aberta e lista só os cortes de lá. `api/video.js` entrega o vídeo por link assinado, que vence.
- `tv/grade.js` calcula pelo relógio o que está no ar. Não há banco de dados.
- Precisa da variável `DISCORD_TOKEN` no projeto da Vercel e, no portal do Discord, da atividade ligada com o mapeamento `/` para `vortcy.vercel.app`.
- Demonstração sem Discord: `/tv/?demo`. Usa os vídeos de `tv/demo/`, feitos com a arte do bot.
- Testes: `node --test test/tv.test.js`.
- Esteira de avaliações: `api/avaliacoes.js` lê o canal do Discord. Ponha o id em `CANAL`. Sem canal, ou com menos de 3, a esteira mostra frases do próprio gorila. Não escreva avaliação de cliente à mão.
