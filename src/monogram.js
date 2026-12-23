// Monogramme : tracé relevé sur le logo fourni (assets/monogram.json), une forme par lettre
// pour garder l'entrelacs en relief. Hauteur = 2 (−1 → 1), centré.
import * as THREE from 'three';
import letters from '../assets/monogram.json';
const Z = { Y: 0, L: 0, S: .035 }, BEVEL = .012; // le S passe devant
let cache;
export function monogram(mat, height = .3, depth = .09) {
  cache ??= Object.entries(letters).map(([k, pts]) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 3 });
    // faces très légèrement bombées : la lumière glisse sur l'or au lieu de le remplir d'un aplat
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < n.count; i++) if (n.getZ(i) > .99) { v.set(p.getX(i) * .55, p.getY(i) * .34 + .10, 1).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    g.translate(0, 0, Z[k]); return g;
  });
  const G = new THREE.Group();
  for (const g of cache) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; G.add(m); }
  G.scale.setScalar(height / 2); return G;
}
