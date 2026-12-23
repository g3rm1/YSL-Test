// Les cinq sacs, modelés entièrement en code d'après les photos produit. y=0 : dessus du socle.
// Les cotes viennent des photos (pixels × échelle) ; seules les chaînes de Kate et Loulou sont raccourcies pour tenir dans l'image.
import * as THREE from 'three';
import { PI, sin, cos, abs, pow, sqrt, min, max, exp, sign, clamp, mix, smooth, surface, slab, curve, ribbon, tube, chain } from './geo.js';
import { monogram } from './monogram.js';

const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1);
const add = (G, m, ...gs) => gs.flat().forEach(g => G.add(g.isObject3D ? g : mesh(g, m)));
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
const edge = t => { const s = t * 2 - 1; return sin(s * PI / 2) * .75 + s * .25; };
const round = d => { const k = 1 - clamp(d); return sqrt(max(0, 1 - k * k)); }; // quart de rond pour les tranches

/** Couture : petits points le long de lignes brisées [[Vector3…]…] */
function stitch(M, lines, { pitch = .0165, len = .0105, r = .0017 } = {}) {
  const A = [], d = V3(0, 0, 0);
  for (const L of lines) { let rest = pitch / 2; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], l = a.distanceTo(b); if (l < 1e-6) continue; d.subVectors(b, a).divideScalar(l); let t = rest; for (; t < l; t += pitch) A.push([a.clone().addScaledVector(d, t), d.clone()]); rest = t - l; } }
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, len, 5, 1), M.thread, A.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V3(1, 1, 1);
  A.forEach(([p, t], i) => im.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(Y, t), one))); im.receiveShadow = true; return im;
}

// ————— construction « deux panneaux + soufflet + passepoil »
const corner = (u, h, r) => { const d = abs(u) * h - (h - r); return d > 0 ? r - sqrt(max(0, r * r - d * d)) : 0; };
function outline(hw, yT, r) { // du coin haut gauche au coin haut droit, par le bas
  const h = hw(r), L = [...range(30, t => { const y = mix(yT, r, t); return [-hw(y), y]; }), ...range(16, t => [-h + r - r * cos(t * PI / 2), r - r * sin(t * PI / 2)]).slice(1), ...range(20, t => [mix(-h + r, 0, t), 0]).slice(1)];
  return [...L, ...L.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
}
function gusset(L, zE, bulge, uv = [1, 10]) {
  const yT = L[0][1], n = L.length - 1, N = L.map((_, i) => { const a = L[max(0, i - 1)], b = L[min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [y / l, -x / l]; });
  return surface((U, V, o) => { const i = Math.round(V * n), w = U * 2 - 1, k = bulge * (1 - w * w) * mix(.25, 1, smooth(yT - L[i][1], 0, yT * .55)); o[0] = L[i][0] + N[i][0] * k; o[1] = max(.002, L[i][1] + N[i][1] * k * (L[i][1] < .02 ? .2 : 1)); o[2] = w * zE(L[i][1]); }, 20, n, { uvScale: uv });
}
const piping = (L, zE, s, r = .0105) => tube(curve(L.filter((_, i) => i % 2 === 0 || i === L.length - 1).map(([x, y]) => [x, max(r, y), s * zE(y)])), r, 260, 10);
/** Panneau : z(x, y, u, v) donne le galbe ; renvoie la surface et la fonction z(x, y) */
function panel({ hw, top, r, z, s = 1, nu = 220, nv = 160, uv = [5, 3], shear = 0 }) {
  const h = hw(r), g = surface((U, V, o) => { const u = edge(U), b = corner(u, h, r), t = top(u); let v = edge(V) * .5 + .5; if (shear) v = clamp((mix(-shear * h, t, V) + shear * abs(u) * h - b) / (t - b)); const y = mix(b, t, v), x = u * hw(max(y, r)); o[0] = x; o[1] = y; o[2] = s * z(x, y, u, v); }, nu, nv, { flip: s < 0, uvScale: uv });
  return [g, (x, y) => { const u = clamp(x / hw(max(y, r)), -1, 1), b = corner(u, h, r); return s * z(x, y, u, clamp((y - b) / (top(u) - b))); }];
}
/** Rabat : part du dos, passe sur le dessus, descend jusqu'à yEnd(x) */
function flap({ W, H, roll, back, yEnd, zF, zB, th, quilt = () => 0, r = .013, sq = .72, nu = 240, nv = 260, uv = [5, 5] }) {
  const y0 = H - roll, N = 90, memo = new Map();
  const over = x => { // passage sur le dessus, mesuré à sa vraie longueur pour que les coutures filent sans cassure
    if (memo.has(x)) return memo.get(x); const f = zF(x, y0), b = zB(x, y0), P = range(N, t => { const c = cos(t * PI), q = max(0, sin(t * PI)); return [y0 + roll * pow(q, sq), -sign(c) * pow(abs(c), sq) * (c > 0 ? b : f)]; }), S = [0];
    for (let i = 1; i <= N; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const o = { P, S, len: S[N] }; memo.set(x, o); return o; };
  const Lm = back + over(0).len + y0 - yEnd(0); // rangées parallèles au bord du rabat
  return surface((U, V, o) => {
    const u = edge(U), x = W * u, A = over(x), arc = A.len, L = back + arc + y0 - yEnd(x), s = max(0, V < .95 ? L - mix(Lm, r, V / .95) : L - (1 - V) / .05 * r);
    let y, z, ny, nz, yq;
    if (s < back) { y = y0 - back + s; z = -zB(x, y); ny = 0; nz = -1; yq = y; }
    else if (s < back + arc) { const l = s - back; let i = 1; while (i < N && A.S[i] < l) i++; const [a, b] = [A.P[i - 1], A.P[i]], t = (l - A.S[i - 1]) / (A.S[i] - A.S[i - 1]), h = Math.hypot(b[0] - a[0], b[1] - a[1]), c = A.P[max(0, i - 3)], d = A.P[min(N, i + 2)], g = Math.hypot(d[0] - c[0], d[1] - c[1]); y = mix(a[0], b[0], t); z = mix(a[1], b[1], t); ny = (d[1] - c[1]) / g; nz = -(d[0] - c[0]) / g; yq = y0 + arc - l; }
    else { y = y0 - (s - back - arc); z = zF(x, y); ny = 0; nz = 1; yq = y; }
    const dE = min(W - abs(x), L - s), k = th * round(dE / r) + quilt(x, yq) * smooth(dE, 0, .035);
    o[0] = x; o[1] = y + ny * k; o[2] = z + nz * k;
  }, nu, nv, { uvScale: uv });
}
const ring = (mat, r, w) => mesh(new THREE.TorusGeometry(r, w, 10, 30), mat);
const rect = (w, h, r) => curve([[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([x, y], i, A) => { const n = A[(i + 1) % 4], p = A[(i + 3) % 4], f = q => { const l = Math.hypot(q[0] - x, q[1] - y); return [x + (q[0] - x) / l * r, y + (q[1] - y) / l * r, 0]; }; return [f(p), f(n)]; }), true);

// ————— Le 5 à 7 : le soufflet devient la bandoulière
function cinqASept(M) {
  const G = new THREE.Group(), H = .855, r = .165, hw = y => mix(.662, .602, clamp(y / H)), top = u => .707 + .148 * pow(abs(u), 1.9);
  const zE = y => .060 + .100 * (1 - smooth(y, .06, .90)), z = (x, y, u, v) => zE(y) - .012 * smooth(v, .7, 1) * (1 - u * u) + .050 * pow(1 - pow(abs(u), 3), .8) * round(v / .34) * (1 - smooth(v, .22, 1.02));
  const L = outline(hw, H, r); let f;
  for (const s of [1, -1]) {
    const [g, zf] = panel({ hw, top, r, z, s }); if (s > 0) f = zf; add(G, M.leather, g, piping(L, zE, s));
    add(G, M.leather, tube(curve(range(40, t => { const u = t * 2 - 1; return [u * hw(top(u)), top(u), zf(u * hw(top(u)), top(u))]; })), .0065, 150, 8));
    G.add(stitch(M, [range(70, t => { const u = (t * 2 - 1) * .975, y = top(u) - .020, x = u * hw(y); return V3(x, y, zf(x, y) + s * .0015); })]));
  }
  add(G, M.leather, gusset(L, zE, .026)); add(G, M.dark, surface((U, V, o) => { const u = (U * 2 - 1) * .97; o[0] = u * .60; o[1] = top(u) - .05; o[2] = (V * 2 - 1) * .05; }, 40, 2));
  // bandoulière vue de chant, boucle à gauche, bout qui pend
  const st = [[.600, .80, 0], [.602, .862, 0], [.594, .930, 0], [.557, 1.098, 0], [.473, 1.29, 0], [.361, 1.504, 0], [.249, 1.678, 0], [.137, 1.766, 0], [.011, 1.795, 0], [-.115, 1.767, 0], [-.227, 1.67, 0], [-.318, 1.545, 0], [-.378, 1.46, 0], [-.425, 1.364, 0], [-.507, 1.145, 0], [-.577, .944, 0], [-.602, .862, 0], [-.600, .80, 0]];
  add(G, M.leather, ribbon(curve(st), t => .118 - .036 * smooth(min(t, 1 - t), .02, .16), .021, () => Z, 260, [.5, 18]));
  add(G, M.leather, ribbon(curve([[-.352, 1.500, 0], [-.398, 1.492, 0], [-.436, 1.440, 0], [-.448, 1.385, 0], [-.478, 1.290, 0], [-.520, 1.185, 0], [-.556, 1.085, 0]]), .080, .016, () => Z, 90, [.5, 5]));
  const B = new THREE.Group(), bar = (w, h, d, x, y, z) => B.add(at(mesh(slab({ w: w / 2, d: d / 2, h, r: .003, rc: .005 }), M.gold), x, y - h / 2, z));
  for (const s of [-1, 1]) bar(.017, .138, .014, 0, 0, s * .056); bar(.017, .015, .112, 0, .062, 0); bar(.058, .030, .126, -.020, -.060, 0); at(B, -.394, 1.462, 0, 0, 0, -.42); G.add(B);
  // pattes surpiquées + monogramme
  const tab = (ys, w, d) => { const c = curve(ys); add(G, M.leather, ribbon(c, w, d, () => X, 90, [.5, 3])); }, zt = y => f(0, y) + .012, W = .073;
  tab([[0, .56, -.075], [0, .70, -.066], [0, .733, -.03], [0, .735, .02], ...range(6, t => { const y = mix(.700, .572, t); return [0, y, zt(min(y, .69)) + .004 * (1 - t) + .008 * smooth(t, .75, 1)]; })], W, .017);
  tab(range(9, t => { const y = mix(.322, .108, t); return [0, y, zt(y) + .014 * (1 - smooth(t, 0, .4))]; }), W, .021);
  const box = (y0, y1) => { const w = W / 2 - .012; return [[-w, y1], [-w, y0], [w, y0], [w, y1]].flatMap(([x, y], i, A) => i ? range(12, t => V3(mix(A[i - 1][0], x, t), mix(A[i - 1][1], y, t), zt(mix(A[i - 1][1], y, t)) + .0095)) : []); };
  G.add(stitch(M, [box(.605, .700), box(.122, .262)], { pitch: .013, len: .008 }));
  const m = monogram(M.logo, .330, { rivets: true }); at(m, -.006, .440, zt(.44) + .012, -Math.atan((f(0, .30) - f(0, .58)) / .28)); G.add(m);
  return G;
}

// ————— Loulou : rabat en pointe, chevrons larges, double chaîne et épaulière
function loulou(M) {
  const G = new THREE.Group(), H = .722, r = .105, k = .573, tip = .140, step = .172, ax = x => sqrt(x * x + 2e-4);
  const line = (x, n) => tip + k * ax(x) + n * step, q = a => (x, y) => { const c = (y - line(x, 0)) / step, f = abs(c - Math.floor(c) - .5) * 2; return a * pow(max(0, 1 - pow(f, 4.5)), .62); };
  const hw = y => .588 + .010 * sin(clamp(y / H) * PI), top = () => .690, zE = y => .168 - .030 * smooth(y, .25, .72);
  const puff = (u, v) => pow(max(0, 1 - pow(abs(u), 4)), .7) * pow(max(0, 1 - pow(abs(v * 2 - 1), 3.4)), .6), zS = (y, u, v) => zE(y) + .046 * puff(u, v), qb = q(.021), qf = q(.019);
  const L = outline(hw, .690, r), plain = (x, y) => { const u = clamp(x / hw(max(y, r)), -1, 1); return zS(y, u, clamp(y / .69)); }; let f;
  for (const s of [1, -1]) {
    const [g, zf] = panel({ hw, top, r, s, uv: [6, 4], nu: 240, nv: 300, shear: k, z: (x, y, u, v) => zS(y, u, v) + qb(x, y) * smooth(puff(u, v), 0, .55) }); if (s > 0) f = zf; add(G, M.soft, g, piping(L, zE, s, .0115));
    G.add(stitch(M, [0, -1, -2].flatMap(n => [-1, 1].map(e => range(60, t => V3(e * mix(.02, .57, t), line(mix(.02, .57, t), n), 0)).filter(p => p.y > corner(p.x / .59, .59, r) + .014 && p.y < .67).map(p => p.setZ(zf(p.x, p.y) + s * .001))))));
  }
  add(G, M.soft, gusset(L, zE, .036));
  const W = .604, yEnd = x => tip + k * ax(x) + .004, lift = y => y < .30 ? y : .30 + .14 * (1 - exp((.30 - y) / .14)), zF = (x, y) => plain(x * .97, lift(y)) + .012, zB = (x, y) => plain(x * .97, min(y, .60)) + .008;
  add(G, M.soft, flap({ W, H, roll: .085, back: .022, yEnd, zF, zB, th: .022, quilt: qf, nv: 320 }));
  const on = (x, y) => V3(x, y, zF(x, y) + .022 + qf(x, y) * smooth(min(W - abs(x), y - yEnd(x)), 0, .035) + .0012);
  G.add(stitch(M, [...[1, 2].flatMap(n => [-1, 1].map(e => range(60, t => { const x = e * mix(.004, .590, t); return [x, line(x, n)]; }).filter(p => p[1] < .635).map(p => on(...p)))), ...[-1, 1].map(e => range(60, t => { const x = e * mix(.004, .586, t); return on(x, yEnd(x) + .021); })), ...[-1, 1].map(e => range(12, t => on(e * .586, mix(.51, .635, t))))]));
  // chaînes doublées, réunies par une épaulière en cuir
  for (const [xb, z, xt, yt, ya] of [[.442, -.052, .262, 1.625, 1.792], [.336, .052, .236, 1.588, 1.750]]) {
    for (const e of [-1, 1]) {
      G.add(chain(curve([[e * xb, .69, z], [e * mix(xb, xt, .22), .90, z], [e * mix(xb, xt, .62), 1.28, z], [e * xt, yt, z]]), M.gold, { size: .0165, wire: .0086, pitch: .0325, curb: true }));
      G.add(at(ring(M.gold, .021, .0058), e * (xt - .004), yt + .020, z, 0, .5, 0), at(mesh(new THREE.CylinderGeometry(.034, .034, .010, 28), M.gold), e * xb, H + .004, z));
    }
    add(G, M.leather, ribbon(curve([[-xt + .004, yt + .022, z], [-xt + .035, yt + .062, z], [-xt * .55, ya - .034, z], [0, ya, z], [xt * .55, ya - .034, z], [xt - .035, yt + .062, z], [xt - .004, yt + .022, z]]), t => .028 + .026 * smooth(min(t, 1 - t), .02, .16), .034, () => Z, 120, [.5, 5]));
  }
  const m = monogram(M.logo, .305, { rivets: true }); at(m, -.008, .383, zF(0, .383) + .040, .03); G.add(m);
  return G;
}

// ————— Kate : rabat droit en cuir grainé, chaîne qui monte presque à la verticale
function kate(M) {
  const G = new THREE.Group(), W = .580, H = .766, D = .112, yE = .147, th = .014;
  add(G, M.grain, slab({ w: W, d: D, h: H - .035, r: .016, rc: .022, uv: [13.8, 2.6] }));
  const zF = (x, y) => D + .004 + .008 * (1 - pow(x / W, 2)) * sin(clamp((y - yE) / (H - yE)) * PI);
  add(G, M.grain, flap({ W: W + .004, H, roll: .042, back: .655, yEnd: () => yE, zF, zB: () => D + .003, th, r: .011, sq: .62, uv: [1.9, 1.95] }));
  const on = (x, y) => V3(x, y, zF(x, y) + th + .0008), a = W - .020, b = yE + .024;
  G.add(stitch(M, [[...range(30, t => on(-a, mix(H - .06, b, t))), ...range(50, t => on(mix(-a, a, t), b)).slice(1), ...range(30, t => on(a, mix(b, H - .06, t))).slice(1)]]));
  for (const e of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(.042, .046, .010, 32), M.gold); p.scale.z = .7; G.add(at(p, e * .438, H + .012, -.02)); }
  G.add(chain(curve([[-.438, H + .005, -.02], [-.408, .95, -.02], [-.350, 1.26, -.02], [-.302, 1.49, -.02], [-.262, 1.63, -.02], [-.150, 1.745, -.02], [0, 1.785, -.02], [.150, 1.745, -.02], [.262, 1.63, -.02], [.302, 1.49, -.02], [.350, 1.26, -.02], [.408, .95, -.02], [.438, H + .005, -.02]]), M.gold, { size: .0142, wire: .0074, pitch: .0285, curb: true }));
  G.add(at(monogram(M.logo, .300, { depth: .08 }), -.005, .351, zF(0, .351) + th + .001));
  return G;
}

// ————— Sac de Jour : panneaux droits, enchapes piquées, quincaillerie argentée
function sacDeJour(M) {
  const G = new THREE.Group(), W = .720, H = 1.093, d0 = .300, d1 = .245, th = .013, y0 = .024, tilt = Math.atan((d0 - d1) / H), P = new THREE.Group(); P.position.y = y0; G.add(P);
  const zP = y => mix(d0, d1, y / H) + th;
  const strip = (x0, x1, y, w, t, s, lift) => { const c = curve(range(8, k => { const x = mix(x0, x1, k), e = min(k, 1 - k) * abs(x1 - x0); return [x, y, s * (zP(y) + lift - (lift + .012) * (1 - round(e / .022)))]; })); add(P, M.grain, ribbon(c, w, t, () => Y, 50, [.4, .5])); };
  for (const s of [1, -1]) {
    add(P, M.grain, at(mesh(slab({ w: W, d: th, h: H, r: .010, rc: .012, uv: [17, 3.9] }), M.grain), 0, 0, s * d0, -s * tilt));
    const on = (x, y, l = .0012) => V3(x, y, s * (zP(y) + l)), a = W - .018, lines = [[...range(20, t => on(-a, mix(.02, H - .018, t))), ...range(20, t => on(mix(-a, a, t), H - .018)), ...range(20, t => on(a, mix(H - .018, .02, t)))]];
    // poignée roulée
    const zh = zP(.95) + .022;
    add(P, M.grain, tube(curve([[-.281, .82, zh - .095], [-.281, .87, zh - .074], [-.281, .93, zh - .038], [-.281, 1.01, zh - .002], [-.281, 1.16, zh - .004], [-.268, 1.32, zh - .014], [-.220, 1.48, zh - .026], [-.125, 1.595, zh - .034], [0, 1.632, zh - .037], [.125, 1.595, zh - .034], [.220, 1.48, zh - .026], [.268, 1.32, zh - .014], [.281, 1.16, zh - .004], [.281, 1.01, zh - .002], [.281, .93, zh - .038], [.281, .87, zh - .074], [.281, .82, zh - .095]].map(([x, y, z]) => [x, y, s * z])), .0255, 220, 20));
    // enchapes
    for (const e of [-1, 1]) {
      const b = .747, t1 = 1.000, w = v => mix(.077, .070, smooth(v, 0, .7)) - .030 * pow(smooth(v, .66, 1), 1.3), R = .0315, sink = y => .078 * (1 - smooth(y, .80, 1.01));
      const zz = (u, v) => { const x = u * w(v), y = mix(b, t1, v), base = zP(y) + .010 * min(round((1 - abs(u)) * w(v) / .010), round(v * (t1 - b) / .010)), c = zh - sink(y) + (abs(x) < R ? sqrt(R * R - x * x) : -(abs(x) - R) * 2), h = clamp(.5 + .5 * (c - base) / .014); return mix(base, c, h) + .014 * h * (1 - h); }; // cuir tendu sur la poignée
      add(P, M.grain, surface((U, V, o) => { const u = edge(U), v = pow(V, 1.25); o[0] = e * .281 + u * w(v); o[1] = mix(b, t1, v); o[2] = s * zz(u, v); }, 60, 60, { uvScale: [.26, .42] }));
      const c = (u, v) => V3(e * .281 + u * w(v), mix(b, t1, v), s * (zz(u, v) + .001)); lines.push([...range(16, t => c(-.84, mix(.86, .055, t))), ...range(10, t => c(mix(-.84, .84, t), .055)).slice(1), ...range(16, t => c(.84, mix(.055, .86, t))).slice(1)]);
      // sangles passées dans les fentes
      const [x0, x1] = e < 0 ? [-.668, -.350] : [.405, .672], ys = .907, hs = .104; strip(x0, x1, ys, hs, .012, s, .009);
      for (const d of [-1, 1]) lines.push(range(12, t => V3(mix(x0 + .03, x1 - .03, t), ys + d * (hs / 2 - .012), s * (zP(ys) + .0165))));
      for (const xx of e < 0 ? [x0] : [x0, x1]) add(P, M.dark, at(mesh(slab({ w: .0045, d: .004, h: .134, r: .002, rc: .002 }), M.dark), xx, ys - .067, s * (zP(ys) + .0005)));
    }
    P.add(stitch(M, lines));
  }
  add(P, M.grain, slab({ w: W - .006, d: d0, h: .022, r: .008, rc: .02 }));
  // soufflets accordéon
  for (const s of [1, -1]) add(P, M.grain, surface((U, V, o) => { const y = V * (H - .040) + .004, w = U * 2 - 1, t = abs(w), k = mix(.25, 1, smooth(V, 0, .85)); o[0] = s * (W - .010 + k * (t < .52 ? mix(-.115, .046, pow(t / .52, .9)) : .046 * (1 - (t - .52) / .48))); o[1] = y; o[2] = w * mix(d0, d1, y / H); }, 120, 60, { uvScale: [3, 5] }));
  add(P, M.dark, surface((U, V, o) => { o[0] = (U * 2 - 1) * (W - .13); o[1] = H - .14; o[2] = (1 - V * 2) * d1; }, 2, 2));
  // bandoulière : descend devant à droite, boucle à gauche
  const zs = y => zP(y) + .024; add(P, M.grain, ribbon(curve([[.528, .92, .16], [.528, 1.06, .205], [.528, 1.112, d1 + .004], [.528, 1.085, zs(1.08)], [.528, .92, zs(.92)], [.528, .62, zs(.62) - .004], [.528, .30, zs(.30) - .006], [.528, .04, zs(.04) - .004], [.528, -.012, d0 - .02]]), .090, .012, () => X, 160, [.3, 2]));
  P.add(stitch(M, [-1, 1].map(e => range(50, t => { const y = mix(1.07, .02, t); return V3(.528 + e * .036, y, zs(y) + .0065); }))));
  add(P, M.grain, ribbon(curve([[-.690, .985, .02], [-.740, .992, .02], [-.795, .945, .03], [-.833, .795, .045], [-.845, .610, .055], [-.830, .400, .05], [-.788, .200, .04], [-.722, .030, .03], [-.690, .004, .02]]), .085, .012, () => Z, 120, [.6, 7]));
  // étiquette, clochette, cadenas argenté
  const zc = zP(.6) + .040, piece = (w, h, d, x, y, z, rz, ...l) => { const g = new THREE.Group(); g.add(at(mesh(slab({ w: w / 2, d: d / 2, h, r: min(.006, d / 2.2), rc: .008, uv: [1.6, .4] }), M.grain), 0, -h / 2, 0)); const ln = [[-1, 1], [-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b], i, A) => i ? range(10, t => V3(mix(A[i - 1][0], a, t) * (w / 2 - .011), mix(A[i - 1][1], b, t) * (h / 2 - .011), d / 2 + .001)) : []); if (l[0]) g.add(stitch(M, [ln], { pitch: .013, len: .008 })); return at(g, x, y, z, 0, 0, rz); };
  P.add(piece(.215, .052, .014, -.338, 1.032, zP(1.03) + .064, .27, true));
  add(P, M.grain, ribbon(curve([[-.352, 1.045, zP(1.04) + .062], [-.374, .985, zP(.98) + .058], [-.386, .86, zc + .012], [-.390, .70, zc + .006], [-.392, .565, zc]]), .040, .010, () => X, 70, [.3, 3]));
  P.add(piece(.190, .118, .020, -.300, .632, zc + .016, -.52), piece(.120, .124, .024, -.272, .612, zc + .024, -.52, true), piece(.070, .104, .014, -.196, .560, zc + .008, -.52));
  const lk = new THREE.Group(); lk.add(at(mesh(slab({ w: .061, d: .017, h: .148, r: .0045, rc: .006 }), M.silver), 0, 0, 0)); lk.add(mesh(tube(curve([[-.043, .14, 0], [-.043, .188, 0], [-.036, .214, 0], [-.020, .231, 0], [0, .237, 0], [.020, .231, 0], [.036, .214, 0], [.043, .188, 0], [.043, .14, 0]]), .0078, 80, 12), M.silver)); P.add(at(lk, -.398, .350, zc + .014, -.02, 0, .01));
  const mark = (w, z, x, y, mat, rx, parent) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .195), mat); parent.add(at(pl, x, y, z, rx)); };
  mark(.168, zP(.973) + .002, 0, .973, foilMat(M), -tilt, P); mark(.092, .0185, 0, .030, foilMat(M, true), 0, lk);
  for (const x of [-.60, 0, .62]) for (const z of [-.23, .23]) G.add(at(mesh(new THREE.CylinderGeometry(.021, .023, .028, 24), M.silver), x, .013, z));
  return G;
}
function foilMat(M, engraved) {
  if (!foilMat.t) { const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 104px Heros, Helvetica, Arial'; x.letterSpacing = '3px'; x.fillText('SAINT LAURENT', 512, 100); x.font = '700 60px Heros, Helvetica, Arial'; x.letterSpacing = '14px'; x.fillText('PARIS', 519, 172); foilMat.t = new THREE.CanvasTexture(c); foilMat.t.anisotropy = 16; }
  return new THREE.MeshStandardMaterial({ color: engraved ? 0x55565a : 0xf4f4f6, metalness: engraved ? .6 : .5, roughness: .4, emissive: engraved ? 0 : 0x77777a, alphaMap: foilMat.t, transparent: true, opacity: engraved ? .55 : 1, polygonOffset: true, polygonOffsetFactor: -2 });
}

// ————— Icare : cabas maxi, les anses prolongent le corps
function icare(M) {
  const G = new THREE.Group(), T = [[0, 1.142], [.09, 1.154], [.18, 1.200], [.267, 1.265], [.394, 1.265], [.48, 1.214], [.56, 1.168], [.66, 1.119], [.80, 1.066], [.93, 1.036]], st = .1855;
  const top = x => { x = min(abs(x), .93); let i = 1; while (i < 9 && T[i][0] < x) i++; const [a, b] = [T[i - 1], T[i]], h = b[0] - a[0], t = (x - a[0]) / h, kink = j => j === 3 || j === 4, m = j => (T[min(9, j + 1)][1] - T[max(0, j - 1)][1]) / (T[min(9, j + 1)][0] - T[max(0, j - 1)][0]), s = (b[1] - a[1]) / h;
    const ma = i - 1 === 0 ? 0 : kink(i - 1) ? s * (i === 4 ? 1 : 1.15) : m(i - 1), mb = kink(i) ? s * (i === 4 ? 1 : 1.15) : i === 9 ? s : m(i), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * ma + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * mb; };
  const hw = y => mix(.700, .930, clamp(y / 1.036)) * (1 - .035 * pow(1 - clamp(y / .07), 2)) - .007 * pow(abs(cos((y + .03) * PI / .104)), 3) * smooth(1.036 - y, 0, .05), fr = v => abs(v - Math.floor(v) - .5) * 2;
  const q = (x, y) => { const a = fr((x + y - .5) / st), b = fr((x - y + .5) / st); return pow(max(0, (1 - pow(a, 5)) * (1 - pow(b, 5))), .55); };
  const crease = (x, y) => .0032 * sin((y + .02 * sin(x * 9)) * 2 * PI / (st / 2) + 1.3 * sin(x * 5.3 + 2)) * (.5 + .5 * sin(x * 23 + y * 7));
  const D = y => .040 + .135 * (1 - smooth(y, .10, 1.12)), z = (x, y, u) => { const e = pow(max(0, 1 - pow(abs(u), 3.2)), .5) * round(y / .16); return .010 + D(y) * e + (.0108 * q(x, y) + crease(x, y)) * smooth(e, 0, .55) * smooth(top(u * .93) - y, 0, .045); };
  const zAt = (x, y) => z(x, y, clamp(x / hw(y), -1, 1));
  for (const s of [1, -1]) {
    add(G, M.soft, surface((U, V, o) => { const u = edge(U), v = 1 - pow(1 - V, 1.12), y = v * top(u * .93), x = u * hw(y); o[0] = x; o[1] = y; o[2] = s * z(x, y, u); }, 360, 260, { flip: s < 0, uvScale: [7, 5] }));
    const lines = []; for (const d of [1, -1]) for (let n = -9; n <= 9; n++) { let L = []; for (let i = 0; i <= 150; i++) { const y = i / 150 * 1.27, x = d * (y - .5) + n * st, ok = abs(x) < hw(y) * .985 && y < top(x / hw(y) * .93) - .012 && y > .012; if (ok) L.push(V3(x, y, s * (zAt(x, y) + .0008))); else if (L.length) { if (L.length > 1) lines.push(L); L = []; } } if (L.length > 1) lines.push(L); }
    // surpiqûre et bord gansé de l'encolure
    const rim = (a, b, dy) => range(60, t => { const u = mix(a, b, t) / .93, y = top(u * .93) - dy, x = u * hw(y); return V3(x, y, s * (zAt(x, y) + (dy ? .001 : 0))); });
    for (const [a, b] of [[-.262, .262], [-.922, -.399], [.399, .922]]) { lines.push(rim(a, b, .017)); add(G, M.soft, tube(new THREE.CatmullRomCurve3(rim(a, b, 0)), .0078, 120, 8)); }
    lines.push(...[-1, 1].map(e => range(10, t => V3(e * mix(.272, .390, t), 1.258, s * .064)))); G.add(stitch(M, lines, { pitch: .0155 }));
    // anse : un pan matelassé qui pivote et s'affine
    const dir = V3(0, 0, 0), c = curve([[-.331, 1.225, .040], [-.331, 1.268, .046], [-.314, 1.385, .052], [-.284, 1.521, .056], [-.253, 1.590, .056], [-.198, 1.668, .054], [-.103, 1.748, .050], [0, 1.781, .048], [.103, 1.748, .050], [.198, 1.668, .054], [.253, 1.590, .056], [.284, 1.521, .056], [.314, 1.385, .052], [.331, 1.268, .046], [.331, 1.225, .040]].map(([x, y, zz]) => [x, y, s * zz]));
    const len = c.getLength(), k = t => smooth(min(t, 1 - t) * len, -.06, .60);
    add(G, M.soft, ribbon(c, t => mix(.130, .072, k(t)), .020, t => { const a = k(t) * PI / 2 * .97, e = t < .5 ? 1 : -1; return dir.set(e * cos(a), 0, -s * sin(a)); }, 320, [.6, 12], (w, t) => { const d = min(t, 1 - t) * len, x = t < .5 ? w - .331 : .331 - w; return .015 * q(x, 1.225 + d) * (1 - smooth(d, .30, .46)) * smooth(d, .035, .07); }));
  }
  const y = .502; G.add(at(monogram(M.logo, .568, { rivets: true, depth: .075 }), 0, y, zAt(.05, y) + .008, -Math.atan((D(.25) - D(.75)) / .5)));
  return G;
}

export const BAGS = [
  // foot : demi-emprise au sol [x, z], pour l'ombre de contact
  { id: 'cinq', build: cinqASept, foot: [.56, .10] }, { id: 'loulou', build: loulou, foot: [.52, .11] }, { id: 'kate', build: kate, foot: [.54, .07] }, { id: 'jour', build: sacDeJour, foot: [.68, .25] }, { id: 'icare', build: icare, foot: [.64, .11] },
];

export function materials(leatherNormal) {
  leatherNormal.wrapS = leatherNormal.wrapT = THREE.RepeatWrapping; leatherNormal.anisotropy = 8;
  const L = (o, n, r) => { const t = leatherNormal.clone(); t.repeat.set(r, r); t.needsUpdate = true; return new THREE.MeshPhysicalMaterial({ color: 0x060607, side: THREE.DoubleSide, normalMap: t, normalScale: new THREE.Vector2(n, n), ...o }); };
  return {
    leather: L({ roughness: .40, clearcoat: .28, clearcoatRoughness: .32 }, .07, 1.9),
    soft: L({ roughness: .50, clearcoat: .08, clearcoatRoughness: .4, color: 0x0a0a0b, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(0x3a3a3e) }, .13, 1),
    grain: L({ roughness: .52, clearcoat: .06, clearcoatRoughness: .4, color: 0x1d1d1f }, .42, 2.4),
    silver: new THREE.MeshPhysicalMaterial({ color: 0xe9eaec, metalness: 1, roughness: .16, envMapIntensity: 1.35, emissive: 0xa0a1a4, emissiveIntensity: .5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 1, side: THREE.DoubleSide }),
    thread: new THREE.MeshStandardMaterial({ color: 0x030303, roughness: .7 }),
    logo: new THREE.MeshPhysicalMaterial({ color: 0xf0c67c, metalness: 1, roughness: .21, emissive: 0x7a5220, emissiveIntensity: .42, envMapIntensity: 1.75, clearcoat: .4, clearcoatRoughness: .08 }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xdfb469, metalness: 1, roughness: .2, emissive: 0x5a3a12, emissiveIntensity: .42, envMapIntensity: 1.2, clearcoat: .3, clearcoatRoughness: .1 }),
  };
}
