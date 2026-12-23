// Décor : ombre de contact + socle de marbre.
import * as THREE from 'three';
export function contact([hx, hz] = [.52, .08], w = 1.9, d = 1.2) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  const id = x.createImageData(256, 160);
  for (let j = 0; j < 160; j++) for (let i = 0; i < 256; i++) { const u = (i / 255 * 2 - 1) * (w / 2), v = (j / 159 * 2 - 1) * (d / 2), q = Math.hypot(Math.max(0, Math.abs(u) - hx), Math.max(0, Math.abs(v) - hz)), m = 1 - Math.max(Math.abs(u) / (w / 2), Math.abs(v) / (d / 2)), a = Math.exp(-Math.pow(q / .17, 1.5)) * Math.min(1, Math.max(0, m) / .16); id.data[(j * 256 + i) * 4 + 3] = a * 215; }
  x.putImageData(id, 0, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .002; m.renderOrder = 1; return m;
}
