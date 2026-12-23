import { build } from 'esbuild'; import { readFileSync as R, writeFileSync as W, mkdirSync } from 'node:fs';
const D = new URL('.', import.meta.url).pathname, b64 = (f, t) => `data:${t};base64,${R(D + 'assets/' + f).toString('base64')}`;
mkdirSync(D + 'dist', { recursive: true });
const js = async e => (await build({ entryPoints: [D + 'src/' + e], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, loader: { '.webp': 'dataurl' }, define: { LAB: String(!!process.env.LAB) }, legalComments: 'none' })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const fonts = ['regular', 'bold'].map(w => `@font-face{font-family:Heros;font-weight:${w === 'bold' ? 700 : 400};font-display:block;src:url(${b64(`heros-${w}.woff2`, 'font/woff2')}) format('woff2')}`).join('');
if (process.argv[2] === 'preview') W(process.argv[3], `<!DOCTYPE html><meta charset=utf-8><style>${fonts}</style><body><script type=module>${await js('preview.js')}</script>`);
else { const h = R(D + 'src/index.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => R(D + 'src/style.css', 'utf8')); const code = await js('main.js'); const page = h.replace('/*JS*/', () => code); W(D + 'dist/index.html', page); if (!process.env.LAB) W(D + 'index.html', page); // index.html : version servie par GitHub Pages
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
