/* 回憶僑大 NTNU Linkou Days - the snake.
   Once in a while (rarely) a snake turns up on the campus and chases you. Stay by the lake for 7 seconds and one
   always comes out of the lakeside. It is faster than walking but slower
   than running, and it cannot go through doors: run into a building and it gives up. If it bites you three
   times you lose some coins and wake up in the Health Center.
   Your snake lives in your own game; the server passes its position on, so other players see it chase you. */
(function () {
  'use strict';
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const SFX = window.SFX;
  const STEP_MS = 165;                       // a tile every 165 ms: walking (230) is too slow, running (125) gets away
  const BITES = 3, FINE = 20;                // three bites cost 20 coins
  const CHECK_MS = 10000, CHANCE = 0.02;     // every 10 s outside: a 1 in 50 chance, so about once every 8 minutes
  const FIRST_MS = 90000, REST_MS = 300000;  // none in your first 90 s, and at least 5 minutes between snakes
  // by the lake: stay LAKE_WAIT_MS in a row and a snake comes out of the lakeside (every time, no rest needed).
  // "By the lake" is inside The Lake area or up to LAKE_NEAR tiles from it.
  const LAKE = 'The Lake', LAKE_NEAR = 3, LAKE_WAIT_MS = 7000;
  const GIVE_UP_MS = 75000, STUCK_MS = 4000; // it gives up after 75 s, or after 4 s with no way to reach you
  const BITE_GAP_MS = 1100, BITE_PAUSE_MS = 650;
  const TRAIL = 5;                           // the head and three body segments follow the last tiles
  const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let hooks = {}, sn = null, nextCheck = 0, notBefore = 0, lakeSince = 0, flash = null, redUntil = 0, last = 0;
  const floaters = [];
  const others = new Map();                  // player id -> that player's snake, for drawing

  function init(h) {
    hooks = h || {};
    const t = performance.now();
    notBefore = t + FIRST_MS; nextCheck = t + CHECK_MS;
  }
  function lakeArea() { return (campus().regions || []).find(r => r.name === LAKE) || null; }
  function nearLake(x, y) {
    const r = lakeArea();
    return !!r && x >= r.x - LAKE_NEAR && y >= r.y - LAKE_NEAR && x < r.x + r.w + LAKE_NEAR && y < r.y + r.h + LAKE_NEAR;
  }
  const campus = () => hooks.maps.campus;
  const passable = (m, x, y) => !hooks.W.isSolid(m, x, y) && !hooks.W.warpAt(m, x, y);
  // breadth-first search over walkable tiles; returns the first step toward the goal, or null
  function nextStep(m, sx, sy, tx, ty) {
    const w = m.w, start = sy * w + sx, goal = ty * w + tx;
    if (start === goal) return null;
    const from = new Int32Array(m.w * m.h).fill(-1), q = [start];
    from[start] = start;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], cx = c % w, cy = (c / w) | 0;
      for (const [dx, dy] of DIRS4) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
        const n = ny * w + nx;
        if (from[n] !== -1 || (n !== goal && !passable(m, nx, ny))) continue;
        from[n] = c;
        if (n === goal) { let s = n; while (from[s] !== start) s = from[s]; return [s % w, (s / w) | 0]; }
        q.push(n);
      }
    }
    return null;
  }
  // a walkable tile 10 to 16 steps away from (px, py); with an area, a tile inside it if there is one (6 to 14 steps)
  function spawnSpot(m, px, py, area) {
    const w = m.w, dist = new Int16Array(m.w * m.h).fill(-1), q = [py * w + px], ring = [];
    dist[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], d = dist[c];
      const cx = c % w, cy = (c / w) | 0;
      const inArea = area && cx >= area.x && cy >= area.y && cx < area.x + area.w && cy < area.y + area.h;
      if (area ? inArea && d >= 6 && d <= 14 : d >= 10) ring.push(c);
      if (d >= 16) continue;
      for (const [dx, dy] of DIRS4) {
        const nx = c % w + dx, ny = ((c / w) | 0) + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
        const n = ny * w + nx;
        if (dist[n] !== -1 || !passable(m, nx, ny)) continue;
        dist[n] = d + 1; q.push(n);
      }
    }
    if (!ring.length) return area ? spawnSpot(m, px, py, null) : null;
    const c = ring[(Math.random() * ring.length) | 0];
    return [c % w, (c / w) | 0];
  }

  function spawn(now) {
    const me = hooks.me();
    if (me.map !== 'campus') return false;
    const at = spawnSpot(campus(), me.x, me.y, nearLake(me.x, me.y) ? lakeArea() : null);
    if (!at) return false;
    const [x, y] = at;
    sn = {
      x, y, fromX: x, fromY: y, t0: now, moving: false, dir: 'down', trail: Array.from({ length: TRAIL }, () => [x, y]),
      bites: 0, nextBiteAt: 0, pauseUntil: now + 900, giveUpAt: now + GIVE_UP_MS, stuckSince: 0, lunge: 0
    };
    flash = { text: 'A SNAKE!', until: now + 2200 };
    if (hooks.hint) hooks.hint('A snake is chasing you! Run into a building!');
    SFX.play('hiss');
    send();
    return true;
  }
  function send() { if (hooks.send && sn) hooks.send({ t: 'snake', x: sn.x, y: sn.y, dir: sn.dir }); }
  function end(now, why) {
    if (!sn) return;
    sn = null; flash = null;
    notBefore = now + REST_MS; lakeSince = 0;
    if (hooks.send) hooks.send({ t: 'snake', off: true });
    if (why === 'escaped') { if (hooks.toast) hooks.toast('You escaped from the snake!'); if (hooks.escaped) hooks.escaped(); SFX.play('select'); }
    else if (why === 'tired' && hooks.toast) hooks.toast('The snake got tired and slithered away.');
  }
  function bite(now) {
    sn.bites++;
    sn.nextBiteAt = now + BITE_GAP_MS; sn.pauseUntil = now + BITE_PAUSE_MS; sn.lunge = now;
    redUntil = now + 380;
    SFX.play('bite');
    const me = hooks.me();
    floaters.push({ x: me.x, y: me.y, t0: now, text: T('BITE! {n}/3', { n: sn.bites }) });
    if (sn.bites >= BITES) {
      end(now, 'ko');
      if (hooks.ko) hooks.ko(FINE);
    }
  }

  function update(now) {
    const dt = Math.min(100, now - (last || now));
    last = now;
    for (let i = floaters.length - 1; i >= 0; i--) if (now - floaters[i].t0 > 1100) floaters.splice(i, 1);
    const me = hooks.me();
    if (!sn) {
      const lake = me.map === 'campus' && hooks.allowed() && nearLake(me.x, me.y);
      if (!lake) lakeSince = 0;
      else if (!lakeSince) lakeSince = now;
      else if (now - lakeSince >= LAKE_WAIT_MS && hooks.free()) {   // 7 s by the lake: here it comes
        if (!spawn(now)) lakeSince = now - LAKE_WAIT_MS + 1000;      // no room for it: try again in a second
        return;
      }
      if (lake || now < nextCheck) return;
      nextCheck = now + CHECK_MS;
      if (me.map !== 'campus' || !hooks.allowed()) return;
      if (now < notBefore || Math.random() >= CHANCE) return;
      spawn(now);
      return;
    }
    if (!hooks.allowed()) { end(now, 'stop'); return; }               // a mini game started
    if (me.map !== 'campus') { end(now, 'escaped'); return; }          // you got into a building
    if (!hooks.free()) {                                               // a menu is open: everything waits
      sn.t0 += dt; sn.giveUpAt += dt; sn.pauseUntil += dt; sn.nextBiteAt += dt; if (sn.stuckSince) sn.stuckSince += dt;
      return;
    }
    if (now > sn.giveUpAt) { end(now, 'tired'); return; }
    if (sn.moving) {
      if (now - sn.t0 < STEP_MS) return;
      sn.moving = false; sn.fromX = sn.x; sn.fromY = sn.y;
    }
    if (now < sn.pauseUntil) return;
    const d = Math.abs(sn.x - me.x) + Math.abs(sn.y - me.y);
    if (d <= 1) {                                                      // right next to you: bite
      const dx = me.x - sn.x, dy = me.y - sn.y;
      if (d === 1) sn.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
      if (now >= sn.nextBiteAt) bite(now);
      return;
    }
    const step = nextStep(campus(), sn.x, sn.y, me.x, me.y);
    if (!step) {                                                       // no way to reach you
      if (!sn.stuckSince) sn.stuckSince = now;
      else if (now - sn.stuckSince > STUCK_MS) end(now, 'tired');
      return;
    }
    sn.stuckSince = 0;
    const [nx, ny] = step;
    sn.dir = nx > sn.x ? 'right' : nx < sn.x ? 'left' : ny > sn.y ? 'down' : 'up';
    sn.fromX = sn.x; sn.fromY = sn.y; sn.x = nx; sn.y = ny; sn.t0 = now; sn.moving = true;
    sn.trail.unshift([nx, ny]); sn.trail.length = TRAIL;
    send();
  }

  // ------------------------------------------------------------------ other players' snakes
  function onNet(msg, now) {
    if (msg.off) { others.delete(msg.id); return; }
    const o = others.get(msg.id);
    if (!o) { others.set(msg.id, { x: msg.x, y: msg.y, fromX: msg.x, fromY: msg.y, t0: now, moving: false, dir: msg.dir, trail: Array.from({ length: TRAIL }, () => [msg.x, msg.y]) }); return; }
    if (Math.abs(msg.x - o.x) + Math.abs(msg.y - o.y) === 1) {
      o.fromX = o.x; o.fromY = o.y; o.t0 = now; o.moving = true;
      o.trail.unshift([msg.x, msg.y]); o.trail.length = TRAIL;
    } else { o.fromX = msg.x; o.fromY = msg.y; o.moving = false; o.trail = Array.from({ length: TRAIL }, () => [msg.x, msg.y]); }
    o.x = msg.x; o.y = msg.y; o.dir = msg.dir;
  }
  function drop(id) { others.delete(id); }

  // ------------------------------------------------------------------ drawing
  // pixel patterns: o outline, g green, G dark green spots, y yellow belly, w eye white, k pupil
  const HEAD = [                                                       // facing down
    '.oooooo.', 'oggggggo', 'ogGggGgo', 'owkggwko', 'oggggggo', '.oyyyyo.', '..oooo..'
  ];
  const COL = { o: '#16240f', g: '#5aae3a', G: '#2f6a20', y: '#e8d860', w: '#ffffff', k: '#16240f', r: '#e83a3a' };
  const cache = {};
  function sprite(key, rows) {
    if (cache[key]) return cache[key];
    const cv = document.createElement('canvas'); cv.width = rows[0].length; cv.height = rows.length;
    const g = cv.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (COL[ch]) { g.fillStyle = COL[ch]; g.fillRect(x, y, 1, 1); } }));
    return (cache[key] = cv);
  }
  function rotate(rows, turns) {                                       // quarter turns clockwise
    let g = rows.map(r => r.split(''));
    for (let t = 0; t < turns; t++) g = g[0].map((_, x) => g.map(row => row[x]).reverse());
    return g.map(r => r.join(''));
  }
  const TURNS = { down: 0, left: 1, up: 2, right: 3 };
  function headSprite(dir, tongue) {
    const key = 'h' + dir + tongue;
    if (cache[key]) return cache[key];
    let rows = HEAD.slice();
    if (tongue) rows = rows.concat(['...rr...', '..r..r..']); else rows = rows.concat(['........', '........']);
    return sprite(key, rotate(rows, TURNS[dir] || 0));
  }
  const lerp = (a, b, p) => a + (b - a) * p;
  function drawOne(ctx, v, s, now, mine) {
    const S = v.S, p = s.moving ? Math.min(1, (now - s.t0) / STEP_MS) : 1;
    const at = i => {                                                   // segment i between trail[i + 1] and trail[i]
      const a = s.trail[Math.min(i + 1, s.trail.length - 1)], b = s.trail[i];
      return [lerp(a[0], b[0], p), lerp(a[1], b[1], p)];
    };
    const scr = (tx, ty) => [Math.round((tx * 16 + 8 - v.camX) * S), Math.round((ty * 16 + 9 - v.camY) * S)];
    // the body: one pixel tube from the head to the tail, thinner toward the tail, with a slither and dark spots.
    // Points are in world pixels; the tube is drawn as pixel discs every pixel (outlines first, then the green).
    const pts = [];
    for (let i = 0; i < s.trail.length - 1; i++) { const [tx, ty] = at(i); pts.push([tx * 16 + 8, ty * 16 + 9]); }
    const samples = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    total = Math.max(total, 1);
    let dist = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay);
      if (!len) continue;
      const nx = -(by - ay) / len, ny = (bx - ax) / len;               // sideways, for the slither
      for (let d = 0; d < len; d += 1) {
        const t = d / len, along = dist + d, wave = Math.sin(now / 130 - along / 9) * 1.3 * Math.min(1, along / 10);
        samples.push([ax + (bx - ax) * t + nx * wave, ay + (by - ay) * t + ny * wave, Math.max(1, 2.6 - (along / total) * 1.7), along]);
      }
      dist += len;
    }
    const disc = (wx, wy, r, col) => {
      const cx = Math.round(wx), cy = Math.round(wy), R = Math.round(r);
      ctx.fillStyle = col;
      for (let dy = -R; dy <= R; dy++) { const w = Math.floor(Math.sqrt(R * R - dy * dy + 0.5)); ctx.fillRect((cx - w - v.camX) * S, (cy + dy - v.camY) * S, (2 * w + 1) * S, S); }
    };
    for (let i = samples.length - 1; i >= 0; i--) disc(samples[i][0], samples[i][1], samples[i][2] + 1, COL.o);
    for (let i = samples.length - 1; i >= 0; i--) disc(samples[i][0], samples[i][1], samples[i][2], COL.g);
    ctx.fillStyle = COL.G;
    for (const [wx, wy, r, along] of samples) if (r > 1.4 && Math.round(along) % 6 === 0) ctx.fillRect((Math.round(wx) - v.camX) * S, (Math.round(wy) - 1 - v.camY) * S, S, S);
    let [hx, hy] = at(0);
    if (mine && now - s.lunge < 170) { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.dir]; hx += dx * 0.3; hy += dy * 0.3; }
    const [x, y] = scr(hx, hy), img = headSprite(s.dir, ((now / 260) | 0) % 3 === 0 ? 1 : 0);
    ctx.drawImage(img, x - (img.width / 2) * S, y - (img.height / 2) * S, img.width * S, img.height * S);
    return [x, y];
  }
  function drawWorld(ctx, v) {                                          // under the players, over the ground
    if (v.map !== 'campus') return;
    const now = v.now, me = hooks.me();
    for (const [id, s] of others) { const o = hooks.player(id); if (o && o.map === 'campus') drawOne(ctx, v, s, now, false); }
    if (sn && me.map === 'campus') sn._scr = drawOne(ctx, v, sn, now, true);
  }
  function drawOver(ctx, v) {                                           // alerts, the arrow, bites
    const now = v.now, S = v.S;
    if (now < redUntil) { ctx.fillStyle = 'rgba(220,40,40,' + (0.32 * (redUntil - now) / 380).toFixed(3) + ')'; ctx.fillRect(0, 0, v.w, v.h); }
    const fs = Math.max(10, Math.round(S * 3));
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const f of floaters) {
      const t = (now - f.t0) / 1100, x = (f.x * 16 + 8 - v.camX) * S, y = (f.y * 16 - 10 - v.camY - t * 14) * S;
      ctx.globalAlpha = Math.min(1, 2 * (1 - t));
      ctx.font = I18N.canvasFont(fs); ctx.lineWidth = Math.max(3, Math.round(fs / 2.5)); ctx.strokeStyle = 'rgba(20,20,34,0.95)';
      ctx.strokeText(f.text, x, y); ctx.fillStyle = '#ff5a4a'; ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
    if (sn && v.map === 'campus') {
      // a banner under the HUD while it chases you
      const line = T('SNAKE! Run into a building!') + '   ' + T('Bites: {n}/3', { n: sn.bites });
      ctx.font = I18N.canvasFont(fs); ctx.lineWidth = Math.max(3, Math.round(fs / 2.5)); ctx.strokeStyle = 'rgba(20,20,34,0.95)';
      const y = Math.round(v.h * 0.15) + Math.round(Math.sin(now / 200) * S);
      ctx.strokeText(line, v.w / 2, y); ctx.fillStyle = sn.bites ? '#ff7a5a' : '#9ae06a'; ctx.fillText(line, v.w / 2, y);
      if (flash && now < flash.until) {
        const big = Math.round(S * 9);
        ctx.globalAlpha = Math.min(1, (flash.until - now) / 300);
        ctx.font = I18N.canvasFont(big); ctx.lineWidth = Math.round(big / 4);
        const t = T(flash.text);
        ctx.strokeText(t, v.w / 2, v.h * 0.36); ctx.fillStyle = '#7ad848'; ctx.fillText(t, v.w / 2, v.h * 0.36);
        ctx.globalAlpha = 1;
      }
      // a green arrow at the edge of the screen when it is off screen
      const at = sn._scr;
      if (at && (at[0] < 0 || at[1] < 0 || at[0] > v.w || at[1] > v.h)) arrow(ctx, v, at, now);
    }
    ctx.restore();
  }
  function arrow(ctx, v, [tx, ty], now) {
    const { S, w, h } = v, cx = w / 2, cy = h / 2, dx = tx - cx, dy = ty - cy;
    const m = 22 * S, k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), s = 6 * S;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(now / 150);
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.8, -s * 0.75); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s * 0.8, s * 0.75); ctx.closePath();
    ctx.lineWidth = Math.max(2, S); ctx.strokeStyle = 'rgba(20,20,34,0.95)'; ctx.stroke();
    ctx.fillStyle = '#7ad848'; ctx.fill();
    ctx.restore();
  }

  window.Snake = {
    init, update, onNet, drop, drawWorld, drawOver,
    active: () => !!sn, bites: () => (sn ? sn.bites : 0),
    stop: () => end(performance.now(), 'stop'),
    spawnNow: () => { if (sn) return true; return spawn(performance.now()); },    // for testing
    nearLake: () => { const me = hooks.me(); return me.map === 'campus' && nearLake(me.x, me.y); },
    FINE, STEP_MS
  };
})();
