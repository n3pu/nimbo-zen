// Nimbo: lógica do pet, roda de opções, minijogo e interação com a janela.
import { createNimbo, setBrightness, clampBrightness } from './nimbo3d.js';
import { STATS, STAT_INFO, progress, MAX_LEVEL, xpForLevel, weatherLabel } from './growth.js';
import { COLORS, colorHex, activeSeason, seasonTiers, equippedSkins, ownedSkins } from './seasons.js';

const api = window.nimbo || {
  // modo navegador (para testes fora do Electron)
  dragStart() {}, dragEnd() {}, captureMouse() {}, park() {}, unpark() {}, hide() {},
  openCaderno() {}, openJogo() {},
  cycleOpacity: async () => 1,
  getConfig: async () => ({ opacity: 1, shortcut: 'Ctrl+Alt+N', username: '' }),
  loadPet: async () => JSON.parse(localStorage.getItem('pet') || 'null'),
  savePet: d => localStorage.setItem('pet', JSON.stringify(d)),
  on() {},
};

const $ = s => document.querySelector(s);
const W = 300, H = 300, CX = 150, CY = 165;
const INK = '#2a1f47';

// ---------- ícones (SVG chapado com contorno) ----------
const S = inner =>
  `<svg viewBox="0 0 32 32" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
const STAR_PATH = 'M16 3.5l3.6 7.9 8.6.9-6.4 5.8 1.8 8.5L16 22.3l-7.6 4.3 1.8-8.5-6.4-5.8 8.6-.9z';
const ICON = {
  comer: S('<path d="M16 5C19 5 27 18 27 22.5 27 27 23.5 28 16 28S5 27 5 22.5C5 18 13 5 16 5Z" fill="#fff"/><rect x="11" y="19" width="10" height="9" rx="1.5" fill="#2f5e4e"/>'),
  brincar: S('<path d="M22 4l1.6 3.6 3.9.4-2.9 2.6.8 3.9L22 12.5l-3.4 2 .8-3.9-2.9-2.6 3.9-.4z" fill="#ffd76a"/><path d="M4 28l9-9M8 28l7-7M4 24l7-7" stroke-width="2"/>'),
  saltar: S(`<path d="${STAR_PATH}" fill="#ffd76a" transform="translate(4 9) scale(.75)"/><path d="M16 2v7M12.5 5.5 16 2l3.5 3.5" fill="none"/>`),
  batalha: S('<path d="M18 2 7 18h8l-3 12 13-17h-8z" fill="#ffd76a"/>'),
  dormir: S('<path d="M20 4.5A11.5 11.5 0 1 0 27.5 21 9.5 9.5 0 0 1 20 4.5Z" fill="#ffd76a"/>'),
  acordar: S('<circle cx="16" cy="16" r="6.5" fill="#ffb347"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8"/>'),
  banho: S('<path d="M8 18a5 5 0 0 1 1.5-9.6 7 7 0 0 1 13.3 1.2A4.3 4.3 0 0 1 23 18Z" fill="#dff1ff"/><path d="M10 22l-1.5 4M16 22l-1.5 4M22 22l-1.5 4" stroke="#4aa8e8"/>'),
  caderno: S('<path d="M7 5h15a3 3 0 0 1 3 3v19H10a3 3 0 0 1-3-3Z" fill="#ffd1e0"/><path d="M7 24a3 3 0 0 1 3-3h15" fill="none"/><path d="M12 10h8M12 14h6" />'),
  opacidade: S('<circle cx="16" cy="16" r="11" fill="#fff"/><path d="M16 5a11 11 0 0 1 0 22Z" fill="#a88cff"/>'),
  esconder: S('<path d="M5 14q11 10 22 0" fill="none"/><path d="M9 18.5l-2 3M16 20.5v3.5M23 18.5l2 3"/>'),
};
const SPRITE = {
  heart: S('<path d="M16 27C6 20.5 3 14.5 6 9.5c3-4.5 8-3.5 10 .5 2-4 7-5 10-.5 3 5 0 11-10 17.5Z" fill="#ff8cb4"/>'),
  star: S(`<path d="${STAR_PATH}" fill="#ffd76a"/>`),
  drop: S('<path d="M16 4c4 7 8 11 8 16a8 8 0 0 1-16 0c0-5 4-9 8-16Z" fill="#8fd3ff"/>'),
  bubble: S('<circle cx="16" cy="16" r="10" fill="#eaf6ff"/><path d="M11.5 12.5a5 5 0 0 1 4-3" stroke="#fff" stroke-width="2.5"/>'),
  sparkle: S('<path d="M16 3c1.5 8 5 11.5 13 13-8 1.5-11.5 5-13 13-1.5-8-5-11.5-13-13 8-1.5 11.5-5 13-13Z" fill="#fff6c2"/>'),
  onigiri: ICON.comer,
  morango: S('<path d="M7 13c0-3 4-4 9-4s9 1 9 4c0 7-5 15-9 15s-9-8-9-15Z" fill="#ff6b81"/><path d="M11 9l2-4 3 3 3-3 2 4" fill="#7ad19a"/>'),
  biscoito: S('<circle cx="16" cy="16" r="11" fill="#e8b67a"/><circle cx="12" cy="13" r="1.6" fill="#6b4226" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="#6b4226" stroke="none"/><circle cx="18" cy="20" r="1.7" fill="#6b4226" stroke="none"/><circle cx="12" cy="20" r="1.2" fill="#6b4226" stroke="none"/>'),
  gota: S('<path d="M16 4c4 7 8 11 8 16a8 8 0 0 1-16 0c0-5 4-9 8-16Z" fill="#8fd3ff"/>'),
};

// ---------- estado do pet ----------
const DECAY = { fome: 1.1, energia: 0.45, alegria: 0.9, limpeza: 0.45 };
const fresh = () => ({
  name: 'Nimbo', owner: '', fome: 80, energia: 90, alegria: 80, limpeza: 100,
  xp: 0, sleeping: false, born: Date.now(), last: Date.now(),
  best: 0, scores: [], battles: [], cares: 0, meals: 0, baths: 0, jumps: 0, fights: 0,
  color: null, askedColor: false, skins: [], equip: {}, seasons: {}, brightness: 1,
});
let pet = fresh();
let nimbo;
let busy = false;
let gameOpen = false;
let lastSpeech = 0;
let visible = { l: 0, t: 0, r: W, b: H };
let suggestedName = '';
let wx = null;          // clima atual vindo do processo principal
let lastWxKey = null;

const clamp = v => Math.max(0, Math.min(100, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const avgStat = () => STATS.reduce((a, s) => a + pet[s], 0) / STATS.length;
const who = () => pet.owner || 'você';

function tick(minutes, offline = false) {
  const k = offline ? 0.5 : 1;
  if (pet.sleeping) {
    pet.energia = clamp(pet.energia + 7 * minutes);   // de vazio a cheio em ~15 min
    pet.fome = clamp(pet.fome - DECAY.fome * 0.5 * minutes * k);
    pet.limpeza = clamp(pet.limpeza - DECAY.limpeza * 0.3 * minutes * k);
    if (pet.energia >= 100 && !offline) { pet.sleeping = false; say(`Dormi bem! Bom dia, ${who()}!`, true); }
  } else if (!gameOpen) {
    const night = wx && !wx.isDay;
    const sunny = wx && wx.isDay && (wx.kind === 'sol' || wx.kind === 'sol-nuvens');
    for (const s of STATS) {
      let d = DECAY[s];
      if (s === 'alegria' && sunny) d *= 0.7;          // dia de sol anima
      if (s === 'energia' && night) d *= 1.2;          // de noite dá sono
      pet[s] = clamp(pet[s] - d * minutes * k);
    }
    // chuva lá fora: a nuvem toma banho sozinha
    if (wx && wx.kind === 'chuva' && !offline) pet.limpeza = clamp(pet.limpeza + 0.6 * minutes);
  }
  const avg = avgStat();
  if (avg > 55) gainXP(minutes * (avg > 80 ? 1.5 : 1));
}

function gainXP(n) {
  const before = progress(pet.xp);
  const xpBefore = pet.xp;
  pet.xp += n;
  seasonGain(xpBefore);
  const after = progress(pet.xp);
  if (after.level > before.level) {
    burst('sparkle', 5);
    nimbo.hop(); nimbo.wiggle();
    if (after.stage.id > before.stage.id) {
      say(`Olha, ${who()}! Virei ${after.stage.name}! ${after.stage.look}.`, true);
    } else if (after.level === MAX_LEVEL) {
      const s = activeSeason();
      say(s ? `Nível máximo! Agora cada XP vira ponto da temporada ${s.name}!` : 'Nível máximo! Obrigado por cuidar de mim!', true);
    } else {
      say(`Subi para o nível ${after.level}!`, true);
    }
  }
}

// ---------- fala ----------
// ---------- temporada: depois do nível 30, o XP vira ponto e libera skins ----------
function seasonGain(xpBefore) {
  const s = activeSeason();
  if (!s) return;
  const cap = xpForLevel(MAX_LEVEL);
  const gained = pet.xp - Math.max(xpBefore, cap);
  if (gained <= 0) return;
  pet.seasons = pet.seasons || {};
  pet.seasons[s.id] = (pet.seasons[s.id] || 0) + gained;
  unlockSkins(s, true);
}
function unlockSkins(s, announce) {
  const pts = (pet.seasons && pet.seasons[s.id]) || 0;
  pet.skins = pet.skins || [];
  for (const r of seasonTiers(s)) {
    if (pts < r.points || pet.skins.includes(r.id)) continue;
    pet.skins.push(r.id);   // fica no guarda-roupa; vestir ou não é escolha de quem cuida
    if (announce) {
      burst('star', 6); nimbo.hop();
      say(`Ganhei: ${r.name}! Dá pra vestir no Caderninho, aba Temporada. ✨`, true);
    }
  }
}

// cor do pet: a escolhida pelo dono ou a da fase; triste, ela fica acinzentada
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = sh => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}
let firstPaint = false;
let DEV = false;   // npm run dev: todas as skins liberadas para teste (só na memória)
const petHex = () => colorHex(pet.color, progress(pet.xp).stage.color);

function placeAbove(b) {
  const w = b.offsetWidth, h = b.offsetHeight;
  const petTop = CY - 66, petBottom = CY + 60;
  const fitsAbove = petTop - h - 10 >= visible.t + 2;
  const fitsBelow = petBottom + 10 + h <= visible.b - 2;
  const below = !fitsAbove && fitsBelow;
  // sem espaço nem em cima nem embaixo: cobre um pouquinho a cabeça, mas fica visível
  const top = fitsAbove ? petTop - h - 10 : below ? petBottom + 10 : Math.max(visible.t + 2, 2);
  b.classList.toggle('notail', !fitsAbove && !fitsBelow);
  const left = Math.min(Math.max(CX - w / 2, visible.l + 4), visible.r - w - 4);
  b.style.left = `${left}px`;
  b.style.top = `${top}px`;
  b.classList.toggle('below', below);
  b.style.setProperty('--tail', `${Math.min(Math.max(CX - left, 14), w - 14)}px`);
}
// opts.dream: balão de pensamento (sonho); opts.sleepOk: pode falar mesmo dormindo
function say(text, force = false, opts = {}) {
  const now = Date.now();
  if (pet.sleeping && !opts.dream && !opts.sleepOk) return;   // dormindo, não conversa
  if (!force && now - lastSpeech < 9000) return;
  if (wheelOpen || asking) return;
  lastSpeech = now;
  const b = $('#bubble');
  b.textContent = text;
  b.classList.toggle('dream', !!opts.dream);
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  placeAbove(b);
  clearTimeout(say.t);
  say.t = setTimeout(() => b.classList.add('hidden'), Math.max(3300, text.length * 70));
}
const hideBubble = () => $('#bubble').classList.add('hidden');

function needsLine() {
  if (pet.sleeping) return null;
  if (pet.fome < 25) return pick([`${who()}, tô com fominha…`, 'Um lanchinho?', 'Minha barriga roncou!']);
  if (pet.energia < 20) return pick(['Ufa… tô cansadinho', 'Ofa, ofa… preciso de uma soneca', 'Bocejo…']);
  if (pet.limpeza < 30) return pick(['Preciso de um banho de chuva!', 'Tô meio encardido…']);
  if (pet.alegria < 30) return pick([`Brinca comigo, ${who()}?`, 'Tô entediado…']);
  return null;
}
function weatherLine() {
  if (!wx) return null;
  const t = Number.isFinite(wx.temp) ? Math.round(wx.temp) : null;
  if (t !== null && t >= 31) return pick([`Que calor! ${t}°C… tô derretendo`, 'Calor demais, bebe água!']);
  if (t !== null && t <= 15) return pick([`Brrr, ${t}°C! Ainda bem que tenho gorrinho`, 'Que friozinho gostoso pra ficar quietinho']);
  if (!wx.isDay && pet.energia < 60) return pick(['Já é noite… tô ficando com soninho', 'A lua tá bonita hoje']);
  if (wx.kind === 'chuva') return pick(['Tá chovendo! Meus primos estão trabalhando', 'Chuva lá fora, banho grátis!']);
  if (wx.kind === 'nublado') return pick(['Céu cheio de nuvens… será que conheço alguma?', 'Dia nublado, dia de preguiça']);
  if (wx.kind === 'sol' && wx.isDay) return pick(['Que sol bonito!', 'Dia de sol me deixa feliz']);
  return null;
}
// sonhos: aparecem num balão de pensamento enquanto ele dorme
function dreamLine() {
  const d = [
    'sonhando que voa por cima do arco-íris…', 'sonhando com um mar de algodão-doce…',
    'sonhando que pula de estrela em estrela…', 'sonhando que vira a maior nuvem do céu…',
    'sonhando com uma chuvinha de morango…', 'sonhando que conta carneirinhos de nuvem…',
    `sonhando com ${who()}…`, 'sonhando que a lua sorriu pra ele…',
  ];
  if (pet.fome < 40) d.push('sonhando com um banquete de gotinhas…');
  if (pet.scores && pet.scores.length) d.push(`sonhando que bate o recorde de ${pet.scores[0].score} pontos…`);
  if (wx && wx.kind === 'chuva') d.push('sonhando ao som da chuva…');
  if (wx && !wx.isDay) d.push('sonhando entre as estrelas da noite…');
  return `💭 ${pick(d)}`;
}
function dream(force = false) { say(dreamLine(), force, { dream: true }); }
const idleLines = () => [
  'Que dia bom pra flutuar', `Psiu, ${who()}, faz carinho em mim`, 'Hoje eu vi um avião!',
  `Você tá indo bem, ${who()}!`, 'Bebeu água hoje?', 'Já se alongou um pouquinho?',
  'Nuvens também sonham, sabia?', 'Vamos saltar nas estrelas?',
  `Gosto quando ${who()} tá por perto`,
];

// ---------- perguntas (nome de quem cuida e cidade) ----------
let asking = null;   // { onAnswer, fallback }
function ask(question, { value = '', placeholder = '', fallback = '', colors = false, onAnswer }) {
  asking = { onAnswer, fallback, colors };
  hideBubble();
  const box = $('#ask');
  $('#ask-q').textContent = question;
  $('#ask-form').classList.toggle('hidden', colors);
  $('#ask-colors').classList.toggle('hidden', !colors);
  const input = $('#ask-in');
  input.value = value;
  input.placeholder = placeholder;
  box.classList.remove('hidden');
  api.park();
  // a janela entra inteira na tela; depois disso, todo o quadrado está visível
  visible = { l: 0, t: 0, r: W, b: H };
  placeAbove(box);
  updateCapture(true);
  if (!colors) setTimeout(() => input.focus(), 50);
}
function finishAsk(answer) {
  const a = asking;
  asking = null;
  if (a && a.colors && answer === '') render();   // desfaz a prévia
  $('#ask').classList.add('hidden');
  api.unpark();
  updateCapture();
  if (a) a.onAnswer(answer);
}
function setupAsk() {
  $('#ask-form').addEventListener('submit', e => {
    e.preventDefault();
    finishAsk($('#ask-in').value.trim() || (asking && asking.fallback) || '');
  });
  $('#ask-skip').addEventListener('click', () => finishAsk(''));
  $('#ask-in').addEventListener('keydown', e => { if (e.key === 'Escape') finishAsk(''); });
  // paleta de cores: clicar mostra a prévia no pet; "Essa!" confirma
  const row = $('#ask-swatches');
  let picked;
  COLORS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw' + (c.id ? '' : ' stage');
    b.title = c.name;
    if (c.hex) b.style.background = c.hex;
    b.addEventListener('click', () => {
      picked = c.id;
      row.querySelectorAll('.sw').forEach(x => x.classList.toggle('on', x === b));
      nimbo.setColor(colorHex(c.id, progress(pet.xp).stage.color));
      nimbo.squish(0.1);
    });
    row.appendChild(b);
  });
  $('#ask-color-ok').addEventListener('click', () => finishAsk(picked === undefined ? (pet.color ?? null) : picked));
}

function askColor(then) {
  if (asking || wheelOpen || busy) { setTimeout(() => askColor(then), 4000); return; }
  pet.askedColor = true;
  save();
  ask('De que cor você quer que eu seja? Clica para experimentar!', {
    colors: true,
    onAnswer(id) {
      if (id !== '') {
        pet.color = id;
        const c = COLORS.find(x => x.id === id);
        nimbo.hop(); burst('sparkle', 3);
        say(id ? `${c.name}! Fiquei lindo, né?` : 'Vou mudando de cor conforme eu cresço!', true);
      } else {
        say('Tudo bem! Dá pra trocar no Caderninho, no Perfil.', true);
      }
      render(); save();
      if (then) setTimeout(then, 3200);
    },
  });
}

function askOwner() {
  ask('Oi! Eu sou o Nimbo. Qual é o seu nome?', {
    value: pet.owner || '', placeholder: suggestedName || 'Seu nome', fallback: suggestedName,
    onAnswer(name) {
      name = name.slice(0, 20);
      if (name) {
        pet.owner = name;
        save();
        nimbo.hop(); burst('heart', 3);
        say(`Prazer, ${name}! Vou lembrar de você.`, true);
      } else if (!pet.owner) {
        say('Tudo bem, depois você me conta.', true);
      }
      const city = () => { if (!pet.askedCity && !(wx && wx.location)) askCity(); };
      setTimeout(() => (pet.askedColor ? city() : askColor(city)), 3000);
    },
  });
}

function askCity() {
  if (asking || wheelOpen || busy) { setTimeout(askCity, 4000); return; }
  pet.askedCity = true;
  save();
  ask(`${pet.owner ? pet.owner + ', em' : 'Em'} que cidade você está? Assim eu acompanho o dia, a noite e o clima daí.`, {
    placeholder: 'Ex.: Fortaleza',
    async onAnswer(city) {
      if (!city) { say('Tudo bem! Dá pra escolher depois no Caderninho, aba Clima.', true); return; }
      say('Deixa eu olhar o céu daí…', true);
      const found = await api.geocode(city);
      if (!Array.isArray(found) || !found.length) {
        say(found && found.error ? 'Não consegui olhar o céu agora (sem internet?). Tenta no Caderninho, aba Clima.'
          : `Não achei "${city}". Tenta no Caderninho, aba Clima.`, true);
        return;
      }
      // prefere resultados do Brasil quando houver
      const loc = found.find(r => r.cc === 'BR') || found[0];
      const w = await api.setLocation(loc);
      onWeather(w, true);
      const lb = weatherLabel(w);
      say(`Achei ${loc.name}${loc.admin ? ` (${loc.admin})` : ''}! ${lb ? `Agora: ${lb.icon} ${lb.text}, ${lb.temp}.` : ''}`, true);
    },
  });
}

// ---------- clima ----------
// dica ao passar o mouse no desenho do clima: temperatura e local
function weatherTip(at) {
  const tip = $('#wx-tip');
  const lb = weatherLabel(wx);
  if (!at || !lb) { tip.classList.add('hidden'); return; }
  const loc = wx.location;
  tip.innerHTML = '';
  const t = document.createElement('b');
  t.textContent = lb.temp ? `${lb.icon} ${lb.temp}` : lb.icon;
  const s = document.createElement('span');
  s.textContent = loc ? `${loc.name}${loc.admin ? `, ${loc.admin}` : ''}` : lb.text;
  const k = document.createElement('small');
  k.textContent = lb.text;
  tip.append(t, s, k);
  tip.classList.remove('hidden');
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const x = Math.max(visible.l + 4, Math.min(at.x - w / 2, visible.r - w - 4));
  const below = at.y - 30 - h < visible.t + 4;
  tip.style.left = `${x}px`;
  tip.style.top = `${below ? at.y + 28 : at.y - 28 - h}px`;
}

function onWeather(w, quiet = false) {
  wx = w;
  nimbo.setWeather({ kind: w.kind, isDay: w.isDay });
  const t = Number.isFinite(w.temp) ? w.temp : null;
  nimbo.setOutfit({ cold: t !== null && t <= 16, hot: t !== null && t >= 31 });
  const key = `${w.kind}|${w.isDay}`;
  if (!quiet && lastWxKey && key !== lastWxKey && w.kind) {
    const lb = weatherLabel(w);
    if (lastWxKey.split('|')[1] !== String(w.isDay)) say(w.isDay ? 'Amanheceu! Bom dia!' : 'Anoiteceu… olha a lua!', true);
    else if (lb) say(`O tempo mudou: ${lb.icon} ${lb.text.toLowerCase()}!`, true);
  }
  lastWxKey = key;
  if (wheelOpen) refreshWheel();
}

// ---------- efeitos ----------
function sprite(name, cls, x, y, extra = {}) {
  const el = document.createElement('div');
  el.className = `sprite ${cls}`;
  el.innerHTML = SPRITE[name];
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  Object.entries(extra).forEach(([k, v]) => el.style.setProperty(k, v));
  $('#fx').appendChild(el);
  return el;
}
function burst(name, n = 2) {
  if (name === 'star') { nimbo.burstStars(n); return; }
  for (let i = 0; i < n; i++) {
    const el = sprite(name, 'float', CX - 11 + (Math.random() - 0.5) * 70, CY - 50 + Math.random() * 20,
      { '--dx': `${(Math.random() - 0.5) * 30}px` });
    el.style.animationDelay = `${i * 0.11}s`;
    setTimeout(() => el.remove(), 1300 + i * 110);
  }
}

// ---------- ações ----------
const SNACKS = [
  { s: 'onigiri', fome: 28, txt: 'Nham! Bolinho de arroz!' },
  { s: 'morango', fome: 18, alegria: 6, txt: 'Morango! Meu favorito!' },
  { s: 'gota', fome: 12, limpeza: 4, txt: 'Gota de orvalho, refrescante!' },
  { s: 'biscoito', fome: 22, alegria: 4, txt: `Biscoito! Valeu, ${who()}!` },
];
const asleep = () => { nimbo.squish(0.06); dream(true); };

const ACTIONS = {
  comer() {
    if (pet.sleeping) return asleep();
    if (pet.fome > 92) return say('Tô cheinho, obrigado!', true);
    const s = pick(SNACKS);
    nimbo.flashMouth('wow', 700);
    const el = sprite(s.s, 'snack', CX - 13, CY - 8);
    setTimeout(() => {
      el.remove();
      pet.fome = clamp(pet.fome + s.fome);
      if (s.alegria) pet.alegria = clamp(pet.alegria + s.alegria);
      if (s.limpeza) pet.limpeza = clamp(pet.limpeza + s.limpeza);
      pet.meals++;
      gainXP(3);
      nimbo.squish(0.22); nimbo.flashMouth('happy');
      say(s.txt, true); render(); save();
    }, 650);
  },
  dormir() {
    pet.sleeping = !pet.sleeping;
    say(pet.sleeping ? `Boa noite, ${who()}…` : 'Acordei! Bom dia!', true, { sleepOk: true });
    if (!pet.sleeping) nimbo.hop();
    render(); save();
  },
  banho() {
    if (pet.sleeping) return asleep();
    for (let i = 0; i < 28; i++) {
      const d = sprite('drop', 'drop', CX - 70 + Math.random() * 140, CY - 95);
      d.style.animationDelay = `${Math.random() * 0.9}s`;
      setTimeout(() => d.remove(), 1800);
    }
    nimbo.flashMouth('wow', 1000);
    setTimeout(() => {
      pet.limpeza = 100;
      pet.alegria = clamp(pet.alegria + 5);
      pet.baths++;
      gainXP(3);
      nimbo.wiggle(); burst('bubble', 4);
      say('Que banho gostoso!', true); render(); save();
    }, 1000);
  },
  brincar() {
    if (pet.sleeping) return asleep();
    if (pet.energia < 12) { api.unpark(); return say('Tô cansado demais pra brincar…', true); }
    startGame();
  },
  saltar() {
    if (pet.sleeping) return asleep();
    if (pet.energia < 15) return say('Sem energia pra saltar… me deixa dormir um pouco?', true);
    if (gameOpen) return api.openJogo();
    gameOpen = true;
    api.openJogo();
    say(`Vamos lá, ${who()}! Me leva até as estrelas!`, true);
  },
  batalha() {
    if (pet.sleeping) return asleep();
    if (pet.energia < 15) return say('Sem energia pra batalhar… me deixa dormir um pouco?', true);
    if (gameOpen) return api.openBatalha();
    gameOpen = true;
    api.openBatalha();
    say(pick([`Raio na mão! Bora, ${who()}!`, 'Asteroides, cuidado comigo!']), true);
  },
  caderno() { api.openCaderno(); },
  async opacidade() {
    const v = await api.cycleOpacity();
    $('#wheel-label').textContent = `Opacidade ${Math.round(v * 100)}%`;
  },
  esconder() { api.hide(); },
};

function carinho() {
  if (pet.sleeping) { nimbo.squish(0.08); dream(); return; }
  pet.alegria = clamp(pet.alegria + 6);
  pet.cares++;
  gainXP(1);
  nimbo.squish(); nimbo.flashMouth('happy');
  burst('heart', 2);
  say(pick(['Hihi, cócegas!', 'Ai que gostoso!', 'Mais, mais!', `${who()}, você é demais!`]));
  render(); save();
}

// ---------- roda de opções ----------
let wheelOpen = false;
const WHEEL = [
  { id: 'comer', label: 'Comer' },
  { id: 'brincar', label: 'Pegar estrelas cadentes' },
  { id: 'saltar', label: 'Salto Estelar (jogo)' },
  { id: 'batalha', label: 'Raio Fofo (batalha)' },
  { id: 'dormir', label: () => (pet.sleeping ? 'Acordar' : 'Dormir'), icon: () => (pet.sleeping ? 'acordar' : 'dormir') },
  { id: 'banho', label: 'Banho de chuva' },
  { id: 'caderno', label: 'Caderninho do Nimbo' },
  { id: 'opacidade', label: 'Opacidade' },
  { id: 'esconder', label: 'Esconder na bandeja' },
];
const R_BTN = 102, R_RING = 74;

function buildWheel() {
  const wheel = $('#wheel');
  WHEEL.forEach((item, i) => {
    const a = (-90 + i * (360 / WHEEL.length)) * Math.PI / 180;
    const b = document.createElement('button');
    b.className = 'wbtn';
    b.dataset.id = item.id;
    b.style.left = `${CX}px`; b.style.top = `${CY}px`;
    b.style.setProperty('--tx', `${Math.cos(a) * R_BTN}px`);
    b.style.setProperty('--ty', `${Math.sin(a) * R_BTN}px`);
    b.style.setProperty('--i', i);
    b.addEventListener('mouseenter', () => { $('#wheel-label').textContent = typeof item.label === 'function' ? item.label() : item.label; });
    b.addEventListener('mouseleave', () => { $('#wheel-label').textContent = statusLine(); });
    b.addEventListener('click', async e => {
      e.stopPropagation();
      // o minijogo continua com a janela inteira dentro da tela
      if (item.id !== 'opacidade') closeWheel(item.id === 'brincar' && !pet.sleeping);
      await ACTIONS[item.id]();
    });
    wheel.appendChild(b);
  });
  wheel.addEventListener('pointerdown', e => { if (e.target === wheel || e.target.id === 'rings') closeWheel(); });
  wheel.addEventListener('contextmenu', e => { e.preventDefault(); closeWheel(); });
  $('#wheel-label').addEventListener('click', () => { closeWheel(); api.openCaderno('perfil'); });
}

function arcPath(r, a0, a1) {
  const p = a => [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
function drawRings() {
  const svg = $('#rings');
  const seg = (Math.PI * 2) / STATS.length, gap = 0.22;
  const pr = progress(pet.xp);
  // anel fino de XP por dentro + 4 arcos de atributos
  const xpR = R_RING - 9;
  const xpLen = 2 * Math.PI * xpR;
  let html = `<circle class="xp-track" cx="${CX}" cy="${CY}" r="${xpR}"/>
    <circle class="xp-val" cx="${CX}" cy="${CY}" r="${xpR}" stroke-dasharray="${(xpLen * pr.pct).toFixed(1)} 999"
      transform="rotate(-90 ${CX} ${CY})"/>`;
  html += STATS.map((s, i) => {
    const a0 = -Math.PI / 2 - seg / 2 + i * seg + gap / 2;
    const a1 = a0 + seg - gap;
    const len = R_RING * (a1 - a0);
    const v = pet[s] / 100;
    const color = pet[s] < 25 ? '#ff6b81' : STAT_INFO[s].color;
    const d = arcPath(R_RING, a0, a1);
    return `<path class="track" d="${d}"/>
      <path class="val" d="${d}" stroke="${color}" stroke-dasharray="${(len * v).toFixed(1)} 999"/>
      <path class="hit" d="${d}" data-stat="${s}"/>`;
  }).join('');
  svg.innerHTML = html;
  svg.querySelectorAll('.hit').forEach(h => {
    h.addEventListener('mouseenter', () => {
      const s = h.dataset.stat;
      $('#wheel-label').textContent = `${STAT_INFO[s].label}: ${Math.round(pet[s])}%`;
    });
    h.addEventListener('mouseleave', () => { $('#wheel-label').textContent = statusLine(); });
  });
}
function statusLine() {
  const p = progress(pet.xp);
  const lb = weatherLabel(wx);
  return `${pet.name} · Nível ${p.level} · ${p.stage.name}${lb ? ` · ${lb.icon} ${lb.temp}` : ''}`;
}

function refreshWheel() {
  document.querySelectorAll('.wbtn').forEach(b => {
    const item = WHEEL.find(w => w.id === b.dataset.id);
    const icon = item.icon ? item.icon() : item.id;
    if (b.dataset.icon !== icon) { b.innerHTML = ICON[icon]; b.dataset.icon = icon; }
    b.disabled = busy && item.id !== 'esconder';
  });
  drawRings();
}

function openWheel() {
  if (busy || asking) return;
  wheelOpen = true;
  hideBubble();
  api.park();
  refreshWheel();
  $('#wheel-label').textContent = statusLine();
  const w = $('#wheel');
  w.classList.remove('hidden');
  w.classList.add('closed');
  void w.offsetWidth;
  w.classList.remove('closed');
  nimbo.flashMouth('wow', 400);
  updateCapture(true);
}
function closeWheel(keepParked = false) {
  if (!wheelOpen) return;
  wheelOpen = false;
  const w = $('#wheel');
  w.classList.add('closed');
  setTimeout(() => { if (!wheelOpen) w.classList.add('hidden'); }, 220);
  if (!busy && !keepParked) api.unpark();
  updateCapture();
}

// ---------- minijogo rápido: pegar estrelas cadentes ----------
function startGame() {
  busy = true;
  api.park();
  refreshWheel();
  let score = 0, left = 12;
  const hud = $('#game-hud');
  const showHud = () => { hud.textContent = `★ ${score}   ·   ${left}s`; };
  hud.classList.remove('hidden'); showHud();
  say('Pegue as estrelas cadentes!', true);
  updateCapture(true);

  // estrelas em 3D caindo; o clique procura a estrela mais perto
  const onCatch = e => {
    const st = nimbo.catchAt(e.clientX, e.clientY);
    if (!st) return;
    e.stopPropagation();
    score += st.gold ? 3 : 1;
    showHud();
    nimbo.flashMouth('wow', 250);
  };
  window.addEventListener('pointerdown', onCatch, true);
  const spawn = setInterval(() => {
    nimbo.spawnFalling(20 + Math.random() * (W - 40), 1.8 + Math.random() * 1.5, Math.random() < 0.15);
  }, 450);

  const clock = setInterval(() => {
    left--; showHud();
    if (left > 0) return;
    clearInterval(clock); clearInterval(spawn);
    window.removeEventListener('pointerdown', onCatch, true);
    nimbo.clearStars();
    hud.classList.add('hidden');
    pet.alegria = clamp(pet.alegria + 8 + score * 2);
    pet.energia = clamp(pet.energia - 7);
    pet.fome = clamp(pet.fome - 4);
    busy = false;
    gainXP(4 + score);
    const record = score > (pet.best || 0);
    pet.best = Math.max(pet.best || 0, score);
    nimbo.hop();
    burst('star', Math.min(5, 1 + Math.floor(score / 4)));
    say(record ? `Recorde! ${score} estrelas!` : `Pegamos ${score} estrelas!`, true);
    render(); save();
    api.unpark();
    updateCapture();
  }, 1000);
}

// ---------- resultado do Salto Estelar ----------
function onGameResult(data) {
  if (data.mode === 'batalha') return onBattleResult(data);
  const { score, stars, height } = data;
  const prevBest = pet.scores.length ? pet.scores[0].score : 0;
  pet.scores.push({ score, stars, height, date: Date.now(), owner: pet.owner || '' });
  pet.scores.sort((a, b) => b.score - a.score);
  pet.scores = pet.scores.slice(0, 10);
  pet.jumps++;
  pet.alegria = clamp(pet.alegria + Math.min(30, 6 + stars));
  pet.energia = clamp(pet.energia - 8);
  pet.fome = clamp(pet.fome - 6);
  gainXP(Math.min(80, Math.floor(score / 40)));
  nimbo.hop();
  if (score > prevBest && score > 0) {
    burst('star', 5);
    say(`Recorde novo! ${score} pontos! ${who()}, você é incrível!`, true);
  } else {
    say(pick([`Subimos ${height} metros!`, `${score} pontos! Bora de novo?`, 'Que vista lá de cima!']), true);
  }
  render(); save();
}

// ---------- resultado do Raio Fofo ----------
function onBattleResult({ score, hits, meters }) {
  pet.battles = pet.battles || [];
  const prevBest = pet.battles.length ? pet.battles[0].score : 0;
  pet.battles.push({ score, hits, meters, date: Date.now(), owner: pet.owner || '' });
  pet.battles.sort((a, b) => b.score - a.score);
  pet.battles = pet.battles.slice(0, 10);
  pet.fights = (pet.fights || 0) + 1;
  pet.alegria = clamp(pet.alegria + Math.min(30, 6 + hits));
  pet.energia = clamp(pet.energia - 8);
  pet.fome = clamp(pet.fome - 6);
  gainXP(Math.min(80, Math.floor(score / 30)));
  nimbo.hop();
  if (score > prevBest && score > 0) {
    burst('star', 5);
    say(`Recorde de batalha! ${score} pontos! ⚡`, true);
  } else {
    say(pick([`Derrubei ${hits} asteroides!`, `${meters} metros de céu! Bora de novo?`, 'Ufa, que batalha!']), true);
  }
  render(); save();
}

// ---------- desenho ----------
function render() {
  const p = progress(pet.xp);
  nimbo.setStage(p.stage.id, p.stage.scale);
  nimbo.setSleeping(pet.sleeping);
  nimbo.setDirty(pet.limpeza < 40);
  // cansado: ofegante (não triste). Triste só quando a alegria está baixa.
  const tired = pet.energia < 25;
  const sad = pet.alegria < 30;
  nimbo.setColor(sad ? mixHex(petHex(), '#a59fc0', 0.7) : petHex(), !firstPaint);   // ao abrir, já na cor certa
  firstPaint = true;
  nimbo.setSkins(equippedSkins(pet, DEV));
  setBrightness(pet.brightness ?? 1);
  nimbo.setMood(tired ? 'tired' : sad ? 'sad' : pet.alegria >= 60 ? 'happy' : 'ok');
  document.body.classList.toggle('sleeping', pet.sleeping);
  if (wheelOpen) refreshWheel();
}

let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { pet.last = Date.now(); api.savePet(pet); }, 300);
}

// ---------- mouse: só o pet (ou a roda/jogo) segura o clique ----------
let captured = false;
let overPet = false;
let down = null;

function updateCapture(force) {
  const want = force === true || wheelOpen || busy || !!asking || !!down || overPet;
  if (want !== captured) { captured = want; api.captureMouse(want); }
}

function setupMouse() {
  const canvas = $('#scene');
  window.addEventListener('mousemove', e => {
    if (down) return;
    nimbo.lookAt(e.clientX, e.clientY);
    const over = nimbo.hit(e.clientX, e.clientY);
    weatherTip(!over && !wheelOpen && !asking ? nimbo.hitWeather(e.clientX, e.clientY) : null);
    if (over !== overPet) {
      overPet = over;
      document.body.classList.toggle('over-pet', over);
    }
    updateCapture();
  });
  document.addEventListener('mouseleave', () => {
    weatherTip(null);
    if (down) return;
    overPet = false;
    document.body.classList.remove('over-pet');
    nimbo.lookHome();
    updateCapture();
  });

  canvas.addEventListener('pointerdown', e => {
    if (busy) return;
    if (!nimbo.hit(e.clientX, e.clientY)) { if (wheelOpen) closeWheel(); return; }
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    down = { x: e.clientX, y: e.clientY, dragging: false };
  });
  canvas.addEventListener('pointermove', e => {
    if (!down || down.dragging) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) {
      down.dragging = true;
      closeWheel();
      hideBubble();
      document.body.classList.add('dragging');
      nimbo.squish(-0.1);
      api.dragStart(down.x, down.y);
    }
  });
  const end = e => {
    if (!down) return;
    const d = down;
    down = null;
    if (d.dragging) {
      api.dragEnd();
      document.body.classList.remove('dragging');
      nimbo.squish(0.2);
    } else if (e.type === 'pointerup') {
      if (wheelOpen) closeWheel(); else if (!asking) carinho();
    }
    updateCapture();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);

  window.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (busy || asking) return;
    if (wheelOpen) return closeWheel();
    if (nimbo.hit(e.clientX, e.clientY)) openWheel();
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') closeWheel(); });
}

const SNAP_LINES = {
  'top-left': 'Cantinho de cima, gostei!', 'top-right': 'Daqui de cima eu vejo tudo!',
  'bottom-left': 'Cantinho aconchegante', 'bottom-right': 'Meu lugar favorito!',
  left: 'Encostei na parede!', right: 'Grudadinho na borda!',
  top: 'Lá no alto!', bottom: 'Pousei aqui embaixo.',
};

// ---------- início ----------
async function init() {
  nimbo = createNimbo($('#scene'), { width: W, height: H, center: [CX, CY] });
  const [saved, cfg, w0] = await Promise.all([api.loadPet(), api.getConfig(), api.getWeather ? api.getWeather() : null]);
  DEV = !!cfg.dev;
  suggestedName = (cfg.username || '').replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim();
  let greet = null;
  if (saved) {
    pet = { ...fresh(), ...saved };
    const s = activeSeason();
    if (s) unlockSkins(s, false);   // pontos que já bastavam para uma skin
    const away = Math.min((Date.now() - (pet.last || Date.now())) / 60000, 8 * 60);
    if (away > 1) tick(away, true);
    if (away > 30 && !pet.sleeping) greet = `Que saudade, ${who()}! Voltou!`;
  }
  buildWheel();
  setupMouse();
  setupAsk();
  if (w0) onWeather(w0, true);
  render(); save();
  if (!pet.owner) {
    setTimeout(askOwner, 900);
  } else {
    if (greet) setTimeout(() => say(greet, true), 700);
    const city = () => { if (!pet.askedCity && !(w0 && w0.location)) askCity(); };
    if (!pet.askedColor) setTimeout(() => askColor(city), greet ? 4500 : 1200);
    else setTimeout(city, greet ? 4500 : 1200);
  }

  api.on('snap-hint', edge => nimbo.setLean(edge));
  api.on('snapped', edge => { nimbo.setLean(null); nimbo.squish(0.15); say(SNAP_LINES[edge] || 'Encaixei!'); });
  api.on('visible-rect', r => {
    visible = r;
    // cenário do clima vai para o lado que está dentro da tela
    nimbo.setWeatherSide(r.l > 0 ? -1 : 1);
  });
  api.on('weather', w => onWeather(w));
  api.on('blur', () => closeWheel());
  api.on('reset', () => {
    const owner = pet.owner;
    pet = fresh(); pet.owner = owner;
    closeWheel(); render(); save();
    nimbo.hop(); burst('sparkle', 4);
    say(`Oi, ${who()}! Eu sou novinho por aqui!`, true);
  });
  api.on('pet-update', data => {
    if (typeof data.name === 'string') pet.name = data.name.trim().slice(0, 16) || 'Nimbo';
    if (typeof data.owner === 'string') {
      const changed = data.owner.trim() !== pet.owner;
      pet.owner = data.owner.trim().slice(0, 20);
      if (changed && pet.owner) say(`Oi, ${pet.owner}!`, true);
    }
    if ('color' in data && (data.color === null || COLORS.some(c => c.id === data.color))) {
      pet.color = data.color;
      nimbo.squish(0.1);
    }
    if (typeof data.brightness === 'number') pet.brightness = clampBrightness(data.brightness);
    if (data.equip && typeof data.equip === 'object') {
      const owned = ownedSkins(pet, DEV);
      const eq = {};
      for (const [slot, id] of Object.entries(data.equip)) if (id && owned.has(id)) eq[slot] = id;
      pet.equip = eq;
    }
    render(); save();
  });
  api.on('game-result', onGameResult);
  api.on('game-closed', () => { gameOpen = false; });

  setInterval(() => {
    if (busy) return;
    tick(5 / 60);
    render(); save();
    if (!wheelOpen && !asking && pet.sleeping) {
      if (Math.random() < 0.07) dream();
    } else if (!wheelOpen && !asking && Math.random() < 0.08) {
      const line = needsLine() || (Math.random() < 0.35 ? weatherLine() : null) || (Math.random() < 0.4 ? pick(idleLines()) : null);
      if (line) say(line);
    }
  }, 5000);
}

init();
