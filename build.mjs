import { build } from 'esbuild'; import { readFileSync as R, writeFileSync as W, mkdirSync } from 'node:fs';
const D = new URL('.', import.meta.url).pathname, b64 = (f, t) => `data:${t};base64,${R(D + 'assets/' + f).toString('base64')}`;
mkdirSync(D + 'dist', { recursive: true });
const js = async e => (await build({ entryPoints: [D + 'src/' + e], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, loader: { '.webp': 'dataurl' }, define: { LAB: String(!!process.env.LAB) }, legalComments: 'none' })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const fonts = ['regular', 'bold'].map(w => `@font-face{font-family:Heros;font-weight:${w === 'bold' ? 700 : 400};font-display:block;src:url(${b64(`heros-${w}.woff2`, 'font/woff2')}) format('woff2')}`).join('');
if (process.argv[2] === 'preview') W(process.argv[3], `<!DOCTYPE html><meta charset=utf-8><style>${fonts}</style><body><script type=module>${await js('preview.js')}</script>`);
else { const h = R(D + 'src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => R(D + 'src/style.css', 'utf8')); const code = await js('main.js'); const page = h.replace('/*JS*/', () => code); W(D + 'dist/index.html', page);
  console.log('dist/index.html', (h.length + code.length) / 1024 | 0, 'Ko');
  if (process.argv[2] === 'pack') { // versions à importer dans une plateforme : aucune adresse externe
    const alone = page.replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, ''); W(D + 'dist/sous-la-soie.html', alone);
    mkdirSync(D + 'dist/scorm', { recursive: true }); const tag = '<script type="module">' + await js('scorm.js') + '</script>'; W(D + 'dist/scorm/index.html', alone.replace(/<\/body>|$/, () => tag + '</body>'));
    W(D + 'dist/scorm/imsmanifest.xml', `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="sous-la-soie" version="1.0" xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>
  <organizations default="org"><organization identifier="org"><title>Sous la soie</title><item identifier="item" identifierref="res"><title>Sous la soie</title></item></organization></organizations>
  <resources><resource identifier="res" type="webcontent" adlcp:scormtype="sco" href="index.html"><file href="index.html"/></resource></resources>
</manifest>
`); } }
if (process.argv[2] === 'leger') { // même jeu, fichier allégé : moteur élagué (light.mjs), polices réduites aux caractères utiles, code compressé
  const esbuild = await import('esbuild'), { light, unused } = await import('./light.mjs'), zopfli = (await import('@gfx/zopfli')).default;
  const LAB = !!process.env.LAB, opt = { entryPoints: [D + 'src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', loader: { '.webp': 'dataurl' }, define: { LAB: String(LAB) }, legalComments: 'none' };
  const gone = await unused(esbuild, opt), code = (await esbuild.build({ ...opt, write: false, plugins: [light(gone)] })).outputFiles[0].contents;
  const raw = await zopfli.deflateAsync(code, { numiterations: 30 }), A = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#', u = Buffer.alloc(Math.ceil(raw.length / 4) * 4); u.set(raw); let s = '';
  for (let i = 0; i < u.length; i += 4) { let x = u.readUInt32BE(i), t = ''; for (let k = 0; k < 5; k++) { t = A[x % 85] + t; x = Math.floor(x / 85); } s += t; } if (/<\/script|<!--/i.test(s)) throw Error('séquence interdite dans les données');
  const un = (await esbuild.transform(R(D + 'src/unpack.js', 'utf8'), { minify: true, format: 'esm', target: 'es2022', define: { N: String(code.length) }, banner: '' })).code.trim();
  const ff = ['regular', 'bold'].map(w => `@font-face{font-family:Heros;font-weight:${w === 'bold' ? 700 : 400};font-display:block;src:url(${b64(`heros-${w}.min.woff2`, 'font/woff2')}) format('woff2')}`).join(''), css = (await esbuild.transform(R(D + 'src/style.css', 'utf8'), { loader: 'css', minify: true, target: 'es2022' })).code.trim();
  const full = R(D + 'src/index.html', 'utf8').replace('/*FONTS*/', () => ff).replace('/*CSS*/', () => css).replace('/*JS*/', () => `const S="${s}";${un}`).replace(/\n\s*/g, '\n'), page = full.replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, '');
  if (!LAB) W(D + 'index.html', full); // version servie par GitHub Pages, avec l'aperçu des liens
  const f = LAB ? 'leger-lab.html' : 'sous-la-soie-leger.html'; W(D + 'dist/' + f, page); if (LAB) W(D + 'dist/leger-lab.js', code); console.log(f, page.length, 'octets | code du jeu', code.length, '→', raw.length, '| fonctions du moteur retirées', gone.size);
}
