// Create an offline copy with no network or separate asset dependencies.
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const base = new URL('.', import.meta.url);
const read = (file, encoding='utf8') => readFileSync(new URL(file, base), encoding);
const data = (path,type) => 'data:'+type+';base64,'+read(path,'base64');

const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')
    .replace('assets/outfit.woff2',data('assets/outfit.woff2','font/woff2'))
    .replace('assets/barlow.woff2',data('assets/barlow.woff2','font/woff2'))+'</style>'
    +'<!--'+read('assets/outfit-LICENSE.txt')+'\n'+read('assets/barlow-LICENSE.txt')+'-->')
  .replace('assets/logo.svg',data('assets/logo.svg','image/svg+xml'))
  .replace('<script src="assets/soundtrack.js"></script>',()=>'<script>'+read('assets/soundtrack.js')+'</script>')
  .replace('<script src="assets/remixes.js"></script>',()=>'<script>'+read('assets/remixes.js')+'</script>')
  .replace('<script src="assets/library.js"></script>',()=>'<script>'+read('assets/library.js')+'</script>')
  .replace('<script src="assets/guitar.js"></script>',()=>'<script>'+read('assets/guitar.js')+'</script>')
  .replace('<script src="assets/instruments.js"></script>',()=>'<script>'+read('assets/instruments.js')+'</script>')
  .replace('<script src="assets/model.bundle.js"></script>',()=>'<script>/*'+read('assets/three-LICENSE.txt')+'*/'+read('assets/model.bundle.js').replaceAll('assets/face.jpg',data('assets/face.jpg','image/jpeg')).replaceAll('assets/body.jpg',data('assets/body.jpg','image/jpeg'))+'</script>')
  .replace('<script src="stage.js"></script>',()=>'<script>'+read('stage.js')+'</script>')
  .replace('<script src="playfield.js"></script>',()=>'<script>'+read('playfield.js')+'</script>')
  .replace('<script src="game.js"></script>',()=>'<script>'+read('game.js')+'</script>');
const output = new URL('Tomato Man.html',base);
writeFileSync(output,html);
console.log('Built',fileURLToPath(output));
