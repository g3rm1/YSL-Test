// Allègement de Three.js 0.180.0 sans changer le rendu : on ne retire que des branches jamais prises par ce jeu.
// 1. GLSL : commentaires, espaces et blocs #ifdef dont l'option n'est jamais définie   2. shaders de matières absentes   3. WebXR
import { readFileSync as R, readdirSync } from 'node:fs';
const T = new URL('./node_modules/three/', import.meta.url).pathname, C = T + 'src/renderers/shaders/ShaderChunk/', L = T + 'src/renderers/shaders/ShaderLib/';
if (JSON.parse(R(T + 'package.json')).version !== '0.180.0') throw Error('light.mjs est écrit pour three 0.180.0 : revérifier avant de changer de version');
// options réellement définies par les matières du jeu (relevées dans tous ses états) ; toute autre option USE_* est morte
export const ALIVE = new Set('USE_ALPHAMAP USE_ANISOTROPY USE_CLEARCOAT USE_ENVMAP USE_INSTANCING USE_MAP USE_NORMALMAP USE_NORMALMAP_TANGENTSPACE USE_SHADOWMAP USE_SHEEN USE_SPECULAR'.split(' '));
const LIB = ['basic', 'standard', 'depth', 'distanceRGBA']; // + physical, déclaré à part
const files = [...readdirSync(C).map(f => C + f), ...readdirSync(L).map(f => L + f)];
for (const f of files) for (const m of R(f, 'utf8').matchAll(/^\s*#define\s+(USE_\w+)/gm)) ALIVE.add(m[1]); // définies par un shader : on n'y touche pas
const NEVER = new Set('SHADOWMAP_TYPE_PCF SHADOWMAP_TYPE_VSM ENVMAP_TYPE_CUBE ENVMAP_MODE_REFRACTION ENVMAP_BLENDING_MULTIPLY ENVMAP_BLENDING_MIX ENVMAP_BLENDING_ADD TOON LAMBERT PHONG MATCAP FLAT_SHADED'.split(' '));
const dead = id => NEVER.has(id) || /^USE_/.test(id) && !ALIVE.has(id);

// évaluation à trois valeurs d'une condition : true, false, ou null si elle dépend de la matière ou de la carte graphique
function cond(s) {
  const t = s.match(/defined|\w+|\|\||&&|[!()]|[^\s\w]+/g) || []; let i = 0;
  const or = () => { let a = and(); while (t[i] === '||') { i++; const b = and(); a = a === true || b === true ? true : a === false && b === false ? false : null; } return a; };
  const and = () => { let a = not(); while (t[i] === '&&') { i++; const b = not(); a = a === false || b === false ? false : a === true && b === true ? true : null; } return a; };
  const not = () => { if (t[i] === '!') { i++; const a = not(); return a === null ? null : !a; } return atom(); };
  const atom = () => { let a = null; if (t[i] === '(') { i++; a = or(); if (t[i++] !== ')') throw Error('condition : ' + s); } else if (t[i] === 'defined') { i++; const p = t[i] === '('; if (p) i++; a = dead(t[i++]) ? false : null; if (p && t[i++] !== ')') throw Error('condition : ' + s); } else i++; while (i < t.length && !/^(\|\||&&|\))$/.test(t[i])) { a = null; if (t[i] === '(') { i++; or(); } i++; } return a; };
  const v = or(); if (i !== t.length) throw Error('condition : ' + s); return v;
}
function prune(lines) {
  const out = []; let i = 0;
  const block = stop => { const o = []; while (i < lines.length) { const l = lines[i], d = (l.match(/^#\s*(ifdef|ifndef|if|elif|else|endif)\b\s*(.*)$/) || []); if (d[1] && /^(elif|else|endif)$/.test(d[1])) { if (!stop) throw Error('#' + d[1] + ' orphelin'); return o; } if (!d[1]) { o.push(l); i++; continue; }
    const br = []; let k = d[1], c = d[2], raw = l; for (;;) { i++; const body = block(true); br.push({ v: k === 'ifdef' ? (dead(c.trim()) ? false : null) : k === 'ifndef' ? (dead(c.trim()) ? true : null) : k === 'else' ? true : cond(c), k, c, raw, body }); const n = lines[i].match(/^#\s*(elif|else|endif)\b\s*(.*)$/); if (n[1] === 'endif') { i++; break; } k = n[1]; c = n[2]; raw = lines[i]; }
    const keep = []; for (const b of br) { if (b.v === false) continue; keep.push(b); if (b.v === true) break; }
    keep.forEach((b, n) => { if (n === 0) { if (b.v === true) { o.push(...b.body); return; } o.push(b.k === 'elif' ? '#if ' + b.c : b.raw); } else o.push(b.v === true ? '#else' : '#elif ' + b.c); o.push(...b.body); }); if (keep.length && !(keep[0].v === true)) o.push('#endif'); }
    return o; };
  out.push(...block(false)); return out;
}
export function glsl(s) {
  const l = prune(s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*/g, '').split('\n').map(x => x.trim()).filter(Boolean)); let o = '';
  for (const x of l) { if (x[0] === '#') { o += (o && !o.endsWith('\n') ? '\n' : '') + x.replace(/\s+/g, ' ') + '\n'; continue; } const y = x.replace(/\s+/g, ' ').replace(/ ?([^\w\s.#]) ?/g, '$1'); o += (/\w$/.test(o) && /^[\w.]/.test(y) ? ' ' : '') + y; }
  return '\n' + o + (o.endsWith('\n') ? '' : '\n');
}
const module = f => R(f, 'utf8').replace(/\/\* glsl \*\/\s*`([\s\S]*?)`/g, (_, s) => { if (s.includes('${')) throw Error('gabarit dans ' + f); return '`' + glsl(s) + '`'; });
const cut = (s, a, b) => { if (s.split(a).length !== 2) throw Error('introuvable ou multiple : ' + a.slice(0, 60)); return s.replace(a, () => b); };

// les morceaux atteignables depuis les shaders gardés et depuis le code qui en inclut (PMREM)
function chunks() {
  const src = R(T + 'src/renderers/shaders/ShaderChunk.js', 'utf8'), lib = {}; for (const m of src.matchAll(/^import \* as (\w+) from '\.\/ShaderLib\/(.+?)'/gm)) lib[m[1]] = m[2];
  const want = [...libs().matchAll(/: ShaderChunk\.(\w+)/g)].map(m => m[1]), all = {}; for (const m of src.matchAll(/^\t(\w+): ([\w.]+),?$/gm)) all[m[1]] = m[2];
  const text = k => { const [a, b] = all[k].split('.'); return b ? new RegExp(`const ${b} = \`([\\s\\S]*?)\``).exec(module(L + lib[a]))[1] : module(C + (src.match(new RegExp(`^import ${a} from './ShaderChunk/(.+?)'`, 'm'))[1])); };
  const seen = new Set(), go = k => { if (seen.has(k)) return; if (!all[k]) throw Error('morceau inconnu ' + k); seen.add(k); for (const m of text(k).matchAll(/#include <(\w+)>/g)) go(m[1]); }; want.forEach(go);
  for (const m of R(T + 'src/renderers/webgl/WebGLProgram.js', 'utf8').matchAll(/ShaderChunk\[ '(\w+)' \]/g)) go(m[1]); // demandés directement par le compilateur
  for (const m of (R(T + 'src/extras/PMREMGenerator.js', 'utf8') + module(L + 'vsm.glsl.js')).matchAll(/#include <(\w+)>/g)) go(m[1]);
  const keep = [...seen], im = keep.map(k => all[k].split('.')[0]);
  return src.split('\n').filter(l => { const a = l.match(/^import (?:\* as )?(\w+) from/), b = l.match(/^\t(\w+): /); return a ? im.includes(a[1]) : b ? seen.has(b[1]) : true; }).join('\n');
}
function libs() {
  const s = R(T + 'src/renderers/shaders/ShaderLib.js', 'utf8'), a = s.indexOf('const ShaderLib = {'), b = s.indexOf('\n};', a), body = s.slice(a + 19, b), out = [];
  for (const m of body.matchAll(/^\t(\w+): \{[\s\S]*?^\t\}/gm)) if (LIB.includes(m[1])) out.push(m[0]); if (out.length !== LIB.length) throw Error('ShaderLib');
  return s.slice(0, a + 19) + '\n' + out.join(',\n') + s.slice(b);
}
const XR = `import { EventDispatcher } from '../../core/EventDispatcher.js';
export class WebXRManager extends EventDispatcher { constructor() { super(); this.enabled = false; this.isPresenting = false; this.cameraAutoUpdate = true; } getEnvironmentBlendMode() {} setAnimationLoop() {} dispose() {} hasDepthSensing() { return false; } }`;

// 4. méthodes dont le nom n'apparaît nulle part ailleurs dans le code embarqué : elles ne peuvent pas être appelées
const KEEP = new Set(['constructor', 'toString', 'valueOf']), three = f => { if (f.endsWith('.glsl.js') || f.endsWith('/PMREMGenerator.js')) return module(f); if (f.endsWith('/ShaderChunk.js')) return chunks(); if (f.endsWith('/ShaderLib.js')) return libs(); if (f.endsWith('/WebXRManager.js')) return XR; return R(f, 'utf8'); };
const DEF = [[/^\t(?:static )?(?:get |set )?(\w+)\(.*\) \{$/, /^\t\}$/], [/^\t\tthis\.(\w+) = function \(.*\) \{$/, /^\t\t\};$/]];
function strip(src, gone, names) { const l = src.split('\n'), o = []; for (let i = 0; i < l.length; i++) { let hit = null; for (const [a, z] of DEF) { const m = l[i].match(a); if (m && !KEEP.has(m[1]) && !/^(if|for|while|switch|function|catch)$/.test(m[1])) { let j = i + 1; while (j < l.length && !z.test(l[j])) j++; if (j < l.length) hit = [m[1], j]; break; } } if (hit) { names?.push(hit[0]); if (gone.has(hit[0])) { i = hit[1]; continue; } } o.push(l[i]); } return o.join('\n'); }
export async function unused(esbuild, options) { // point fixe : une méthode retirée peut en libérer d'autres
  const gone = new Set(['toJSON', 'fromJSON']); // JSON.stringify ne reçoit ici que des objets simples (userData)
  for (let n = 0; n < 16; n++) {
    const names = new Set(), r = await esbuild.build({ ...options, write: false, minify: false, minifyWhitespace: true, minifySyntax: true, plugins: [light(gone, names)] }), code = r.outputFiles[0].text.replace(/"data:[^"]*"/g, '""'), uses = {}, defs = {};
    for (const m of code.matchAll(/[\w$]+/g)) uses[m[0]] = (uses[m[0]] || 0) + 1;
    for (const m of code.matchAll(/[{};](?:static |get |set )?(\w+)\((?:[^()]|\([^()]*\))*\)\{|\bthis\.(\w+)=function\(/g)) { const k = m[1] || m[2]; defs[k] = (defs[k] || 0) + 1; }
    const k = [...names].filter(d => !gone.has(d) && (uses[d] || 0) <= (defs[d] || 0)); if (!k.length) return gone; k.forEach(x => gone.add(x)); }
  throw Error('unused : pas de point fixe');
}
export const light = (gone = new Set(), names) => ({ name: 'light', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: T + 'src/Three.js', sideEffects: false }));
  b.onLoad({ filter: /three\/src\/.*\.js$/ }, a => ({ contents: strip(three(a.path), gone, names && { push: x => names.add(x) }) }));
} });
