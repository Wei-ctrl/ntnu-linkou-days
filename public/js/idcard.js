/* 回憶僑大 NTNU Linkou Days - the student ID card (Backpack > STUDENT ID).
   It shows your student's picture, name, student number, how old the account is and your coins. The card is
   drawn on a canvas, so the same picture can be saved as a JPEG; the game's link is printed under the card. */
(function () {
  'use strict';
  const A = window.ART, SFX = window.SFX;
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const $ = id => document.getElementById(id);
  const CW = 640, CH = 460;                      // the picture: the card (600 x 370) and the link under it
  const CX = 20, CY = 20, CARD_W = 600, CARD_H = 370;
  const CRIMSON = '#990f1e', CRIMSON_DARK = '#5e0a12';   // the card's colour: crimson, like blood
  const SYS = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Segoe UI", sans-serif';
  let hooks = {}, el, cv, openFlag = false;

  function init(h) {
    hooks = h || {};
    el = $('idcard'); cv = $('idc-canvas');
    cv.width = CW; cv.height = CH;
    $('idc-x').addEventListener('click', () => toggle(false));
    $('idc-dl').addEventListener('click', download);
    el.addEventListener('click', e => { if (e.target === el) toggle(false); });
    if (window.I18N) I18N.onChange(() => { if (openFlag) draw(); });
  }
  function toggle(force) {
    const want = force == null ? !openFlag : !!force;
    if (want === openFlag) return;
    openFlag = want;
    el.classList.toggle('hidden', !want);
    if (!want) return;
    SFX.init(); SFX.play('select');
    draw();
    // the pixel font may still be loading the first time: draw again once it is there
    if (document.fonts && document.fonts.load) document.fonts.load('16px "Press Start 2P"').then(() => { if (openFlag) draw(); }, () => {});
  }

  const link = () => location.origin + '/';
  function studentNo(a) {                        // a number that stays the same for this account
    let h = 2166136261;
    for (const ch of String(a.id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const yy = String(new Date(a.created || Date.now()).getFullYear()).slice(2);
    return 'BA' + yy + '-' + String(h % 100000).padStart(5, '0');
  }
  function accountAge(a) {
    const days = Math.max(0, Math.floor((Date.now() - (a.created || Date.now())) / 86400000));
    return days === 0 ? T('Joined today') : days === 1 ? T('1 day') : T('{n} days', { n: days });
  }
  const dateText = t => { const d = new Date(t || Date.now()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  // English text in the pixel font; anything else (Chinese, other letters) in the device's font, a little larger
  function setFont(g, px, text, bold) {
    g.font = /^[\x20-\x7e]*$/.test(String(text)) ? px + 'px "Press Start 2P", monospace' : (bold ? '700 ' : '') + Math.round(px * 1.5) + 'px ' + SYS;
  }
  function fitText(g, text, x, y, px, maxW, color, bold) {     // shrink the text until it fits
    for (let s = px; s >= 6; s--) { setFont(g, s, text, bold); if (g.measureText(text).width <= maxW) break; }
    g.fillStyle = color; g.fillText(text, x, y);
  }
  const LEAF = ['......gg', '....gggg', '...ggGgg', '..ggGggg', '..gGggg.', '.gGggg..', '.Gggg...', 'G.......'];

  function draw() {
    const a = hooks.account ? hooks.account() : null;
    if (!a) return;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#1c1c28'; g.fillRect(0, 0, CW, CH);
    // the card: a dark edge, cream body, blue header
    g.fillStyle = '#0c0c14'; g.fillRect(CX, CY + 4, CARD_W, CARD_H - 8); g.fillRect(CX + 4, CY, CARD_W - 8, CARD_H);
    g.fillStyle = '#fbf6e8'; g.fillRect(CX + 4, CY + 4, CARD_W - 8, CARD_H - 8);
    g.fillStyle = CRIMSON; g.fillRect(CX + 4, CY + 4, CARD_W - 8, 76);
    g.fillStyle = CRIMSON_DARK; g.fillRect(CX + 4, CY + 74, CARD_W - 8, 6);
    g.fillStyle = '#ffd040'; g.fillRect(CX + 4, CY + 80, CARD_W - 8, 4);
    // the school badge: a gold square with a leaf
    g.fillStyle = '#0c0c14'; g.fillRect(CX + 20, CY + 16, 52, 52);
    g.fillStyle = '#ffd040'; g.fillRect(CX + 24, CY + 20, 44, 44);
    LEAF.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = ch === 'G' ? '#1f6a36' : '#38a858'; g.fillRect(CX + 30 + x * 4, CY + 26 + y * 4, 4, 4); } }));
    // the game's name: 回憶僑大 in a heavy font, then NTNU LINKOU DAYS in the pixel font
    g.font = '900 30px ' + SYS;
    g.fillStyle = '#0c0c14'; g.fillText('回憶僑大', CX + 90, CY + 48);
    g.fillStyle = '#ffd040'; g.fillText('回憶僑大', CX + 88, CY + 46);
    const cnW = Math.ceil(g.measureText('回憶僑大').width);
    g.font = '12px "Press Start 2P", monospace';
    g.fillStyle = '#0c0c14'; g.fillText('NTNU LINKOU DAYS', CX + 104 + cnW, CY + 44);
    g.fillStyle = '#ffffff'; g.fillText('NTNU LINKOU DAYS', CX + 102 + cnW, CY + 42);
    fitText(g, T('STUDENT ID CARD'), CX + 88, CY + 66, 10, 300, '#ffffff', true);
    // the photo
    const px = CX + 28, py = CY + 104;
    g.fillStyle = '#0c0c14'; g.fillRect(px, py, 152, 184);
    g.fillStyle = '#f6e2e0'; g.fillRect(px + 4, py + 4, 144, 176);
    g.fillStyle = '#ecc8c4'; g.fillRect(px + 4, py + 132, 144, 48);
    if (hooks.look) g.drawImage(A.charSheet(hooks.look()), 0, 0, 16, 16, px + 12, py + 36, 128, 128);
    // the details
    const fx = CX + 212, maxW = CARD_W - 212 - 200;
    const rows = [['NAME', String(a.name)], ['STUDENT NO.', studentNo(a)], ['ACCOUNT AGE', accountAge(a)], ['COINS', String(a.coins | 0)]];
    rows.forEach(([label, value], i) => {
      const y = CY + 124 + i * 60;
      fitText(g, T(label), fx, y, 9, 360, CRIMSON, true);
      fitText(g, value, fx, y + 28, i === 0 ? 18 : 14, i === 0 ? 360 : maxW + 160, '#1c1c28', true);
    });
    // a barcode made from the student number, and the issue date
    const no = studentNo(a), bx = CX + CARD_W - 178, by = CY + CARD_H - 74;
    g.fillStyle = '#1c1c28';
    let x = bx;
    for (let i = 0; i < 40 && x < bx + 150; i++) {
      const c = no.charCodeAt(i % no.length) + i * 7, w = 1 + (c % 3) * 2;
      if (i % 2 === 0) g.fillRect(x, by, w, 34);
      x += w + 1 + ((c >> 2) % 2);
    }
    fitText(g, T('ISSUED {date}', { date: dateText(a.created) }), bx, by + 52, 7, 156, '#6a6e80');
    g.fillStyle = CRIMSON; g.fillRect(CX + 4, CY + CARD_H - 12, CARD_W - 8, 8);
    // the game's link under the card
    const ln = T('Play with me: {url}', { url: link() });
    setFont(g, 12, ln);
    g.textAlign = 'center';
    let s = 12;
    while (s > 6 && g.measureText(ln).width > CW - 40) { s--; setFont(g, s, ln); }
    g.fillStyle = '#ffe066'; g.fillText(ln, CW / 2, CY + CARD_H + 44);
    g.textAlign = 'left';
  }
  function download() {
    const a = hooks.account ? hooks.account() : null;
    if (!a) return;
    draw();
    const file = 'ntnu-linkou-days-student-id-' + (String(a.name).replace(/[^\w-]+/g, '') || 'student') + '.jpg';
    const save = url => { const l = document.createElement('a'); l.href = url; l.download = file; document.body.appendChild(l); l.click(); l.remove(); };
    if (cv.toBlob) cv.toBlob(b => { if (!b) return; const u = URL.createObjectURL(b); save(u); setTimeout(() => URL.revokeObjectURL(u), 5000); }, 'image/jpeg', 0.92);
    else save(cv.toDataURL('image/jpeg', 0.92));
    SFX.play('serve');
    if (hooks.onDownload) hooks.onDownload();
  }
  function key(e) {
    if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); toggle(false); }
  }

  window.IdCard = { init, toggle, key, draw, isOpen: () => openFlag, studentNo, accountAge };
})();
