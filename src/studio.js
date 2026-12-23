// Studio photo virtuel : boîtes à lumière → carte d'environnement, recalculée quand l'ambiance change.
import * as THREE from 'three';
export const MOODS = {
  //         plafond, gauche, droite, contre-jour, face, ambiance, [couleurs], clé (spot), couleur clé, position clé
  soir:   { top: 5.5, left: 10, right: 5, rim: 9, front: .5, amb: .02, c: '#f3f4f8', cl: '#ffffff', key: 34, kc: '#ffffff', kp: [-2.6, 4.4, 3.4], marble: .62 },
  flash:  { top: 2.0, left: 1.2, right: 1.2, rim: 1.0, front: 9, amb: .03, c: '#ffffff', cl: '#ffffff', key: 95, kc: '#ffffff', kp: [.25, 2.0, 7], marble: .85 },
  bougie: { top: .9, left: 13, right: 1.6, rim: 6, front: 2.6, amb: .03, c: '#ff9a4a', cl: '#ff8a33', key: 80, kc: '#ff9c50', kp: [-3.2, 1.7, 3.6], marble: .55 },
  neon:   { top: 1.2, left: 4.5, right: 20, rim: 14, front: .9, amb: .012, c: '#ff1420', cl: '#ff0a18', key: 34, kc: '#ff1b22', kp: [3.2, 2.8, 3.0], marble: .55 },
  lune:   { top: 9, left: 1.6, right: 4.5, rim: 18, front: .35, amb: .012, c: '#bfd0ee', cl: '#a9c0ea', key: 30, kc: '#c3d4f5', kp: [2.2, 5.6, .8], marble: .45 },
  jour:   { top: 7.0, left: 9.5, right: 6.0, rim: 6.0, front: 1.0, amb: .24, l2: .02, c: '#ffffff', cl: '#ffffff', key: 62, kc: '#fffaf2', kp: [-2.8, 5.2, 4.2], marble: 1 },
};
export class Studio {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.pm = new THREE.PMREMGenerator(renderer); this.env = new THREE.Scene();
    const box = (w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .4, 0); this.env.add(m); return m; };
    this.b = { top: box(5, 2.2, 0, 5, .8), left: box(1.0, 6.5, -5, 1.6, 1.6), right: box(.8, 6.5, 5, 1.6, .8), rim: box(6, .8, 0, 3.2, -5), front: box(3.2, 3.2, .4, 1.6, 6) };
    this.b.l2 = box(.28, 6.5, -4.2, 1.6, 3.4); this.b.r2 = box(.22, 6.5, 4.3, 1.6, 3.2);
    this.amb = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); this.env.add(this.amb);
    const k = this.key = new THREE.SpotLight(0xffffff, 30, 0, .36, .55, 1.6); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.bias = -.0004; k.shadow.normalBias = .012; k.shadow.camera.near = 1; k.shadow.camera.far = 14; k.target.position.set(0, .3, 0);
    scene.add(k, k.target);
    this.cur = this.pack(MOODS.soir); this.from = this.cur; this.to = this.cur; this.t = 1; this.flick = 0; this.apply(this.cur); this.bake();
  }
  pack(m) { return { l2: .5, ...m, c: new THREE.Color(m.c), cl: new THREE.Color(m.cl), kc: new THREE.Color(m.kc), kp: new THREE.Vector3(...m.kp) }; }
  set(name, dur = 1.2) { if (this.name === name) return; this.name = name; this.from = this.cur; this.to = this.pack(MOODS[name]); this.t = 0; this.dur = dur; if (!dur) { this.cur = this.to; this.t = 1; this.apply(this.cur); this.bake(); } }
  apply(m) {
    const s = (k, i, c) => this.b[k].material.color.copy(c).multiplyScalar(i);
    s('top', m.top, m.c); s('left', m.left, m.cl); s('l2', m.left * m.l2, m.c); s('right', m.right, m.cl); s('r2', m.right * m.l2, m.c); s('rim', m.rim, m.c); s('front', m.front, m.c);
    this.amb.material.color.copy(m.c).multiplyScalar(m.amb); this.key.color.copy(m.kc); this.key.intensity = m.key; this.key.position.copy(m.kp);
  }
  bake() { const rt = this.pm.fromScene(this.env, .012, .1, 30); this.scene.environment = rt.texture; this.rt?.dispose(); this.rt = rt; }
  update(dt, time) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur); const k = this.t * this.t * (3 - 2 * this.t), a = this.from, b = this.to, o = {};
      for (const n in b) o[n] = typeof b[n] === 'number' ? a[n] + (b[n] - a[n]) * k : b[n].isColor ? new THREE.Color().lerpColors(a[n], b[n], k) : new THREE.Vector3().lerpVectors(a[n], b[n], k);
      this.cur = o; this.apply(o); this.acc = (this.acc || 0) + dt; if (this.acc > .05 || this.t === 1) { this.acc = 0; this.bake(); }
    }
    // la bougie tremble, le néon grésille
    const n = this.name; let f = 1;
    if (n === 'bougie') f = .86 + .09 * Math.sin(time * 9.1) * Math.sin(time * 3.7) + .06 * Math.sin(time * 17.3 + 2 * Math.sin(time * 1.3));
    if (n === 'neon') f = Math.sin(time * 1.7) > .985 ? .55 : 1;
    this.key.intensity = this.cur.key * f; this.scene.environmentIntensity = n === 'bougie' ? .8 + .2 * f : 1;
  }
}
