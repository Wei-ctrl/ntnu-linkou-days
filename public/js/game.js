/* 回憶僑大 NTNU Linkou Days - client */
(function () {
  'use strict';
  const W = window.WORLD, A = window.ART, SFX = window.SFX, LR = window.LunchRush, Phone = window.Phone, Bag = window.Bag, Patrol = window.Patrol, Class = window.ClassRush;
  const Missions = window.Missions, Notices = window.Notices, Shop = window.Shop, IdCard = window.IdCard, Snake = window.Snake;
  const T = (s, v) => I18N.t(s, v), place = s => I18N.place(s);              // the chosen language (js/i18n.js)
  const maps = W.buildAll();
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const FONT = '"Press Start 2P", monospace';
  const DIR_ROW = { down: 0, up: 1, left: 2, right: 3 };
  const WALK_MS = 230, RUN_MS = 125, BIKE_MS = 85, NPC_MS = 420;

  // ------------------------------------------------------------------ canvas sizing
  let S = 3, VW = 320, VH = 224, forcedS = null, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    const tilesWide = innerWidth < 600 ? 11 : 20;
    S = forcedS || Math.max(2, Math.floor(Math.min(canvas.width / (16 * tilesWide), canvas.height / (16 * 13))));
    VW = canvas.width / S; VH = canvas.height / S;
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  resize();

  const layerCache = {};
  function layers(id) { return layerCache[id] || (layerCache[id] = A.buildLayers(maps[id])); }

  // ------------------------------------------------------------------ state
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bao_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bao_' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  const me = {
    id: null, name: '', look: { skin: 0, hair: 0, hs: 0, shirt: 1, bag: 0 },
    map: 'campus', x: 13, y: 41, dir: 'right', fromX: 13, fromY: 41, moving: false, t0: 0, dur: WALK_MS, foot: 0,
    bumpUntil: 0, turnHold: false
  };
  const others = new Map();
  const npcs = new Map();
  let mode = 'title';
  let running = false;                 // Shift (keyboard)
  const stick = { dir: null, run: false };   // the touch joystick
  const isRunning = () => running || stick.run;
  let onlineCount = 0;
  let currentRegion = '';
  let lastStepEnd = 0;
  const fade = { v: 0, from: 0, to: 0, t0: 0, ms: 1, cb: null, busy: false };

  function initNpcs() {
    npcs.clear();
    for (const d of W.NPCS) {
      npcs.set(d.id, { id: d.id, def: d, look: d.look, map: d.map, x: d.x, y: d.y, fromX: d.x, fromY: d.y, dir: d.dir || 'down', moving: false, t0: 0, dur: NPC_MS, foot: 0 });
    }
  }
  initNpcs();

  function entPos(e, now) {
    if (!e.moving) return [e.x, e.y];
    const p = Math.min(1, (now - e.t0) / e.dur);
    return [e.fromX + (e.x - e.fromX) * p, e.fromY + (e.y - e.fromY) * p];
  }
  function entWalking(e, now) { return e.moving && now - e.t0 < e.dur; }
  function startMove(e, nx, ny, dur, now) {
    const p = entPos(e, now);
    e.fromX = p[0]; e.fromY = p[1]; e.x = nx; e.y = ny; e.t0 = now; e.dur = dur; e.moving = true; e.foot ^= 1;
  }
  function addOther(p) {
    others.set(p.id, { id: p.id, name: p.name, look: p.look, map: p.map, x: p.x, y: p.y, fromX: p.x, fromY: p.y, dir: p.dir, moving: false, t0: 0, dur: WALK_MS, foot: 0, bike: !!p.bike, sit: p.sit || null });
  }

  // ------------------------------------------------------------------ fades & banners
  function fadeTo(to, ms, cb) { fade.from = fade.v; fade.to = to; fade.t0 = performance.now(); fade.ms = ms; fade.cb = cb || null; }
  function updateFade(now) {
    const p = Math.min(1, (now - fade.t0) / fade.ms);
    fade.v = fade.from + (fade.to - fade.from) * p;
    if (p >= 1 && fade.cb) { const cb = fade.cb; fade.cb = null; cb(); }
  }
  let bannerTimer = null;
  function showBanner(text) {
    const b = $('banner');
    b.textContent = place(text);
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
  }
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = T(text);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function checkRegion(force) {
    const name = W.regionAt(maps[me.map], me.x, me.y);
    if (name !== currentRegion) { currentRegion = name; showBanner(name); Missions.track('region', name); }
    else if (force) showBanner(name);
    $('hud-loc').textContent = place(name);
  }

  // ------------------------------------------------------------------ chat
  const chatInput = $('chat-input'), chatLog = $('chat-log'), chatBox = $('chat'), chatRow = $('chat-row');
  let chatFadeTimer = null;
  function openChat() {
    if (mode !== 'play') return;
    chatRow.classList.remove('hidden');
    chatBox.classList.add('active');
    dirStack.length = 0;
    setTimeout(() => chatInput.focus(), 0);
  }
  function closeChat() {                             // the log hides as soon as the chat box closes
    chatInput.value = '';
    chatInput.blur();
    chatRow.classList.add('hidden');
    chatBox.classList.remove('active', 'recent');
    clearTimeout(chatFadeTimer);
  }
  function sendChat() {
    const t = chatInput.value.trim();
    if (t) { net.send({ t: 'chat', text: t }); Missions.track('chat'); }
    closeChat();
  }
  $('chat-send').addEventListener('pointerdown', e => e.preventDefault());   // keep the keyboard up until we send
  $('chat-send').addEventListener('click', () => { SFX.play('cursor'); sendChat(); });
  function bumpChatFade() {
    chatBox.classList.add('recent');
    clearTimeout(chatFadeTimer);
    chatFadeTimer = setTimeout(() => chatBox.classList.remove('recent'), 9000);
  }
  function logLine(cls, name, text, where, quiet) {
    const div = document.createElement('div');
    div.className = 'line ' + cls;
    if (where) { const s = document.createElement('i'); s.textContent = '[' + where + '] '; div.appendChild(s); }
    if (name) { const b = document.createElement('b'); b.textContent = name + ': '; div.appendChild(b); }
    div.appendChild(document.createTextNode(text));
    chatLog.appendChild(div);
    while (chatLog.children.length > 50) chatLog.removeChild(chatLog.firstChild);
    chatLog.scrollTop = chatLog.scrollHeight;
    if (!quiet) bumpChatFade();                        // your own message does not bring the log back
  }
  const logSys = t => logLine('sys', '', T(t));

  // ------------------------------------------------------------------ HUD
  function updateHud() {
    $('hud-online').textContent = onlineCount;
  }
  let helpOpen = false;
  function toggleHelp(force) {
    helpOpen = force == null ? !helpOpen : force;
    $('help').classList.toggle('hidden', !helpOpen);
  }
  function toggleMute() {
    SFX.init();
    SFX.setMuted(!SFX.isMuted());
    store.set('muted', SFX.isMuted());
    paintSettings();
  }
  $('btn-help').addEventListener('click', () => toggleHelp());
  $('help').addEventListener('click', () => toggleHelp(false));
  if (store.get('muted', false)) SFX.setMuted(true);

  // ------------------------------------------------------------------ settings: sound, language, change account
  let settingsOpen = false, logoutArmed = false, aboutOpen = false;
  function paintSettings() {
    $('set-sound').textContent = SFX.isMuted() ? T('OFF') : T('ON');
    $('set-sound').classList.toggle('off', SFX.isMuted());
    const a = Account.current();
    $('set-who').textContent = a ? T('Playing as {name}', { name: a.name }) : '';
    $('set-logout').textContent = logoutArmed ? T('PRESS AGAIN TO LOG OUT') : T('CHANGE ACCOUNT / LOG OUT');
    langButtons('set-langs');
  }
  function toggleSettings(force) {
    settingsOpen = force == null ? !settingsOpen : !!force;
    logoutArmed = false;
    if (!settingsOpen) toggleAbout(false);
    $('settings').classList.toggle('hidden', !settingsOpen);
    if (settingsOpen) { SFX.init(); SFX.play('cursor'); stopWalking(); Phone.toggle(false); Bag.toggle(false); Shop.close(); paintSettings(); }
  }
  $('btn-settings').addEventListener('click', () => toggleSettings());
  $('set-x').addEventListener('click', () => toggleSettings(false));
  $('settings').addEventListener('click', e => { if (e.target === $('settings')) toggleSettings(false); });
  // ABOUT US opens its own box over Settings; closing it goes back to Settings
  function toggleAbout(open) {
    aboutOpen = !!open;
    $('about').classList.toggle('hidden', !aboutOpen);
    if (aboutOpen) SFX.play('cursor');
  }
  $('set-about').addEventListener('click', () => toggleAbout(true));
  $('login-about').addEventListener('click', () => { SFX.init(); toggleAbout(true); });
  document.addEventListener('keydown', e => {
    if (mode !== 'play' && aboutOpen && e.key === 'Escape') { e.preventDefault(); toggleAbout(false); }
  });
  $('about-x').addEventListener('click', () => toggleAbout(false));
  $('about').addEventListener('click', e => { if (e.target === $('about')) toggleAbout(false); });
  $('set-sound').addEventListener('click', toggleMute);
  $('set-logout').addEventListener('click', () => {
    if (!logoutArmed) { logoutArmed = true; SFX.play('cursor'); paintSettings(); return; }
    // back to the list of students: save, then start the page fresh (this also leaves any game or room)
    savePos(); Account.save();
    try { localStorage.removeItem('bao_last'); } catch (e) { /* storage blocked */ }
    location.reload();
  });

  // ------------------------------------------------------------------ input
  const KEYDIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const dirStack = [];
  const pressedAt = {};
  function heldDir() { return dirStack[dirStack.length - 1] || stick.dir; }
  let tap = null;  // remembers very short presses that end before the next frame
  function pressDir(d) {
    if (!dirStack.includes(d)) { dirStack.push(d); pressedAt[d] = performance.now(); }
    tap = { d, t: performance.now() };
    me.turnHold = false;
  }
  function releaseDir(d) { const i = dirStack.indexOf(d); if (i >= 0) dirStack.splice(i, 1); }
  window.addEventListener('blur', () => { dirStack.length = 0; running = false; stick.dir = null; stick.run = false; });

  document.addEventListener('keydown', e => {
    if (mode !== 'play') return;
    if (document.activeElement === chatInput) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeChat(); }
      return;
    }
    if (LR.isOpen()) { if (e.code === 'KeyM' && !e.repeat) toggleMute(); else LR.key(e); return; }
    if (aboutOpen) { if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); toggleAbout(false); } return; }
    if (settingsOpen) { if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); toggleSettings(false); } else if (e.code === 'KeyM' && !e.repeat) toggleMute(); return; }
    if (Patrol.hasCard()) { Patrol.key(e); return; }
    if (Class.hasCard()) { Class.key(e); return; }
    if (Notices.isOpen()) { Notices.key(e); return; }
    if (Phone.isOpen()) { Phone.key(e); return; }
    if (IdCard.isOpen()) { IdCard.key(e); return; }
    if (Shop.isOpen()) { Shop.key(e); return; }
    if (Bag.isOpen()) { Bag.key(e); return; }
    const d = KEYDIR[e.code];
    if (d) {
      e.preventDefault();
      pressDir(d);
      return;
    }
    if (e.repeat) return;
    switch (e.code) {
      case 'Enter': e.preventDefault(); openChat(); break;
      case 'KeyX': case 'Escape': cancel(); break;
      case 'ShiftLeft': case 'ShiftRight': running = true; break;
      case 'KeyT': e.preventDefault(); openChat(); break;
      case 'KeyH': toggleHelp(); break;
      case 'KeyP': Phone.toggle(); break;
      case 'KeyI': Bag.toggle(); break;
      case 'KeyM': toggleMute(); break;
      case 'KeyB': if (me.bike) getOff('You got off the YouBike.'); break;
    }
  });
  document.addEventListener('keyup', e => {
    const d = KEYDIR[e.code];
    if (d) releaseDir(d);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') running = false;
  });

  function canControl() {
    return mode === 'play' && me.id != null && !fade.busy && !helpOpen && !LR.isOpen() && !Patrol.hasCard() && !Class.hasCard() && !Class.frozen() && !Notices.isOpen() && !settingsOpen && !Phone.isOpen() && !Bag.isOpen() && !Shop.isOpen() && !IdCard.isOpen() && document.activeElement !== chatInput;
  }
  function cancel() {
    if (helpOpen) toggleHelp(false);
  }
  // ------------------------------------------------------------------ movement
  function npcAt(map, x, y) {
    for (const n of npcs.values()) if (n.map === map && n.x === x && n.y === y) return n;
    return null;
  }
  function playerAt(map, x, y) {
    for (const o of others.values()) if (o.map === map && o.x === x && o.y === y) return o;
    return null;
  }
  function blocked(x, y) {
    if (W.isSolid(maps[me.map], x, y)) return true;
    if (me.map === 'campus' && Patrol.smokerAt(x, y)) return true;
    return !!npcAt(me.map, x, y) || !!playerAt(me.map, x, y);   // other students block you like walls do
  }
  let closedNoteAt = 0, noticeAt = 0;
  function tryStep(d, now) {
    if (me.sit) {                                       // seated: pushing toward the bench does nothing, any other way stands up
      const [sdx, sdy] = W.DIRS[d];
      if (blocked(me.x + sdx, me.y + sdy)) return;
      standUp();
    }
    const fresh = now - pressedAt[d] < 110 && now - lastStepEnd > 90;
    if (me.dir !== d) {
      me.dir = d;
      net.send({ t: 'turn', dir: d });
      if (fresh) { me.turnHold = true; return; }
    }
    if (me.turnHold && fresh) return;
    me.turnHold = false;
    const [dx, dy] = W.DIRS[d];
    const nx = me.x + dx, ny = me.y + dy;
    if (blocked(nx, ny)) {
      if (now > me.bumpUntil) { me.bumpUntil = now + 320; SFX.play('bump'); }
      const shut = W.closedAt(maps[me.map], nx, ny);               // a locked building
      if (shut && now > closedNoteAt + 1500) { closedNoteAt = now; toast(shut); Missions.track('locked'); }
      const use = W.useAt(maps[me.map], nx, ny);
      if (use === 'notices' && now > noticeAt + 800) { noticeAt = now; Notices.open(); }   // walk into the board to read it
      else if (use === 'youbike' && now > lastUseAt + 700) { lastUseAt = now; useRack(); }          // take or return a YouBike
      else if (use === 'bench' && now > lastUseAt + 400) { lastUseAt = now; sitDown(nx, ny); }       // sit on the bench
      else if ((use === 'vending' || use === 'mart') && now > lastUseAt + 700) { lastUseAt = now; stopWalking(); Shop.open(use); }   // buy a drink or a snack
      return;
    }
    me.fromX = me.x; me.fromY = me.y; me.x = nx; me.y = ny;
    const run = !me.bike && isRunning();
    me.t0 = now; me.dur = me.bike ? BIKE_MS : run ? RUN_MS : WALK_MS; me.moving = true; me.foot ^= 1;
    net.send({ t: 'move', map: me.map, x: nx, y: ny, dir: d, run, bike: !!me.bike });
    if (me.bike) Missions.track('bike'); else if (run) Missions.track('run');
  }
  // ------------------------------------------------------------------ YouBikes and benches
  let lastUseAt = 0;
  function useRack() {
    if (me.bike) { getOff('You returned the YouBike.'); return; }
    if (me.map !== 'campus') return;
    if (Patrol.active() || Class.active()) { toast('No YouBikes during a game!'); SFX.play('bump'); return; }
    me.bike = true; me.sit = null;
    net.send({ t: 'ride', on: true });
    SFX.play('select');
    toast('You took a YouBike! Return it at a rack, press B or tap GET OFF.');
    $('btn-getoff').classList.remove('hidden');
  }
  function getOff(note) {                                // the bike goes back to the rack by itself
    if (!me.bike) return;
    me.bike = false;
    net.send({ t: 'ride', on: false });
    $('btn-getoff').classList.add('hidden');
    if (note) { toast(T(note)); SFX.play('cursor'); }
  }
  function sitDown(x, y) {
    if (me.bike) { toast('Get off the YouBike first.'); return; }
    for (const o of others.values()) if (o.map === me.map && o.sit && o.sit.x === x && o.sit.y === y) { toast('Someone is sitting there.'); return; }
    me.sit = { x, y };
    dirStack.length = 0; tap = null; running = false;
    net.send({ t: 'sit', x, y });
    SFX.play('pick');
    Missions.track('sit');
  }
  function standUp() {
    if (!me.sit) return;
    me.sit = null;
    net.send({ t: 'sit', off: true });
  }
  function savePos() {
    const a = Account.current();
    if (!a || mode !== 'play') return;
    a.pos = { map: me.map, x: me.x, y: me.y, dir: me.dir, v: W.VERSION };
    Account.save();
  }
  function stepDone(now) {
    lastStepEnd = now;
    savePos();
    const w = W.warpAt(maps[me.map], me.x, me.y);
    if (w) { if (me.bike && w.to !== 'campus') getOff('You parked the YouBike outside.'); doWarp(w); return; }
    checkRegion();
    if (W.gameAt(maps[me.map], me.x, me.y) === 'lunchrush' && !Patrol.active() && !Class.active()) LR.offer();
  }
  function doWarp(w) {
    fade.busy = true;
    SFX.play('door');
    fadeTo(1, 170, () => {
      me.map = w.to; me.x = me.fromX = w.tx; me.y = me.fromY = w.ty; me.dir = w.dir; me.moving = false;
      net.send({ t: 'move', map: me.map, x: me.x, y: me.y, dir: me.dir, warp: true });
      savePos();
      layers(me.map);
      currentRegion = '';
      checkRegion();
      Missions.track('enter', me.map);
      fadeTo(0, 220, () => { fade.busy = false; });
    });
  }
  function update(now, dt) {
    updateFade(now);
    if (mode !== 'play') return;
    Snake.update(now);
    if (me.moving && now - me.t0 >= me.dur) { me.moving = false; me.fromX = me.x; me.fromY = me.y; stepDone(now); }
    if (tap && now - tap.t > 300) tap = null;
    if (!me.moving && canControl()) {
      const d = heldDir() || (tap && tap.d);
      tap = null;
      if (d) tryStep(d, now);
    }
  }

  // ------------------------------------------------------------------ networking
  let lastStatus = ['Connecting to server...', false];
  function setStatus(t, ok) {
    lastStatus = [t, ok];
    const el = $('status');
    el.textContent = T(t);
    el.classList.toggle('ok', !!ok);
  }
  // No server (index.html opened as a file, or uploaded to a plain web host): the game rules in core.js run
  // right here in the browser instead, for single player. It looks like a WebSocket to the rest of the game.
  function localSocket() {
    if (typeof GameCore !== 'function') { setStatus('A game file is missing: js/core.js. Upload the whole folder.'); return null; }
    const core = net.core || (net.core = GameCore(WORLD, {}));
    const ws = { readyState: 0, onopen: null, onmessage: null, onclose: null, close() {} };
    const conn = { open: true, onmessage: null, onclose: null,
      sendText(text) { setTimeout(() => { if (ws.onmessage) ws.onmessage({ data: text }); }, 0); },
      send(obj) { this.sendText(JSON.stringify(obj)); },
      close() {} };
    ws.send = text => setTimeout(() => { if (conn.onmessage) conn.onmessage(text); }, 0);
    core.onConnection(conn);
    setTimeout(() => { ws.readyState = 1; if (ws.onopen) ws.onopen(); }, 0);
    return ws;
  }
  // the multiplayer server (index.html's <meta name="online-url">): offline copies link to it
  const ONLINE_URL = (() => {
    const m = document.querySelector('meta[name="online-url"]'), u = m ? String(m.content || '').trim() : '';
    return /^https?:\/\//i.test(u) ? u : '';
  })();
  function showOnlineLink(show) {
    for (const id of ['online-link', 'set-online']) {
      const a = $(id);
      if (ONLINE_URL) a.href = ONLINE_URL;
      a.classList.toggle('hidden', !(show && ONLINE_URL));
    }
  }
  function openOnline(e) {
    if (!ONLINE_URL) return;
    e.preventDefault();
    let w = null;
    try { w = window.open(ONLINE_URL, '_blank'); } catch (err) { w = null; }
    if (w) { try { w.opener = null; } catch (err) { /* fine */ } return; }
    $('online-addr').value = ONLINE_URL;
    $('online-copy').textContent = T('COPY ADDRESS');
    $('online-box').classList.remove('hidden');
    $('online-addr').focus(); $('online-addr').select();
  }
  $('online-link').addEventListener('click', openOnline);
  $('set-online').addEventListener('click', openOnline);
  $('online-x').addEventListener('click', () => $('online-box').classList.add('hidden'));
  $('online-box').addEventListener('click', e => { if (e.target === $('online-box')) $('online-box').classList.add('hidden'); });
  $('online-copy').addEventListener('click', () => {
    const input = $('online-addr'), done = () => { $('online-copy').textContent = T('COPIED!'); };
    input.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    if (ok) done();
    else if (navigator.clipboard) navigator.clipboard.writeText(ONLINE_URL).then(done, () => { $('online-copy').textContent = T('Select the address and copy it'); });
  });
  const net = {
    ws: null, connected: false, wantJoin: false, retry: 0, offline: false, everOnline: false,
    connect() {
      // a file has no server; a web page tries its server first and plays offline if there is none
      if (location.protocol === 'file:' || !window.WebSocket) this.offline = true;
      let ws;
      if (this.offline) ws = localSocket();
      else {
        try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); }
        catch (e) { this.offline = true; ws = localSocket(); }
        // some web hosts never answer at all: give a server 3 seconds, then play offline
        if (ws && !this.offline) {
          const real = ws;
          setTimeout(() => {
            if (this.ws !== real || real.readyState === 1 || this.everOnline) return;
            real.onopen = real.onmessage = real.onclose = real.onerror = null;
            try { real.close(); } catch (e) { /* already gone */ }
            this.offline = true; this.ws = null; this.connect();
          }, 3000);
        }
      }
      if (!ws) return;
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true; this.retry = 0;
        if (!this.offline) this.everOnline = true;
        setStatus(this.offline ? 'Single player (offline) - ready to play!' : 'Server online - ready to play!', true);
        showOnlineLink(this.offline);
        if (this.wantJoin) this.join();
      };
      ws.onmessage = ev => { let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; } onMessage(msg); };
      ws.onclose = () => {
        const was = this.connected;
        this.connected = false; this.ws = null;
        // never reached a server at all: there is none, so play offline
        if (!this.everOnline && !this.kicked) { this.offline = true; this.connect(); return; }
        if (this.kicked) { setStatus('Playing in another window.'); return; }
        if (mode === 'play' && was) toast('Connection lost - reconnecting...');
        setStatus('Server offline - retrying...');
        setTimeout(() => this.connect(), Math.min(5000, 700 * (++this.retry)));
      };
    },
    join() {
      const a = Account.current();
      if (a) this.send({ t: 'join', name: a.name, look: a.look, token: a.id, pos: a.pos, returning: !!a.pos });
    },
    send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  };

  $('btn-playhere').addEventListener('click', () => {
    $('kicked').classList.add('hidden');
    net.kicked = false;
    net.wantJoin = true;
    net.connect();
  });

  function onMessage(msg) {
    const now = performance.now();
    switch (msg.t) {
      case 'lr_room': case 'lr_error': case 'lr_info': Phone.onNet(msg); break;
      case 'lr_start':
        Phone.onNet(msg); Bag.toggle(false); Shop.close();
        staked = msg.bet | 0; myIndex = msg.you | 0; changeCoins(-staked);
        if (msg.game === 'patrol') { if (LR.isOpen()) LR.close(); Patrol.start(msg); }
        else if (msg.game === 'class') { if (LR.isOpen()) LR.close(); Class.start(msg); }
        else { if (Patrol.active()) Patrol.close(true); if (Class.active()) Class.close(true); LR.startMatch(msg); }
        break;
      case 'lr_end':
        if (msg.winner === myIndex) changeCoins(staked * 2);          // your bet back plus theirs
        else if (msg.winner === -1) changeCoins(staked);              // a draw: everyone gets their bet back
        staked = 0;
        if (msg.game === 'patrol') Patrol.onNet(msg); else if (msg.game === 'class') Class.onNet(msg); else LR.onNet(msg);
        if (msg.game === 'lunch' && msg.scores) Missions.track('lunch-served', msg.scores[myIndex] | 0);
        Missions.track('mp-match');
        break;
      case 'lr_next': case 'lr_late': LR.onNet(msg); break;
      case 'lr_rematch': case 'lr_poor': LR.onNet(msg); Patrol.onNet(msg); Class.onNet(msg); break;
      case 'lr_left':
        if (msg.during && staked) { changeCoins(staked * 2); }          // they quit mid-match: you win both bets
        staked = 0;
        Phone.onNet(msg); LR.onNet(msg); Patrol.onNet(msg); Class.onNet(msg);
        break;
      case 'np_start':                                                // a solo night patrol
        Phone.toggle(false); Bag.toggle(false); Shop.close(); if (LR.isOpen()) LR.close();
        Patrol.start(msg);
        break;
      case 'np_upd': case 'np_caught': case 'np_end':
        if (msg.t === 'np_caught' && Patrol.state() && msg.by === Patrol.state().you) Missions.track('patrol-catch');
        Patrol.onNet(msg);
        break;
      case 'cr_start':                                                // a solo class rush day
        Phone.toggle(false); Bag.toggle(false); Shop.close(); if (LR.isOpen()) LR.close();
        Class.start(msg);
        break;
      case 'cr_period': case 'cr_arrive': case 'cr_late': case 'cr_end':
        if (msg.t === 'cr_arrive' && Class.state() && msg.by === Class.state().you) Missions.track('class-ontime');
        Class.onNet(msg);
        break;
      case 'kicked':
        net.kicked = true;
        dirStack.length = 0;
        $('kicked').classList.remove('hidden');
        break;
      case 'welcome': {
        me.id = msg.id;
        const p = msg.me;
        me.name = p.name; me.map = p.map; me.x = me.fromX = p.x; me.y = me.fromY = p.y; me.dir = p.dir; me.moving = false;
        me.bike = false; me.sit = null; $('btn-getoff').classList.add('hidden');
        others.clear();
        for (const o of msg.players) addOther(o);
        for (const n of msg.npcs) {
          const e = npcs.get(n.id);
          if (e) { e.x = e.fromX = n.x; e.y = e.fromY = n.y; e.dir = n.dir; e.moving = false; }
        }
        onlineCount = msg.online;
        const acc = Account.current();
        LR.setBest(acc && acc.best.lunchrush);
        Patrol.setBest(acc && acc.best.patrol);
        if (Patrol.active()) Patrol.close(true);                       // the server forgot it while we were away
        Class.setBest(acc && acc.best.classrush);
        if (Class.active()) Class.close(true);
        Bag.setItems(acc ? acc.bag : []); Bag.setCoins(acc ? acc.coins : 0);
        updateBadge();
        staked = 0;
        Phone.reset();
        if (LR.isOpen() && LR.state().mode !== 'single') LR.close();
        updateHud();
        layers(me.map);
        if (mode !== 'play') enterPlay(msg.returning);
        else toast('Reconnected!');
        currentRegion = '';
        checkRegion();
        savePos();
        break;
      }
      case 'join':
        addOther(msg.player); onlineCount = msg.online; updateHud();
        logSys(T('{name} arrived on campus.', { name: msg.player.name })); SFX.play('join');
        break;
      case 'leave':
        others.delete(msg.id); Snake.drop(msg.id); onlineCount = msg.online; updateHud();
        logSys(T('{name} headed home.', { name: msg.name }));
        break;
      case 'move': {
        const o = others.get(msg.id);
        if (!o) break;
        o.dir = msg.dir;
        const dist = Math.abs(msg.x - o.x) + Math.abs(msg.y - o.y);
        if (msg.map !== o.map || dist !== 1) { o.map = msg.map; o.x = o.fromX = msg.x; o.y = o.fromY = msg.y; o.moving = false; }
        else startMove(o, msg.x, msg.y, msg.bike ? BIKE_MS : msg.run ? RUN_MS : WALK_MS, now);
        o.bike = !!msg.bike; o.sit = null;
        break;
      }
      case 'ride': { const o = others.get(msg.id); if (o) { o.bike = !!msg.on; if (o.bike) o.sit = null; } break; }
      case 'sit': { const o = others.get(msg.id); if (o) o.sit = msg.sit || null; break; }
      case 'turn': { const o = others.get(msg.id); if (o) o.dir = msg.dir; break; }
      case 'look': { const o = others.get(msg.id); if (o && msg.look) o.look = msg.look; break; }   // someone changed clothes
      case 'pos':
        if (msg.map !== 'campus' || Patrol.active() || Class.active()) { getOff(); }
        me.sit = null;
        me.map = msg.map; me.x = me.fromX = msg.x; me.y = me.fromY = msg.y; me.dir = msg.dir; me.moving = false;
        layers(me.map); checkRegion(); savePos();
        if (respawning) {                                             // after three snake bites
          respawning = 0; currentRegion = ''; checkRegion();
          fadeTo(0, 450, () => { fade.busy = false; });
          logSys(T('You woke up in the Health Center. Nurse Lin patched you up.'));
          SFX.play('join');
        }
        break;
      case 'npc': {
        const n = npcs.get(msg.id);
        if (!n) break;
        n.dir = msg.dir;
        if (n.x !== msg.x || n.y !== msg.y) {
          if (Math.abs(msg.x - n.x) + Math.abs(msg.y - n.y) === 1) startMove(n, msg.x, msg.y, NPC_MS, now);
          else { n.x = n.fromX = msg.x; n.y = n.fromY = msg.y; n.moving = false; }
        }
        break;
      }
      case 'chat': {
        const ent = msg.id === me.id ? me : others.get(msg.id);
        if (ent && ent.map === me.map) ent.bubble = { text: msg.text, until: now + 6000 };
        logLine(msg.id === me.id ? 'mine' : '', msg.name, msg.text, msg.map !== me.map && maps[msg.map] ? place(maps[msg.map].name) : null, msg.id === me.id);
        if (msg.id !== me.id) SFX.play('chat');
        break;
      }
      case 'snake': Snake.onNet(msg, now); break;                    // another player's snake
      case 'eat': {                                                   // someone (maybe you) eats or drinks something
        const ent = msg.id === me.id ? me : others.get(msg.id), food = FOOD[msg.food];
        if (ent && food) {
          ent.eating = { food: food.id, until: now + 3200 };
          if (food.smelly) ent.stink = now + 25000;                    // Luosifen: everyone nearby can smell it
          if (ent.map === me.map) SFX.play(food.kind === 'drink' ? 'gulp' : 'munch');
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------------ rendering
  let cam = { x: 0, y: 0 };
  function blit(img, mw, mh) {
    const sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y));
    const ex = Math.min(mw, Math.ceil(cam.x + VW) + 1), ey = Math.min(mh, Math.ceil(cam.y + VH) + 1);
    if (ex <= sx || ey <= sy) return;
    ctx.drawImage(img, sx, sy, ex - sx, ey - sy, Math.round((sx - cam.x) * S), Math.round((sy - cam.y) * S), (ex - sx) * S, (ey - sy) * S);
  }
  function drawEntity(e, now) {
    if (e.sit) {                                        // on a bench: drawn on the seat, facing out, feet tucked in
      const sheet = A.charSheet(e.look), sx = Math.round((e.sit.x * 16 - cam.x) * S), sy = Math.round((e.sit.y * 16 - 4 - cam.y) * S);
      ctx.drawImage(sheet, 0, DIR_ROW.down * 16, 16, 15, sx, sy, 16 * S, 15 * S);
      e._sx = sx; e._sy = sy;
      return;
    }
    if (e.bike) return drawRider(e, now);
    const [px, py] = entPos(e, now);
    let frame = 0;
    if (e === me && !me.moving && now < me.bumpUntil && heldDir()) frame = ((now / 140) | 0) % 2 ? 1 : 2;
    else if (entWalking(e, now)) { const p = (now - e.t0) / e.dur; frame = p > 0.12 && p < 0.72 ? (e.foot ? 1 : 2) : 0; }
    const sheet = A.charSheet(e.look);
    const sx = Math.round((px * 16 - cam.x) * S), sy = Math.round((py * 16 - 4 - cam.y) * S);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(sx + 3 * S, sy + 15 * S, 10 * S, 2 * S);
    ctx.fillRect(sx + 4 * S, sy + 14 * S, 8 * S, 4 * S);
    ctx.drawImage(sheet, frame * 16, DIR_ROW[e.dir] * 16, 16, 16, sx, sy, 16 * S, 16 * S);
    e._sx = sx; e._sy = sy;
  }
  function drawRider(e, now) {                         // a student on a YouBike
    const [px, py] = entPos(e, now), moving = entWalking(e, now);
    const sx = Math.round((px * 16 - cam.x) * S), sy = Math.round((py * 16 - 4 - cam.y) * S);
    const bike = A.bikeParts(e.dir, moving && ((now / 90) | 0) & 1 ? 1 : 0), bob = moving && ((now / 180) | 0) & 1 ? S : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(sx - (e.dir === 'left' || e.dir === 'right' ? 2 : -3) * S, sy + 15 * S, (e.dir === 'left' || e.dir === 'right' ? 20 : 10) * S, 2 * S);
    ctx.drawImage(bike.back, sx - 4 * S, sy + 2 * S, 24 * S, 16 * S);
    ctx.drawImage(A.charSheet(e.look), 0, DIR_ROW[e.dir] * 16, 16, 16, sx, sy - 3 * S - bob, 16 * S, 16 * S);
    ctx.drawImage(bike.front, sx - 4 * S, sy + 2 * S, 24 * S, 16 * S);
    e._sx = sx; e._sy = sy - 3 * S - bob;
  }
  function wrap(text, max) {
    const words = String(text).split(/\s+/), lines = [];
    let cur = '';
    for (let w of words) {
      while (w.length > max) { if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, max)); w = w.slice(max); }
      if (!cur) cur = w;
      else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }
  function fontSize() { return Math.max(Math.round(8 * dpr), Math.round(S * 2.6)); }
  function drawBubble(text, cx, bottom) {
    const fs = fontSize();
    ctx.font = I18N.canvasFont(fs);
    const lines = wrap(text, 20), lh = Math.round(fs * 1.5), pad = Math.round(fs * 0.7);
    let w = 0;
    for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
    w = Math.ceil(w) + pad * 2;
    const h = lines.length * lh - (lh - fs) + pad * 2;
    let x = Math.round(cx - w / 2);
    x = Math.max(4, Math.min(canvas.width - w - 4, x));
    const y = Math.round(bottom - h - 3 * S);
    ctx.fillStyle = '#1c1c28';
    ctx.fillRect(x, y - S, w, h + 2 * S); ctx.fillRect(x - S, y, w + 2 * S, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1c1c28';
    ctx.fillRect(cx - 2 * S, y + h, 4 * S, S); ctx.fillRect(cx - S, y + h + S, 2 * S, S);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - S, y + h - S, 2 * S, S + 1);
    ctx.fillStyle = '#1c1c28';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, x + pad, y + pad + i * lh));
  }
  function drawStink(e, now) {                       // wavy green lines rising around someone who ate Luosifen
    const fadeOut = Math.min(1, (e.stink - now) / 4000), b = Math.max(2, Math.round(S * 1.5));
    ctx.globalAlpha = 0.22 * fadeOut;                  // a green haze around them
    ctx.fillStyle = '#7ac848';
    ctx.beginPath(); ctx.ellipse(e._sx + 8 * S, e._sy + 9 * S, 12 * S, 9 * S, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 5; k++) {                      // and wavy lines drifting up
      const ph = (now / 1400 + k / 5) % 1;
      const x = e._sx + [-3, 14, 5, -1, 12][k] * S + Math.round(Math.sin(now / 260 + k * 2) * 2) * S;
      const y = e._sy + 10 * S - Math.round(ph * 22) * S;
      ctx.globalAlpha = Math.max(0, (1 - ph * 0.8) * fadeOut);
      ctx.fillStyle = k % 2 ? '#8ad058' : '#4a9a30';
      for (const [dx, dy] of [[0, 0], [1, 1], [1, 2], [0, 3], [0, 4], [1, 5]]) ctx.fillRect(x + dx * b, y + dy * b, b, b);
    }
    ctx.globalAlpha = 1;
  }
  function drawLabel(e, now, label, color) {
    if (e._sx == null) return;
    const cx = e._sx + 8 * S;
    let y = e._sy - S;
    const fs = fontSize();
    if (label) {
      ctx.font = I18N.canvasFont(fs);
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(3, Math.round(fs / 2.5));
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,20,34,0.92)';
      ctx.strokeText(label, cx, y);
      ctx.fillStyle = color;
      ctx.fillText(label, cx, y);
      y -= fs + S;
    }
    if (e.stink && now < e.stink) drawStink(e, now);
    if (e.eating && now < e.eating.until) {                          // eating or drinking: the food in a bubble
      const bob = Math.round(Math.sin(now / 110)) * S;
      ctx.drawImage(A.foodBubble(e.eating.food), cx - 10 * S, y - 22 * S + bob, 20 * S, 21 * S);
      y -= 22 * S;
    }
    if (e.bubble && now < e.bubble.until) drawBubble(e.bubble.text, cx, y + 2 * S);
  }
  // building names and room signs are drawn in the pixel font when the map is made; in other languages a
  // translated sign is painted over each one, sharp at screen size
  const SIGN_FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Myanmar Text", "Noto Sans Myanmar", "Segoe UI", sans-serif';
  function drawSigns(m) {
    if (I18N.get() === 'en' || !m.signs) return;
    const sys = I18N.systemFont();
    for (const sg of m.signs) {
      const text = T(sg.text);
      if (text === sg.text) continue;                                    // numbers and codes stay as they are
      const cx = (sg.x + sg.w / 2 - cam.x) * S, cy = (sg.y + sg.h / 2 - cam.y) * S, h = Math.round(sg.h * S);
      if (cx < -300 || cy < -60 || cx > canvas.width + 300 || cy > canvas.height + 60) continue;
      const fs = Math.max(8, Math.round(sys ? h * 0.74 : h * 0.5));
      ctx.font = sys ? '700 ' + fs + 'px ' + SIGN_FONT : fs + 'px "Press Start 2P", monospace';
      const w = Math.round(Math.max(sg.w * S, ctx.measureText(text).width + 6 * S)), x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
      ctx.fillStyle = '#1c1c28'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = sg.bg; ctx.fillRect(x + S, y + S, w - 2 * S, h - 2 * S);
      ctx.fillStyle = sg.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, Math.round(cx), Math.round(cy + S * 0.5));
    }
  }
  function drawUseHints(m, now) {                     // a bouncing tag over things you can walk into when you are close
    // shops (vending machines, the Fulishe shelves) stand side by side: only the nearest one gets a tag
    let shop = null, best = 9;
    for (const o of m.objects) {
      const use = W.useAt(m, o.x, o.y);
      if (use !== 'vending' && use !== 'mart') continue;
      const { w } = W.dims(o), d = Math.max(0, Math.abs(me.x + 0.5 - (o.x + w / 2)) - w / 2) + Math.abs(me.y - o.y);
      if (d <= 1.01 && d < best) { best = d; shop = o; }
    }
    for (const o of m.objects) {
      const use = W.useAt(m, o.x, o.y);
      if (!use || ((use === 'vending' || use === 'mart') && o !== shop)) continue;
      const { w, ext } = W.dims(o), cx = o.x + w / 2, isShop = o === shop;
      const near = use === 'notices' ? 4 : use === 'youbike' ? 2 : 0.5;          // benches: only when you stand right by one
      if (!isShop && (Math.abs(me.x + 0.5 - cx) > w / 2 + near || Math.abs(me.y - o.y) > Math.max(1, near + 2) || (use === 'bench' && (me.sit || me.bike)))) continue;
      const top = isShop ? o.y - ext : o.y;
      const fs = fontSize(), x = Math.round((cx * 16 - cam.x) * S), y = Math.round((top * 16 - 3 - cam.y) * S) + Math.round(Math.sin(now / 160) * 2) * S;
      ctx.font = I18N.canvasFont(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.round(fs / 2.5)); ctx.strokeStyle = 'rgba(20,20,34,0.92)';
      const label = T(isShop ? 'WALK IN TO BUY' : use === 'notices' ? 'WALK IN TO READ' : use === 'youbike' ? (me.bike ? 'WALK IN TO RETURN' : 'WALK IN TO RIDE') : 'WALK IN TO SIT');
      ctx.strokeText(label, x, y); ctx.fillStyle = '#ffe066'; ctx.fillText(label, x, y);
    }
  }
  function viewMap() { return mode === 'play' ? me.map : 'campus'; }

  let lastRender = 0;
  function render(now) {
    const rdt = Math.min(100, Math.max(0, now - (lastRender || now)));
    lastRender = now;
    const m = maps[viewMap()];
    const L = layers(m.id);
    const frame = ((now / 520) | 0) & 1;
    let cx, cy;
    if (mode === 'play') {
      const p = entPos(me, now);
      cx = p[0] * 16 + 8; cy = p[1] * 16 + 4;
    } else {
      const t = now / 1000;
      cx = 16 * (m.w / 2 + (m.w / 2 - 14) * Math.sin(t * 0.03)); cy = 16 * (m.h / 2 + (m.h / 2 - 9) * Math.sin(t * 0.023 + 1));
    }
    const mw = m.w * 16, mh = m.h * 16;
    let camX = cx - VW / 2, camY = cy - VH / 2;
    camX = mw <= VW ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, camX));
    camY = mh <= VH ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, camY));
    cam.x = Math.round(camX * S) / S; cam.y = Math.round(camY * S) / S;

    ctx.fillStyle = '#0c0c14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    blit(L.base[frame], mw, mh);
    let view = null;
    if (mode === 'play') {
      const [mx, my] = entPos(me, now);
      view = { S, camX: cam.x, camY: cam.y, w: canvas.width, h: canvas.height, now, dt: rdt, lights: [], entPos, meX: mx, meY: my, map: m.id, tx: me.x, ty: me.y, running: !me.bike && isRunning() };
      Class.drawWorld(ctx, view);                                  // the classroom to reach glows on the floor
      Snake.drawWorld(ctx, view);                                  // a snake on the campus, under the players
    }
    const list = [];
    for (const n of npcs.values()) if (n.map === m.id) list.push(n);
    if (mode === 'play') {
      for (const o of others.values()) if (o.map === m.id) list.push(o);
      list.push(me);
      if (m.id === 'campus') for (const e of Patrol.smokers()) {
        if (e.state === 'caught' && now - e.caughtAt > 900 && ((now / 90) | 0) & 1) continue;   // blink, then gone
        list.push(e);
      }
    }
    const depth = e => (e.sit ? e.sit.y + 0.01 : entPos(e, now)[1]);
    list.sort((a, b) => depth(a) - depth(b));
    for (const e of list) drawEntity(e, now);
    blit(L.top[frame], mw, mh);
    drawSigns(m);
    const night = !!view && m.id === 'campus' && Patrol.night() > 0;
    if (night) {
      view.lights.push({ key: 'me', x: view.meX, y: view.meY, dir: me.dir });
      for (const id of Patrol.others()) {                          // your opponent's flashlight
        const o = others.get(id);
        if (o && o.map === 'campus') { const [ox, oy] = entPos(o, now); view.lights.push({ key: 'p' + id, x: ox, y: oy, dir: o.dir }); }
      }
      Patrol.drawNight(ctx, view);
    }
    if (mode === 'play') {
      for (const o of others.values()) if (o.map === m.id) drawLabel(o, now, o.name, '#ffffff');
      drawLabel(me, now, me.name, '#ffe066');
    }
    if (view) drawUseHints(m, now);
    if (night) Patrol.drawOver(ctx, view);
    if (view) Class.drawOver(ctx, view);
    if (view) Snake.drawOver(ctx, view);
    if (fade.v > 0.001) { ctx.fillStyle = 'rgba(8,8,16,' + fade.v.toFixed(3) + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }
  // ------------------------------------------------------------------ title / character creator
  const OPTS = [
    { k: 'skin', label: 'SKIN', n: W.LOOK_OPTS.skin, color: i => A.PALETTE.skin[i] },
    { k: 'hair', label: 'HAIR', n: W.LOOK_OPTS.hair, color: i => A.PALETTE.hair[i] },
    { k: 'hs', label: 'STYLE', n: W.LOOK_OPTS.hs, text: i => T(['SHORT', 'LONG', 'CAP'][i]) },
    { k: 'shirt', label: 'SHIRT', n: W.LOOK_OPTS.shirt, color: i => A.PALETTE.shirt[i] },
    { k: 'bag', label: 'BAG', n: W.LOOK_OPTS.bag, color: i => A.PALETTE.bag[i] }
  ];
  const painters = [], relabel = [];
  function buildCreator() {
    const box = $('opts');
    OPTS.forEach(o => {
      const row = document.createElement('div'); row.className = 'opt';
      const lab = document.createElement('span'); lab.className = 'lab';
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '<';
      const val = document.createElement('span'); val.className = 'val';
      const next = document.createElement('button'); next.type = 'button'; next.textContent = '>';
      const names = () => { lab.textContent = T(o.label); prev.setAttribute('aria-label', T('Previous {what}', { what: T(o.label) })); next.setAttribute('aria-label', T('Next {what}', { what: T(o.label) })); };
      names(); relabel.push(names);
      const paint = () => {
        const i = me.look[o.k] || 0;
        if (o.color) { val.textContent = ''; val.style.background = o.color(i); val.classList.add('sw'); }
        else { val.textContent = o.text(i); val.style.background = ''; }
      };
      const step = d => { me.look[o.k] = ((me.look[o.k] || 0) + d + o.n) % o.n; paint(); SFX.init(); SFX.play('cursor'); };
      prev.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      paint();
      painters.push(paint);
      row.append(lab, prev, val, next);
      box.appendChild(row);
    });
    $('btn-random').addEventListener('click', () => {
      OPTS.forEach(o => { me.look[o.k] = (Math.random() * o.n) | 0; });
      painters.forEach(p => p());
      SFX.init(); SFX.play('select');
    });
  }
  function randomLook() { OPTS.forEach(o => { me.look[o.k] = (Math.random() * o.n) | 0; }); painters.forEach(p => p()); }
  const pv = $('preview'), pvx = pv.getContext('2d');
  pvx.imageSmoothingEnabled = false;
  function drawPreview(now) {
    const dirs = ['down', 'left', 'up', 'right'];
    const dir = dirs[((now / 1100) | 0) % 4];
    const fr = [0, 1, 0, 2][((now / 200) | 0) % 4];
    pvx.clearRect(0, 0, pv.width, pv.height);
    pvx.fillStyle = 'rgba(0,0,0,0.18)';
    pvx.fillRect(18, 84, 60, 8);
    pvx.drawImage(A.charSheet(me.look), fr * 16, DIR_ROW[dir] * 16, 16, 16, 0, 0, 96, 96);
  }
  function showAccounts() {
    const all = Account.all();
    if (!all.length) { showCreator(false); return; }
    $('login-form').classList.add('hidden');
    $('accounts').classList.remove('hidden');
    const list = $('acc-list');
    list.textContent = '';
    for (const a of all) list.appendChild(accountRow(a));
  }
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function accountRow(a) {
    const row = el('div', 'acc');
    const cv = el('canvas'); cv.width = 16; cv.height = 16;
    cv.getContext('2d').drawImage(A.charSheet(a.look), 0, 0, 16, 16, 0, 0, 16, 16);
    const who = el('div', 'who');
    who.append(el('b', '', a.name), el('span', '', T('{n} COINS', { n: a.coins | 0 })));
    const go = el('button', 'go', T('CONTINUE')); go.type = 'button';
    go.addEventListener('click', () => playAs(a, go));
    const del = el('button', 'del', 'X'); del.type = 'button';
    del.title = T('Delete {name}', { name: a.name }); del.setAttribute('aria-label', del.title);
    del.addEventListener('click', () => askDelete(row, a));
    row.append(cv, who, go, del);
    return row;
  }
  function askDelete(row, a) {
    SFX.init(); SFX.play('cursor');
    row.className = 'acc ask'; row.textContent = '';
    const yes = el('button', 'del', T('DELETE')), no = el('button', 'keep', T('KEEP'));
    yes.type = no.type = 'button';
    yes.addEventListener('click', () => { Account.remove(a.id); SFX.play('bump'); showAccounts(); });
    no.addEventListener('click', () => { SFX.play('cursor'); showAccounts(); });
    row.append(el('span', '', T('Delete {name}? Their coins and progress will be gone for good.', { name: a.name })), yes, no);
  }
  function showCreator(canGoBack) {
    $('accounts').classList.add('hidden');
    $('login-form').classList.remove('hidden');
    $('acc-back').classList.toggle('hidden', !canGoBack);
    $('name-input').value = '';
    randomLook();
  }
  function playAs(a, btn) {
    SFX.init(); SFX.play('select');
    if (a.lang) I18N.set(a.lang);                       // each student keeps the language it was made with
    Account.use(a);
    me.name = a.name; me.look = Object.assign({}, a.look);
    startJoining(btn);
  }
  function startJoining(btn) {
    net.wantJoin = true;
    document.querySelectorAll('#login button').forEach(b => { b.disabled = true; });
    if (btn) btn.textContent = T('JOINING...');
    if (net.connected) net.join();
    else setStatus('Waiting for the server...');
    setTimeout(() => {
      if (mode !== 'title') return;
      net.wantJoin = false;
      document.querySelectorAll('#login button').forEach(b => { b.disabled = false; });
      $('enter-btn').textContent = T('CREATE ACCOUNT');
      if (!$('accounts').classList.contains('hidden')) showAccounts();
    }, 6000);
  }
  function submit(e) {
    if (e) e.preventDefault();
    const input = $('name-input');
    const name = input.value.replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 12);
    const nope = text => { if (text) setStatus(text); input.focus(); input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 400); };
    if (!name) { nope(); return; }
    if (Account.nameTaken(name)) { nope(T('You already have a student called {name}.', { name })); return; }
    SFX.init(); SFX.play('select');
    const a = Account.create(name, me.look);
    a.lang = I18N.get();
    Account.use(a);
    me.name = a.name;
    startJoining($('enter-btn'));
  }
  function enterPlay(returning) {
    mode = 'play';
    $('login').classList.add('hidden');
    document.body.classList.add('playing');
    fade.v = 1; fadeTo(0, 600);
    SFX.startMusic();
    if (!store.get('seenHelp', false)) { toggleHelp(true); store.set('seenHelp', true); }
    logSys(returning ? T('Welcome back, {name}!', { name: me.name }) : T('Welcome to NTNU Linkou Days, {name}!', { name: me.name }));
    logSys('Explore the campus with your friends. Press H for help.');
  }
  $('login-form').addEventListener('submit', submit);              // (still caught, so the page never reloads)
  $('enter-btn').addEventListener('click', submit);
  $('name-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  buildCreator();
  // the language buttons (on the creator and in Settings)
  function langButtons(boxId) {
    const box = $(boxId);
    box.textContent = '';
    for (const l of I18N.LANGS) {
      const b = el('button', 'lang-btn' + (l.id === I18N.get() ? ' on' : ''), l.name);
      b.type = 'button'; b.lang = l.id;
      b.addEventListener('click', () => { SFX.init(); SFX.play('cursor'); I18N.set(l.id); });
      box.appendChild(b);
    }
  }
  langButtons('lang-pick');
  $('enter-btn').textContent = T('CREATE ACCOUNT');
  setStatus('Connecting to server...');
  $('acc-new').addEventListener('click', () => { SFX.init(); SFX.play('cursor'); showCreator(true); });
  $('acc-back').addEventListener('click', () => { SFX.init(); SFX.play('cursor'); showAccounts(); });
  if (Account.all().length) showAccounts(); else showCreator(false);

  // ------------------------------------------------------------------ touch controls
  // Which way phones are held. 'landscape' (chosen: a much wider view of the campus, the stick under the left
  // thumb, buttons under the right), 'portrait', or 'any'. Holding the phone the other way shows a
  // "turn your phone" screen. Both layouts are kept in style.css, so switching back is just this line.
  const MOBILE_ORIENTATION = 'landscape';
  document.body.dataset.orient = MOBILE_ORIENTATION;
  if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
  function lockOrientation() {                         // only works in full screen on some phones; harmless otherwise
    try { if (MOBILE_ORIENTATION !== 'any' && screen.orientation && screen.orientation.lock) screen.orientation.lock(MOBILE_ORIENTATION).catch(() => {}); } catch (e) { /* not supported */ }
  }
  document.addEventListener('pointerdown', lockOrientation, { once: true });
  // The joystick: put a thumb down anywhere in the lower-left area and drag. The stick jumps to your thumb;
  // a short drag walks, a long drag runs (the knob turns gold). It goes back to its corner when you let go.
  const STICK_R = 60, STICK_DEAD = 10, STICK_RUN = 38, STICK_MAX = 42;
  const stickEl = $('stick'), knob = $('stick-knob'), zone = $('stick-zone');
  let stickPtr = null, scx = 0, scy = 0;
  function placeStick(x, y) { scx = x; scy = y; stickEl.style.left = x + 'px'; stickEl.style.top = y + 'px'; }
  function homeStick() { placeStick(24 + STICK_R, innerHeight - 24 - STICK_R); }
  function setStick(dir, run) {
    if (dir && dir !== stick.dir) { const t = performance.now(); pressedAt[dir] = t; tap = { d: dir, t }; me.turnHold = false; }
    stick.dir = dir; stick.run = !!(dir && run);
    stickEl.classList.toggle('run', stick.run);
  }
  function moveStick(x, y) {
    const dx = x - scx, dy = y - scy, len = Math.hypot(dx, dy), k = len > STICK_MAX ? STICK_MAX / len : 1;
    knob.style.transform = 'translate(' + Math.round(dx * k) + 'px, ' + Math.round(dy * k) + 'px)';
    if (len < STICK_DEAD) { setStick(null, false); return; }
    let dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    if (stick.dir && dir !== stick.dir) {                       // a little stickiness so diagonals don't flicker
      const [ux, uy] = W.DIRS[stick.dir];
      if ((dx * ux + dy * uy) / len > 0.6) dir = stick.dir;
    }
    setStick(dir, len > STICK_RUN);
  }
  function releaseStick() {
    stickPtr = null;
    setStick(null, false);
    knob.style.transform = '';
    stickEl.classList.remove('active');
    homeStick();
  }
  zone.addEventListener('pointerdown', e => {
    if (stickPtr != null || mode !== 'play') return;
    e.preventDefault(); SFX.init();
    if (helpOpen) { toggleHelp(false); return; }
    stickPtr = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer (tests) */ }
    const m = STICK_R + 6;
    placeStick(Math.max(m, Math.min(innerWidth - m, e.clientX)), Math.max(m, Math.min(innerHeight - m, e.clientY)));
    stickEl.classList.add('active');
    moveStick(e.clientX, e.clientY);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === stickPtr) { e.preventDefault(); moveStick(e.clientX, e.clientY); } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => zone.addEventListener(t, e => { if (e.pointerId === stickPtr) releaseStick(); }));
  window.addEventListener('resize', () => { if (stickPtr == null) homeStick(); });
  homeStick();
  $('btn-chat').addEventListener('click', () => { if (chatBox.classList.contains('active')) closeChat(); else openChat(); });   // tap again to close
  $('btn-getoff').addEventListener('click', () => getOff('You got off the YouBike.'));

  // ------------------------------------------------------------------ mini games
  let staked = 0, myIndex = 0;          // coins held for the multiplayer match being played
  function changeCoins(n, note) {
    if (!Account.current() || !n) return;
    Bag.setCoins(Account.addCoins(n));
    if (note) toast(note);
  }
  const coins = () => (Account.current() || {}).coins | 0;
  function stopWalking() { dirStack.length = 0; tap = null; running = false; releaseStick(); if (document.activeElement === chatInput) closeChat(); }
  LR.init({
    look: () => me.look,
    send: m => net.send(m),
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); },
    coins,
    onScore: (score, reward) => {                                // single player: best score + coins earned
      const a = Account.current();
      if (!a) return;
      Missions.track('lunch-served', score);
      if (score > (a.best.lunchrush || 0)) a.best.lunchrush = score;
      Account.save();
      changeCoins(reward, reward ? T('+{n} coins!', { n: reward }) : '');
    }
  });
  Patrol.init({
    send: m => net.send(m),
    coins,
    toast,
    startMove,
    campus: () => maps.campus,
    near: (x, y, r) => me.map === 'campus' && Math.abs(me.x - x) + Math.abs(me.y - y) <= r,
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); },
    onCard: () => stopWalking(),
    onStart: () => {                                             // the server moved us to the start: fade in
      stopWalking(); Phone.toggle(false); Bag.toggle(false); getOff(); me.sit = null;
      fade.v = Math.max(fade.v, 0.85); fadeTo(0, 700);
    },
    onSolo: (caught, reward) => {                                // solo: best catch + coins earned
      const a = Account.current();
      if (!a) return;
      if (caught > (a.best.patrol || 0)) a.best.patrol = caught;
      Account.save();
      changeCoins(reward, reward ? T('+{n} coins!', { n: reward }) : '');
    }
  });
  let navCache = null;
  Class.init({
    send: m => net.send(m),
    coins,
    toast,
    startMove,
    nav: () => navCache || (navCache = W.makeNav(maps)),
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); },
    onCard: () => stopWalking(),
    onStart: () => {                                             // the server put us in a dorm room: fade in
      stopWalking(); Phone.toggle(false); Bag.toggle(false); getOff(); me.sit = null;
      fade.v = Math.max(fade.v, 0.85); fadeTo(0, 700);
    },
    onSolo: (onTime, reward) => {                                // solo: best day + coins earned
      const a = Account.current();
      if (!a) return;
      if (onTime > (a.best.classrush || 0)) a.best.classrush = onTime;
      Account.save();
      changeCoins(reward, reward ? T('+{n} coins!', { n: reward }) : '');
    }
  });
  Phone.init({
    send: m => net.send(m),
    best: () => LR.getBest(),
    patrolBest: () => Patrol.getBest(),
    classBest: () => Class.getBest(),
    classIcon: g => Class.icon(g),
    busy: () => Patrol.active() || Class.active(),
    playClass: () => Class.offer(),
    coins,
    playSingle: () => LR.offer(),
    playPatrol: () => Patrol.offer(),
    offline: () => me.map === 'auditorium',                     // no signal inside the auditorium
    onOpen: () => { stopWalking(); Bag.toggle(false); if (me.map === 'auditorium') Missions.track('nosignal'); },
    missions: () => Missions.list(),
    claimable: () => Missions.claimable(),
    claim: id => { const r = Missions.claim(id); if (r) { changeCoins(r, T('+{n} coins!', { n: r })); updateBadge(); } return r; },
    saved: () => savedNotices(),
    unsave: id => unsaveNotice(id),
    openUrl: url => Notices.openPage(url),
    // the NET shop
    look: () => Object.assign({}, me.look),
    owned: (kind, i) => ownedClothes().includes(kind + ':' + i),
    buy: (kind, i) => {
      const item = (A.CLOTHES[kind] || [])[i], a = Account.current();
      if (!item || !a) return T('That is not for sale.');
      if (ownedClothes().includes(kind + ':' + i)) { wearLook(kind, i); return ''; }
      if ((a.coins | 0) < item.price) return T('You need {n} coins for the {item}.', { n: item.price, item: T(item.name) });
      changeCoins(-item.price);
      a.owned.push(kind + ':' + i);
      Account.save();
      wearLook(kind, i);
      SFX.play('serve');
      toast(T('You bought the {item}! -{n} coins', { item: T(item.name), n: item.price }));
      Missions.track('buy');
      return '';
    },
    wear: (kind, i) => { if (!i || ownedClothes().includes(kind + ':' + i)) wearLook(kind, i); }
  });
  function ownedClothes() { const a = Account.current(); return a ? (a.owned = Array.isArray(a.owned) ? a.owned : []) : []; }
  function wearLook(kind, i) {                                   // put on (or take off, i = 0) clothes; everyone sees it
    me.look = Object.assign({}, me.look, { [kind]: i | 0 });
    const a = Account.current();
    if (a) { a.look = Object.assign({}, me.look); Account.save(); }
    net.send({ t: 'look', look: me.look });
  }
  // ------------------------------------------------------------------ the snake (snake.js)
  let respawning = 0;
  function snakeKO(fine) {                           // bitten three times: lose some coins, wake up in the Health Center
    const lost = Math.min(fine, coins());
    if (lost) changeCoins(-lost);
    toast(T('The snake bit you 3 times! You lost {n} coins.', { n: lost }));
    stopWalking();
    fade.busy = true; respawning = performance.now();
    fadeTo(1, 450, () => {
      net.send({ t: 'respawn' });
      setTimeout(() => { if (respawning) { respawning = 0; fadeTo(0, 300, () => { fade.busy = false; }); } }, 3000);
    });
  }
  Snake.init({
    W, maps,
    me: () => me,
    player: id => others.get(id),
    allowed: () => mode === 'play' && !Patrol.active() && !Class.active(),
    free: () => canControl(),
    send: m => net.send(m),
    hint: text => toast(T(text)),
    toast: text => toast(T(text)),
    escaped: () => Missions.track('snake-escape'),
    ko: snakeKO
  });

  // ------------------------------------------------------------------ food and drink, the student ID card
  const FOOD = {};
  W.FOODS.forEach(fd => (FOOD[fd.id] = fd));
  function bagItems() { const a = Account.current(); if (!a) return []; return (a.bag = Array.isArray(a.bag) ? a.bag : []); }
  function buyFood(id, shop) {
    const fd = FOOD[id], a = Account.current();
    if (!fd || !a) return T('That is not for sale.');
    if ((a.coins | 0) < fd.price) return T('You need {n} coins for the {item}.', { n: fd.price, item: T(fd.name) });
    const bag = bagItems();
    let slot = bag.find(i => i.id === id);
    if (!slot) { slot = { id, name: fd.name, qty: 0 }; bag.push(slot); }
    slot.qty = (slot.qty | 0) + 1;
    changeCoins(-fd.price);                                     // also saves the account
    Account.save();
    Bag.setItems(bag);
    SFX.play(shop === 'vending' ? 'clunk' : 'serve');
    return '';
  }
  let lastEat = 0;
  function eatFood(id) {
    const fd = FOOD[id], bag = bagItems(), slot = bag.find(i => i.id === id), t = performance.now();
    if (!fd || !slot || (slot.qty | 0) < 1 || t - lastEat < 1500) return;
    lastEat = t;
    slot.qty -= 1;
    if (slot.qty <= 0) bag.splice(bag.indexOf(slot), 1);
    Account.save();
    Bag.setItems(bag);
    Bag.toggle(false);                                          // close the bag so you can see yourself eat
    net.send({ t: 'eat', food: id });                          // everyone sees the food over your head
    toast(fd.smelly ? T('You ate the {item}. Everyone nearby can smell it!', { item: T(fd.name) })
      : fd.kind === 'drink' ? T('You drank the {item}. Refreshing!', { item: T(fd.name) }) : T('You ate the {item}. Yum!', { item: T(fd.name) }));
    Missions.track(fd.kind === 'drink' ? 'drink' : 'eat', id);
  }
  Shop.init({
    coins,
    inBag: id => { const it = bagItems().find(i => i.id === id); return it ? it.qty | 0 : 0; },
    buy: buyFood,
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); }
  });
  IdCard.init({
    account: () => Account.current(),
    look: () => me.look,
    onDownload: () => Missions.track('idcard')
  });
  Bag.init({
    onOpen: () => { stopWalking(); Phone.toggle(false); Missions.track('bag'); },
    onClose: () => IdCard.toggle(false),
    use: eatFood,
    showId: () => { IdCard.toggle(true); Missions.track('idcard'); }
  });

  // ------------------------------------------------------------------ missions + saved announcements
  // every building you can walk into from the campus, for the Campus Explorer mission
  const places = [];
  for (const w of maps.campus.warps) {
    if (places.some(p => p.id === w.to) || !maps[w.to]) continue;
    places.push({ id: w.to, name: maps[w.to].name.replace(/ 1F$/, '') });
  }
  let miniTimer = null;
  function miniPop(text) {                                     // a small popup next to the phone button
    const el = $('mini-pop');
    el.textContent = T(text);
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(miniTimer);
    miniTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  I18N.onChange(id => {
    relabel.forEach(fn => fn()); painters.forEach(fn => fn());
    langButtons('lang-pick');
    if (mode === 'title') {
      if (!$('accounts').classList.contains('hidden')) showAccounts();
      if (!$('enter-btn').disabled) $('enter-btn').textContent = T('CREATE ACCOUNT');
    }
    setStatus(lastStatus[0], lastStatus[1]);
    if (settingsOpen) paintSettings();
    const a = Account.current();
    if (a && mode === 'play') { a.lang = id; Account.save(); checkRegion(); }
    if (Bag.refresh) Bag.refresh();
  });
  function updateBadge() {
    const n = Missions.claimable(), btn = $('btn-phone');
    let b = btn.querySelector('.dock-badge');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('i'); b.className = 'dock-badge'; btn.appendChild(b); }
    b.textContent = String(n);
  }
  Missions.init({
    places,
    account: () => Account.current(),
    save: () => Account.save(),
    onComplete: () => {
      miniPop('MISSION COMPLETE!');
      SFX.play('end');
      updateBadge();
      Phone.refresh();
    }
  });
  function savedNotices() { const a = Account.current(); return a ? (a.saved = Array.isArray(a.saved) ? a.saved : []) : []; }
  function unsaveNotice(id) {
    const a = Account.current();
    if (!a) return;
    a.saved = savedNotices().filter(n => n.id !== id);
    Account.save();
    Phone.refresh();
  }
  Notices.init({
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); },
    onRead: () => Missions.track('notice-read'),
    isSaved: id => savedNotices().some(n => n.id === id),
    save: n => {
      const a = Account.current();
      if (!a || savedNotices().some(x => x.id === n.id)) return;
      a.saved.unshift({ id: n.id, title: n.title, date: n.date, tag: n.tag, summary: n.summary, url: n.url, savedAt: Date.now() });
      Account.save();
      Missions.track('notice-saved');
      toast('Saved to your phone: Announcements');
    },
    unsave: id => unsaveNotice(id),
    onList: list => {                                            // keep saved copies up to date with the board
      const a = Account.current();
      if (!a || !Array.isArray(a.saved)) return;
      let changed = false;
      for (const n of a.saved) {
        const fresh = list.find(x => x.id === n.id);
        if (fresh && (fresh.title !== n.title || fresh.url !== n.url || fresh.summary !== n.summary)) { Object.assign(n, fresh); changed = true; }
      }
      if (changed) Account.save();
    }
  });
  $('btn-phone').addEventListener('click', () => { if (!LR.isOpen()) Phone.toggle(); });
  $('btn-bag').addEventListener('click', () => { if (!LR.isOpen()) Bag.toggle(); });

  // ------------------------------------------------------------------ main loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(50, now - last);
    last = now;
    update(now, dt);
    render(now);
    LR.update(now);
    Patrol.update(now);
    Class.update(now);
    if (mode === 'title') drawPreview(now);
    requestAnimationFrame(loop);
  }
  const fontReady = document.fonts && document.fonts.load ? document.fonts.load('12px "Press Start 2P"').catch(() => null) : Promise.resolve();
  Promise.race([fontReady, new Promise(r => setTimeout(r, 1500))]).then(() => {
    layers('campus');
    $('loading').classList.add('hidden');
    requestAnimationFrame(loop);
  });
  net.connect();

  // debug handle for testing in the console
  window.BAO = {
    me, others, npcs, maps, net,
    zoom(s) { forcedS = s || null; resize(); },
    stick,
    state: () => ({ mode, fadeBusy: fade.busy, helpOpen, settingsOpen, canControl: canControl() }),
    patrol: Patrol,
    classRush: Class,
    missions: Missions,
    notices: Notices,
    // draw one frame by hand (requestAnimationFrame is paused in background tabs)
    frame(t) { const now = t || performance.now(); update(now, 16); Patrol.update(now); Class.update(now); render(now); },
    snake: () => Snake.spawnNow()                     // make a snake appear now
  };
})();
