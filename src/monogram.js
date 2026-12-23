// Monogramme monobloc : une seule pièce de métal, contour relevé sur le logo fourni
// (assets/monogram.json : o = contour, h = jours, r = rivets). Hauteur = 2 (−1 → 1), centré.
import * as THREE from 'three';
import shape from '../assets/monogram.json';
const BEVEL = .014, V = p => new THREE.Vector2(...p); let cache;
export function monogram(mat, height = .3, { depth = .10, rivets = false } = {}) {
  if (!cache) {
    const s = new THREE.Shape(shape.o.map(V)); s.holes = shape.h.map(h => new THREE.Path(h.map(V)));
    const g = cache = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 3 });
    // face à peine bombée : la lumière glisse sur l'or au lieu de le remplir d'un aplat
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < n.count; i++) if (n.getZ(i) > .99) { v.set(p.getX(i) * .55, p.getY(i) * .34 + .10, 1).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  const g = cache.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > .5) p.setZ(i, p.getZ(i) - 1 + depth);
  const G = new THREE.Group(), m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; G.add(m);
  if (rivets) for (const [x, y] of shape.r) { const r = new THREE.Mesh(new THREE.TorusGeometry(.019, .0065, 8, 20), mat); r.position.set(x, y, depth + BEVEL); G.add(r); const c = new THREE.Mesh(new THREE.SphereGeometry(.013, 12, 8), mat); c.scale.z = .5; c.position.copy(r.position); G.add(c); }
  G.scale.setScalar(height / 2); return G;
}
