import * as THREE from 'three';
import { BAGS, materials } from './bags.js';
import { Cloth, Hidden, clothMaterial } from './cloth.js';
import { Studio } from './studio.js';
import { contact } from './set.js';
import { audio } from './audio.js';
import { IDS, Q, FINAL, RESULT, holdIndex, tally, winner } from './quiz.js';
import marbleURL from '../assets/marble.webp';
import leatherURL from '../assets/leather.webp';

const $ = s => document.querySelector(s), body = document.body, { min, max, abs, sin, cos, exp, PI } = Math;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, fine = matchMedia('(hover:hover)').matches;
const lerp = (a, b, k) => a + (b - a) * k, ease = t => t * t * (3 - 2 * t), wait = s => new Promise(r => setTimeout(r, s * 1000));

// ————— rendu
const gl = $('#gl'); let R;
try { R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { $('#intro p').textContent = 'Votre navigateur ne peut pas afficher la 3D. Activez l’accélération graphique, puis rechargez la page.'; $('#intro .r').hidden = true; body.dataset.stage = 'intro'; throw e; }
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
let pr = min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .5, 60), studio = new Studio(R, scene);
const turn = new THREE.Group(); scene.add(turn);

const F = { ppu: 0, y: .7 }, view = { yaw: 0, pitch: 0 };
const tall = matchMedia('(max-width:900px) and (max-aspect-ratio:5/4)'); // même seuil que style.css
let W = innerWidth || 1, H = innerHeight || 1, stage = 'load', small = tall.matches;
function frameGoal() {
  if (stage === 'result') return small ? { ppu: min(W * .445, H * .225), y: .49 } : { ppu: min(H * .385, W * .222), y: .79 };
  return small ? { ppu: min(W * .40, H * .215), y: .50 } : { ppu: min(H * .35, W * .198), y: .715 };
}
const O = new THREE.Vector3();
function place(w, h, ppu, y, yaw, pitch) {
  cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
  const d = h / (2 * Math.tan(cam.fov * PI / 360) * ppu), p = .145 + pitch;
  cam.position.set(sin(yaw) * cos(p) * d, .55 + sin(p) * d, cos(yaw) * cos(p) * d); cam.lookAt(0, .55, 0); cam.updateMatrixWorld();
  O.set(0, 0, 0).project(cam); const sy = (1 - O.y) / 2 * h; cam.setViewOffset(w, h, 0, sy - y * h, w, h);
}

// ————— texte géant
const G = $('#giant'), [g1, g2] = G.children;
const probe = document.createElement('canvas').getContext('2d');
const width = s => { probe.font = '700 100px Heros, Helvetica, Arial'; return probe.measureText(s).width / 100 - .045 * s.length; };
let word = { kind: 'clock' };
function layoutGiant() {
  const st = (b, o) => { b.style.cssText = Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';'); }, pad = small ? 14 : max(20, W * .028), low = !small && (H <= 500 || W <= 900), foot = H <= 360 ? 190 : 206; // low : écran bas, le mot s'arrête au-dessus des textes
  if (word.kind === 'clock') {
    const s = small ? min((W / 2 - 18) / width('00'), H * .25) : low ? min(W * .315, H * .5, (H - foot - 46) / .735) : min(W * .315, H * .62), top = small ? H * .125 : low ? 46 : H * .15;
    st(g1, { left: pad - s * .035 + 'px', top: top + 'px', 'font-size': s + 'px' }); st(g2, { right: pad + 'px', top: top + 'px', 'font-size': s + 'px' });
  } else {
    const two = small && word.b, a = two ? word.a : [word.a, word.b].filter(Boolean).join(' ');
    const fit = t => min((W - pad * 2) / width(t), H * (small ? .30 : low ? (H <= 360 ? .36 : .42) : .52));
    const s = fit(a) * (low && W <= 760 && a.includes('À') ? .85 : 1), top = small ? (word.kind === 'name' ? max(106, H * .135) : H * .095) : (low ? 50 : max(64, H * (word.kind === 'name' ? .10 : .13))) + (a.includes('À') ? s * .16 : 0); g1.textContent = a; g2.textContent = two ? word.b : '';
    const x = (t, s) => (W - width(t) * s) / 2 - s * .03;
    st(g1, { left: x(a, s) + 'px', top: top + 'px', 'font-size': s + 'px' });
    if (two) { const q = fit(word.b); st(g2, { left: x(word.b, q) + 'px', top: top + s * .80 + 'px', 'font-size': q + 'px' }); }
  }
}
let clock = 19 * 60;
const pad2 = n => String(n).padStart(2, '0');
function showClock(m) { m = Math.round(m); clock = m; const k = ((m % 1440) + 1440) % 1440; g1.textContent = pad2(k / 60 | 0); g2.textContent = pad2(k % 60); }
const mins = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b + (a < 12 ? 1440 : 0); };
let roll = null; const rollTo = (h, dur = 1.5) => new Promise(r => { roll = { a: clock, b: mins(h), t: 0, dur: calm ? .01 : dur, r }; });

function resize() { W = innerWidth || 1; H = innerHeight || 1; small = tall.matches; R.setPixelRatio(pr); R.setSize(W, H, false); layoutGiant(); }

// ————— plateau
const silk = clothMaterial(), hidden = new Hidden(IDS), cloth = new Cloth(hidden, { N: fine ? 72 : 60 });
const sheet = new THREE.Mesh(cloth.geo, silk.m); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false; scene.add(sheet);
const plinth = (() => { const g = new THREE.BoxGeometry(1.9, 3.4, 1.6), uv = g.attributes.uv, S = [[.47, 1], [.47, 1], [.56, .47], [.56, .47], [.56, 1], [.56, 1]]; for (let i = 0; i < uv.count; i++) { const [a, b] = S[i / 4 | 0]; uv.setXY(i, .24 + uv.getX(i) * a, uv.getY(i) * b); } const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ roughness: .24, clearcoat: .5, clearcoatRoughness: .06 })); m.position.y = -1.7; m.receiveShadow = m.castShadow = true; return m; })();
scene.add(plinth);
let mats; const bags = {}; let shown = null;
const getBag = id => { if (!bags[id]) { const b = new THREE.Group(), B = BAGS.find(x => x.id === id); b.add(B.build(mats), contact(B.foot)); b.visible = false; turn.add(b); bags[id] = b; } return bags[id]; };
function showBag(id) { for (const k in bags) bags[k].visible = false; shown = id; if (id) getBag(id).visible = true; }

// ————— pointeur : on caresse, on tire
const ptr = { x: 0, y: 0, nx: 0, ny: 0, down: false, id: null }, ray = new THREE.Raycaster(), V2 = new THREE.Vector2(), plane = new THREE.Plane(), hitP = new THREE.Vector3(), nrm = new THREE.Vector3();
const cast = (x, y) => { V2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(V2, cam); return ray.ray; };
let pulling = null, spin = 0, spinV = 0, idle = 0;
addEventListener('pointermove', e => {
  const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; if (abs(dx) + abs(dy) > 0 && T > still) body.classList.add('moved'); ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = ptr.x / W * 2 - 1; ptr.ny = ptr.y / H * 2 - 1;
  if (stage === 'result') { if (ptr.down) { spin += dx * .0085; spinV = dx * .0085; idle = 0; } return; }
  if (pulling && pulling.free) { cast(ptr.x, ptr.y).intersectPlane(plane, hitP) && cloth.grab?.to.copy(hitP); if (cloth.grab && cloth.grab.to.distanceTo(pulling.from) > .62) release(dx); return; }
  if (e.target === gl && sheet.visible && cloth.solid && (abs(dx) + abs(dy)) > 1) { const p = cloth.pick(cast(ptr.x, ptr.y)); if (p) { const k = min(1, 26 / (abs(dx) + abs(dy) + 1)) * .045; cloth.push(p, dx * k, -dy * k, -.35); } }
});
gl.addEventListener('pointerdown', e => {
  ptr.down = true; ptr.x = e.clientX; ptr.y = e.clientY; try { gl.setPointerCapture(e.pointerId); } catch {}
  if (stage === 'pull' && !pulling) { const p = cloth.pick(cast(ptr.x, ptr.y), .3); if (p) { cam.getWorldDirection(nrm); plane.setFromNormalAndCoplanarPoint(nrm, p); cloth.take(p, .24); pulling = { free: true, from: p.clone() }; } }
});
const up = () => { ptr.down = false; if (pulling?.free) { cloth.grab = null; pulling = null; } };
gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);

// ————— boucle
let last = 0, slow = 0, frames = 0, holdT = 0, T = 0, reveal = null, gust = 0, slump = 0, born = 0, still = 0;
function update(dt) {
  T += dt; frames++;
  const g = frameGoal(), k = F.ppu ? 1 - exp(-dt * 2.6) : 1; F.ppu = lerp(F.ppu || g.ppu, g.ppu, k); F.y = lerp(F.y, g.y, k);
  view.yaw = lerp(view.yaw, (stage === 'result' ? .10 : .17) * ptr.nx, 1 - exp(-dt * 2.2)); view.pitch = lerp(view.pitch, .05 * ptr.ny, 1 - exp(-dt * 2.2));
  silk.update(dt); hidden.update(dt); studio.update(dt, T);
  if (roll) { roll.t += dt; const u = min(1, roll.t / roll.dur), v = Math.round(lerp(roll.a, roll.b, 1 - (1 - u) ** 3)); if (v !== clock) { showClock(v); if (frames % 3 === 0) audio.tick(); } if (u === 1) { const r = roll.r; roll = null; r(); } }
  if (holding) hold(dt);
  if (reveal) {
    const r = reveal; r.t += dt; const u = r.t, e = min(1, u / 1.05), p = e * e * e; if (cloth.grab) { cloth.grab.to.set(r.o.x + r.d * 4.6 * p, r.o.y + .55 * ease(min(1, u / .5)) + 1.6 * p, r.o.z + 1.0 * p); cloth.grab.gather = 1 - .6 * min(1, u * 2); }
    if (u > .16) cloth.solid = false; if (u > 1.0 && !r.done) { r.done = true; flash(); }
  }
  if (sheet.visible) { gust *= exp(-dt * 1.4); cloth.wind = gust + (holding ? min(.34, holdT * .07) * (.7 + .3 * sin(T * 5)) : 0); cloth.step(min(dt, 1 / 40), cloth.sub || 7); audio.silk(cloth.energy); if (cloth.solid && !cloth.grab && !holding && frames % 20 === 0) { slump = cloth.slumped && T - born > 5 ? slump + 1 : 0; if (slump > 3) { slump = 0; born = T; cloth.reset(2.5); } } } else audio.silk(0);
  if (shown && stage === 'result') { idle += dt; if (!ptr.down) { spin += spinV; spinV *= exp(-dt * 3.2); if (abs(spinV) < 4e-4 && idle > 2 && !calm) { const n = Math.round(spin / (2 * PI)) * 2 * PI; spin = lerp(spin, n - .27 + .20 * sin(T * .42), 1 - exp(-dt * 1.1)); } } turn.rotation.y = spin; }
  const m = studio.cur.marble; plinth.material.color.setScalar(m);
  studio.key.position.x = studio.cur.kp.x + ptr.nx * .7;
}
function render() { place(W, H, F.ppu, F.y, view.yaw, view.pitch); R.render(scene, cam); }
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden) return; const dt = min(.05, max(.001, raw));
  update(dt); render();
  // s'adapte à la machine
  if (frames > 40 && raw < .5) { slow = lerp(slow, raw, .05); if (slow > .027 && frames % 50 === 0) { if (pr > 1) { pr = max(1, pr - .35); R.setPixelRatio(pr); R.setSize(W, H, false); } else if ((cloth.sub || 7) > 6) cloth.sub = (cloth.sub || 7) - 1; } }
}

// ————— déroulé
let ans = [], late = 0, qi = 0, run = 0, holding = false, res = null, fabric = 'satin';
const setStage = s => { stage = s; body.dataset.stage = s; body.classList.toggle('pull', s === 'pull'); };
const show = id => { for (const s of ['intro', 'quiz', 'result']) $('#' + s).hidden = s !== id; };
const enter = el => { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); };
function lean(extra) { // la forme cachée écoute les réponses
  const s = tally(ans); if (extra) extra.forEach((v, i) => s[i] += v); const b = .16 + .09 * (ans.length + (extra ? 1 : 0)), e = s.map(v => exp(v * b)), t = e.reduce((a, c) => a + c); hidden.goal = e.map(v => v / t);
}
const sides = () => { cloth.windDir = Math.random() < .5 ? 0 : PI; gust = max(gust, .55); };

function ask(i) {
  qi = i; const q = Q[i], box = $('#a'), sec = $('#quiz'); sec.classList.remove('out'); box.className = 'r'; box.replaceChildren(); box.at = null; $('#back').hidden = !i; body.classList.remove('moved'); still = T + .15; $('#q').textContent = q.q; $('#hint').textContent = ''; audio.scene(i);
  if (q.kind === 'hold') {
    $('#hint').textContent = 'Maintenez, puis relâchez en arrivant.';
    const b = document.createElement('button'); b.type = 'button'; b.id = 'hold'; b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48.5"/><circle class="p" cx="50" cy="50" r="48.5" pathLength="1"/></svg><span>Maintenir</span>';
    const on = e => { if (e.type === 'keydown' && (e.repeat || (e.key !== ' ' && e.key !== 'Enter'))) { if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); return; } e.preventDefault(); if (holding || box.classList.contains('done')) return; try { b.setPointerCapture(e.pointerId); } catch {} holding = true; holdT = 0; roll = null; clock = mins(q.h); };
    const off = e => { if (e.type === 'keyup' && e.key !== ' ' && e.key !== 'Enter') return; if (holding) arrive(); };
    b.addEventListener('pointerdown', on); b.addEventListener('keydown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('keyup', off); b.addEventListener('blur', off); b.addEventListener('contextmenu', e => e.preventDefault());
    box.append(b);
  } else q.a.forEach((o, k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'row'; b.textContent = o.t;
    b.addEventListener('click', () => pick(k, b));
    if (fine) b.addEventListener('pointermove', () => { if (box.classList.contains('done') || !body.classList.contains('moved') || box.at === k) return; box.at = k; if (q.kind === 'fabric') { silk.set(o.v); sides(); } else if (q.kind === 'light') studio.set(o.v, .45); else { lean(o.s); gust = max(gust, .28); } audio.tick(); });
    box.append(b);
  });
  if (fine) box.onpointerleave = () => { box.at = null; if (box.classList.contains('done') || q.kind === 'hold') return; if (q.kind === 'fabric') silk.set(fabric); else if (q.kind === 'light') studio.set('soir', .7); else lean(); };
  enter(sec.querySelector('.l')); enter(box); $('#q').focus({ preventScroll: true });
}
const lateAt = t => min(90, t * 5 + t * t * 1.15);
function hold(dt) {
  holdT += dt; late = Math.round(lateAt(holdT)); if (mins(Q[1].h) + late !== clock) { showClock(mins(Q[1].h) + late); audio.tick(); }
  const p = $('#hold .p'); if (p) p.style.strokeDashoffset = 1 - late / 90; if (late >= 90) arrive();
}
function arrive() { holding = false; late = max(1, late); const k = holdIndex(late); $('#hold span').textContent = `${late} min`; $('#hint').textContent = Q[1].a[k].say; pick(k); }
async function pick(k, btn) {
  const box = $('#a'), q = Q[qi], me = run; if (box.classList.contains('done')) return; box.classList.add('done'); btn?.classList.add('on'); audio.click();
  ans.push(k); const o = q.a[k]; if (q.kind === 'fabric') { fabric = o.v; silk.set(o.v); } if (q.kind === 'light') studio.set(o.v, .6); sides(); lean();
  await wait(q.kind === 'hold' ? 1.9 : q.kind ? 1.25 : .75); if (me !== run) return;
  $('#quiz').classList.add('out'); const n = Q[qi + 1] || FINAL;
  if (n === FINAL) { res = IDS[winner(ans)]; hidden.goal = IDS.map(i => +(i === res)); audio.scene(6); setTimeout(() => getBag(res), 500); }
  await Promise.all([rollTo(n.h), wait(.5)]); if (me !== run) return;
  n === FINAL ? finale() : ask(qi + 1);
}
async function back() {
  if (stage !== 'quiz' || !qi || holding || $('#a').classList.contains('done')) return;
  const me = ++run, i = qi - 1, q = Q[i]; $('#a').classList.add('done'); audio.click(); ans.pop(); $('#quiz').classList.add('out');
  if (q.kind === 'fabric') silk.set(fabric = 'satin'); if (q.kind === 'light') studio.set('soir', .7); sides(); lean();
  await Promise.all([rollTo(q.h, .9), wait(.45)]); if (me === run) ask(i);
}
function finale() {
  $('#back').hidden = true;
  setStage('pull'); const box = $('#a'); box.className = 'r'; box.replaceChildren(); $('#quiz').classList.remove('out'); $('#q').textContent = FINAL.q; $('#hint').textContent = fine ? 'Saisissez-la et tirez d’un geste.' : 'Du doigt, d’un geste.';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'row'; b.textContent = 'Tirer'; b.onclick = () => { if (!reveal) { const top = new THREE.Vector3(0, 1.4, .1), p = cloth.pick(new THREE.Ray(new THREE.Vector3(.1, 6, 0), new THREE.Vector3(0, -1, 0)), .3) || top; cloth.take(p, .3); pulling = { from: p.clone() }; release(1); } };
  box.append(b); enter($('#quiz .l')); enter(box); $('#q').focus({ preventScroll: true });
}
function release(dir) {
  if (reveal) return; pulling = { free: false }; reveal = { t: 0, o: cloth.grab.to.clone(), d: dir < 0 ? -1 : 1 }; audio.hush(); $('#quiz').classList.add('out'); body.classList.remove('pull');
  turn.rotation.y = spin = -.5; showBag(res); G.style.opacity = 0;
}
function flash() {
  audio.flash(); const f = $('#flash'); f.getAnimations().forEach(a => a.cancel());
  f.animate(calm ? [{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: .035 }, { opacity: 1, offset: .14 }, { opacity: 0 }], { duration: calm ? 1200 : 1500, easing: 'ease-out' });
  const me = run; setTimeout(() => me === run && day(), calm ? 480 : 90);
}
function day() {
  sheet.visible = false; reveal = pulling = null; cloth.grab = null; studio.set('jour', 0); body.classList.add('day'); $('meta[name=theme-color]').content = '#e9e8e6'; setStage('result');
  F.ppu = frameGoal().ppu * 1.22; F.y = frameGoal().y + .06; spin = -1.25; spinV = 0; idle = 3; audio.dawn(); card(res, true);
}
function card(id, first) {
  const r = RESULT[id]; showBag(id); if (!first) { spin = -1.1; idle = 3; spinV = 0; }
  word = { kind: 'name', a: r.name.toUpperCase() }; layoutGiant(); G.style.opacity = 1;
  $('#name').textContent = id === res ? `Vous êtes\n${{ jour: 'le Sac de Jour', cinq: 'Le 5\u00a0à\u00a07' }[id] || r.name}.` : r.name; $('#line').textContent = r.line; $('#fact').textContent = r.fact; $('#night').textContent = night();
  $('#index').hidden = false; for (const b of $('#index').children) b.setAttribute('aria-current', b.dataset.id === id);
  show('result'); enter($('#result .l')); if (first) { enter($('#result .r')); $('#name').focus({ preventScroll: true }); }
}
const night = () => 'Votre nuit : ' + ans.map((a, i) => i === 1 ? `${late} minute${late > 1 ? 's' : ''} de retard.` : Q[i].a[a].r).map((s, i) => i ? s : s[0].toLowerCase() + s.slice(1)).join(' ');

async function begin(sound) {
  if (stage !== 'intro') return; const me = ++run; audio.toggle(sound); label(); audio.dusk(); audio.click(); setStage('quiz'); G.style.opacity = 0; $('#intro').classList.add('out'); sides(); gust = 1;
  await wait(.55); if (me !== run) return; word = { kind: 'clock' }; showClock(17 * 60); layoutGiant(); G.style.opacity = 1; await rollTo(Q[0].h, 1.3); if (me !== run) return; show('quiz'); ask(0);
}
async function again() {
  ++run; ans = []; late = 0; res = null; holding = false; reveal = pulling = null; fabric = 'satin'; silk.set('satin'); const f = $('#flash'); f.animate([{ opacity: 0, background: '#000' }, { opacity: 1, background: '#000', offset: .45 }, { opacity: 0, background: '#000' }], { duration: 1300, easing: 'ease-in-out' });
  await wait(.56); body.classList.remove('day'); $('meta[name=theme-color]').content = '#000000'; $('#index').hidden = true; showBag(null); turn.rotation.y = 0; studio.set('soir', 0); home();
}
function home() {
  setStage('intro'); audio.dusk(); audio.scene(0); word = { kind: 'brand', a: 'SAINT', b: 'LAURENT' }; layoutGiant(); G.style.opacity = 1; $('#intro').classList.remove('out'); show('intro'); enter($('#intro .l')); enter($('#intro .r'));
  hidden.goal = IDS.map(() => .2); hidden.w = [...hidden.goal]; hidden.mixNow(); cloth.wind = 0; born = T; cloth.reset(); sheet.visible = true; if (calm) for (let i = 0; i < 160; i++) cloth.step(1 / 40, 6);
}
const label = () => { $('#sound').textContent = `Son : ${audio.on ? 'oui' : 'non'}`; $('#sound').setAttribute('aria-pressed', audio.on); };

// ————— image à garder (1080 × 1920)
async function poster() {
  const w = 1080, h = 1920, r = RESULT[shown], keep = R.getPixelRatio(), ry = turn.rotation.y; turn.rotation.y = -.30;
  R.setPixelRatio(1); R.setSize(w, h, false); place(w, h, 575, .69, 0, 0); R.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#e9e8e6'; x.fillRect(0, 0, w, h); x.fillStyle = '#000';
  const N = r.name.toUpperCase(), s = min((w - 96) / width(N), 620); x.font = `700 ${s}px Heros, Helvetica, Arial`; x.letterSpacing = -.045 * s + 'px'; x.textBaseline = 'alphabetic'; x.fillText(N, (w - width(N) * s) / 2 - s * .02, 190 + s * .73);
  x.drawImage(gl, 0, 0); x.letterSpacing = '0px'; x.font = '700 30px Heros, Helvetica, Arial'; x.textAlign = 'center'; x.fillText('SAINT LAURENT', w / 2, 108);
  const gr = x.createLinearGradient(0, 1440, 0, 1610); gr.addColorStop(0, 'rgba(233,232,230,0)'); gr.addColorStop(1, '#e9e8e6'); x.fillStyle = gr; x.fillRect(0, 1440, w, h - 1440);
  x.fillStyle = '#000'; x.font = '400 32px Heros, Helvetica, Arial'; const words = (shown === res ? night() : r.line).split(' '); let line = '', y = 1690; const rows = []; for (const q of words) { if (x.measureText(line + q).width > w - 190) { rows.push(line); line = ''; } line += q + ' '; } rows.push(line); y = 1810 - rows.length * 46; rows.forEach((l, i) => x.fillText(l.trim(), w / 2, y + i * 46)); x.font = '400 22px Heros, Helvetica, Arial'; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillText('Concept non officiel', w / 2, 1868);
  turn.rotation.y = ry; R.setPixelRatio(keep); R.setSize(W, H, false); render();
  return new Promise(ok => c.toBlob(ok, 'image/png'));
}
async function save() {
  const b = await poster(), n = `sous-la-soie-${shown}.png`, f = new File([b], n, { type: 'image/png' });
  if (!fine && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ————— branchements
$('#go').onclick = () => begin(true); $('#gomute').onclick = () => begin(false); $('#sound').onclick = () => { audio.toggle(); label(); }; $('#again').onclick = again; $('#back').onclick = back; $('#save').onclick = save;
for (const id of ['cinq', 'loulou', 'kate', 'jour', 'icare']) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = RESULT[id].name; b.onclick = () => { if (shown !== id) { audio.click(); card(id); } }; $('#index').append(b); }
$('#index').hidden = true; addEventListener('resize', resize); if (!fine) body.classList.add('touch'); if (self !== top) body.classList.add('embed'); // intégré dans une page : voir style.css

const TL = new THREE.TextureLoader(), [ma, le] = await Promise.all([TL.loadAsync(marbleURL), TL.loadAsync(leatherURL), document.fonts.load('700 100px Heros'), document.fonts.load('400 17px Heros')]);
ma.colorSpace = THREE.SRGBColorSpace; ma.wrapS = ma.wrapT = THREE.MirroredRepeatWrapping; ma.anisotropy = 8; plinth.material.map = ma; mats = materials(le);
resize(); studio.set('soir', 0); home(); requestAnimationFrame(t => { last = t; loop(t); });
// les sacs se fabriquent en coulisses pendant l'introduction
(async () => { for (const id of IDS) { await wait(calm ? .1 : 1.1); if (stage === 'result') break; await R.compileAsync(getBag(id), cam, scene).catch(() => {}); } })(); // sans jamais les rendre visibles : ce serait dévoiler la fin
if (LAB) window.lab = { silk, audio, demo(id, a, m) { ++run; ans = a; late = m; if (stage !== 'result') { res = id; day(); } else { res = id; card(id, true); } }, pull(id) { ++run; ans = [1, 2, 3, 2, 3, 0]; late = 37; res = id; hidden.goal = IDS.map(i => +(i === id)); getBag(id); word = { kind: 'clock' }; showClock(mins('05:07')); layoutGiant(); show('quiz'); finale(); }, cam, scene, R, F, view, update, render, cloth, hidden, studio, get state() { return { stage, qi, ans, late, res, shown }; }, skip(n) { for (let i = 0; i < n; i++) update(1 / 40); render(); }, poster, card, set res(v) { res = v; } };
