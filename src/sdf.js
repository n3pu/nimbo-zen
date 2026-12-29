// Formas "fofas" a partir de funções de distância (SDF).
// Várias bolhas viram UMA superfície com união suave, então o contorno segue a
// silhueta inteira (sem círculos sobrepostos) e as partes ficam coladas.
import * as THREE from './vendor/three.module.js';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
// união suave (polinomial): k = raio da "solda" entre as formas
export function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}
export const smax = (a, b, k) => -smin(-a, -b, k);

export const sphere = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
// cone de pontas redondas de a (raio r1) até b (raio r2)
export function roundCone(x, y, z, a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const yy = px * bx + py * by + pz * bz, zz = yy - l2;
  const xx = px * l2 - bx * yy, xy = py * l2 - by * yy, xz = pz * l2 - bz * yy;
  const x2 = xx * xx + xy * xy + xz * xz, y2 = yy * yy * l2, z2 = zz * zz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
}
// estrela de 5 pontas em 2D (ponta para cima); rf = quão "funda" é a cintura
export function star2(x, y, r, rf) {
  const k1x = 0.809016994375, k1y = -0.587785252292, k2x = -k1x, k2y = k1y;
  x = Math.abs(x);
  let d = 2 * Math.max(k1x * x + k1y * y, 0); x -= d * k1x; y -= d * k1y;
  d = 2 * Math.max(k2x * x + k2y * y, 0); x -= d * k2x; y -= d * k2y;
  x = Math.abs(x); y -= r;
  const bax = rf * -k1y - 0, bay = rf * k1x - 1;
  const h = clamp((x * bax + y * bay) / (bax * bax + bay * bay), 0, r);
  const qx = x - bax * h, qy = y - bay * h;
  return Math.hypot(qx, qy) * Math.sign(y * bax - x * bay);
}
// estrela "almofadinha": mais grossa no meio, bordas arredondadas
export function puffyStar(R) {
  const e = R * 0.1, th = R * 0.34, inner = R - e * 1.05;
  return (x, y, z) => {
    const d2 = star2(x, y, inner, 0.62);
    const t = th * (0.3 + 0.7 * Math.sqrt(clamp(-d2 / (R * 0.38), 0, 1)));
    const az = Math.abs(z) - t;
    return Math.hypot(Math.max(d2, 0), Math.max(az, 0)) + Math.min(Math.max(d2, az), 0) - e;
  };
}

function gradient(f, x, y, z, e, out) {
  out[0] = f(x + e, y, z) - f(x - e, y, z);
  out[1] = f(x, y + e, z) - f(x, y - e, z);
  out[2] = f(x, y, z + e) - f(x, y, z - e);
  return out;
}

// Superfície (surface nets) da região f < 0 dentro da caixa [min, max].
// Devolve BufferGeometry indexada com normais suaves (do gradiente da SDF).
export function polygonize(f, min, max, cell, colorFn) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const vals = new Float32Array(nx * ny * nz);
  const idx = (i, j, k) => i + nx * (j + ny * k);
  // amostra em blocos de 4x4x4: longe da superfície o bloco inteiro tem o mesmo sinal,
  // então só os blocos perto da casca são calculados ponto a ponto
  const B = 4, far = B * cell * 0.87 * 1.6 + 2 * cell;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const ei = Math.min(bi + B, nx), ej = Math.min(bj + B, ny), ek = Math.min(bk + B, nz);
    const dc = f(min[0] + ((bi + ei - 1) / 2) * cell, min[1] + ((bj + ej - 1) / 2) * cell, min[2] + ((bk + ek - 1) / 2) * cell);
    const skip = Math.abs(dc) > far;
    for (let k = bk; k < ek; k++) for (let j = bj; j < ej; j++) for (let i = bi; i < ei; i++) {
      vals[idx(i, j, k)] = skip ? dc : f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
    }
  }
  const cx = nx - 1, cy = ny - 1;
  const cidx = (i, j, k) => i + cx * (j + cy * k);
  const cellVert = new Int32Array(cx * cy * (nz - 1)).fill(-1);
  const pos = [];
  const cv = new Float32Array(8);
  const EDGES = [];
  for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) if (!(c & bit)) EDGES.push([c, c | bit]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      cv[c] = vals[idx(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))];
      if (cv[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
      n++;
    }
    cellVert[cidx(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
  }
  const quads = [];
  const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) quads.push(a, b, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if ((vals[idx(i, j, k)] < 0) !== (vals[idx(i + 1, j, k)] < 0))
      quad(cellVert[cidx(i, j - 1, k - 1)], cellVert[cidx(i, j, k - 1)], cellVert[cidx(i, j, k)], cellVert[cidx(i, j - 1, k)]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if ((vals[idx(i, j, k)] < 0) !== (vals[idx(i, j + 1, k)] < 0))
      quad(cellVert[cidx(i - 1, j, k - 1)], cellVert[cidx(i, j, k - 1)], cellVert[cidx(i, j, k)], cellVert[cidx(i - 1, j, k)]);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if ((vals[idx(i, j, k)] < 0) !== (vals[idx(i, j, k + 1)] < 0))
      quad(cellVert[cidx(i - 1, j - 1, k)], cellVert[cidx(i, j - 1, k)], cellVert[cidx(i, j, k)], cellVert[cidx(i - 1, j, k)]);
  }

  // aproxima os vértices da superfície exata e pega normais suaves
  const nv = pos.length / 3;
  const P = new Float32Array(pos), N = new Float32Array(nv * 3), g = [0, 0, 0], e = cell * 0.15;
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (let it = 0; it < 3; it++) {
      const d = f(x, y, z);
      gradient(f, x, y, z, e, g);
      const gl = (g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) / (4 * e * e);
      if (gl < 1e-8) break;
      const s = d / gl / (2 * e);
      x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
    }
    gradient(f, x, y, z, e, g);
    const l = Math.hypot(g[0], g[1], g[2]) || 1;
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    N[v * 3] = g[0] / l; N[v * 3 + 1] = g[1] / l; N[v * 3 + 2] = g[2] / l;
  }
  // triângulos virados para fora (confere com a normal)
  const index = [];
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]];
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    const ok = fx * (N[a * 3] + N[c * 3]) + fy * (N[a * 3 + 1] + N[c * 3 + 1]) + fz * (N[a * 3 + 2] + N[c * 3 + 2]) > 0;
    // divide pela diagonal mais curta (menos triângulos finos)
    const dAC = (P[a * 3] - P[c * 3]) ** 2 + (P[a * 3 + 1] - P[c * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[c * 3 + 2]) ** 2;
    const dBD = (P[b * 3] - P[d * 3]) ** 2 + (P[b * 3 + 1] - P[d * 3 + 1]) ** 2 + (P[b * 3 + 2] - P[d * 3 + 2]) ** 2;
    const t = dAC <= dBD ? [a, b, c, a, c, d] : [a, b, d, b, c, d];
    if (!ok) for (let i = 0; i < 6; i += 3) [t[i + 1], t[i + 2]] = [t[i + 2], t[i + 1]];
    index.push(...t);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (colorFn) {
    const C = new Float32Array(nv * 3), col = new THREE.Color();
    for (let v = 0; v < nv; v++) {
      col.set(colorFn(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
      C[v * 3] = col.r; C[v * 3 + 1] = col.g; C[v * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  }
  geo.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  return geo;
}

// casca deslocada pela normal (para contorno de espessura uniforme)
export function offsetGeometry(geo, d) {
  const p = geo.attributes.position.array, n = geo.attributes.normal.array;
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = p[i] + n[i] * d;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('normal', geo.attributes.normal);
  if (geo.index) g.setIndex(geo.index);
  g.computeBoundingSphere();
  return g;
}

// ponto da superfície visto de frente em (x, y), com a normal
export function surfaceAt(f, x, y, zTop = 140) {
  let z = zTop, prev = f(x, y, z);
  for (; z > -60; z -= 1.5) {
    const v = f(x, y, z);
    if (v < 0) {
      let hi = z + 1.5, lo = z;
      for (let i = 0; i < 14; i++) { const m = (hi + lo) / 2; if (f(x, y, m) < 0) lo = m; else hi = m; }
      z = (hi + lo) / 2;
      break;
    }
    prev = v;
  }
  const g = gradient(f, x, y, z, 0.3, [0, 0, 0]);
  const n = new THREE.Vector3(...g).normalize();
  return { p: new THREE.Vector3(x, y, z), n };
}
// topo da forma acima de (x, z)
export function topAt(f, x, z, yTop = 160) {
  for (let y = yTop; y > -100; y -= 1) if (f(x, y, z) < 0) return y;
  return 0;
}
