// Décompresseur DEFLATE minimal : même résultat dans tous les navigateurs, sans dépendre d'une API récente. S et N sont posés par build.mjs.
const M = {}; [...'0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#'].forEach((c, i) => M[c] = i);
const d = new Uint8Array(S.length / 5 * 4), o = new Uint8Array(N); let p = 0, b = 0, n = 0, w = 0;
for (let i = 0; i < S.length;) { let x = 0; for (let k = 0; k < 5; k++) x = x * 85 + M[S[i++]]; d[p++] = x >>> 24; d[p++] = x >>> 16; d[p++] = x >>> 8; d[p++] = x; } p = 0;
const bits = k => { while (n < k) { b |= d[p++] << n; n += 8; } const r = b & (1 << k) - 1; b >>>= k; n -= k; return r; };
const tree = l => { const c = Array(16).fill(0), f = [0, 0], s = []; l.forEach(x => c[x]++); c[0] = 0; for (let i = 1; i < 16; i++) f[i + 1] = f[i] + c[i]; l.forEach((x, i) => { if (x) s[f[x]++] = i; }); return [c, s]; };
const sym = ([c, s]) => { let code = 0, first = 0, at = 0; for (let l = 1; ; l++) { code |= bits(1); const k = c[l]; if (code - k < first) return s[at + code - first]; at += k; first = first + k << 1; code <<= 1; } };
const LB = [], LX = [], DB = [], DX = []; for (let i = 0, a = 3; i < 28; i++) { LX[i] = i < 8 ? 0 : (i >> 2) - 1; LB[i] = a; a += 1 << LX[i]; } LB[28] = 258; LX[28] = 0; for (let i = 0, a = 1; i < 30; i++) { DX[i] = i < 4 ? 0 : (i >> 1) - 1; DB[i] = a; a += 1 << DX[i]; }
for (let end = 0; !end;) {
  end = bits(1); const t = bits(2); if (!t) { b = n = 0; let l = d[p] | d[p + 1] << 8; p += 4; while (l--) o[w++] = d[p++]; continue; }
  let L, D; if (t === 1) { L = tree([...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); D = tree(Array(30).fill(5)); }
  else { const a = bits(5) + 257, e = bits(5) + 1, h = bits(4) + 4, c = Array(19).fill(0), l = []; for (let i = 0; i < h; i++) c[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const T = tree(c); while (l.length < a + e) { const s = sym(T); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; let r = s === 16 ? bits(2) + 3 : s === 17 ? bits(3) + 3 : bits(7) + 11; while (r--) l.push(v); } } L = tree(l.slice(0, a)); D = tree(l.slice(a)); }
  for (;;) { let s = sym(L); if (s < 256) { o[w++] = s; continue; } if (s === 256) break; s -= 257; let l = LB[s] + bits(LX[s]); s = sym(D); const f = DB[s] + bits(DX[s]); while (l--) { o[w] = o[w - f]; w++; } }
}
const e = document.createElement('script'); e.type = 'module'; e.textContent = new TextDecoder().decode(o); document.body.append(e);
