// La soie. Simulation XPBD sur CPU + forme cachée décrite par un champ de distance
// (mélange pondéré des cinq sacs : chaque réponse précise la silhouette).
import * as THREE from 'three';
const { min, max, sqrt, abs, sin, cos, floor, exp } = Math;

const NX = 54, NY = 44, NZ = 32, BX = 1.35, BY0 = -.1, BY1 = 1.95, BZ = .78;
const box = (x, y, z, hx, hy, hz, r) => { const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r; return sqrt(max(a, 0) ** 2 + max(b, 0) ** 2 + max(c, 0) ** 2) + min(max(a, b, c), 0) - r; };
const arch = (pts, zc, hz, r) => { // anse vue par la soie : une lame pleine sous la courbe
  const P = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(30), n = P.length;
  return (x, y, z) => {
    let m = 1e9, inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) { const a = P[j], b = P[i], dx = b.x - a.x, dy = b.y - a.y, t = max(0, min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))), u = x - a.x - dx * t, v = y - a.y - dy * t; m = min(m, u * u + v * v); if ((a.y > y) !== (b.y > y) && x < dx * (y - a.y) / dy + a.x) inside = !inside; }
    const d = (inside ? -1 : 1) * sqrt(m) - r * .4, e = abs(z - zc) - hz + r * .6; return sqrt(max(d, 0) ** 2 + max(e, 0) ** 2) + min(max(d, e), 0) - r * .6;
  };
};
const mirror = p => [...p, ...p.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])];
const SHAPES = {
  cinq: () => { const s = arch(mirror([[-.60, .6], [-.555, 1.10], [-.473, 1.29], [-.36, 1.50], [-.24, 1.68], [0, 1.80]]), 0, .14, .12); return (x, y, z) => min(box(x, y - .40, z, .69, .42, .22, .14), s(x, y, z)); },
  loulou: () => { const s = arch(mirror([[-.44, .5], [-.35, 1.12], [-.262, 1.62], [-.15, 1.75], [0, 1.80]]), 0, .15, .12); return (x, y, z) => min(box(x, y - .365, z, .64, .385, .25, .11), s(x, y, z)); },
  kate: () => { const s = arch(mirror([[-.44, .5], [-.352, 1.26], [-.302, 1.49], [-.16, 1.74], [0, 1.79]]), -.02, .15, .12); return (x, y, z) => min(box(x, y - .385, z, .62, .405, .17, .06), s(x, y, z)); },
  jour: () => { const s = arch(mirror([[-.281, .8], [-.281, 1.18], [-.22, 1.48], [0, 1.67]]), 0, .30, .06); return (x, y, z) => min(box(x, y - .555, z, .77, .575, .35, .05), s(x, y, z)); },
  icare: () => { const s = arch(mirror([[-.39, .95], [-.36, 1.27], [-.30, 1.52], [-.20, 1.68], [0, 1.79]]), 0, .13, .10); return (x, y, z) => { const t = max(0, min(1, y / 1.05)); return min(box(x, y - .53, z, .73 + .22 * t, .55, .24 - .10 * t, .07), s(x, y, z)); }; },
};
export class Hidden {
  constructor(ids) {
    this.ids = ids; const n = NX * NY * NZ; this.f = new Float32Array(n);
    this.g = ids.map(id => { const s = SHAPES[id](), a = new Float32Array(n); for (let k = 0, i = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let h = 0; h < NX; h++, i++) a[i] = s(-BX + 2 * BX * h / (NX - 1), BY0 + (BY1 - BY0) * j / (NY - 1), -BZ + 2 * BZ * k / (NZ - 1)); return a; });
    this.w = ids.map(() => 1 / ids.length); this.goal = [...this.w]; this.mixNow();
  }
  mixNow() { const { f, g, w } = this, [a, b, c, d, e] = g, [p, q, r, s, t] = w; for (let i = 0; i < f.length; i++) f[i] = a[i] * p + b[i] * q + c[i] * r + d[i] * s + e[i] * t; }
  /** hauteur attendue de la soie */
  get top() { const x = (NX >> 1), z = NX * NY * (NZ >> 1); for (let j = NY - 1; j >= 0; j--) if (this.f[x + j * NX + z] < 0) return BY0 + (BY1 - BY0) * j / (NY - 1); return 0; }
  update(dt) { let ch = 0; const k = 1 - exp(-dt * 2.6); this.w.forEach((v, i) => { const n = v + (this.goal[i] - v) * k; ch += abs(n - v); this.w[i] = n; }); if (ch > 2e-4) this.mixNow(); }
}

export class Cloth {
  constructor(hidden, { N = 72, size = 3.75 } = {}) {
    this.h = hidden; this.N = N; this.L = size / (N - 1); const n = this.n = N * N;
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    this.time = 0; this.wind = .0; this.windDir = 0; this.gust = null; this.grab = null; this.solid = true; this.energy = 0; this.ax = .95; this.az = .80;
    const F = this.F = N * 2 - 1, g = this.geo = new THREE.BufferGeometry(); this.fp = new Float32Array(F * F * 3); this.fn = new Float32Array(F * F * 3);
    const uv = new Float32Array(F * F * 2), idx = new Uint32Array((F - 1) * (F - 1) * 6);
    for (let j = 0, i = 0, k = 0; j < F; j++) for (let a = 0; a < F; a++, i++) { uv[i * 2] = a / (F - 1); uv[i * 2 + 1] = j / (F - 1); if (a < F - 1 && j < F - 1) { idx[k++] = i; idx[k++] = i + F; idx[k++] = i + 1; idx[k++] = i + 1; idx[k++] = i + F; idx[k++] = i + F + 1; } }
    g.setAttribute('position', new THREE.BufferAttribute(this.fp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.fn, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.reset();
  }
  reset(y = 2.75) {
    const { N, L, p, v, q } = this, c = cos(.42), s = sin(.42); v.fill(0);
    for (let j = 0, i = 0; j < N; j++) for (let a = 0; a < N; a++, i += 3) { const u = (a - (N - 1) / 2) * L, w = (j - (N - 1) / 2) * L, r = u * u + w * w; p[i] = (u * c - w * s) * .97; p[i + 2] = (u * s + w * c) * .97; p[i + 1] = y + .22 * sin(u * 2.1 + 1) * cos(w * 1.7) + .16 * sin(w * 3.1 + u) - r * .05; }
    q.set(p); this.grab = null; this.solid = true; this.fall = 0; this.surface();
  }
  /** Saisit les particules autour d'un point ; elles suivront this.grab.to */
  take(pt, r = .2) { const { p, n } = this, ids = [], off = []; for (let i = 0; i < n; i++) { const x = p[i * 3] - pt.x, y = p[i * 3 + 1] - pt.y, z = p[i * 3 + 2] - pt.z, d = x * x + y * y + z * z; if (d < r * r) { ids.push(i); off.push(x, y, z); } } this.grab = { ids, off, to: pt.clone(), gather: 1 }; return ids.length; }
  /** Particule la plus proche d'un rayon (côté caméra) */
  pick(ray, reach = .16) { const { p, n } = this, o = ray.origin, d = ray.direction; let best = 1e9, id = -1; for (let i = 0; i < n; i++) { const x = p[i * 3] - o.x, y = p[i * 3 + 1] - o.y, z = p[i * 3 + 2] - o.z, t = x * d.x + y * d.y + z * d.z, u = x * x + y * y + z * z - t * t; if (u < reach * reach) { const s = t + u * 20; if (s < best) { best = s; id = i; } } } return id < 0 ? null : new THREE.Vector3(p[id * 3], p[id * 3 + 1], p[id * 3 + 2]); }
  push(at, dx, dy, dz, r = .42) { const { p, v, n } = this; for (let i = 0; i < n * 3; i += 3) { const x = p[i] - at.x, y = p[i + 1] - at.y, z = p[i + 2] - at.z, d = (x * x + y * y + z * z) / (r * r); if (d < 1) { const k = (1 - d) * (1 - d) * (p[i + 1] > 1.1 ? .35 : 1); v[i] += dx * k; v[i + 1] += dy * k; v[i + 2] += dz * k; } } }
  step(dt, sub = 7) {
    const { N, L, p, q, v, n } = this, h = dt / sub, G = -7.2, drag = exp(-h * (this.solid ? 1.5 : .5)), D2 = L * Math.SQRT2;
    this.time += dt; const T = this.time, W = this.wind, wx = cos(this.windDir), g = this.grab, ax = this.ax, az = this.az;
    let mx = 0, mz = 0; for (let i = 0; i < n * 3; i += 3) { mx += p[i]; mz += p[i + 2]; } const pull = this.solid ? 16 : 0; mx *= pull / n; mz *= pull / n;
    const cs = .9e-7 / (h * h), cb = 3.4e-5 / (h * h), S3 = N * 3;
    const link = (a, b, r, c) => { const x = p[a] - p[b], y = p[a + 1] - p[b + 1], z = p[a + 2] - p[b + 2], l = sqrt(x * x + y * y + z * z) + 1e-9, k = (l - r) / ((2 + c) * l); p[a] -= x * k; p[a + 1] -= y * k; p[a + 2] -= z * k; p[b] += x * k; p[b + 1] += y * k; p[b + 2] += z * k; };
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < n * 3; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2];
        const a = sin(x * 1.9 + T * 1.3 + z) * cos(y * 2.3 - T * .9), w = W * (.55 + .45 * a) + .10 * a;
        v[i] = (v[i] + h * (w * wx * 5 - mx)) * drag; v[i + 1] = (v[i + 1] + h * (G + W * a * 1.6)) * drag; v[i + 2] = (v[i + 2] + h * (w * 1.8 * sin(x * 2.2 + T * 1.7) - W * .4 - mz)) * drag;
        q[i] = x; q[i + 1] = y; q[i + 2] = z; p[i] = x + v[i] * h; p[i + 1] = y + v[i + 1] * h; p[i + 2] = z + v[i + 2] * h;
      }
      const fw = s & 1; // balayage alterné
      for (let jj = 0; jj < N; jj++) { const j = fw ? N - 1 - jj : jj; for (let aa = 0; aa < N; aa++) { const a = fw ? N - 1 - aa : aa, i = (j * N + a) * 3; if (a < N - 1) link(i, i + 3, L, cs); if (j < N - 1) link(i, i + S3, L, cs); if (a < N - 1 && j < N - 1) { link(i, i + S3 + 3, D2, 25); link(i + 3, i + S3, D2, 25); } if (a < N - 2) link(i, i + 6, 2 * L, cb); if (j < N - 2) link(i, i + 2 * S3, 2 * L, cb); } }
      if (g) for (let k = 0; k < g.ids.length; k++) { const i = g.ids[k] * 3, e = .35; p[i] += (g.to.x + g.off[k * 3] * g.gather - p[i]) * e; p[i + 1] += (g.to.y + g.off[k * 3 + 1] * g.gather - p[i + 1]) * e; p[i + 2] += (g.to.z + g.off[k * 3 + 2] * g.gather - p[i + 2]) * e; }
      if (this.solid && !g) { const m = (N - 1) / 2 | 0; for (let j = m - 3; j <= m + 4; j++) for (let a = m - 3; a <= m + 4; a++) { const i = (j * N + a) * 3; p[i] *= .97; p[i + 2] *= .97; } } // le centre du carré reste au-dessus du sac
      if (this.solid) this.collide(ax, az);
      const ih = 1 / h; for (let i = 0; i < n * 3; i++) { let u = (p[i] - q[i]) * ih; v[i] = u > 14 ? 14 : u < -14 ? -14 : u; }
    }
    let e = 0; for (let i = 0; i < n * 3; i += 21) e += abs(v[i]) + abs(v[i + 1]); this.energy = e / (n / 7);
    this.surface();
  }
  get slumped() { let m = -9; for (let i = 1; i < this.n * 3; i += 3) if (this.p[i] > m) m = this.p[i]; return m < this.h.top - .22; }
  collide(ax, az) {
    const { p, q, n, h } = this, f = h.f, sx = (NX - 1) / (2 * BX), sy = (NY - 1) / (BY1 - BY0), sz = (NZ - 1) / (2 * BZ), R = .018, J = NX, K = NX * NY, crest = h.top - .30;
    for (let i = 0; i < n * 3; i += 3) {
      let x = p[i], y = p[i + 1], z = p[i + 2], hit = 0;
      if (x > -BX && x < BX && y > BY0 && y < BY1 && z > -BZ && z < BZ) {
        const gx = (x + BX) * sx, gy = (y - BY0) * sy, gz = (z + BZ) * sz, a = min(NX - 2, floor(gx)), b = min(NY - 2, floor(gy)), c = min(NZ - 2, floor(gz)), u = gx - a, v = gy - b, w = gz - c, o = a + b * J + c * K;
        const A = f[o], B = f[o + 1], C = f[o + J], D = f[o + J + 1], E = f[o + K], F = f[o + K + 1], H = f[o + K + J], I = f[o + K + J + 1];
        const ab = A + (B - A) * u, cd = C + (D - C) * u, ef = E + (F - E) * u, hi = H + (I - H) * u, d0 = ab + (cd - ab) * v, d1 = ef + (hi - ef) * v, d = d0 + (d1 - d0) * w;
        if (d < R) {
          let nx = (((B - A) * (1 - v) + (D - C) * v) * (1 - w) + ((F - E) * (1 - v) + (I - H) * v) * w) * sx, ny = ((cd - ab) * (1 - w) + (hi - ef) * w) * sy, nz = (d1 - d0) * sz; const l = sqrt(nx * nx + ny * ny + nz * nz) + 1e-6, k = min(.05, (R - d) / max(l, .4)) / l; x += nx * k; y += ny * k; z += nz * k; hit = ny > l * .45 ? (y > crest ? 1.56 : 1) : .42; // au sommet la soie adhère : sinon elle finit par glisser des anses étroites
        }
      }
      // socle de marbre
      if (y < R && x > -ax - R && x < ax + R && z > -az - R && z < az + R) {
        const dy = R - y, dx = ax + R - abs(x), dz = az + R - abs(z); hit = .36;
        if (dy <= dx && dy <= dz) { y = R; hit = .8; } else if (dx < dz) x = x < 0 ? -ax - R : ax + R; else z = z < 0 ? -az - R : az + R;
      }
      if (hit) { const k = hit * .62; q[i] += (x - q[i]) * k; q[i + 1] += (y - q[i + 1]) * k; q[i + 2] += (z - q[i + 2]) * k; }
      p[i] = x; p[i + 1] = y; p[i + 2] = z;
    }
  }
  /** Surface lissée ×2 + normales */
  surface() {
    const { N, F, p, fp, fn } = this, R = F * 3;
    for (let j = 0; j < N; j++) { const o = j * 2 * R; for (let a = 0; a < N; a++) { const i = (j * N + a) * 3, k = o + a * 6; fp[k] = p[i]; fp[k + 1] = p[i + 1]; fp[k + 2] = p[i + 2]; if (a < N - 1) { const l = a ? i - 3 : i, r = i + 3, s = a < N - 2 ? i + 6 : r; for (let c = 0; c < 3; c++) fp[k + 3 + c] = (9 * (p[i + c] + p[r + c]) - p[l + c] - p[s + c]) * .0625; } } }
    for (let j = 0; j < N - 1; j++) { const o = (j * 2 + 1) * R, a = o - R, b = o + R, l = j ? a - 2 * R : a, r = j < N - 2 ? b + 2 * R : b; for (let i = 0; i < R; i++) fp[o + i] = (9 * (fp[a + i] + fp[b + i]) - fp[l + i] - fp[r + i]) * .0625; }
    for (let j = 0; j < F; j++) { const u = j ? -R : 0, d = j < F - 1 ? R : 0; for (let a = 0; a < F; a++) { const k = j * R + a * 3, l = a ? -3 : 0, r = a < F - 1 ? 3 : 0, x1 = fp[k + r] - fp[k + l], y1 = fp[k + r + 1] - fp[k + l + 1], z1 = fp[k + r + 2] - fp[k + l + 2], x2 = fp[k + d] - fp[k + u], y2 = fp[k + d + 1] - fp[k + u + 1], z2 = fp[k + d + 2] - fp[k + u + 2]; let nx = y2 * z1 - z2 * y1, ny = z2 * x1 - x2 * z1, nz = x2 * y1 - y2 * x1; const q = 1 / (sqrt(nx * nx + ny * ny + nz * nz) + 1e-12); fn[k] = nx * q; fn[k + 1] = ny * q; fn[k + 2] = nz * q; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}

/** Les quatre matières de la première question. */
export const FABRICS = {
  satin:   { color: '#08080a', roughness: .36, metalness: 0, sheen: .35, sheenRoughness: .3, sheenColor: '#8f929c', clearcoat: .0, clearcoatRoughness: .3, anisotropy: .55, ior: 1.75, env: 1.15, wind: 1 },
  velours: { color: '#050406', roughness: .95, metalness: 0, sheen: 1, sheenRoughness: .40, sheenColor: '#d5ccd9', clearcoat: 0, clearcoatRoughness: .5, anisotropy: 0, ior: 1.3, env: 1.5, wind: .6 },
  vinyle:  { color: '#020203', roughness: .16, metalness: 0, sheen: 0, sheenRoughness: .5, sheenColor: '#000000', clearcoat: 1, clearcoatRoughness: .035, anisotropy: 0, ior: 1.8, env: 1, wind: .8 },
  lame:    { color: '#d9a955', roughness: .27, metalness: 1, sheen: 0, sheenRoughness: .5, sheenColor: '#000000', clearcoat: .15, clearcoatRoughness: .2, anisotropy: .5, ior: 1.5, env: .85, wind: 1 },
};
export function clothMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, sheen: .35, clearcoat: .01, anisotropy: .5 });
  const cur = {}; for (const k in FABRICS.satin) cur[k] = k.includes('olor') ? new THREE.Color(FABRICS.satin[k]) : FABRICS.satin[k];
  let goal = FABRICS.satin; const c = new THREE.Color();
  const put = () => { m.color.copy(cur.color); m.sheenColor.copy(cur.sheenColor); for (const k of ['roughness', 'metalness', 'sheenRoughness', 'clearcoatRoughness', 'ior']) m[k] = cur[k]; m.sheen = max(.001, cur.sheen); m.clearcoat = max(.001, cur.clearcoat); m.anisotropy = max(.001, cur.anisotropy); m.envMapIntensity = cur.env; };
  put();
  return { m, set: n => { goal = FABRICS[n]; }, update(dt) { const k = 1 - exp(-dt * 5.5); for (const n in cur) cur[n].isColor ? cur[n].lerp(c.set(goal[n]), k) : cur[n] += (goal[n] - cur[n]) * k; put(); } };
}
