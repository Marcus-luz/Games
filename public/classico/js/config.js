export const CONFIG = {
  assets: {
    miniFigue: './assets/os_figue.png',
    bossFigue: './assets/O_Boss.png',
    customAudio: './assets/audio-figue.mp3',
    victoryAudio: './assets/audio_derrota_de_figue.mp3',
  },

  arena: {
    width: 2200,
    height: 2200,
    soloRingRadius: 430,
  },

  horde: {
    maxEnemies: 180,        // limite simultâneo na arena (antes era 55)
    baseSpawnInterval: 0.52,// tempo inicial entre levas (em segundos)
    minSpawnInterval: 0.16, // tempo mínimo no pico da horda
    burstMin: 2,            // mínimo de Mini-Figues por leva
    burstMax: 7,            // máximo de Mini-Figues por leva
  },

  progression: {
    bossTriggerTime: 65,    // segundos de horda antes do Mega Figue chegar
    bossTriggerKills: 180,  // ou abater 180 Mini-Figues para chamar o X1
  },

  phrases: [
    'Já tô chegando!',
    'Confia no pai!',
    'Manda áudio de 5 min',
    'Na minha máquina rodou',
    'Calma calabreso!',
    'Hoje não deu, amanhã vou',
    'Segura essa zoeira!',
    'Só mais 5 minutinhos...',
  ],

  bossTaunts: {
    intro: [
      'SAÍRAM TODOS! AGORA É X1 SINCERO!',
      'CHEGOU O CHEFÃO! SEM CHORO!',
    ],
    phase1: [
      'Corre não, vem pro X1!',
      'Vou te mandar um áudio de 7 minutos!',
      'Tenta desviar dessa investida!',
    ],
    phase2: [
      'AGORA EU FIQUEI PISTOLA! 😡',
      'CHUVA DE DESCULPAS ATIVADA!',
      'SEGURA O RAIO DA ZOEIRA!',
    ],
    phase3: [
      'MODO APELÃO 1000%!! 🔥',
      'NINGUÉM DERROTA O MEGA FIGUE!',
      'PARE DE JOGAR CHINELO EM MIM!!',
    ],
    exhausted: [
      'Ufa... peraí, me deu câimbra 🥵',
      'Calma aí, deixa eu respirar... 😮‍💨',
      'Acabou o fôlego... bate agora não! 🫠',
    ],
  },

  gameOverQuotes: [
    'O Figue nem suou e você já caiu.',
    'Levou um áudio de 9 minutos no meio da tela.',
    'Faltou café e sobrou Figue.',
    'Treina mais o Dash e volta pro X1!',
  ],

  victoryQuotes: [
    'MEGA FIGUE DERROTADO NO X1! A paz voltou ao grupo!',
    'Humilhou o Figue na base do chinelo e do café!',
    'Printa essa tela e manda no grupo agora!',
  ],
};

export const ENEMY_ARCHETYPES = {
  normal: {
    name: 'Mini-Figue',
    radius: 21,
    hp: 30,
    speed: 112,
    damage: 9,
    xp: 8,
    color: '#ff5d8f',
    shooter: false,
  },
  fast: {
    name: 'Figue no 2x',
    radius: 16,
    hp: 18,
    speed: 182,
    damage: 7,
    xp: 10,
    color: '#38bdf8',
    shooter: false,
  },
  tank: {
    name: 'Figue Almoçado',
    radius: 30,
    hp: 90,
    speed: 74,
    damage: 16,
    xp: 20,
    color: '#f59e0b',
    shooter: false,
  },
  shooter: {
    name: 'Figue do Áudio',
    radius: 22,
    hp: 38,
    speed: 88,
    damage: 10,
    xp: 15,
    color: '#a855f7',
    shooter: true,
  },
};

export const UPGRADE_POOL = [
  {
    id: 'chinelo',
    icon: '🩴',
    name: 'Chinelo Teleguiado',
    maxLevel: 5,
    desc: 'Dispara mais chinelos rápidos com perfuração e maior dano.',
  },
  {
    id: 'cafe',
    icon: '☕',
    name: 'Café Orbital',
    maxLevel: 5,
    desc: 'Xícaras giram em volta de você dando dano e bloqueando projéteis inimigos!',
  },
  {
    id: 'frase',
    icon: '💬',
    name: 'Balão de Frases',
    maxLevel: 5,
    desc: 'Lança frases explosivas em área que empurram e limpam hordas de Mini-Figues.',
  },
  {
    id: 'audio2x',
    icon: '⚡',
    name: 'Áudio no 2x',
    maxLevel: 5,
    desc: 'Acerta raios sonoros instantâneos em múltiplos inimigos (ótimo contra hordas e Boss).',
  },
  {
    id: 'energetico',
    icon: '🥤',
    name: 'Energético + Cura',
    maxLevel: 5,
    desc: 'Recupera +35 HP, aumenta HP máximo e acelera velocidade + recarga do Dash.',
  },
];