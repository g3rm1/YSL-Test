// Les cinq sacs, modelés entièrement en code. Unités : ~1 = 27 cm. y=0 : dessus du socle.
import * as THREE from 'three';
import { PI, sin, cos, abs, pow, sqrt, min, max, exp, clamp, mix, smooth, surface, pillow, slab, curve, ribbon, tube, chain } from './geo.js';
import { monogram } from './monogram.js';

const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const add = (G, m, ...gs) => gs.flat().forEach(g => G.add(g.isObject3D ? g : mesh(g, m)));
const D_RING = (mat, r = .05, w = .011) => mesh(new THREE.TorusGeometry(r, w, 12, 36), mat);

// ————— Le 5 à 7 : hobo tendu, une seule ligne du sac à l'épaule
function cinqASept(M) {
  const G = new THREE.Group(), W = .74, D = .165;
  const top = u => .60 + .135 * pow(abs(u), 2.3), bot = u => .40 * pow(1 - sqrt(max(0, 1 - pow(abs(u), 3.4))), .95) + .012 * u * u;
  const zAt = (u, v) => { // demi-épaisseur
    const e = pow(max(0, 1 - pow(abs(u), 3.2)), .42), b = sqrt(max(0, 1 - pow(1 - min(v / .26, 1), 2)));
    return e * D * b * (1 - .80 * smooth(v, .15, 1.02)) + .017 * sqrt(max(0, 1 - pow(max(0, v - .97) / .03, 2))) * b;
  };
  const sag = (u, v) => .010 * exp(-pow((v - .72) / .16, 2)) * cos(u * 5) * (1 - u * u);
  for (const s of [1, -1]) add(G, M.leather, surface((U, V, o) => {
    const u = sin((U * 2 - 1) * PI / 2) * .8 + (U * 2 - 1) * .2, v = V < .3 ? pow(V / .3, 1.8) * .26 : mix(.26, 1, (V - .3) / .7);
    o[0] = W * u; o[1] = mix(bot(u), top(u), v); o[2] = s * (zAt(u, v) + sag(u, v));
  }, 200, 120, { flip: s < 0, uvScale: [5, 3] }));
  // passepoil du haut
  const rim = curve(Array.from({ length: 41 }, (_, i) => { const u = i / 20 - 1; return [W * u * .985, top(u) - .001, 0]; }));
  add(G, M.leather, tube(rim, .0165, 160, 12));
  // bandoulière : de face à la base, de chant au sommet
  const st = curve([[-.695, .64, .0], [-.712, .75, 0], [-.70, .92, 0], [-.60, 1.20, 0], [-.36, 1.46, 0], [0, 1.555, 0], [.36, 1.46, 0], [.60, 1.20, 0], [.70, .92, 0], [.712, .75, 0], [.695, .64, 0]]);
  const b = new THREE.Vector3();
  add(G, M.leather, ribbon(st, t => .115 - .02 * smooth(min(t, 1 - t), .1, .3), .024, t => { const k = smooth(min(t, 1 - t), .10, .40); return b.set(cos(k * PI / 2) * .95, 0, .28 + sin(k * PI / 2)); }, 220, [1, 16]));
  // boucles + œillets
  for (const s of [-1, 1]) {
    const f = new THREE.Group(), w = .072, h = .046, r = .0095;
    f.add(mesh(tube(curve([[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]].flatMap(([x, y], i, A) => { const n = A[(i + 1) % 4], p = A[(i + 3) % 4], k = .16; return [[mix(x, p[0], k), mix(y, p[1], k), 0], [mix(x, n[0], k), mix(y, n[1], k), 0]]; }), true), r, 90, 10), M.gold));
    const pin = mesh(new THREE.CapsuleGeometry(.0075, .085, 4, 10), M.gold); pin.position.z = .018; f.add(pin);
    f.position.set(s * .712, .815, .018); f.rotation.set(0, s * .18, s * .07); G.add(f);
    for (let i = 0; i < 3; i++) { const e = mesh(new THREE.TorusGeometry(.0095, .0036, 8, 18), M.gold); e.position.set(s * (.703 - .012 * i - .004 * i * i), .905 + i * .052, .022); e.rotation.set(0, s * .35, s * (.1 + i * .06)); G.add(e); }
  }
  // patte + crochet monogramme
  const tabZ = y => zAt(0, clamp(y / .60)) + .022;
  const tab = curve([[0, .50, -.06], [0, .605, -.05], [0, .637, 0], [0, .60, tabZ(.6) + .004], ...[.55, .52, .49, .465].map(y => [0, y, tabZ(y)])]);
  add(G, M.leather, ribbon(tab, .082, .017, () => X, 90, [.5, 3]));
  const m = monogram(M.logo, .37, .10); m.position.set(0, .325, tabZ(.36) - .006); m.rotation.x = -.17; G.add(m);
  return G;
}

// ————— pièces communes aux sacs à rabat
function flapSheet({ W, H, D, yb, hwf, zf, zb, quilt, roll = .10, th = .018, nu = 220, nv = 200 }) {
  // v : 0 = dos, 1 = pointe du rabat
  const back = .16, arc = roll * PI, front = H - yb, L = back + arc + front;
  return surface((U, V, o) => {
    const u0 = sin((U * 2 - 1) * PI / 2) * .7 + (U * 2 - 1) * .3, s = V * L; let y, z, ny, nz;
    if (s < back) { y = H - roll - back + s; z = -1; ny = 0; nz = -1; }
    else if (s < back + arc) { const a = (s - back) / arc * PI; y = H - roll + sin(a) * roll; z = -cos(a); ny = sin(a); nz = -cos(a); }
    else { y = H - roll - (s - back - arc) / front * (H - roll - yb); z = 1; ny = 0; nz = 1; }
    const fr = clamp((H - roll - y) / (H - roll - yb)), f = s > back + arc ? fr : 0, x = hwf(f) * u0;
    const zz = z < 0 ? min(zf(x, y), zb(x, y)) : zf(x, y), side = pow(max(0, 1 - pow(abs(u0), 14)), .5), tip = pow(max(0, 1 - pow(f, 30)), .5), e = side * tip;
    const q = quilt(x, s - back - arc, u0) * smooth(e, 0, .8);
    const rr = s < back ? zz * mix(.55, 1, smooth(s / back)) : s >= back && s <= back + arc ? mix(roll, abs(zz), abs(cos((s - back) / arc * PI))) : abs(zz);
    o[0] = x; o[1] = y + ny * (q + th * e); o[2] = z * rr + nz * (q + th * e) - (1 - e) * .012 * nz;
  }, nu, nv, { uvScale: [5, 5] });
}
const chevron = (amp, step, slope, wd = .82) => (x, s) => { const c = (s + abs(x) * -slope) / step, f = abs((c - Math.floor(c)) - .5) * 2; return amp * pow(max(0, 1 - pow(f, 2.6)), wd) * (1 - .55 * exp(-pow(x / .012, 2))); };

// ————— Loulou : matelassé Y, gonflé, chaîne
function loulou(M) {
  const G = new THREE.Group(), W = .70, H = .86, D = .235;
  const hw = t => W * (.965 + .035 * sin(t * PI)) * pow(max(0, 1 - pow(abs(t * 2 - 1), 9)), .16);
  const q = chevron(.030, .118, .62), zBody = (x, y) => D * pow(max(0, 1 - pow(abs(x / (W * 1.02)), 3.2)), .5) * pow(max(0, 1 - pow(abs(y / H * 2 - 1), 3.6)), .42);
  add(G, M.soft, pillow({ hw, y: t => t * H, depth: () => D, quilt: (x, y) => q(x, H - y), a: 3.2, b: .5, nu: 260, nv: 220, uv: [6, 4] }));
  add(G, M.soft, flapSheet({ W, H: H + .035, D, yb: .245, roll: .135, th: .02, hwf: f => (W + .012) * (1 - .13 * pow(f, 1.6)) * (f > .9 ? pow(max(0, 1 - pow((f - .9) / .1, 2.4) * .16), 1) : 1), zf: (x, y) => max(.135, zBody(x * .96, min(y, H * .72)) + .022), quilt: chevron(.034, .118, .62), zb: (x, y) => zBody(x, min(y, H * .8)) + .004 }));
  // soufflets : anneaux + chaîne doublée
  for (const s of [-1, 1]) { const r = D_RING(M.gold, .046, .0115); r.position.set(s * .69, .745, -.01); r.rotation.y = PI / 2 * .8; G.add(r); }
  const arc = (dx, dz, h) => curve([[-.69, .77, dz], [-.70 + dx, .98, dz], [-.60 + dx, 1.22, dz], [-.34, h - .06, dz], [0, h, dz], [.34, h - .06, dz], [.60 - dx, 1.22, dz], [.70 - dx, .98, dz], [.69, .77, dz]]);
  G.add(chain(arc(0, .035, 1.47), M.gold), chain(arc(.055, -.05, 1.40), M.gold));
  const m = monogram(M.logo, .40, .10); m.position.set(0, .375, zBody(0, .375) + .088); m.rotation.x = .05; G.add(m);
  return G;
}

// ————— Kate : la pochette du soir, chaîne et pompon
function kate(M) {
  const G = new THREE.Group(), W = .66, H = .70, D = .125;
  const hw = t => W * pow(max(0, 1 - pow(abs(t * 2 - 1), 16)), .12), zB = (x, y) => D * pow(max(0, 1 - pow(abs(x / W), 7)), .5) * pow(max(0, 1 - pow(abs(y / H * 2 - 1), 7)), .5);
  add(G, M.leather, pillow({ hw, y: t => t * H, depth: () => D, a: 7, b: .5, uv: [5, 3] }));
  add(G, M.leather, flapSheet({ W, H: H + .022, D, yb: .165, roll: .085, th: .016, hwf: f => (W + .006) * (1 - .012 * f) * (f > .93 ? 1 - .05 * pow((f - .93) / .07, 2.2) : 1), zf: (x, y) => max(.085, D * pow(max(0, 1 - pow(abs(x / (W * 1.03)), 8)), .5)) + .007, quilt: () => 0, zb: (x, y) => zB(x, min(y, H * .8)) + .003 }));
  const zf = D + .024, m = monogram(M.logo, .38, .10); m.position.set(0, .43, zf + .002); G.add(m);
  // pompon de chaînettes
  const T = new THREE.Group(), cap = mesh(new THREE.CylinderGeometry(.021, .030, .062, 24), M.gold); cap.position.y = -.03; T.add(cap);
  const ring = D_RING(M.gold, .017, .0045); ring.position.y = .012; T.add(ring);
  const strands = 26, beads = 30, im = new THREE.InstancedMesh(new THREE.SphereGeometry(.0068, 8, 6), M.gold, strands * beads), mt = new THREE.Matrix4();
  for (let s = 0, k = 0; s < strands; s++) { const a = s * 2.39996, r = .025 * sqrt((s + .5) / strands), len = .98 + .04 * sin(s * 7); for (let i = 0; i < beads; i++, k++) { const t = i / beads * len, w = 1 + t * .75; mt.makeTranslation(cos(a) * r * w + .004 * sin(s + t * 4), -.066 - t * .335, sin(a) * r * w * .8); im.setMatrixAt(k, mt); } }
  im.castShadow = true; T.add(im); T.position.set(.024, .252, zf + .034); T.scale.set(.95, .64, .95); G.add(T);
  for (const s of [-1, 1]) { const r = D_RING(M.gold, .032, .0085); r.position.set(s * .655, .635, -.02); r.rotation.y = PI / 2 * .85; G.add(r); }
  G.add(chain(curve([[-.655, .65, -.02], [-.69, .86, -.03], [-.60, 1.13, -.03], [-.34, 1.36, -.03], [0, 1.44, -.03], [.34, 1.36, -.03], [.60, 1.13, -.03], [.69, .86, -.03], [.655, .65, -.02]]), M.gold, { size: .027, wire: .0078, pitch: .034 }));
  return G;
}

// ————— Sac de Jour : architecture, soufflets accordéon, cadenas gainé
function sacDeJour(M) {
  const G = new THREE.Group(), W = .72, H = .98, d0 = .31, d1 = .245, th = .017;
  const zP = y => mix(d0, d1, y / H);
  // panneaux avant/arrière
  for (const s of [1, -1]) {
    const p = mesh(slab({ w: W, d: th, h: H, r: .014, rc: .016, uv: [6, 3] }), M.smooth); p.rotation.x = -s * Math.atan((d0 - d1) / H); p.position.z = s * d0; G.add(p);
    // piqûre sellier
    const L = []; for (const [a, b] of [[[-1, 0], [-1, 1]], [[-1, 1], [1, 1]], [[1, 1], [1, 0]]]) for (let i = 0; i < 56; i++) { const t = i / 56; L.push([mix(a[0], b[0], t) * (W - .032), mix(.03, H - .032, mix(a[1], b[1], t))]); }
    const st = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.0022, .010, 3, 6), M.thread, L.length), O = new THREE.Object3D();
    L.forEach(([x, y], i) => { O.position.set(x, y, s * (zP(y) + th + .001)); O.rotation.set(0, 0, i >= 56 && i < 112 ? PI / 2 : 0); O.updateMatrix(); st.setMatrixAt(i, O.matrix); }); G.add(st);
  }
  add(G, M.smooth, slab({ w: W - .012, d: d0, h: .03, r: .012, rc: .03 }));
  // soufflets accordéon
  for (const s of [1, -1]) {
    add(G, M.smooth, surface((U, V, o) => {
      const y = V * (H - .012) + .006, z = (U * 2 - 1) * zP(y), k = smooth(V, .04, .9), t = abs(U * 2 - 1);
      const f = t < .34 ? -mix(1, 0, t / .34) : t < .67 ? sin((t - .34) / .33 * PI) * .16 : -sin((t - .67) / .33 * PI) * .30;
      o[0] = s * (W - .022 + f * .20 * k); o[1] = y; o[2] = z;
    }, 120, 70, { uvScale: [3, 5], flip: s > 0 }));
    // sangle latérale
    const y = .80, z = zP(y);
    add(G, M.smooth, ribbon(curve([[s * (W - .11), y, z + .021], [s * (W - .012), y, z + .024], [s * (W + .022), y, z - .02], [s * (W + .008), y + .004, z * .4], [s * (W + .004), y + .006, 0], [s * (W + .008), y + .004, -z * .4], [s * (W + .022), y, -z + .02], [s * (W - .012), y, -z - .024], [s * (W - .11), y, -z - .021]]), .058, .013, () => new THREE.Vector3(0, 1, 0), 140, [.5, 6]));
    const p = mesh(new THREE.CylinderGeometry(.014, .014, .01, 24), M.gold); p.rotation.x = PI / 2; p.position.set(s * (W - .085), y, z + .030); G.add(p);
  }
  add(G, M.dark, surface((U, V, o) => { o[0] = (U * 2 - 1) * (W - .2); o[1] = H - .16; o[2] = (1 - V * 2) * d1; }, 2, 2));
  // poignées roulées
  for (const s of [1, -1]) {
    const z = s * (zP(H - .1) + .040);
    add(G, M.smooth, tube(curve([[-.31, .815, z], [-.312, .93, z + s * .006], [-.30, 1.10, z * .97], [-.235, 1.31, z * .90], [-.12, 1.425, z * .86], [0, 1.455, z * .85], [.12, 1.425, z * .86], [.235, 1.31, z * .90], [.30, 1.10, z * .97], [.312, .93, z + s * .006], [.31, .815, z]]), .030, 200, 22));
    for (const x of [-.31, .31]) {
      const c = mesh(new THREE.SphereGeometry(.0305, 22, 14), M.smooth); c.position.set(x, .815, z); G.add(c);
      add(G, M.smooth, ribbon(curve([[x - .062, .872, z - s * .034], [x - .036, .872, z - s * .008], [x, .872, z + s * .036], [x + .036, .872, z - s * .008], [x + .062, .872, z - s * .034]]), .050, .012, () => new THREE.Vector3(0, 1, 0), 60, [.5, 2]));
    }
  }
  // marquage or
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 78px Heros, Helvetica, Arial'; x.letterSpacing = '4px'; x.fillText('SAINT LAURENT', 512, 92); x.font = '700 38px Heros, Helvetica, Arial'; x.letterSpacing = '6px'; x.fillText('PARIS', 512, 158);
  const tx = new THREE.CanvasTexture(c); tx.anisotropy = 8;
  const foil = new THREE.MeshStandardMaterial({ color: 0xe0bd7e, metalness: 1, roughness: .32, alphaMap: tx, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.40, .078), foil); pl.position.set(0, .725, zP(.725) + th + .0035); pl.rotation.x = -Math.atan((d0 - d1) / H); G.add(pl);
  // clochette + cadenas
  const zc = zP(.6) + .06;
  add(G, M.smooth, ribbon(curve([[-.345, .90, zc - .01], [-.352, .80, zc + .012], [-.352, .66, zc + .006], [-.350, .56, zc]]), .017, .009, () => X, 60, [.2, 3]));
  const cl = mesh(slab({ w: .052, d: .013, h: .165, r: .011, rc: .012, taperW: .022 }), M.smooth); cl.position.set(-.350, .405, zc); G.add(cl);
  const lk = mesh(slab({ w: .047, d: .017, h: .088, r: .012, rc: .014 }), M.smooth); lk.position.set(-.262, .475, zc + .004); lk.rotation.z = .09; G.add(lk);
  const sh = mesh(new THREE.TorusGeometry(.029, .0075, 10, 30, PI), M.gold); sh.position.set(-.268, .558, zc + .004); sh.rotation.z = .09; G.add(sh);
  add(G, M.smooth, ribbon(curve([[-.338, .90, zc - .012], [-.31, .80, zc + .012], [-.283, .68, zc + .012], [-.271, .59, zc + .006]]), .014, .008, () => X, 50, [.2, 3]));
  for (const x of [-.6, .6]) for (const z of [-.23, .23]) { const f = mesh(new THREE.SphereGeometry(.02, 16, 10), M.gold); f.position.set(x, 0, z); G.add(f); }
  return G;
}

// ————— Icare : la démesure, matelassé carreaux
function icare(M) {
  const G = new THREE.Group(), H = 1.06, D = .185;
  const hw = t => mix(.70, .90, pow(t, .8)) * pow(max(0, 1 - pow(max(0, 1 - t * 6), 2.2)), .30) * (t > .97 ? 1 - .012 * pow((t - .97) / .03, 2) : 1);
  const top = u => H - .055 * cos(u * PI / 2) * cos(u * PI / 2);
  const q = (x, y) => { const s = .128, a = (x + (y - .53)) / s / 1.0, b = (x - (y - .53)) / s, f = v => abs((v - Math.floor(v)) - .5) * 2; return .030 * pow(max(0, (1 - pow(f(a), 2.4)) * (1 - pow(f(b), 2.4))), .55); };
  add(G, M.soft, pillow({ hw, y: (t, u) => t * top(u), depth: t => D * (1 - .74 * smooth(t, .25, 1)), quilt: q, a: 3, b: .5, nu: 300, nv: 240, uv: [7, 5] }));
  add(G, M.soft, tube(curve(Array.from({ length: 31 }, (_, i) => { const u = i / 15 - 1; return [u * .886, top(u) - .004, 0]; })), .017, 140, 12));
  const y3 = new THREE.Vector3();
  for (const s of [1, -1]) {
    const z = s * .062, c = curve([[-.44, .80, z + s * .045], [-.445, .95, z + s * .024], [-.44, 1.10, z], [-.39, 1.36, z * .9], [-.24, 1.60, z * .8], [0, 1.685, z * .7], [.24, 1.60, z * .8], [.39, 1.36, z * .9], [.44, 1.10, z], [.445, .95, z + s * .024], [.44, .80, z + s * .045]]);
    add(G, M.smooth, ribbon(c, .052, .017, t => { const k = smooth(min(t, 1 - t), .12, .42); return y3.set(cos(k * PI / 2), 0, .25 + sin(k * PI / 2)); }, 220, [.5, 16]));
    for (const x of [-.442, .442]) { const r = mesh(new THREE.CylinderGeometry(.013, .013, .012, 22), M.gold); r.rotation.x = PI / 2; r.position.set(x, .835, z + s * .052); G.add(r); }
  }
  const m = monogram(M.logo, .50, .09); m.position.set(0, .575, D * .70 + .042); m.rotation.x = -.13; G.add(m);
  return G;
}

export const BAGS = [
  { id: 'cinq', build: cinqASept }, { id: 'loulou', build: loulou }, { id: 'kate', build: kate }, { id: 'jour', build: sacDeJour }, { id: 'icare', build: icare },
];

export function materials(leatherNormal) {
  leatherNormal.wrapS = leatherNormal.wrapT = THREE.RepeatWrapping; leatherNormal.anisotropy = 8;
  const L = (o, n, r) => { const t = leatherNormal.clone(); t.repeat.set(r, r); t.needsUpdate = true; return new THREE.MeshPhysicalMaterial({ color: 0x060607, side: THREE.DoubleSide, normalMap: t, normalScale: new THREE.Vector2(n, n), ...o }); };
  return {
    leather: L({ roughness: .36, clearcoat: .35, clearcoatRoughness: .28 }, .16, 1.1),
    soft: L({ roughness: .40, clearcoat: .22, clearcoatRoughness: .35, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(0x3a3a3e) }, .13, 1),
    smooth: L({ roughness: .33, clearcoat: .45, clearcoatRoughness: .22 }, .22, 1.2),
    dark: new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 1, side: THREE.DoubleSide }),
    thread: new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: .6 }),
    logo: new THREE.MeshPhysicalMaterial({ color: 0xf0c67c, metalness: 1, roughness: .21, emissive: 0x7a5220, emissiveIntensity: .42, envMapIntensity: 1.75, clearcoat: .4, clearcoatRoughness: .08 }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xdfb469, metalness: 1, roughness: .2, emissive: 0x5a3a12, emissiveIntensity: .42, envMapIntensity: 1.2, clearcoat: .3, clearcoatRoughness: .1 }),
  };
}
