/* 回憶僑大 NTNU Linkou Days - every pixel is drawn here, procedurally.
   Tiles are 16x16. Maps are pre-rendered into two animation frames of a
   "base" layer (under players) and a "top" layer (over players). */
(function () {
  'use strict';
  const W = window.WORLD, T = W.T, TS = 16;

  const C = {
    out: '#1c1c28',
    g1: '#8cd46a', g2: '#76c058', g3: '#549a42', gHi: '#b4ea8c',
    p1: '#ecd8a4', p2: '#d6bd86', p3: '#b39964', pHi: '#f8ecc6',
    pl1: '#e4cfb8', pl2: '#d4b9a2', pl3: '#a98f7c', plHi: '#f4e4d2', curb: '#c9c2ba',
    rd: '#5e6574', rd2: '#535968', rdHi: '#6e7585', yel: '#f6d34a', wht: '#f4f4f4',
    sw1: '#d8dbe1', sw2: '#c0c4cc', sw3: '#9fa4ae', swHi: '#eceef2',
    w1: '#58a4f2', w2: '#3f88da', w3: '#2c64b2', wHi: '#c0e6ff',
    s1: '#f2e0a6', s2: '#dcc488', s3: '#c3a86a',
    f1: '#7ccc60', f2: '#6cbc52',
    tr1: '#d86c50', tr2: '#c45a40',
    ct1: '#4c82cc', ct2: '#4274bc',
    soil1: '#8c5c3a', soil2: '#6c4428', soil3: '#a87250',
    br1: '#c85c4a', br2: '#a6473a', br3: '#b45040', brHi: '#d8705c',
    rf1: '#3e6ca8', rf2: '#2f5488', rf3: '#5a88c6', rfHi: '#88b0e2',
    st1: '#ece4d0', st2: '#d2c6ac', st3: '#a89c82', stHi: '#faf6ec',
    gl1: '#a8daf6', gl2: '#72b6e2', gl3: '#4c8ec2', glHi: '#eaf8ff',
    frame: '#f6f2e8', gold: '#e8c050', goldD: '#b08a28',
    wd1: '#b07840', wd2: '#8e5c30', wd3: '#6a4222', wdHi: '#d0985a',
    mt1: '#bcc4d0', mt2: '#8e98a8', mt3: '#66707e', mtHi: '#e2e8f0',
    lf1: '#5eb24a', lf2: '#418f3a', lf3: '#2c6a2c', lfHi: '#94d86a',
    tk1: '#8c5c34', tk2: '#6a4426',
    red: '#e04848', redD: '#a83030', blue: '#4878d8', blueD: '#30509a'
  };
  const BOOKS = ['#d84848', '#4878d8', '#48a858', '#e8b830', '#9058c8', '#e87838', '#40b0b0', '#f4f0e0', '#a83a5a', '#2a5a9a'];
  const SHADOW = 'rgba(16,40,16,0.26)';

  // ------------------------------------------------------------------ primitives
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(g, x, y, w, h, c) { if (w <= 0 || h <= 0) return; g.fillStyle = c; g.fillRect(x, y, w, h); }
  function P(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  function H(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function E(g, cx, cy, rx, ry, c) {             // filled ellipse
    if (rx <= 0 || ry <= 0) return;
    g.fillStyle = c;
    for (let dy = -ry; dy <= ry; dy++) {
      const t = dy / ry, hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)));
      if (hw > 0) g.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2, 1);
    }
  }
  function OE(g, cx, cy, rx, ry, fill, out) { E(g, cx, cy, rx + 1, ry + 1, out || C.out); E(g, cx, cy, rx, ry, fill); }
  function ring(g, cx, cy, rx, ry, c, a0, a1) {    // ellipse outline (optionally an arc)
    a0 = a0 == null ? 0 : a0; a1 = a1 == null ? Math.PI * 2 : a1;
    const steps = Math.max(16, Math.ceil((rx + ry) * 4 * (a1 - a0) / (Math.PI * 2)));
    g.fillStyle = c;
    let lx = null, ly = null;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * i / steps;
      const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
      if (x !== lx || y !== ly) g.fillRect(x, y, 1, 1);
      lx = x; ly = y;
    }
  }
  function L(g, x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    g.fillStyle = c;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function box(g, x, y, w, h, fill, out) { R(g, x, y, w, h, out || C.out); R(g, x + 1, y + 1, w - 2, h - 2, fill); }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    if (f < 1) { r *= f; gg *= f; b *= f; } else { const k = f - 1; r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; }
    return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b)).toString(16).slice(1);
  }
  function brick(g, x, y, w, h, c1, c2, c3) {
    c1 = c1 || C.br1; c2 = c2 || C.br2; c3 = c3 || C.br3;
    R(g, x, y, w, h, c1);
    for (let r = 0; r * 4 < h; r++) {
      const yy = y + r * 4;
      R(g, x, yy + 3, w, 1, c2);
      const off = (r & 1) ? 4 : 0;
      for (let xx = off; xx < w; xx += 8) {
        R(g, x + xx, yy, 1, Math.min(3, y + h - yy), c2);
        const hv = H(x + xx, yy, 7);
        if (hv < 0.14) R(g, x + xx + 1, yy, Math.min(7, w - xx - 1), Math.min(3, y + h - yy), c3);
        else if (hv > 0.9) R(g, x + xx + 1, yy, Math.min(7, w - xx - 1), 1, C.brHi);
      }
    }
  }

  // ------------------------------------------------------------------ tiny 3x5 pixel font for signs
  const FONT = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
    P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
    S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
    V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
    3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
    6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
    9: ['###', '#.#', '###', '..#', '##.'],
    '/': ['..#', '..#', '.#.', '#..', '#..'], '+': ['...', '.#.', '###', '.#.', '...'], '=': ['...', '###', '...', '###', '...'],
    '-': ['...', '...', '###', '...', '...'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'],
    ':': ['...', '.#.', '...', '.#.', '...'], '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'],
    "'": ['.#.', '.#.', '...', '...', '...'], '%': ['#.#', '..#', '.#.', '#..', '#.#'], '(': ['.#.', '#..', '#..', '#..', '.#.'],
    ')': ['.#.', '..#', '..#', '..#', '.#.'], '$': ['.##', '##.', '.#.', '.##', '##.']
  };
  function TX(g, str, x, y, c, s) {
    s = s || 1;
    g.fillStyle = c;
    let cx = x;
    for (const ch of String(str).toUpperCase()) {
      const f = FONT[ch];
      if (f) for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (f[r][k] === '#') g.fillRect(cx + k * s, y + r * s, s, s);
      cx += 4 * s;
    }
  }
  const TW = (s, k) => (String(s).length * 4 - 1) * (k || 1);

  // ------------------------------------------------------------------ ground tiles
  const GREENISH = { [T.GRASS]: 1, [T.FLOWERS]: 1, [T.FIELD]: 1, [T.SOIL]: 1, [T.FOREST]: 1 };

  function grassTile(g, ox, oy, x, y, tufts) {
    R(g, ox, oy, 16, 16, C.g1);
    for (let i = 0; i < 5; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 7) * 16 | 0), C.g2);
    if (!tufts) return;
    const n = 1 + (H(x, y, 20) * 3 | 0);
    for (let i = 0; i < n; i++) {
      const tx = ox + 1 + (H(x, y, 30 + i) * 12 | 0), ty = oy + 1 + (H(x, y, 40 + i) * 12 | 0);
      P(g, tx, ty + 1, C.g3); P(g, tx + 1, ty, C.g3); P(g, tx + 2, ty + 1, C.g3); P(g, tx + 1, ty + 1, C.g2);
      P(g, tx + 3, ty + 2, C.gHi);
    }
    if (H(x, y, 50) < 0.05) {
      const fx = ox + 3 + (H(x, y, 51) * 10 | 0), fy = oy + 3 + (H(x, y, 52) * 10 | 0);
      P(g, fx, fy - 1, '#fff'); P(g, fx - 1, fy, '#fff'); P(g, fx + 1, fy, '#fff'); P(g, fx, fy + 1, '#fff'); P(g, fx, fy, C.yel);
    }
  }

  function flowerTile(g, ox, oy, x, y, f) {
    grassTile(g, ox, oy, x, y, false);
    const spots = [[3, 4], [10, 3], [6, 10], [12, 11], [2, 13]];
    const cols = ['#f05060', '#f8d030', '#f8f8f8', '#f890c0', '#a070e0'];
    spots.forEach(([sx, sy], i) => {
      if (H(x, y, 60 + i) < 0.3) return;
      const c = cols[(H(x, y, 70 + i) * cols.length) | 0];
      const fx = ox + sx, fy = oy + sy, sw = ((x + y + i + f) & 1);
      P(g, fx, fy + 2, C.lf2); P(g, fx, fy + 3, C.lf2); P(g, fx + 1, fy + 3, C.lf1);
      const hx = fx + (sw ? 1 : 0) - 0;
      P(g, hx - 1, fy, c); P(g, hx + 1, fy, c); P(g, hx, fy - 1, c); P(g, hx, fy + 1, c);
      P(g, hx, fy, c === '#f8d030' ? '#e07020' : '#f8e060');
    });
  }

  function edgeBorder(g, ox, oy, at, test, col, hiCol) {
    const up = test(at(0, -1)), dn = test(at(0, 1)), lf = test(at(-1, 0)), rt = test(at(1, 0));
    if (up) R(g, ox, oy, 16, 1, col);
    if (dn) R(g, ox, oy + 15, 16, 1, col);
    if (lf) R(g, ox, oy, 1, 16, col);
    if (rt) R(g, ox + 15, oy, 1, 16, col);
    if (hiCol) {
      if (up) R(g, ox, oy + 1, 16, 1, hiCol);
      if (lf) R(g, ox + 1, oy, 1, 16, hiCol);
    }
    return { up, dn, lf, rt };
  }

  function ground(g, m, x, y, f) {
    const t = m.ground[y * m.w + x], ox = x * TS, oy = y * TS;
    const at = (dx, dy) => {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= m.w || Y >= m.h) return t;
      return m.ground[Y * m.w + X];
    };
    const th = m.theme || {};
    switch (t) {
      case T.GRASS: grassTile(g, ox, oy, x, y, true); break;
      case T.FLOWERS: flowerTile(g, ox, oy, x, y, f); break;
      case T.PATH: {
        R(g, ox, oy, 16, 16, C.p1);
        for (let r = 0; r < 2; r++) {
          const sy = oy + r * 8, off = ((y * 2 + r) & 1) ? 4 : 0;
          R(g, ox, sy + 7, 16, 1, C.p2);
          for (let i = 0; i < 16; i++) {
            const gx = ox + i;
            if ((gx + off) % 8 === 7) R(g, gx, sy, 1, 7, C.p2);
            if ((gx + off) % 8 === 0) R(g, gx, sy, 3, 1, C.pHi);
          }
        }
        if (H(x, y, 3) < 0.5) P(g, ox + (H(x, y, 4) * 14 | 0) + 1, oy + (H(x, y, 5) * 14 | 0) + 1, C.p3);
        const e = edgeBorder(g, ox, oy, at, v => GREENISH[v], C.p3);
        if (e.up) for (let i = 0; i < 16; i += 3) if (H(x + i, y, 9) < 0.5) P(g, ox + i, oy + 1, C.g2);
        break;
      }
      case T.PLAZA: {
        for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
          const X = ox + bx * 8, Y = oy + by * 8, gb = x * 2 + bx + y * 2 + by;
          const base = H(x * 2 + bx, y * 2 + by, 11) < 0.25 ? C.pl2 : C.pl1;
          R(g, X, Y, 8, 8, base);
          if ((gb & 1) === 0) {
            R(g, X, Y + 3, 8, 1, C.pl3); R(g, X, Y + 7, 8, 1, C.pl3); R(g, X + 7, Y, 1, 8, C.pl3);
            R(g, X, Y, 7, 1, C.plHi); R(g, X, Y + 4, 7, 1, C.plHi);
          } else {
            R(g, X + 3, Y, 1, 8, C.pl3); R(g, X + 7, Y, 1, 8, C.pl3); R(g, X, Y + 7, 8, 1, C.pl3);
            R(g, X, Y, 1, 7, C.plHi); R(g, X + 4, Y, 1, 7, C.plHi);
          }
        }
        const e = edgeBorder(g, ox, oy, at, v => GREENISH[v], C.pl3);
        if (e.up) R(g, ox, oy + 1, 16, 1, C.curb);
        if (e.dn) R(g, ox, oy + 14, 16, 1, C.curb);
        if (e.lf) R(g, ox + 1, oy, 1, 16, C.curb);
        if (e.rt) R(g, ox + 14, oy, 1, 16, C.curb);
        break;
      }
      case T.ROAD: case T.ROADC: case T.ROADV: case T.CROSS: {
        R(g, ox, oy, 16, 16, C.rd);
        for (let i = 0; i < 7; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 20) * 16 | 0), i & 1 ? C.rd2 : C.rdHi);
        if (t === T.ROADC && (x & 1) === 0) R(g, ox + 2, oy + 14, 12, 2, C.yel);
        if (t === T.ROADV && (y & 1) === 0) R(g, ox + 14, oy + 2, 2, 12, C.yel);
        if (t === T.CROSS) {
          const l = at(-1, 0) !== T.CROSS ? 2 : 0, r = at(1, 0) !== T.CROSS ? 2 : 0;
          R(g, ox + l, oy + 2, 16 - l - r, 4, C.wht); R(g, ox + l, oy + 10, 16 - l - r, 4, C.wht);
        }
        break;
      }
      case T.SIDEWALK: {
        R(g, ox, oy, 16, 16, C.sw1);
        R(g, ox, oy + 15, 16, 1, C.sw2); R(g, ox + 15, oy, 1, 16, C.sw2); R(g, ox, oy, 16, 1, C.swHi);
        for (let i = 0; i < 4; i++) P(g, ox + (H(x, y, i) * 15 | 0), oy + (H(x, y, i + 5) * 14 | 0) + 1, C.sw2);
        const rdTest = v => v === T.ROAD || v === T.ROADC || v === T.CROSS;
        if (rdTest(at(0, 1))) { R(g, ox, oy + 13, 16, 3, C.sw3); R(g, ox, oy + 13, 16, 1, C.swHi); }
        if (rdTest(at(0, -1))) { R(g, ox, oy, 16, 2, C.sw3); R(g, ox, oy + 2, 16, 1, C.swHi); }
        break;
      }
      case T.WATER: {
        R(g, ox, oy, 16, 16, C.w1);
        for (let i = 0; i < 3; i++) {
          const wx = ox + 1 + (H(x, y, i) * 10 | 0) + (f ? 2 : 0), wy = oy + 2 + (H(x, y, i + 4) * 11 | 0);
          R(g, wx, wy, 3, 1, C.wHi); R(g, wx + 1, wy + 1, 3, 1, C.w2);
        }
        const land = v => v !== T.WATER;
        if (land(at(0, -1))) { R(g, ox, oy, 16, 2, C.w3); R(g, ox, oy + 2, 16, 1, f ? C.w1 : C.wHi); for (let i = f; i < 16; i += 2) P(g, ox + i, oy + 2, C.wHi); }
        if (land(at(0, 1))) { R(g, ox, oy + 14, 16, 2, C.w3); }
        if (land(at(-1, 0))) { R(g, ox, oy, 2, 16, C.w3); R(g, ox + 2, oy, 1, 16, C.wHi); }
        if (land(at(1, 0))) { R(g, ox + 14, oy, 2, 16, C.w3); }
        // rounded corners where two land sides meet
        if (land(at(0, -1)) && land(at(-1, 0))) { R(g, ox, oy, 4, 4, C.g1); R(g, ox + 2, oy + 2, 2, 2, C.w3); }
        if (land(at(0, -1)) && land(at(1, 0))) { R(g, ox + 12, oy, 4, 4, C.g1); R(g, ox + 12, oy + 2, 2, 2, C.w3); }
        if (land(at(0, 1)) && land(at(-1, 0))) { R(g, ox, oy + 12, 4, 4, C.g1); R(g, ox + 2, oy + 12, 2, 2, C.w3); }
        if (land(at(0, 1)) && land(at(1, 0))) { R(g, ox + 12, oy + 12, 4, 4, C.g1); R(g, ox + 12, oy + 12, 2, 2, C.w3); }
        break;
      }
      case T.SAND: {
        R(g, ox, oy, 16, 16, C.s1);
        for (let i = 0; i < 9; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 9) * 16 | 0), i % 3 ? C.s2 : '#fff2c8');
        const ns = v => v !== T.SAND;
        if (ns(at(0, -1))) { R(g, ox, oy, 16, 3, C.wd1); R(g, ox, oy, 16, 1, C.wdHi); R(g, ox, oy + 3, 16, 1, C.wd3); }
        if (ns(at(0, 1))) { R(g, ox, oy + 13, 16, 3, C.wd1); R(g, ox, oy + 13, 16, 1, C.wdHi); R(g, ox, oy + 15, 16, 1, C.wd3); }
        if (ns(at(-1, 0))) { R(g, ox, oy, 3, 16, C.wd1); R(g, ox, oy, 1, 16, C.wdHi); R(g, ox + 3, oy, 1, 16, C.wd3); }
        if (ns(at(1, 0))) { R(g, ox + 13, oy, 3, 16, C.wd1); R(g, ox + 13, oy, 1, 16, C.wdHi); R(g, ox + 15, oy, 1, 16, C.wd3); }
        break;
      }
      case T.FIELD: {
        R(g, ox, oy, 16, 16, ((x >> 1) & 1) ? C.f1 : C.f2);
        for (let i = 0; i < 3; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 3) * 16 | 0), C.g3);
        break;
      }
      case T.TRACK: {
        R(g, ox, oy, 16, 16, C.tr1);
        for (let i = 0; i < 6; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 6) * 16 | 0), C.tr2);
        const tr = v => v === T.TRACK;
        const horiz = tr(at(-1, 0)) && tr(at(1, 0)), vert = tr(at(0, -1)) && tr(at(0, 1));
        if (horiz && !vert) R(g, ox, oy + 7, 16, 1, '#f0d8d0');
        if (vert && !horiz) R(g, ox + 7, oy, 1, 16, '#f0d8d0');
        edgeBorder(g, ox, oy, at, v => !tr(v), C.wht);
        break;
      }
      case T.COURT: {
        R(g, ox, oy, 16, 16, C.ct1);
        for (let i = 0; i < 4; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 4) * 16 | 0), C.ct2);
        edgeBorder(g, ox, oy, at, v => v !== T.COURT, '#2e5c9c');
        break;
      }
      case T.PARKING: {
        R(g, ox, oy, 16, 16, '#6a7080');
        for (let i = 0; i < 6; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 6) * 16 | 0), i & 1 ? '#5e6474' : '#7a8090');
        edgeBorder(g, ox, oy, at, v => GREENISH[v], '#4a505c');
        break;
      }
      case T.SOIL: {
        R(g, ox, oy, 16, 16, C.soil1);
        for (let r = 0; r < 4; r++) { R(g, ox, oy + r * 4 + 3, 16, 1, C.soil2); R(g, ox, oy + r * 4, 16, 1, C.soil3); }
        const crop = (H(x, y, 1) * 3) | 0;
        for (let i = 0; i < 2; i++) {
          const cx = ox + 4 + i * 8, cy = oy + 5 + (y & 1) * 4;
          if (crop === 0) { P(g, cx, cy, C.lf1); P(g, cx - 1, cy - 1, C.lfHi); P(g, cx + 1, cy - 1, C.lfHi); P(g, cx, cy + 1, C.lf2); }
          else if (crop === 1) { OE(g, cx, cy, 2, 2, C.lf1, C.lf3); P(g, cx - 1, cy - 1, C.lfHi); }
          else { P(g, cx, cy, '#f08030'); P(g, cx, cy - 1, C.lf1); P(g, cx - 1, cy - 2, C.lf1); P(g, cx + 1, cy - 2, C.lfHi); }
        }
        break;
      }
      case T.FOREST: forestTile(g, ox, oy, x, y, at); break;
      case T.GCOURT: {
        R(g, ox, oy, 16, 16, '#4e9c66');
        for (let i = 0; i < 4; i++) P(g, ox + (H(x, y, i) * 16 | 0), oy + (H(x, y, i + 4) * 16 | 0), '#46905c');
        edgeBorder(g, ox, oy, at, v => v !== T.GCOURT, '#3c7c52');
        break;
      }
      case T.POOL: {
        R(g, ox, oy, 16, 16, '#62c6ee');
        R(g, ox, oy + 7, 16, 2, '#3c9ccc');
        for (let i = 0; i < 2; i++) R(g, ox + 2 + (H(x, y, i) * 9 | 0) + (f ? 2 : 0), oy + 2 + (H(x, y, i + 3) * 11 | 0), 3, 1, '#c4ecfc');
        const pool = v => v === T.POOL;
        if (pool(at(0, -1))) for (let i = 0; i < 16; i += 2) R(g, ox + i, oy, 2, 1, ((x * 8 + (i >> 1)) & 1) ? '#ffffff' : '#e84848');
        else { R(g, ox, oy, 16, 3, '#f2f2ee'); R(g, ox, oy + 3, 16, 1, '#2a84b4'); }
        if (!pool(at(0, 1))) R(g, ox, oy + 13, 16, 3, '#f2f2ee');
        if (!pool(at(-1, 0))) { R(g, ox, oy, 3, 16, '#f2f2ee'); R(g, ox + 3, oy + 3, 1, 10, '#2a84b4'); }
        if (!pool(at(1, 0))) R(g, ox + 13, oy, 3, 16, '#f2f2ee');
        break;
      }
      // ---- interiors
      case T.WOOD: {
        for (let r = 0; r < 4; r++) {
          const yy = oy + r * 4, c = H(x, y * 4 + r, 2) < 0.5 ? '#d49a5e' : '#c88e54';
          R(g, ox, yy, 16, 4, c);
          R(g, ox, yy + 3, 16, 1, '#9a6638');
          const j = ((y * 4 + r) * 7 + x * 5) % 16;
          R(g, ox + j, yy, 1, 3, '#9a6638');
          if (H(x, r, y) < 0.4) R(g, ox + ((j + 6) % 14), yy + 1, 3, 1, '#e2b07a');
        }
        break;
      }
      case T.TILE: {
        const c = ((x + y) & 1) ? '#e6e2da' : '#d6d0c4';
        R(g, ox, oy, 16, 16, c);
        R(g, ox, oy + 15, 16, 1, '#bcb4a6'); R(g, ox + 15, oy, 1, 16, '#bcb4a6');
        R(g, ox + 1, oy + 1, 5, 1, '#f6f4ee'); R(g, ox + 1, oy + 1, 1, 4, '#f6f4ee');
        break;
      }
      case T.CHECK: {
        for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
          const dark = ((x * 2 + bx + y * 2 + by) & 1) === 1;
          R(g, ox + bx * 8, oy + by * 8, 8, 8, dark ? '#58b0a8' : '#f4efe4');
          if (!dark) P(g, ox + bx * 8 + 1, oy + by * 8 + 1, '#ffffff');
        }
        break;
      }
      case T.LAB: {
        for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
          R(g, ox + bx * 8, oy + by * 8, 8, 8, ((bx + by + x + y) & 1) ? '#b8c8d8' : '#c8d6e4');
          R(g, ox + bx * 8, oy + by * 8 + 7, 8, 1, '#9aaabc'); R(g, ox + bx * 8 + 7, oy + by * 8, 1, 8, '#9aaabc');
        }
        break;
      }
      case T.CARPET: {
        R(g, ox, oy, 16, 16, '#b44a4a');
        R(g, ox + 7, oy + 3, 2, 10, '#c86058'); R(g, ox + 3, oy + 7, 10, 2, '#c86058');
        R(g, ox + 6, oy + 6, 4, 4, '#d8a050'); P(g, ox + 7, oy + 7, '#f0c870');
        P(g, ox, oy, '#c86058'); P(g, ox + 15, oy + 15, '#9a3a3a');
        const nc = v => v !== T.CARPET;
        if (nc(at(0, -1))) { R(g, ox, oy, 16, 2, '#e0b050'); R(g, ox, oy + 2, 16, 1, '#8a3030'); }
        if (nc(at(0, 1))) { R(g, ox, oy + 14, 16, 2, '#e0b050'); R(g, ox, oy + 13, 16, 1, '#8a3030'); }
        if (nc(at(-1, 0))) { R(g, ox, oy, 2, 16, '#e0b050'); R(g, ox + 2, oy, 1, 16, '#8a3030'); }
        if (nc(at(1, 0))) { R(g, ox + 14, oy, 2, 16, '#e0b050'); R(g, ox + 13, oy, 1, 16, '#8a3030'); }
        break;
      }
      case T.GYM: {
        for (let s = 0; s < 4; s++) {
          const c = ((x * 4 + s) % 3 === 0) ? '#e8c48a' : ((x * 4 + s) % 3 === 1 ? '#e0b87c' : '#ecca94');
          R(g, ox + s * 4, oy, 4, 16, c);
          R(g, ox + s * 4 + 3, oy, 1, 16, '#cfa46c');
          const j = ((x * 4 + s) * 11 + y * 16) % 32;
          if (j < 16) R(g, ox + s * 4, oy + j, 3, 1, '#cfa46c');
        }
        if (H(x, y, 4) < 0.3) R(g, ox + 2, oy + 3, 1, 3, '#f8e0b0');
        break;
      }
      case T.WALLFACE: {
        const upper = at(0, -1) !== T.WALLFACE || y === 0;
        R(g, ox, oy, 16, 16, th.wall || '#f0e6c8');
        if (upper) {
          R(g, ox, oy, 16, 2, th.top || '#4a3a5a');
          R(g, ox, oy + 2, 16, 1, th.trim || '#fff8e8');
          for (let i = 0; i < 4; i++) R(g, ox + i * 4 + 1, oy + 3, 1, 13, th.wall2 || '#e6d8b4');
        } else {
          for (let i = 0; i < 4; i++) R(g, ox + i * 4 + 1, oy, 1, 5, th.wall2 || '#e6d8b4');
          R(g, ox, oy + 5, 16, 1, th.trim || '#fff8e8');
          R(g, ox, oy + 6, 16, 8, th.wains || '#b07a48');
          R(g, ox + 2, oy + 8, 12, 4, th.wains2 || '#9c6a3c');
          R(g, ox + 2, oy + 8, 12, 1, th.wainsD || '#7a5030');
          R(g, ox, oy + 6, 16, 1, shade(th.wains || '#b07a48', 1.2));
          R(g, ox, oy + 14, 16, 2, th.base || '#5a3a24');
        }
        break;
      }
      case T.WALLTOP: {
        R(g, ox, oy, 16, 16, '#3a3248');
        R(g, ox + 2, oy + 2, 12, 12, '#443c54');
        const open = v => v !== T.WALLTOP && v !== T.VOID;
        if (open(at(0, -1))) R(g, ox, oy, 16, 1, '#6a6080');
        if (open(at(0, 1))) R(g, ox, oy + 15, 16, 1, '#221c2c');
        if (open(at(-1, 0))) R(g, ox, oy, 1, 16, '#6a6080');
        if (open(at(1, 0))) R(g, ox + 15, oy, 1, 16, '#6a6080');
        break;
      }
      case T.STAIRUP: case T.STAIRDN: {
        // up: light steps with green rails and a green arrow; down: darker steps with orange rails and arrow
        const up = t === T.STAIRUP, rail = up ? '#2f8a4a' : '#c8642a', arrow = up ? '#1f6a36' : '#ffb060';
        R(g, ox, oy, 16, 16, up ? '#4a3a2c' : '#2a2026');
        for (let i = 0; i < 4; i++) {                       // four steps per tile; up gets lighter, down gets darker
          const yy = oy + i * 4, c = up ? shade('#d8b878', 1.12 - i * 0.07) : shade('#9a8a80', 0.98 - i * 0.14);
          R(g, ox + 2, yy, 12, 3, c); R(g, ox + 2, yy, 12, 1, shade(c, 1.15)); R(g, ox + 2, yy + 3, 12, 1, '#2a2018');
        }
        R(g, ox, oy, 2, 16, rail); R(g, ox + 14, oy, 2, 16, rail);
        R(g, ox, oy, 1, 16, shade(rail, 0.6)); R(g, ox + 15, oy, 1, 16, shade(rail, 0.6));
        const ax = ox + 7, ay = oy + 5;                     // the arrow
        for (let k = 0; k < 4; k++) R(g, ax - k, up ? ay + k : ay + 5 - k, 2 + k * 2, 1, arrow);
        R(g, ax, up ? ay + 4 : ay - 1, 2, 3, arrow);
        break;
      }
      case T.MAT: {
        R(g, ox, oy, 16, 16, '#101018');
        R(g, ox, oy, 16, 3, '#2a2436');
        box(g, ox + 1, oy + 2, 14, 10, '#c84040', '#7a2020');
        R(g, ox + 3, oy + 4, 10, 1, '#e86a5a'); R(g, ox + 3, oy + 7, 10, 1, '#e86a5a'); R(g, ox + 3, oy + 9, 10, 1, '#a83030');
        for (let i = 2; i < 14; i += 2) P(g, ox + i, oy + 12, '#e8a090');
        break;
      }
      default: R(g, ox, oy, 16, 16, '#101018');
    }
  }

  // ------------------------------------------------------------------ shared building parts
  function win(g, x, y, w, h, s) {
    R(g, x - 2, y - 3, w + 4, 3, C.st2); R(g, x - 2, y - 3, w + 4, 1, C.stHi); R(g, x + (w >> 1) - 2, y - 4, 4, 4, C.st1);
    box(g, x, y, w, h, C.frame);
    const gx = x + 2, gy = y + 2, gw = w - 4, gh = h - 4;
    R(g, gx, gy, gw, gh, C.gl2); R(g, gx, gy, gw, gh >> 1, C.gl1);
    const v = s % 5;
    if (v === 1) { R(g, gx, gy, 3, gh, '#e89a9a'); R(g, gx + gw - 3, gy, 3, gh, '#e89a9a'); R(g, gx, gy, gw, 2, '#d87878'); }
    else if (v === 2) { R(g, gx + gw - 7, gy + gh - 4, 5, 4, '#c86a3a'); E(g, gx + gw - 5, gy + gh - 7, 4, 3, C.lf1); P(g, gx + gw - 6, gy + gh - 8, C.lfHi); }
    else if (v === 3) { OE(g, gx + 5, gy + gh - 7, 3, 3, '#3a5a8a', '#2a4068'); R(g, gx + 2, gy + gh - 4, 7, 4, '#3a5a8a'); }
    else if (v === 4) { R(g, gx, gy, gw, 3, '#f0e8c0'); R(g, gx, gy + 3, gw, 1, '#c8b880'); }
    for (let i = 0; i < 4; i++) { P(g, gx + 2 + i, gy + 6 - i, C.glHi); P(g, gx + 3 + i, gy + 6 - i, C.glHi); }
    R(g, x + (w >> 1), y + 1, 1, h - 2, C.frame);
    R(g, x + 1, y + (h >> 1), w - 2, 1, C.frame);
    R(g, x - 2, y + h, w + 4, 3, C.st1); R(g, x - 2, y + h + 2, w + 4, 1, C.st3);
  }
  function archWin(g, x, y, w, h) {
    const r = w >> 1;
    E(g, x + r, y + r, r + 1, r + 1, C.out); R(g, x - 1, y + r, w + 2, h - r + 1, C.out);
    E(g, x + r, y + r, r, r, C.frame); R(g, x, y + r, w, h - r, C.frame);
    E(g, x + r, y + r, r - 2, r - 2, C.gl1); R(g, x + 2, y + r, w - 4, h - r - 2, C.gl2);
    R(g, x + r, y + 2, 1, h - 4, C.frame); R(g, x + 2, y + r + 4, w - 4, 1, C.frame);
    P(g, x + 4, y + r + 2, C.glHi); P(g, x + 5, y + r + 1, C.glHi); P(g, x + 4, y + r + 8, C.glHi);
  }
  function clockFace(g, cx, cy, r) {
    E(g, cx, cy, r + 1, r + 1, C.out); E(g, cx, cy, r, r, C.gold); E(g, cx, cy, r - 2, r - 2, '#fbf8ee');
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, rr = r - 3;
      P(g, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), i % 3 === 0 ? C.out : C.st3);
    }
    L(g, cx, cy, cx - Math.round(r * 0.35), cy - Math.round(r * 0.3), C.out);
    L(g, cx, cy, cx + Math.round(r * 0.45), cy - Math.round(r * 0.5), C.out);
    P(g, cx, cy, C.redD);
  }
  function lantern(g, x, y) {
    R(g, x + 1, y - 2, 1, 2, C.out);
    box(g, x - 1, y, 5, 7, '#fff2a8'); R(g, x, y + 1, 1, 5, '#fffbe0'); R(g, x - 2, y - 1, 7, 2, '#2a3040');
  }
  function ivy(g, x, y, w, h, seed) {
    for (let i = 0; i < w * h / 10; i++) {
      const px = x + (H(i, seed, 3) * w | 0), py = y + (H(i, seed, 4) * h | 0);
      const fade = (py - y) / h;
      if (H(i, seed, 5) > 0.35 + fade * 0.5) continue;
      R(g, px, py, 2, 2, C.lf2); P(g, px, py, C.lf1);
      if (H(i, seed, 6) < 0.3) P(g, px + 1, py - 1, C.lfHi);
    }
  }
  function tri(g, cx, top, half, height, fill, out) {
    for (let i = 0; i < height; i++) {
      const hw = Math.max(1, Math.round((i + 1) / height * half));
      R(g, cx - hw, top + i, hw * 2, 1, fill);
      if (out) { P(g, cx - hw, top + i, out); P(g, cx + hw - 1, top + i, out); }
    }
    if (out) R(g, cx - 1, top - 1, 2, 1, out);
  }
  function wheel(g, cx, cy, r) { E(g, cx, cy, r + 1, r + 1, C.out); E(g, cx, cy, r, r, '#2a2a32'); E(g, cx, cy, Math.max(1, r - 3), Math.max(1, r - 3), C.mt1); P(g, cx, cy, C.mt3); }

  // ------------------------------------------------------------------ parametric campus buildings
  // A building is a roof seen from above (like the satellite view) on top of a south-facing facade.
  // o.roof: flat | solar | hip | pyramid | barrel, o.rc roof colour, o.wc wall colour,
  // o.floors window rows, o.fh facade height, o.win grid | band | arch, o.label sign text,
  // o.doors (walkable) and o.doorCols (painted only) give door columns, o.style 'open' = pavilion.
  function roofFlat(g, o, X, Y, Wp, Hh) {
    const base = o.rc || '#9096a2', seam = shade(base, 0.92);
    R(g, X, Y, Wp, Hh, C.out);
    R(g, X + 1, Y + 1, Wp - 2, Hh - 2, shade(base, 1.22));
    R(g, X + 3, Y + 3, Wp - 6, Hh - 5, shade(base, 0.8));
    R(g, X + 4, Y + 4, Wp - 7, Hh - 7, base);
    for (let xx = X + 12; xx < X + Wp - 4; xx += 8) R(g, xx, Y + 4, 1, Hh - 7, seam);
    for (let yy = Y + 12; yy < Y + Hh - 3; yy += 8) R(g, X + 4, yy, Wp - 7, 1, seam);
    if (Hh < 24 || Wp < 40) return;
    if (o.roof === 'solar') {
      for (let yy = Y + 6; yy + 7 <= Y + Hh - 4; yy += 9)
        for (let xx = X + 6; xx + 12 <= X + Wp - 5; xx += 14) {
          box(g, xx, yy, 12, 7, '#2c4470', '#1a2642');
          R(g, xx + 1, yy + 1, 10, 1, '#4c6ca4'); R(g, xx + 4, yy + 1, 1, 5, '#22365a'); R(g, xx + 8, yy + 1, 1, 5, '#22365a');
          P(g, xx + 2, yy + 2, '#9cc0f0');
        }
      return;
    }
    // rooftop clutter: water tanks, air-con units and a stair house
    const n = Math.max(1, Math.min(4, (Wp * Hh / 1800) | 0)), seed = o.x * 31 + o.y * 17;
    for (let i = 0; i < n; i++) {
      const k = H(seed, i, 5), kx = X + 7 + ((H(seed, i, 6) * (Wp - 30)) | 0), ky = Y + 6 + ((H(seed, i, 7) * (Hh - 22)) | 0);
      if (k < 0.4) {
        E(g, kx + 7, ky + 8, 5, 3, 'rgba(0,0,0,0.22)');
        OE(g, kx + 5, ky + 5, 4, 4, '#e8ecf2', '#3a4250'); E(g, kx + 4, ky + 4, 2, 2, '#ffffff'); P(g, kx + 5, ky + 5, '#a8b0bc');
      } else if (k < 0.75) {
        R(g, kx + 2, ky + 9, 12, 2, 'rgba(0,0,0,0.2)');
        box(g, kx, ky, 12, 9, '#cdd1d8', '#4a5260'); OE(g, kx + 6, ky + 4, 3, 3, '#8a929e', '#5a626e'); P(g, kx + 6, ky + 4, '#3a4250');
      } else {
        R(g, kx + 2, ky + 12, 16, 2, 'rgba(0,0,0,0.2)');
        box(g, kx, ky, 16, 12, '#ddd6c8'); R(g, kx + 1, ky + 1, 14, 3, shade(base, 1.3)); box(g, kx + 5, ky + 5, 6, 7, '#6a5a48');
      }
    }
  }
  function roofHip(g, o, X, Y, Wp, Hh) {
    const base = o.rc || '#b5563c', pyr = o.roof === 'pyramid';
    const cN = shade(base, 1.14), cS = shade(base, 0.96), cW = shade(base, 1.04), cE = shade(base, 0.8), hip = shade(base, 1.38);
    R(g, X, Y, Wp, Hh, C.out);
    const x0 = X + 1, y0 = Y + 1, iw = Wp - 2, ih = Hh - 2, half = iw >> 1;
    for (let r = 0; r < ih; r++) {
      const dy = Math.min(r, ih - 1 - r);
      const side = Math.min(half, pyr ? Math.round(dy * iw / ih) : dy);
      const mid = r < ih / 2 ? cN : cS;
      R(g, x0, y0 + r, side, 1, cW);
      R(g, x0 + side, y0 + r, iw - side * 2, 1, (r % 3 === 2) ? shade(mid, 0.88) : mid);
      R(g, x0 + iw - side, y0 + r, side, 1, cE);
      for (let k = 2; k < side - 1; k += 3) { P(g, x0 + k, y0 + r, shade(cW, 0.88)); P(g, x0 + iw - 1 - k, y0 + r, shade(cE, 0.88)); }
      if (side > 0 && side < half) { P(g, x0 + side, y0 + r, hip); P(g, x0 + iw - side - 1, y0 + r, hip); }
    }
    if (!pyr) R(g, x0 + (ih >> 1), y0 + (ih >> 1) - 1, Math.max(0, iw - (ih >> 1) * 2), 2, hip);   // ridge
    R(g, X + 1, Y + Hh - 3, Wp - 2, 2, shade(base, 0.62));                                         // gutter
  }
  function roofBarrel(g, o, X, Y, Wp, Hh) {
    const band = ['#f6f8fb', '#e8ecf1', '#d8dee6', '#c6ccd6', '#b0b8c4'];
    R(g, X, Y, Wp, Hh, C.out);
    for (let px = 1; px < Wp - 1; px++) {
      const s = (px - Wp / 2) / (Wp / 2);
      const v = Math.max(0, Math.min(4, Math.round(Math.abs(s) * 2.6 + (s > 0 ? 1 : 0))));
      R(g, X + px, Y + 1, 1, Hh - 2, (px % 6 === 0) ? shade(band[v], 0.94) : band[v]);
    }
    const cx = X + (Wp >> 1);
    R(g, cx - 4, Y + 5, 8, Hh - 10, '#3a5a78'); R(g, cx - 3, Y + 6, 6, Hh - 12, '#7eb4dc'); R(g, cx - 3, Y + 6, 2, Hh - 12, '#b4dcf4');
    for (let yy = Y + 12; yy < Y + Hh - 6; yy += 8) R(g, cx - 3, yy, 6, 1, '#3a5a78');
    R(g, X + 1, Y + 1, Wp - 2, 1, '#ffffff'); R(g, X + 1, Y + Hh - 3, Wp - 2, 2, '#8a929e');
  }
  function bWindow(g, o, x, y, c, i, wh) {
    const st = o.win || 'grid', fr = o.fc || '#f6f4ee', h = H(o.x * 13 + c, o.y * 7 + i, 9);
    wh = wh || 9;
    if (st === 'band') {
      R(g, x - 3, y, 16, wh, '#4a5260'); R(g, x - 3, y + 1, 16, wh - 2, C.gl2); R(g, x - 3, y + 1, 16, 3, C.gl1);
      R(g, x + 5, y + 1, 1, wh - 2, '#4a5260'); R(g, x - 3, y + 1, 1, wh - 2, '#4a5260');
      if (h < 0.25) R(g, x - 1, y + 4, 5, wh - 5, '#f4e8b0');
      P(g, x, y + 2, C.glHi); P(g, x + 1, y + 1, C.glHi);
      return;
    }
    if (st === 'arch') {
      E(g, x + 5, y + 3, 5, 3, C.out); R(g, x, y + 3, 11, 7, C.out);
      E(g, x + 5, y + 3, 4, 2, fr); R(g, x + 1, y + 3, 9, 6, fr);
      R(g, x + 2, y + 3, 7, 5, C.gl2); R(g, x + 2, y + 3, 7, 2, C.gl1); E(g, x + 5, y + 3, 3, 1, C.gl1);
      R(g, x + 5, y + 2, 1, 7, fr); P(g, x + 3, y + 4, C.glHi);
      return;
    }
    box(g, x, y, 10, wh, fr);
    R(g, x + 1, y + 1, 8, wh - 2, C.gl2); R(g, x + 1, y + 1, 8, 3, C.gl1); R(g, x + 5, y + 1, 1, wh - 2, fr);
    if (h < 0.16) { R(g, x + 1, y + 1, 2, wh - 2, '#e8a0a0'); R(g, x + 7, y + 1, 2, wh - 2, '#e8a0a0'); }
    else if (h < 0.28) R(g, x + 1, y + 1, 4, wh - 2, '#f4e8b0');
    P(g, x + 2, y + 2, C.glHi); P(g, x + 3, y + 2, C.glHi);
    if (H(o.x + c, o.y + i, 10) < 0.22) { box(g, x + 5, y + wh - 2, 6, 4, '#e6eaee', '#5a6270'); R(g, x + 6, y + wh - 1, 4, 1, '#9aa2ae'); }  // window air-con
  }
  function bDoor(g, x, bottom, wpx) {
    const dw = wpx - 4, dh = 12, dx = x + 2, dy = bottom - 3 - dh;
    R(g, dx - 2, dy - 3, dw + 4, 3, C.out); R(g, dx - 1, dy - 2, dw + 2, 1, '#d4d8de');
    box(g, dx, dy, dw, dh + 1, '#3a4050');
    R(g, dx + 1, dy + 1, dw - 2, dh - 1, C.gl2); R(g, dx + 1, dy + 1, dw - 2, 4, C.gl1);
    R(g, dx + (dw >> 1), dy + 1, 1, dh - 1, '#3a4050');
    P(g, dx + (dw >> 1) - 2, dy + 7, C.gold); P(g, dx + (dw >> 1) + 2, dy + 7, C.gold);
    P(g, dx + 2, dy + 2, C.glHi); P(g, dx + 3, dy + 2, C.glHi);
    R(g, dx - 2, bottom - 3, dw + 4, 2, '#dcd8d0'); R(g, dx - 2, bottom - 1, dw + 4, 1, '#a8a49c');
  }
  function openFront(g, o, X, Y, Wp, Hh) {
    R(g, X + 1, Y, Wp - 2, Hh - 1, '#3e3a32'); R(g, X + 1, Y, Wp - 2, 2, '#2a2620');
    const fl = o.bc || '#d6cdbb';
    R(g, X + 1, Y + Hh - 6, Wp - 2, 5, fl); R(g, X + 1, Y + Hh - 6, Wp - 2, 1, shade(fl, 1.15)); R(g, X + 1, Y + Hh - 2, Wp - 2, 1, shade(fl, 0.75));
    if (o.podium) {
      const px = X + (Wp >> 1) - 6;
      box(g, px, Y + Hh - 16, 12, 11, C.wd1); R(g, px + 1, Y + Hh - 15, 10, 1, C.wdHi);
      R(g, px + 5, Y + Hh - 20, 2, 4, '#3a3a44'); P(g, px + 6, Y + Hh - 21, '#e04848');
      box(g, px + 2, Y + Hh - 12, 8, 4, '#2f5a8a');
    } else {
      R(g, X + 6, Y + Hh - 11, Wp - 12, 3, C.out); R(g, X + 7, Y + Hh - 11, Wp - 14, 2, C.wd1);
      R(g, X + 8, Y + Hh - 8, 2, 3, C.wd3); R(g, X + Wp - 10, Y + Hh - 8, 2, 3, C.wd3);
    }
    const pc = o.pc || '#c84838';
    for (const px of [X + 2, X + Wp - 6]) { R(g, px, Y, 4, Hh - 5, C.out); R(g, px + 1, Y, 2, Hh - 5, pc); R(g, px + 1, Y, 1, Hh - 5, shade(pc, 1.2)); }
  }
  function bFacade(g, o, X, Y, Wp, Hh, floors) {
    const wc = o.wc || '#ece6d8', wd = shade(wc, 0.84), wl = shade(wc, 1.12), cols = Wp >> 4;
    const fl = o.fl || 13, wh = Math.min(9, fl - 3);                                // floor height, window height
    R(g, X, Y, Wp, Hh, C.out);
    R(g, X + 1, Y, Wp - 2, Hh - 1, wc);
    if (o.style === 'open') { openFront(g, o, X, Y, Wp, Hh); return; }
    R(g, X + 1, Y, Wp - 2, 2, shade(wc, 0.62));                                       // shadow under the eaves
    const doorCols = (o.doors || []).map(d => d[0]).concat(o.doorCols || []);
    let sign = null;
    if (o.label) { const sw = TW(o.label) + 8; sign = { x: X + ((Wp - sw) >> 1), y: Y + 3, w: sw, h: 9 }; }
    for (let i = 0; i < floors; i++) {
      const fy = Y + 4 + i * fl, ground = i === floors - 1;
      if (i > 0) { R(g, X + 1, fy - 2, Wp - 2, 1, wd); R(g, X + 1, fy - 1, Wp - 2, 1, wl); }
      for (let c = 0; c < cols; c++) {
        if (ground && doorCols.includes(c)) continue;
        const wx = X + c * 16 + 3, wy = fy + 1;
        if (sign && wx - 3 < sign.x + sign.w && wx + 13 > sign.x && wy < sign.y + sign.h && wy + 9 > sign.y) continue;
        bWindow(g, o, wx, wy, c, i, wh);
      }
    }
    R(g, X + 1, Y + 2, 2, Hh - 3, wd); R(g, X + Wp - 3, Y + 2, 2, Hh - 3, wd);        // corner piers
    const bc = o.bc || '#a89a88';
    R(g, X + 1, Y + Hh - 4, Wp - 2, 3, bc); R(g, X + 1, Y + Hh - 4, Wp - 2, 1, shade(bc, 1.18));
    const ds = [...new Set(doorCols)].sort((a, b) => a - b);                           // neighbouring door columns share one wide door
    for (let k = 0; k < ds.length;) {
      let e = k; while (e + 1 < ds.length && ds[e + 1] === ds[e] + 1) e++;
      bDoor(g, X + ds[k] * 16, Y + Hh, (e - k + 1) * 16);
      k = e + 1;
    }
    if (sign) {
      const sc = o.sc || '#2e4a6e';
      box(g, sign.x, sign.y, sign.w, sign.h, sc); R(g, sign.x + 1, sign.y + 1, sign.w - 2, 1, shade(sc, 1.35));
      TX(g, o.label, sign.x + 4, sign.y + 2, '#f8f0c8');
      noteSign(sign.x, sign.y, sign.w, sign.h, o.label, sc, '#f8f0c8');
    }
  }
  function forestTile(g, ox, oy, x, y, at) {
    const edge = at(0, 1) !== T.FOREST;
    if (edge) { grassTile(g, ox, oy, x, y, false); E(g, ox + 8, oy + 15, 6, 1, SHADOW); }
    else { R(g, ox, oy, 16, 16, '#2e6634'); P(g, ox + (H(x, y, 90) * 16 | 0), oy + 13, '#245a2c'); }
    const k = H(x, y, 91);
    const pal = k < 0.14 ? ['#7cc65c', '#5aa44a', '#3c7e36', '#b2e48a'] : (k < 0.3 ? ['#52a86c', '#38885c', '#266646', '#8ad4a2'] : [C.lf1, C.lf2, C.lf3, C.lfHi]);
    R(g, ox + 6, oy + 10, 4, 6, C.out); R(g, ox + 7, oy + 10, 2, 5, C.tk1); P(g, ox + 7, oy + 12, C.tk2);
    const cy = oy + 4 + (H(x, y, 93) < 0.5 ? 0 : 1);        // crowns reach a little over the tree behind
    E(g, ox + 8, cy, 8, 7, C.out);
    E(g, ox + 8, cy, 7, 6, pal[2]);
    E(g, ox + 7, cy - 1, 6, 5, pal[1]);
    E(g, ox + 6, cy - 2, 3, 3, pal[0]);
    P(g, ox + 4, cy - 4, pal[3]); P(g, ox + 5, cy - 4, pal[3]); P(g, ox + 4, cy - 3, pal[3]);
    for (let i = 0; i < 4; i++) P(g, ox + 3 + (H(x, y, 94 + i) * 10 | 0), cy - 2 + (H(x, y, 98 + i) * 7 | 0), pal[2]);
  }

  // ------------------------------------------------------------------ objects
  const ART = {
    tree(g, o, X, Y) {
      const v = o.v || 'oak';
      E(g, X + 16, Y + 28, 13, 3, SHADOW);
      R(g, X + 12, Y + 16, 8, 13, C.out); R(g, X + 13, Y + 16, 6, 12, C.tk1); R(g, X + 13, Y + 16, 2, 12, C.tk2);
      R(g, X + 17, Y + 19, 1, 7, '#a87448');
      R(g, X + 10, Y + 27, 3, 2, C.out); R(g, X + 19, Y + 27, 3, 2, C.out);
      R(g, X + 11, Y + 27, 2, 1, C.tk1); R(g, X + 19, Y + 27, 2, 1, C.tk1);
      const cx = X + 16;
      if (v === 'pine') {
        const pal = ['#5cae6a', '#3c8a50', '#28663c', '#8cd296'];
        const tiers = [[Y + 2, 15, 15], [Y - 6, 12, 13], [Y - 14, 8, 11]];
        for (const [top, half, hh] of tiers) {
          for (let i = 0; i < hh; i++) {
            const hw = Math.max(1, Math.round((i + 1) / hh * half));
            R(g, cx - hw - 1, top + i, hw * 2 + 2, 1, C.out);
            R(g, cx - hw, top + i, hw * 2, 1, pal[1]);
            R(g, cx - hw, top + i, Math.max(1, hw - 1), 1, pal[0]);
            if (i > 2) P(g, cx + hw - 2, top + i, pal[2]);
          }
          R(g, cx - half - 1, top + hh, half * 2 + 2, 1, C.out);
          for (let i = 0; i < half * 2; i += 3) P(g, cx - half + i, top + hh - 1, pal[2]);
          P(g, cx - 3, top + 4, pal[3]); P(g, cx - 4, top + 6, pal[3]);
        }
        return;
      }
      const pal = v === 'blossom' ? ['#f6b4d0', '#e690b8', '#c06c96', '#fde2ee'] : [C.lf1, C.lf2, C.lf3, C.lfHi];
      const cy = Y + 1;
      const blobs = [[0, 0, 14, 12], [-8, 6, 7, 7], [8, 6, 7, 7], [-5, -7, 8, 7], [5, -7, 8, 7], [0, 9, 9, 6]];
      for (const b of blobs) E(g, cx + b[0], cy + b[1], b[2] + 1, b[3] + 1, C.out);
      for (const b of blobs) E(g, cx + b[0], cy + b[1], b[2], b[3], pal[2]);
      for (const b of blobs) E(g, cx + b[0] - 1, cy + b[1] - 1, b[2] - 1, b[3] - 1, pal[1]);
      for (const b of blobs) E(g, cx + b[0] - 3, cy + b[1] - 3, b[2] - 5, b[3] - 5, pal[0]);
      for (const b of blobs) if (b[2] > 7) { P(g, cx + b[0] - 5, cy + b[1] - 5, pal[3]); P(g, cx + b[0] - 4, cy + b[1] - 5, pal[3]); }
      for (let i = 0; i < 10; i++) {
        const dx = Math.round((H(X, Y, i) - 0.5) * 20), dy = Math.round((H(X, Y, i + 30) - 0.5) * 16);
        const px = cx + dx, py = cy + dy;
        if (v === 'blossom') { P(g, px, py, '#ffffff'); P(g, px + 1, py, pal[3]); }
        else { P(g, px, py, pal[2]); P(g, px + 1, py + 1, pal[2]); P(g, px + 2, py, pal[2]); }
      }
      if (v === 'blossom') for (let i = 0; i < 6; i++) P(g, X + 4 + (H(X, Y, i + 50) * 24 | 0), Y + 26 + (H(X, Y, i + 60) * 5 | 0), '#f6b4d0');
    },
    bush(g, o, X, Y) {
      E(g, X + 8, Y + 14, 7, 2, SHADOW);
      const b = [[0, 0, 7, 5], [-3, 1, 4, 4], [3, 1, 4, 4]], cx = X + 8, cy = Y + 9;
      for (const k of b) E(g, cx + k[0], cy + k[1], k[2] + 1, k[3] + 1, C.out);
      for (const k of b) E(g, cx + k[0], cy + k[1], k[2], k[3], C.lf2);
      for (const k of b) E(g, cx + k[0] - 1, cy + k[1] - 1, k[2] - 2, k[3] - 2, C.lf1);
      P(g, cx - 3, cy - 3, C.lfHi); P(g, cx - 2, cy - 3, C.lfHi); P(g, cx + 2, cy - 2, C.lfHi);
      if (o.v === 'berry') { [[-3, 1], [2, -1], [4, 2], [-1, 3]].forEach(([dx, dy]) => { P(g, cx + dx, cy + dy, '#e04060'); P(g, cx + dx, cy + dy - 1, '#ff90a0'); }); }
    },
    hedge(g, o, X, Y) { ART.bush(g, o, X, Y); },
    flowerbed(g, o, X, Y) {
      box(g, X + 1, Y + 7, 30, 9, C.br1);
      R(g, X + 2, Y + 11, 28, 1, C.br2); for (let i = 4; i < 30; i += 6) R(g, X + i, Y + 8, 1, 3, C.br2);
      R(g, X + 2, Y + 6, 28, 3, C.soil2); R(g, X + 1, Y + 6, 30, 1, C.out);
      const cols = ['#f05060', '#f8d030', '#f8f8f8', '#f890c0', '#a070e0', '#f08030'];
      for (let i = 0; i < 7; i++) {
        const fx = X + 4 + i * 4, fy = Y + 2 + (i % 2) * 2, c = cols[(i + X) % cols.length];
        R(g, fx, fy + 2, 1, 4, C.lf2); P(g, fx + 1, fy + 4, C.lf1); P(g, fx - 1, fy + 3, C.lf1);
        P(g, fx - 1, fy, c); P(g, fx + 1, fy, c); P(g, fx, fy - 1, c); P(g, fx, fy + 1, c); P(g, fx, fy, '#f8e060');
      }
    },
    rock(g, o, X, Y) {
      E(g, X + 8, Y + 13, 7, 2, SHADOW);
      OE(g, X + 8, Y + 10, 6, 4, '#a4a8b0'); E(g, X + 7, Y + 9, 4, 2, '#c4c8d0'); P(g, X + 5, Y + 8, '#e0e4ea');
      P(g, X + 11, Y + 12, '#80848c'); P(g, X + 10, Y + 7, C.lf1); P(g, X + 11, Y + 7, C.lf2);
    },

    bldg(g, o, X, Y, f, w, h) {
      const ext = W.dims(o).ext, Wp = w * 16, Hp = h * 16, top = Y - ext * 16;
      const floors = o.floors == null ? 2 : o.floors;
      const fh = o.fh != null ? o.fh : 9 + floors * (o.fl || 13);
      const fy = Y + Hp - fh;
      R(g, X + Wp, Y, 3, Hp - 2, 'rgba(16,40,16,0.2)');            // shadow on the ground to the east
      const roof = o.roof || 'flat';
      if (roof === 'hip' || roof === 'pyramid') roofHip(g, o, X, top, Wp, fy - top);
      else if (roof === 'barrel') roofBarrel(g, o, X, top, Wp, fy - top);
      else roofFlat(g, o, X, top, Wp, fy - top);
      if (fh > 0) bFacade(g, o, X, fy, Wp, fh, floors);
    },
    clocktower(g, o, X, Y) {
      const cx = X + 16, sx = cx - 10, sw = 20, top = Y - 42;
      E(g, cx + 3, Y + 29, 15, 3, SHADOW);
      box(g, X + 2, Y + 17, 28, 13, C.st2); R(g, X + 3, Y + 18, 26, 2, C.stHi); R(g, X + 3, Y + 26, 26, 3, C.st3);
      R(g, sx, top, sw, Y + 18 - top, C.out);
      brick(g, sx + 1, top, sw - 2, Y + 18 - top, '#dccab0', '#bfa98a', '#d0bc9c');
      for (let yy = top + 3; yy < Y + 15; yy += 6) { R(g, sx + 1, yy, 3, 4, C.st1); R(g, sx + sw - 4, yy, 3, 4, C.st1); }
      E(g, cx, Y + 6, 4, 3, C.out); R(g, cx - 4, Y + 6, 8, 12, C.out); E(g, cx, Y + 6, 3, 2, C.wd2); R(g, cx - 3, Y + 6, 6, 12, C.wd2);
      R(g, cx, Y + 5, 1, 13, C.wd3); P(g, cx - 2, Y + 12, C.gold); P(g, cx + 2, Y + 12, C.gold);
      box(g, cx - 2, Y - 12, 5, 10, C.gl2); R(g, cx - 1, Y - 11, 3, 3, C.gl1);
      clockFace(g, cx, Y - 25, 7);
      R(g, sx - 1, top + 14, sw + 2, 2, C.st1);
      E(g, cx, top + 5, 6, 4, C.out); R(g, cx - 6, top + 5, 12, 9, C.out); E(g, cx, top + 5, 5, 3, '#2a2230'); R(g, cx - 5, top + 5, 10, 9, '#2a2230');
      OE(g, cx, top + 8, 3, 3, C.gold, C.goldD); R(g, cx - 4, top + 10, 8, 2, C.gold); P(g, cx, top + 12, C.goldD);
      R(g, sx - 2, top - 2, sw + 4, 3, C.out); R(g, sx - 1, top - 1, sw + 2, 1, C.stHi);
      tri(g, cx, top - 18, 13, 16, '#b84a3a', C.out); tri(g, cx - 3, top - 13, 5, 10, '#d0684e');
      R(g, cx - 1, top - 22, 2, 4, C.gold); P(g, cx, top - 23, C.gold);
    },
    track(g, o, X, Y, f, w, h) {
      const Wp = w * 16, Hp = h * 16, cx = X + Wp / 2;
      const Ro = Wp / 2 - 4, band = 24, Ri = Ro - band;
      const cT = Y + 4 + Ro, cB = Y + Hp - 4 - Ro;               // centres of the two curved ends
      const hw = (rad, yy) => {
        if (yy >= cT && yy <= cB) return rad;
        const d = yy < cT ? cT - yy : yy - cB;
        return d >= rad ? -1 : Math.sqrt(rad * rad - d * d);
      };
      for (let yy = Y; yy < Y + Hp; yy++) {
        const yc = yy + 0.5, a = hw(Ro + 2, yc);
        if (a < 0) continue;
        R(g, Math.round(cx - a), yy, Math.round(a * 2), 1, '#e6dccb');
        const b = hw(Ro, yc); if (b > 0) R(g, Math.round(cx - b), yy, Math.round(b * 2), 1, C.tr1);
        const c = hw(Ri, yc); if (c > 0) R(g, Math.round(cx - c), yy, Math.round(c * 2), 1, ((yy - Y) >> 4) & 1 ? C.f1 : C.f2);
      }
      for (let i = 0; i < 500; i++) {                              // rubber speckle on the lanes
        const px = X + (H(i, 1, 77) * Wp | 0), py = Y + (H(i, 2, 77) * Hp | 0), d = Math.abs(px - cx);
        const o2 = hw(Ro - 1, py), i2 = hw(Ri + 1, py);
        if (o2 > 0 && d < o2 && (i2 < 0 || d > i2)) P(g, px, py, C.tr2);
      }
      const ln = '#f6eee6';
      for (let k = 0; k <= 6; k++) {
        const rad = Ri + k * band / 6;
        R(g, Math.round(cx - rad), cT, 1, cB - cT, ln); R(g, Math.round(cx + rad) - 1, cT, 1, cB - cT, ln);
        ring(g, cx, cT, rad, rad, ln, Math.PI, Math.PI * 2); ring(g, cx, cB, rad, rad, ln, 0, Math.PI);
      }
      const fyl = Math.round(cT + (cB - cT) * 0.55), fx = Math.round(cx + Ri);   // chequered finish line
      for (let xx = 0; xx < band; xx += 2) {
        R(g, fx + xx, fyl, 2, 2, ((xx >> 1) & 1) ? C.out : '#ffffff');
        R(g, fx + xx, fyl + 2, 2, 2, ((xx >> 1) & 1) ? '#ffffff' : C.out);
      }
      // football pitch in the infield
      const fl = '#f4faf0', pw = Math.round(Ri * 2) - 22, px0 = Math.round(cx - pw / 2), py0 = cT - 18, ph = (cB - cT) + 36;
      R(g, px0, py0, pw, 1, fl); R(g, px0, py0 + ph, pw, 1, fl); R(g, px0, py0, 1, ph, fl); R(g, px0 + pw - 1, py0, 1, ph, fl);
      const my = py0 + (ph >> 1);
      R(g, px0, my, pw, 1, fl); ring(g, cx, my, 18, 18, fl); R(g, Math.round(cx) - 1, my - 1, 3, 3, fl);
      for (const s of [0, 1]) {
        const end = s ? py0 + ph : py0, dir = s ? -1 : 1;
        for (const [bw, bh] of [[88, 30], [44, 12]]) {
          const bx = Math.round(cx - bw / 2), by = s ? end - bh : end;
          R(g, bx, end + dir * bh, bw, 1, fl); R(g, bx, by, 1, bh, fl); R(g, bx + bw - 1, by, 1, bh, fl);
        }
        R(g, Math.round(cx), end + dir * 21, 1, 1, fl);
        const gy = s ? end + 1 : end - 5;                         // goal frame and net
        R(g, Math.round(cx) - 12, gy, 24, 5, '#d8dce4');
        for (let xx = 0; xx < 24; xx += 3) R(g, Math.round(cx) - 12 + xx, gy, 1, 5, '#b8bcc6');
        R(g, Math.round(cx) - 13, s ? gy : gy + 4, 26, 1, '#ffffff');
      }
    },
    lines(g, o, X, Y, f, w, h) {
      const Wp = w * 16, Hp = h * 16, c = '#f4f6f0';
      const x0 = X + 3, y0 = Y + 3, x1 = X + Wp - 4, y1 = Y + Hp - 4, cx = X + (Wp >> 1), cy = Y + (Hp >> 1);
      const rect = (a, b, e, d) => { R(g, a, b, e - a + 1, 1, c); R(g, a, d, e - a + 1, 1, c); R(g, a, b, 1, d - b + 1, c); R(g, e, b, 1, d - b + 1, c); };
      if (o.v === 'basket') {
        const kh = Math.min(22, y1 - y0 - 12), kw = Math.min(28, ((x1 - x0) / 5) | 0);
        R(g, x0 + 1, cy - (kh >> 1), kw, kh, '#c86a4c'); R(g, x1 - kw, cy - (kh >> 1), kw, kh, '#c86a4c');
        rect(x0, y0, x1, y1);
        R(g, cx, y0, 1, y1 - y0, c);
        const r = Math.max(4, Math.min(10, ((y1 - y0) >> 1) - 4)); ring(g, cx, cy, r, r, c);
        for (const s of [0, 1]) {
          const kx0 = s ? x1 - kw : x0, kx1 = s ? x1 : x0 + kw, half = kh >> 1;
          rect(kx0, cy - half, kx1, cy + half);
          ring(g, s ? kx0 : kx1, cy, half, half, c, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2);
          const ry = ((y1 - y0) >> 1) - 2, rx = Math.min(ry + 4, ((x1 - x0) * 0.32) | 0);
          ring(g, s ? x1 - 5 : x0 + 5, cy, rx, ry, c, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2);
        }
      } else if (o.v === 'volley') {
        rect(x0, y0, x1, y1);
        const a = Math.round((x1 - x0) / 6);
        R(g, cx - a, y0, 1, y1 - y0, c); R(g, cx + a, y0, 1, y1 - y0, c);
      } else {   // tennis
        rect(x0, y0, x1, y1);
        const sy0 = y0 + 5, sy1 = y1 - 5, sv = Math.round((x1 - x0) * 0.27);
        R(g, x0, sy0, x1 - x0, 1, c); R(g, x0, sy1, x1 - x0, 1, c);
        R(g, cx - sv, sy0, 1, sy1 - sy0, c); R(g, cx + sv, sy0, 1, sy1 - sy0, c);
        R(g, cx - sv, cy, sv * 2, 1, c);
        R(g, x0, cy, 3, 1, c); R(g, x1 - 2, cy, 3, 1, c);
      }
    },
    net(g, o, X, Y, f, w, h) {
      const Hp = h * 16, x = X + 7;
      R(g, x + 2, Y + 3, 2, Hp - 6, 'rgba(0,0,0,0.2)');
      for (let yy = Y + 2; yy < Y + Hp - 2; yy++) { P(g, x, yy, (yy & 1) ? '#f4f4f4' : '#8a9098'); P(g, x + 1, yy, (yy & 1) ? '#8a9098' : '#f4f4f4'); }
      R(g, x - 1, Y + 2, 4, 1, '#ffffff'); R(g, x - 1, Y + Hp - 3, 4, 1, '#ffffff');
      for (const py of [Y + 2, Y + Hp - 4]) { R(g, x - 1, py - 6, 4, 10, C.out); R(g, x, py - 5, 2, 8, '#5a6270'); P(g, x, py - 5, '#9aa2ae'); }
    },
    shed(g, o, X, Y, f, w) {
      const Wp = w * 16, cols = ['#e04848', '#f4f4f4', '#3878e0', '#f0c030', '#48a858', '#303038', '#f08a30'];
      R(g, X, Y + 14, Wp, 18, '#56565e'); R(g, X, Y + 30, Wp, 2, '#3e3e46');
      for (let i = 0; i < w * 2 - 1; i++) {                          // a row of parked scooters
        const sx = X + 4 + i * 8, col = cols[(H(i, o.x, 3) * cols.length) | 0];
        R(g, sx + 1, Y + 19, 5, 9, C.out); R(g, sx + 2, Y + 20, 3, 7, col); P(g, sx + 2, Y + 20, shade(col, 1.3));
        R(g, sx, Y + 18, 7, 1, '#26262c'); P(g, sx + 3, Y + 22, '#fff4b0');
        R(g, sx + 2, Y + 28, 3, 3, '#18181e');
      }
      R(g, X, Y, Wp, 17, C.out);                                    // translucent corrugated roof
      for (let xx = 1; xx < Wp - 1; xx++) R(g, X + xx, Y + 1, 1, 14, (xx % 4 < 2) ? '#a6cade' : '#8cb2c6');
      R(g, X + 1, Y + 14, Wp - 2, 2, '#5a7a8c');
      for (let k = 0; k <= w; k += 3) R(g, X + Math.min(k * 16 + 1, Wp - 3), Y + 16, 2, 14, '#6a727e');
    },
    gatestone(g, o, X, Y, f, w) {
      const Wp = w * 16;
      E(g, X + (Wp >> 1), Y + 14, (Wp >> 1) - 2, 2, SHADOW);
      R(g, X + 2, Y + 9, Wp - 4, 5, C.soil2);
      const fc = ['#f05060', '#f8d030', '#f8f8f8', '#f890c0'];
      for (let i = 0; i < 12; i++) { const fx = X + 5 + i * 6; P(g, fx, Y + 10, C.lf2); P(g, fx + 1, Y + 11, fc[i % 4]); P(g, fx - 1, Y + 11, C.lf1); }
      box(g, X + 3, Y - 9, Wp - 6, 19, '#8c9098');
      R(g, X + 4, Y - 8, Wp - 8, 2, '#b6bac2'); R(g, X + 4, Y + 7, Wp - 8, 2, '#70747c');
      for (let i = 0; i < 30; i++) P(g, X + 5 + (H(i, 4, 8) * (Wp - 10) | 0), Y - 6 + (H(i, 5, 8) * 13 | 0), i & 1 ? '#7a7e86' : '#a2a6ae');
      TX(g, 'NTNU', X + ((Wp - TW('NTNU')) >> 1), Y - 5, '#f0d070');
      TX(g, 'LINKOU CAMPUS', X + ((Wp - TW('LINKOU CAMPUS')) >> 1), Y + 1, '#f0d070');
      noteSign(X + 4, Y + 0, Wp - 8, 7, 'LINKOU CAMPUS', '#8c9098', '#f0d070');
    },
    servemat(g, o, X, Y, f) {
      R(g, X + 1, Y + 1, 14, 14, f ? '#f8d838' : '#e0a828'); R(g, X + 2, Y + 2, 12, 12, '#fff0a0');
      box(g, X + 4, Y + 5, 8, 6, '#c8a070', '#6a4a28'); R(g, X + 5, Y + 6, 3, 4, '#ffffff'); R(g, X + 8, Y + 6, 3, 2, '#e8a040'); R(g, X + 8, Y + 8, 3, 2, '#58b048');
      if (f) { P(g, X + 1, Y + 1, '#ffffff'); P(g, X + 14, Y + 14, '#ffffff'); }
    },
    postbox(g, o, X, Y) {                                           // green for regular mail, red for express
      E(g, X + 8, Y + 15, 7, 1, SHADOW);
      [[X + 1, '#2f8a4a'], [X + 8, '#d83a3a']].forEach(([bx, col]) => {
        R(g, bx + 2, Y + 11, 3, 4, C.out);
        box(g, bx, Y, 7, 12, col); R(g, bx + 1, Y + 1, 5, 2, shade(col, 1.35)); R(g, bx + 1, Y + 5, 5, 1, C.out);
        R(g, bx + 1, Y - 1, 5, 1, C.out); R(g, bx + 1, Y + 8, 5, 1, shade(col, 0.75));
      });
    },

    fountain(g, o, X, Y, f) {
      const cx = X + 32, cy = Y + 40;
      E(g, cx, cy + 4, 31, 20, 'rgba(0,0,0,0.15)');
      OE(g, cx, cy, 30, 19, C.st2); E(g, cx, cy - 1, 29, 17, C.st1);
      OE(g, cx, cy, 24, 14, C.w2, C.st3); E(g, cx, cy - 1, 22, 12, C.w1);
      ring(g, cx, cy, 10 + f * 6, 5 + f * 3, C.wHi, Math.PI * 0.1, Math.PI * 0.9);
      ring(g, cx, cy, 17 - f * 4, 9 - f * 2, C.wHi, Math.PI * 1.15, Math.PI * 1.85);
      [[-14, 3], [12, 5], [6, -6], [-8, -4]].forEach(([dx, dy]) => P(g, cx + dx, cy + dy, C.gold));
      R(g, cx - 4, cy - 20, 8, 20, C.out); R(g, cx - 3, cy - 20, 6, 19, C.st1); R(g, cx - 3, cy - 20, 2, 19, C.stHi); R(g, cx + 2, cy - 20, 1, 19, C.st2);
      OE(g, cx, cy - 21, 11, 4, C.st1); E(g, cx, cy - 22, 9, 2, C.w1); R(g, cx - 11, cy - 20, 22, 1, C.st3);
      R(g, cx - 1, Y + 4, 2, cy - 25 - (Y + 4), C.wHi); P(g, cx - 1, Y + 3, C.wHi);
      for (let i = 0; i < 6; i++) {
        const t = (i + f * 0.5) / 6, dx = Math.round(3 + t * 10), dy = Math.round(-14 + t * t * 18);
        P(g, cx - dx, cy - 22 + dy - 8, C.wHi); P(g, cx + dx - 1, cy - 22 + dy - 8, C.wHi);
      }
      P(g, cx - 10, cy - 19, C.wHi); P(g, cx + 9, cy - 19, C.wHi); P(g, cx - 6 - f, cy - 18, '#ffffff'); P(g, cx + 5 + f, cy - 18, '#ffffff');
    },

    flagpole(g, o, X, Y, f) {
      box(g, X + 3, Y + 9, 10, 7, C.st2); R(g, X + 4, Y + 10, 8, 1, C.st1);
      R(g, X + 7, Y - 44, 2, 54, C.mt2); R(g, X + 7, Y - 44, 1, 54, C.mtHi);
      OE(g, X + 8, Y - 45, 2, 2, C.gold);
      for (let c = 0; c < 16; c++) {
        const dy = Math.round(Math.sin(c * 0.55 + f * 2.4) * 1.6 * (c / 15));
        const x = X + 9 + c, y = Y - 42 + dy;
        R(g, x, y, 1, 11, C.out); R(g, x, y + 1, 1, 9, c < 2 ? '#2a7a3a' : '#3a9a4a');
        if (c >= 5 && c <= 10) {
          const k = c - 5, rows = [[4, 5], [3, 6], [2, 7], [3, 6], [4, 5], [5, 5]][k];
          R(g, x, y + rows[0], 1, rows[1] - rows[0] + 1, C.gold);
        }
      }
    },
    lamppost(g, o, X, Y) {
      E(g, X + 8, Y + 14, 4, 1, SHADOW);
      R(g, X + 5, Y + 11, 6, 4, C.out); R(g, X + 6, Y + 11, 4, 3, '#3a4a4a');
      R(g, X + 7, Y - 6, 2, 17, '#2a3636'); R(g, X + 7, Y - 6, 1, 17, '#56686a');
      R(g, X + 4, Y - 14, 8, 9, C.out); R(g, X + 5, Y - 13, 6, 7, '#fff2a8'); R(g, X + 5, Y - 13, 2, 7, '#fffbe0');
      R(g, X + 3, Y - 15, 10, 2, '#2a3636'); R(g, X + 6, Y - 16, 4, 1, '#2a3636'); R(g, X + 4, Y - 6, 8, 1, '#2a3636');
    },
    bench(g, o, X, Y) {
      E(g, X + 16, Y + 14, 14, 2, SHADOW);
      R(g, X + 3, Y + 10, 2, 5, '#2a3040'); R(g, X + 27, Y + 10, 2, 5, '#2a3040');
      R(g, X + 1, Y + 1, 30, 7, C.out); R(g, X + 2, Y + 2, 28, 2, C.wd1); R(g, X + 2, Y + 5, 28, 2, C.wd1); R(g, X + 2, Y + 2, 28, 1, C.wdHi);
      R(g, X + 1, Y + 8, 30, 4, C.out); R(g, X + 2, Y + 8, 28, 3, C.wdHi); R(g, X + 2, Y + 10, 28, 1, C.wd2);
      R(g, X + 1, Y + 3, 2, 10, '#2a3040'); R(g, X + 29, Y + 3, 2, 10, '#2a3040');
    },
    statue(g, o, X, Y) {
      R(g, X, Y + 28, 32, 4, C.out); R(g, X + 1, Y + 28, 30, 3, C.st3);
      box(g, X + 3, Y + 10, 26, 19, C.st2); R(g, X + 4, Y + 11, 24, 2, C.st1);
      box(g, X + 1, Y + 7, 30, 5, C.st1); R(g, X + 2, Y + 8, 28, 1, C.stHi);
      box(g, X + 8, Y + 16, 16, 8, '#b08a3a'); R(g, X + 10, Y + 18, 12, 1, '#e8c870'); R(g, X + 10, Y + 21, 9, 1, '#e8c870');
      const pc = '#6cae96', pd = '#4a8a76', ph = '#9ad4bc';
      R(g, X + 10, Y - 5, 12, 13, C.out); R(g, X + 11, Y - 4, 10, 12, pc); R(g, X + 11, Y - 4, 3, 12, ph); R(g, X + 18, Y - 4, 3, 12, pd);
      R(g, X + 9, Y + 4, 14, 4, C.out); R(g, X + 10, Y + 4, 12, 3, pc);
      OE(g, X + 16, Y - 9, 3, 3, pc); P(g, X + 14, Y - 11, ph);
      R(g, X + 20, Y - 12, 3, 9, C.out); R(g, X + 21, Y - 11, 1, 8, pc);
      box(g, X + 19, Y - 16, 9, 5, ph); R(g, X + 23, Y - 15, 1, 3, pd);
      R(g, X + 8, Y - 3, 3, 8, C.out); R(g, X + 9, Y - 2, 1, 6, pc);
    },
    trashcan(g, o, X, Y) {
      const c = o.v === 'recycle' ? ['#4878d8', '#30509a', '#78a0f0'] : ['#4a9a58', '#357a42', '#78c288'];
      E(g, X + 8, Y + 14, 6, 2, SHADOW);
      box(g, X + 3, Y + 4, 10, 11, c[0]);
      R(g, X + 5, Y + 5, 1, 9, c[1]); R(g, X + 8, Y + 5, 1, 9, c[1]); R(g, X + 11, Y + 5, 1, 9, c[1]); R(g, X + 4, Y + 5, 1, 9, c[2]);
      box(g, X + 2, Y + 2, 12, 3, c[2]); R(g, X + 6, Y + 1, 4, 1, C.out);
      if (o.v === 'recycle') { P(g, X + 7, Y + 8, '#fff'); P(g, X + 6, Y + 10, '#fff'); P(g, X + 9, Y + 10, '#fff'); P(g, X + 8, Y + 8, '#fff'); }
    },
    vending(g, o, X, Y) {
      const body = o.v === 'blue' ? '#3a6ad0' : '#d84040';
      E(g, X + 8, Y + 15, 7, 1, SHADOW);
      box(g, X + 1, Y - 14, 14, 29, body); R(g, X + 2, Y - 13, 12, 1, shade(body, 1.3)); R(g, X + 2, Y - 13, 1, 27, shade(body, 1.2));
      box(g, X + 3, Y - 11, 7, 15, '#dff2ff');
      const cans = ['#f8d030', '#48a858', '#f8f8f8', '#e86a3a'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { R(g, X + 4 + c * 3, Y - 10 + r * 4, 2, 3, cans[(r + c) % 4]); P(g, X + 4 + c * 3, Y - 10 + r * 4, '#ffffff'); }
      for (let r = 0; r < 4; r++) R(g, X + 11, Y - 10 + r * 3, 2, 2, r === 0 ? '#f8f080' : '#f0f0f0');
      R(g, X + 11, Y + 2, 2, 1, C.out);
      R(g, X + 3, Y + 7, 10, 5, C.out); R(g, X + 4, Y + 8, 8, 3, '#303040');
      R(g, X + 2, Y + 14, 2, 1, C.out); R(g, X + 12, Y + 14, 2, 1, C.out);
    },
    bikerack(g, o, X, Y) {
      for (let i = 0; i < 4; i++) { const x = X + 3 + i * 12; R(g, x, Y + 4, 7, 1, C.mt2); R(g, x, Y + 4, 1, 11, C.mt2); R(g, x + 6, Y + 4, 1, 11, C.mt2); }
      const bike = (x, col) => {
        ring(g, x + 3, Y + 11, 3, 3, C.out); ring(g, x + 13, Y + 11, 3, 3, C.out);
        L(g, x + 3, Y + 11, x + 7, Y + 7, col); L(g, x + 7, Y + 7, x + 12, Y + 7, col); L(g, x + 12, Y + 7, x + 13, Y + 11, col); L(g, x + 7, Y + 7, x + 8, Y + 11, col); L(g, x + 3, Y + 11, x + 8, Y + 11, col);
        R(g, x + 6, Y + 5, 3, 1, C.out); R(g, x + 12, Y + 4, 1, 3, C.out); R(g, x + 11, Y + 4, 3, 1, C.out);
      };
      if (o.v === 'youbike') {
        bike(X + 4, '#f0b020'); bike(X + 26, '#f0b020');
        box(g, X + 41, Y - 4, 6, 18, '#f0b020'); R(g, X + 42, Y - 2, 4, 4, '#3a4050'); P(g, X + 43, Y - 1, '#8ae0a0');
      } else { bike(X + 4, '#e04848'); bike(X + 26, '#3878e0'); }
    },
    bus(g, o, X, Y) {
      R(g, X + 6, Y + 44, 100, 4, 'rgba(0,0,0,0.25)');
      R(g, X + 6, Y + 1, 96, 1, C.out); R(g, X + 5, Y + 2, 98, 3, '#f0b81e');
      for (const lx of [X + 10, X + 96]) R(g, lx, Y + 1, 4, 2, '#e04848');
      box(g, X + 2, Y + 4, 106, 36, '#f6c22e'); R(g, X + 3, Y + 5, 104, 2, '#ffe06a');
      R(g, X + 6, Y + 9, 72, 13, C.out);
      for (let i = 0; i < 6; i++) { const wx = X + 7 + i * 12; R(g, wx, Y + 10, 10, 11, C.gl2); R(g, wx, Y + 10, 10, 5, C.gl1); P(g, wx + 2, Y + 12, C.glHi); P(g, wx + 3, Y + 11, C.glHi); }
      box(g, X + 80, Y + 9, 12, 28, '#3a3a44'); R(g, X + 81, Y + 10, 10, 12, C.gl2); R(g, X + 81, Y + 24, 10, 12, C.gl3); R(g, X + 86, Y + 10, 1, 26, '#3a3a44');
      R(g, X + 94, Y + 8, 13, 17, C.out); R(g, X + 95, Y + 9, 11, 15, C.gl1); P(g, X + 97, Y + 11, C.glHi); P(g, X + 98, Y + 10, C.glHi);
      R(g, X + 3, Y + 24, 76, 1, C.out); R(g, X + 3, Y + 31, 76, 1, C.out);
      TX(g, 'SCHOOL BUS', X + 21, Y + 26, C.out);
      OE(g, X + 9, Y + 28, 3, 3, '#e04848'); R(g, X + 7, Y + 28, 5, 1, '#ffffff');
      R(g, X + 104, Y + 27, 3, 3, '#fff8c0'); R(g, X + 3, Y + 27, 2, 3, '#f06060');
      R(g, X + 92, Y + 35, 16, 5, C.mt3); R(g, X + 92, Y + 35, 16, 1, C.mt1);
      R(g, X + 2, Y + 35, 10, 5, C.mt3);
      for (const wx of [X + 24, X + 84]) { E(g, wx, Y + 38, 10, 6, C.out); wheel(g, wx, Y + 40, 6); }
    },
    car(g, o, X, Y) {
      const cols = ['#e04848', '#4878d8', '#f2f2f2', '#48a858', '#f0c030'];
      const c = cols[(o.v || 0) % cols.length], d = shade(c, 0.72), l = shade(c, 1.3);
      R(g, X + 5, Y + 44, 22, 3, 'rgba(0,0,0,0.22)');
      for (const [wx, wy] of [[2, 8], [27, 8], [2, 33], [27, 33]]) R(g, X + wx, Y + wy, 3, 8, '#22222a');
      R(g, X + 6, Y + 2, 20, 43, C.out); R(g, X + 4, Y + 4, 24, 39, C.out);
      R(g, X + 7, Y + 3, 18, 41, c); R(g, X + 5, Y + 5, 22, 37, c);
      R(g, X + 5, Y + 5, 2, 37, l); R(g, X + 25, Y + 5, 2, 37, d);
      R(g, X + 7, Y + 13, 18, 8, C.out); R(g, X + 8, Y + 14, 16, 6, C.gl1); P(g, X + 10, Y + 16, C.glHi); P(g, X + 11, Y + 15, C.glHi);
      R(g, X + 8, Y + 21, 16, 11, l); R(g, X + 8, Y + 21, 16, 1, d);
      R(g, X + 8, Y + 32, 16, 6, C.out); R(g, X + 9, Y + 33, 14, 4, C.gl2);
      R(g, X + 8, Y + 3, 4, 2, '#fff8c0'); R(g, X + 20, Y + 3, 4, 2, '#fff8c0');
      R(g, X + 8, Y + 42, 4, 2, '#e83030'); R(g, X + 20, Y + 42, 4, 2, '#e83030');
      R(g, X + 3, Y + 15, 2, 2, d); R(g, X + 27, Y + 15, 2, 2, d);
    },
    busstop(g, o, X, Y) {
      box(g, X + 3, Y - 9, 42, 18, '#cfe8f4'); R(g, X + 24, Y - 8, 1, 16, C.mt2);
      for (let i = 0; i < 4; i++) { P(g, X + 6 + i, Y - 2 - i, C.glHi); P(g, X + 28 + i, Y - 2 - i, C.glHi); }
      R(g, X + 8, Y + 5, 32, 4, C.out); R(g, X + 9, Y + 5, 30, 2, C.wd1); R(g, X + 10, Y + 9, 2, 5, C.mt3); R(g, X + 36, Y + 9, 2, 5, C.mt3);
      R(g, X + 2, Y - 12, 3, 27, C.mt3); R(g, X + 43, Y - 12, 3, 27, C.mt3);
      box(g, X, Y - 15, 48, 4, '#3a6ab0'); R(g, X + 1, Y - 14, 46, 1, '#6a9ae0');
      box(g, X + 17, Y - 11, 15, 7, '#2a8a4a'); TX(g, 'BUS', X + 19, Y - 10, '#ffffff');
    },
    goal(g, o, X, Y) {
      const left = o.v !== 'R';
      const back = left ? X + 1 : X + 13, front = left ? X + 12 : X + 1;
      const nx = Math.min(back, front), nw = Math.abs(front - back) + 3;
      for (let yy = 3; yy < 45; yy += 3) R(g, nx, Y + yy, nw, 1, '#d8dce4');
      for (let xx = 0; xx < nw; xx += 3) R(g, nx + xx, Y + 3, 1, 42, '#d8dce4');
      R(g, back, Y + 2, 2, 44, '#b8bcc8');
      R(g, nx, Y + 1, nw, 3, C.out); R(g, nx, Y + 2, nw, 1, '#ffffff');
      R(g, nx, Y + 44, nw, 3, C.out); R(g, nx, Y + 45, nw, 1, '#ffffff');
      R(g, front, Y, 3, 48, C.out); R(g, front + 1, Y + 1, 1, 46, '#ffffff');
    },
    bleachers(g, o, X, Y, f, w) {
      const Wp = w * 16;
      R(g, X + 2, Y + 4, Wp - 4, 28, '#6a727e');
      for (let i = 0; i < 3; i++) {
        const y = Y + 2 + i * 10;
        R(g, X + 1, y, Wp - 2, 6, C.out); R(g, X + 2, y + 1, Wp - 4, 2, C.mtHi); R(g, X + 2, y + 3, Wp - 4, 2, C.mt1);
        R(g, X + 2, y + 6, Wp - 4, 4, '#545c68');
        for (let xx = 8; xx < Wp - 4; xx += 16) R(g, X + xx, y + 6, 2, 4, '#3a404a');
      }
      R(g, X, Y, 2, 32, C.mt3); R(g, X + Wp - 2, Y, 2, 32, C.mt3); R(g, X, Y, Wp, 1, C.mt3);
    },
    hoop(g, o, X, Y) {
      const left = o.v !== 'R';
      box(g, X + 3, Y + 9, 10, 7, '#3a5a9a'); R(g, X + 4, Y + 10, 8, 1, '#5a7aba');
      const px = left ? X + 5 : X + 9;
      R(g, px, Y - 10, 2, 20, C.mt3); R(g, px, Y - 10, 1, 20, C.mt1);
      const bx = left ? X + 9 : X + 4;
      R(g, left ? px : bx + 3, Y - 9, left ? bx - px : px - bx - 1, 2, C.mt3);
      box(g, bx, Y - 15, 4, 14, '#f8f8f8'); R(g, bx + 1, Y - 11, 2, 5, '#e04848');
      const rx = left ? X + 16 : X;
      ring(g, rx, Y - 5, 3, 1, '#f06020');
      for (let i = -2; i <= 2; i += 2) { P(g, rx + i, Y - 3, '#ffffff'); P(g, rx + i + 1, Y - 2, '#ffffff'); P(g, rx + i, Y - 1, '#e8e8e8'); }
    },
    slide(g, o, X, Y) {
      E(g, X + 16, Y + 45, 13, 2, SHADOW);
      R(g, X + 6, Y + 1, 2, 14, C.mt3); R(g, X + 24, Y + 1, 2, 14, C.mt3);
      for (let i = 0; i < 4; i++) R(g, X + 8, Y + 3 + i * 3, 16, 1, C.mt2);
      box(g, X + 4, Y + 13, 24, 5, '#3878e0');
      R(g, X + 7, Y + 18, 18, 24, C.out); R(g, X + 8, Y + 18, 16, 23, '#f05a4a'); R(g, X + 8, Y + 18, 2, 23, '#c03a30'); R(g, X + 22, Y + 18, 2, 23, '#c03a30'); R(g, X + 14, Y + 18, 3, 23, '#ff8a7a');
      R(g, X + 5, Y + 40, 22, 6, C.out); R(g, X + 6, Y + 41, 20, 4, '#f05a4a'); R(g, X + 13, Y + 41, 5, 3, '#ff8a7a');
    },
    swings(g, o, X, Y, f) {
      for (const bx of [X + 2, X + 54]) { L(g, bx, Y + 30, bx + 4, Y + 3, '#c84848'); L(g, bx + 8, Y + 30, bx + 4, Y + 3, '#c84848'); L(g, bx + 1, Y + 30, bx + 5, Y + 3, '#a83030'); }
      R(g, X + 4, Y + 1, 56, 4, C.out); R(g, X + 5, Y + 2, 54, 2, '#e05858');
      [[X + 17, f ? 1 : -1], [X + 39, f ? -1 : 1]].forEach(([sx, sw]) => {
        L(g, sx, Y + 5, sx + sw, Y + 20, C.mt2); L(g, sx + 9, Y + 5, sx + 9 + sw, Y + 20, C.mt2);
        box(g, sx - 1 + sw, Y + 20, 12, 4, '#3a3a44');
      });
      E(g, X + 22, Y + 29, 6, 1, SHADOW); E(g, X + 44, Y + 29, 6, 1, SHADOW);
    },
    seesaw(g, o, X, Y) {
      tri(g, X + 24, Y + 8, 4, 7, '#c84848', C.out);
      for (let i = 0; i < 3; i++) L(g, X + 3, Y + 3 + i, X + 45, Y + 10 + i, i === 0 ? '#ffe070' : (i === 1 ? '#f0c030' : C.out));
      R(g, X + 5, Y + 1, 2, 4, C.mt3); R(g, X + 42, Y + 8, 2, 4, C.mt3);
    },
    sandcastle(g, o, X, Y) {
      box(g, X + 3, Y + 8, 10, 7, C.s2, C.s3);
      box(g, X + 2, Y + 4, 4, 6, C.s1, C.s3); box(g, X + 10, Y + 4, 4, 6, C.s1, C.s3); box(g, X + 6, Y + 2, 4, 8, C.s1, C.s3);
      R(g, X + 7, Y + 11, 2, 3, C.s3); R(g, X + 8, Y - 2, 1, 4, C.wd3); R(g, X + 9, Y - 2, 3, 2, '#e04848');
    },
    picnic(g, o, X, Y) {
      E(g, X + 24, Y + 29, 20, 2, SHADOW);
      R(g, X + 4, Y + 2, 40, 5, C.out); R(g, X + 5, Y + 3, 38, 2, C.wdHi);
      box(g, X + 2, Y + 9, 44, 13, C.wd1); R(g, X + 3, Y + 10, 42, 1, C.wdHi);
      for (let i = 1; i < 4; i++) R(g, X + 2 + i * 11, Y + 10, 1, 11, C.wd2);
      R(g, X + 6, Y + 22, 2, 5, C.wd3); R(g, X + 40, Y + 22, 2, 5, C.wd3);
      R(g, X + 4, Y + 24, 40, 5, C.out); R(g, X + 5, Y + 25, 38, 2, C.wdHi);
      OE(g, X + 12, Y + 14, 2, 2, '#e04848'); P(g, X + 12, Y + 11, C.lf1);
      box(g, X + 26, Y + 12, 9, 6, '#3878e0'); R(g, X + 29, Y + 11, 3, 1, C.out);
      box(g, X + 38, Y + 12, 4, 6, '#f8f8f8'); P(g, X + 40, Y + 11, '#e04848');
    },
    fence(g, o, X, Y, f, w) {
      const Wp = w * 16;
      R(g, X, Y + 9, Wp, 7, C.out); brick(g, X, Y + 10, Wp, 5);
      R(g, X, Y + 8, Wp, 2, C.st1); R(g, X, Y + 7, Wp, 1, C.out);
      for (let xx = 2; xx < Wp; xx += 4) { R(g, X + xx, Y + 1, 1, 6, '#2a2a36'); P(g, X + xx, Y, C.gold); }
      R(g, X, Y + 2, Wp, 1, '#2a2a36'); R(g, X, Y + 5, Wp, 1, '#2a2a36');
    },
    pillar(g, o, X, Y) {
      R(g, X, Y + 12, 16, 4, C.out); R(g, X + 1, Y + 12, 14, 3, C.st2);
      R(g, X + 1, Y - 22, 14, 34, C.out); brick(g, X + 2, Y - 22, 12, 34);
      box(g, X, Y - 25, 16, 4, C.st1); R(g, X + 2, Y - 21, 12, 1, C.br2);
      OE(g, X + 8, Y - 28, 3, 3, '#fff2b0'); P(g, X + 7, Y - 29, '#ffffff');
    },
    signpost(g, o, X, Y) {
      E(g, X + 8, Y + 15, 4, 1, SHADOW);
      R(g, X + 7, Y + 9, 2, 7, C.out); R(g, X + 7, Y + 9, 1, 6, C.wd2);
      box(g, X + 1, Y + 1, 14, 9, C.wd1); R(g, X + 2, Y + 2, 12, 1, C.wdHi);
      R(g, X + 3, Y + 4, 7, 1, C.wd3); R(g, X + 3, Y + 6, 9, 1, C.wd3); P(g, X + 12, Y + 4, C.wd3);
    },
    noticeboard(g, o, X, Y) {
      R(g, X + 4, Y, 2, 15, C.wd3); R(g, X + 26, Y, 2, 15, C.wd3);
      box(g, X + 1, Y - 14, 30, 18, C.wd2); R(g, X + 3, Y - 12, 26, 14, '#d4a468');
      for (let i = 0; i < 12; i++) P(g, X + 3 + (H(i, 1, 2) * 26 | 0), Y - 12 + (H(i, 2, 2) * 14 | 0), '#c08a50');
      box(g, X + 4, Y - 11, 8, 7, '#f8f8f0', '#c8c0b0'); R(g, X + 5, Y - 9, 5, 1, '#888'); R(g, X + 5, Y - 7, 4, 1, '#888');
      box(g, X + 13, Y - 10, 7, 9, '#f8e870', '#c8b840'); R(g, X + 14, Y - 7, 4, 1, '#a89020');
      box(g, X + 22, Y - 12, 6, 7, '#f8b0c8', '#c88098'); box(g, X + 21, Y - 3, 7, 4, '#a8e0f8', '#78a8c8');
      P(g, X + 8, Y - 11, C.red); P(g, X + 16, Y - 10, '#3878e0'); P(g, X + 25, Y - 12, C.red);
      R(g, X, Y - 16, 32, 2, C.wd3);
    },
    mailbox(g, o, X, Y) {
      E(g, X + 8, Y + 15, 5, 1, SHADOW);
      R(g, X + 5, Y + 13, 6, 3, C.out);
      box(g, X + 3, Y + 3, 10, 11, '#3a62c8'); R(g, X + 4, Y + 2, 8, 2, '#3a62c8'); R(g, X + 4, Y + 1, 8, 1, C.out);
      R(g, X + 5, Y + 6, 6, 1, C.out); R(g, X + 4, Y + 4, 1, 9, '#6a92f0'); TX(g, 'M', X + 7, Y + 8, '#ffffff');
    },
    hydrant(g, o, X, Y) {
      E(g, X + 8, Y + 15, 4, 1, SHADOW);
      R(g, X + 5, Y + 12, 6, 3, C.out); box(g, X + 5, Y + 5, 6, 9, '#e04848'); OE(g, X + 8, Y + 4, 3, 2, '#e04848');
      R(g, X + 3, Y + 8, 10, 2, C.out); R(g, X + 4, Y + 8, 8, 1, '#f06a6a'); R(g, X + 6, Y + 6, 1, 6, '#f08080');
    },
    scarecrow(g, o, X, Y) {
      R(g, X + 7, Y - 6, 2, 21, C.wd3);
      R(g, X + 1, Y - 4, 14, 2, C.wd2);
      box(g, X + 4, Y - 6, 8, 10, '#4a78c8'); R(g, X + 2, Y - 5, 3, 4, '#4a78c8'); R(g, X + 11, Y - 5, 3, 4, '#4a78c8');
      P(g, X + 1, Y - 3, '#e8c050'); P(g, X + 14, Y - 3, '#e8c050'); P(g, X + 7, Y + 4, '#e8c050');
      R(g, X + 4, Y - 3, 8, 1, '#2f5a3a');
      OE(g, X + 8, Y - 10, 3, 3, '#e8d0a0'); P(g, X + 7, Y - 11, C.out); P(g, X + 9, Y - 11, C.out); R(g, X + 7, Y - 9, 3, 1, C.out);
      R(g, X + 3, Y - 14, 10, 2, '#c8a040'); R(g, X + 5, Y - 16, 6, 2, '#c8a040'); R(g, X + 5, Y - 14, 6, 1, '#c84848');
    },
    lily(g, o, X, Y) {
      OE(g, X + 8, Y + 8, 5, 3, '#4aa04a', '#2c6a2c'); R(g, X + 8, Y + 6, 3, 2, C.w1); P(g, X + 6, Y + 7, C.lfHi);
      if (o.v === 'flower') { P(g, X + 6, Y + 6, '#f8a0c0'); P(g, X + 5, Y + 7, '#f8a0c0'); P(g, X + 7, Y + 7, '#f8a0c0'); P(g, X + 6, Y + 7, '#f8f060'); }
    },
    duck(g, o, X, Y, f) {
      const y = Y + (f ? 1 : 0);
      R(g, X + 3, y + 11, 10, 1, C.wHi);
      OE(g, X + 8, y + 9, 4, 2, '#fafafa'); OE(g, X + 11, y + 5, 2, 2, '#fafafa');
      R(g, X + 13, y + 5, 2, 1, '#f09020'); P(g, X + 11, y + 4, C.out); P(g, X + 6, y + 8, '#d8d8d8');
    },
    fieldlines(g, o, X, Y, f, w, h) {
      const Wp = w * 16, Hp = h * 16, c = '#f2f8ee', cx = X + (Wp >> 1), cy = Y + (Hp >> 1);
      R(g, X + 4, Y + 4, Wp - 8, 1, c); R(g, X + 4, Y + Hp - 5, Wp - 8, 1, c); R(g, X + 4, Y + 4, 1, Hp - 8, c); R(g, X + Wp - 5, Y + 4, 1, Hp - 8, c);
      R(g, cx, Y + 4, 1, Hp - 8, c);
      ring(g, cx, cy, 24, 24, c); R(g, cx - 1, cy - 1, 3, 3, c);
      for (const side of [0, 1]) {
        const bx = side ? X + Wp - 5 - 48 : X + 4, gx = side ? X + Wp - 5 - 18 : X + 4;
        R(g, bx, cy - 40, 49, 1, c); R(g, bx, cy + 40, 49, 1, c); R(g, side ? bx : bx + 48, cy - 40, 1, 81, c);
        R(g, gx, cy - 20, 19, 1, c); R(g, gx, cy + 20, 19, 1, c); R(g, side ? gx : gx + 18, cy - 20, 1, 41, c);
        R(g, side ? X + Wp - 37 : X + 35, cy, 2, 2, c);
      }
    },
    courtlines(g, o, X, Y, f, w, h) {
      const Wp = w * 16, Hp = h * 16, c = '#f4f4f4', cx = X + (Wp >> 1), cy = Y + (Hp >> 1);
      for (const side of [0, 1]) {
        const kx = side ? X + Wp - 3 - 40 : X + 3;
        R(g, kx, cy - 16, 40, 32, '#d8704e');
        R(g, kx, cy - 16, 40, 1, c); R(g, kx, cy + 16, 40, 1, c); R(g, side ? kx : kx + 39, cy - 16, 1, 33, c);
        const fx = side ? kx : kx + 40;
        ring(g, fx, cy, 12, 12, c, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2);
        const hx = side ? X + Wp - 12 : X + 12;
        ring(g, hx, cy, 62, 46, c, side ? Math.PI * 0.62 : -Math.PI * 0.38, side ? Math.PI * 1.38 : Math.PI * 0.38);
      }
      R(g, X + 3, Y + 3, Wp - 6, 1, c); R(g, X + 3, Y + Hp - 4, Wp - 6, 1, c); R(g, X + 3, Y + 3, 1, Hp - 6, c); R(g, X + Wp - 4, Y + 3, 1, Hp - 6, c);
      R(g, cx, Y + 3, 1, Hp - 6, c); ring(g, cx, cy, 14, 14, c);
    },
    stalls(g, o, X, Y, f, w, h) {
      for (let i = 0; i <= w; i += 2) R(g, X + i * 16, Y + 2, 1, h * 16 - 4, '#ececec');
      R(g, X, Y + 1, w * 16, 1, '#ececec');
    },

    // ---- wall decorations
    window(g, o, X, Y, f, w, h, m) {
      const cur = (m && m.id === 'library') ? '#4a8a5a' : ((m && m.id === 'gym') ? '#8a96aa' : '#d86060');
      box(g, X + 3, Y + 3, 26, 22, C.frame);
      R(g, X + 5, Y + 5, 22, 18, '#9ad8f8'); R(g, X + 5, Y + 5, 22, 6, '#bce8ff');
      E(g, X + 11, Y + 9, 4, 2, '#ffffff'); E(g, X + 14, Y + 8, 3, 2, '#ffffff');
      R(g, X + 5, Y + 18, 22, 5, '#5eb24a'); E(g, X + 9, Y + 18, 4, 3, '#4a9a3a'); E(g, X + 20, Y + 17, 5, 3, '#4a9a3a');
      R(g, X + 16, Y + 4, 1, 20, C.frame); R(g, X + 4, Y + 14, 24, 1, C.frame);
      R(g, X + 2, Y + 25, 28, 3, C.frame); R(g, X + 2, Y + 27, 28, 1, '#b8b0a0');
      R(g, X + 1, Y + 1, 30, 3, cur); R(g, X + 1, Y + 4, 4, 20, cur); R(g, X + 27, Y + 4, 4, 20, cur);
      R(g, X + 2, Y + 4, 1, 20, shade(cur, 1.25)); R(g, X + 28, Y + 4, 1, 20, shade(cur, 1.25)); R(g, X + 1, Y + 3, 30, 1, shade(cur, 0.7));
    },
    chalkboard(g, o, X, Y) {
      box(g, X + 2, Y + 3, 92, 24, C.wd2); R(g, X + 4, Y + 5, 88, 20, '#2e6a4e');
      for (let i = 0; i < 6; i++) R(g, X + 6 + (H(i, 1, 4) * 70 | 0), Y + 6 + (H(i, 2, 4) * 16 | 0), 10, 1, '#3e7a5e');
      TX(g, 'TODAY: FRACTIONS!', X + 8, Y + 8, '#e8f4ea');
      TX(g, '1/2+1/4=3/4', X + 8, Y + 16, '#f8f0a0');
      ring(g, X + 80, Y + 15, 5, 5, '#e8f4ea'); L(g, X + 80, Y + 10, X + 80, Y + 20, '#e8f4ea'); L(g, X + 75, Y + 15, X + 85, Y + 15, '#e8f4ea');
      R(g, X + 4, Y + 27, 88, 2, C.wd1); R(g, X + 20, Y + 26, 3, 1, '#ffffff'); R(g, X + 30, Y + 26, 2, 1, '#f8e070'); R(g, X + 70, Y + 25, 7, 2, '#f0d8a0'); R(g, X + 70, Y + 25, 7, 1, '#5a4a7a');
    },
    whiteboard(g, o, X, Y) {
      box(g, X + 2, Y + 3, 76, 24, '#f8fafc', C.mt3); R(g, X + 3, Y + 4, 74, 1, '#ffffff');
      if (o.v === 'chart') {                                   // a bar chart and some notes, for offices and lecture rooms
        R(g, X + 8, Y + 8, 1, 15, '#3a3a44'); R(g, X + 8, Y + 22, 30, 1, '#3a3a44');
        [[6, '#3878e0'], [10, '#48a858'], [4, '#e04848'], [12, '#f0a020']].forEach(([hh, c], k) => R(g, X + 11 + k * 7, Y + 22 - hh, 5, hh, c));
        for (let k = 0; k < 3; k++) R(g, X + 44, Y + 9 + k * 5, 26 - k * 6, 1, '#6a7290');
        R(g, X + 6, Y + 27, 68, 2, C.mt2); R(g, X + 30, Y + 26, 4, 1, '#3878e0');
        return;
      }
      OE(g, X + 16, Y + 15, 2, 2, '#e04848'); ring(g, X + 16, Y + 15, 9, 4, '#3878e0'); ring(g, X + 16, Y + 15, 4, 9, '#3878e0');
      TX(g, 'H2O', X + 32, Y + 8, '#3878e0'); TX(g, 'LAB SAFETY', X + 32, Y + 17, '#e04848');
      R(g, X + 6, Y + 27, 68, 2, C.mt2); R(g, X + 30, Y + 26, 4, 1, '#3878e0'); R(g, X + 36, Y + 26, 4, 1, '#e04848');
    },
    clock(g, o, X, Y) { clockFace(g, X + 8, Y + 9, 5); },
    poster(g, o, X, Y, f, w, h) {
      const v = o.v;
      if (v === 'periodic') {
        box(g, X + 2, Y + 3, w * 16 - 4, 24, '#f8f8f0', C.mt3);
        const cols = ['#f08a8a', '#f8c870', '#a8d880', '#88c8f0', '#c8a8f0', '#f0f0a0'];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) {
          if (r === 0 && c > 0 && c < 9) continue; if (r === 1 && c > 1 && c < 7) continue;
          R(g, X + 5 + c * 4, Y + 6 + r * 4, 3, 3, cols[(c + r) % cols.length]);
        }
        return;
      }
      if (v === 'veggies') {
        box(g, X + 1, Y + 3, 14, 24, '#f8f4d8', C.wd2);
        R(g, X + 4, Y + 8, 3, 9, '#f08030'); R(g, X + 4, Y + 6, 3, 2, C.lf1); P(g, X + 5, Y + 17, '#f08030');
        OE(g, X + 11, Y + 10, 2, 2, C.lf1, C.lf3); R(g, X + 10, Y + 13, 2, 4, '#8ac860');
        R(g, X + 3, Y + 21, 10, 1, '#c84848'); R(g, X + 3, Y + 23, 8, 1, '#c84848');
        return;
      }
      box(g, X + 1, Y + 3, 14, 24, '#f8e070', C.wd2);
      TX(g, 'A', X + 3, Y + 6, '#e04848'); TX(g, 'B', X + 9, Y + 11, '#3878e0'); TX(g, 'C', X + 4, Y + 17, '#38a858');
    },
    lockers(g, o, X, Y, f, w) {
      const n = w * 2;
      for (let i = 0; i < n; i++) {
        const x = X + i * 8, c = (i % 2) ? '#5a8ad0' : '#5282c8';
        box(g, x, Y + 2, 8, 27, c, '#2a3a5a');
        R(g, x + 1, Y + 3, 6, 1, shade(c, 1.3));
        for (let k = 0; k < 3; k++) R(g, x + 2, Y + 5 + k * 2, 4, 1, '#2e4a80');
        R(g, x + 5, Y + 15, 1, 3, '#c8d0e0');
        if (H(X + i, Y, 3) < 0.15) { box(g, x + 2, Y + 20, 4, 4, '#f8d030', '#c8a020'); }
        else if (H(X + i, Y, 4) < 0.12) { P(g, x + 3, Y + 21, '#f06090'); P(g, x + 4, Y + 22, '#f06090'); }
      }
    },
    trophycase(g, o, X, Y) {
      box(g, X + 1, Y + 1, 62, 29, C.wd2); R(g, X + 3, Y + 3, 58, 25, '#d4eaf4');
      R(g, X + 3, Y + 12, 58, 2, C.wd1); R(g, X + 3, Y + 21, 58, 2, C.wd1);
      const cup = (x, y, c, d) => { R(g, x, y, 6, 4, c); R(g, x + 1, y + 4, 4, 1, c); R(g, x + 2, y + 5, 2, 2, d); R(g, x + 1, y + 7, 4, 1, d); P(g, x - 1, y + 1, c); P(g, x + 6, y + 1, c); P(g, x + 1, y, '#ffffff'); };
      cup(X + 8, Y + 3, C.gold, C.goldD); cup(X + 22, Y + 4, '#d8dce4', '#9aa0b0'); cup(X + 40, Y + 3, C.gold, C.goldD);
      cup(X + 14, Y + 13, '#d89050', '#a86030'); cup(X + 50, Y + 13, C.gold, C.goldD);
      R(g, X + 32, Y + 14, 4, 5, '#3878e0'); OE(g, X + 34, Y + 19, 1, 1, C.gold);
      R(g, X + 6, Y + 25, 16, 3, '#f8f8f8'); R(g, X + 40, Y + 25, 14, 3, '#f8e070');
      for (let i = 0; i < 4; i++) P(g, X + 54 - i, Y + 5 + i, '#ffffff');
    },
    menuboard(g, o, X, Y) {
      box(g, X + 2, Y + 2, 76, 26, '#2a2a30', C.wd2);
      TX(g, 'MENU', X + 32, Y + 4, '#f8d030');
      if (o.v === 'bento') {                                   // the Fulishe canteen: lunch boxes and noodles
        TX(g, 'BENTO', X + 6, Y + 11, '#ffffff'); TX(g, '80', X + 30, Y + 11, '#a8e080');
        TX(g, 'NOODLE', X + 6, Y + 19, '#ffffff'); TX(g, '60', X + 30, Y + 19, '#a8e080');
        TX(g, 'TEA', X + 42, Y + 11, '#ffffff'); TX(g, '25', X + 66, Y + 11, '#a8e080');
        TX(g, 'BUN', X + 42, Y + 19, '#ffffff'); TX(g, '20', X + 66, Y + 19, '#a8e080');
        return;
      }
      TX(g, 'PIZZA', X + 6, Y + 11, '#ffffff'); TX(g, '$3', X + 30, Y + 11, '#a8e080');
      TX(g, 'SALAD', X + 6, Y + 19, '#ffffff'); TX(g, '$2', X + 30, Y + 19, '#a8e080');
      TX(g, 'FRUIT', X + 42, Y + 11, '#ffffff'); TX(g, '$1', X + 66, Y + 11, '#a8e080');
      TX(g, 'MILK', X + 42, Y + 19, '#ffffff'); TX(g, '$1', X + 66, Y + 19, '#a8e080');
    },
    scoreboard(g, o, X, Y) {
      box(g, X + 1, Y + 1, 62, 28, '#22222a', C.mt3);
      TX(g, 'HOME', X + 6, Y + 4, '#f8d030'); TX(g, 'GUEST', X + 38, Y + 4, '#f8d030');
      TX(g, '21', X + 5, Y + 12, '#ff5040', 2); TX(g, '18', X + 39, Y + 12, '#ff5040', 2);
      TX(g, '4:20', X + 25, Y + 22, '#80e060');
    },
    stairsplit(g, o, X, Y) {                 // the post between the stairs up (above) and down (below)
      box(g, X + 2, Y + 1, 12, 30, '#6a6a7e'); R(g, X + 3, Y + 2, 10, 1, '#9a9ab0');
      box(g, X + 3, Y + 3, 10, 12, '#2f8a4a'); box(g, X + 3, Y + 17, 10, 12, '#c8642a');
      for (let k = 0; k < 3; k++) { R(g, X + 7 - k, Y + 5 + k, 2 + k * 2, 1, '#ffffff'); R(g, X + 7 - k, Y + 27 - k, 2 + k * 2, 1, '#ffffff'); }
      TX(g, 'UP', X + 5, Y + 9, '#ffffff'); TX(g, 'DN', X + 5, Y + 19, '#ffffff');
      noteSign(X + 3, Y + 3, 10, 12, 'UP', '#2f8a4a', '#ffffff'); noteSign(X + 3, Y + 17, 10, 12, 'DN', '#c8642a', '#ffffff');
    },
    wallsign(g, o, X, Y, f, w) {
      const Wp = w * 16, c = o.color || '#3a5a3a', label = o.label || '';
      box(g, X + 3, Y + 4, Wp - 6, 11, c); R(g, X + 4, Y + 5, Wp - 8, 1, shade(c, 1.4));
      TX(g, label, X + (Wp >> 1) - (TW(label) >> 1), Y + 7, '#ffffff');
      noteSign(X + 3, Y + 4, Wp - 6, 11, label, c, '#ffffff');
    },
    bulletin(g, o, X, Y) {
      box(g, X + 2, Y + 3, 28, 22, '#d4a468', C.wd2);
      box(g, X + 5, Y + 6, 8, 9, '#f8f8f0', '#c8c0b0'); box(g, X + 15, Y + 5, 10, 7, '#a8e0f8', '#78a8c8'); box(g, X + 16, Y + 14, 9, 8, '#f8b0c8', '#c88098');
      box(g, X + 5, Y + 17, 8, 6, '#f8e870', '#c8b840'); P(g, X + 9, Y + 6, C.red); P(g, X + 20, Y + 5, '#3878e0'); P(g, X + 20, Y + 14, C.red);
    },
    notices(g, o, X, Y) {                    // the school notice board: cork, a red header and pinned papers
      box(g, X + 1, Y + 2, 62, 29, '#c89058', '#4a2e18');
      R(g, X + 2, Y + 3, 60, 1, '#e0b07a'); R(g, X + 2, Y + 29, 60, 1, '#a87040');
      for (let i = 0; i < 22; i++) P(g, X + 3 + ((i * 37) % 58), Y + 5 + ((i * 13) % 23), '#b27c48');
      box(g, X + 17, Y, 30, 8, '#c8382e', '#4a2e18'); R(g, X + 18, Y + 1, 28, 1, '#e86a5a');
      TX(g, 'NOTICES', X + 18 + ((28 - TW('NOTICES')) >> 1), Y + 2, '#ffffff');
      noteSign(X + 17, Y, 30, 8, 'NOTICES', '#c8382e', '#ffffff');
      const paper = (x, y, w, h, c, pin) => {
        R(g, x + 1, y + 1, w, h, 'rgba(0,0,0,0.25)'); box(g, x, y, w, h, c, '#8a7a60');
        for (let k = y + 3; k < y + h - 2; k += 2) R(g, x + 2, k, w - 4 - ((k * 3) % 3), 1, '#9a9a9a');
        P(g, x + (w >> 1), y + 1, pin); P(g, x + (w >> 1), y, '#ffffff');
      };
      paper(X + 4, Y + 10, 10, 15, '#fbf8ee', C.red); paper(X + 16, Y + 11, 10, 12, '#f8e870', '#3878e0');
      paper(X + 28, Y + 10, 10, 15, '#a8e0f8', C.red); paper(X + 40, Y + 11, 9, 13, '#f8c0d4', '#2f9a4a');
      paper(X + 51, Y + 10, 9, 15, '#fbf8ee', '#3878e0');
    },
    waterfountain(g, o, X, Y) {
      R(g, X + 3, Y + 14, 10, 2, C.out); box(g, X + 2, Y + 15, 12, 6, C.mt1); R(g, X + 4, Y + 16, 8, 2, C.mt3);
      R(g, X + 7, Y + 13, 2, 3, C.mt2); P(g, X + 8, Y + 12, C.wHi); R(g, X + 6, Y + 21, 4, 6, C.mt2);
    },

    // ---- furniture
    desk(g, o, X, Y) {
      R(g, X + 4, Y + 10, 8, 5, C.out); R(g, X + 5, Y + 11, 6, 3, '#4a78c8'); R(g, X + 5, Y + 11, 6, 1, '#7aa0e8'); R(g, X + 5, Y + 14, 1, 2, C.mt3); R(g, X + 10, Y + 14, 1, 2, C.mt3);
      box(g, X + 1, Y + 1, 14, 8, '#d8a868'); R(g, X + 2, Y + 2, 12, 1, '#ecc488');
      R(g, X + 2, Y + 9, 1, 3, C.mt3); R(g, X + 13, Y + 9, 1, 3, C.mt3);
      const v = (o.v || 0) % 4;
      if (v === 0) { R(g, X + 4, Y + 3, 5, 4, '#3878e0'); R(g, X + 4, Y + 3, 1, 4, '#2a5aa0'); }
      else if (v === 1) { L(g, X + 4, Y + 6, X + 10, Y + 3, '#f8d030'); P(g, X + 10, Y + 3, '#f8a0a0'); }
      else if (v === 2) { OE(g, X + 9, Y + 5, 2, 1, '#e04848'); P(g, X + 9, Y + 3, C.lf1); R(g, X + 3, Y + 4, 3, 3, '#f8f8f0'); }
      else { R(g, X + 3, Y + 3, 9, 4, '#f8f8f0'); R(g, X + 7, Y + 3, 1, 4, '#c8c0b0'); R(g, X + 4, Y + 4, 2, 1, '#8888a0'); }
    },
    tdesk(g, o, X, Y) {
      box(g, X + 1, Y + 1, 30, 14, C.wd1); R(g, X + 2, Y + 2, 28, 4, '#c89058'); R(g, X + 2, Y + 2, 28, 1, C.wdHi);
      R(g, X + 2, Y + 6, 28, 1, C.wd3); box(g, X + 3, Y + 8, 10, 6, C.wd2, C.wd3); box(g, X + 19, Y + 8, 10, 6, C.wd2, C.wd3);
      P(g, X + 8, Y + 10, C.gold); P(g, X + 24, Y + 10, C.gold);
      if (o.v === 1) { R(g, X + 4, Y + 2, 8, 3, '#f8f8f0'); R(g, X + 5, Y + 3, 6, 1, '#c8c0b0'); R(g, X + 20, Y - 2, 3, 6, '#3a3a44'); R(g, X + 19, Y + 3, 6, 1, '#3a3a44'); P(g, X + 21, Y - 3, C.mt1); }
      else {
        OE(g, X + 6, Y + 2, 2, 2, '#e04848'); P(g, X + 6, Y - 1, C.lf1); P(g, X + 5, Y + 1, '#f08080');
        R(g, X + 14, Y + 1, 9, 2, '#3878e0'); R(g, X + 15, Y - 1, 8, 2, '#48a858'); R(g, X + 14, Y - 3, 9, 2, '#e8b830');
        R(g, X + 26, Y - 1, 3, 4, '#a85a3a'); P(g, X + 26, Y - 2, '#f8d030'); P(g, X + 28, Y - 3, '#3878e0');
      }
    },
    shelf(g, o, X, Y, f, w) {
      const Wp = w * 16;
      if (o.v === 'snacks' || o.v === 'meds') {               // a shop shelf (snacks) or a medicine cabinet
        const snacks = o.v === 'snacks';
        const cols = snacks ? ['#e04848', '#f0c030', '#3878e0', '#48a858', '#f08030', '#e868a8'] : ['#f4f4f4', '#a8d8f0', '#f8b0c8', '#c8f0c8'];
        box(g, X, Y - 15, Wp, 31, snacks ? '#aeb6c2' : '#e8ecf0'); R(g, X + 1, Y - 14, Wp - 2, 1, '#ffffff');
        for (let r = 0; r < 3; r++) {
          const sy = Y - 12 + r * 9;
          R(g, X + 2, sy, Wp - 4, 7, snacks ? '#e8e2d4' : '#f8f8f4');
          for (let bx = X + 3; bx < X + Wp - 5; bx += 5) {
            const col = cols[(H(bx, sy, 3) * cols.length) | 0], bh = 4 + (H(bx, sy, 2) * 3 | 0);
            R(g, bx, sy + 7 - bh, 4, bh, col); R(g, bx, sy + 7 - bh, 4, 1, shade(col, 1.3)); P(g, bx + 1, sy + 9 - bh, '#ffffff');
          }
          R(g, X + 1, sy + 7, Wp - 2, 2, snacks ? '#c8ccd4' : '#d8dce2');
        }
        if (!snacks) { R(g, X + (Wp >> 1) - 1, Y - 13, 2, 6, '#e04848'); R(g, X + (Wp >> 1) - 3, Y - 11, 6, 2, '#e04848'); }
        return;
      }
      box(g, X, Y - 15, Wp, 31, C.wd2); R(g, X + 1, Y - 14, Wp - 2, 1, C.wdHi);
      for (let s = 0; s < 3; s++) {
        const sy = Y - 12 + s * 9;
        R(g, X + 2, sy, Wp - 4, 7, '#4a2e18');
        let bx = X + 2, k = 0;
        while (bx < X + Wp - 3) {
          const hb = H(bx, sy, 1), bw = 2 + (hb * 2 | 0), bh = 4 + (H(bx, sy, 2) * 4 | 0);
          const col = BOOKS[(H(bx, sy, 3) * BOOKS.length) | 0];
          const ww = Math.min(bw, X + Wp - 2 - bx);
          if (H(bx, sy, 5) < 0.1 && k > 0) { R(g, bx, sy + 7 - 5, ww + 1, 5, col); bx += ww + 2; k++; continue; }
          R(g, bx, sy + 7 - bh, ww, bh, col); P(g, bx, sy + 7 - bh, shade(col, 1.35));
          if (ww > 2) P(g, bx + 1, sy + 5, shade(col, 0.7));
          bx += ww; k++;
          if (H(bx, sy, 4) < 0.12) bx += 2;
        }
        R(g, X + 1, sy + 7, Wp - 2, 2, C.wd1);
      }
    },
    globe(g, o, X, Y) {
      R(g, X + 5, Y + 13, 6, 2, C.wd3); R(g, X + 7, Y + 10, 2, 3, C.wd2);
      OE(g, X + 8, Y + 6, 5, 5, '#4a8ae0'); E(g, X + 6, Y + 4, 2, 2, C.lf1); E(g, X + 10, Y + 7, 2, 3, C.lf1); P(g, X + 5, Y + 3, '#a8d0ff');
      ring(g, X + 8, Y + 6, 6, 6, C.gold, -Math.PI * 0.8, Math.PI * 0.2);
    },
    plant(g, o, X, Y) {
      E(g, X + 8, Y + 15, 5, 1, 'rgba(0,0,0,0.2)');
      box(g, X + 4, Y + 9, 8, 6, '#c86a3a'); R(g, X + 3, Y + 8, 10, 2, '#d8804a'); R(g, X + 5, Y + 10, 1, 4, '#e09060');
      for (const [dx, dy, rx, ry] of [[-3, 3, 3, 2], [3, 3, 3, 2], [0, 1, 2, 4], [-2, -1, 2, 2], [2, -1, 2, 2]]) OE(g, X + 8 + dx, Y + 4 + dy, rx, ry, C.lf1, C.lf3);
      P(g, X + 7, Y + 2, C.lfHi); P(g, X + 4, Y + 6, C.lfHi); P(g, X + 10, Y + 5, C.lfHi);
    },
    labtable(g, o, X, Y) {
      box(g, X + 1, Y + 3, 30, 7, '#3a3a44'); R(g, X + 2, Y + 4, 28, 1, '#5a5a66');
      R(g, X + 2, Y + 10, 28, 5, '#d8d0c0'); R(g, X + 1, Y + 10, 1, 6, C.out); R(g, X + 30, Y + 10, 1, 6, C.out); R(g, X + 1, Y + 15, 30, 1, C.out);
      R(g, X + 16, Y + 10, 1, 5, '#a8a090'); P(g, X + 14, Y + 12, C.mt3); P(g, X + 18, Y + 12, C.mt3);
      const v = (o.v || 0) % 4;
      if (v === 0 || v === 2) { R(g, X + 5, Y + 1, 4, 5, '#e8f4fa'); R(g, X + 5, Y + 3, 4, 3, v ? '#f070b0' : '#60d070'); R(g, X + 6, Y - 1, 2, 2, '#e8f4fa'); }
      if (v === 1 || v === 2) { R(g, X + 20, Y - 2, 2, 7, '#3a3a44'); R(g, X + 18, Y + 4, 6, 1, '#3a3a44'); R(g, X + 21, Y - 3, 3, 2, '#5a5a66'); }
      if (v === 3 || v === 0) { R(g, X + 22, Y + 2, 7, 3, C.wd2); for (let i = 0; i < 3; i++) { R(g, X + 23 + i * 2, Y - 1, 1, 4, ['#f8d030', '#48a0f0', '#f06060'][i]); } }
      if (v === 1) { E(g, X + 8, Y + 4, 3, 2, '#c8e8f8'); R(g, X + 7, Y + 3, 3, 1, '#80c0f0'); }
    },
    skeleton(g, o, X, Y) {
      R(g, X + 4, Y + 13, 8, 2, C.mt3); R(g, X + 7, Y - 10, 2, 23, C.mt3);
      const b = '#f4f0e4', d = '#b8b0a0';
      OE(g, X + 8, Y - 11, 3, 3, b, d); P(g, X + 7, Y - 11, C.out); P(g, X + 9, Y - 11, C.out); R(g, X + 7, Y - 9, 3, 1, d);
      R(g, X + 7, Y - 7, 2, 10, b);
      for (let i = 0; i < 4; i++) R(g, X + 5, Y - 6 + i * 2, 6, 1, b);
      L(g, X + 5, Y - 6, X + 3, Y + 1, b); L(g, X + 11, Y - 6, X + 13, Y + 1, b);
      R(g, X + 5, Y + 3, 6, 2, b); L(g, X + 6, Y + 5, X + 5, Y + 12, b); L(g, X + 10, Y + 5, X + 11, Y + 12, b);
    },
    aquarium(g, o, X, Y, f) {
      R(g, X + 2, Y + 11, 28, 5, C.wd2); R(g, X + 2, Y + 11, 28, 1, C.wdHi);
      box(g, X + 1, Y, 30, 12, '#5ab4e8', '#2a4a6a'); R(g, X + 2, Y + 1, 28, 2, '#8ad0f8');
      R(g, X + 2, Y + 9, 28, 2, '#e8d8a0');
      for (const sx of [5, 12, 25]) { L(g, X + sx, Y + 10, X + sx + 1, Y + 5, C.lf1); L(g, X + sx + 1, Y + 10, X + sx, Y + 6, C.lf2); }
      const fx = X + (f ? 17 : 14); R(g, fx, Y + 5, 4, 2, '#f08020'); P(g, fx + 4, Y + 5, '#f08020'); P(g, fx + 4, Y + 6, '#f08020'); P(g, fx, Y + 5, C.out);
      P(g, X + 22, Y + 3 + f, '#e8f8ff'); P(g, X + 23, Y + 6 - f, '#e8f8ff');
    },
    rtable(g, o, X, Y) {
      for (const [cx, cy] of [[8, 1], [32, 1], [8, 24], [32, 24]]) { box(g, X + cx, Y + cy, 9, 7, '#8a5a30'); R(g, X + cx + 1, Y + cy + 1, 7, 2, C.wdHi); }
      box(g, X + 2, Y + 8, 44, 15, C.wd1); R(g, X + 3, Y + 9, 42, 1, C.wdHi); R(g, X + 3, Y + 21, 42, 1, C.wd2);
      R(g, X + 21, Y + 13, 2, 6, C.gold); R(g, X + 18, Y + 10, 8, 4, '#2a8a4a'); R(g, X + 18, Y + 10, 8, 1, '#5ac07a'); R(g, X + 19, Y + 14, 6, 1, '#fff6c0');
      R(g, X + 6, Y + 12, 10, 6, '#f8f8f0'); R(g, X + 11, Y + 12, 1, 6, '#c8c0b0'); R(g, X + 7, Y + 14, 3, 1, '#9090a0'); R(g, X + 13, Y + 14, 2, 1, '#9090a0');
      R(g, X + 32, Y + 11, 9, 3, '#e04848'); R(g, X + 33, Y + 14, 8, 3, '#3878e0'); R(g, X + 32, Y + 17, 9, 2, '#e8b830');
    },
    computers(g, o, X, Y, f, w) {
      const Wp = w * 16;
      box(g, X, Y + 6, Wp, 10, C.wd1); R(g, X + 1, Y + 7, Wp - 2, 1, C.wdHi);
      for (let i = 0; i < w; i++) {
        const x = X + i * 16;
        box(g, x + 2, Y - 3, 12, 10, '#e8e0d0'); R(g, x + 4, Y - 1, 8, 6, '#2a5aa0');
        R(g, x + 5, Y, 4, 1, '#80f0a0'); R(g, x + 5, Y + 2, 6, 1, '#80f0a0'); R(g, x + 6, Y + 7, 4, 1, '#c8c0b0');
        R(g, x + 3, Y + 9, 10, 3, '#d8d0c0'); R(g, x + 4, Y + 10, 8, 1, '#a8a090');
      }
    },
    counter(g, o, X, Y, f, w) {
      const Wp = w * 16;
      box(g, X, Y + 2, Wp, 14, C.wd1); R(g, X + 1, Y + 3, Wp - 2, 4, '#d8a868'); R(g, X + 1, Y + 3, Wp - 2, 1, '#ecc488'); R(g, X + 1, Y + 7, Wp - 2, 1, C.wd3);
      for (let xx = 8; xx < Wp; xx += 16) R(g, X + xx, Y + 8, 1, 7, C.wd2);
      if (o.v === 'register') {
        box(g, X + Wp - 20, Y - 6, 15, 11, '#3a4050'); R(g, X + Wp - 18, Y - 4, 11, 3, '#80f0a0'); R(g, X + Wp - 18, Y + 1, 11, 2, '#9aa2ae');
        for (let i = 0; i < 4; i++) { box(g, X + 4 + i * 5, Y - 2, 4, 5, ['#e04848', '#f0c030', '#3878e0', '#48a858'][i]); }   // candy by the till
        return;
      }
      OE(g, X + 8, Y + 4, 2, 1, C.gold); P(g, X + 8, Y + 2, C.goldD);
      R(g, X + 18, Y + 1, 10, 2, '#3878e0'); R(g, X + 19, Y - 1, 8, 2, '#e04848');
      box(g, X + Wp - 16, Y - 4, 12, 9, '#e8e0d0'); R(g, X + Wp - 14, Y - 2, 8, 5, '#2a5aa0'); R(g, X + Wp - 13, Y - 1, 4, 1, '#80f0a0');
      box(g, X + 32, Y + 9, 12, 4, '#5a3418'); R(g, X + 33, Y + 3, 8, 3, '#f8f8f0'); R(g, X + 34, Y + 4, 6, 1, '#a8a090');
    },
    servecounter(g, o, X, Y, f, w) {
      const Wp = w * 16;
      box(g, X, Y + 3, Wp, 13, C.mt1); R(g, X + 1, Y + 4, Wp - 2, 4, C.mtHi); R(g, X + 1, Y + 8, Wp - 2, 1, C.mt3);
      for (let xx = 6; xx < Wp; xx += 6) R(g, X + xx, Y + 9, 1, 6, C.mt2);
      R(g, X + 1, Y, Wp - 2, 1, '#c8eaf6'); for (let xx = 8; xx < Wp; xx += 32) R(g, X + xx, Y, 1, 4, C.mt2);
      for (let i = 0; i < w; i++) {
        const x = X + i * 16 + 2, y = Y + 3, k = i % 5;
        R(g, x, y, 12, 5, '#a8b0bc');
        if (k === 0) { for (let j = 0; j < 3; j++) { R(g, x + 1 + j * 4, y + 1, 3, 3, '#f8c040'); P(g, x + 2 + j * 4, y + 2, '#d83a2a'); } }
        else if (k === 1) { R(g, x + 1, y + 1, 10, 3, '#58b048'); P(g, x + 3, y + 2, '#e04848'); P(g, x + 7, y + 1, '#e04848'); P(g, x + 9, y + 3, '#f8f070'); }
        else if (k === 2) { OE(g, x + 3, y + 2, 1, 1, '#e04848'); OE(g, x + 7, y + 2, 1, 1, '#48a848'); R(g, x + 9, y + 1, 3, 2, '#f8e040'); }
        else if (k === 3) { for (let j = 0; j < 3; j++) { R(g, x + 1 + j * 4, y, 3, 4, '#f8f8f8'); R(g, x + 1 + j * 4, y + 2, 3, 1, '#3878e0'); } }
        else { R(g, x + 1, y + 1, 10, 3, '#f0a040'); P(g, x + 3, y + 2, '#c83a2a'); P(g, x + 6, y + 1, '#c83a2a'); P(g, x + 9, y + 2, '#c83a2a'); }
      }
    },
    stove(g, o, X, Y, f) {
      box(g, X + 1, Y + 1, 30, 14, '#e8e8ec'); R(g, X + 2, Y + 2, 28, 5, '#c8c8d0');
      ring(g, X + 8, Y + 4, 3, 1, C.out); ring(g, X + 24, Y + 4, 3, 1, C.out);
      box(g, X + 3, Y + 8, 26, 6, '#d8d8e0', C.mt3); R(g, X + 5, Y + 10, 22, 1, C.mt3);
      box(g, X + 19, Y - 2, 10, 7, '#a8b0bc'); R(g, X + 20, Y - 2, 8, 2, '#d84a3a');
      P(g, X + 22, Y - 4 - f, '#ffffff'); P(g, X + 25, Y - 5 + f, '#ffffff'); P(g, X + 23, Y - 7 + f, '#f0f0f0');
    },
    fridge(g, o, X, Y) {
      if (o.v === 'drinks') {
        box(g, X + 1, Y - 14, 14, 29, '#d8dce2'); R(g, X + 2, Y - 13, 12, 2, '#2f7a4a');
        R(g, X + 3, Y - 10, 10, 22, '#bfe4f4');
        const cols = ['#e04848', '#f0c030', '#3878e0', '#48a858', '#f08030', '#f4f4f4'];
        for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const c = cols[(r * 3 + k + (o.x | 0)) % cols.length]; R(g, X + 4 + k * 3, Y - 9 + r * 5, 2, 4, c); P(g, X + 4 + k * 3, Y - 9 + r * 5, '#ffffff'); }
        for (let r = 1; r < 4; r++) R(g, X + 3, Y - 10 + r * 5, 10, 1, '#9aa2ae');
        R(g, X + 12, Y - 4, 1, 6, C.mt3);
        return;
      }
      box(g, X + 1, Y - 14, 14, 29, '#e8ecf0'); R(g, X + 2, Y - 13, 2, 27, '#ffffff'); R(g, X + 1, Y - 3, 14, 1, C.mt3);
      R(g, X + 12, Y - 11, 1, 6, C.mt3); R(g, X + 12, Y, 1, 8, C.mt3);
      P(g, X + 6, Y - 10, '#e04848'); P(g, X + 9, Y - 8, '#3878e0'); R(g, X + 5, Y + 2, 4, 5, '#f8f8a0');
    },
    lunchtable(g, o, X, Y) {
      const acc = ['#e86a6a', '#5a9ad8', '#f0b840', '#58b878'][(o.v || 0) % 4];
      R(g, X + 3, Y + 4, 90, 6, C.out); R(g, X + 4, Y + 5, 88, 3, acc); R(g, X + 4, Y + 5, 88, 1, shade(acc, 1.3));
      R(g, X + 8, Y + 10, 2, 3, C.mt3); R(g, X + 86, Y + 10, 2, 3, C.mt3);
      box(g, X + 1, Y + 14, 94, 18, '#f0ece2'); R(g, X + 2, Y + 15, 92, 1, '#ffffff'); R(g, X + 2, Y + 30, 92, 1, '#c8c0b0');
      for (let i = 0; i < 4; i++) {
        const tx = X + 6 + i * 22, ty = Y + 17 + (i % 2) * 2;
        box(g, tx, ty, 14, 9, '#b8c0cc', '#8a92a0');
        R(g, tx + 2, ty + 2, 4, 3, ['#f8c040', '#58b048', '#f0a040', '#e04848'][(i + (o.v || 0)) % 4]);
        R(g, tx + 8, ty + 2, 3, 4, '#f8f8f8'); R(g, tx + 8, ty + 4, 3, 1, '#3878e0');
        OE(g, tx + 4, ty + 6, 1, 1, i % 2 ? '#e04848' : '#f8e040');
      }
      R(g, X + 8, Y + 32, 2, 4, C.mt3); R(g, X + 86, Y + 32, 2, 4, C.mt3);
      R(g, X + 3, Y + 36, 90, 6, C.out); R(g, X + 4, Y + 37, 88, 3, acc); R(g, X + 4, Y + 37, 88, 1, shade(acc, 1.3));
      R(g, X + 8, Y + 42, 2, 4, C.mt3); R(g, X + 86, Y + 42, 2, 4, C.mt3);
    },
    bins(g, o, X, Y) {
      box(g, X + 2, Y + 3, 12, 12, '#8a92a0'); R(g, X + 3, Y + 2, 10, 2, '#a8b0bc'); R(g, X + 5, Y + 6, 6, 1, C.out);
      box(g, X + 18, Y + 3, 12, 12, '#3878e0'); R(g, X + 19, Y + 2, 10, 2, '#68a0f0'); R(g, X + 21, Y + 6, 6, 1, C.out);
      P(g, X + 24, Y + 9, '#fff'); P(g, X + 23, Y + 11, '#fff'); P(g, X + 25, Y + 11, '#fff');
    },
    gbleachers(g, o, X, Y, f, w) {
      const Wp = w * 16;
      R(g, X, Y, Wp, 32, '#5a3a20');
      for (let i = 0; i < 3; i++) {
        const y = Y + 1 + i * 10;
        R(g, X + 1, y, Wp - 2, 6, C.wdHi); R(g, X + 1, y, Wp - 2, 1, '#f0c080'); R(g, X + 1, y + 5, Wp - 2, 1, C.wd2);
        R(g, X + 1, y + 6, Wp - 2, 4, '#7a4c28');
      }
      R(g, X, Y, 1, 32, C.out); R(g, X + Wp - 1, Y, 1, 32, C.out); R(g, X, Y + 31, Wp, 1, C.out);
    },
    ballrack(g, o, X, Y) {
      box(g, X + 1, Y + 8, 30, 3, C.mt2); R(g, X + 2, Y + 11, 2, 4, C.mt3); R(g, X + 28, Y + 11, 2, 4, C.mt3);
      [[6, '#e8823a'], [13, '#e8823a'], [20, '#f4f4f4'], [27, '#e8823a']].forEach(([bx, c]) => { OE(g, X + bx, Y + 5, 3, 3, c); R(g, X + bx - 3, Y + 5, 6, 1, c === '#f4f4f4' ? '#3878e0' : '#7a3a10'); P(g, X + bx - 1, Y + 3, '#ffffff'); });
    },
    mats(g, o, X, Y) {
      for (let i = 0; i < 3; i++) { const y = Y + 9 - i * 3; box(g, X + 1 + i, y, 30 - i * 2, 6, i === 2 ? '#5a8ae0' : '#3a6ac0'); R(g, X + 2 + i, y + 1, 28 - i * 2, 1, '#8ab0f0'); }
    },
    bed(g, o, X, Y) {                                       // 1x2, pillow at the top
      const cols = ['#5a8ad0', '#e06a6a', '#58b878', '#f0b840', '#9a6ac8', '#40b0b0'];
      const c = o.v === 'white' ? '#e4ecf2' : cols[(o.v | 0) % cols.length];
      R(g, X + 2, Y + 30, 13, 2, 'rgba(0,0,0,0.2)');
      box(g, X + 1, Y + 1, 14, 30, C.wd2);
      R(g, X + 2, Y + 2, 12, 27, '#f4f0e6');
      box(g, X + 3, Y + 3, 10, 6, '#ffffff', '#c8c4bc');
      R(g, X + 2, Y + 11, 12, 18, c); R(g, X + 2, Y + 11, 12, 2, shade(c, 1.25)); R(g, X + 2, Y + 19, 12, 1, shade(c, 0.85));
      R(g, X + 1, Y + 29, 14, 2, C.wd3);
    },
    wardrobe(g, o, X, Y) {
      R(g, X + 2, Y + 14, 13, 2, 'rgba(0,0,0,0.2)');
      box(g, X + 1, Y - 14, 14, 29, C.wd1); R(g, X + 2, Y - 13, 12, 1, C.wdHi);
      R(g, X + 8, Y - 12, 1, 25, C.wd3); P(g, X + 6, Y - 1, C.gold); P(g, X + 10, Y - 1, C.gold);
      R(g, X + 2, Y + 12, 12, 2, C.wd2);
    },
    washer(g, o, X, Y) {
      box(g, X + 1, Y - 2, 14, 17, '#f0f2f4', '#5a6270'); R(g, X + 2, Y - 1, 12, 3, '#d8dce2');
      P(g, X + 3, Y, '#58c878'); R(g, X + 9, Y, 4, 1, '#9aa2ae');
      OE(g, X + 8, Y + 8, 4, 4, '#8ac4e8', '#5a6270'); E(g, X + 7, Y + 7, 2, 2, '#c8e8f8');
      if ((o.v | 0) % 3 === 0) { P(g, X + 9, Y + 9, '#e06a6a'); P(g, X + 7, Y + 10, '#5a8ad0'); }
    },
    sofa(g, o, X, Y, f, w) {
      const c = ['#c85a5a', '#5a7ac8', '#58a878', '#d8a040'][(o.v | 0) % 4], Wp = w * 16;
      R(g, X + 2, Y + 14, Wp - 4, 2, 'rgba(0,0,0,0.2)');
      box(g, X + 1, Y + 1, Wp - 2, 8, shade(c, 0.8));
      box(g, X + 1, Y + 7, Wp - 2, 8, c); R(g, X + 2, Y + 8, Wp - 4, 1, shade(c, 1.3));
      for (let xx = 16; xx < Wp - 2; xx += 16) R(g, X + xx, Y + 8, 1, 6, shade(c, 0.75));
      box(g, X, Y + 3, 4, 12, shade(c, 0.85)); box(g, X + Wp - 4, Y + 3, 4, 12, shade(c, 0.85));
    },
    tv(g, o, X, Y) {                                         // on the wall
      box(g, X + 3, Y + 6, 26, 17, '#1c1c28'); R(g, X + 5, Y + 8, 22, 13, '#3a6ab0'); R(g, X + 5, Y + 8, 22, 4, '#6a9ae0');
      R(g, X + 8, Y + 16, 6, 3, '#f0c838'); R(g, X + 16, Y + 14, 8, 5, '#58c878'); R(g, X + 14, Y + 23, 4, 3, '#3a3a44');
    },
    seats(g, o, X, Y, f, w) {                               // a row of folding seats
      const Wp = w * 16;
      R(g, X, Y + 13, Wp, 2, 'rgba(0,0,0,0.25)');
      for (let i = 0; i < w * 2; i++) {
        const sx = X + i * 8;
        box(g, sx + 1, Y + 1, 7, 6, '#a83a3a'); R(g, sx + 2, Y + 2, 5, 1, '#d06060');
        box(g, sx + 1, Y + 6, 7, 7, '#c84848'); R(g, sx + 2, Y + 7, 5, 1, '#e87878');
        R(g, sx, Y + 2, 1, 11, '#5a5a66');
      }
      R(g, X + Wp - 1, Y + 2, 1, 11, '#5a5a66');
    },
    curtain(g, o, X, Y, f, w) {                             // red stage curtains on the wall
      const Wp = w * 16;
      R(g, X, Y, Wp, 32, '#8a1e2a');
      for (let xx = 0; xx < Wp; xx += 6) { R(g, X + xx, Y, 3, 32, '#a8283a'); R(g, X + xx + 3, Y, 1, 32, '#6a1420'); }
      R(g, X, Y, Wp, 4, '#c8a040'); R(g, X, Y + 4, Wp, 1, '#8a6a20');
      for (let xx = 2; xx < Wp; xx += 4) P(g, X + xx, Y + 5, '#e8c860');
      R(g, X, Y + 29, Wp, 3, '#6a1420');
    },
    podium(g, o, X, Y) {
      R(g, X + 3, Y + 14, 10, 2, 'rgba(0,0,0,0.25)');
      box(g, X + 2, Y + 2, 12, 13, C.wd1); R(g, X + 3, Y + 3, 10, 2, C.wdHi); R(g, X + 3, Y + 7, 10, 1, C.wd3);
      box(g, X + 5, Y + 8, 6, 4, '#2f5a8a'); P(g, X + 7, Y + 9, C.gold);
      R(g, X + 7, Y - 5, 1, 7, '#3a3a44'); OE(g, X + 7, Y - 6, 1, 1, '#2a2a30');
    },
    stagefront(g, o, X, Y, f, w) {                          // the front edge of the stage, with footlights
      const Wp = w * 16;
      R(g, X, Y + 10, Wp, 6, '#6a4422'); R(g, X, Y + 10, Wp, 1, '#d8a868');
      for (let xx = 8; xx < Wp; xx += 16) R(g, X + xx, Y + 11, 1, 5, '#4a2e16');
      for (let xx = 4; xx < Wp; xx += 32) R(g, X + xx, Y + 12, 2, 2, '#fff2a8');
    },
    gymlines(g, o, X, Y, f, w, h) {
      const Wp = w * 16, Hp = h * 16, c = '#2a4a8a', cx = X + (Wp >> 1), cy = Y + (Hp >> 1);
      for (const side of [0, 1]) {
        const kx = side ? X + Wp - 40 : X;
        R(g, kx, cy - 16, 40, 32, '#4a88d0'); R(g, kx, cy - 16, 40, 1, c); R(g, kx, cy + 16, 40, 1, c); R(g, side ? kx : kx + 39, cy - 16, 1, 33, c);
        const fx = side ? kx : kx + 40;
        ring(g, fx, cy, 12, 12, c, side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2);
        const hx = side ? X + Wp - 8 : X + 8;
        ring(g, hx, cy, 70, 62, c, side ? Math.PI * 0.6 : -Math.PI * 0.4, side ? Math.PI * 1.4 : Math.PI * 0.4);
      }
      R(g, X, Y, Wp, 1, c); R(g, X, Y + Hp - 1, Wp, 1, c); R(g, X, Y, 1, Hp, c); R(g, X + Wp - 1, Y, 1, Hp, c);
      R(g, cx, Y, 1, Hp, c);
      OE(g, cx, cy, 16, 16, '#3a9a5a', c); E(g, cx, cy, 13, 13, '#48b06a');
      TX(g, 'B', cx - 3, cy - 5, '#f8f0c0', 2);
    }
  };

  // ------------------------------------------------------------------ layer building
  // signs drawn while building a map's layers are listed in m.signs (map pixels); other languages paint
  // their translation over them, since the pixel font only has English letters
  let signOut = null;
  function noteSign(x, y, w, h, text, bg, fg) { if (signOut && text) signOut.push({ x, y, w, h, text, bg, fg }); }
  function drawObj(g, o, f, m) {
    const fn = ART[o.type];
    if (!fn) return;
    const d = W.dims(o);
    fn(g, o, o.x * TS, o.y * TS, f, d.w, d.h, m);
  }
  function buildLayers(m) {
    const Wp = m.w * TS, Hp = m.h * TS;
    const decals = [], solids = [], tops = [];
    for (const o of m.objects) {
      const d = W.def(o);
      if (d.topOnly) tops.push(o);
      else if (d.decal) decals.push(o);
      else solids.push(o);
    }
    const bottom = o => o.y + W.dims(o).h;
    solids.sort((a, b) => bottom(a) - bottom(b) || a.x - b.x);
    // overhangs in depth order, then signs/arches that hang in front of everything
    const topList = solids.filter(o => W.dims(o).ext > 0).sort((a, b) => bottom(a) - bottom(b) || a.x - b.x).concat(tops);
    const base = [], top = [];
    m.signs = [];
    for (let f = 0; f < 2; f++) {
      const b = mk(Wp, Hp), gb = b.getContext('2d');
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) ground(gb, m, x, y, f);
      signOut = f === 0 ? m.signs : null;
      for (const o of decals) drawObj(gb, o, f, m);
      for (const o of solids) drawObj(gb, o, f, m);
      signOut = null;
      const t = mk(Wp, Hp), gt = t.getContext('2d');
      for (const o of topList) {
        if (W.def(o).topOnly) { drawObj(gt, o, f, m); continue; }
        const d = W.dims(o);
        gt.save();
        gt.beginPath();
        gt.rect(o.x * TS - 32, (o.y - d.ext) * TS, d.w * TS + 64, d.ext * TS);
        gt.clip();
        drawObj(gt, o, f, m);
        gt.restore();
      }
      base.push(b); top.push(t);
    }
    return { base, top };
  }

  // ------------------------------------------------------------------ character sprites
  const PALETTE = {
    skin: ['#f8d0b0', '#e8b088', '#c88858', '#8c5a38'],
    hair: ['#583828', '#202028', '#e8c050', '#c84828', '#3858c8', '#e868a8', '#f0f0f0', '#58a848'],
    hs: ['short', 'long', 'cap'],
    shirt: ['#e04848', '#3878e0', '#38a858', '#f0c030', '#9050c8', '#f08030', '#f4f4f4', '#40c0c0'],
    bag: ['#d84040', '#4060d0', '#40a040', '#e8a020', '#a050c0', '#303038']
  };
  const BASE = {
    down: [
      '....oooooooo....', '...ohhhhhhhho...', '..ohhhhhhhhhho..', '..ohhhhhhhhhho..',
      '..ohssssssssho..', '..ossessssesso..', '..ossessssesso..', '...osssssssso...',
      '....oossssoo....', '...otttwwttto...', '..otkttttttkto..', '..oskttttttkso..',
      '...oTTTTTTTTo...', '...oppppppppo...', '...oppo..oppo...', '...oooo..oooo...'
    ],
    up: [
      '....oooooooo....', '...ohhhhhhhho...', '..ohhhhhhhhhho..', '..ohhhhhhhhhho..',
      '..ohhhhhhhhhho..', '..ohhhhhhhhhho..', '..ohhhhhhhhhho..', '...ohhhhhhhho...',
      '....oossssoo....', '...otkkkkkkto...', '..otkkkkkkkkto..', '..oskkkkkkkkso..',
      '...oTkkkkkkTo...', '...oppppppppo...', '...oppo..oppo...', '...oooo..oooo...'
    ],
    left: [
      '.....oooooo.....', '....ohhhhhhoo...', '...ohhhhhhhhho..', '...ohhhhhhhhhho.',
      '..ohsshhhhhhhho.', '..osesshhhhhhho.', '..osesssshhhhho.', '...ossssssshho..',
      '.....ossssoo....', '....ottttttko...', '....otttttkkko..', '....osttttkkko..',
      '.....oTTTTTko...', '.....oppppppo...', '......opppo.....', '......ooooo.....'
    ]
  };
  const WALK = {
    down: [{ 14: '...oppo..oooo...', 15: '...oooo.........' }, { 14: '...oooo..oppo...', 15: '.........oooo...' }],
    up: [{ 14: '...oppo..oooo...', 15: '...oooo.........' }, { 14: '...oooo..oppo...', 15: '.........oooo...' }],
    left: [{ 14: '....oppo.oppo...', 15: '...oooo...oooo..' }, { 14: '.....oppoppo....', 15: '.....ooo.ooo....' }]
  };
  const LONG = {
    down: { 5: '..ohsessssesho..', 6: '..ohsessssesho..', 7: '..ohssssssssho..', 8: '..ohhossssohho..', 9: '..ohtttwwtttho..' },
    up: { 7: '..ohhhhhhhhhho..', 8: '..ohhhhhhhhhho..', 9: '..ohhkkkkkkhho..' },
    left: { 7: '...osssssshhho..', 8: '.....osssshhho..', 9: '....otttttthho..' }
  };
  const rep = (s, n) => s.repeat(n);
  const CAP = {
    down: { 1: '...o' + rep('c', 8) + 'o...', 2: '..o' + rep('c', 10) + 'o..', 3: '..o' + rep('C', 10) + 'o..', 4: '.o' + rep('C', 12) + 'o.' },
    up: { 1: '...o' + rep('c', 8) + 'o...', 2: '..o' + rep('c', 10) + 'o..', 3: '..o' + rep('C', 10) + 'o..' },
    left: { 1: '....o' + rep('c', 6) + 'oo...', 2: '...o' + rep('c', 9) + 'o..', 3: '.oCCCC' + rep('c', 8) + 'o.' }
  };
  const GLASSES = { down: { 5: '..osgeggggegso..' }, left: { 5: '..ogegshhhhhhho.' } };
  const SHADES = { down: { 5: '..osggggggggso..' }, left: { 5: '..ogggshhhhhhho.' } };

  // ------------------------------------------------------------------ clothes (the phone's NET shop)
  // index 0 of each list is "nothing". Tops recolour the shirt and add a few marks ([row, col, key] per
  // direction; 'right' is the mirror of 'left'). Hats replace the top rows of the head like the cap does.
  // Keys: x / y accents, a / A / b hat colours, q / Q the scarf, d / D a skirt, j jewellery.
  // Dresses have skirt: a colour (short and flared, bare legs below) and long: true for a long fitted dress.
  // lady: true items are listed under LADIES in the NET app.
  const STRAW_ROWS = { down: { 1: '...oaaaaaaaao...', 2: '...obbbbbbbbo...', 3: 'oAAAAAAAAAAAAAAo' },
    up: { 1: '...oaaaaaaaao...', 2: '...obbbbbbbbo...', 3: 'oAAAAAAAAAAAAAAo' },
    left: { 1: '....oaaaaaaoo...', 2: '....obbbbbbbo...', 3: 'oAAAAAAAAAAAAAAo' } };
  const CLOTHES = {
    top: [null,
      { id: 'uniform', name: 'School Uniform', price: 60, main: '#f4f4f4', shade: '#c8ccd8', x: '#2a3a78',
        marks: { down: [[10, 7, 'x'], [10, 8, 'x'], [11, 7, 'x'], [11, 8, 'x']], left: [[10, 5, 'x']] } },
      { id: 'raincoat', name: 'Raincoat', price: 70, main: '#f0d020', shade: '#c8a810', x: '#3a3a3a',
        marks: { down: [[10, 7, 'x'], [12, 7, 'x']], up: [[8, 6, 't'], [8, 7, 't'], [8, 8, 't'], [8, 9, 't']] } },
      { id: 'hoodie', name: 'Hoodie', price: 80, main: '#8a8f9a', shade: '#6a6e78', x: '#f4f4f4',
        marks: { down: [[10, 6, 'x'], [10, 9, 'x'], [11, 6, 'x'], [11, 9, 'x']], up: [[8, 6, 't'], [8, 7, 't'], [8, 8, 't'], [8, 9, 't']] } },
      { id: 'track', name: 'Track Jacket', price: 90, main: '#2a5ac8', shade: '#1e4090', x: '#f4f4f4',
        marks: { down: [[10, 3, 'x'], [10, 12, 'x'], [10, 8, 'x'], [11, 8, 'x']], left: [[9, 6, 'x'], [10, 6, 'x']] } },
      { id: 'jersey', name: 'Sports Jersey', price: 100, main: '#d83838', shade: '#a82828', x: '#f4f4f4',
        marks: { down: [[10, 6, 'x'], [10, 7, 'x'], [10, 8, 'x'], [11, 8, 'x'], [12, 7, 'x']] } },
      { id: 'labcoat', name: 'Lab Coat', price: 120, main: '#f8f8f8', shade: '#d0d4dc', x: '#3878e0',
        marks: { down: [[10, 10, 'x'], [13, 4, 'T'], [13, 5, 'T'], [13, 6, 'T'], [13, 9, 'T'], [13, 10, 'T'], [13, 11, 'T']],
          up: [[13, 4, 'T'], [13, 5, 'T'], [13, 6, 'T'], [13, 7, 'T'], [13, 8, 'T'], [13, 9, 'T'], [13, 10, 'T'], [13, 11, 'T']],
          left: [[13, 6, 'T'], [13, 7, 'T'], [13, 10, 'T'], [13, 11, 'T']] } },
      { id: 'varsity', name: 'Varsity Jacket', price: 150, main: '#2f8a4a', shade: '#1f6a36', x: '#f0e6c8', y: '#ffd040',
        marks: { down: [[10, 3, 'x'], [10, 12, 'x'], [9, 4, 'x'], [9, 11, 'x'], [10, 6, 'y'], [11, 6, 'y']], left: [[9, 6, 'x'], [10, 6, 'x']] } },
      // ladies
      { id: 'sundress', name: 'Sundress', price: 90, lady: true, main: '#f8d848', shade: '#d8b030', skirt: '#f8d848', x: '#f8f8f8', y: '#f070a0',
        marks: { down: [[11, 6, 'y'], [13, 4, 'x'], [13, 7, 'y'], [13, 10, 'x']], up: [[13, 5, 'x'], [13, 9, 'y']], left: [[13, 6, 'y'], [13, 9, 'x']] } },
      { id: 'sailor', name: 'Sailor Uniform', price: 110, lady: true, main: '#f8f8f8', shade: '#d8dce8', skirt: '#2a3a78', x: '#2a3a78', y: '#e04848',
        marks: { down: [[9, 4, 'x'], [9, 5, 'x'], [9, 10, 'x'], [9, 11, 'x'], [10, 7, 'y'], [10, 8, 'y'], [13, 4, 'D'], [13, 7, 'D'], [13, 10, 'D']],
          up: [[13, 4, 'D'], [13, 7, 'D'], [13, 10, 'D']], left: [[9, 5, 'x'], [9, 6, 'x'], [10, 5, 'y'], [13, 6, 'D'], [13, 9, 'D']] } },
      { id: 'cardigan', name: 'Cardigan and Skirt', price: 100, lady: true, main: '#f4b8c8', shade: '#d898a8', skirt: '#7a5aa8', x: '#f8f8f8',
        marks: { down: [[10, 8, 'x'], [11, 8, 'x'], [13, 3, 'D'], [13, 6, 'D'], [13, 9, 'D'], [13, 12, 'D']],
          up: [[13, 3, 'D'], [13, 6, 'D'], [13, 9, 'D'], [13, 12, 'D']], left: [[10, 6, 'x'], [13, 6, 'D'], [13, 9, 'D']] } },
      { id: 'qipao', name: 'Qipao', price: 180, lady: true, long: true, main: '#d82838', shade: '#a81828', skirt: '#d82838', x: '#f0c030',
        marks: { down: [[9, 7, 'x'], [9, 8, 'x'], [10, 9, 'x'], [11, 10, 'x'], [13, 6, 'x'], [14, 9, 'D']], up: [[9, 7, 'x'], [9, 8, 'x']],
          left: [[9, 6, 'x'], [10, 6, 'x'], [13, 8, 'x']] } },
      { id: 'party', name: 'Party Dress', price: 160, lady: true, main: '#9050c8', shade: '#6a3898', skirt: '#a868e0', x: '#f8e0ff',
        marks: { down: [[10, 6, 'x'], [12, 9, 'x'], [13, 4, 'x'], [13, 11, 'x'], [13, 7, 'D'], [13, 8, 'D']], up: [[13, 5, 'x'], [13, 10, 'x']],
          left: [[11, 7, 'x'], [13, 6, 'x'], [13, 10, 'x']] } }
    ],
    hat: [null,
      { id: 'beanie', name: 'Beanie', price: 40, a: '#d83838', A: '#a82828',
        rows: { down: { 1: '...oaaaaaaaao...', 2: '..oaaaaaaaaaao..', 3: '..oAAAAAAAAAAo..' },
          up: { 1: '...oaaaaaaaao...', 2: '..oaaaaaaaaaao..', 3: '..oAAAAAAAAAAo..' },
          left: { 1: '....oaaaaaaoo...', 2: '...oaaaaaaaaao..', 3: '...oAAAAAAAAAAo.' } } },
      { id: 'straw', name: 'Straw Hat', price: 60, a: '#e8c870', A: '#c8a050', b: '#c83838', rows: STRAW_ROWS },
      { id: 'gradcap', name: 'Graduation Cap', price: 200, a: '#2a2a3a', A: '#3a3a50', b: '#f0c030',
        rows: { down: { 0: '.oaaaaaaaaaaaao.', 1: 'oAAAAAAAAAAAAAAo', 2: '...oaaaaaaaaob..', 3: '..ohhhhhhhhhhob.' },
          up: { 0: '.oaaaaaaaaaaaao.', 1: 'oAAAAAAAAAAAAAAo', 2: '...oaaaaaaaao...' },
          left: { 0: '.oaaaaaaaaaaaao.', 1: 'oAAAAAAAAAAAAAAo', 2: '....oaaaaaaoo...', 3: '..bohhhhhhhhhho.' } } },
      // ladies
      { id: 'bow', name: 'Hair Bow', price: 40, lady: true, a: '#f04878', A: '#b02858',
        rows: { down: { 0: '....oooooaaoaa..', 1: '...ohhhhhaaAaa..' }, up: { 0: '....oooooaaoaa..', 1: '...ohhhhhaaAaa..' },
          left: { 0: '.....oooooaaoaa.', 1: '....ohhhhhaaAaa.' } } },
      { id: 'flower', name: 'Flower Clip', price: 35, lady: true, a: '#f878a8', A: '#d04878', b: '#ffd040',
        rows: { down: { 1: '...ohhhhhhhha...', 2: '..ohhhhhhhhaba..', 3: '..ohhhhhhhhhao..' },
          up: { 1: '...ahhhhhhhho...', 2: '..abahhhhhhhho..', 3: '..oahhhhhhhhho..' },
          left: { 2: '...ohhhhhhhaho..', 3: '...ohhhhhhabaho.', 4: '..ohsshhhhhahho.' } } },
      { id: 'sunhat', name: 'Sun Hat', price: 70, lady: true, a: '#f8f0dc', A: '#d8c8a8', b: '#f06898', rows: STRAW_ROWS },
      { id: 'beret', name: 'Beret', price: 60, lady: true, a: '#c83848', A: '#902838',
        rows: { down: { 1: '..oaaaaaaaaao...', 2: '.oaaaaaaaaaaao..', 3: '..oAAAAAAAAAAo..' },
          up: { 1: '..oaaaaaaaaao...', 2: '.oaaaaaaaaaaao..', 3: '..oAAAAAAAAAAo..' },
          left: { 1: '...oaaaaaaaao...', 2: '..oaaaaaaaaaao..', 3: '...oAAAAAAAAAAo.' } } }
    ],
    acc: [null,
      { id: 'glasses', name: 'Glasses', price: 50, kind: 'glasses' },
      { id: 'scarf', name: 'Scarf', price: 60, kind: 'scarf', q: '#e04848', Q: '#a83030' },
      { id: 'shades', name: 'Sunglasses', price: 80, kind: 'shades' },
      // ladies
      { id: 'pinkglasses', name: 'Pink Glasses', price: 50, lady: true, kind: 'glasses', frame: '#f04888' },
      { id: 'earrings', name: 'Earrings', price: 45, lady: true, kind: 'earrings', j: '#ffd040' },
      { id: 'pearls', name: 'Pearl Necklace', price: 70, lady: true, kind: 'necklace', j: '#fff4e8' }
    ]
  };
  // a short flared skirt (row 13), or a long fitted dress (rows 13 and 14)
  const SKIRT = { down: '..oddddddddddo..', up: '..oddddddddddo..', left: '....odddddddo...' };
  const GOWN = { down: ['...oddddddddo...', '...oddddddddo...'], up: ['...oddddddddo...', '...oddddddddo...'], left: ['.....oddddddo...', '.....oddddo.....'] };
  const JEWEL = { earrings: { down: [[8, 3], [8, 12]], left: [[8, 10]] },
    necklace: { down: [[9, 5], [9, 6], [9, 9], [9, 10], [10, 7], [10, 8]], left: [[9, 5], [9, 6], [10, 5]] } };
  const SCARF = { down: { 8: '...oqqqqqqqqo...' }, up: { 8: '...oqqqqqqqqo...' }, left: { 8: '....oqqqqqqo....' } };
  const HILITE = { down: [[2, 4], [2, 5], [3, 4]], up: [[2, 4], [2, 5], [3, 4]], left: [[2, 5], [2, 6], [3, 5]] };

  const CAT = {
    down: [
      '................', '................', '................', '................',
      '...oo......oo...', '..ofo......ofo..', '..offooooooffo..', '..offffffffffo..',
      '..ofeffffffefo..', '..offffnnffffo..', '...ofwwwwwwfo...', '....offffffo....',
      '...offwwwwffo...', '...offwwwwffoo..', '...offffffffofo.', '....oo....oo....'
    ],
    up: [
      '................', '................', '................', '................',
      '...oo......oo...', '..ofo......ofo..', '..offooooooffo..', '..offffffffffo..',
      '..offffffffffo..', '..offffffffffo..', '...offffffffo...', '....offffffo....',
      '...offffffffo...', '...offffffffoo..', '...offffffffofo.', '....oo....oo....'
    ],
    left: [
      '................', '................', '................', '................',
      '................', '..o..o..........', '..offfo.........', '.offffffo.......',
      '.ofeffffo.......', 'onffffffoooooo..', '.owwfffffffffffo', '..offffffffffoo.',
      '..offffffffffo..', '...ofo....ofo...', '...oo.....oo....', '................'
    ]
  };
  const CAT_WALK = {
    down: { 15: '.....oo..oo.....' }, up: { 15: '.....oo..oo.....' },
    left: { 13: '..ofo......ofo..', 14: '..oo.......oo...' }
  };

  function lookColors(look) {
    look = look || {};
    if (look.fur) return { cat: true, fur: look.fur };
    if (typeof look.skin === 'number') {
      const bag = PALETTE.bag[look.bag] || PALETTE.bag[0];
      const top = CLOTHES.top[look.top | 0] || null, hat = CLOTHES.hat[look.hat | 0] || null, acc = CLOTHES.acc[look.acc | 0] || null;
      return {
        skin: PALETTE.skin[look.skin] || PALETTE.skin[0], hair: PALETTE.hair[look.hair] || PALETTE.hair[0],
        hs: PALETTE.hs[look.hs] || 'short', shirt: top ? top.main : PALETTE.shirt[look.shirt] || PALETTE.shirt[0],
        pants: '#384878', bag, cap: bag, glasses: !!acc && acc.kind === 'glasses', shades: !!acc && acc.kind === 'shades',
        top, hat, scarf: acc && acc.kind === 'scarf' ? acc : null, frame: acc && acc.frame || null,
        jewel: acc && JEWEL[acc.kind] ? acc : null
      };
    }
    return Object.assign({ skin: '#f8d0b0', hair: '#583828', hs: 'short', shirt: '#e04848', pants: '#384878', bag: null, glasses: false }, look, { cap: look.cap || look.bag || '#c84848' });
  }
  function grid(dir, frame, c) {
    if (c.cat) {
      const rows = CAT[dir].slice();
      if (frame > 0) for (const k in CAT_WALK[dir]) rows[k] = CAT_WALK[dir][k];
      return rows.map(r => r.split(''));
    }
    const rows = BASE[dir].slice();
    if (c.hs === 'long') for (const k in LONG[dir]) rows[k] = LONG[dir][k];
    if (c.hs === 'cap' && !c.hat) for (const k in CAP[dir]) rows[k] = CAP[dir][k];
    if (c.hat) for (const k in c.hat.rows[dir]) rows[k] = c.hat.rows[dir][k];          // a hat from the NET shop
    if (c.glasses && GLASSES[dir]) for (const k in GLASSES[dir]) rows[k] = c.hs === 'long' && dir === 'down' ? '..ohgeggggegho..' : GLASSES[dir][k];
    if (c.shades && SHADES[dir]) for (const k in SHADES[dir]) rows[k] = c.hs === 'long' && dir === 'down' ? '..ohggggggggho..' : SHADES[dir][k];
    if (c.scarf) for (const k in SCARF[dir]) rows[k] = SCARF[dir][k];
    if (frame > 0) { const wk = WALK[dir][frame - 1]; for (const k in wk) rows[k] = wk[k]; }
    if (c.top && c.top.skirt) {                          // a dress: skirt over the trousers
      if (c.top.long) { rows[13] = GOWN[dir][0]; rows[14] = GOWN[dir][1]; }
      else { rows[13] = SKIRT[dir]; rows[14] = rows[14].replace(/p/g, 's'); }   // bare legs under a short skirt
    }
    const out = rows.map(r => r.split(''));
    if (c.hs !== 'cap') for (const [r, k] of HILITE[dir]) if (out[r][k] === 'h') out[r][k] = 'H';
    if (!c.bag) for (const row of out) for (let i = 0; i < 16; i++) if (row[i] === 'k') row[i] = 't';
    if (c.top && c.top.marks && c.top.marks[dir]) for (const [r, k, ch] of c.top.marks[dir]) if (out[r][k] !== 'o' && out[r][k] !== '.') out[r][k] = ch;
    if (c.scarf && dir === 'down') { if (out[9][5] === 't') out[9][5] = 'Q'; if (out[10][5] === 't' || out[10][5] === 'k') out[10][5] = 'Q'; }
    if (c.jewel && JEWEL[c.jewel.kind][dir]) for (const [r, k] of JEWEL[c.jewel.kind][dir]) out[r][k] = 'j';
    return out;
  }
  const sheetCache = {};
  function charSheet(look) {
    const c = lookColors(look);
    const key = JSON.stringify(c);
    if (sheetCache[key]) return sheetCache[key];
    const cv = mk(48, 64), g = cv.getContext('2d');
    const map = c.cat
      ? { o: C.out, f: c.fur, F: shade(c.fur, 0.75), w: '#fafafa', e: C.out, n: '#f08890' }
      : {
        o: C.out, e: C.out, h: c.hair, H: shade(c.hair, 1.35), s: c.skin, w: '#f8f8f8', t: c.shirt, T: c.top ? c.top.shade : shade(c.shirt, 0.75),
        k: c.bag || c.shirt, p: c.pants, c: c.cap, C: shade(c.cap, 0.72), g: c.frame || '#2a2a3a',
        d: c.top && c.top.skirt, D: c.top && c.top.skirt && shade(c.top.skirt, 0.78), j: c.jewel && c.jewel.j,
        x: c.top && c.top.x, y: c.top && c.top.y, a: c.hat && c.hat.a, A: c.hat && c.hat.A, b: c.hat && c.hat.b,
        q: c.scarf && c.scarf.q, Q: c.scarf && c.scarf.Q
      };
    ['down', 'up', 'left', 'right'].forEach((dir, row) => {
      for (let fr = 0; fr < 3; fr++) {
        let gr = grid(dir === 'right' ? 'left' : dir, fr, c);
        if (dir === 'right') gr = gr.map(r => r.slice().reverse());
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const ch = gr[y][x];
          if (ch !== '.' && map[ch]) P(g, fr * 16 + x, row * 16 + y, map[ch]);
        }
      }
    });
    sheetCache[key] = cv;
    return cv;
  }

  // ------------------------------------------------------------------ a YouBike under a rider
  // 24 x 16 pixels (4 more on each side than a character). 'back' is drawn before the rider, 'front' after.
  const bikeCache = {};
  function bikeParts(dir, frame) {
    const key = dir + frame;
    if (bikeCache[key]) return bikeCache[key];
    const back = mk(24, 16), front = mk(24, 16), b = back.getContext('2d'), f = front.getContext('2d');
    const FR = '#f0a020', FRD = '#b87410', TIRE = '#2a2a34', SPOKE = '#c8ccd4', BASKET = '#c8ccd4';
    const wheel = (g, cx, cy) => {                           // side view wheel with one turning spoke
      ring(g, cx, cy, 3, 3, TIRE); P(g, cx, cy, FRD);
      if (frame) P(g, cx + 2, cy, SPOKE); else P(g, cx, cy - 2, SPOKE);
    };
    if (dir === 'left' || dir === 'right') {
      wheel(b, 18, 12); wheel(b, 5, 12);
      L(b, 18, 12, 15, 8, FR); L(b, 15, 8, 8, 8, FR); L(b, 8, 8, 12, 12, FR); L(b, 12, 12, 18, 12, FR);
      R(b, 14, 7, 3, 1, TIRE);                                // saddle
      L(f, 8, 7, 5, 12, FR); R(f, 7, 5, 3, 1, TIRE);         // fork and handlebar, in front of the rider
      box(f, 1, 6, 5, 4, BASKET, '#6a7080'); R(f, 2, 7, 3, 1, '#8a909e');
      R(f, 11, 11, 3, 2, TIRE); P(f, frame ? 13 : 11, frame ? 13 : 10, TIRE);   // pedals
      if (dir === 'right') { [back, front].forEach(cv => { const t = mk(24, 16), tg = t.getContext('2d'); tg.translate(24, 0); tg.scale(-1, 1); tg.drawImage(cv, 0, 0); const g = cv.getContext('2d'); g.clearRect(0, 0, 24, 16); g.drawImage(t, 0, 0); }); }
    } else if (dir === 'down') {                             // coming toward you: basket, handlebar, front wheel
      R(f, 11, 11, 2, 5, TIRE); P(f, 11, frame ? 12 : 14, SPOKE);
      R(f, 11, 8, 2, 3, FR);
      R(f, 4, 7, 16, 1, TIRE); R(f, 4, 6, 2, 1, TIRE); R(f, 18, 6, 2, 1, TIRE);
      box(f, 8, 8, 8, 4, BASKET, '#6a7080'); R(f, 9, 9, 6, 1, '#8a909e');
    } else {                                                 // going away: rear wheel, rack and red light
      R(b, 3, 6, 3, 1, TIRE); R(b, 18, 6, 3, 1, TIRE);       // handlebar ends behind the rider
      R(f, 11, 11, 2, 5, TIRE); P(f, 11, frame ? 12 : 14, SPOKE);
      R(f, 9, 9, 6, 2, FR); R(f, 10, 9, 4, 1, '#8a909e'); P(f, 11, 10, '#e83a3a'); P(f, 12, 10, '#e83a3a');
    }
    return (bikeCache[key] = { back, front });
  }

  // ------------------------------------------------------------------ emotes
  const EMOTES = {
    '!': { c: '#e04848', p: ['..##..', '..##..', '..##..', '..##..', '......', '..##..'] },
    '?': { c: '#3878e0', p: ['.####.', '##..##', '...##.', '..##..', '......', '..##..'] },
    heart: { c: '#f04870', p: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] },
    note: { c: '#38a858', p: ['...###', '...#.#', '...#..', '...#..', '.###..', '####..', '.##...'] },
    drop: { c: '#58a4f2', p: ['...#...', '..###..', '.#####.', '#######', '#######', '.#####.'] }
  };
  const emoteCache = {};
  function emoteIcon(name) {
    if (emoteCache[name]) return emoteCache[name];
    const e = EMOTES[name];
    if (!e) return null;
    const cv = mk(14, 14), g = cv.getContext('2d');
    R(g, 1, 0, 12, 1, C.out); R(g, 0, 1, 1, 10, C.out); R(g, 13, 1, 1, 10, C.out); R(g, 1, 11, 12, 1, C.out);
    R(g, 1, 1, 12, 10, '#ffffff');
    R(g, 5, 12, 4, 1, C.out); R(g, 6, 13, 2, 1, C.out); R(g, 6, 11, 2, 1, '#ffffff'); P(g, 5, 11, '#ffffff'); P(g, 8, 11, '#ffffff');
    const pw = e.p[0].length, ph = e.p.length, ox = Math.floor((14 - pw) / 2), oy = Math.floor((12 - ph) / 2);
    e.p.forEach((row, y) => { for (let x = 0; x < pw; x++) if (row[x] === '#') P(g, ox + x, oy + y, e.c); });
    emoteCache[name] = cv;
    return cv;
  }

  // ------------------------------------------------------------------ lunch box dishes (Lunch Rush)
  // 0-4 are the main dishes A-E, 5-14 the side dishes 1-10. Each is a 16x16 sprite.
  function heap(g, c, cx, cy, rx, ry) { OE(g, cx || 8, cy || 9, rx || 6, ry || 4, c, C.out); }
  const DISH = [
    g => {                                   // A fried chicken leg
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L(g, 9 + dx, 9 + dy, 13 + dx, 13 + dy, C.out);
      L(g, 10, 10, 13, 13, '#fff4e0'); L(g, 10, 11, 12, 13, '#fff4e0');
      OE(g, 14, 12, 1, 1, '#fff4e0'); OE(g, 12, 14, 1, 1, '#fff4e0');
      OE(g, 7, 7, 5, 4, '#d8892e'); E(g, 6, 6, 3, 2, '#eeaa4a');
      [[4, 8], [8, 5], [9, 8], [6, 10], [10, 6]].forEach(([x, y]) => P(g, x, y, '#b0601c'));
      P(g, 4, 5, '#fcd27a'); P(g, 5, 4, '#fcd27a');
    },
    g => {                                   // B pork chop
      box(g, 12, 8, 4, 3, '#fff4e0');
      OE(g, 8, 8, 6, 4, '#c47a38'); E(g, 7, 7, 4, 2, '#dc9a50');
      [[4, 8], [9, 6], [11, 9], [6, 10], [8, 9], [12, 7]].forEach(([x, y]) => P(g, x, y, '#a05a22'));
      P(g, 4, 6, '#f4c878'); P(g, 5, 5, '#f4c878');
    },
    g => {                                   // C grilled fish
      for (let i = 0; i < 4; i++) { R(g, 12 + i, 7 - i, 1, 3 + i * 2, C.out); if (i < 3) R(g, 12 + i, 8 - i, 1, 1 + i * 2, '#6a7a90'); }
      OE(g, 7, 8, 6, 3, '#9aaabe'); R(g, 3, 6, 9, 1, '#6a7a90'); R(g, 3, 10, 8, 1, '#d8e0ea');
      for (const x of [5, 8, 11]) L(g, x, 6, x - 1, 10, '#3a3a44');
      P(g, 3, 7, '#ffffff'); P(g, 3, 8, C.out);
      R(g, 1, 12, 4, 2, '#f8e858'); P(g, 1, 12, '#fff8a0');  // lemon
    },
    g => {                                   // D braised pork belly
      for (const [x, y] of [[1, 5], [8, 6]]) {
        box(g, x, y, 7, 7, '#9a5028');
        R(g, x + 1, y + 1, 5, 2, '#5a2a12'); R(g, x + 1, y + 3, 5, 1, '#f0d8b0'); R(g, x + 1, y + 5, 5, 1, '#e8c8a0');
        P(g, x + 2, y + 1, '#c87a48');
      }
      R(g, 2, 13, 13, 1, '#6a3418');
    },
    g => {                                   // E fried shrimp
      for (const ox of [0, 6]) {
        R(g, 5 + ox, 12, 4, 3, C.out); R(g, 6 + ox, 12, 2, 2, '#e04830'); P(g, 8 + ox, 13, '#f07050');
        [[3, 3], [4, 5], [5, 7], [6, 9], [7, 11]].forEach(([x, y]) => OE(g, x + ox, y, 2, 2, '#e8a848'));
        [[3, 3], [4, 5], [5, 7], [6, 9]].forEach(([x, y]) => P(g, x + ox - 1, y - 1, '#f8d080'));
      }
    },
    g => {                                   // 1 cabbage
      heap(g, '#a8d878'); E(g, 6, 8, 3, 2, '#c8ec98'); E(g, 11, 10, 2, 1, '#8cc060');
      L(g, 4, 10, 8, 7, '#eef6d8'); L(g, 9, 11, 12, 8, '#eef6d8'); P(g, 6, 7, '#e8f8c8');
    },
    g => {                                   // 2 tomato and egg
      heap(g, '#f8d048'); E(g, 6, 8, 2, 1, '#fff0a0');
      [[4, 8], [9, 7], [10, 10], [6, 11], [12, 9]].forEach(([x, y]) => { R(g, x, y, 2, 2, '#e04838'); P(g, x, y, '#f87a60'); });
    },
    g => {                                   // 3 braised egg
      OE(g, 8, 8, 6, 5, '#a8642c'); E(g, 7, 7, 4, 3, '#f0e0c0'); E(g, 7, 7, 2, 2, '#e8a030'); P(g, 6, 6, '#f8d070');
      P(g, 12, 6, '#c88040'); P(g, 3, 9, '#c88040');
    },
    g => {                                   // 4 bean sprouts
      heap(g, '#e8e2c0');
      [[3, 8, 7, 7], [5, 10, 10, 8], [8, 7, 12, 9], [4, 11, 8, 10], [9, 11, 13, 10]].forEach(([a, b, c, d]) => { L(g, a, b, c, d, '#fffbea'); P(g, c, d, '#f0d860'); });
    },
    g => {                                   // 5 broccoli
      R(g, 5, 11, 2, 3, '#b8d890'); R(g, 9, 11, 2, 3, '#b8d890');
      OE(g, 5, 8, 3, 3, '#3a8a3a'); OE(g, 11, 8, 3, 3, '#3a8a3a'); OE(g, 8, 5, 3, 3, '#3a8a3a');
      [[4, 7], [6, 8], [10, 7], [12, 8], [7, 4], [9, 5]].forEach(([x, y]) => P(g, x, y, '#68b858'));
    },
    g => {                                   // 6 corn
      heap(g, '#f0c838');
      for (let y = 7; y <= 11; y += 2) for (let x = 3 + (y & 2 ? 1 : 0); x <= 12; x += 2) { P(g, x, y, '#fff080'); P(g, x + 1, y + 1, '#d0a020'); }
      P(g, 6, 9, '#58b048'); P(g, 10, 8, '#58b048'); P(g, 8, 11, '#f08030');
    },
    g => {                                   // 7 carrot slices
      for (const [x, y] of [[5, 7], [11, 7], [8, 11]]) { OE(g, x, y, 3, 3, '#f08a30'); E(g, x, y, 1, 1, '#f8b868'); P(g, x - 2, y - 1, '#f8c080'); }
    },
    g => {                                   // 8 sweet potato leaves
      heap(g, '#2f7a3a');
      [[5, 8], [9, 7], [11, 10], [6, 11]].forEach(([x, y]) => { E(g, x, y, 2, 1, '#3c9a48'); P(g, x - 1, y, '#5ab860'); });
      [[4, 9], [8, 10], [12, 8], [7, 7]].forEach(([x, y]) => P(g, x, y, '#f4f0e0'));
    },
    g => {                                   // 9 tempura fish cake
      for (const [x, y] of [[5, 7], [11, 8], [7, 11]]) { OE(g, x, y, 3, 2, '#d8a868'); P(g, x - 1, y - 1, '#f0c890'); }
      [[3, 7], [5, 8], [7, 9], [9, 9], [11, 10], [12, 11]].forEach(([x, y]) => P(g, x, y, '#a04a30'));
    },
    g => {                                   // 10 mapo tofu
      heap(g, '#c8402a'); E(g, 7, 8, 3, 1, '#e05a3a');
      for (const [x, y] of [[4, 7], [9, 7], [6, 10], [11, 10]]) { box(g, x, y, 3, 3, '#f4f0e0', '#b83020'); }
      P(g, 8, 9, '#58b048'); P(g, 12, 8, '#58b048'); P(g, 5, 12, '#58b048');
    }
  ];
  const dishCache = [];
  function dishIcon(i) {
    if (dishCache[i]) return dishCache[i];
    const cv = mk(16, 16); DISH[i](cv.getContext('2d'));
    return (dishCache[i] = cv);
  }

  // ------------------------------------------------------------------ food and drink (vending machines, Fulishe)
  // 16 x 16 pictures for the shop, the backpack and the bubble over your head while you eat
  const bottle = (g, body, label, cap) => {
    box(g, 6, 1, 4, 3, cap); R(g, 6, 4, 4, 1, C.out);
    box(g, 5, 4, 6, 11, body); R(g, 6, 8, 4, 3, label); P(g, 6, 5, '#ffffff'); P(g, 6, 6, '#ffffff');
  };
  const can = (g, body, band) => {
    box(g, 4, 2, 8, 13, body); R(g, 5, 3, 6, 1, '#d8dce4'); R(g, 5, 8, 6, 3, band); P(g, 5, 5, '#ffffff'); P(g, 5, 6, '#ffffff');
  };
  const carton = (g, body, band) => {
    R(g, 5, 2, 6, 1, C.out); R(g, 4, 3, 8, 2, C.out); R(g, 5, 3, 6, 1, shade(body, 0.85));
    box(g, 4, 4, 8, 11, body); R(g, 5, 9, 6, 3, band); R(g, 9, 0, 1, 3, '#f8f8f8'); P(g, 9, 0, C.out);
  };
  const FOOD_ART = {
    water: g => bottle(g, '#cfeefc', '#3878e0', '#3878e0'),
    greentea: g => bottle(g, '#c8e078', '#2f8a4a', '#2f8a4a'),
    soymilk: g => { carton(g, '#f4f0e0', '#58a848'); P(g, 7, 6, '#c8a060'); P(g, 8, 6, '#c8a060'); },
    milktea: g => { carton(g, '#e0b888', '#3858c8'); P(g, 7, 6, '#8a5a30'); P(g, 8, 6, '#8a5a30'); },
    cola: g => { can(g, '#d83838', '#f4f4f4'); P(g, 7, 9, '#d83838'); P(g, 8, 9, '#d83838'); },
    sports: g => bottle(g, '#8ad0f0', '#f4f4f4', '#2a5ac8'),
    coffee: g => can(g, '#6a4028', '#f0c030'),
    teaegg: g => {
      OE(g, 8, 9, 4, 5, '#b07040'); E(g, 7, 7, 2, 2, '#c88858');
      L(g, 6, 6, 8, 9, '#6a3a18'); L(g, 8, 9, 6, 12, '#6a3a18'); L(g, 10, 6, 11, 11, '#6a3a18'); L(g, 8, 9, 10, 9, '#6a3a18');
    },
    chocolate: g => {
      box(g, 1, 5, 14, 7, '#6a3a20'); R(g, 2, 6, 5, 5, '#7e4a2a');
      for (const x of [3, 5]) R(g, x, 6, 1, 5, '#4e2a14'); R(g, 2, 8, 5, 1, '#4e2a14');
      R(g, 7, 6, 7, 5, '#d83838'); R(g, 8, 8, 5, 1, '#f8d848'); P(g, 7, 6, '#f08080');
    },
    chips: g => {
      box(g, 3, 2, 10, 13, '#f0c030'); for (let x = 4; x < 12; x += 2) { P(g, x, 2, '#c89818'); P(g, x, 14, '#c89818'); }
      OE(g, 8, 8, 3, 3, '#d83838'); E(g, 8, 8, 2, 2, '#f8d878'); P(g, 7, 7, '#fff0b0');
      R(g, 4, 4, 8, 1, '#c89818');
    },
    riceball: g => {
      for (let y = 3; y <= 13; y++) { const hw = Math.min(6, 1 + ((y - 3) * 0.6) | 0); R(g, 8 - hw - 1, y, hw * 2 + 2, 1, C.out); R(g, 8 - hw, y, hw * 2, 1, '#fafaf2'); }
      R(g, 1, 14, 14, 1, C.out); R(g, 5, 9, 6, 5, '#26382a'); R(g, 6, 10, 4, 3, '#33503a'); P(g, 6, 5, '#ffffff');
    },
    noodles: g => {
      L(g, 10, 0, 13, 6, '#c89858'); L(g, 11, 0, 14, 6, '#c89858');                       // chopsticks
      R(g, 3, 4, 10, 1, C.out); R(g, 3, 5, 10, 2, '#f0d878');                           // noodles on top
      for (const x of [4, 6, 9, 11]) P(g, x, 5, '#d8b848');
      R(g, 3, 7, 10, 1, C.out); box(g, 3, 7, 10, 8, '#f8f4ec'); R(g, 4, 9, 8, 3, '#d83838'); R(g, 5, 10, 6, 1, '#f8f4ec');
    },
    pineapple: g => {
      box(g, 2, 5, 12, 9, '#f8f0e0'); box(g, 3, 6, 10, 7, '#e0a848');
      for (const [x, y] of [[5, 8], [8, 8], [11, 8], [6, 10], [9, 10]]) P(g, x, y, '#b87828');
      R(g, 4, 7, 8, 1, '#f0c868');
    },
    luosifen: g => {
      [[4, 1], [5, 2], [4, 3], [9, 0], [10, 1], [9, 2], [10, 3]].forEach(([x, y]) => P(g, x, y, '#78c850'));   // the smell
      R(g, 1, 6, 14, 1, C.out); R(g, 2, 6, 12, 2, '#d84828');                           // red chilli soup
      [[3, 6], [6, 7], [9, 6], [12, 7]].forEach(([x, y]) => P(g, x, y, '#f8f0d8'));       // rice noodles
      P(g, 5, 6, '#58a848'); P(g, 11, 6, '#58a848'); P(g, 8, 7, '#f0c030');
      for (let y = 8; y <= 13; y++) { const ins = y - 8; R(g, 1 + ins, y, 14 - ins * 2, 1, C.out); R(g, 2 + ins, y, 12 - ins * 2, 1, y === 9 ? '#f4f4f4' : '#e8e8f0'); }
      R(g, 4, 10, 8, 1, '#3878e0'); R(g, 5, 14, 6, 1, C.out);
    }
  };
  const foodCache = {}, bubbleCache = {};
  function foodIcon(id) {
    if (foodCache[id]) return foodCache[id];
    const cv = mk(16, 16);
    if (FOOD_ART[id]) FOOD_ART[id](cv.getContext('2d'));
    return (foodCache[id] = cv);
  }
  function foodBubble(id) {                              // a speech bubble with the food in it (20 x 21)
    if (bubbleCache[id]) return bubbleCache[id];
    const cv = mk(20, 21), g = cv.getContext('2d');
    R(g, 1, 0, 18, 1, C.out); R(g, 0, 1, 1, 17, C.out); R(g, 19, 1, 1, 17, C.out); R(g, 1, 18, 18, 1, C.out);
    R(g, 1, 1, 18, 17, '#ffffff');
    R(g, 8, 19, 4, 1, C.out); R(g, 9, 20, 2, 1, C.out); R(g, 9, 18, 2, 1, '#ffffff'); P(g, 8, 18, '#ffffff'); P(g, 11, 18, '#ffffff');
    g.drawImage(foodIcon(id), 2, 1);
    return (bubbleCache[id] = cv);
  }

  window.ART = { TS, C, PALETTE, CLOTHES, buildLayers, charSheet, bikeParts, lookColors, emoteIcon, shade, dishIcon, foodIcon, foodBubble,
    px: { R, P, E, OE, box, L, TX, TW, H } };
})();
