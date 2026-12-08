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
  // o que ele enfrenta não tem nome: cada fala chama de um jeito (minúsculo; no começo da
  // frase vira maiúsculo sozinho, e "de"/"em" + nome viram "daquilo", "nisso", "do que sobrou"...)
  BATTLE_NAMES: [
    'aquilo', 'alguma coisa', 'algo', 'isso', 'essa coisa', 'aquela coisa', 'o que quer que seja isso',
    'algo que não deveria estar aqui', 'o que sobrou', 'a coisa sem rosto', 'o que ninguém escolheu',
    'o medo de não ser escolhido',
  ],
  // Ela é o medo de não ser escolhido. Fala dos amigos, da Isa e dele mesmo.
  // {X} = um dos nomes dela; {V} = uma das vozes intrusivas; {D} = dano.
  BATTLE: {
    prompt: 'O que você vai fazer?',
    intro: ['Alguma coisa te encontrou.', 'Aquilo não deveria estar aqui.'],
    commands: ['LUTAR', 'RESPIRAR', 'PEDIR AJUDA', 'FUGIR'],
    attack: ['você ataca {X}.', 'você crava a faca em {X}.', 'você golpeia {X} com tudo.'],
    // a faca não faz nada
    fight: ['{X} nem percebe.', 'a faca atravessa como se nada estivesse ali.', 'não acontece nada.', 'é como cortar a escuridão.',
      '{X} sorri com mais dentes.', 'a faca passa direto. nem ela te nota.', '{X} boceja.'],
    // dano que parece de verdade... mas não é
    fake: ['{X} sofre {D} de dano.'],
    fakeAfter: ['...mas a ferida fecha sozinha.', '...e nada muda.', '{X} ri. não sentiu nada.', 'o corte some como se nunca tivesse existido.',
      '{X} pergunta: "era isso?"', 'a barra volta a encher. sempre volta.', '{X}: "nem a sua faca te leva a sério."'],
    // o que {V} pode ser (junto com os pensamentos intrusivos do jogo)
    voices: [
      'ninguém vai te escolher.', 'você é o que sobra.', 'eles têm uns aos outros.', 'você é o plano b de todo mundo.',
      'ela vai escolher outro.', 'ninguém guardou lugar pra você.', 'você é só mais um no grupo.', 'eles nem vão notar.',
      'sempre tem alguém melhor.', 'você chegou tarde. sempre chega.',
    ],
    breathe: [
      ['você tenta respirar fundo.', 'o ar entra pela metade.'],
      ['você conta até quatro.', 'perde a conta no dois, mas o peito solta um pouco.'],
      ['você puxa o ar devagar.', 'por um segundo, tudo fica mais quieto.'],
      ['você tenta lembrar como se respira.', 'o corpo lembra, aos poucos.'],
      ['você coloca a mão no peito e respira.', 'o coração desacelera um pouco.'],
      ['você fecha os olhos e respira.', 'quando abre, ainda está aqui. mas você também.'],
    ],
    breatheFail: [
      ['você tenta respirar.', 'o ar não vem.'],
      ['você abre a boca.', 'nada entra.'],
      ['o peito trava.', 'você não consegue puxar o ar.'],
      ['você tenta respirar de novo.', 'cada respiração é mais curta que a outra.'],
    ],
    help: [
      ['você tenta chamar a Isa.', 'a voz não sai.'],
      ['você procura o celular.', 'ele não está aqui.'],
      ['você grita por alguém.', 'ninguém vem.'],
      ['você digita "tá acordado?" pra alguém.', 'a mensagem fica com um tique só.'],
      ['você pensa em ligar pra Isa.', 'ela está na faculdade. você não quer atrapalhar.'],
      ['você chama sua mãe.', 'a casa está vazia.'],
      ['você abre o grupo dos amigos.', 'ninguém está online. ou ninguém quer estar.'],
      ['você procura alguém pra chamar.', 'a lista é menor do que você lembrava.'],
      ['você tenta pedir socorro.', 'sai só um sussurro.'],
      ['você manda "alguém acordado?" no grupo.', 'três pessoas visualizam. ninguém responde.'],
      ['você liga pro seu melhor amigo.', 'ele recusa. depois manda "te ligo depois".'],
    ],
    run: [
      'não há para onde ir.', 'as mãos não deixam.', 'suas pernas não respondem.', 'o corredor atrás de você não existe mais.',
      'você corre, mas continua no mesmo lugar.', 'não tem porta. nunca teve.', 'você tenta acordar. não acorda.',
    ],
    enemy: [
      '{X} aperta o seu peito.',
      '{X} sussurra: "{V}"',
      '{X} chega mais perto.',
      '{X} tira o ar dos seus pulmões.',
      'as mãos de {X} te seguram.',
      '{X} repete: "{V}"',
      '{X} te mostra uma foto do rolê. todo mundo está nela. menos você.',
      '{X} lembra: "eles criaram outro grupo. sem você."',
      '{X} sussurra: "você é sempre a segunda opção."',
      '{X} ri baixinho: "ninguém escolheria você primeiro."',
      '{X} diz: "seus amigos só respondem por educação."',
      '{X} lembra da última vez que te chamaram. faz tempo.',
      '{X} pergunta: "se você sumisse, quanto tempo até eles notarem?"',
      '{X} usa a sua voz: "eu não gosto de mim."',
      '{X} diz: "até você escolheria outra pessoa."',
      '{X} sussurra: "eles combinaram tudo no grupo. você viu depois."',
      '{X} diz: "você só é lembrado quando falta alguém."',
      '{X} sussurra: "ela vai perceber que pode ter coisa melhor."',
      '{X} usa a sua voz: "eu sou demais pra todo mundo."',
      '{X} diz: "você nunca é o primeiro de ninguém."',
      '{X} lembra: "na educação física, você era o último a ser escolhido."',
      '{X} sussurra: "eles só te chamam quando alguém desmarca."',
      '{X} te mostra os stories. todo mundo junto. ninguém te chamou.',
      '{X} diz: "você sempre manda mensagem primeiro. já reparou?"',
      '{X} pergunta: "se tivessem que escolher, você acha que seria você?"',
      '{X} sussurra: "a Isa conhece gente mais interessante todo dia."',
      '{X} diz: "você é fácil de substituir."',
      '{X} lembra: "a conversa continuou depois que você saiu. ninguém sentiu falta."',
      '{X} diz: "te chamaram por pena. você sabe."',
      '{X} sussurra: "quando dividem os times, sobra você."',
      '{X} lê em voz alta: "visualizado às 21:40."',
      '{X} diz: "ninguém tem você como melhor amigo."',
      '{X} pergunta: "quem te escolheria, sabendo como você é por dentro?"',
      '{X} usa a sua voz: "eu sou sempre o plano b."',
      '{X} sussurra: "eles riem mais quando você não está."',
    ],
    // (na primeira derrota não tem fala: a vida zera e corta seco para o coração)
  },
  // A segunda luta, depois de voltar com a determinação: tudo mais pesado.
  BATTLE2: {
    prompt: 'E agora? O que você vai fazer?',
    intro: [
      'Você voltou.',
      '{X}: "voltou de novo com a sua determinação, só pra se ferir mais?"',
      '{X} está maior agora. e sabe o seu nome.',
    ],
    commands: [['LUTAR', 'LUTAR?'], ['RESPIRAR', 'RESPIRAR'], ['PEDIR AJUDA', 'PRA QUEM?'], ['FUGIR', 'PRA ONDE?']],
    fight: ['{X} abre a boca e a faca some lá dentro.', 'você erra. ou ela deixou você errar.', '{X} ri com a sua risada.',
      'a faca entra. você sente o corte em você.'],
    fakeAfter: ['...e o corte aparece no seu braço.', '...{X} devolve o golpe em você.', 'a ferida fecha. a sua, não.', '{X}: "de novo?"'],
    breathe: [
      ['você tenta respirar.', '{X} respira junto com você. no mesmo ritmo.'],
      ['você conta até quatro.', '{X} conta junto. e continua contando.'],
      ['você puxa o ar.', 'entra um pouco. só um pouco.'],
    ],
    breatheFail: [
      ['você tenta respirar.', '{X} segura o ar dentro de você.'],
      ['você abre a boca.', 'as mãos tampam.'],
    ],
    help: [
      ['você pede ajuda.', '{X} responde por eles: "ocupado."'],
      ['você chama alguém.', 'quem responde é a sua própria voz.'],
      ['você chama a Isa.', '{X} imita a voz dela: "agora não."'],
      ['você abre o grupo dos amigos.', 'a última mensagem é sua. de semanas atrás.'],
      ['você chama seus amigos.', 'eles estão rindo de alguma coisa. não é com você.'],
    ],
    run: ['você já tentou isso.', 'não tem pra onde fugir de você mesmo.', '{X}: "fugir de novo? é isso que você faz."',
      'você corre. ela já está lá.'],
    enemy: [
      '{X}: "você achou que voltar ia mudar alguma coisa?"',
      '{X}: "ninguém pediu pra você voltar."',
      '{X}: "eles não sentiram sua falta. nem perceberam."',
      '{X}: "seus amigos estão felizes agora. sem você."',
      '{X}: "você não é a escolha de ninguém. nem a sua."',
      '{X}: "a Isa vai cansar. todo mundo cansa."',
      '{X} sussurra com a voz dos seus amigos: "chama ele não."',
      '{X}: "olha a sua determinação. que coisa triste."',
      '{X}: "quantas vezes mais você vai voltar?"',
      '{X} usa a sua voz: "o problema sou eu."',
      '{X} te mostra todas as mensagens que você não teve coragem de mandar.',
      '{X}: "você volta sempre. é por isso que ninguém te leva a sério."',
      '{X}: "se você não existisse, ninguém ia ter que te escolher."',
      '{X}: "escolheram. de novo. não foi você."',
      '{X}: "você voltou. ninguém estava esperando."',
      '{X}: "a Isa só fica porque ainda não percebeu."',
      '{X} conta nos dedos quem escolheria você. a mão continua fechada.',
      '{X}: "você gosta mais deles do que eles de você. sempre foi assim."',
      '{X} imita a voz da Isa: "acho que a gente precisa conversar."',
      '{X}: "nem aqui, no seu sonho, alguém veio te buscar."',
      '{X}: "você é o amigo que eles têm por costume."',
      '{X}: "sempre tem alguém melhor. sempre vai ter."',
    ],
    // a segunda derrota (a última fala fica na tela até cortar)
    defeat: ['você não consegue mais levantar.', '{X} te puxa para baixo.', '{X} fecha a boca.'],
  },
  // Na cama, morto: o celular no chão continua vibrando (at = segundos depois do corte)
  DEAD_NOTIFS: [
    { at: 1.4, from: 'Amor', m: 'amor?', time: '22:14' },
    { at: 3.6, from: 'Amor', m: 'vc ta bem?', time: '22:41' },
    { at: 5.6, from: 'Amor', m: 'me responde pfv', time: '23:05' },
    { at: 7.4, from: 'Amor', m: 'chamada perdida', time: '23:32', call: true },
  ],
  // A pergunta depois da primeira derrota (o coração quebrado).
  DETERMINATION: {
    question: ['você ainda tem determinação.', 'quer voltar?'],
    yes: 'SIM',
    no: 'NÃO',
    yesSub: 'sentir tudo de novo.',
    noSub: 'descansar.',
    // se ficar parado em cima do SIM, ele puxa você de volta (uma vez)
    pull: 'não. fica aqui comigo.',
    // ele mesmo, implorando pra você desistir
    plead: ['por favor.', 'escolhe o não.', 'eu tô tão cansado.', 'deixa eu ficar aqui.', 'você não precisa me salvar.',
      'não volta. dói.', 'só dessa vez, desiste por mim.', 'tá tudo bem parar.', 'eu não aguento de novo.'],
    pleadYes: ['não...', 'por favor, não.', 'por que você quer que eu sinta isso de novo?', 'eu tô te pedindo.'],
    afterNo: 'obrigado.',
    afterYes: '...tá bom.',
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
