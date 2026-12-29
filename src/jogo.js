// Salto Estelar: a nuvem sobe quicando de estrela em estrela.
import { THREE, buildNimbo, addLights, makeStarMesh, cloudPuff, flatMat, setBrightness } from './nimbo3d.js';
import { progress } from './growth.js';
import { colorHex, equippedSkins } from './seasons.js';

const api = window.nimbo || {
  getPet: async () => null, gameResult() {}, closeSelf() {}, getConfig: async () => ({}),
};
const $ = s => document.querySelector(s);

const sky = $('#sky');
const canvas = $('#game');
let W = sky.clientWidth, H = sky.clientHeight;

// ---------- cena ----------
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setSize(W, H, false);
renderer.setClearColor(0x000000, 0);
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 1000);
camera.position.z = 400;
const scene = new THREE.Scene();
addLights(scene);

// chão de nuvens fofas (só no começo)
const ground = new THREE.Group();
{
  // uma faixa só de nuvem, com as bolhas soldadas (contorno contínuo)
  const blobs = [];
  for (let i = -7; i <= 7; i++) {
    const r = 30 + Math.abs((i * 37) % 17);
    blobs.push([i * 34, -r * 0.4 + (i % 2) * 6, r]);
  }
  const m = cloudPuff('ground', blobs, 0xffffff, { k: 6, cell: 2.5, line: 2.4, rim: 0, layer: -5 });
  m.position.z = -40;
  ground.add(m);
  scene.add(ground);
}

// a nuvem jogadora
const pet = buildNimbo();
const holder = new THREE.Group();   // posição e tamanho
const pose = new THREE.Group();     // giros e poses de salto (guiados pelo movimento)
holder.add(pose);
pose.add(pet.group);
holder.scale.setScalar(0.42);
scene.add(holder);
pet.setBob(false);
pet.setSteady(true);   // sem balanço aleatório: quem mexe a nuvem são as poses abaixo
const P = { face: 0, faceTarget: 0, yaw: 0, roll: 0, pitch: 0, sx: 1, sy: 1, spin: 0, spinT: 0, hopT: 0 };

// estrelas
const STAR_R = 12;
const trailMat = flatMat(0xffc2da, { transparent: true, opacity: 0.8 });
const stars = [];
function makeStar(x, y, comet) {
  const m = makeStarMesh(comet ? 0xff9dc4 : 0xffd76a, STAR_R);
  if (comet) {
    for (let i = 1; i <= 4; i++) {
      const t = new THREE.Mesh(new THREE.CircleGeometry(6 - i, 16), trailMat);
      t.position.set(i * 9, i * 4, -6);
      m.add(t);
    }
  }
  m.position.set(x, y, 0);
  scene.add(m);
  const s = {
    mesh: m, x, y, comet, alive: true, popT: 0, fallV: 0,
    sway: 10 + Math.random() * 25, speed: 0.6 + Math.random() * 1.2, phase: Math.random() * 6.28,
    size: 1,
  };
  stars.push(s);
  return s;
}

// ---------- estado ----------
const GRAV = 1450;
const JUMP = 690;
const CLOUD_R = 24;
let state = 'ready';     // ready (painel) | armed (no chão, esperando o clique) | play | over
let cloud, camY, nextY, score, streak, starsHit, maxY, sinceComet, onGround, t0, best = 0;
let mouseX = 0;
let topScores = [];
let petData = null;

function reset() {
  stars.splice(0).forEach(s => scene.remove(s.mesh));
  cloud = { x: 0, y: CLOUD_R + 6, vy: 0, vx: 0 };
  camY = H / 2 - 40;
  nextY = 150;
  score = 0; streak = 0; starsHit = 0; maxY = 0; sinceComet = 0;
  onGround = true;
  ground.visible = true;
  P.spin = 0; P.spinT = 0;
  fillStars();
  updateHud();
}

function fillStars() {
  while (nextY < camY + H / 2 + 80) {
    const h = nextY;
    const margin = 34;
    const x = (Math.random() * 2 - 1) * (W / 2 - margin);
    sinceComet++;
    const comet = h > 1200 && sinceComet > 18 && Math.random() < 0.18;
    if (comet) sinceComet = 0;
    const s = makeStar(x, nextY, comet);
    // lá em cima as estrelas ficam menores e balançam mais
    s.size = Math.max(0.68, 1 - h / 30000);
    s.sway *= 1 + Math.min(2, h / 6000);
    s.mesh.scale.setScalar(s.size);
    nextY += 62 + Math.random() * 26 + Math.min(40, h / 400);
  }
}

// ---------- entrada ----------
sky.addEventListener('mousemove', e => {
  const r = sky.getBoundingClientRect();
  mouseX = e.clientX - r.left - W / 2;
});
sky.addEventListener('pointerdown', e => {
  if (e.target.closest('.panel')) return;
  if (state === 'ready') start();
  else if (state === 'armed') launch();
});
$('#go').addEventListener('click', e => { e.stopPropagation(); start(); });
$('#again').addEventListener('click', () => { reset(); start(); });
$('#exit').addEventListener('click', () => api.closeSelf());
$('#close').addEventListener('click', () => api.closeSelf());
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') api.closeSelf();
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (state === 'armed') launch();
    else if (state !== 'play') { if (state === 'over') reset(); start(); }
  }
});

// fecha o painel: a nuvem fica no chão seguindo o mouse até o primeiro clique
function start() {
  $('#start').classList.add('hidden');
  $('#over').classList.add('hidden');
  $('#hint').classList.remove('hidden');
  state = 'armed';
}
function launch() {
  $('#hint').classList.add('hidden');
  state = 'play';
  t0 = performance.now();
  jump(JUMP * 1.05);
}
function jump(v) {
  cloud.vy = v;
  onGround = false;
  pet.squish(0.25);
}

// ---------- efeitos ----------
function popText(text, x, y, cls = '') {
  const el = document.createElement('div');
  el.className = `pop ${cls}`;
  el.textContent = text;
  el.style.left = `${x + W / 2}px`;
  el.style.top = `${camY + H / 2 - y}px`;
  $('#pops').appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function updateHud() {
  $('#score').textContent = score;
  $('#height').textContent = `${Math.floor(maxY / 10)} m`;
  $('#best').textContent = Math.max(best, score);
  const h = Math.min(1, maxY / 12000);
  sky.style.setProperty('--h', h.toFixed(3));
  sky.style.setProperty('--par', `${(camY * 0.25) % 1000}px`);
  sky.style.setProperty('--par2', `${(camY * 0.12) % 1000}px`);
}

function gameOver() {
  state = 'over';
  $('#hint').classList.add('hidden');
  const height = Math.floor(maxY / 10);
  const entry = { score, stars: starsHit, height, date: Date.now(), me: true };
  const list = [...topScores.map(s => ({ ...s, me: false })), entry].sort((a, b) => b.score - a.score);
  const rank = list.indexOf(entry) + 1;
  const record = score > 0 && rank === 1;
  if (score > 0 || starsHit > 0) api.gameResult({ score, stars: starsHit, height });
  topScores = list.slice(0, 10).map(({ me, ...s }) => s);
  best = Math.max(best, score);

  $('#over-title').textContent = record ? 'Recorde novo!' : 'Fim do salto!';
  $('#final').textContent = score;
  $('#over-sub').textContent = `${starsHit} estrelas · ${height} m de altura` + (rank <= 10 ? ` · ${rank}º lugar` : '');
  $('#top5').innerHTML = list.slice(0, 5).map((s, i) =>
    `<li class="${s === entry ? 'me' : ''}"><span>${i + 1}. ${s.score} pts</span><span>${s.height} m</span></li>`).join('');
  $('#over').classList.remove('hidden');
  pet.flashMouth('wow', 1200);
}

// ---------- laço ----------
let last = performance.now();
const tStart = last;
function frame() {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  const t = (now - tStart) / 1000;

  if (state !== 'over') {
    // segue o mouse com suavidade (mais macio no chão, mais esperto no ar)
    const prevX = cloud.x;
    const limit = W / 2 - 22;
    const follow = state === 'play' ? 9 : 5;
    cloud.x += (Math.max(-limit, Math.min(limit, mouseX)) - cloud.x) * Math.min(1, dt * follow);
    cloud.vx = (cloud.x - prevX) / Math.max(dt, 0.001);
  } else {
    cloud.vx *= 0.9;
  }

  if (state === 'play' && !onGround) {
    cloud.vy -= GRAV * dt;
    cloud.y += cloud.vy * dt;
    maxY = Math.max(maxY, cloud.y);

    // tocou numa estrela?
    for (const s of stars) {
      if (!s.alive) continue;
      const dx = cloud.x - s.mesh.position.x, dy = cloud.y - s.mesh.position.y;
      if (dx * dx + dy * dy < (CLOUD_R + STAR_R * s.size) ** 2) {
        s.alive = false;
        streak++; starsHit++;
        if (s.comet) {
          score *= 2;
          popText('x2!', s.mesh.position.x, s.mesh.position.y, 'x2');
        } else {
          const pts = 10 * streak;
          score += pts;
          popText(`+${pts}`, s.mesh.position.x, s.mesh.position.y);
        }
        jump(JUMP);
        pet.flashMouth('happy', 400);
        // pose do toque: a cada 3 estrelas um giro completo, nas outras um pulinho de alegria
        if (starsHit % 3 === 0) { P.spinT = 0.65; P.spinDir = P.face >= 0 ? 1 : -1; } else P.hopT = 0.35;
        break;
      }
    }

    // voltou ao chão depois de saltar = fim (antes ela ficava parada esperando outro clique)
    if (cloud.y <= CLOUD_R + 6 && cloud.vy < 0) {
      cloud.y = CLOUD_R + 6; cloud.vy = 0; onGround = true;
      pet.squish(0.3);
      gameOver();
    }
    // caiu para fora da tela = fim
    if (state === 'play' && cloud.y < camY - H / 2 - 40) gameOver();

    // câmera acompanha a subida (nunca desce)
    camY = Math.max(camY, cloud.y - H * 0.08);
    if (camY - H / 2 > 60) ground.visible = false;
    fillStars();
    updateHud();
  }

  // estrelas: balanço e "pop" ao serem tocadas
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i];
    if (s.alive) {
      s.mesh.position.x = s.x + Math.sin(t * s.speed + s.phase) * s.sway;
      s.mesh.rotation.z = Math.sin(t * 1.4 + s.phase) * 0.08;
      if (s.comet) s.mesh.rotation.y = Math.sin(t * 2) * 0.12;
    } else {
      // tocada: afunda para baixo girando e encolhendo até sumir
      s.popT += dt;
      s.fallV += 900 * dt;
      s.mesh.position.y -= s.fallV * dt;
      const k = Math.min(1, s.popT / 0.5);
      s.mesh.scale.setScalar(Math.max(0.001, s.size * (1 + 0.25 * Math.sin(k * Math.PI)) * (1 - k * k)));
      s.mesh.rotation.z += dt * (6 + k * 6);
      if (k >= 1) { scene.remove(s.mesh); stars.splice(i, 1); continue; }
    }
    if (s.y < camY - H / 2 - 60) { scene.remove(s.mesh); stars.splice(i, 1); }
  }

  // nuvem: posição e poses
  holder.position.set(cloud.x, cloud.y - 4, 10);
  updatePose(dt, t);
  pet.update(dt, t);

  camera.top = camY + H / 2; camera.bottom = camY - H / 2;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- poses: vira para onde vai, estica subindo, encolhe caindo, gira nos toques ----------
const ease = (cur, target, rate, dt) => cur + (target - cur) * Math.min(1, dt * rate);
function updatePose(dt, t) {
  const air = state === 'play' && !onGround;
  // para que lado olhar: segue a direção do movimento e guarda a última quando para
  if (Math.abs(cloud.vx) > 25) P.faceTarget = Math.max(-1, Math.min(1, cloud.vx / 320));
  else P.faceTarget *= Math.pow(0.35, dt);   // parado, volta devagar para a frente
  P.face = ease(P.face, P.faceTarget, 5, dt);

  let pitch = 0, sy = 1;
  if (air) {
    const up = Math.max(-1, Math.min(1, cloud.vy / JUMP));
    sy = 1 + up * 0.1;                 // subindo estica, caindo achata um pouco
    pitch = up > 0 ? -0.22 * up : 0.16 * -up;   // subindo inclina para trás, caindo para a frente
  } else if (state === 'armed' || state === 'ready') {
    sy = 1 + Math.sin(t * 3.2) * 0.025;   // respirando, pronta para saltar
  }
  if (P.hopT > 0) { P.hopT = Math.max(0, P.hopT - dt); sy *= 1 + Math.sin((P.hopT / 0.35) * Math.PI) * 0.12; }
  P.sy = ease(P.sy, sy, 12, dt);
  P.pitch = ease(P.pitch, pitch, 7, dt);
  P.roll = ease(P.roll, -P.face * 0.16, 6, dt);

  // giro completo (suave) a cada 3 estrelas
  let spin = 0;
  if (P.spinT > 0) {
    P.spinT = Math.max(0, P.spinT - dt);
    const k = 1 - P.spinT / 0.65;
    spin = (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2) * Math.PI * 2 * P.spinDir;
  }
  pose.rotation.set(P.pitch, P.face * 0.62 + spin, P.roll, 'YXZ');
  pose.scale.set(1 / Math.sqrt(P.sy), P.sy, 1 / Math.sqrt(P.sy));
  // olhinhos acompanham: para o lado do movimento, para cima subindo e para baixo caindo
  pet.look(P.face * 0.8, air ? (cloud.vy > 0 ? -0.55 : 0.5) : 0);
}

// ---------- início ----------
async function init() {
  petData = await api.getPet();
  if (petData) {
    const pr = progress(petData.xp || 0);
    pet.setStage(pr.stage.id, 1, true);
    pet.setColor(colorHex(petData.color, pr.stage.color), true);
    setBrightness(petData.brightness ?? 1);
    const cfg = api.getConfig ? await api.getConfig() : {};
    pet.setSkins(equippedSkins(petData, !!(cfg && cfg.dev)));
    $('#pet-name').textContent = petData.name || 'Nimbo';
    topScores = (petData.scores || []).slice(0, 10);
    best = topScores.length ? topScores[0].score : 0;
  }
  reset();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => {
  W = sky.clientWidth; H = sky.clientHeight;
  renderer.setSize(W, H, false);
  camera.left = -W / 2; camera.right = W / 2;
});
init();
