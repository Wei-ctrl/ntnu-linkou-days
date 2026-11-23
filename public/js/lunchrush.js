/* Brightleaf Academy Online - "Lunch Rush", the canteen mini game.
   Students queue at the counter. The one at the front orders 1 main dish (A-E) and 3 side dishes
   (1-10, repeats allowed). Fill the lunch box with the right dishes: a correct box is served
   automatically and the next student steps up. Score = students served in 60 seconds.

   Modes
     single  - on your own; your personal best is saved.
     lines   - multiplayer: two counters, two lines. Same orders for both players. Most served wins.
     shared  - multiplayer: two counters, one line. Whoever finishes the box first gets the student.
   In multiplayer the server sends the orders, checks every box, keeps score and ends the match. */
(function () {
  'use strict';
  const A = window.ART, SFX = window.SFX, W = window.WORLD;
  const { R, P, E, OE, box, TX: PIXEL_TX, TW: PIXEL_TW, H } = A.px, C = A.C;
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  // words on the kitchen picture: the pixel font when it has the letters, otherwise the device's font
  const SYS = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Myanmar Text", "Noto Sans Myanmar", sans-serif';
  const pixelOk = s => !window.I18N || I18N.ascii(s);
  function TW(s, k) {
    if (pixelOk(s)) return PIXEL_TW(s, k);
    sg.font = '700 ' + Math.round(7 * (k || 1)) + 'px ' + SYS;
    return Math.ceil(sg.measureText(s).width);
  }
  function TX(g, s, x, y, c, k) {
    if (pixelOk(s)) return PIXEL_TX(g, s, x, y, c, k);
    g.font = '700 ' + Math.round(7 * (k || 1)) + 'px ' + SYS; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = c;
    g.fillText(s, x, y - Math.round(1.5 * (k || 1)));
  }

  const MAINS = [
    { key: 'A', name: 'Chicken Leg', zh: '炸雞腿' },
    { key: 'B', name: 'Pork Chop', zh: '排骨' },
    { key: 'C', name: 'Grilled Fish', zh: '烤魚' },
    { key: 'D', name: 'Braised Pork', zh: '控肉' },
    { key: 'E', name: 'Fried Shrimp', zh: '炸蝦' }
  ];
  const SIDES = [
    { key: '1', name: 'Cabbage', zh: '高麗菜' },
    { key: '2', name: 'Tomato Egg', zh: '番茄炒蛋' },
    { key: '3', name: 'Braised Egg', zh: '滷蛋' },
    { key: '4', name: 'Bean Sprouts', zh: '豆芽菜' },
    { key: '5', name: 'Broccoli', zh: '花椰菜' },
    { key: '6', name: 'Corn', zh: '玉米' },
    { key: '7', name: 'Carrot', zh: '紅蘿蔔' },
    { key: '8', name: 'Potato Leaves', zh: '地瓜葉' },
    { key: '9', name: 'Tempura', zh: '甜不辣' },
    { key: '10', name: 'Mapo Tofu', zh: '麻婆豆腐' }
  ];
  const MODE_NAMES = { lines: 'TWO LINES', shared: 'ONE LINE' };
  const ROUND_MS = 60000, COUNT_MS = 3000, LOCK_MS = 450, QUEUE = 6;
  const REWARD = 2;                              // coins per student served in single player
  const SW = 264, SH = 120, KX = 104;            // scene size; the kitchen starts at x = KX
  const ROW = { down: 0, up: 1, left: 2, right: 3 };
  const GLORIA = (W.NPCS.find(n => n.id === 'gloria') || {}).look;
  // single player: the front student stands at the counter, the rest wait in a row to the right
  const slot = i => i === 0 ? { x: 140, y: 60, dir: 'up' } : { x: 162 + (i - 1) * 20, y: 100, dir: 'left' };
  // multiplayer: short lines walking straight up to a counter (you are always on the left)
  const COL = { me: 136, opp: 216, mid: 176 }, MP_LINE = 3;
  const vslot = (x, i) => ({ x, y: 60 + i * 20, dir: 'up' });

  const $ = id => document.getElementById(id);
  let hooks = {}, best = 0, root, sg, card, cardTitle, cardBody, goBtn, noBtn, timeEl, scoreEl, scoreLabel, oppWrap, oppNameEl, oppEl;
  const buttons = { main: [], side: [] }, relabel = [];
  let st = null;                                  // null while closed

  // ------------------------------------------------------------------ setup
  function init(h) {
    hooks = h || {};
    root = $('lunch'); sg = $('lr-scene').getContext('2d');
    sg.imageSmoothingEnabled = false;                                         // keep the 2x main dish crisp
    card = $('lr-card'); cardTitle = $('lr-card-title'); cardBody = $('lr-card-body');
    goBtn = $('lr-go'); noBtn = $('lr-no'); timeEl = $('lr-time'); scoreEl = $('lr-score');
    scoreLabel = $('lr-score-label'); oppWrap = $('lr-opp-wrap'); oppNameEl = $('lr-opp-name'); oppEl = $('lr-opp');
    const make = (list, kind, offset, parent) => list.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'lr-dish';
      const k = document.createElement('span'); k.className = 'k'; k.textContent = d.key;
      const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
      cv.getContext('2d').drawImage(A.dishIcon(offset + i), 0, 0);
      const n = document.createElement('span'); n.className = 'n';
      const names = () => { n.textContent = T(d.name); b.title = window.I18N && I18N.get() === 'zh' ? d.zh : T(d.name) + ' ' + d.zh; };
      names(); relabel.push(names);
      b.append(k, cv, n);
      b.addEventListener('pointerdown', e => { e.preventDefault(); SFX.init(); pick(kind, i); });
      parent.appendChild(b);
      buttons[kind].push(b);
    });
    make(MAINS, 'main', 0, $('lr-mains'));
    make(SIDES, 'side', 5, $('lr-sides'));
    goBtn.addEventListener('click', () => { SFX.init(); if (cardReady() && st.card.go) st.card.go(); });
    noBtn.addEventListener('click', () => { if (cardReady() && st.card.no) st.card.no(); });
    $('lr-x').addEventListener('click', close);
    if (window.I18N) I18N.onChange(() => { relabel.forEach(fn => fn()); if (st && st.mode === 'single' && st.card) showCard(); if (st) updateHud(performance.now()); });
  }
  const send = m => { if (hooks.send) hooks.send(m); };
  const isMP = () => !!st && st.mode !== 'single';

  // ------------------------------------------------------------------ open / close
  function open() {
    root.classList.remove('hidden');
    if (hooks.onOpen) hooks.onOpen();
  }
  function offer() {                       // single player start screen
    if (st) return;
    st = { mode: 'single', phase: 'offer', readyAt: performance.now() };
    open();
    showCard();
  }
  function close() {
    if (!st) return;
    if (isMP() && !st.roomGone) send({ t: 'lr_leave' });
    st = null;
    root.classList.add('hidden');
    if (hooks.onClose) hooks.onClose();
  }
  const cardReady = () => st && st.card && performance.now() >= st.readyAt;

  // ------------------------------------------------------------------ cards (start, results, multiplayer)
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
  }
  function hideCard() { card.classList.add('hidden'); st.card = null; }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function showCard() {                    // single player start / results
    if (st.phase === 'offer') {
      setCard(T('LUNCH RUSH'), [
        { html: T('Students are lining up for lunch boxes!') },
        { html: T('Each one asks for <b>1 MAIN DISH</b> and <b>3 SIDE DISHES</b>, like <b>B + 2, 4, 4</b>.') },
        { html: T('Serve as many as you can in <b>60 SECONDS</b>. A wrong dish slows you down.') },
        { html: T('You earn <b>{n} COINS</b> for every student you serve.', { n: REWARD }) },
        { html: T('Keys: <b>A-E</b> main dish, <b>1-9</b> and <b>0</b> side dishes. Or tap the dishes.'), cls: 'dim' },
        { html: T('YOUR BEST: <b>{n}</b>', { n: best | 0 }) }
      ], { text: T('START'), fn: startRound }, { text: T('NOT NOW'), fn: close });
    } else {
      setCard(T("TIME'S UP!"), [
        { big: String(st.score) },
        { html: st.score === 1 ? T('student served!') : T('students served!') },
        { html: T('<b>+{n} COINS</b>', { n: st.reward | 0 }) },
        { html: st.newBest ? T('<b>NEW BEST!</b>') : T('Your best: <b>{n}</b>', { n: best | 0 }) },
        { html: rating(st.score) },
        { html: T('Wrong dishes: {n}', { n: st.wrong | 0 }), cls: 'dim' }
      ], { text: T('PLAY AGAIN'), fn: startRound }, { text: T('DONE'), fn: close });
    }
  }
  function rating(n) {
    if (n >= 20) return T('Legendary! Gloria wants to hire you.');
    if (n >= 15) return T('Lunch rush hero!');
    if (n >= 10) return T('Canteen pro.');
    if (n >= 5) return T('Getting the hang of it.');
    return T('Rookie server. Practice makes perfect!');
  }
  function setBest(n) {
    best = Math.max(0, n | 0);
    if (st && st.mode === 'single' && st.phase === 'offer') showCard();
  }

  // ------------------------------------------------------------------ students
  const rand = n => (Math.random() * n) | 0;
  function newOrder() {
    return { main: rand(MAINS.length), sides: [rand(10), rand(10), rand(10)].sort((a, b) => a - b) };
  }
  function student(now, x, y, to, dur) {
    const look = { skin: rand(4), hair: rand(8), hs: rand(3), shirt: rand(8), bag: rand(6) };
    const c = { look, x, y, fx: x, fy: y, tx: x, ty: y, t0: now, dur: 1, dir: to.dir, endDir: to.dir };
    walkTo(c, to, now, dur || 300);
    return c;
  }
  function walkTo(c, s, now, dur) {
    const [x, y] = pos(c, now);
    c.fx = x; c.fy = y; c.tx = s.x; c.ty = s.y; c.t0 = now; c.dur = dur; c.endDir = s.dir;
    const dx = s.x - x, dy = s.y - y;
    c.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  function pos(c, now) {
    const p = Math.min(1, (now - c.t0) / c.dur);
    return [c.fx + (c.tx - c.fx) * p, c.fy + (c.ty - c.fy) * p, p];
  }
  // the front student of a line leaves happy and everyone steps up; a new student joins at the back
  function advanceLine(line, now, slotFn, leaveTo, spawn) {
    const front = line.shift();
    if (front) { walkTo(front, leaveTo, now, 700); front.happyUntil = now + 900; st.leaving.push(front); }
    line.forEach((c, i) => walkTo(c, slotFn(i), now, 260));
    line.push(student(now, spawn.x, spawn.y, slotFn(line.length), 300));
  }

  // ------------------------------------------------------------------ single player round
  function fresh(now, extra) {
    return Object.assign({
      phase: 'count', t0: now, playAt: now + COUNT_MS, endAt: now + COUNT_MS + ROUND_MS, readyAt: 0,
      score: 0, wrong: 0, box: { main: null, sides: [] }, leaving: [], floaters: [],
      lockUntil: 0, shakeUntil: 0, badUntil: 0, okUntil: 0, slowUntil: 0, lastCount: 4, card: null
    }, extra);
  }
  function startRound() {
    const now = performance.now();
    st = fresh(now, { mode: 'single', order: newOrder(), queue: [] });
    for (let i = 0; i < QUEUE; i++) { const s = slot(i); st.queue.push(student(now, s.x, s.y, s, 1)); }
    hideCard();
    updateHud(now);
  }

  // ------------------------------------------------------------------ multiplayer match (from the server)
  function startMatch(msg) {
    const now = performance.now(), me = msg.you | 0, op = 1 - me;
    const wasOpen = !!st;
    st = fresh(now, {
      mode: msg.mode === 'shared' ? 'shared' : 'lines', code: msg.code, you: me,
      playAt: now + msg.startIn, endAt: now + msg.startIn + msg.duration,
      orders: msg.orders, n: 0, order: msg.orders[0], oppScore: 0, pending: false,
      names: [String(msg.names[me] || 'YOU'), String(msg.names[op] || 'FRIEND')], oppLook: msg.looks && msg.looks[op], bet: msg.bet | 0
    });
    if (st.mode === 'lines') {
      st.lineMe = []; st.lineOpp = [];
      for (let i = 0; i < MP_LINE; i++) {
        st.lineMe.push(student(now, COL.me, vslot(COL.me, i).y, vslot(COL.me, i), 1));
        st.lineOpp.push(student(now, COL.opp, vslot(COL.opp, i).y, vslot(COL.opp, i), 1));
      }
    } else {
      st.queue = [];
      for (let i = 0; i < MP_LINE; i++) st.queue.push(student(now, COL.mid, vslot(COL.mid, i).y, vslot(COL.mid, i), 1));
    }
    if (!wasOpen) open();
    hideCard();
    updateHud(now);
  }
  function onNet(msg) {
    if (!isMP()) return;
    const now = performance.now();
    switch (msg.t) {
      case 'lr_score': {                                   // two lines: the opponent's progress
        const opp = msg.scores[1 - st.you] | 0;
        while (st.oppScore < opp) {
          st.oppScore++;
          advanceLine(st.lineOpp, now, i => vslot(COL.opp, i), { x: 196, y: SH + 24, dir: 'down' }, { x: COL.opp, y: SH + 20 });
          st.floaters.push({ x: COL.opp + 6, y: 54, t0: now });
        }
        st.score = Math.max(st.score, msg.scores[st.you] | 0);
        break;
      }
      case 'lr_next': {                                    // one line: someone served the front student
        st.score = msg.scores[st.you] | 0; st.oppScore = msg.scores[1 - st.you] | 0;
        const mine = msg.by === st.you;
        advanceLine(st.queue, now, i => vslot(COL.mid, i), { x: mine ? COL.me : COL.opp, y: SH + 24, dir: 'down' }, { x: COL.mid, y: SH + 20 });
        st.floaters.push({ x: (mine ? COL.me : COL.opp) + 6, y: 54, t0: now });
        st.n = msg.index | 0; st.order = st.orders[st.n];
        if (mine) { st.okUntil = now + 260; SFX.play('serve'); }
        else if (st.box.main != null || st.box.sides.length) { st.slowUntil = now + 900; }
        st.box = { main: null, sides: [] }; st.pending = false;
        break;
      }
      case 'lr_late':
        st.pending = false; st.slowUntil = now + 900; SFX.play('buzz');
        break;
      case 'lr_end': {
        st.phase = 'done'; st.readyAt = now + 800;
        st.score = msg.scores[st.you] | 0; st.oppScore = msg.scores[1 - st.you] | 0;
        const result = T(msg.winner === -1 ? 'DRAW!' : (msg.winner === st.you ? 'YOU WIN!' : 'YOU LOSE'));
        SFX.play(msg.winner === st.you ? 'end' : 'tick');
        setCard(result, [
          { html: esc(st.names[0]) + ' <b>' + st.score + '</b> &nbsp;-&nbsp; <b>' + st.oppScore + '</b> ' + esc(st.names[1]) },
          { html: msg.winner === -1 ? T('Both bets returned.') : (msg.winner === st.you ? T('<b>+{n} COINS</b>', { n: st.bet }) : T('-{n} COINS', { n: st.bet })) },
          { html: T('{mode} - BET {n}', { mode: T(MODE_NAMES[st.mode]), n: st.bet }), cls: 'dim' }
        ], { text: T('REMATCH'), fn: askRematch }, { text: T('LEAVE'), fn: close });
        updateHud(now);
        break;
      }
      case 'lr_poor': {
        const p = document.createElement('p'); p.className = 'dim'; p.textContent = T(msg.key || msg.text, msg.vars); cardBody.appendChild(p);
        break;
      }
      case 'lr_rematch':
        if (st.phase === 'done' && st.card) {
          const p = document.createElement('p'); p.innerHTML = T('<b>{name}</b> wants a rematch!', { name: esc(msg.name) }); cardBody.appendChild(p);
        }
        break;
      case 'lr_left':
        st.roomGone = true; st.phase = 'done'; st.readyAt = now + 300;
        setCard(T('MATCH OVER'), [
          { html: msg.expired ? T('The room expired.') : T('<b>{name}</b> left the room.', { name: esc(msg.name || T('Your friend')) }) },
          { html: msg.during ? T('You win by default! <b>+{n} COINS</b>', { n: st.bet }) : '', cls: 'dim' }
        ], null, { text: T('DONE'), fn: close });
        break;
    }
  }
  function askRematch() {
    const have = hooks.coins ? hooks.coins() : 0;
    if (have < st.bet) {
      const p = document.createElement('p'); p.className = 'dim'; p.textContent = T('You need {n} coins for a rematch. You have {have}.', { n: st.bet, have });
      cardBody.appendChild(p);
      return;
    }
    send({ t: 'lr_rematch', coins: have });
    setCard(T('REMATCH'), [{ html: T('Waiting for <b>{name}</b>...', { name: esc(st.names[1]) }) }], null, { text: T('LEAVE'), fn: close });
  }

  // ------------------------------------------------------------------ filling the lunch box
  function pick(kind, i) {
    if (!st || st.phase !== 'play') return;
    const now = performance.now();
    if (now < st.lockUntil || st.pending || now > st.endAt) return;
    const b = st.box, o = st.order;
    let ok = false;
    if (kind === 'main') ok = b.main == null && i === o.main;
    else {
      const need = o.sides.slice();
      for (const d of b.sides) need.splice(need.indexOf(d), 1);
      ok = need.includes(i);
    }
    flash(buttons[kind][i], ok ? 'ok' : 'bad');
    if (!ok) {
      st.wrong++; st.lockUntil = now + LOCK_MS; st.shakeUntil = now + 300; st.badUntil = now + 250;
      SFX.play('buzz');
      return;
    }
    if (kind === 'main') b.main = i; else b.sides.push(i);
    SFX.play('pick');
    if (b.main != null && b.sides.length === 3) serve(now);
  }
  function serve(now) {
    if (st.mode === 'shared') {                          // the server decides who was first
      st.pending = true;
      send({ t: 'lr_serve', n: st.n, box: st.box });
      return;
    }
    if (st.mode === 'lines') {
      send({ t: 'lr_serve', n: st.n, box: st.box });
      st.n++; st.order = st.orders[st.n];
      advanceLine(st.lineMe, now, i => vslot(COL.me, i), { x: 156, y: SH + 24, dir: 'down' }, { x: COL.me, y: SH + 20 });
      st.floaters.push({ x: COL.me + 6, y: 54, t0: now });
    } else {
      const front = st.queue.shift();
      walkTo(front, { x: front.tx, y: SH + 24, dir: 'down' }, now, 700);
      front.happyUntil = now + 900;
      st.leaving.push(front);
      st.floaters.push({ x: 146, y: 54, t0: now });
      st.queue.forEach((c, i) => walkTo(c, slot(i), now, 260));
      st.queue.push(student(now, SW + 8, slot(QUEUE - 1).y, slot(QUEUE - 1), 300));
      st.order = newOrder();
    }
    st.score++; st.okUntil = now + 260;
    SFX.play('serve');
    st.box = { main: null, sides: [] };
    updateHud(now);
  }
  function finish(now) {                                 // single player only; multiplayer waits for the server
    st.phase = 'done'; st.readyAt = now + 800;
    st.newBest = st.score > best;
    if (st.newBest) best = st.score;
    SFX.play('end');
    st.reward = st.score * REWARD;
    if (hooks.onScore) hooks.onScore(st.score, st.reward);
    showCard();
  }
  function flash(el, cls) {
    if (!el) return;
    el.classList.remove('ok', 'bad'); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove(cls), 180);
  }

  // ------------------------------------------------------------------ input
  function key(e) {
    if (!st) return false;
    const c = e.code;
    if (st.card) {
      if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { e.preventDefault(); if (!e.repeat && cardReady() && st.card.go) st.card.go(); }
      else if (c === 'Escape' || c === 'KeyX') { e.preventDefault(); if (cardReady() && st.card.no) st.card.no(); }
      return true;
    }
    if (c === 'Escape') { e.preventDefault(); close(); return true; }   // quit mid-round, nothing is saved
    if (e.repeat) return true;
    let m = /^Key([A-E])$/.exec(c);
    if (m) { e.preventDefault(); pick('main', m[1].charCodeAt(0) - 65); return true; }
    m = /^(?:Digit|Numpad)(\d)$/.exec(c);
    if (m) { e.preventDefault(); const d = +m[1]; pick('side', d === 0 ? 9 : d - 1); }
    return true;
  }

  // ------------------------------------------------------------------ per frame
  function update(now) {
    if (!st) return;
    if (st.phase === 'count') {
      const left = Math.ceil((st.playAt - now) / 1000);
      if (left !== st.lastCount && left > 0) { st.lastCount = left; SFX.play('tick'); }
      if (now >= st.playAt) { st.phase = 'play'; SFX.play('go'); }
    }
    if (st.mode === 'single' && st.phase === 'play' && now >= st.endAt) finish(now);
    if (st.orders || st.queue) { updateHud(now); draw(now); }
    else { sg.fillStyle = '#1c1c28'; sg.fillRect(0, 0, SW, SH); }
  }
  function updateHud(now) {
    const ms = st.phase === 'count' ? ROUND_MS : Math.max(0, st.endAt - now);
    const set = (el, v) => { v = String(v); if (el.textContent !== v) el.textContent = v; };
    set(timeEl, Math.ceil(ms / 1000));
    set(scoreEl, st.score | 0);
    set(scoreLabel, isMP() ? T('YOU') : T('SERVED'));
    oppWrap.classList.toggle('hidden', !isMP());
    if (isMP()) { set(oppNameEl, st.names[1].toUpperCase().slice(0, 10)); set(oppEl, st.oppScore | 0); }
  }

  // ------------------------------------------------------------------ drawing
  function draw(now) {
    const g = sg;
    g.clearRect(0, 0, SW, SH);
    // left: your lunch box on a wooden tray
    R(g, 0, 0, KX, SH, '#6a4426');
    for (let y = 3; y < SH; y += 6) R(g, 0, y, KX, 1, '#5c3a20');
    R(g, KX - 1, 0, 1, SH, C.out);
    const lb = T('LUNCH BOX');
    TX(g, lb, (KX - TW(lb)) >> 1, 6, '#ffe066');
    const shake = now < st.shakeUntil ? Math.round(Math.sin(now / 16) * 3) : 0;
    drawBox(g, 6 + shake, 16, now);
    drawTimeBar(g, now);
    // right: kitchen, counter, dining room (students are clipped to this area)
    g.save(); g.beginPath(); g.rect(KX, 0, SW - KX, SH); g.clip();
    for (let y = 0; y < 44; y += 8) for (let x = KX; x < SW; x += 8) R(g, x, y, 8, 8, ((x + y) >> 3) & 1 ? '#e6e2da' : '#d6d0c4');
    if (isMP()) drawMPKitchen(g, now); else drawSoloKitchen(g, now);
    for (let y = 58; y < SH; y += 8) for (let x = KX; x < SW; x += 8) R(g, x, y, 8, 8, ((x + y) >> 3) & 1 ? '#58b0a8' : '#f4efe4');
    if (isMP()) { R(g, COL.mid + 7, 58, 2, SH - 58, st.mode === 'lines' ? '#c8b070' : 'rgba(0,0,0,0)'); }
    const all = (st.queue || []).concat(st.lineMe || [], st.lineOpp || [], st.leaving);
    all.sort((a, b) => pos(a, now)[1] - pos(b, now)[1]);
    for (const c of all) {
      const [x, y, p] = pos(c, now);
      const walking = p < 1;
      drawChar(g, c.look, walking ? c.dir : (c.endDir || c.dir), walking ? (((now / 110) | 0) & 1 ? 1 : 2) : 0, Math.round(x), Math.round(y));
      if (c.happyUntil && now < c.happyUntil) g.drawImage(A.emoteIcon('heart'), Math.round(x) + 1, Math.round(y) - 15);
    }
    st.leaving = st.leaving.filter(c => pos(c, now)[2] < 1);
    if (isMP()) drawOrder(g, COL.mid - 50, 1, false); else drawOrder(g, 160, 61, true);
    for (const f of st.floaters) {
      const t = (now - f.t0) / 700;
      if (t < 1) { const y = Math.round(f.y - t * 14); TX(g, '+1', f.x + 1, y + 1, C.out); TX(g, '+1', f.x, y, '#ffe066'); }
    }
    st.floaters = st.floaters.filter(f => now - f.t0 < 700);
    if (now < st.slowUntil && st.phase === 'play') { const s = T('TOO SLOW!'), x = COL.mid - (TW(s, 2) >> 1); TX(g, s, x + 1, 33, C.out, 2); TX(g, s, x, 32, '#ff7a6a', 2); }
    g.restore();
    if (st.phase === 'count') bigText(g, String(Math.max(1, Math.ceil((st.playAt - now) / 1000))));
    else if (st.phase === 'play' && now - st.playAt < 600) bigText(g, T('GO!'));
    else if (st.phase === 'done') bigText(g, T('TIME!'));
  }
  function drawSoloKitchen(g, now) {
    box(g, 196, 2, 62, 14, '#c8ccd4'); R(g, 197, 3, 60, 2, '#e8ecf0');
    OE(g, 212, 6, 7, 3, '#9aa2ae'); E(g, 212, 5, 5, 1, '#f4f4f0');            // rice cooker
    OE(g, 240, 7, 8, 3, '#5a626e'); E(g, 240, 6, 6, 1, '#c86a3a');            // soup pot
    if (((now / 300) | 0) & 1) { P(g, 238, 1, '#ffffff'); P(g, 242, 0, '#ffffff'); }
    if (GLORIA) drawChar(g, GLORIA, 'down', 0, 176, 26);
    drawChar(g, hooks.look ? hooks.look() : {}, 'down', 0, 120, 26);
    drawCounter(g);
  }
  function drawMPKitchen(g) {
    drawChar(g, hooks.look ? hooks.look() : {}, 'down', 0, COL.me, 30);
    if (st.oppLook) drawChar(g, st.oppLook, 'down', 0, COL.opp, 30);
    drawCounter(g);
    R(g, COL.mid + 6, 41, 4, 17, '#6a727e'); R(g, COL.mid + 6, 41, 1, 17, '#aab2be');   // the two counters' divider
    const plate = (s, cx, col) => { const w = TW(s) + 6; box(g, cx - (w >> 1), 49, w, 9, '#2e3a4e'); TX(g, s, cx - (w >> 1) + 3, 51, col); };
    plate(T('YOU'), COL.me + 8, '#ffe066');
    plate(st.names[1].toUpperCase().slice(0, 8), COL.opp + 8, '#ffffff');
  }
  function drawCounter(g) {
    R(g, KX, 40, SW - KX, 1, C.out);
    R(g, KX, 41, SW - KX, 7, '#dfe4ea'); R(g, KX, 41, SW - KX, 1, '#ffffff');
    R(g, KX, 48, SW - KX, 10, '#9aa2ae');
    for (let x = KX + 4; x < SW; x += 8) R(g, x, 49, 1, 8, '#848c98');
    R(g, KX, 57, SW - KX, 1, C.out);
  }
  function drawChar(g, look, dir, frame, x, y) {
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 3, y + 14, 10, 2);
    g.drawImage(A.charSheet(look), frame * 16, ROW[dir] * 16, 16, 16, x, y, 16, 16);
  }
  function drawBox(g, bx, by, now) {
    const w = 92, h = 74;
    box(g, bx, by, w, h, '#c8a070');                                        // kraft paper lunch box
    R(g, bx + 1, by + 1, w - 2, 2, '#e0c494');
    R(g, bx + 3, by + 3, w - 6, h - 6, '#8a6a40');
    const mx = bx + 4, my = by + 4, mw = 46, mh = h - 8;                     // rice + main dish
    R(g, mx, my, mw, mh, '#fbf8f0');
    for (let i = 0; i < 46; i++) P(g, mx + 1 + ((H(i, 3, 5) * (mw - 2)) | 0), my + 1 + ((H(i, 4, 5) * (mh - 2)) | 0), i & 1 ? '#e6e0d2' : '#ffffff');
    for (let k = 0; k < 3; k++) {                                            // three side dishes
      const sx = bx + 52, sy = by + 4 + k * 22;
      R(g, sx, sy, 36, 20, '#f6f0e2'); R(g, sx, sy, 36, 1, '#d8ccb4');
      const d = st.box.sides[k];
      if (d != null) g.drawImage(A.dishIcon(5 + d), sx + 10, sy + 2);
      else TX(g, '?', sx + 17, sy + 8, '#d8ccb4');
    }
    if (st.box.main != null) g.drawImage(A.dishIcon(st.box.main), mx + 7, my + 17, 32, 32);
    else TX(g, '?', mx + 22, my + 30, '#e0d8c8');
    if (now < st.badUntil) { g.fillStyle = 'rgba(224,64,64,0.35)'; g.fillRect(bx, by, w, h); }
    if (now < st.okUntil) {                                                  // served: a big green tick
      g.fillStyle = 'rgba(88,200,120,0.3)'; g.fillRect(bx, by, w, h);
      for (let i = 0; i < 4; i++) R(g, bx + 30 + i * 2, by + 34 + i * 2, 4, 4, '#2f9a4a');
      for (let i = 0; i < 9; i++) R(g, bx + 38 + i * 2, by + 40 - i * 2, 4, 4, '#2f9a4a');
    }
    if (st.pending) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx, by, w, h); }
  }
  function drawTimeBar(g, now) {
    const x = 6, y = 98, w = 92, h = 8;
    const left = st.phase === 'count' ? 1 : Math.max(0, (st.endAt - now) / ROUND_MS);
    box(g, x, y, w, h, '#2a2030');
    const col = left > 0.5 ? '#58c878' : left > 0.2 ? '#f0c838' : '#e04848';
    R(g, x + 1, y + 1, Math.round((w - 2) * left), h - 2, col);
    R(g, x + 1, y + 1, Math.round((w - 2) * left), 1, '#ffffff');
    TX(g, T('TIME'), x, y + 12, '#e0c8a8');
  }
  // the order: a speech bubble in single player, an order ticket on the kitchen wall in multiplayer
  function drawOrder(g, bx, by, bubble) {
    const o = st.order;
    if (!o) return;
    const bw = 100, bh = bubble ? 34 : 27;
    const have = st.box.sides.slice(), doneSide = o.sides.map(d => { const i = have.indexOf(d); if (i < 0) return false; have.splice(i, 1); return true; });
    box(g, bx, by, bw, bh, bubble ? '#ffffff' : '#fffbe8');
    if (bubble) { R(g, bx - 4, by + 6, 4, 3, C.out); R(g, bx - 3, by + 7, 4, 1, '#ffffff'); }
    else { OE(g, bx + (bw >> 1), by + 1, 1, 1, '#e04848'); }               // pin
    const iy = by + (bubble ? 4 : 3), ly = by + (bubble ? 23 : 21);
    const item = (icon, label, x, done) => {
      g.drawImage(A.dishIcon(icon), x, iy);
      TX(g, label, x + ((16 - TW(label)) >> 1), ly, done ? '#58a868' : C.out);
      if (done) {
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x, iy, 16, 16);
        R(g, x + 5, iy + 9, 2, 2, '#2f9a4a'); R(g, x + 7, iy + 11, 2, 2, '#2f9a4a');
        for (let i = 0; i < 4; i++) R(g, x + 9 + i, iy + 9 - i * 2, 2, 2, '#2f9a4a');
      }
    };
    item(o.main, MAINS[o.main].key, bx + 5, st.box.main != null);
    TX(g, '+', bx + 25, iy + 6, C.out);
    o.sides.forEach((d, k) => item(5 + d, SIDES[d].key, bx + 33 + k * 22, doneSide[k]));
  }
  function bigText(g, s) {
    const k = 4, w = TW(s, k), x = KX + ((SW - KX - w) >> 1), y = 34;
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) TX(g, s, x + dx, y + dy, C.out, k);
    TX(g, s, x, y, '#ffe066', k);
  }

  window.LunchRush = { init, offer, startMatch, onNet, key, update, setBest, close, getBest: () => best, isOpen: () => !!st, state: () => st };   // state: for debugging
})();
