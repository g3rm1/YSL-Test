// Boîte à outils de modelage : surfaces paramétriques, rubans, chaînes.
import * as THREE from 'three';
export const { PI, sin, cos, abs, pow, sqrt, min, max, sign, exp, floor } = Math;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Surface z=f(u,v) quelconque. fn(u,v,out) écrit out[0..2]; u,v ∈ [0,1]. */
export function surface(fn, nu, nv, { flip = false, uvScale = [1, 1], closeU = false } = {}) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [];
  const o = [0, 0, 0];
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    fn(i / nu, j / nv, o);
    pos[k * 3] = o[0]; pos[k * 3 + 1] = o[1]; pos[k * 3 + 2] = o[2];
    uv[k * 2] = i / nu * uvScale[0]; uv[k * 2 + 1] = j / nv * uvScale[1];
    if (i < nu && j < nv) {
      const a = k, b = k + 1, c = k + nu + 1, d = c + 1;
      flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (closeU) { // raccord des normales sur la couture
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1), b = a + nu;
      const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}
// répartition resserrée vers les bords (−1..1)
const edgeSpace = t => { const s = t * 2 - 1; return sin(s * PI / 2) * .75 + s * .25; };

/** Coussin : deux faces bombées cousues sur un même contour. */
export function pillow({ hw, y, depth, quilt = () => 0, a = 2.6, b = .5, nu = 200, nv = 160, zOff = 0, uv = [4, 3], faces = [1, -1] }) {
  return faces.map(s => surface((U, V, o) => {
    const u = edgeSpace(U), v = edgeSpace(V), t = (v + 1) / 2;
    const p = pow(max(0, 1 - pow(abs(u), a)), b) * pow(max(0, 1 - pow(abs(v), a)), b);
    const x = hw(t) * u, yy = y(t, u);
    o[0] = x; o[1] = yy; o[2] = s * (depth(t) * p + quilt(x, yy) * smooth(p, 0, .5)) + zOff;
  }, nu, nv, { flip: s < 0, uvScale: uv }));
}

/** Bloc aux arêtes douces, section rectangle arrondi, avec profil libre. */
export function slab({ w, d, h, r = .03, rc = .05, taperW = 0, taperD = 0, y0 = 0, nu = 96, nv = 40, uv = [6, 2] }) {
  const path = []; const seg = 7;
  path.push([min(w, d) * .999, 0]);
  for (let i = 0; i <= seg; i++) { const t = i / seg * PI / 2; path.push([r * (1 - sin(t)), r * (1 - cos(t))]); }
  for (let i = 1; i < 14; i++) path.push([0, r + (h - 2 * r) * i / 14]);
  for (let i = 0; i <= seg; i++) { const t = i / seg * PI / 2; path.push([r * (1 - cos(t)), h - r + r * sin(t)]); }
  path.push([min(w, d) * .999, h]);
  const n = path.length - 1;
  return surface((U, V, o) => {
    const k = min(n, Math.round(V * n)), [ins, yy] = path[k], t = yy / h;
    const W = max(1e-4, w - ins - taperW * t), D = max(1e-4, d - ins - taperD * t), R = min(rc, W, D) * (ins > r ? max(0, 1 - ins / min(w, d)) : 1);
    const [x, z] = rrect(W, D, R, U); o[0] = x; o[1] = yy + y0; o[2] = z;
  }, nu, n, { uvScale: uv, flip: true, closeU: true });
}
export function rrect(W, D, R, s) {
  // 4 côtés + 4 arrondis, répartition fixe pour des mailles régulières
  const q = (s * 4) % 4, k = floor(q), f = q - k, c = .22;
  const side = (hx, hz) => { // parcours d'un quart : demi-côté → coin → demi-côté
    if (f < .5 - c) return [hx, mix(0, hz - R, f / (.5 - c))];
    if (f < .5 + c) { const a = (f - .5 + c) / (2 * c) * PI / 2; return [hx - R + R * cos(a), hz - R + R * sin(a)]; }
    return [mix(hx - R, 0, (f - .5 - c) / (.5 - c)), hz];
  };
  if (k === 0) return side(W, D);
  if (k === 1) { const [a, b] = side(D, W); return [-b, a]; }
  if (k === 2) { const [a, b] = side(W, D); return [-a, -b]; }
  const [a, b] = side(D, W); return [b, -a];
}

export const curve = (pts, closed = false, tension = .5) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal', tension);

/** Ruban de cuir (bandoulière) à tranche arrondie. dir(t) → vecteur largeur. */
export function ribbon(c, width, thick, dir, n = 160, uv = [1, 14]) {
  const P = c.getSpacedPoints(n), tan = P.map((_, i) => new THREE.Vector3().subVectors(P[min(n, i + 1)], P[max(0, i - 1)]).normalize());
  const m = 28, B = new THREE.Vector3(), N = new THREE.Vector3();
  return surface((U, V, o) => {
    const i = Math.round(V * n), T = tan[i], w = (typeof width === 'function' ? width(V) : width) / 2;
    B.copy(dir(V)).addScaledVector(T, -B.dot(T)).normalize(); N.crossVectors(T, B);
    const a = U * 2 * PI, ca = cos(a), sa = sin(a);
    const x = w * sign(ca) * pow(abs(ca), .28), z = thick / 2 * sign(sa) * pow(abs(sa), .55);
    const cap = V < .004 || V > .996 ? 0 : 1;
    o[0] = P[i].x + B.x * x * cap + N.x * z * cap; o[1] = P[i].y + B.y * x * cap + N.y * z * cap; o[2] = P[i].z + B.z * x * cap + N.z * z * cap;
  }, m, n, { uvScale: uv, closeU: true });
}
export const tube = (c, r, n = 120, m = 18) => new THREE.TubeGeometry(c, n, r, m, false);

/** Chaîne gourmette : maillons torsadés instanciés le long d'une courbe. */
export function chain(c, mat, { size = .034, wire = .0095, pitch = .043, squash = .7 } = {}) {
  const L = c.getLength(), n = Math.round(L / pitch), g = new THREE.TorusGeometry(size, wire, 10, 22); g.scale(1.12, squash, 1);
  const im = new THREE.InstancedMesh(g, mat, n + 1), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion(), tw = new THREE.Quaternion();
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPointAt(t); X.copy(c.getTangentAt(t));
    Y.crossVectors(up, X); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); Z.crossVectors(X, Y);
    M.makeBasis(X, Y, Z); q.setFromRotationMatrix(M); tw.setFromAxisAngle(new THREE.Vector3(1, 0, 0), .62 + (i % 2) * .5); q.multiply(tw);
    M.compose(p, q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M);
  }
  im.castShadow = im.receiveShadow = true; return im;
}
