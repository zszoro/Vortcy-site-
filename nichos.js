// Servidores de exemplo. Canal: emoji | nome | objeto | produto=preço (3 por canal).
const t = (s) => s.trim().split('\n').map((l) => { const [emoji, nome, objeto, ...p] = l.trim().split('|'); return { emoji, nome, objeto, produtos: p.map((x) => x.split('=')) }; });
export const NICHOS = [
  { id: 'Bots', cor: '#b3123f', brilho: '#cbbdff', fonte: 'Anton', objeto: 'robo', cena: 'palco', canais: t(`
🤖|bots|robo|Bot de tickets=25,00|Bot de vendas=49,00|Bot sob medida=120,00
🧠|inteligência|cerebro|IA de respostas=35,00|IA para suporte=59,00|IA treinada=149,00
📱|painéis|celular|Painel simples=19,90|Painel completo=39,90|Painel exclusivo=89,90
💻|sites|codigo|Página única=80,00|Site de loja=190,00|Site sob medida=390,00
🖥️|hospedagem|servidor|Plano mensal=14,90|Plano trimestral=39,90|Plano anual=139,90
⚡|automação|raio|Mensagem automática=15,00|Cargo automático=15,00|Pacote completo=45,00
🛡️|proteção|escudo|Proteção básica=20,00|Proteção avançada=45,00|Configuração feita=70,00
👑|vip|coroa|VIP mensal=9,90|VIP trimestral=24,90|VIP permanente=59,90
🏷️|promoções|etiqueta|Dupla de bots=60,00|Trio de bots=95,00|Pacote da loja=180,00
⭐|destaques|estrela|Mais pedido=49,00|Escolha da equipe=69,00|Edição especial=99,00`) },
  { id: 'Frutas', cor: '#a21caf', brilho: '#fde047', fonte: 'Titan One', objeto: 'fruta', cena: 'cristais', canais: t(`
🍇|frutas|fruta|Fruta comum=4,90|Fruta rara=14,90|Fruta lendária=29,90
⚔️|espadas|espada|Espada de treino=3,90|Espada dupla=11,90|Espada mítica=34,90
💎|raros|diamante|Item raro=12,90|Item épico=24,90|Item único=54,90
🔮|gemas|gema|Gema pequena=5,90|Gema grande=15,90|Baú de gemas=39,90
📦|caixas|cubo|Caixa simples=6,90|Caixa dourada=18,90|Caixa secreta=32,90
🔥|upar|chama|Até o nível 500=15,00|Até o nível 1500=35,00|Nível máximo=79,00
🛡️|raids|escudo|Uma raid=4,00|Cinco raids=17,00|Vinte raids=59,00
👑|vip|coroa|VIP mensal=9,90|VIP trimestral=24,90|VIP permanente=59,90
🎁|presentes|presente|Presente surpresa=7,90|Presente raro=19,90|Presente lendário=44,90
🏷️|promoções|etiqueta|Dupla rara=24,90|Kit iniciante=29,90|Kit lendário=74,90`) },
  { id: 'Games', cor: '#1d4ed8', brilho: '#5eead4', fonte: 'Russo One', objeto: 'controle', cena: innerWidth < 700 ? 'hexa' : 'tunel', canais: t(`
🎮|jogos|controle|Jogo indie=14,90|Jogo do mês=39,90|Lançamento=149,90
🔑|keys|chave|Key surpresa=7,90|Key premium=27,90|Pacote com 5 keys=59,90
🎯|treino|mira|Aula avulsa=20,00|Pacote de 4 aulas=70,00|Treino mensal=130,00
🏎️|corrida|carro|Kit de skins=9,90|Kit de carros=24,90|Pacote completo=49,90
💎|itens|diamante|Item comum=4,90|Item raro=16,90|Item lendário=49,90
⚡|passe|raio|Passe básico=19,90|Passe elite=39,90|Passe da temporada=79,90
🎁|gift-cards|presente|Cartão de 25=25,00|Cartão de 50=50,00|Cartão de 100=100,00
🖥️|servidores|servidor|Servidor pequeno=24,90|Servidor médio=49,90|Servidor grande=99,90
▶️|streams|play|Pacote de alertas=19,90|Tela completa=44,90|Kit de stream=89,90
👑|vip|coroa|VIP mensal=9,90|VIP trimestral=24,90|VIP permanente=59,90`) },
  { id: 'Design', cor: '#dc4a12', brilho: '#7de3f4', fonte: 'Dela Gothic One', objeto: 'pincel', cena: 'seda', canais: t(`
🎨|design|pincel|Logo=30,00|Kit de banners=55,00|Identidade completa=140,00
🖼️|banners|cubo|Banner simples=12,00|Banner 3D=25,00|Pacote com 10=90,00
📱|posts|celular|Post avulso=10,00|Pacote com 5=40,00|Mês de posts=150,00
▶️|thumbnails|play|Thumb simples=12,00|Thumb 3D=28,00|Pacote com 8=80,00
👕|estampas|camiseta|Estampa simples=25,00|Estampa ilustrada=60,00|Coleção de 5=220,00
💻|sites|codigo|Layout de página=70,00|Layout de loja=160,00|Projeto completo=350,00
💬|emojis|balao|Emoji avulso=5,00|Pacote com 10=39,00|Pacote com 30=99,00
💎|marcas|diamante|Marca simples=60,00|Marca completa=150,00|Manual da marca=280,00
🏷️|promoções|etiqueta|Logo e banner=40,00|Kit de servidor=75,00|Kit de loja=120,00
⭐|vagas|estrela|Vaga semanal=90,00|Vaga mensal=290,00|Exclusividade=590,00`) },
  { id: 'Roupas', cor: '#0f7a4d', brilho: '#e3f58a', fonte: 'Bowlby One', objeto: 'camiseta', cena: 'plastico', canais: t(`
👕|camisetas|camiseta|Básica=49,90|Estampada=69,90|Oversized=89,90
🛍️|drops|sacola|Peça do drop=99,90|Dupla do drop=179,90|Drop completo=299,90
🔥|lançamentos|chama|Camiseta nova=79,90|Moletom novo=159,90|Conjunto novo=219,90
💎|acessórios|gema|Corrente=39,90|Boné=59,90|Kit de acessórios=109,90
⚽|esportes|bola|Regata=44,90|Shorts=59,90|Conjunto=94,90
🏷️|promoções|etiqueta|Dupla básica=84,90|Trio básico=119,90|Kit com 5=189,90
🎁|presentes|presente|Vale 50=50,00|Vale 100=100,00|Vale 200=200,00
⭐|mais-vendidos|estrela|Top 3=69,90|Top 2=79,90|Top 1=99,90
🌱|sustentável|planta|Algodão orgânico=79,90|Tecido reciclado=89,90|Kit sustentável=159,90
👑|vip|coroa|Acesso antecipado=14,90|Frete do mês=29,90|Clube anual=119,90`) },
  { id: 'Música', cor: '#6d28d9', brilho: '#ffa8c5', fonte: 'Racing Sans One', objeto: 'musica', cena: 'fios', canais: t(`
🎧|batidas|musica|Batida pronta=20,00|Batida exclusiva=90,00|Pacote com 5=80,00
🎚️|mixagem|raio|Uma faixa=45,00|Três faixas=120,00|EP completo=280,00
▶️|clipes|play|Corte simples=30,00|Clipe com letra=80,00|Clipe completo=250,00
🎨|capas|pincel|Capa simples=20,00|Capa 3D=45,00|Capa animada=80,00
📀|trilhas|gema|Vinheta=25,00|Trilha curta=60,00|Trilha exclusiva=110,00
📱|divulgação|celular|Uma semana=30,00|Um mês=90,00|Lançamento=180,00
🎤|vocais|balao|Refrão=40,00|Música inteira=100,00|Dueto=160,00
👑|vip|coroa|VIP mensal=9,90|VIP trimestral=24,90|VIP permanente=59,90
🏷️|promoções|etiqueta|Batida e mix=55,00|Faixa e capa=75,00|Faixa completa=130,00
⭐|parcerias|estrela|Uma faixa=50,00|Duas faixas=90,00|Projeto=200,00`) },
];
