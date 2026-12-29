// Raio Fofo: batalha em pixel art 8 bits.
// A nuvem atravessa o céu da esquerda para a direita jogando raios nos asteroides.
// Mouse dentro: ela corre e a esteira de asteroides se aproxima. Clique: raio.
// Mouse fora: ela espera balançando, pronta para atacar.
import { progress } from './growth.js';
import { colorHex, equippedSkins } from './seasons.js';

const api = window.nimbo || { getPet: async () => null, gameResult() {}, closeSelf() {} };
const $ = s => document.querySelector(s);

// resolução "de verdade" do jogo; a tela amplia 4x sem suavizar
// faixa fina, do tamanho de uma barrinha acima da barra de tarefas
const W = 200, H = 40, SCALE = 3;
const cv = $('#game');
cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

const INK = '#2a1f47';
const C = { ink: INK, white: '#fffaf3', pink: '#ff8cb4', yellow: '#ffd76a', orange: '#ffb347', cream: '#fff6c2' };

function mix(hex, f) {   // f < 1 escurece, f > 1 clareia
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 1) { r *= f; g *= f; b *= f; } else { const t = f - 1; r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// ---------- gerador de sprites: pinta pixels e põe contorno escuro em volta ----------
function sprite(w, h, paint, { outline = true } = {}) {
  const g = Array.from({ length: h }, () => Array(w).fill(null));
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; };
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? g[y][x] : null);
  paint(set, get);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x2 = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let col = g[y][x];
    if (!col && outline && (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1))) col = INK;
    if (col) { x2.fillStyle = col; x2.fillRect(x, y, 1, 1); }
  }
  return c;
}
// círculos "de pixel" (um pouco mais cheios que o matemático, ficam mais redondinhos)
const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6;

// ---------- a nuvem (ou a gotinha, na primeira fase) ----------
// pose: 'idle' | 'run' | 'shoot'; blink: olhos fechados
function makeHero(color, isDrop, pose, blink = false) {
  const light = mix(color, 1.35), base = color, dark = mix(color, 0.82);
  return sprite(34, 24, (set, get) => {
    const body = (x, y) => {
      if (isDrop) {
        if (inCircle(x, y, 15, 15, 7)) return true;
        return y >= 3 && y <= 13 && Math.abs(x - 15) <= (y - 3) * 0.62;
      }
      return [[12, 13, 6.5], [18, 10, 6], [23, 13, 5], [7, 15, 4.5], [16, 16, 6.5]].some(([cx, cy, r]) => inCircle(x, y, cx, cy, r));
    };
    for (let y = 0; y < 24; y++) for (let x = 0; x < 30; x++) {
      if (!body(x, y)) continue;
      // luz de cima à esquerda, sombra embaixo
      const top = !body(x, y - 2), low = y >= 19 || !body(x, y + 2);
      set(x, y, low ? dark : top && x < 20 ? light : base);
    }
    // brilhinho
    const [hx, hy] = isDrop ? [12, 9] : [15, 6];
    set(hx, hy, C.white); set(hx + 1, hy, C.white); set(hx, hy + 1, C.white);
    // rosto (olhos 2x2 com brilho, bochechas, boquinha)
    const [fx, fy] = isDrop ? [15, 14] : [19, 13];
    for (const ex of [fx - 3, fx + 2]) {
      if (blink) { set(ex, fy + 1, INK); set(ex + 1, fy + 1, INK); continue; }
      set(ex, fy, C.white); set(ex + 1, fy, INK); set(ex, fy + 1, INK); set(ex + 1, fy + 1, INK);
    }
    set(fx - 5, fy + 2, C.pink); set(fx + 5, fy + 2, C.pink);
    if (pose === 'shoot') { set(fx, fy + 3, INK); set(fx + 1, fy + 3, INK); set(fx, fy + 4, INK); set(fx + 1, fy + 4, INK); }
    else { set(fx, fy + 3, INK); set(fx + 1, fy + 3, INK); }
    // mãozinha e o raio
    const hand = pose === 'shoot' ? [29, 13] : [27, 15];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 4) set(hand[0] + x, hand[1] + y, base);
    if (pose === 'shoot') {
      // faísca do arremesso
      for (const [x, y] of [[32, 13], [31, 10], [31, 16], [33, 11], [33, 15]]) set(x, y, C.yellow);
    } else {
      const bolt = [[3, 0], [4, 0], [2, 1], [3, 1], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [1, 4], [2, 4], [1, 5], [0, 6]];
      const [bx, by] = [hand[0] - 1, hand[1] - 9];
      for (const [x, y] of bolt) set(bx + x, by + y, C.yellow);
      set(bx + 3, by + 1, C.white); set(bx + 2, by + 2, C.cream);
    }
  });
}

// ---------- asteroides fofinhos (carinha emburrada) ----------
function makeRock(r, seed, cracked = false) {
  const s = r * 2 + 4, c = s / 2 - 0.5;
  const base = ['#a99189', '#9b8fa8', '#b09a7f'][seed % 3];
  const light = mix(base, 1.3), dark = mix(base, 0.78);
  return sprite(s, s, set => {
    const radius = a => r + Math.sin(a * 3 + seed) * 0.7 + Math.cos(a * 5 + seed * 2) * 0.4;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
      if (d > radius(Math.atan2(dy, dx))) continue;
      set(x, y, dy + dx * 0.4 > r * 0.45 ? dark : dy + dx * 0.4 < -r * 0.5 ? light : base);
    }
    // crateras
    for (const [ox, oy] of [[-0.45, -0.35], [0.4, 0.45], [0.5, -0.4]]) {
      const x = Math.round(c + ox * r), y = Math.round(c + oy * r);
      set(x, y, dark); if (r > 6) set(x + 1, y, dark);
    }
    // carinha
    const ey = Math.round(c + (r > 6 ? -0.5 : 0));
    const exL = Math.round(c - r * 0.35), exR = Math.round(c + r * 0.25);
    set(exL, ey, INK); set(exR, ey, INK);
    if (r > 6) { set(exL, ey + 1, INK); set(exR, ey + 1, INK); set(exL - 1, ey - 2, INK); set(exL, ey - 1.6, INK); set(exR + 1, ey - 2, INK); set(exR, ey - 1.6, INK); }
    set(exL - 1, ey + (r > 6 ? 2 : 1), C.pink); set(exR + 1, ey + (r > 6 ? 2 : 1), C.pink);
    const my = ey + (r > 6 ? 3 : 2);
    set(c - 0.5, my, INK); if (r > 6) { set(c + 0.5, my, INK); set(c - 1.5, my + 1, INK); set(c + 1.5, my + 1, INK); }
    if (cracked) for (const [x, y] of [[c + 1, c - r + 1], [c + 2, c - r + 2], [c + 1, c - r + 3], [c + 2, c - r + 4]]) set(x, y, INK);
  });
}

// ---------- miudezas ----------
const BOLT = sprite(12, 7, set => {
  const pts = [[0, 3], [1, 3], [2, 2], [3, 2], [4, 3], [5, 4], [6, 4], [7, 3], [8, 2], [9, 2], [10, 3]];
  for (const [x, y] of pts) { set(x, y, C.yellow); set(x, y + 1, C.yellow); }
  set(4, 3, C.white); set(8, 2, C.white);
});
const HEART = sprite(9, 8, set => {
  const m = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  m.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && set(x + 1, y + 1, C.pink)));
  set(2, 2, C.white);
});
const HEART_OFF = sprite(9, 8, set => {
  const m = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  m.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && set(x + 1, y + 1, '#5b4f7a')));
});
const SPARK = [3, 5, 7].map(n => sprite(n + 2, n + 2, set => {
  const m = (n - 1) / 2 + 1;
  for (let i = 1; i <= n; i++) { set(i, m, C.yellow); set(m, i, C.yellow); }
  set(m, m, C.white);
}));
function cloudBit(w, h, color, seed) {
  return sprite(w, h, set => {
    const blobs = [[w * 0.3, h * 0.62, h * 0.36], [w * 0.55, h * 0.45, h * 0.42], [w * 0.78, h * 0.62, h * 0.32], [w * 0.5, h * 0.72, h * 0.3]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!blobs.some(([cx, cy, r]) => inCircle(x, y, cx, cy, r))) continue;
      set(x, y, y > h * 0.78 ? mix(color, 0.9) : color);
    }
  }, { outline: false });
}
const MOON = sprite(12, 12, set => {
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    if (inCircle(x, y, 5.5, 5.5, 4.6) && !inCircle(x, y, 8, 4, 3.8)) set(x, y, C.cream);
  }
});

// fonte de pixel 3x5 (números e alguns sinais)
const FONT = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], '+': ['000', '010', '111', '010', '000'], x: ['000', '101', '010', '101', '000'],
  m: ['00000', '00000', '11110', '10101', '10101'], ' ': ['0', '0', '0', '0', '0'],
};
function text(str, x, y, color = C.white, shadow = INK) {
  for (const pass of shadow ? [1, 0] : [0]) {
    let cx = x;
    for (const ch of String(str)) {
      const g = FONT[ch] || FONT[' '];
      ctx.fillStyle = pass ? shadow : color;
      g.forEach((row, gy) => [...row].forEach((b, gx) => b === '1' && ctx.fillRect(cx + gx + pass, y + gy + pass, 1, 1)));
      cx += g[0].length + 1;
    }
  }
}
const textWidth = str => [...String(str)].reduce((a, ch) => a + (FONT[ch] || FONT[' '])[0].length + 1, -1);

// ---------- cenário (céu em faixas com pontilhado, estrelas, nuvens) ----------
const SKY = (() => {
  const bands = ['#2b2a6b', '#36307d', '#45388f', '#5a429e', '#7550ab', '#9662b6', '#b877bd', '#d690c2'];
  return sprite(W, H, set => {
    const bh = H / bands.length;
    for (let y = 0; y < H; y++) {
      const f = y / bh, i = Math.floor(f), t = f - i;
      for (let x = 0; x < W; x++) {
        // pontilhado na transição entre faixas
        const next = t > 0.75 && i + 1 < bands.length && (x + y) % 2 === 0;
        set(x, y, bands[next ? i + 1 : i]);
      }
    }
  }, { outline: false });
})();
const rnd = (a, b) => a + Math.random() * (b - a);
const stars = Array.from({ length: 46 }, () => ({ x: rnd(0, W), y: rnd(0, H * 0.7), big: Math.random() < 0.18, tw: rnd(0, 6) }));
const farClouds = Array.from({ length: 4 }, (_, i) => ({ x: i * 60 + rnd(0, 30), y: rnd(H * 0.3, H * 0.55), img: cloudBit(24, 9, '#b9a3e6', i) }));
const nearClouds = Array.from({ length: 3 }, (_, i) => ({ x: i * 80 + rnd(0, 30), y: rnd(H - 11, H - 7), img: cloudBit(40, 14, '#e9dcff', i + 3) }));

// ---------- skins de temporada em pixel ----------
const pix = (rows, pal) => sprite(rows[0].length + 2, rows.length + 2, set =>
  rows.forEach((row, y) => [...row].forEach((ch, x) => pal[ch] && set(x + 1, y + 1, pal[ch]))));
const SKIN_PIX = {
  // óculos: armações douradas em volta dos olhos (sem contorno, para não tampar o rosto)
  'oculos-festa': sprite(10, 5, set => {
    const g = '#ffd76a', h = '#fff6c2';
    for (const ox of [0, 5]) {
      for (let i = 0; i < 4; i++) { set(ox + i, 0, g); set(ox + i, 3, g); }
      set(ox, 1, g); set(ox, 2, g); set(ox + 3, 1, g); set(ox + 3, 2, g);
      set(ox + 1, 0, h);
    }
    set(4, 1, g);
  }, { outline: false }),
  'gravatinha': pix(['##...##', '###o###', '##...##'], { '#': '#ffd76a', o: '#ffb347' }),
  'chapeu-festa': pix([
    '...w...', '..www..', '...p...', '..pcp..', '..cpc..', '.pcpcp.', '.cpcpc.', 'pcpcpcp', 'ggggggg',
  ], { w: '#fffaf3', p: '#ff8cb4', c: '#fff6c2', g: '#ffd76a' }),
};
let skinsOn = {};

// fogos pixelados no céu (skin "fogos")
let fireworks = [], fwAcc = 0;
const FW = ['#ff8cb4', '#ffd76a', '#9fe8c8', '#9fd6ff', '#c9b3ff'];
function updateFireworks(dt) {
  if (!skinsOn.effect) { fireworks = []; return; }
  fwAcc -= dt;
  if (fwAcc <= 0) {
    fwAcc = rnd(0.5, 1.1);
    fireworks.push({ x: rnd(W * 0.3, W - 12), y: rnd(5, H * 0.5), t: 0, col: FW[Math.floor(rnd(0, FW.length))] });
  }
  for (const f of fireworks) f.t += dt;
  fireworks = fireworks.filter(f => f.t < 0.9);
}
function drawFireworks() {
  for (const f of fireworks) {
    const k = f.t / 0.9, r = 2 + k * 8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.round(f.x + Math.cos(a) * r), y = Math.round(f.y + Math.sin(a) * r + k * k * 3);
      ctx.fillStyle = k < 0.7 ? f.col : C.cream;
      ctx.fillRect(x, y, 1, 1);
      if (k < 0.5) { ctx.fillStyle = C.cream; ctx.fillRect(Math.round(f.x + Math.cos(a) * r * 0.55), Math.round(f.y + Math.sin(a) * r * 0.55), 1, 1); }
    }
  }
}

// ---------- estado ----------
let petData = null, heroColor = '#b19cff', isDrop = false;
let HERO = {};
function buildHero() {
  HERO = {
    idle: makeHero(heroColor, isDrop, 'idle'),
    blink: makeHero(heroColor, isDrop, 'idle', true),
    shoot: makeHero(heroColor, isDrop, 'shoot'),
  };
}
const ROCKS = { small: [0, 1, 2].map(s => makeRock(4, s)), big: [0, 1, 2].map(s => makeRock(7, s)), bigCracked: [0, 1, 2].map(s => makeRock(7, s, true)) };

let state = 'ready';
let mouse = { x: W / 2, y: H / 2, inside: false };
let hero, rocks, shots, parts, pops, hearts, score, dist, combo, hits, spawnAcc, shake, shootT, invT, cooldown, speed;
function reset() {
  hero = { x: 24, y: H / 2 + 1, vy: 0 };
  rocks = []; shots = []; parts = []; pops = [];
  hearts = 3; score = 0; dist = 0; combo = 0; hits = 0; spawnAcc = 40; shake = 0; shootT = 0; invT = 0; cooldown = 0; speed = 0;
}
reset();
const running = () => state === 'play' && mouse.inside;

// ---------- controles ----------
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
cv.addEventListener('mousemove', e => { Object.assign(mouse, toLogical(e)); mouse.inside = true; });
cv.addEventListener('mouseenter', e => { Object.assign(mouse, toLogical(e)); mouse.inside = true; });
cv.addEventListener('mouseleave', () => { mouse.inside = false; });
cv.addEventListener('mousedown', e => { if (e.button === 0 && state === 'play') shoot(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') api.closeSelf(); });

function shoot() {
  if (cooldown > 0) return;
  cooldown = 0.22;
  shootT = 0.14;
  shots.push({ x: hero.x + 18, y: hero.y - 1 });
}

// ---------- laço ----------
function spawnRock() {
  const big = Math.random() < Math.min(0.45, 0.2 + dist / 20000);
  rocks.push({
    x: W + 12, y: rnd(9, H - 8), big, hp: big ? 2 : 1, r: big ? 7 : 4,
    skin: Math.floor(rnd(0, 3)), drift: Math.random() < 0.35 ? rnd(2, 5) : 0, ph: rnd(0, 6), own: rnd(0, 16),
  });
}
function boom(x, y, big) {
  for (let i = 0; i < (big ? 14 : 8); i++) {
    const a = rnd(0, Math.PI * 2), v = rnd(20, big ? 60 : 45);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.6), col: ['#a99189', '#c7b2a8', '#7d6b8f', C.yellow][i % 4] });
  }
  pops.push({ x, y, t: 0, spark: true });
}
function addPop(x, y, str) { pops.push({ x, y, t: 0, str }); }

let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now; T += dt;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function update(dt) {
  updateFireworks(dt);
  cooldown = Math.max(0, cooldown - dt);
  shootT = Math.max(0, shootT - dt);
  invT = Math.max(0, invT - dt);
  shake = Math.max(0, shake - dt);

  // correr acelera aos poucos; parado, a esteira para
  const target = running() ? 38 + Math.min(42, dist / 140) : 0;
  speed += (target - speed) * Math.min(1, dt * 4);
  dist += speed * dt;

  // a nuvem segue o mouse na vertical (só quando está correndo)
  if (running()) {
    const ty = Math.max(13, Math.min(H - 11, mouse.y));
    hero.y += (ty - hero.y) * Math.min(1, dt * 7);
  }

  // cenário
  const move = speed * dt;
  for (const s of stars) { s.x -= move * 0.12; if (s.x < -2) { s.x += W + 4; s.y = rnd(0, H * 0.7); } }
  for (const c of farClouds) { c.x -= move * 0.35; if (c.x < -32) { c.x = W + rnd(0, 40); c.y = rnd(H * 0.3, H * 0.55); } }
  for (const c of nearClouds) { c.x -= move * 0.8; if (c.x < -48) { c.x = W + rnd(0, 50); c.y = rnd(H - 11, H - 7); } }

  // rastro de fumacinha e linhas de velocidade quando corre
  if (speed > 8 && Math.random() < dt * 30) {
    parts.push({ x: hero.x - 12, y: hero.y + rnd(-3, 5), vx: -speed * 0.6 - 10, vy: rnd(-4, 4), life: 0.45, col: '#e9dcff', puff: true });
  }
  if (speed > 20 && Math.random() < dt * 14) {
    parts.push({ x: W + 2, y: rnd(6, H - 6), vx: -speed * 3, vy: 0, life: 1.2, col: 'rgba(255,250,243,.55)', line: rnd(4, 9) });
  }

  if (state !== 'play') { updateParts(dt); return; }

  // asteroides chegando
  spawnAcc -= move;
  if (spawnAcc <= 0) {
    spawnRock();
    spawnAcc = rnd(26, 58) * (1 - Math.min(0.45, dist / 9000));
  }
  for (const r of rocks) {
    r.x -= (speed + (running() ? r.own : 0)) * dt;
    r.ph += dt * (running() ? 2.2 : 0.8);
  }
  // raios
  for (const s of shots) s.x += 170 * dt;
  for (const s of shots) {
    for (const r of rocks) {
      if (r.dead || s.dead) continue;
      const ry = r.y + Math.sin(r.ph) * r.drift;
      if (Math.abs(s.x + 6 - r.x) < r.r + 4 && Math.abs(s.y - ry) < r.r + 2) {
        s.dead = true;
        r.hp--;
        pops.push({ x: s.x + 8, y: s.y, t: 0, spark: true });
        if (r.hp <= 0) {
          r.dead = true;
          combo++; hits++;
          const mult = Math.min(4, 1 + Math.floor(combo / 5));
          const pts = (r.big ? 25 : 10) * mult;
          score += pts;
          boom(r.x, ry, r.big);
          addPop(r.x - 4, Math.max(2, ry - r.r - 7), `+${pts}`);
          if (mult > 1 && combo % 5 === 0) addPop(hero.x + 14, Math.max(2, hero.y - 16), `x${mult}`);
        }
      }
    }
  }
  // batida na nuvem
  for (const r of rocks) {
    if (r.dead) continue;
    const ry = r.y + Math.sin(r.ph) * r.drift;
    if (invT <= 0 && Math.hypot(r.x - hero.x, ry - hero.y) < r.r + 8) {
      r.dead = true;
      hearts--; combo = 0; invT = 1.3; shake = 0.3;
      boom(r.x, ry, r.big);
      if (hearts <= 0) { gameOver(); break; }
    }
    if (r.x < -14) { r.dead = true; combo = 0; }
  }
  rocks = rocks.filter(r => !r.dead);
  shots = shots.filter(s => !s.dead && s.x < W + 10);
  updateParts(dt);
}
function updateParts(dt) {
  for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  parts = parts.filter(p => p.life > 0);
  for (const p of pops) p.t += dt;
  pops = pops.filter(p => p.t < (p.spark ? 0.3 : 0.8));
}

function draw() {
  const sx = shake > 0 ? Math.round(rnd(-2, 2)) : 0, sy = shake > 0 ? Math.round(rnd(-1, 1)) : 0;
  ctx.setTransform(1, 0, 0, 1, sx, sy);
  ctx.drawImage(SKY, 0, 0);
  // estrelas piscando
  for (const s of stars) {
    const on = Math.sin(T * 2 + s.tw) > -0.6;
    if (!on) continue;
    const x = Math.round(s.x), y = Math.round(s.y);
    ctx.fillStyle = s.big ? C.cream : 'rgba(255,250,243,.8)';
    ctx.fillRect(x, y, 1, 1);
    if (s.big && Math.sin(T * 3 + s.tw) > 0.3) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  }
  ctx.drawImage(MOON, W - 70, 2);
  for (const c of farClouds) ctx.drawImage(c.img, Math.round(c.x), Math.round(c.y));
  drawFireworks();
  for (const c of nearClouds) ctx.drawImage(c.img, Math.round(c.x), Math.round(c.y));

  // linhas de velocidade e fumacinha ficam atrás de tudo
  for (const p of parts) {
    if (p.line) { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.line), 1); }
  }
  for (const p of parts) {
    if (!p.puff) continue;
    const s = p.life > 0.3 ? 3 : p.life > 0.15 ? 2 : 1;
    ctx.fillStyle = p.col;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
  }

  // asteroides
  for (const r of rocks) {
    const ry = r.y + Math.sin(r.ph) * r.drift;
    const img = r.big ? (r.hp < 2 ? ROCKS.bigCracked : ROCKS.big)[r.skin] : ROCKS.small[r.skin];
    const wob = Math.round(Math.sin(r.ph * 1.7) * 0.6);
    ctx.drawImage(img, Math.round(r.x - img.width / 2), Math.round(ry - img.height / 2 + wob));
  }
  // raios voando (com rastrinho)
  for (const s of shots) {
    ctx.fillStyle = 'rgba(255,215,106,.55)';
    ctx.fillRect(Math.round(s.x - 6), Math.round(s.y + 0), 5, 1);
    ctx.drawImage(BOLT, Math.round(s.x), Math.round(s.y - 3) + (Math.floor(T * 20) % 2));
  }
  // pedacinhos
  for (const p of parts) {
    if (p.line || p.puff) continue;
    ctx.fillStyle = p.col;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.life > 0.25 ? 2 : 1, p.life > 0.25 ? 2 : 1);
  }

  drawHero();

  for (const p of pops) {
    if (p.spark) {
      const img = SPARK[Math.min(2, Math.floor((p.t / 0.3) * 3))];
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2));
    } else {
      text(p.str, Math.round(p.x), Math.round(p.y - p.t * 10), p.str[0] === 'x' ? C.pink : C.yellow);
    }
  }

  // HUD: corações, pontos e distância
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (state !== 'ready') {
    for (let i = 0; i < 3; i++) ctx.drawImage(i < hearts ? HEART : HEART_OFF, 3 + i * 9, 3);
    const sc = String(score);
    text(sc, W - 9 - textWidth(sc), 4, C.white);
    const m = `${Math.floor(dist / 8)}m`;
    text(m, W - 15 - textWidth(sc) - textWidth(m), 4, '#d9c8ff');
    if (combo >= 5) text(`x${Math.min(4, 1 + Math.floor(combo / 5))}`, 32, 5, C.pink);
  }
  // mira
  if (mouse.inside && state === 'play') {
    const x = Math.round(mouse.x), y = Math.round(mouse.y);
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5);
    ctx.fillStyle = C.pink; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
  }
}

function drawHero() {
  if (invT > 0 && Math.floor(invT * 12) % 2 === 0) return;   // pisca depois de levar batida
  let x = hero.x, y = hero.y, img;
  if (shootT > 0) img = HERO.shoot;
  else img = Math.sin(T * 1.3) > 0.97 ? HERO.blink : HERO.idle;
  if (running()) {
    // correndo: balança rápido e curtinho
    y += Math.round(Math.sin(T * 14) * 1);
  } else {
    // esperando: balança de um lado para o outro, pronta para atacar
    x += Math.round(Math.sin(T * 2.2) * 1.5);
    y += Math.round(Math.sin(T * 4.4) * 1.2);
  }
  const ox = Math.round(x - 15), oy = Math.round(y - 13);
  ctx.drawImage(img, ox, oy);
  // skins por cima: posições do rosto e do topo da cabeça no sprite
  const [fx, fy] = isDrop ? [15, 14] : [19, 13];
  if (skinsOn.face) ctx.drawImage(SKIN_PIX[skinsOn.face], ox + fx - 4, oy + fy - 1);
  if (skinsOn.body) ctx.drawImage(SKIN_PIX[skinsOn.body], ox + fx - 4, oy + fy + 5);
  if (skinsOn.head) { const [hx, hy] = isDrop ? [15, 4] : [18, 5]; ctx.drawImage(SKIN_PIX[skinsOn.head], ox + hx - 4, oy + hy - 10); }
}

// ---------- telas ----------
function show(id) { ['start', 'over'].forEach(p => $(`#${p}`).classList.toggle('hidden', p !== id)); }
function start() {
  reset();
  state = 'play';
  show(null);
}
function gameOver() {
  state = 'over';
  const meters = Math.floor(dist / 8);
  const list = [...(petData && petData.battles ? petData.battles : [])];
  const mine = { score, hits, meters, date: Date.now(), owner: (petData && petData.owner) || '' };
  const record = !list.length || score > list[0].score;
  list.push(mine);
  list.sort((a, b) => b.score - a.score);
  if (petData) petData.battles = list.slice(0, 10);
  api.gameResult({ mode: 'batalha', score, hits, meters });

  $('#over-title').textContent = record && score > 0 ? '★ Recorde!' : 'Fim!';
  $('#final').textContent = `${score} pts`;
  $('#over-sub').textContent = `${hits} ⚡ · ${meters} m · melhor ${list[0].score}`;
  setTimeout(() => show('over'), 500);
}

$('#go').addEventListener('click', start);
$('#again').addEventListener('click', start);
$('#exit').addEventListener('click', () => api.closeSelf());
$('#close').addEventListener('click', () => api.closeSelf());

(async function init() {
  petData = await api.getPet();
  if (petData) {
    const pr = progress(petData.xp || 0);
    heroColor = colorHex(petData.color, pr.stage.color);
    const cfg = api.getConfig ? await api.getConfig() : {};
    skinsOn = equippedSkins(petData, !!(cfg && cfg.dev));
    isDrop = pr.stage.id === 0;
    $('#pet-name').textContent = petData.name || 'Nimbo';
  }
  buildHero();
  requestAnimationFrame(frame);
})();
