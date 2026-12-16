// Both outputs use the same browser bundle and pre-rendered audio banks.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (file, encoding = 'utf8') => readFileSync(file, encoding);
const dataUrl = (file, type) => 'data:' + type + ';base64,' + read(file, 'base64');
const textures = { mesh: read('assets/sculpt.bin', 'base64') };
for (const name of ['face', 'lift', 'body']) {
  textures[name] = dataUrl('assets/' + name + '.jpg', 'image/jpeg');
}

await build({
  entryPoints: ['src/main.js'],
  outfile: 'assets/game.bundle.js',
  bundle: true,
  minify: true,
  define: { textureData: JSON.stringify(textures) },
  banner: { js: '/*' + read('assets/three-LICENSE.txt') + '*/' },
});

// Only runtime files and their licenses belong on Pages.
const site = fileURLToPath(new URL('../dist/', import.meta.url));
rmSync(site, { recursive: true, force: true });
mkdirSync(site + 'assets', { recursive: true });
const html = read('index.html');
const css = read('style.css');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((match) => match[1]);
const licenses = [
  'outfit-LICENSE',
  'barlow-LICENSE',
  'three-LICENSE',
  'guitar-CC0',
  'GeneralUser-GS-LICENSE',
].map((name) => 'assets/' + name + '.txt');
const fonts = ['assets/outfit.woff2', 'assets/barlow.woff2'];
for (const file of [
  'index.html',
  'style.css',
  'assets/logo.svg',
  ...scripts,
  ...fonts,
  ...licenses,
]) {
  copyFileSync(file, site + file);
}

let inlineCss = css;
for (const font of fonts) inlineCss = inlineCss.replaceAll(font, dataUrl(font, 'font/woff2'));
const credits = licenses
  .map((file) => read(file))
  .join('\n')
  .replaceAll('-->', '--&gt;');
const offline = html
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => '<style>' + inlineCss + '</style>\n<!--' + credits + '-->',
  )
  .replace('assets/logo.svg', dataUrl('assets/logo.svg', 'image/svg+xml'))
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) => '<script>' + read(file).replaceAll(/<\/script/gi, '<\\/script') + '</script>',
  );
writeFileSync('Tomato Man.html', offline);
copyFileSync('Tomato Man.html', site + 'Tomato Man.html');
console.log('Built dist/ and Tomato Man.html');
