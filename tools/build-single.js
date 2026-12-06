/* Builds the whole game into ONE html file: dist/ntnu-linkou-days.html
   It plays single player offline (double-click it, or upload it anywhere). The style sheet and every
   script are put inside the page; nothing else is needed.

   Run:   node tools/build-single.js [online address]
   The online address is where the multiplayer server runs; by default it is the one in index.html
   (<meta name="online-url">, now https://ntnu-linkou-days.onrender.com). The game shows a
   PLAY ONLINE WITH FRIENDS button that opens it. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'dist', 'ntnu-linkou-days.html');
const online = String(process.argv[2] || process.env.ONLINE_URL || '').trim();
if (online && !/^https?:\/\//i.test(online)) { console.error('The online address must start with http:// or https://'); process.exit(1); }

const read = f => fs.readFileSync(path.join(PUBLIC, f), 'utf8');
// text inside a <script> or <style> must not close it early
const safe = (text, tag) => text.replace(new RegExp('</' + tag, 'gi'), '<\/' + tag);

let html = read('index.html');
let scripts = 0;
html = html.replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + safe(read('style.css'), 'style') + '\n</style>');
// only the real script tags (one per line), not the hidden languages inside <!-- comments -->
html = html.replace(/^([ \t]*)<script src="([^"]+)"><\/script>[ \t]*$/gm, (all, indent, src) => {
  scripts++;
  return indent + '<script>/* ' + src + ' */\n' + safe(read(src), 'script') + '\n' + indent + '</script>';
});
// an address given here replaces the one in index.html (<meta name="online-url">)
if (online) html = html.replace(/<meta name="online-url" content="[^"]*">/, () => '<meta name="online-url" content="' + online.replace(/"/g, '&quot;') + '">');
if (/<script src=|href="style\.css"/.test(html.replace(/<!--[\s\S]*?-->/g, ''))) throw new Error('a file was left outside the page');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log('Built ' + path.relative(ROOT, OUT) + ': ' + scripts + ' scripts, ' + Math.round(html.length / 1024) + ' KB' +
  ', online button -> ' + ((html.match(/<meta name="online-url" content="([^"]*)">/) || [])[1] || 'none'));
