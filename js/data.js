// Dados compartilhados entre o lobby e a partida.

export const ABILITIES = {
  dash: {
    id: 'dash', name: 'Passo Relâmpago', hud: 'Passo', icon: 'chevrons', color: '#ffb21e', type: 'MOBILIDADE',
    cooldown: 7, desc: 'Avance 150 unidades na direção da mira. Serve para escapar ou fechar a distância.',
    tip: 'Sua habilidade base. Não pode ser roubada.',
  },
  heal: {
    id: 'heal', name: 'Pulso Curativo', hud: 'Cura', icon: 'heal', color: '#4be08a', type: 'SUPORTE',
    cooldown: 15, desc: 'Recupera 45 de vida instantaneamente, mesmo no meio do fogo cruzado.',
    tip: 'Roube de adversários que estiverem com pouca vida.',
  },
  shield: {
    id: 'shield', name: 'Escudo Cinético', hud: 'Escudo', icon: 'shield', color: '#4bc8ff', type: 'DEFESA',
    cooldown: 14, desc: 'Gera 55 de escudo que absorve dano por 8 segundos.',
    tip: 'Ative antes de entrar em qualquer troca de tiro.',
  },
  rapid: {
    id: 'rapid', name: 'Rajada', hud: 'Rajada', icon: 'rapid', color: '#ffd34d', type: 'ATAQUE',
    cooldown: 13, desc: 'Dobra a sua cadência de tiro por 5,5 segundos.',
    tip: 'Mortal com submetralhadora ou fuzil.',
  },
  rage: {
    id: 'rage', name: 'Fúria', hud: 'Fúria', icon: 'flame', color: '#ff5a36', type: 'ATAQUE',
    cooldown: 14, desc: 'Aumenta em 60% o dano causado por 6,5 segundos.',
    tip: 'Combine com Rajada para derreter adversários.',
  },
  grenade: {
    id: 'grenade', name: 'Bomba de Impacto', hud: 'Bomba', icon: 'grenade', color: '#ff8a3d', type: 'ATAQUE',
    cooldown: 11, desc: 'Lança uma granada que viaja até o ponto mirado e explode em área depois de 0,85s.',
    tip: 'Ótima para desalojar quem está atrás de caixotes.',
  },
  ghost: {
    id: 'ghost', name: 'Fantasma', hud: 'Fantasma', icon: 'ghost', color: '#b39bff', type: 'FURTIVO',
    cooldown: 16, desc: 'Fica invisível para os inimigos por 4,5 segundos. Bots não conseguem te mirar.',
    tip: 'Use para atravessar áreas abertas ou fugir da zona.',
  },
  blink: {
    id: 'blink', name: 'Salto Quântico', hud: 'Salto', icon: 'blink', color: '#38e8d0', type: 'MOBILIDADE',
    cooldown: 10, desc: 'Teleporta até 190 unidades na direção da mira, mas não atravessa paredes.',
    tip: 'Atravesse ruas abertas e deixe o inimigo para trás.',
  },
};

export const ABILITY_ORDER = ['dash', 'heal', 'shield', 'rapid', 'rage', 'grenade', 'ghost', 'blink'];
export const STEALABLE_ABILITIES = ['heal', 'shield', 'rapid', 'rage', 'grenade', 'ghost', 'blink'];
export const BASE_ABILITY = 'dash';

export const RARITY_COLORS = {
  comum: '#c9d3cd',
  raro: '#4bc8ff',
  epico: '#c084fc',
  lendario: '#ffb21e',
};

export const RARITY_NAMES = {
  comum: 'Comum',
  raro: 'Raro',
  epico: 'Épico',
  lendario: 'Lendário',
};

export const WEAPONS = {
  pistol: {
    id: 'pistol', name: 'PT-9', cls: 'Pistola', rarity: 'comum',
    dmg: 16, rpm: 330, mag: 12, reload: 1.15, spread: 3.4, range: 540, speed: 1550, pellets: 1, desired: 250,
    weight: 2.2, desc: 'Leve, precisa e confiável. A companheira certa para começar o drop.',
    stats: { Dano: 4, Cadência: 5, Alcance: 5, Mobilidade: 9 },
  },
  smg: {
    id: 'smg', name: 'Vespa SMG', cls: 'Submetralhadora', rarity: 'raro',
    dmg: 11, rpm: 800, mag: 32, reload: 1.55, spread: 6.8, range: 480, speed: 1480, pellets: 1, desired: 210,
    weight: 3.1, desc: 'Cadência altíssima e ótima mobilidade. Domina corredores e lutas coladas.',
    stats: { Dano: 3, Cadência: 10, Alcance: 4, Mobilidade: 8 },
  },
  rifle: {
    id: 'rifle', name: 'FAL-7', cls: 'Fuzil de assalto', rarity: 'epico',
    dmg: 21, rpm: 545, mag: 30, reload: 1.85, spread: 4.4, range: 740, speed: 1780, pellets: 1, desired: 335,
    weight: 3.2, desc: 'O equilíbrio perfeito entre dano, cadência e alcance. Vale cada tiro.',
    stats: { Dano: 6, Cadência: 7, Alcance: 7, Mobilidade: 6 },
  },
  shotgun: {
    id: 'shotgun', name: 'Cano Duplo', cls: 'Espingarda', rarity: 'raro',
    dmg: 9, rpm: 92, mag: 2, reload: 1.95, spread: 15, range: 320, speed: 1260, pellets: 6, desired: 150,
    weight: 2.0, desc: 'Seis chumbos por disparo. Devastadora de perto, inútil de longe.',
    stats: { Dano: 9, Cadência: 3, Alcance: 2, Mobilidade: 6 },
  },
  sniper: {
    id: 'sniper', name: 'Falcão .50', cls: 'Rifle de precisão', rarity: 'lendario',
    dmg: 72, rpm: 43, mag: 5, reload: 2.35, spread: 1.3, range: 1180, speed: 2400, pellets: 1, desired: 480,
    weight: 1.1, desc: 'Um tiro, uma história. Encontre um ângulo seguro e escolha bem o alvo.',
    stats: { Dano: 10, Cadência: 2, Alcance: 10, Mobilidade: 4 },
  },
};

export const WEAPON_ORDER = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'];

export const BOT_NAMES = [
  'Lobo77', 'BiaFera', 'ZéBalada', 'DudaStorm', 'MC_Trovão', 'NinaFox', 'RafaRicochet', 'JhowPlug',
  'VitinhoGG', 'LariLazer', 'Capivara_77', 'TatiFúria', 'BrunoBala', 'KakáZen', 'MariSniper', 'PedrãoX',
  'YasminYT', 'GuguRush', 'DudaClutch', 'AleShark', 'NatyNitro', 'IgorInvicto', 'ChicoFlash', 'LêLendário',
];

export const BOT_LOOKS = [
  { shirt: '#2f8f8b', accent: '#ffd166', skin: '#c98a61', pants: '#1c2b2a' },
  { shirt: '#a64b3c', accent: '#f4e3c3', skin: '#e0ae82', pants: '#2b2320' },
  { shirt: '#3f6c8a', accent: '#ff9d4d', skin: '#8c5a3c', pants: '#182129' },
  { shirt: '#7d5ba6', accent: '#e7d8ff', skin: '#d59b73', pants: '#231d2e' },
  { shirt: '#6b7d3a', accent: '#ffe28a', skin: '#b67a56', pants: '#1e2418' },
  { shirt: '#b3873d', accent: '#fff1cf', skin: '#f0c39b', pants: '#2d2417' },
  { shirt: '#b4497a', accent: '#ffd0e2', skin: '#9e6648', pants: '#2b1d26' },
  { shirt: '#3a8a5b', accent: '#d6ffb0', skin: '#d8a077', pants: '#17251e' },
];

export const ZONE_RADII = [1600, 1260, 960, 700, 480, 300, 160, 60, 24];
export const ZONE_WAITS = [20, 15, 13, 11, 9, 8, 7, 6];
export const ZONE_SHRINKS = [16, 13, 11, 9, 8, 7, 7, 10];
export const ZONE_DPS = [2, 3, 4, 5, 7, 9, 11, 14];

export const POI_SPAWN_PLAN = [
  ['vila', 3], ['porto', 2], ['pico', 2], ['fazenda', 1], ['central', 4],
  ['lagoa', 2], ['mercado', 2], ['campus', 2], ['postoNorte', 1],
];

export const STATS_KEY = 'ilhabrava_stats_v1';
export const SETTINGS_KEY = 'ilhabrava_settings_v1';
