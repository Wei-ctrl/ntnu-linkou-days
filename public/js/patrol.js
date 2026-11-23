/* Brightleaf Academy Online - "Night Patrol", the hide and seek mini game.
   Night falls over the campus and some students sneak off to smoke in quiet corners. Look for the
   glowing cigarettes and walk right up to a smoker to catch them.

   How smokers behave (the server moves them):
     - walk up from BEHIND and they don't notice you; from the side or the front they see you coming,
       and RUNNING can be heard from far away
     - a spooked smoker runs off, faster than you walk but slower than you run
     - they never vanish: out of earshot they stop, look back, and light up again where they are
     - the "noticing area" around each smoker is drawn on the ground (bigger while you run)
   Modes
     solo - 8 smokers in 3 minutes, 5 coins each and 20 more for catching them all; your best is saved.
     mp   - a room with a bet: both players hunt the same smokers, whoever catches more wins. */
(function () {
  'use strict';
  const A = window.ART, SFX = window.SFX, W = window.WORLD;
  const $ = id => document.getElementById(id);
  const FONT = '"Press Start 2P", monospace';
  const REWARD = 5, BONUS = 20, FLEE_MS = 140;
  const DARK = 0.9;                                     // how dark the night gets
  const HAND = { down: [11, 10], up: [12, 9], left: [3, 10], right: [12, 10] };   // where the cigarette is held
  // how far away a smoker notices you (the same numbers as the server): in front, at the side, behind, and running
  const SEE_FRONT = 4, SEE_SIDE = 2.5, SEE_BACK = 1.5, SEE_RUN = 6, ZONE_SHOW = 12;
  const FACING = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  let hooks = {}, st = null, best = 0, nightLv = 0, lastTs = 0, lampCache = null, hintTimer = null;
  let hud, scoreEl, timeEl, endBtn, hintEl, card, cardTitle, cardBody, goBtn, noBtn;
  let nightCv = null, ng = null;
  const beams = {};                                     // flashlight directions, eased so turning looks smooth

  function init(h) {
    hooks = h || {};
    hud = $('np-hud'); scoreEl = $('np-score'); timeEl = $('np-time'); endBtn = $('np-end'); hintEl = $('np-hint');
    card = $('np-card'); cardTitle = $('np-card-title'); cardBody = $('np-card-body'); goBtn = $('np-go'); noBtn = $('np-no');
    goBtn.addEventListener('click', () => { SFX.init(); if (cardReady() && st.card.go) st.card.go(); });
    noBtn.addEventListener('click', () => { if (cardReady() && st.card.no) st.card.no(); });
    endBtn.addEventListener('click', () => { SFX.play('cursor'); askEnd(); });
  }
  const send = m => { if (hooks.send) hooks.send(m); };
  const now0 = () => performance.now();
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const active = () => !!st && st.phase !== 'offer';
  const playing = () => !!st && (st.phase === 'count' || st.phase === 'play');

  // ------------------------------------------------------------------ cards
  const cardReady = () => st && st.card && now0() >= st.readyAt;
  function setCard(title, lines, go, no) {
    st.card = { go: go && go.fn, no: no && no.fn };
    card.classList.remove('hidden');
    cardTitle.textContent = T(title);
    cardBody.textContent = '';
    for (const l of lines) {
      if (l.big != null) { const d = document.createElement('div'); d.className = 'big'; d.textContent = l.big; cardBody.appendChild(d); continue; }
      const p = document.createElement('p'); if (l.cls) p.className = l.cls; p.innerHTML = T(l.html); cardBody.appendChild(p);
    }
    goBtn.classList.toggle('hidden', !go); noBtn.classList.toggle('hidden', !no);
    if (go) goBtn.textContent = T(go.text);
    if (no) noBtn.textContent = T(no.text);
    if (hooks.onCard) hooks.onCard();
  }
  function hideCard() { card.classList.add('hidden'); if (st) st.card = null; }
  function addLine(html, cls) { const p = document.createElement('p'); if (cls) p.className = cls; p.innerHTML = T(html); cardBody.appendChild(p); }

  function offer() {                                    // the solo start screen
    if (st) return;
    st = { mode: 'solo', phase: 'offer', readyAt: now0() + 150, card: null };
    if (hooks.onOpen) hooks.onOpen();
    setCard('NIGHT PATROL', [
      { html: 'Night falls on campus, and some students sneak off to <b>SMOKE</b> in quiet corners.' },
      { html: 'Look for the glowing cigarettes and walk right up to a smoker to <b>CATCH</b> them.' },
      { html: 'Sneak up from <b>BEHIND</b>. From the front they see you coming, and <b>RUNNING</b> (Shift) is loud.' },
      { html: 'The <b>ORANGE AREA</b> around a smoker shows where they will notice you. Stay out of it, or come from behind.' },
      { html: 'A spooked smoker runs off. Only running is fast enough to catch up.' },
      { html: T('Catch <b>8</b> in <b>3 MINUTES</b>: <b>{n} COINS</b> each, <b>+{bonus}</b> for catching them all.', { n: REWARD, bonus: BONUS }) },
      { html: T('YOUR BEST: <b>{n}</b>', { n: (best | 0) + '/8' }) }
    ], { text: 'START', fn: requestSolo }, { text: 'NOT NOW', fn: () => close() });
  }
  function requestSolo() {
    st.phase = 'wait'; hideCard();
    send({ t: 'np_solo' });
    setTimeout(() => { if (st && st.phase === 'wait') { close(); if (hooks.toast) hooks.toast('The server did not answer. Try again.'); } }, 5000);
  }
  function askEnd() {                                   // the END button on the HUD
    if (!playing() || st.card) return;
    if (st.mode === 'solo') {
      setCard('END PATROL?', [{ html: 'You keep the coins for the smokers you caught so far.' }],
        { text: 'END PATROL', fn: () => { hideCard(); send({ t: 'np_quit' }); } }, { text: 'KEEP GOING', fn: hideCard });
    } else {
      setCard('LEAVE THE PATROL?', [{ html: T('Leaving now counts as a loss: <b>{name}</b> gets your bet.', { name: esc(st.names[1 - st.you]) }) }],
        { text: 'LEAVE', fn: () => close() }, { text: 'KEEP GOING', fn: hideCard });
    }
  }

  // ------------------------------------------------------------------ the patrol (from the server)
  function makeSmoker(s) {
    return { id: s.id, look: s.look, map: 'campus', x: s.x, y: s.y, fromX: s.x, fromY: s.y, dir: s.dir, moving: false,
      t0: 0, dur: FLEE_MS, foot: 0, state: s.state, alertUntil: 0, caughtAt: 0, puff: Math.random() * 1800, smoker: true };
  }
  function start(msg) {                                 // np_start (solo) or lr_start with game: 'patrol'
    const now = now0(), you = msg.you | 0;
    st = {
      mode: msg.t === 'np_start' ? 'solo' : 'mp', phase: 'count', you, code: msg.code,
      playAt: now + msg.startIn, endAt: now + msg.startIn + msg.duration, duration: msg.duration, total: msg.total | 0,
      names: (msg.names || []).map(String), ids: msg.ids || [], bet: msg.bet | 0, scores: [0, 0],
      smokers: new Map(), floaters: [], flash: null, lastCount: 4, card: null, readyAt: 0
    };
    for (const s of msg.smokers || []) st.smokers.set(s.id, makeSmoker(s));
    hideCard();
    hud.classList.remove('hidden');
    document.body.classList.add('patrol');
    hint('Sneak up from behind. Running is loud!', 7000);
    updateHud(now);
    if (hooks.onStart) hooks.onStart();
  }
  function onNet(msg) {
    if (!st || st.phase === 'offer') return;
    const now = now0();
    switch (msg.t) {
      case 'np_upd':
        for (const s of msg.s || []) {
          let e = st.smokers.get(s.id);
          if (!e) { st.smokers.set(s.id, makeSmoker(s)); continue; }
          if (e.state === 'smoke' && s.state === 'flee') {         // a smoker saw someone and is running off
            e.alertUntil = now + 1500;
            const mine = !hooks.near || hooks.near(s.x, s.y, 8);
            st.flash = { text: 'SMOKER FLEEING!', col: '#ff8a3a', until: now + 1500 };
            SFX.play('spotted');
            hint(mine ? 'A smoker spotted you and is running away! Run after them!' : 'A smoker is running away! Follow the red arrow.', 3000);
          } else if (e.state === 'flee' && s.state === 'settle') {  // ...and stopped running, out of earshot
            hint('The smoker stopped running and is catching their breath. Sneak up from behind!', 3000);
          }
          if (e.x !== s.x || e.y !== s.y) {
            if (Math.abs(s.x - e.x) + Math.abs(s.y - e.y) === 1 && hooks.startMove) hooks.startMove(e, s.x, s.y, s.ms || FLEE_MS, now);
            else { e.x = e.fromX = s.x; e.y = e.fromY = s.y; e.moving = false; }
          }
          e.dir = s.dir; e.state = s.state;
        }
        break;
      case 'np_caught': {
        const e = st.smokers.get(msg.id);
        st.scores = (msg.scores || st.scores).map(n => n | 0);
        const mine = msg.by === st.you;
        if (e) {
          e.state = 'caught'; e.caughtAt = now; e.dir = 'down';
          st.floaters.push({ x: e.x, y: e.y, t0: now, text: mine ? '+1' : T('BUSTED'), col: mine ? '#ffe066' : '#ffffff' });
        }
        SFX.play(mine ? 'whistle' : 'bump');
        if (!mine && st.mode === 'mp') hint(T('{name} caught one!', { name: st.names[1 - st.you] }), 2200);
        updateHud(now);
        break;
      }
      case 'np_end': {                                  // solo results
        if (st.mode !== 'solo') return;
        const caught = msg.caught | 0, total = msg.total | 0 || st.total;
        const reward = caught * REWARD + (caught >= total ? BONUS : 0);
        const newBest = caught > best;
        if (newBest) best = caught;
        st.phase = 'done'; st.readyAt = now + 700; st.scores = [caught, 0];
        if (hooks.onSolo) hooks.onSolo(caught, reward);
        SFX.play('end');
        setCard(caught >= total ? 'ALL CAUGHT!' : (msg.timeLeft > 0 ? 'PATROL ENDED' : "TIME'S UP!"), [
          { big: caught + '/' + total },
          { html: caught === 1 ? 'smoker caught' : 'smokers caught' },
          { html: T('<b>+{n} COINS</b>', { n: reward }) + (caught >= total ? ' ' + T('(with the +{n} bonus)', { n: BONUS }) : '') },
          { html: newBest ? '<b>NEW BEST!</b>' : T('Your best: <b>{n}</b>', { n: best + '/' + total }) },
          { html: rating(caught, total) }
        ], { text: 'PATROL AGAIN', fn: requestSolo }, { text: 'DONE', fn: () => close() });
        updateHud(now);
        break;
      }
      case 'lr_end': {                                  // multiplayer results
        if (st.mode !== 'mp') return;
        st.phase = 'done'; st.readyAt = now + 700;
        st.scores = (msg.scores || st.scores).map(n => n | 0);
        const me = st.you, op = 1 - me;
        const result = msg.winner === -1 ? 'DRAW!' : (msg.winner === me ? 'YOU WIN!' : 'YOU LOSE');
        SFX.play(msg.winner === me ? 'end' : 'tick');
        setCard(result, [
          { html: esc(st.names[me]) + ' <b>' + st.scores[me] + '</b> &nbsp;-&nbsp; <b>' + st.scores[op] + '</b> ' + esc(st.names[op]) },
          { html: msg.winner === -1 ? 'Both bets returned.' : (msg.winner === me ? T('<b>+{n} COINS</b>', { n: st.bet }) : T('-{n} COINS', { n: st.bet })) },
          { html: T('{mode} - BET {n}', { mode: T('NIGHT PATROL'), n: st.bet }), cls: 'dim' }
        ], { text: 'REMATCH', fn: askRematch }, { text: 'LEAVE', fn: () => close() });
        updateHud(now);
        break;
      }
      case 'lr_rematch':
        if (st.mode === 'mp' && st.phase === 'done' && st.card) addLine(T('<b>{name}</b> wants a rematch!', { name: esc(msg.name) }));
        break;
      case 'lr_poor':
        if (st.mode === 'mp' && st.card) addLine(esc(T(msg.key || msg.text, msg.vars)), 'dim');
        break;
      case 'lr_left':
        if (st.mode !== 'mp') return;
        st.roomGone = true; st.phase = 'done'; st.readyAt = now + 300;
        setCard('PATROL OVER', [
          { html: msg.expired ? 'The room expired.' : T('<b>{name}</b> left the patrol.', { name: esc(msg.name || T('Your friend')) }) },
          { html: msg.during ? T('You win by default! <b>+{n} COINS</b>', { n: st.bet }) : '', cls: 'dim' }
        ], null, { text: 'DONE', fn: () => close() });
        break;
    }
  }
  function askRematch() {
    const have = hooks.coins ? hooks.coins() : 0;
    if (have < st.bet) { addLine(T('You need {n} coins for a rematch. You have {have}.', { n: st.bet, have }), 'dim'); return; }
    send({ t: 'lr_rematch', coins: have });
    setCard('REMATCH', [{ html: T('Waiting for <b>{name}</b>...', { name: esc(st.names[1 - st.you]) }) }], null, { text: 'LEAVE', fn: () => close() });
  }
  function rating(n, total) {
    if (n >= total) return 'Not a single cigarette left burning. Legendary!';
    if (n >= 6) return 'The campus guards want your autograph.';
    if (n >= 4) return 'A sharp-eyed patrol.';
    if (n >= 2) return 'Getting the hang of sneaking.';
    return 'Tip: walk up from behind, then run the last steps.';
  }
  // silent: the server already forgot the patrol (we reconnected)
  function close(silent) {
    if (!st) return;
    if (!silent) {
      if (st.mode === 'mp' && st.phase !== 'offer' && !st.roomGone) send({ t: 'lr_leave' });
      else if (st.mode === 'solo' && playing()) send({ t: 'np_quit' });
    }
    st = null;
    card.classList.add('hidden');
    hud.classList.add('hidden');
    document.body.classList.remove('patrol');
    if (hooks.onClose) hooks.onClose();
  }
  function hint(text, ms) {
    hintEl.textContent = T(text);
    hintEl.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.remove('show'), ms || 2500);
  }

  // ------------------------------------------------------------------ input
  function key(e) {
    if (!st || !st.card) return false;
    const c = e.code;
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat && cardReady() && st.card.go) st.card.go(); }
    else if (c === 'Escape' || c === 'KeyX') { e.preventDefault(); if (cardReady() && st.card.no) st.card.no(); }
    return true;
  }

  // ------------------------------------------------------------------ per frame
  function update(now) {
    const dt = Math.min(100, Math.max(0, now - (lastTs || now)));
    lastTs = now;
    const target = st && st.phase !== 'offer' && st.phase !== 'wait' ? 1 : 0;   // night falls during the countdown
    const step = dt / 1600;
    nightLv = target > nightLv ? Math.min(target, nightLv + step) : Math.max(target, nightLv - step);
    if (!st || st.phase === 'offer' || st.phase === 'wait') return;
    if (st.phase === 'count') {
      const left = Math.ceil((st.playAt - now) / 1000);
      if (left !== st.lastCount && left > 0) { st.lastCount = left; SFX.play('tick'); }
      if (now >= st.playAt) { st.phase = 'play'; SFX.play('go'); }
    }
    for (const [id, e] of st.smokers) if (e.state === 'caught' && now - e.caughtAt > 1500) st.smokers.delete(id);
    st.floaters = st.floaters.filter(f => now - f.t0 < 1100);
    updateHud(now);
  }
  function updateHud(now) {
    const set = (el, v) => { v = String(v); if (el.textContent !== v) el.textContent = v; };
    const ms = st.phase === 'count' ? st.duration : st.phase === 'done' ? 0 : Math.max(0, st.endAt - now);
    const sec = Math.ceil(ms / 1000);
    set(timeEl, Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'));
    timeEl.classList.toggle('low', st.phase === 'play' && sec <= 20);
    if (st.mode === 'solo') set(scoreEl, T('CAUGHT {n}', { n: st.scores[0] + '/' + st.total }));
    else {
      const me = st.scores[st.you], op = st.scores[1 - st.you], left = st.total - me - op;
      set(scoreEl, T('YOU {me}  {name} {op}  LEFT {left}', { me, op, left, name: String(st.names[1 - st.you] || T('FRIEND')).toUpperCase().slice(0, 8) }));
    }
    set(endBtn, T(st.mode === 'solo' ? 'END' : 'LEAVE'));
    endBtn.disabled = !playing();
  }

  // ------------------------------------------------------------------ drawing (called by game.js)
  function lamps() {
    if (!lampCache) { const m = hooks.campus ? hooks.campus() : null; lampCache = m ? m.objects.filter(o => o.type === 'lamppost') : []; }
    return lampCache;
  }
  function smokers() { return st && st.phase !== 'offer' && st.phase !== 'wait' ? [...st.smokers.values()] : []; }
  function smokerAt(x, y) {
    if (!st || !st.smokers) return false;
    for (const e of st.smokers.values()) if (e.state !== 'caught' && e.x === x && e.y === y) return true;
    return false;
  }
  const isSmoking = e => e.state === 'smoke' || e.state === 'flee';    // they run off with the cigarette still lit
  // v: { S, camX, camY, w, h, now, lights: [{ key, x, y, dir }] } - x, y in tiles (may be fractional)
  function drawNight(ctx, v) {
    if (nightLv <= 0.002) return;
    const { S, w, h, now } = v, T = 16 * S;
    if (!nightCv) { nightCv = document.createElement('canvas'); ng = nightCv.getContext('2d'); }
    if (nightCv.width !== w || nightCv.height !== h) { nightCv.width = w; nightCv.height = h; }
    const g = ng;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(5, 8, 26, ' + (DARK * nightLv).toFixed(3) + ')';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, k) => {
      if (x < -r || y < -r || x > w + r || y > h + r) return;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,' + k + ')'); gr.addColorStop(0.5, 'rgba(0,0,0,' + (k * 0.85) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const sx = tx => (tx * 16 + 8 - v.camX) * S, sy = ty => (ty * 16 + 6 - v.camY) * S;
    for (const l of lamps()) hole(sx(l.x), sy(l.y) - 2 * S, 2.9 * T, 0.95);
    for (const p of v.lights) {                          // flashlights: a small circle around you, a big one ahead
      const [tx, ty] = W.DIRS[p.dir] || [0, 1], b = beams[p.key] || (beams[p.key] = { x: tx, y: ty });
      const k = Math.min(1, (v.dt || 16) / 110);
      b.x += (tx - b.x) * k; b.y += (ty - b.y) * k;
      const x = sx(p.x), y = sy(p.y);
      hole(x, y, 2.3 * T, 1);
      hole(x + b.x * 2.6 * T, y + b.y * 2.6 * T, 3.5 * T, 0.95);
    }
    for (const e of smokers()) if (isSmoking(e)) { const [px, py] = v.entPos(e, now); hole(sx(px), sy(py), 1.1 * T, 0.45); }
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCv, 0, 0);
    // warm light under the lamps
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps()) {
      const x = sx(l.x), y = sy(l.y) - 2 * S, r = 2.6 * T;
      if (x < -r || y < -r || x > w + r || y > h + r) continue;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,196,110,' + (0.16 * nightLv).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,196,110,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      const hx = sx(l.x), hy = (l.y * 16 - 9 - v.camY) * S, hr = 1.2 * T;   // the lamp head itself
      const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
      hg.addColorStop(0, 'rgba(255,240,170,' + (0.5 * nightLv).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(255,240,170,0)');
      ctx.fillStyle = hg; ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    }
    ctx.restore();
  }
  // the noticing area: every tile where standing (or running) makes that smoker run off
  function drawZones(ctx, v) {
    if (st.phase !== 'play' && st.phase !== 'count') return;
    const { S, now } = v, m = hooks.campus ? hooks.campus() : null, run = !!v.running;
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    ctx.fillStyle = run ? 'rgba(255, 70, 50, ' + (0.2 + 0.08 * pulse).toFixed(3) + ')' : 'rgba(255, 150, 60, ' + (0.18 + 0.08 * pulse).toFixed(3) + ')';
    for (const e of st.smokers.values()) {
      if (e.state !== 'smoke' && e.state !== 'settle') continue;
      if (Math.hypot(e.x - v.meX, e.y - v.meY) > ZONE_SHOW) continue;
      const [fx, fy] = FACING[e.dir] || FACING.down, R = Math.ceil(SEE_RUN);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy);
        if (!d) continue;
        const facing = (dx * fx + dy * fy) / d;
        const sight = run ? SEE_RUN : facing > 0.3 ? SEE_FRONT : facing < -0.3 ? SEE_BACK : SEE_SIDE;
        if (d > sight) continue;
        const tx = e.x + dx, ty = e.y + dy;
        if (m && window.WORLD.isSolid(m, tx, ty)) continue;
        ctx.fillRect(Math.round((tx * 16 + 1 - v.camX) * S), Math.round((ty * 16 + 1 - v.camY) * S), 14 * S, 14 * S);   // one square per tile
      }
    }
  }
  // embers, smoke, "!" alerts, floating text, the arrow to the nearest smoker and the countdown: drawn on top of the dark
  function drawOver(ctx, v) {
    if (!st || st.phase === 'offer' || st.phase === 'wait') return;
    const { S, w, h, now } = v;
    drawZones(ctx, v);
    const R = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), ww, hh); };
    let nearest = null, nd = Infinity, runner = null, rd = Infinity;
    for (const e of smokers()) {
      const [px, py] = v.entPos(e, now);
      const X = (px * 16 - v.camX) * S, Y = (py * 16 - 4 - v.camY) * S;       // sprite top-left on screen
      const onScreen = X > -16 * S && Y > -16 * S && X < w && Y < h;
      if (isSmoking(e)) {
        if (onScreen) {
          const [hx, hy] = HAND[e.dir] || HAND.down, ex = X + hx * S, ey = Y + hy * S;
          const fl = 0.75 + 0.25 * Math.sin(now / 80 + e.id * 1.7);
          if (e.dir !== 'up') { R(ex - 2 * S, ey, 2 * S, S, '#d8d8d0'); }
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const r = 5 * S, gr = ctx.createRadialGradient(ex + S / 2, ey + S / 2, 0, ex + S / 2, ey + S / 2, r);
          gr.addColorStop(0, 'rgba(255,140,50,' + (0.75 * fl).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.fillStyle = gr; ctx.fillRect(ex - r, ey - r, r * 2, r * 2);
          ctx.restore();
          R(ex, ey, S, S, fl > 0.85 ? '#fff0a0' : '#ff7a2a');
          for (let k = 0; k < 3; k++) {                  // little puffs of smoke drifting up
            const t = ((now + e.puff + k * 600) % 1800) / 1800;
            const px2 = ex + Math.sin(t * 5 + k * 2 + e.id) * 2.5 * S, py2 = ey - 2 * S - t * 13 * S;
            ctx.fillStyle = 'rgba(205,210,225,' + (0.45 * (1 - t)).toFixed(3) + ')';
            const sz = Math.max(1, Math.round((1.5 + t * 1.5) * S));
            ctx.fillRect(Math.round(px2), Math.round(py2), sz, sz);
          }
        } else if (st.phase === 'play') {
          const d = Math.hypot(px - v.meX, py - v.meY);
          if (e.state === 'flee') { if (d < rd) { rd = d; runner = [X + 8 * S, Y + 8 * S]; } }
          else if (d < nd) { nd = d; nearest = [X + 8 * S, Y + 8 * S]; }
        }
      }
      if (onScreen && (now < e.alertUntil || e.state === 'flee')) {           // a "!" over a smoker who is running away
        const bob = Math.round(Math.sin(now / 90)) * S;
        ctx.drawImage(A.emoteIcon('!'), X + S, Y - 15 * S + bob, 14 * S, 14 * S);
      }
    }
    const fs = Math.max(8, Math.round(S * 2.8));
    ctx.font = I18N.canvasFont(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.round(fs / 2.5)); ctx.strokeStyle = 'rgba(20,20,34,0.95)';
    for (const f of st.floaters) {
      const t = (now - f.t0) / 1100, x = (f.x * 16 + 8 - v.camX) * S, y = (f.y * 16 - 6 - v.camY - t * 16) * S;
      ctx.globalAlpha = Math.min(1, 2 * (1 - t));
      ctx.strokeText(f.text, x, y); ctx.fillStyle = f.col; ctx.fillText(f.text, x, y);
      ctx.globalAlpha = 1;
    }
    if (runner) drawArrow(ctx, v, runner, now, '#ff4a3a');                // a smoker running away: red arrow
    else if (nearest && nd < 60) drawArrow(ctx, v, nearest, now, '#ff9a3a');
    const fl = st.flash;
    if (fl && now < fl.until && st.phase === 'play') bigText(ctx, v, fl.text, fl.col, Math.min(1, (fl.until - now) / 300));
    else if (st.phase === 'count') bigText(ctx, v, String(Math.max(1, Math.ceil((st.playAt - now) / 1000))));
    else if (st.phase === 'play' && now - st.playAt < 700) bigText(ctx, v, 'GO!');
  }
  function drawArrow(ctx, v, [tx, ty], now, col) {      // points at the nearest glowing cigarette (or runaway) off screen
    const { S, w, h } = v, cx = w / 2, cy = h / 2, dx = tx - cx, dy = ty - cy;
    const m = 22 * S, k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k, y = cy + dy * k, a = Math.atan2(dy, dx), s = 6 * S;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now / 200);
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.8, -s * 0.75); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s * 0.8, s * 0.75); ctx.closePath();
    ctx.lineWidth = Math.max(2, S); ctx.strokeStyle = 'rgba(20,20,34,0.95)'; ctx.stroke();
    ctx.fillStyle = col || '#ff9a3a'; ctx.fill();
    ctx.restore();
  }
  function bigText(ctx, v, s, col, alpha) {
    const fs = Math.round(v.S * (s.length > 4 ? 7 : 12));
    ctx.save();
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.font = I18N.canvasFont(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.round(fs / 4); ctx.strokeStyle = 'rgba(20,20,34,0.95)';
    s = T(s);
    ctx.strokeText(s, v.w / 2, v.h * 0.38); ctx.fillStyle = col || '#ffe066'; ctx.fillText(s, v.w / 2, v.h * 0.38);
    ctx.restore();
  }

  window.Patrol = {
    init, offer, start, onNet, key, update, close, drawNight, drawOver, smokers, smokerAt,
    setBest: n => { best = Math.max(0, n | 0); }, getBest: () => best,
    active, hasCard: () => !!(st && st.card), night: () => nightLv, others: () => (st && st.mode === 'mp' ? st.ids.filter((id, i) => i !== st.you) : []),
    state: () => st                                       // for debugging
  };
})();
