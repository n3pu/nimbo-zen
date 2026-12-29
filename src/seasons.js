// Cores do Nimbo e temporadas de skins.
// Depois do nível 30 (máximo), o XP que ele ganha durante uma temporada vira
// "pontos da temporada", que desbloqueiam as skins dela em ordem.
// Cada temporada tem data de início e de fim; skins conquistadas ficam para sempre.

// ---------- cores ----------
// null = "cor da fase" (cada fase tem a sua cor padrão, em growth.js)
export const COLORS = [
  { id: null, name: 'Cor da fase', hex: null },
  { id: 'lilas', name: 'Lilás', hex: '#b5a6ff' },
  { id: 'ceu', name: 'Céu', hex: '#9fd6ff' },
  { id: 'menta', name: 'Menta', hex: '#9fe8c8' },
  { id: 'rosa', name: 'Rosinha', hex: '#ffb3d1' },
  { id: 'pessego', name: 'Pêssego', hex: '#ffc4a0' },
  { id: 'limao', name: 'Limãozinho', hex: '#f2e78a' },
  { id: 'algodao', name: 'Algodão', hex: '#eef0fb' },
  { id: 'tempestade', name: 'Tempestade', hex: '#8f8fc9' },
];
export const colorHex = (id, stageHex) => (COLORS.find(c => c.id === id) || {}).hex || stageHex;

// ---------- temporadas ----------
// Quantos pontos por dia uma pessoa que cuida com frequência junta, em média
// (o pet bem cuidado dá ~1 XP por minuto com o app aberto, mais os jogos).
// A última skin pede uns 85% da temporada nesse ritmo: dá para conquistar tudo,
// mas não na primeira semana.
const POINTS_PER_DAY = 350;
const TIER_STEPS = [0.12, 0.35, 0.6, 0.85];

export const SLOTS = { head: 'Cabeça', face: 'Rosto', body: 'Roupa', effect: 'Efeito' };

export const SEASONS = [
  {
    id: 'virada-2027',
    name: 'Virada Estelar',
    theme: 'Fim de ano: festa no céu para receber 2027.',
    start: '2026-12-15',
    end: '2027-01-15',
    rewards: [
      { id: 'oculos-festa', slot: 'face', name: 'Óculos de estrelinha', desc: 'Armação dourada em forma de estrela, para ver a virada brilhando.' },
      { id: 'gravatinha', slot: 'body', name: 'Gravatinha de gala', desc: 'Gravata-borboleta dourada para a festa da meia-noite.' },
      { id: 'chapeu-festa', slot: 'head', name: 'Chapéu de festa', desc: 'Cone listrado com pompom, no lugar do gorrinho de frio.' },
      { id: 'fogos', slot: 'effect', name: 'Fogos de artifício', desc: 'Fogos fofinhos estourando em volta dele o tempo todo.' },
    ],
  },
];

// início às 00:00 e fim às 23:59:59 do dia, no horário do computador
const dayStart = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const seasonStart = s => dayStart(s.start);
export const seasonEnd = s => dayStart(s.end) + 86400000 - 1;
export const seasonDays = s => Math.round((seasonEnd(s) + 1 - seasonStart(s)) / 86400000);

export function seasonTiers(s) {
  const total = seasonDays(s) * POINTS_PER_DAY;
  return s.rewards.map((r, i) => ({ ...r, points: Math.round((total * TIER_STEPS[i]) / 50) * 50 }));
}

export const activeSeason = (now = Date.now()) => SEASONS.find(s => now >= seasonStart(s) && now <= seasonEnd(s)) || null;
export const nextSeason = (now = Date.now()) =>
  SEASONS.filter(s => seasonStart(s) > now).sort((a, b) => seasonStart(a) - seasonStart(b))[0] || null;

export const allRewards = () => SEASONS.flatMap(s => s.rewards.map(r => ({ ...r, season: s.id, seasonName: s.name })));
export const rewardById = id => allRewards().find(r => r.id === id) || null;

// "faltam 12 dias", "termina hoje"
export function timeLeft(s, now = Date.now()) {
  const ms = seasonEnd(s) - now;
  if (ms <= 0) return 'encerrada';
  const d = Math.ceil(ms / 86400000);
  return d <= 1 ? 'termina hoje' : `faltam ${d} dias`;
}
export const fmtDay = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };

// skins que ele tem; no modo dev (npm run dev) todas contam como liberadas,
// só na memória: nada disso é gravado como conquista
export const ownedSkins = (pet, dev = false) => new Set(dev ? allRewards().map(r => r.id) : pet.skins || []);

// skins vestidas -> { head, face, body, effect } só com as que ele tem
export function equippedSkins(pet, dev = false) {
  const owned = ownedSkins(pet, dev);
  const out = {};
  for (const [slot, id] of Object.entries(pet.equip || {})) if (id && owned.has(id)) out[slot] = id;
  return out;
}
