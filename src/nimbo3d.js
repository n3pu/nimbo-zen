// O Nimbo em Three.js com cara de desenho: sombra chapada (toon) em 3 tons,
// contorno escuro, borda branca de adesivo e nenhum brilho especular.
// Cada forma é UMA superfície (SDF com união suave), então o contorno segue a
// silhueta toda, sem círculos sobrepostos, e as partes ficam coladas umas nas outras.
// Fases: gota → fiapo de nuvem → algodão → cúmulo → nuvem grandona.
import * as THREE from './vendor/three.module.js';
import {
  clamp, smin, smax, sphere, ellipsoid, roundCone, puffyStar, star2,
  polygonize, offsetGeometry, surfaceAt, topAt,
} from './sdf.js';
export { THREE };

export const INK = 0x2a1f47;
const PAPER = 0xfffaf3;

let rampTex = null;
export function toonRamp() {
  if (rampTex) return rampTex;
  const data = new Uint8Array([168, 160, 190, 255, 222, 218, 236, 255, 255, 255, 255, 255]);
  rampTex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  rampTex.minFilter = rampTex.magFilter = THREE.NearestFilter;
  rampTex.generateMipmaps = false;
  rampTex.needsUpdate = true;
  return rampTex;
}
export const toonMat = color => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp() });
const vcolorMat = () => new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: toonRamp() });
export const flatMat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });
// As cascas do contorno não gravam profundidade e são desenhadas antes da peça:
// a peça cobre tudo por dentro (nada de linha nas dobras), e a casca só aparece
// em volta da silhueta. Ordem por camada (de trás para frente): borda, linha, peça.
const hullOpts = { side: THREE.BackSide, depthWrite: false };
export const inkBack = flatMat(INK, hullOpts);
export const paperBack = flatMat(PAPER, hullOpts);

// contorno: casca deslocada pela normal (espessura igual em toda a volta) + borda de adesivo
const hullCache = new WeakMap();
function hulls(geo, line, rim) {
  let m = hullCache.get(geo);
  if (!m) hullCache.set(geo, (m = {}));
  const k = `${line}|${rim}`;
  if (!m[k]) m[k] = [offsetGeometry(geo, line), rim ? offsetGeometry(geo, line + rim) : null];
  return m[k];
}
export function outline(mesh, geo, _size, line = 2.3, rim = 2, layer = 0) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const [h, r] = hulls(geo, line, rim);
  const ink = new THREE.Mesh(h, inkBack);
  ink.renderOrder = layer * 10 + 1;
  mesh.add(ink);
  if (r) {
    const paper = new THREE.Mesh(r, paperBack);
    paper.renderOrder = layer * 10;
    mesh.add(paper);
  }
  mesh.renderOrder = layer * 10 + 2;
  return mesh;
}

// forma sólida a partir de uma SDF (geometria guardada em cache pela chave)
const geoCache = new Map();
function sdfGeometry(key, f, min, max, cell, colorFn) {
  if (!geoCache.has(key)) geoCache.set(key, polygonize(f, min, max, cell, colorFn));
  return geoCache.get(key);
}
function solid(key, f, min, max, cell, { material, color = 0xffffff, line = 2, rim = 1.6, colorFn, layer = 0 } = {}) {
  const geo = sdfGeometry(key, f, min, max, cell, colorFn);
  const mat = material || (colorFn ? vcolorMat() : toonMat(color));
  return outline(new THREE.Mesh(geo, mat), geo, 0, line, rim, layer);
}

// ----- estrela fofinha (almofadinha) -----
export function starGeometry(outer = 9.5) {
  const R = outer;
  return sdfGeometry(`star${R}`, puffyStar(R), [-R - 1, -R - 1, -R * 0.6], [R + 1, R + 1, R * 0.6], R / 16);
}
const starMats = {};
export function makeStarMesh(color = 0xffd76a, size = 9.5, layer = 0) {
  const geo = starGeometry(size);
  starMats[color] ||= toonMat(color);
  const line = Math.max(1.3, size * 0.17), rim = Math.max(1, size * 0.14);
  return outline(new THREE.Mesh(geo, starMats[color]), geo, size, line, rim, layer);
}

// Luz calibrada para que, em brilho 100%, a parte iluminada mostre a cor escolhida
// de verdade (antes ficava em ~84% dela e o Nimbo parecia escuro).
// O brilho (Caderninho → Perfil) multiplica tudo e vale em todas as cenas abertas.
const AMB = 1.37, SUN = 1.79;
let brightness = 1;
const allLights = new Set();
export function addLights(scene) {
  const amb = new THREE.AmbientLight(0xffffff, AMB * brightness);
  const sun = new THREE.DirectionalLight(0xffffff, SUN * brightness);
  sun.position.set(-120, 170, 220);
  scene.add(amb, sun);
  const l = { amb, sun };
  allLights.add(l);
  return l;
}
export const clampBrightness = v => (Number.isFinite(v) ? Math.min(1.4, Math.max(0.8, v)) : 1);
export function setBrightness(v) {
  brightness = clampBrightness(v);
  for (const l of allLights) { l.amb.intensity = AMB * brightness; l.sun.intensity = SUN * brightness; }
}
export const getBrightness = () => brightness;

// ----- corpos das fases (bolhas: [x, y, z, rx, ry, rz]) -----
const C = { y: -2, r: 46 };     // a "cara": igual em todas as fases
const CORE = [0, C.y, 0, C.r, C.r, C.r];
const FEET = [[-21, -52, 8, 15, 8.2, 12], [21, -52, 8, 15, 8.2, 12]];
const CUMULUS = [
  CORE, [-43, -11, -6, 31, 31, 31], [43, -11, -6, 31, 31, 31], [-19, 30, -10, 30, 30, 30],
  [21, 28, -12, 27, 27, 27], [0, -23, -4, 58, 31, 44],
];
const BODIES = [
  null, // a gotinha é especial
  { blobs: [CORE, [-47, -10, -6, 26, 26, 26], [46, -8, -6, 30, 30, 30], [78, 0, -12, 21, 14, 17],
    [101, 8, -16, 12, 7.5, 10], [8, 34, -10, 24, 24, 24], [4, -22, -4, 54, 24, 40]], k: 8 },
  { blobs: [CORE, [-37, -9, -6, 30, 30, 30], [38, -10, -6, 30, 30, 30], [-14, 31, -10, 28, 28, 28],
    [18, 27, -12, 25, 25, 25], [0, -22, -4, 51, 28, 42]], feet: FEET, k: 7 },
  { blobs: CUMULUS, feet: FEET, k: 7 },
  { blobs: [...CUMULUS, [0, 50, -18, 22, 22, 22], [-63, 6, -14, 21, 21, 21], [64, 4, -14, 21, 21, 21]], feet: FEET, k: 7 },
];
function bodySDF(i) {
  if (i === 0) {
    // gota: cone de pontas redondas, bem gordinho embaixo e fininho em cima
    return (x, y, z) => roundCone(x, y, z, [0, C.y, 0], [0, 80, 0], C.r, 2.5);
  }
  const { blobs, feet = [], k } = BODIES[i];
  return (x, y, z) => {
    let d = 1e9;
    for (const b of blobs) d = smin(d, ellipsoid(x, y, z, b[0], b[1], b[2], b[3], b[4], b[5]), k);
    for (const b of feet) d = smin(d, ellipsoid(x, y, z, b[0], b[1], b[2], b[3], b[4], b[5]), 8);
    return d;
  };
}
function bodyBox(i) {
  if (i === 0) return [[-50, -52, -50], [50, 86, 50]];
  const { blobs, feet = [] } = BODIES[i];
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const b of [...blobs, ...feet]) for (let a = 0; a < 3; a++) {
    min[a] = Math.min(min[a], b[a] - b[a + 3] - 8);
    max[a] = Math.max(max[a], b[a] + b[a + 3] + 8);
  }
  return [min, max];
}
const sdfs = [];
const stageSDF = i => (sdfs[i] ||= bodySDF(i));

// Monta o bichinho. Devolve o grupo e os controles de expressão/animação.
export function buildNimbo() {
  const root = new THREE.Group();     // posição e escala (fase)
  const tilt = new THREE.Group();     // olhar e inclinar
  const squash = new THREE.Group();   // amassar e esticar
  root.add(tilt); tilt.add(squash);

  const bodyMat = toonMat(0xb19cff);
  const bodies = [];                  // criadas quando a fase aparece
  function body(i) {
    if (!bodies[i]) {
      const [min, max] = bodyBox(i);
      const geo = sdfGeometry(`body${i}`, stageSDF(i), min, max, i === 0 ? 2.2 : 2.6);
      const m = outline(new THREE.Mesh(geo, bodyMat), geo, 0, 2.4, 2.1, 0);
      squash.add(m);
      bodies[i] = m;
    }
    return bodies[i];
  }

  // bracinhos: ficam soltos para poder acenar (um contorno próprio é natural aqui)
  const armGeo = sdfGeometry('arm', (x, y, z) => ellipsoid(x, y, z, 0, 0, 0, 10, 8.5, 9), [-12, -11, -11], [12, 11, 11], 1);
  const arms = [-1, 1].map(() => {
    const a = outline(new THREE.Mesh(armGeo, bodyMat), armGeo, 0, 2.2, 1.8, 1);
    squash.add(a);
    return a;
  });
  const armX = [];   // por fase: borda do corpo na altura dos braços

  // ----- rosto: tudo "colado" na superfície da fase atual -----
  const face = new THREE.Group();
  squash.add(face);
  const placers = [];   // cada um reposiciona uma peça para a SDF da fase
  const Z = new THREE.Vector3(0, 0, 1);
  const stick = (obj, x, y, lift, spin = 0) => {
    placers.push(f => {
      const s = surfaceAt(f, x, y);
      obj.position.copy(s.p).addScaledVector(s.n, lift);
      obj.quaternion.setFromUnitVectors(Z, s.n);
      if (spin) obj.rotateZ(spin);
    });
    return obj;
  };
  const onFace = (f, x, y, lift) => { const s = surfaceAt(f, x, y); return s.p.addScaledVector(s.n, lift); };
  // traço (olho fechado, boca) refeito a cada fase
  const inkFlat = flatMat(INK);
  function stroke(pointsFn, radius) {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), inkFlat);
    placers.push(f => {
      m.geometry.dispose();
      const curve = new THREE.CatmullRomCurve3(pointsFn(f));
      m.geometry = new THREE.TubeGeometry(curve, 24, radius, 8, false);
    });
    return m;
  }

  const white = flatMat(0xffffff);
  const eyesRoot = new THREE.Group();
  face.add(eyesRoot);
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = stick(new THREE.Group(), 15.5 * sx, 0, -1.8);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(7.4, 28, 18), inkFlat);
    ball.scale.set(1, 1.3, 0.55);
    eye.add(ball);
    const big = new THREE.Mesh(new THREE.CircleGeometry(2.7, 18), white);
    big.position.set(2.2, 4, 4.3);
    const small = new THREE.Mesh(new THREE.CircleGeometry(1.25, 14), white);
    small.position.set(-2.4, -3.4, 4.3);
    eye.add(big, small);
    eyesRoot.add(eye);
    eyes.push(eye);
  }
  const closedEyes = new THREE.Group();
  for (const sx of [-1, 1]) {
    closedEyes.add(stroke(f => [-6.5, -3, 0, 3, 6.5].map(dx =>
      onFace(f, 15.5 * sx + dx, -1 - 2.6 * (1 - (dx * dx) / 42), 1.2)), 1.6));
  }
  closedEyes.visible = false;
  face.add(closedEyes);

  const blushMat = flatMat(0xff8cb4, { transparent: true, opacity: 0.7 });
  const blushGeo = new THREE.CircleGeometry(6.5, 24);
  blushGeo.scale(1.3, 0.8, 1);
  for (const sx of [-1, 1]) face.add(stick(new THREE.Mesh(blushGeo, blushMat), 31 * sx, -12, 0.8));
  // brilho de água da gotinha
  const dropShine = new THREE.Group();
  {
    const g = new THREE.CircleGeometry(5.5, 20); g.scale(0.7, 1.3, 1);
    dropShine.add(stick(new THREE.Mesh(g, white), -27, 22, 0.9, 0.5));
    dropShine.add(stick(new THREE.Mesh(new THREE.CircleGeometry(2.4, 14), white), -33, 8, 0.9));
    face.add(dropShine);
  }

  const mouths = {};
  {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-6.5, 0); s.lineTo(6.5, 0); s.absarc(0, 0, 6.5, 0, -Math.PI, true);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 16), inkFlat);
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(3.4, 16, Math.PI, Math.PI), flatMat(0xff7f9e));
    tongue.position.set(0, -2.6, 0.15);
    tongue.scale.set(1, 0.9, 1);
    g.add(m, tongue);
    mouths.happy = stick(g, 0, -15, 1);
  }
  mouths.ok = stroke(f => [-5, -3, 0, 3, 5].map(dx => onFace(f, dx, -17 - 2.2 * (1 - (dx * dx) / 25), 1)), 1.6);
  mouths.sad = stroke(f => [-5.5, -3, 0, 3, 5.5].map(dx => onFace(f, dx, -20 + 2.4 * (1 - (dx * dx) / 30), 1)), 1.6);
  {
    const g = new THREE.CircleGeometry(4, 20); g.scale(0.85, 1.15, 1);
    mouths.wow = stick(new THREE.Mesh(g, inkFlat), 0, -18, 1);
  }
  mouths.sleep = stick(new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), inkFlat), 0, -18, 1);
  // cansado: boquinha aberta que abre e fecha (ofegante)
  {
    const g = new THREE.Group();
    const o = new THREE.Mesh(new THREE.CircleGeometry(3.6, 20), inkFlat);
    o.scale.set(1, 1.25, 1);
    const tg = new THREE.Mesh(new THREE.CircleGeometry(2, 14, Math.PI, Math.PI), flatMat(0xff7f9e));
    tg.position.set(0, -1.9, 0.15);
    g.add(o, tg);
    mouths.pant = stick(g, 0, -17, 1);
  }
  Object.values(mouths).forEach(m => { m.visible = false; face.add(m); });
  let shownMouth = null;
  function setMouth(kind) {
    if (shownMouth) shownMouth.visible = false;
    shownMouth = mouths[kind] || mouths.ok;
    shownMouth.visible = true;
  }

  // baforadas de ar saindo da boca quando está cansado
  const puffs = new THREE.Group();
  const puffGeo = sdfGeometry('breath', (x, y, z) => sphere(x, y, z, 0, 0, 0, 3.2), [-4, -4, -4], [4, 4, 4], 0.4);
  const puffMat = toonMat(0xffffff);
  for (let i = 0; i < 3; i++) puffs.add(outline(new THREE.Mesh(puffGeo, puffMat), puffGeo, 0, 1.2, 0, 5));
  puffs.visible = false;
  squash.add(puffs);

  // ----- enfeites das fases finais -----
  const rainbow = new THREE.Group();
  [0xff9db8, 0xffd76a, 0x8fd3ff].forEach((c, i) => {
    const r = 52 - i * 7.2;
    const geo = new THREE.TorusGeometry(r, 3.6, 12, 64, Math.PI);
    const arc = outline(new THREE.Mesh(geo, toonMat(c)), geo, 0, 1.6, i === 0 ? 1.6 : 0, -3 - i * 0.2);
    arc.position.z = -i * 2;
    rainbow.add(arc);
  });
  rainbow.position.set(0, 26, -40);
  squash.add(rainbow);
  const orbitStar = makeStarMesh(0xffd76a, 8, 4);
  squash.add(orbitStar);

  // ----- roupinhas do clima -----
  // gorro (copa, faixa e pompom numa peça só, com cores por região)
  const hat = new THREE.Group();
  {
    const f = (x, y, z) => {
      const cap = smax(ellipsoid(x, y, z, 0, 0, 0, 23, 23, 23), -y - 1, 3);
      const band = Math.hypot(Math.hypot(x, z) - 22.5, y) - 4.6;
      const pom = sphere(x, y, z, 0, 25, 0, 7);
      return smin(smin(cap, band, 2.5), pom, 4);
    };
    const colorFn = (x, y, z) => (y > 18.5 ? 0xfffaf3 : y < 4.4 && Math.hypot(x, z) > 18 ? 0xfffaf3 : 0xff8aa8);
    hat.add(solid('hat', f, [-29, -6, -29], [29, 34, 29], 0.9, { colorFn, line: 2, rim: 1.5, layer: 2 }));
    hat.rotation.z = -0.18;
    squash.add(hat);
  }
  // gotinha de suor para o calor
  const sweat = new THREE.Group();
  const sweatDrop = solid('sweat', (x, y, z) => roundCone(x, y, z, [0, 0, 0], [0, 8, 0], 4.2, 0.6),
    [-6, -6, -6], [6, 10, 6], 0.45, { color: 0x9fd6ff, line: 1.4, rim: 1.1, layer: 3 });
  sweat.add(sweatDrop);
  stick(sweat, 38, 24, 4);
  squash.add(sweat);

  // ----- skins de temporada (Virada Estelar) -----
  const skins = {};
  // óculos de estrelinha: duas armações de estrela douradas com ponte, uma peça só
  {
    const ring = (x, y, z, cx, spin) => {
      const c = Math.cos(spin), sn = Math.sin(spin);
      const lx = (x - cx) * c - y * sn, ly = (x - cx) * sn + y * c;
      const d2 = Math.abs(star2(lx, ly + 1.5, 15.5, 0.58)) - 1.7;
      const az = Math.abs(z) - 1.3;
      return Math.hypot(Math.max(d2, 0), Math.max(az, 0)) + Math.min(Math.max(d2, az), 0) - 0.9;
    };
    const f = (x, y, z) => smin(smin(ring(x, y, z, -16, 0.1), ring(x, y, z, 16, -0.1), 1.2),
      roundCone(x, y, z, [-4, 3, 0], [4, 3, 0], 1.6, 1.6), 1.5);
    const g = new THREE.Group();
    g.add(solid('skin-oculos', f, [-36, -18, -5], [36, 19, 5], 0.55, { color: 0xffd76a, line: 1.5, rim: 1.2, layer: 4 }));
    skins['oculos-festa'] = stick(g, 0, 1, 4.2);
    face.add(g);
  }
  // gravatinha de gala: borboleta dourada com nó laranjinha
  {
    const wing = (x, y, z, sx) => roundCone(x, y / 1.45, z / 0.6, [0, 0, 0], [10 * sx, 0, 0], 2.6, 6.4) * 0.6;
    const f = (x, y, z) => smin(smin(wing(x, y, z, -1), wing(x, y, z, 1), 1.5), ellipsoid(x, y, z, 0, 0, 0, 4.4, 5, 3.8), 2);
    const colorFn = (x, y) => (Math.abs(x) < 4.6 ? 0xffb347 : Math.abs(x) > 13 ? 0xffe6a0 : 0xffd76a);
    const g = new THREE.Group();
    g.add(solid('skin-gravata', f, [-19, -12, -6], [19, 12, 6], 0.55, { colorFn, line: 1.6, rim: 1.3, layer: 4 }));
    skins.gravatinha = stick(g, 0, -36, 2.2);
    squash.add(g);
  }
  // chapéu de festa: cone listrado em espiral, faixa dourada e pompom
  const partyHat = new THREE.Group();
  {
    const f = (x, y, z) => {
      const cone = roundCone(x, y, z, [0, 0, 0], [0, 37, 0], 16, 2.2);
      const band = Math.hypot(Math.hypot(x, z) - 15.3, y - 1) - 3.3;
      const pom = sphere(x, y, z, 0, 40.5, 0, 5.6);
      return smin(smin(cone, band, 2), pom, 2.5);
    };
    const colorFn = (x, y, z) => {
      if (y > 36) return 0xfffaf3;
      if (y < 4.6 && Math.hypot(x, z) > 13) return 0xffd76a;
      const k = (y * 0.3 + Math.atan2(z, x) * 1.2732) % 2;   // 4 voltas de listra
      return (k < 0 ? k + 2 : k) < 1 ? 0xff8cb4 : 0xfff6c2;
    };
    partyHat.add(solid('skin-chapeu', f, [-21, -5, -21], [21, 47, 21], 0.8, { colorFn, line: 2, rim: 1.5, layer: 2 }));
    partyHat.rotation.z = -0.26;
    partyHat.scale.setScalar(1.2);
    squash.add(partyHat);
    skins['chapeu-festa'] = partyHat;
  }
  // fogos de artifício: estourinhos de estrelas em volta dele, um atrás do outro
  const fireworks = new THREE.Group();
  const FW_COLORS = [0xff8cb4, 0xffd76a, 0x9fe8c8, 0x9fd6ff, 0xc9b3ff];
  const bursts = [0, 1, 2].map(b => {
    const g = new THREE.Group();
    const sparks = Array.from({ length: 8 }, () => makeStarMesh(0xffd76a, 4.2, -2));
    const trail = makeStarMesh(0xfff6c2, 3, -2);
    g.add(trail, ...sparks);
    fireworks.add(g);
    return { g, sparks, trail, cycle: -1, b };
  });
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function placeBurst(B, cycle) {
    B.cycle = cycle;
    const n = cycle * 3 + B.b;
    const side = hash(n) < 0.5 ? -1 : 1;
    B.cx = side * (48 + hash(n + 0.3) * 34);
    B.cy = 34 + hash(n + 0.6) * 46;
    const color = FW_COLORS[Math.floor(hash(n + 0.9) * FW_COLORS.length)];
    B.sparks.forEach((sp, i) => {
      const c = i % 2 ? 0xfff6c2 : color;
      starMats[c] ||= toonMat(c);
      sp.material = starMats[c];
    });
  }
  function updateFireworks(t) {
    const period = 2.6;
    for (const B of bursts) {
      const tt = t / period + B.b / 3;
      const cycle = Math.floor(tt), p = tt - cycle;
      if (cycle !== B.cycle) placeBurst(B, cycle);
      if (p < 0.28) {
        // subindo
        const k = p / 0.28;
        B.trail.visible = true;
        B.trail.position.set(B.cx, B.cy - 46 * (1 - k) * (1 - k), -30);
        B.trail.scale.setScalar(1);
        B.sparks.forEach(sp => { sp.visible = false; });
      } else {
        // estourou
        const k = (p - 0.28) / 0.72;
        const r = 30 * (1 - (1 - k) ** 3);
        B.trail.visible = false;
        B.sparks.forEach((sp, i) => {
          const a = (i / 8) * Math.PI * 2 + B.b;
          sp.visible = true;
          sp.position.set(B.cx + Math.cos(a) * r, B.cy + Math.sin(a) * r - k * k * 8, -30);
          sp.scale.setScalar(Math.max(0.01, 1.15 - k * k * 1.1));
          sp.rotation.z = a + k * 2;
        });
      }
    }
  }
  root.add(fireworks);
  skins.fogos = fireworks;
  Object.values(skins).forEach(o => { o.visible = false; });

  // sujeirinha
  const dirt = new THREE.Group();
  const dirtMat = flatMat(0x7d6b8f);
  [[-30, -4, 4.5], [-24, 6, 2.6], [30, -26, 5], [14, 34, 3.4], [-8, -40, 3]].forEach(([x, y, r]) => {
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, 16), dirtMat);
    dirt.add(stick(d, x, y, 0.7));
  });
  dirt.visible = false;
  squash.add(dirt);

  // ----- estado e animação -----
  const st = {
    stage: -1, sleeping: false, mood: 'happy', scale: 1, targetScale: 1,
    look: new THREE.Vector2(), lookTarget: new THREE.Vector2(),
    lean: 0, leanTarget: 0, squish: 0, squishV: 0, wiggle: 0, hop: 0,
    nextBlink: 2500, blinkUntil: 0, bob: true, steady: false, cold: false, skins: {},
    color: new THREE.Color(0xb19cff), colorTarget: new THREE.Color(0xb19cff),
  };
  const moodMouth = () => (st.mood === 'tired' ? 'pant' : st.mood);
  setMouth('happy');
  let mouthTimer = null;

  function update(dt, t) {
    const now = t * 1000;
    const sp = st.sleeping ? 0.9 : 2.0;
    st.hop = Math.max(0, st.hop - dt * 3);
    root.position.y = (st.bob ? Math.sin(t * sp) * (st.sleeping ? 2 : 4) : 0) + Math.sin(st.hop * Math.PI) * 18;

    st.scale += (st.targetScale - st.scale) * Math.min(1, dt * 6);
    const breathe = st.sleeping ? 1 + Math.sin(t * 1.6) * 0.025 : 1;
    root.scale.setScalar(st.scale * breathe);

    st.squishV += (-st.squish * 180 - st.squishV * 12) * dt;
    st.squish += st.squishV * dt;
    squash.scale.set(1 + st.squish, 1 - st.squish, 1 + st.squish * 0.5);

    st.look.lerp(st.lookTarget, Math.min(1, dt * 5));
    st.lean += (st.leanTarget - st.lean) * Math.min(1, dt * 6);
    st.wiggle = Math.max(0, st.wiggle - dt);
    if (st.steady) {
      tilt.rotation.set(0, 0, 0);
    } else {
      tilt.rotation.y = st.look.x * 0.42;
      tilt.rotation.x = st.look.y * 0.28;   // mouse embaixo (y da tela cresce para baixo) -> rosto inclina para baixo
      tilt.rotation.z = st.lean + Math.sin(t * 22) * 0.12 * st.wiggle;
    }
    eyesRoot.position.set(st.look.x * 2.6, -st.look.y * 2, 0);

    const ax = armX[st.stage] || 60;
    arms.forEach((a, i) => {
      a.position.set((i ? 1 : -1) * ax, -18 + (st.steady ? 0 : Math.sin(t * 3 + i * Math.PI) * (st.sleeping ? 0.5 : 2.2)), 8);
    });
    orbitStar.position.set(Math.cos(t * 0.8) * 70, 44 + Math.sin(t * 1.6) * 5, Math.sin(t * 0.8) * 44);
    orbitStar.rotation.z = Math.sin(t * 0.9) * 0.35;
    orbitStar.rotation.y = t * 0.8;
    sweatDrop.position.y = -((t * 0.6) % 1) * 10;

    let eyeY = 1;
    if (!st.sleeping) {
      if (now > st.nextBlink) { st.blinkUntil = now + 130; st.nextBlink = now + 2500 + Math.random() * 3500; }
      if (now < st.blinkUntil) eyeY = 0.12;
    }
    // ofegante: olhinhos meio fechados, boca abrindo e fechando, baforadas
    const panting = st.mood === 'tired' && !st.sleeping && shownMouth === mouths.pant;
    puffs.visible = panting;
    if (panting) {
      eyeY *= 0.55;
      const beat = Math.abs(Math.sin(t * 2.6));
      mouths.pant.scale.set(1, 0.6 + beat * 0.6, 1);
      squash.scale.y *= 1 + Math.sin(t * 2.6) * 0.02;
      const m = mouths.pant.position;
      puffs.children.forEach((pf, i) => {
        const k = (t * 0.42 + i / 3) % 1;
        pf.position.set(m.x + 11 + k * 26, m.y - 1 - k * 4, m.z + 6 + k * 6);
        pf.scale.setScalar(0.5 + Math.sin(k * Math.PI) * 0.8);
      });
    } else {
      mouths.pant.scale.set(1, 1, 1);
    }
    eyes.forEach(e => { e.scale.y = eyeY; e.visible = !st.sleeping; });
    closedEyes.visible = st.sleeping;

    if (fireworks.visible) updateFireworks(t);

    st.color.lerp(st.colorTarget, Math.min(1, dt * 2));
    bodyMat.color.copy(st.color);
  }

  const api = {
    group: root, update,
    hitMeshes: () => [...bodies.filter(b => b && b.visible), ...arms.filter(a => a.visible)],
    look(dx, dy) { st.lookTarget.set(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, dy))); },
    setLean(edge) {
      st.leanTarget = !edge ? 0 : edge.includes('left') ? 0.22 : edge.includes('right') ? -0.22 : 0;
    },
    setBob(v) { st.bob = v; },
    setSteady(v) { st.steady = v; },
    squish(amount = 0.18) { st.squishV -= amount * 14; },
    hop() { st.hop = 1; st.squishV += 2; },
    wiggle() { st.wiggle = 1; },
    setSleeping(v) { st.sleeping = v; setMouth(v ? 'sleep' : moodMouth()); api.setSkins(st.skins); },
    setMood(kind) {
      if (st.mood === kind) return;
      st.mood = kind;
      if (!st.sleeping && !mouthTimer) setMouth(moodMouth());
    },
    flashMouth(kind, ms = 900) {
      if (st.sleeping) return;
      setMouth(kind);
      clearTimeout(mouthTimer);
      mouthTimer = setTimeout(() => { mouthTimer = null; setMouth(st.sleeping ? 'sleep' : moodMouth()); }, ms);
    },
    setColor(hex, instant = false) { st.colorTarget.set(hex); if (instant) st.color.set(hex); },
    setStage(i, scale, instant = false) {
      st.targetScale = scale;
      if (instant) st.scale = scale;
      if (st.stage === i) return;
      st.stage = i;
      body(i);
      bodies.forEach((b, j) => { if (b) b.visible = j === i; });
      arms.forEach(a => { a.visible = i >= 1; });
      const f = stageSDF(i);
      placers.forEach(p => p(f));
      if (armX[i] === undefined) {
        let x = 130;
        while (x > 0 && f(x, -18, 8) > 0) x -= 1;
        armX[i] = x - 2;
      }
      dropShine.visible = i === 0;
      rainbow.visible = i >= 3;
      orbitStar.visible = i >= 4;
      hat.position.set(-4, topAt(f, -4, 0) - 7, -2);
      partyHat.position.set(7, topAt(f, 7, 0) - 5, -2);
    },
    setDirty(v) { dirt.visible = v; },
    setOutfit({ cold = false, hot = false } = {}) { st.cold = cold; sweat.visible = hot; api.setSkins(st.skins); },
    // skins de temporada: { head, face, body, effect } com os ids vestidos
    setSkins(equip = {}) {
      st.skins = equip || {};
      const on = new Set(Object.values(st.skins).filter(Boolean));
      for (const [id, obj] of Object.entries(skins)) obj.visible = on.has(id);
      // o chapéu de festa fica no lugar do gorrinho de frio
      hat.visible = !!st.cold && !on.has('chapeu-festa');
      fireworks.visible = on.has('fogos') && !st.sleeping;
    },
  };
  api.setStage(0, 1, true);
  api.setOutfit({});
  return api;
}

// nuvenzinha de cenário / chão (bolhas soldadas numa peça)
export function cloudPuff(key, blobs, color, { k = 5, cell = 1, line = 1.8, rim = 1.4, layer = 0 } = {}) {
  const f = (x, y, z) => {
    let d = 1e9;
    for (const [bx, by, r] of blobs) d = smin(d, ellipsoid(x, y, z, bx, by, 0, r, r, r * 0.8), k);
    return d;
  };
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const [bx, by, r] of blobs) {
    min[0] = Math.min(min[0], bx - r - 3); max[0] = Math.max(max[0], bx + r + 3);
    min[1] = Math.min(min[1], by - r - 3); max[1] = Math.max(max[1], by + r + 3);
    min[2] = Math.min(min[2], -r - 3); max[2] = Math.max(max[2], r + 3);
  }
  return solid(key, f, min, max, cell, { color, line, rim, layer });
}

// ----- cenário do clima (atrás do pet) -----
function buildWeather() {
  const g = new THREE.Group();
  // sol: miolo e raios numa peça só (raios soldados ao miolo)
  const sun = new THREE.Group();
  {
    const rays = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rays.push([[Math.cos(a) * 12, Math.sin(a) * 12, 0], [Math.cos(a) * 24, Math.sin(a) * 24, 0]]);
    }
    const f = (x, y, z) => {
      let d = ellipsoid(x, y, z, 0, 0, 0, 14.5, 14.5, 11);
      for (const [a, b] of rays) d = smin(d, roundCone(x, y, z, a, b, 5, 2.3), 3.5);
      return d;
    };
    const colorFn = (x, y) => (Math.hypot(x, y) < 15.5 ? 0xffd25e : 0xffb347);
    sun.add(solid('sun', f, [-28, -28, -13], [28, 28, 13], 0.7, { colorFn, line: 2, rim: 1.6, layer: -6 }));
  }
  // lua crescente, gordinha
  const moon = new THREE.Group();
  {
    const f = (x, y, z) => smax(ellipsoid(x, y, z, 0, 0, 0, 15, 15, 8), -ellipsoid(x, y, z, 8, 4, 0, 12.5, 12.5, 14), 3);
    moon.add(solid('moon', f, [-18, -18, -11], [18, 18, 11], 0.6, { color: 0xfff1b0, line: 2, rim: 1.6, layer: -6 }));
    for (const [x, y, s] of [[24, 12, 3.4], [-6, 25, 2.6]]) {
      const tw = makeStarMesh(0xfff1b0, s, -6);
      tw.position.set(x, y, 0);
      moon.add(tw);
    }
  }
  const PUFF = [[0, 0, 11], [-11, -3, 8], [11, -3, 8.5], [4, 6, 8]];
  const lightCloud = cloudPuff('puffW', PUFF, 0xffffff, { layer: -5 });
  const greyA = cloudPuff('puffG1', PUFF, 0xc9c5d6, { layer: -5 });
  const greyB = cloudPuff('puffG2', PUFF, 0xb7b2c8, { layer: -5 });
  greyB.scale.setScalar(0.8);
  // gotas de chuva caindo do pet
  const rain = new THREE.Group();
  const dropGeo = sdfGeometry('rain', (x, y, z) => roundCone(x, y, z, [0, 0, 0], [0, 5, 0], 2.5, 0.5), [-4, -4, -4], [4, 7, 4], 0.3);
  const dropMat = toonMat(0x8fd3ff);
  const drops = [];
  for (let i = 0; i < 9; i++) {
    const d = outline(new THREE.Mesh(dropGeo, dropMat), dropGeo, 0, 1.2, 0.9, -4);
    d.userData = { x: -44 + i * 11 + Math.random() * 4, off: Math.random() };
    rain.add(d);
    drops.push(d);
  }
  g.add(sun, moon, lightCloud, greyA, greyB, rain);

  let kind = null, isDay = true, side = 1;
  function layout() {
    const sky = kind && kind !== 'nublado' && kind !== 'chuva';
    const body = isDay ? sun : moon;
    sun.visible = moon.visible = false;
    lightCloud.visible = greyA.visible = greyB.visible = rain.visible = false;
    if (!kind) return;
    body.visible = sky || kind === 'sol-nuvens';
    body.position.set(-78 * side, 72, -70);
    if (kind === 'sol-nuvens') { lightCloud.visible = true; lightCloud.position.set(-62 * side, 60, -60); }
    if (kind === 'nublado' || kind === 'chuva') {
      greyA.visible = greyB.visible = true;
      greyA.position.set(-74 * side, 70, -70);
      greyB.position.set(76 * side, 82, -75);
    }
    rain.visible = kind === 'chuva';
  }
  return {
    group: g,
    pickables: () => [sun, moon, lightCloud, greyA, greyB].filter(o => o.visible),
    set(k, day) { kind = k; isDay = day; layout(); },
    setSide(s) { side = s; layout(); },
    update(dt, t) {
      sun.rotation.z = t * 0.15;
      lightCloud.position.x += Math.sin(t * 0.5) * 0.05;
      greyA.position.x += Math.sin(t * 0.4) * 0.04;
      greyB.position.x += Math.cos(t * 0.35) * 0.04;
      drops.forEach(d => {
        const p = (t * 0.9 + d.userData.off) % 1;
        d.position.set(d.userData.x, -68 - p * 66, 10);
        d.visible = p < 0.92;
      });
    },
  };
}

// Cena pronta para a janela do pet: câmera ortográfica (1 unidade = 1 px).
export function createNimbo(canvas, { width, height, center }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const cx = center[0] - width / 2, cy = height / 2 - center[1];
  const camera = new THREE.OrthographicCamera(-width / 2 - cx, width / 2 - cx, height / 2 - cy, -height / 2 - cy, 1, 1000);
  camera.position.set(0, 0, 400);
  const scene = new THREE.Scene();
  const lights = addLights(scene);
  const pet = buildNimbo();
  scene.add(pet.group);
  const weather = buildWeather();
  scene.add(weather.group);

  // tela (px) <-> mundo
  const toWorld = (x, y) => [x - center[0], center[1] - y];

  // ----- estrelas (minijogo e efeitos) -----
  const fx = [];   // { mesh, kind:'fall'|'burst', vx, vy, life, gold, caught }
  function spawnFalling(screenX, seconds, gold = false) {
    const m = makeStarMesh(gold ? 0xffb347 : 0xffd76a, gold ? 11 : 9.5, 6);
    const [x, y] = toWorld(screenX, -24);
    m.position.set(x, y, 60);
    m.rotation.z = Math.random() * 6;
    scene.add(m);
    const s = { mesh: m, kind: 'fall', vy: -(height + 60) / seconds, spin: (Math.random() - 0.5) * 1.2, gold, caught: false, life: 0 };
    fx.push(s);
    return s;
  }
  function burstStars(n = 3) {
    for (let i = 0; i < n; i++) {
      const m = makeStarMesh(0xffd76a, 6, 6);
      m.position.set((Math.random() - 0.5) * 60, 30 + Math.random() * 20, 70);
      scene.add(m);
      fx.push({ mesh: m, kind: 'burst', vx: (Math.random() - 0.5) * 40, vy: 50 + Math.random() * 30, life: 0, delay: i * 0.1 });
    }
  }
  function catchAt(sx, sy) {
    const [x, y] = toWorld(sx, sy);
    let best = null, bd = 22 * 22;
    for (const s of fx) {
      if (s.kind !== 'fall' || s.caught) continue;
      const d = (s.mesh.position.x - x) ** 2 + (s.mesh.position.y - y) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    best.caught = true; best.life = 0;
    return best;
  }
  function clearStars() {
    fx.splice(0).forEach(s => scene.remove(s.mesh));
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const s = fx[i];
      s.life += dt;
      let dead = false;
      if (s.kind === 'fall') {
        if (s.caught) {
          s.mesh.scale.setScalar(1 + s.life * 4);
          dead = s.life > 0.18;
        } else {
          s.mesh.position.y += s.vy * dt;
          s.mesh.rotation.z += s.spin * dt;
          dead = s.mesh.position.y < -height;
        }
      } else {
        if (s.life < s.delay) { s.mesh.visible = false; continue; }
        s.mesh.visible = true;
        const k = s.life - s.delay;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.scale.setScalar(Math.max(0.01, 1 - k / 1.1));
        dead = k > 1.1;
      }
      if (dead) { scene.remove(s.mesh); fx.splice(i, 1); }
    }
  }

  const t0 = performance.now();
  let last = t0;
  (function frame() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = (now - t0) / 1000;
    pet.update(dt, t);
    weather.update(dt, t);
    updateFx(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  })();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  return {
    ...pet,
    hit(x, y) {
      ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(pet.hitMeshes(), false).length > 0;
    },
    lookAt(x, y) { pet.look((x - center[0]) / 120, (y - center[1]) / 120); },
    lookHome() { pet.look(0, 0); },
    // mouse sobre o sol/lua/nuvenzinhas? devolve a posição na tela do desenho
    hitWeather(x, y) {
      ndc.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      for (const o of weather.pickables()) {
        if (raycaster.intersectObject(o, true).length) {
          const p = o.getWorldPosition(new THREE.Vector3());
          return { x: center[0] + p.x, y: center[1] - p.y };
        }
      }
      return null;
    },
    spawnFalling, catchAt, burstStars, clearStars,
    setWeather({ kind, isDay }) {
      weather.set(kind, isDay);
      // noite: luz mais baixa e azulada; chuva: um pouco mais apagado
      lights.amb.intensity = isDay ? (kind === 'chuva' || kind === 'nublado' ? 1.05 : 1.15) : 0.9;
      lights.sun.intensity = isDay ? 1.5 : 1.1;
      lights.sun.color.set(isDay ? 0xffffff : 0xb8c4ff);
    },
    setWeatherSide(s) { weather.setSide(s); },
  };
}

// Desenha cada fase numa imagem (para o Caderninho)
// retratos: cada item { stage, scale, color, skins, t }
export function renderPortraits(items, size = 120) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  const half = 94;
  const camera = new THREE.OrthographicCamera(-half, half, half + 12, -half + 12, 1, 1000);
  camera.position.set(0, 0, 400);
  const scene = new THREE.Scene();
  const lights = addLights(scene);
  const pet = buildNimbo();
  scene.add(pet.group);
  pet.setBob(false);
  const out = items.map(it => {
    // zoom/dy: aproxima a câmera (ex.: miniatura de uma skin)
    const z = it.zoom || 1, dy = it.dy || 0;
    camera.left = -half / z; camera.right = half / z;
    camera.top = (half + 12) / z + dy; camera.bottom = (-half + 12) / z + dy;
    camera.updateProjectionMatrix();
    pet.setStage(it.stage, it.scale, true);
    pet.setColor(it.color, true);
    pet.setSkins(it.skins || {});
    pet.group.position.x = it.stage === 1 ? -14 : 0;
    pet.update(0, it.t ?? 0.5);
    pet.group.position.y = 0;
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  });
  renderer.dispose();
  renderer.forceContextLoss();
  allLights.delete(lights);   // o navegador limita quantos contextos WebGL ficam abertos
  return out;
}

// retratos das fases; color troca a cor de todas (cor escolhida pelo dono)
export function renderStagePortraits(stages, size = 120, color = null) {
  return renderPortraits(stages.map((s, i) => ({ stage: i, scale: s.scale, color: color || s.color })), size);
}
