// =====================================================================
//  CONFIGURAÇÃO — textos, tempos e ajustes fáceis de editar.
// =====================================================================
window.CONFIG = {
  // Resolução interna (pixels "de verdade" do jogo). Tudo é escalado depois.
  W: 320,
  H: 180,
  TILE: 16,

  MUSIC_SRC: 'assets/audio/forgive-yourself.mp3',

  // Tempos em segundos, medidos na própria música.
  MUSIC_FADE_IN: 24,     // fade-in longo do início
  TREMBLE_AT: 150.1,     // 2:30.1 — o "drop" da música: o menino trava e começa a tremer
  FALL_AT: 153.0,        // 2:33  — ele cai no chão
  DESPAIR_FULL_AT: 336,  // quando o desespero chega ao máximo (o fim vem logo depois)

  PLAYER_SPEED: 54,      // pixels por segundo

  // Celular (em cima da cômoda do meu quarto)
  PHONE_START_TIME: '21:46',  // hora no celular quando o jogo começa (anda junto com a música)
  PHONE_LOCK_DATE: 'quarta-feira',
  PHONE_NOTIFICATION: '46 mensagens de 5 conversas',
  PHONE_UNREAD: 46,
  PHONE_CHAT_BLOCKED: 'não consigo abrir agora.',
  // Música parada no app (não dá pra despausar)
  PHONE_SONG: {
    title: 'Sweater Weather',
    artist: 'The Neighbourhood',
    pos: 113, // parada em 1:53
    dur: 240,
    blocked: 'cansado demais para ouvir agora.',
  },
  PHONE_NOTE: ['lembretes:', '- terminar a parte do tcc', '- responder o pessoal', '- tentar dormir cedo hoje'],
  // Conversa com a Amor (a única que abre): mensagens reais do dia, até 21:46 de 19/08/2026.
  // me: true = mensagem minha. A última é a que ficou sem resposta.
  PHONE_AMOR: {
    status: 'visto hoje às 21:46',
    date: 'Hoje',
    reply: 'não consigo responder agora.',
    msgs: [
      { t: '18:53', me: true, m: 'cheguei' },
      { t: '18:54', m: 'tudo bem?' },
      { t: '19:03', m: 'entrando com o carro no estacionamento' },
      { t: '19:27', me: true, m: 'só queria continuar conversando' },
      { t: '19:27', me: true, m: 'vc meio afastada esses 2 dias' },
      { t: '19:27', me: true, m: 'e para de falar que é coisa feia, é a coisa mais bonita da minha vida' },
      { t: '19:30', m: 'sobre isso?' },
      { t: '19:30', m: 'é q eu queria saber onde exatamente vc sentiu isso' },
      { t: '19:30', m: 'pq por mais q eu estivesse meio insegura' },
      { t: '19:30', m: 'eu fui mt feliz com vc' },
      { t: '19:30', m: 'te amo' },
      { t: '19:39', me: true, m: 'insegura com oq?' },
      { t: '19:39', me: true, m: 'ta terminando cmg?' },
      { t: '19:39', me: true, m: 'a hora q eu cheguei de noite' },
      { t: '19:40', me: true, m: 'na hr de dormir' },
      { t: '19:40', me: true, m: 'e hj o dia todo' },
      { t: '20:02', m: 'nao amor oakakakaka' },
      { t: '20:02', m: 'é q parece q vc n gostou' },
      { t: '20:02', m: 'mas eu gostei mt de hj e ontem' },
      { t: '20:03', m: 'fui bem feliz' },
      { t: '20:03', m: 'sla parecia q vc n tava feliz de ta cmg' },
      { t: '20:20', m: 'ai quero ir embora' },
      { t: '20:20', m: 'mt chato' },
      { t: '21:46', m: 'amor' },
      { t: '21:46', m: 'vc ta bem?' },
    ],
  },
  // Conversas do WhatsApp (só a da Amor abre)
  PHONE_CHATS: [
    { name: 'Amor', heart: '#a463e0', preview: 'vc ta bem?', unread: 2, time: '21:46', color: '#b0607a', open: 'amor' },
    { name: 'REI DA PROMO | 28', initial: 'R', preview: 'O SPOTIFY DA AMAZON TÁ DE GRAÇA 3 meses', unread: 638, muted: true, time: 'Ontem', color: '#c9a227' },
    { name: 'Arthur', preview: 'Não', color: '#5a6a7a' },
    { name: 'Vidal', preview: 'normal', sent: true, read: false, color: '#7a2a3a' },
    { name: 'Grupo VIP', initial: 'G', preview: 'histórico de mensagens disponível', unread: 11, color: '#3a5a8a' },
    { name: 'Mãe', heart: '#e0404a', preview: 'instagram.com/reel/Df_H1Q...', unread: 1, color: '#8a4a9a' },
    { name: 'DescontrolExpert', preview: 'Foto', unread: 120, muted: true, color: '#c07a8a' },
    { name: 'Adrianzin', preview: 'falta a q entregamos ontem', sent: true, read: false, color: '#4a4a52' },
    { name: 'TCC - COMPUTAÇÃO', initial: 'T', preview: 'Você: tem q esperar sair a parte de conclusão e resumo', sent: true, read: false, color: '#c8b8f0' },
    { name: 'Pai', heart: '#e0404a', preview: 'bom dia campeao', sent: true, read: false, color: '#5a7a6a' },
  ],

  // Easter egg no computador do meu quarto: minigame de tiro tático
  MINIGAME_CHANCE: 0.05,
  MINIGAME_SAFE_GAP: 55, // só abre se faltar mais que isso (s) para o drop: a partida acaba antes
  MINIGAME_WIN: 'ganhei. pelo menos uma coisa deu certo hoje.',
  MINIGAME_LOSE: 'perdi. nem nisso eu presto hoje.',

  // ---------------------------------------------------------------
  //  ROTA DO SONHO (secreta): depois de ler a conversa da Amor, tentar deitar
  //  na cama tem uma chance pequena de ele adormecer e entrar no sonho.
  // ---------------------------------------------------------------
  DREAM_CHANCE: 0.05,
  DREAM_SAFE_GAP: 7, // não adormece em cima do drop (s antes de TREMBLE_AT)
  BATTLE_MUSIC_SRC: 'assets/audio/acrophobia.mp3',
  // o que ele enfrenta não tem nome
  BATTLE_NAMES: ['Aquilo', 'Alguma coisa', 'algo que não deveria estar aqui', 'o que sobrou'],
  BATTLE: {
    prompt: 'O que você vai fazer?',
    intro: ['Alguma coisa te encontrou.', 'Aquilo não deveria estar aqui.'],
    commands: ['LUTAR', 'RESPIRAR', 'PEDIR AJUDA', 'FUGIR'],
    fight: ['seus punhos atravessam alguma coisa que não está ali.', '{X} nem percebe.', 'não acontece nada.', 'é como bater na escuridão.'],
    breathe: ['você tenta respirar fundo.', 'o ar entra pela metade.'],
    breatheFail: ['você tenta respirar.', 'o ar não vem.'],
    help: [
      ['você tenta chamar a Isa.', 'a voz não sai.'],
      ['você procura o celular.', 'ele não está aqui.'],
      ['você grita por alguém.', 'ninguém vem.'],
    ],
    run: ['não há para onde ir.', 'as mãos não deixam.', 'suas pernas não respondem.'],
    enemy: [
      '{X} aperta o seu peito.',
      '{X} sussurra: "{V}"',
      '{X} chega mais perto.',
      '{X} tira o ar dos seus pulmões.',
      'as mãos de {X} te seguram.',
      '{X} repete: "{V}"',
    ],
    defeat: ['você não consegue mais levantar.', '{X} te puxa para baixo.'],
  },

  // Aparição: chance da criatura do espelho surgir longe dele ao entrar/sair de um cômodo
  APPARITION_CHANCE: 0.03,

  // Espelho do banheiro
  MIRROR_CREATURE_CHANCE: 0.10, // 10% de chance da criatura aparecer atrás dele
  MIRROR_GRAB_AFTER: 5,         // segundos olhando até ela "pegar"
  MIRROR_DAZE: 5,               // segundos atordoado depois
  MIRROR_SAFE_GAP: 14,          // sem criatura nos últimos N segundos antes do drop
  // A primeira frase de cada lista aparece com mais frequência.
  MIRROR_CAPTIONS: [
    'eu evito me olhar no espelho.',
    'eu pareço tão cansado.',
    'olheiras fundas.',
    'quem é esse?',
    'não lembro quando dormi direito.',
    'evito olhar nos meus próprios olhos.',
  ],
  // Espelho da suíte da minha mãe (criatura diferente, mais rara)
  MIRROR2_CREATURE_CHANCE: 0.05,
  MIRROR2_CAPTIONS: [
    'não gosto de ficar no banheiro da minha mãe.',
    'esse espelho é dela, não meu.',
    'aqui dentro eu me sinto vigiado.',
    'não gosto de ficar aqui.',
    // as mesmas do outro banheiro
    'eu evito me olhar no espelho.',
    'eu pareço tão cansado.',
    'olheiras fundas.',
    'quem é esse?',
    'não lembro quando dormi direito.',
    'evito olhar nos meus próprios olhos.',
  ],

  // Onde o jogo começa: o meu quarto (o mais à direita), em frente ao computador.
  START_ROOM: 'meu_quarto',
  START_POS: { x: 23.9, y: 9.55 },

  // ---------------------------------------------------------------
  //  Mensagens antes do jogo começar (ENTER / toque passa para a próxima)
  // ---------------------------------------------------------------
  INTRO_TEXTS: [
    'esse jogo é baseado em um dia real.',
    'não me orgulho do que aconteceu.',
    'não me sinto confortável falando com você sobre esses problemas mentais.',
    'e eu não gostaria que você se preocupasse comigo por causa disso.',
    'esse episódio aconteceu numa noite em que você estava na faculdade, e eu acabei sumindo por algumas horas.',
    'eu falei para você que eu não respondi porque meu celular estava com pouca bateria, o que não é mentira.',
    'mas aconteceram mais coisas que me impediram de te responder.',
    'espero que essa experiência te faça entender pelo menos um pouco de como é a cabeça em um momento de crise.',
  ],

  // ---------------------------------------------------------------
  //  Vozes intrusivas (aparecem depois da queda, cada vez mais rápido)
  // ---------------------------------------------------------------
  INTRUSIVE: [
    'você não deveria existir',
    'você é o maior dos problemas',
    'ninguém sentiria sua falta',
    'você só atrapalha',
    'olha o que você fez',
    'de novo isso?',
    'você estraga tudo',
    'é tudo culpa sua',
    'ninguém se importa',
    'você é um peso',
    'patético',
    'inútil',
    'fraco',
    'você nunca vai mudar',
    'eles estariam melhor sem você',
    'para de fingir que está bem',
    'você não merece ser amado',
    'por que você ainda tenta?',
    'todo mundo cansa de você',
    'você é uma decepção',
    'você vai acabar sozinho',
    'sozinho',
    'ninguém vem',
    'você não serve pra nada',
    'some',
    'vergonha',
    'ridículo',
    'você sempre foi assim',
    'ninguém aguenta você',
    'é só drama',
    'levanta. você não consegue, né?',
    'quem você pensa que engana?',
    // --- novas ---
    'você realmente acha que merece ser perdoado?',
    'a Isa está cansada de você.',
    'deixa a Isa respirar. deixa ela em paz.',
    'a Isa merece alguém melhor',
    'você só dá trabalho pra Isa',
    'quanto tempo até ela desistir de você?',
    'ela está construindo uma vida. e você?',
    'ela finge que está tudo bem por sua causa',
    'você vai estragar isso também',
    'você não merece o carinho dela',
    'você só sabe pedir desculpa',
    'desculpa não conserta nada',
    'você nunca vai ser suficiente',
    'todo mundo percebe',
    'que vergonha',
    'para de chorar',
    'ninguém precisa saber disso',
    'você é sempre o problema',
    'por que você é assim?',
    'respira. nem isso você consegue.',
    'você vai perder ela',
    'ela merece paz. você não é paz.',
    'você é um fardo pra quem te ama',
    'de novo. sempre de novo.',
    'ninguém aguenta mais isso',
    'se mate',
    'você deveria morrer',
    'você é o que eu odeio',
    'medo de morrer',
    // --- amigos / culpa ---
    'seus amigos não ligam pra você',
    'você sabe que você é horrível',
    'você já fez coisas horríveis. se soubessem, todos te odiariam',
    'eles só te aturam por educação',
    'ninguém te chama porque ninguém quer você lá',
    'eles riem de você quando você sai',
    'se soubessem quem você é de verdade, iam embora',
    'você não tem amigos. tem gente que te tolera',
    'quando foi a última vez que alguém te procurou?',
    'você esquece. eles não esquecem o que você fez',
    'você machuca todo mundo que chega perto',
    'você não merece as pessoas que tem',
    'você é uma pessoa ruim',
    'falam de você quando você não está',
    'eles fingem que gostam de você',
    'até você se odeia',
    'mentiroso',
    'você nunca vai ser perdoado pelo que fez',
    'todo mundo vai descobrir',
    'você engana todo mundo. menos a si mesmo',
  ],
  // Palavras curtas que às vezes aparecem GRANDES no meio da tela.
  INTRUSIVE_BIG: ['SOZINHO', 'INÚTIL', 'CULPA SUA', 'SOME', 'FARDO', 'PESO', 'NINGUÉM', 'PERDÃO?', 'INSUFICIENTE', 'CANSADA', 'HORRÍVEL', 'MENTIROSO'],
  // Frase que vai "forrando" a tela no final.
  INTRUSIVE_WALL: 'a culpa é sua. ',
};
