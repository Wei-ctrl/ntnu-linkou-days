/* Brightleaf Academy Online - "Class Rush", the race-to-class mini game.
   You overslept! The school day has 5 periods. Each period names a class and its room somewhere on
   campus; get inside the room before the bell rings. Arrows show the way (doors and stairs included)
   and the classroom glows when you are on its floor.
     - Hall monitors pace the hallways of the teaching buildings. Run near one and you are stopped.
     - Room change: now and then a class moves to another room halfway through the period.
   Modes
     solo - 4 coins per class on time, +1 for every 3 seconds to spare, +10 for a perfect day.
     mp   - a room with a bet. Same schedule for both; first in gets 2 points, second (on time) 1. */
(function () {
  'use strict';
  const SFX = window.SFX, A = window.ART;
  const $ = id => document.getElementById(id);
  const FONT = '"Press Start 2P", monospace';
  const REWARD = 4, SPARE_PER_COIN = 3000, PERFECT = 10;
  const MONITOR_LOOK = { skin: 1, hair: 7, hs: 0, shirt: 6, bag: 0 };

  let hooks = {}, st = null, best = 0, hintTimer = null;
  let hud, perEl, subjEl, marksEl, timeEl, endBtn, destEl, hintEl, card, cardTitle, cardBody, goBtn, noBtn;

  function init(h) {
    hooks = h || {};
    hud = $('cr-hud'); perEl = $('cr-period'); subjEl = $('cr-subject'); marksEl = $('cr-marks'); timeEl = $('cr-time');
    endBtn = $('cr-end'); destEl = $('cr-dest'); hintEl = $('cr-hint');
    card = $('cr-card'); cardTitle = $('cr-card-title'); cardBody = $('cr-card-body'); goBtn = $('cr-go'); noBtn = $('cr-no');
    goBtn.addEventListener('click', () => { SFX.init(); if (cardReady() && st.card.go) st.card.go(); });
    noBtn.addEventListener('click', () => { if (cardReady() && st.card.no) st.card.no(); });
    endBtn.addEventListener('click', () => { SFX.play('cursor'); askEnd(); });
  }
  const send = m => { if (hooks.send) hooks.send(m); };
  const now0 = () => performance.now();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const active = () => !!st && st.phase !== 'offer';
  const playing = () => !!st && (st.phase === 'count' || st.phase === 'play');
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ------------------------------------------------------------------ cards
  const cardReady = () => st && st.card && now0() >= st.readyAt;
  function setCard(title, lines, go, no) {
    st.card = { go: go && go.fn, no: no && no.fn };
    card.classList.remove('hidden');
    cardTitle.textContent = title;
    cardBody.textContent = '';
    for (const l of lines) {
      if (l.big != null) { const d = document.createElement('div'); d.className = 'big'; d.textContent = l.big; cardBody.appendChild(d); continue; }
      const p = document.createElement('p'); if (l.cls) p.className = l.cls; p.innerHTML = l.html; cardBody.appendChild(p);
    }
    goBtn.classList.toggle('hidden', !go); noBtn.classList.toggle('hidden', !no);
    if (go) goBtn.textContent = go.text;
    if (no) noBtn.textContent = no.text;
    if (hooks.onCard) hooks.onCard();
  }
  function hideCard() { card.classList.add('hidden'); if (st) st.card = null; }
  function addLine(html, cls) { const p = document.createElement('p'); if (cls) p.className = cls; p.innerHTML = html; cardBody.appendChild(p); }

  function offer() {                                    // the solo start screen
    if (st) return;
    st = { mode: 'solo', phase: 'offer', readyAt: now0() + 150, card: null };
    if (hooks.onOpen) hooks.onOpen();
    setCard('CLASS RUSH', [
      { html: 'You overslept! Today you have <b>5 CLASSES</b> all over campus.' },
      { html: 'Each period shows a class and its room. Get inside before the <b>BELL</b> rings. Arrows show the way, through doors and up the stairs.' },
      { html: '<b>HALL MONITORS</b> watch the hallways. Don\'t run (Shift) near them or they stop you!' },
      { html: 'Watch out: sometimes a class <b>CHANGES ROOMS</b> at the last minute.' },
      { html: '<b>' + REWARD + ' COINS</b> per class on time, +1 for every 3 seconds to spare, <b>+' + PERFECT + '</b> for a perfect day.' },
      { html: 'YOUR BEST: <b>' + (best | 0) + '/5</b>' }
    ], { text: 'START', fn: requestSolo }, { text: 'NOT NOW', fn: () => close() });
  }
  function requestSolo() {
    st.phase = 'wait'; hideCard();
    send({ t: 'cr_solo' });
    setTimeout(() => { if (st && st.phase === 'wait') { close(); if (hooks.toast) hooks.toast('The server did not answer. Try again.'); } }, 5000);
  }
  function askEnd() {
    if (!playing() || st.card) return;
    if (st.mode === 'solo') {
      setCard('GO HOME EARLY?', [{ html: 'You keep the coins for the classes you made so far.' }],
        { text: 'GO HOME', fn: () => { hideCard(); send({ t: 'cr_quit' }); } }, { text: 'KEEP GOING', fn: hideCard });
    } else {
      setCard('LEAVE THE RACE?', [{ html: 'Leaving now counts as a loss: <b>' + esc(st.names[1 - st.you]) + '</b> gets your bet.' }],
        { text: 'LEAVE', fn: () => close() }, { text: 'KEEP GOING', fn: hideCard });
    }
  }

  // ------------------------------------------------------------------ the day (from the server)
  function makeMonitor(m) {
    return { id: 'mon' + m.id, mid: m.id, look: MONITOR_LOOK, map: m.map, x: m.x, y: m.y, fromX: m.x, fromY: m.y, dir: m.dir, moving: false, t0: 0, dur: 450, foot: 0, monitor: true };
  }
  function start(msg) {                                 // cr_start (solo) or lr_start with game: 'class'
    const now = now0(), you = msg.you | 0;
    st = {
      mode: msg.t === 'cr_start' ? 'solo' : 'mp', phase: 'count', you, code: msg.code,
      playAt: now + msg.startIn, periods: msg.periods | 0 || 5, names: (msg.names || []).map(String), ids: msg.ids || [],
      bet: msg.bet | 0, scores: [0, 0], wake: String(msg.wake || ''), period: null, marks: [], to: null, headKey: '', head: null,
      monitors: new Map(), flash: null, frozenUntil: 0, lastCount: 4, lastTick: 99, card: null, readyAt: 0
    };
    for (const m of msg.monitors || []) st.monitors.set(m.id, makeMonitor(m));
    hideCard();
    hud.classList.remove('hidden');
    document.body.classList.add('classrush');
    hint('You overslept in ' + st.wake + '! Hurry to class!', 4000);
    updateHud(now);
    if (hooks.onStart) hooks.onStart();
  }
  function onNet(msg) {
    if (!st || st.phase === 'offer') return;
    const now = now0();
    switch (msg.t) {
      case 'cr_period': {
        st.period = { n: msg.n, subject: msg.subject, room: msg.room, building: msg.building, target: msg.target, rect: msg.rect, endAt: now + msg.endsIn, arrived: false };
        st.to = hooks.nav ? hooks.nav().searchTo(msg.target) : null;
        st.headKey = ''; st.lastTick = 99;
        if (msg.changed) {
          st.flash = { text: 'ROOM CHANGE!', col: '#ffb040', until: now + 1600 };
          SFX.play('spotted');
          hint(msg.subject + ' moved from ' + msg.from + '!', 3500);
        } else if (msg.n > 1 || now >= st.playAt) SFX.play('bell');
        updateHud(now);
        break;
      }
      case 'cr_arrive': {
        st.scores = (msg.scores || st.scores).map(n => n | 0);
        const mine = msg.by === st.you;
        if (mine && st.period) {
          st.period.arrived = true;
          st.marks[msg.n - 1] = { ok: true, place: msg.place, spare: msg.spare };
          st.flash = { text: st.mode === 'mp' && msg.place === 1 ? 'FIRST!' : 'ON TIME!', col: '#7ee08a', until: now + 1400 };
          SFX.play('end');
        } else if (!mine) hint(st.names[1 - st.you] + (msg.place === 1 ? ' got there first!' : ' made it too.'), 2200);
        updateHud(now);
        break;
      }
      case 'cr_late':
        if ((msg.who || []).includes(st.you)) {
          st.marks[msg.n - 1] = { ok: false };
          st.flash = { text: 'LATE!', col: '#ff6a5a', until: now + 1400 };
          SFX.play('buzz');
        }
        if (st.period) st.period.endAt = now;
        updateHud(now);
        break;
      case 'cr_mon':
        for (const m of msg.m || []) {
          let e = st.monitors.get(m.id);
          if (!e) { st.monitors.set(m.id, makeMonitor(m)); continue; }
          if (e.x !== m.x || e.y !== m.y) {
            if (Math.abs(m.x - e.x) + Math.abs(m.y - e.y) === 1 && hooks.startMove) hooks.startMove(e, m.x, m.y, 420, now);
            else { e.x = e.fromX = m.x; e.y = e.fromY = m.y; e.moving = false; }
          }
          e.dir = m.dir;
        }
        break;
      case 'cr_caught': {
        const e = st.monitors.get(msg.id);
        if (e) { e.emote = { e: '!', until: now + 1600 }; if (msg.mon) e.dir = msg.mon.dir; }
        if (msg.by === st.you) {
          st.frozenUntil = now + (msg.ms | 0);
          SFX.play('whistle');
          hint('NO RUNNING IN THE HALLWAY!', 2000);
          if (hooks.onFrozen) hooks.onFrozen();
        }
        break;
      }
      case 'cr_end': {                                  // solo results
        if (st.mode !== 'solo') return;
        const log = msg.log || [], onTime = msg.onTime | 0, periods = msg.periods | 0 || st.periods;
        let reward = 0;
        for (const l of log) if (l.spare >= 0) reward += REWARD + Math.floor(l.spare / SPARE_PER_COIN);
        if (onTime >= periods) reward += PERFECT;
        const newBest = onTime > best;
        if (newBest) best = onTime;
        st.phase = 'done'; st.readyAt = now + 700; st.period = null;
        if (hooks.onSolo) hooks.onSolo(onTime, reward);
        SFX.play('end');
        const lines = [
          { big: onTime + '/' + periods },
          { html: onTime === 1 ? 'class on time' : 'classes on time' },
          { html: '<b>+' + reward + ' COINS</b>' + (onTime >= periods ? ' (with the +' + PERFECT + ' perfect day bonus)' : '') },
          { html: newBest ? '<b>NEW BEST!</b>' : 'Your best: <b>' + best + '/' + periods + '</b>' }
        ];
        const rows = log.map((l, i) => (i + 1) + '. ' + esc(l.subject) + ' ' + (l.spare >= 0 ? '<b>ON TIME</b> +' + (l.spare / 1000).toFixed(1) + 's' : 'LATE')).join('<br>');
        if (rows) lines.push({ html: rows, cls: 'dim' });
        lines.push({ html: rating(onTime, periods) });
        setCard(log.length < periods ? 'WENT HOME EARLY' : "SCHOOL'S OUT!", lines, { text: 'PLAY AGAIN', fn: requestSolo }, { text: 'DONE', fn: () => close() });
        updateHud(now);
        break;
      }
      case 'lr_end': {                                  // multiplayer results
        if (st.mode !== 'mp') return;
        st.phase = 'done'; st.readyAt = now + 700; st.period = null;
        st.scores = (msg.scores || st.scores).map(n => n | 0);
        const me = st.you, op = 1 - me;
        const result = msg.winner === -1 ? 'DRAW!' : (msg.winner === me ? 'YOU WIN!' : 'YOU LOSE');
        SFX.play(msg.winner === me ? 'end' : 'tick');
        setCard(result, [
          { html: esc(st.names[me]) + ' <b>' + st.scores[me] + '</b> &nbsp;-&nbsp; <b>' + st.scores[op] + '</b> ' + esc(st.names[op]) },
          { html: 'First to class: 2 points. Second, still on time: 1 point.', cls: 'dim' },
          { html: msg.winner === -1 ? 'Both bets returned.' : (msg.winner === me ? '<b>+' + st.bet + ' COINS</b>' : '-' + st.bet + ' COINS') },
          { html: 'CLASS RUSH - BET ' + st.bet, cls: 'dim' }
        ], { text: 'REMATCH', fn: askRematch }, { text: 'LEAVE', fn: () => close() });
        updateHud(now);
        break;
      }
      case 'lr_rematch':
        if (st.mode === 'mp' && st.phase === 'done' && st.card) addLine('<b>' + esc(msg.name) + '</b> wants a rematch!');
        break;
      case 'lr_poor':
        if (st.mode === 'mp' && st.card) addLine(esc(msg.text), 'dim');
        break;
      case 'lr_left':
        if (st.mode !== 'mp') return;
        st.roomGone = true; st.phase = 'done'; st.readyAt = now + 300; st.period = null;
        setCard('RACE OVER', [
          { html: msg.expired ? 'The room expired.' : '<b>' + esc(msg.name || 'Your friend') + '</b> left the race.' },
          { html: msg.during ? 'You win by default! <b>+' + st.bet + ' COINS</b>' : '', cls: 'dim' }
        ], null, { text: 'DONE', fn: () => close() });
        break;
    }
  }
  function askRematch() {
    const have = hooks.coins ? hooks.coins() : 0;
    if (have < st.bet) { addLine('You need ' + st.bet + ' coins for a rematch. You have ' + have + '.', 'dim'); return; }
    send({ t: 'lr_rematch', coins: have });
    setCard('REMATCH', [{ html: 'Waiting for <b>' + esc(st.names[1 - st.you]) + '</b>...' }], null, { text: 'LEAVE', fn: () => close() });
  }
  function rating(n, total) {
    if (n >= total) return 'Perfect attendance! The teachers are impressed.';
    if (n >= 4) return 'Almost perfect. Set an extra alarm tomorrow!';
    if (n >= 2) return 'Tip: walk past the hall monitors, run everywhere else.';
    return 'Tip: follow the arrows, they know the stairs.';
  }
  function close(silent) {
    if (!st) return;
    if (!silent) {
      if (st.mode === 'mp' && st.phase !== 'offer' && !st.roomGone) send({ t: 'lr_leave' });
      else if (st.mode === 'solo' && playing()) send({ t: 'cr_quit' });
    }
    st = null;
    card.classList.add('hidden');
    hud.classList.add('hidden');
    document.body.classList.remove('classrush');
    if (hooks.onClose) hooks.onClose();
  }
  function hint(text, ms) {
    hintEl.textContent = text;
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
    if (!st || st.phase === 'offer' || st.phase === 'wait') return;
    if (st.phase === 'count') {
      const left = Math.ceil((st.playAt - now) / 1000);
      if (left !== st.lastCount && left > 0) { st.lastCount = left; SFX.play('tick'); }
      if (now >= st.playAt) { st.phase = 'play'; SFX.play('bell'); }
    }
    const pd = st.period;
    if (st.phase === 'play' && pd && !pd.arrived) {            // the last seconds before the bell tick
      const left = Math.ceil((pd.endAt - now) / 1000);
      if (left <= 5 && left > 0 && left !== st.lastTick) { st.lastTick = left; SFX.play('tick'); }
    }
    updateHud(now);
  }
  function updateHud(now) {
    const set = (el, v) => { v = String(v); if (el.textContent !== v) el.textContent = v; };
    const pd = st.period;
    set(perEl, pd ? 'P' + pd.n + '/' + st.periods : 'P-/' + st.periods);
    set(subjEl, pd ? pd.subject : (st.phase === 'done' ? "SCHOOL'S OUT" : '...'));
    const ms = !pd ? 0 : st.phase === 'count' ? pd.endAt - st.playAt : Math.max(0, pd.endAt - now);
    set(timeEl, pd && pd.arrived ? 'IN CLASS' : fmt(ms));
    timeEl.classList.toggle('low', !!pd && !pd.arrived && st.phase === 'play' && ms <= 5000);
    if (st.mode === 'mp') set(marksEl, 'YOU ' + st.scores[st.you] + '  ' + String(st.names[1 - st.you] || 'FRIEND').toUpperCase().slice(0, 8) + ' ' + st.scores[1 - st.you]);
    else {
      let m = '';
      for (let i = 0; i < st.periods; i++) m += st.marks[i] ? (st.marks[i].ok ? '✓' : '✗') : '·';
      set(marksEl, m);
    }
    set(destEl, pd ? (pd.arrived ? 'You made it! Next class soon...' : pd.room + (pd.room === pd.building ? '' : ', ' + pd.building)) : '');
    destEl.classList.toggle('hidden', !pd);
    set(endBtn, st.mode === 'solo' ? 'END' : 'LEAVE');
    endBtn.disabled = !playing();
  }

  // ------------------------------------------------------------------ drawing (called by game.js)
  function monitors(mapId) { return st && st.monitors && st.phase !== 'offer' && st.phase !== 'wait' ? [...st.monitors.values()].filter(e => e.map === mapId) : []; }
  function blockedAt(mapId, x, y) {
    if (!st || !st.monitors) return false;
    for (const e of st.monitors.values()) if (e.map === mapId && e.x === x && e.y === y) return true;
    return false;
  }
  function head(v) {                                   // where to go next on this map (cached per tile)
    const pd = st.period;
    if (!pd || !st.to) return null;
    const k = v.map + ',' + v.tx + ',' + v.ty + ',' + pd.n + ',' + pd.subject;
    if (k !== st.headKey) { st.headKey = k; st.head = st.to.headFrom(v.map, v.tx, v.ty); }
    return st.head;
  }
  // under everyone: the classroom you need glows when you are on its floor
  function drawWorld(ctx, v) {
    const pd = st && st.period;
    if (!pd || pd.arrived || st.phase === 'done' || v.map !== pd.target.map) return;
    const { S, now } = v, r = pd.rect, pulse = 0.5 + 0.5 * Math.sin(now / 220);
    const x = Math.round((r.x * 16 - v.camX) * S), y = Math.round((r.y * 16 - v.camY) * S), w = r.w * 16 * S, h = r.h * 16 * S;
    ctx.fillStyle = 'rgba(255, 224, 102, ' + (0.1 + 0.08 * pulse).toFixed(3) + ')';
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = Math.max(2, S);
    ctx.strokeStyle = 'rgba(255, 210, 80, ' + (0.55 + 0.4 * pulse).toFixed(3) + ')';
    ctx.setLineDash([4 * S, 3 * S]); ctx.lineDashOffset = -now / 40;
    ctx.strokeRect(x + S, y + S, w - 2 * S, h - 2 * S);
    ctx.setLineDash([]);
  }
  // on top of everything: the arrow, the countdown and the big "ON TIME!" / "LATE!" words
  function drawOver(ctx, v) {
    if (!st || st.phase === 'offer' || st.phase === 'wait') return;
    const { S, w, h, now } = v, pd = st.period;
    if (pd && !pd.arrived && st.phase !== 'done') {
      const hd = head(v);
      if (hd) {
        const onRoom = hd.map === pd.target.map && hd.x === pd.target.x && hd.y === pd.target.y;
        const X = (hd.x * 16 + 8 - v.camX) * S, Y = (hd.y * 16 + 8 - v.camY) * S;
        const visible = X > 8 * S && Y > 8 * S && X < w - 8 * S && Y < h - 8 * S;
        if (visible) marker(ctx, v, X, Y - 14 * S, onRoom ? pd.subject : 'GO', now);
        else arrow(ctx, v, X, Y, now);
      }
    }
    const fl = st.flash;
    if (fl && now < fl.until) bigText(ctx, v, fl.text, fl.col, Math.min(1, (fl.until - now) / 300));
    else if (st.phase === 'count') bigText(ctx, v, String(Math.max(1, Math.ceil((st.playAt - now) / 1000))), '#ffe066', 1);
    else if (st.phase === 'play' && now - st.playAt < 700) bigText(ctx, v, 'GO!', '#ffe066', 1);
    if (now < st.frozenUntil) {                            // stopped by a monitor: a small bar shows how long
      const left = (st.frozenUntil - now) / 1500, bw = 40 * S, bx = w / 2 - bw / 2, by = h / 2 + 14 * S;
      ctx.fillStyle = 'rgba(20,20,34,0.9)'; ctx.fillRect(bx - S, by - S, bw + 2 * S, 4 * S);
      ctx.fillStyle = '#ff7a6a'; ctx.fillRect(bx, by, Math.round(bw * Math.max(0, left)), 2 * S);
    }
  }
  function marker(ctx, v, x, y, label, now) {           // a bouncing arrow over the door or room to go to
    const S = v.S, bob = Math.round(Math.sin(now / 140) * 2) * S, s = 5 * S;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y + bob));
    ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, -s); ctx.lineTo(0, s * 0.6); ctx.closePath();
    ctx.lineWidth = Math.max(2, S); ctx.strokeStyle = 'rgba(20,20,34,0.95)'; ctx.stroke();
    ctx.fillStyle = '#ffe066'; ctx.fill();
    const fs = Math.max(8, Math.round(S * 2.6));
    ctx.font = fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.round(fs / 2.5));
    ctx.strokeText(label, 0, -s - 2 * S); ctx.fillStyle = '#ffe066'; ctx.fillText(label, 0, -s - 2 * S);
    ctx.restore();
  }
  function arrow(ctx, v, tx, ty, now) {                 // at the edge of the screen, pointing the way
    const { S, w, h } = v, cx = w / 2, cy = h / 2, dx = tx - cx, dy = ty - cy;
    const m = 22 * S, k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k, y = cy + dy * k, s = 7 * S;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx));
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(now / 180);
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.8, -s * 0.75); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s * 0.8, s * 0.75); ctx.closePath();
    ctx.lineWidth = Math.max(2, S); ctx.strokeStyle = 'rgba(20,20,34,0.95)'; ctx.stroke();
    ctx.fillStyle = '#ffe066'; ctx.fill();
    ctx.restore();
  }
  function bigText(ctx, v, s, col, alpha) {
    const fs = Math.round(v.S * (s.length > 4 ? 8 : 12));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.round(fs / 4); ctx.strokeStyle = 'rgba(20,20,34,0.95)';
    ctx.strokeText(s, v.w / 2, v.h * 0.38); ctx.fillStyle = col; ctx.fillText(s, v.w / 2, v.h * 0.38);
    ctx.restore();
  }
  // the phone's Tasks icon: a school bell
  function icon(g) {
    const { R, P, box } = A.px;
    box(g, 1, 1, 14, 14, '#2a5a8a', '#0c0c18');
    R(g, 7, 2, 2, 2, '#8a6a20');
    R(g, 5, 4, 6, 2, '#f0c040'); R(g, 4, 6, 8, 4, '#f0c040'); R(g, 3, 10, 10, 2, '#f0c040');
    R(g, 5, 5, 1, 5, '#fff0a0'); R(g, 3, 12, 10, 1, '#b07a10');
    R(g, 7, 13, 2, 1, '#8a6a20');
    P(g, 2, 5, '#ffffff'); P(g, 13, 5, '#ffffff'); P(g, 1, 8, '#ffffff'); P(g, 14, 8, '#ffffff');
  }

  window.ClassRush = {
    init, offer, start, onNet, key, update, close, drawWorld, drawOver, monitors, blockedAt, icon,
    setBest: n => { best = Math.max(0, n | 0); }, getBest: () => best,
    active, hasCard: () => !!(st && st.card), frozen: () => !!st && (st.phase === 'count' || now0() < st.frozenUntil),
    others: () => (st && st.mode === 'mp' ? st.ids.filter((id, i) => i !== st.you) : []),
    state: () => st                                       // for debugging
  };
})();
