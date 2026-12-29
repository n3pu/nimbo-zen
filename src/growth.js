// Crescimento do Nimbo: XP vira nível (1 a 30) e o nível define a fase.

export const MAX_LEVEL = 30;

export const STAGES = [
  {
    id: 0, name: 'Gotinha', from: 1, to: 4, scale: 0.7, color: '#9fd6ff',
    look: 'Uma gotinha de chuva, redondinha e brilhante',
    desc: 'Acabou de pingar do céu. Pequena, curiosa e dorminhoca.',
  },
  {
    id: 1, name: 'Fiapinho', from: 5, to: 9, scale: 0.8, color: '#bccbff',
    look: 'Um fiapo de nuvem, com rabinho ao vento',
    desc: 'A gotinha evaporou e virou um fiapinho que flutua por aí.',
  },
  {
    id: 2, name: 'Algodãozinho', from: 10, to: 17, scale: 0.88, color: '#b5a6ff',
    look: 'Uma nuvenzinha redonda de algodão, já com pezinhos',
    desc: 'Fofinho e compacto, adora carinho e brincadeira.',
  },
  {
    id: 3, name: 'Cúmulo Fofo', from: 18, to: 29, scale: 0.97, color: '#a796ff',
    look: 'Uma nuvem cheinha que faz arco-íris',
    desc: 'Grande e tranquilo. Faz arco-íris quando está feliz.',
  },
  {
    id: 4, name: 'Nuvem Sonhadora', from: 30, to: 30, scale: 1.03, color: '#9aa8ff',
    look: 'A nuvem mais fofa do céu, com arco-íris e uma estrela de estimação',
    desc: 'O nível máximo. Já viu o céu inteiro e sonha acordado com ele.',
  },
];

// XP total para chegar a um nível. A curva fica mais lenta conforme cresce.
export const xpForLevel = level => (level <= 1 ? 0 : Math.round(15 * Math.pow(level - 1, 1.8)));

export function levelFromXP(xp) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export const stageForLevel = level => STAGES.find(s => level >= s.from && level <= s.to) || STAGES[0];

export function progress(xp) {
  const level = levelFromXP(xp);
  if (level >= MAX_LEVEL) return { level, stage: stageForLevel(level), cur: 0, need: 0, pct: 1, max: true };
  const a = xpForLevel(level), b = xpForLevel(level + 1);
  return { level, stage: stageForLevel(level), cur: Math.floor(xp - a), need: b - a, pct: (xp - a) / (b - a), max: false };
}

// De onde vem o XP (usado no Caderninho para explicar)
export const XP_SOURCES = [
  ['Carinho (clique)', '+1'],
  ['Comer ou tomar banho', '+3'],
  ['Pegar estrelas cadentes', '+4 e mais 1 por estrela'],
  ['Salto Estelar', '+1 a cada 40 pontos (até 80)'],
  ['Raio Fofo (batalha)', '+1 a cada 30 pontos (até 80)'],
  ['Estar bem cuidado (média acima de 55%)', '+1 por minuto, ou +1,5 acima de 80%'],
];

export const STATS = ['fome', 'energia', 'alegria', 'limpeza'];
export const STAT_INFO = {
  fome: { label: 'Barriga', color: '#ffb347', how: 'Cai com o tempo. Suba com Comer.' },
  energia: { label: 'Energia', color: '#ffd76a', how: 'Gasta brincando. Recupera dormindo (ele acorda sozinho quando enche).' },
  alegria: { label: 'Alegria', color: '#ff8cb4', how: 'Sobe com carinho, brincadeiras e o Salto Estelar.' },
  limpeza: { label: 'Limpeza', color: '#8fd3ff', how: 'Cai devagar. Abaixo de 40% ele fica com sujeirinhas. Banho de chuva resolve.' },
};

// Clima: os 4 tipos que o Nimbo entende (de dia e de noite)
export const WEATHER_INFO = {
  'sol': { day: ['☀️', 'Sol'], night: ['🌙', 'Céu limpo'] },
  'sol-nuvens': { day: ['⛅', 'Sol com nuvens'], night: ['🌙', 'Lua com nuvens'] },
  'nublado': { day: ['☁️', 'Nublado'], night: ['☁️', 'Nublado'] },
  'chuva': { day: ['🌧️', 'Chuva'], night: ['🌧️', 'Chuva'] },
};
export function weatherLabel(w) {
  if (!w || !w.kind) return null;
  const [icon, text] = WEATHER_INFO[w.kind][w.isDay ? 'day' : 'night'];
  const temp = Number.isFinite(w.temp) ? `${Math.round(w.temp)}°C` : '';
  return { icon, text, temp };
}
