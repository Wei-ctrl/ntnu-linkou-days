/* Brightleaf Academy Online - client */
(function () {
  'use strict';
  const W = window.WORLD, A = window.ART, SFX = window.SFX, LR = window.LunchRush, Phone = window.Phone, Bag = window.Bag;
  const maps = W.buildAll();
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const FONT = '"Press Start 2P", monospace';
  const DIR_ROW = { down: 0, up: 1, left: 2, right: 3 };
  const WALK_MS = 230, RUN_MS = 125, NPC_MS = 420;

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
  let token = store.get('token', null);
  if (!token) { token = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('token', token); }

  const me = {
    id: null, name: '', look: Object.assign({ skin: 0, hair: 0, hs: 0, shirt: 1, bag: 0 }, store.get('look', {})),
    map: 'campus', x: 13, y: 41, dir: 'right', fromX: 13, fromY: 41, moving: false, t0: 0, dur: WALK_MS, foot: 0,
    bumpUntil: 0, turnHold: false
  };
  const others = new Map();
  const npcs = new Map();
  let mode = 'title';
  let running = false;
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
    others.set(p.id, { id: p.id, name: p.name, look: p.look, map: p.map, x: p.x, y: p.y, fromX: p.x, fromY: p.y, dir: p.dir, moving: false, t0: 0, dur: WALK_MS, foot: 0 });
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
    b.textContent = text;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 2600);
  }
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function checkRegion(force) {
    const name = W.regionAt(maps[me.map], me.x, me.y);
    if (name !== currentRegion) { currentRegion = name; showBanner(name); }
    else if (force) showBanner(name);
    $('hud-loc').textContent = name;
  }

  // ------------------------------------------------------------------ chat
  const chatInput = $('chat-input'), chatLog = $('chat-log'), chatBox = $('chat');
  let chatFadeTimer = null;
  function openChat() {
    if (mode !== 'play') return;
    chatInput.classList.remove('hidden');
    chatBox.classList.add('active');
    dirStack.length = 0;
    setTimeout(() => chatInput.focus(), 0);
  }
  function closeChat() {
    chatInput.value = '';
    chatInput.blur();
    chatInput.classList.add('hidden');
    chatBox.classList.remove('active');
    bumpChatFade();
  }
  function sendChat() {
    const t = chatInput.value.trim();
    if (t) net.send({ t: 'chat', text: t });
    closeChat();
  }
  function bumpChatFade() {
    chatBox.classList.add('recent');
    clearTimeout(chatFadeTimer);
    chatFadeTimer = setTimeout(() => chatBox.classList.remove('recent'), 9000);
  }
  function logLine(cls, name, text, where) {
    const div = document.createElement('div');
    div.className = 'line ' + cls;
    if (where) { const s = document.createElement('i'); s.textContent = '[' + where + '] '; div.appendChild(s); }
    if (name) { const b = document.createElement('b'); b.textContent = name + ': '; div.appendChild(b); }
    div.appendChild(document.createTextNode(text));
    chatLog.appendChild(div);
    while (chatLog.children.length > 50) chatLog.removeChild(chatLog.firstChild);
    chatLog.scrollTop = chatLog.scrollHeight;
    bumpChatFade();
  }
  const logSys = t => logLine('sys', '', t);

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
    $('btn-sound').textContent = SFX.isMuted() ? 'SOUND OFF' : 'SOUND ON';
    store.set('muted', SFX.isMuted());
  }
  $('btn-help').addEventListener('click', () => toggleHelp());
  $('btn-sound').addEventListener('click', toggleMute);
  $('help').addEventListener('click', () => toggleHelp(false));
  if (store.get('muted', false)) { SFX.setMuted(true); $('btn-sound').textContent = 'SOUND OFF'; }

  // ------------------------------------------------------------------ input
  const KEYDIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const dirStack = [];
  const pressedAt = {};
  function heldDir() { return dirStack[dirStack.length - 1] || null; }
  let tap = null;  // remembers very short presses that end before the next frame
  function pressDir(d) {
    if (!dirStack.includes(d)) { dirStack.push(d); pressedAt[d] = performance.now(); }
    tap = { d, t: performance.now() };
    me.turnHold = false;
  }
  function releaseDir(d) { const i = dirStack.indexOf(d); if (i >= 0) dirStack.splice(i, 1); }
  window.addEventListener('blur', () => { dirStack.length = 0; running = false; });

  document.addEventListener('keydown', e => {
    if (mode !== 'play') return;
    if (document.activeElement === chatInput) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeChat(); }
      return;
    }
    if (LR.isOpen()) { if (e.code === 'KeyM' && !e.repeat) toggleMute(); else LR.key(e); return; }
    if (Phone.isOpen()) { Phone.key(e); return; }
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
      case 'Digit1': emote('!'); break;
      case 'Digit2': emote('?'); break;
      case 'Digit3': emote('heart'); break;
      case 'Digit4': emote('note'); break;
      case 'Digit5': emote('drop'); break;
    }
  });
  document.addEventListener('keyup', e => {
    const d = KEYDIR[e.code];
    if (d) releaseDir(d);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') running = false;
  });

  function canControl() {
    return mode === 'play' && me.id != null && !fade.busy && !helpOpen && !LR.isOpen() && !Phone.isOpen() && !Bag.isOpen() && document.activeElement !== chatInput;
  }
  function cancel() {
    if (helpOpen) toggleHelp(false);
  }
  function emote(e) {
    if (mode !== 'play') return;
    net.send({ t: 'emote', e });
  }

  // ------------------------------------------------------------------ movement
  function npcAt(map, x, y) {
    for (const n of npcs.values()) if (n.map === map && n.x === x && n.y === y) return n;
    return null;
  }
  function blocked(x, y) {
    if (W.isSolid(maps[me.map], x, y)) return true;
    return !!npcAt(me.map, x, y);
  }
  function tryStep(d, now) {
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
      return;
    }
    me.fromX = me.x; me.fromY = me.y; me.x = nx; me.y = ny;
    me.t0 = now; me.dur = running ? RUN_MS : WALK_MS; me.moving = true; me.foot ^= 1;
    net.send({ t: 'move', map: me.map, x: nx, y: ny, dir: d, run: running });
  }
  function stepDone(now) {
    lastStepEnd = now;
    const w = W.warpAt(maps[me.map], me.x, me.y);
    if (w) { doWarp(w); return; }
    checkRegion();
    if (W.gameAt(maps[me.map], me.x, me.y) === 'lunchrush') LR.offer();
  }
  function doWarp(w) {
    fade.busy = true;
    SFX.play('door');
    fadeTo(1, 170, () => {
      me.map = w.to; me.x = me.fromX = w.tx; me.y = me.fromY = w.ty; me.dir = w.dir; me.moving = false;
      net.send({ t: 'move', map: me.map, x: me.x, y: me.y, dir: me.dir, warp: true });
      layers(me.map);
      currentRegion = '';
      checkRegion();
      fadeTo(0, 220, () => { fade.busy = false; });
    });
  }
  function update(now, dt) {
    updateFade(now);
    if (mode !== 'play') return;
    if (me.moving && now - me.t0 >= me.dur) { me.moving = false; me.fromX = me.x; me.fromY = me.y; stepDone(now); }
    if (tap && now - tap.t > 300) tap = null;
    if (!me.moving && canControl()) {
      const d = heldDir() || (tap && tap.d);
      tap = null;
      if (d) tryStep(d, now);
    }
  }

  // ------------------------------------------------------------------ networking
  function setStatus(t, ok) {
    const el = $('status');
    el.textContent = t;
    el.classList.toggle('ok', !!ok);
  }
  const net = {
    ws: null, connected: false, wantJoin: false, retry: 0,
    connect() {
      if (location.protocol === 'file:') { setStatus('Start the server: node server.js, then open http://localhost:3000'); return; }
      let ws;
      try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); }
      catch (e) { setStatus('Cannot reach the server.'); return; }
      this.ws = ws;
      ws.onopen = () => {
        this.connected = true; this.retry = 0;
        setStatus('Server online - ready to play!', true);
        if (this.wantJoin) this.join();
      };
      ws.onmessage = ev => { let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; } onMessage(msg); };
      ws.onclose = () => {
        const was = this.connected;
        this.connected = false; this.ws = null;
        if (this.kicked) { setStatus('Playing in another window.'); return; }
        if (mode === 'play' && was) toast('Connection lost - reconnecting...');
        setStatus('Server offline - retrying...');
        setTimeout(() => this.connect(), Math.min(5000, 700 * (++this.retry)));
      };
    },
    join() { this.send({ t: 'join', name: me.name, look: me.look, token }); },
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
      case 'lr_room': case 'lr_error': Phone.onNet(msg); break;
      case 'lr_start': Phone.onNet(msg); Bag.toggle(false); LR.startMatch(msg); break;
      case 'lr_score': case 'lr_next': case 'lr_late': case 'lr_end': case 'lr_rematch': LR.onNet(msg); break;
      case 'lr_left': Phone.onNet(msg); LR.onNet(msg); break;
      case 'game_best':
        if (msg.game === 'lunchrush') LR.setBest(msg.best);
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
        others.clear();
        for (const o of msg.players) addOther(o);
        for (const n of msg.npcs) {
          const e = npcs.get(n.id);
          if (e) { e.x = e.fromX = n.x; e.y = e.fromY = n.y; e.dir = n.dir; e.moving = false; }
        }
        onlineCount = msg.online;
        LR.setBest(msg.best && msg.best.lunchrush);
        Bag.setItems(msg.bag);
        Phone.reset();
        if (LR.isOpen() && LR.state().mode !== 'single') LR.close();
        updateHud();
        layers(me.map);
        if (mode !== 'play') enterPlay(msg.returning);
        else toast('Reconnected!');
        currentRegion = '';
        checkRegion();
        break;
      }
      case 'join':
        addOther(msg.player); onlineCount = msg.online; updateHud();
        logSys(msg.player.name + ' arrived on campus.'); SFX.play('join');
        break;
      case 'leave':
        others.delete(msg.id); onlineCount = msg.online; updateHud();
        logSys(msg.name + ' headed home.');
        break;
      case 'move': {
        const o = others.get(msg.id);
        if (!o) break;
        o.dir = msg.dir;
        const dist = Math.abs(msg.x - o.x) + Math.abs(msg.y - o.y);
        if (msg.map !== o.map || dist !== 1) { o.map = msg.map; o.x = o.fromX = msg.x; o.y = o.fromY = msg.y; o.moving = false; }
        else startMove(o, msg.x, msg.y, msg.run ? RUN_MS : WALK_MS, now);
        break;
      }
      case 'turn': { const o = others.get(msg.id); if (o) o.dir = msg.dir; break; }
      case 'pos':
        me.map = msg.map; me.x = me.fromX = msg.x; me.y = me.fromY = msg.y; me.dir = msg.dir; me.moving = false;
        layers(me.map); checkRegion();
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
        logLine(msg.id === me.id ? 'mine' : '', msg.name, msg.text, msg.map !== me.map && maps[msg.map] ? maps[msg.map].name : null);
        if (msg.id !== me.id) SFX.play('chat');
        break;
      }
      case 'emote': {
        const ent = msg.id === me.id ? me : others.get(msg.id);
        if (ent) { ent.emote = { e: msg.e, until: now + 2600 }; if (ent.map === me.map) SFX.play('emote'); }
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
    ctx.font = fs + 'px ' + FONT;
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
  function drawLabel(e, now, label, color) {
    if (e._sx == null) return;
    const cx = e._sx + 8 * S;
    let y = e._sy - S;
    const fs = fontSize();
    if (label) {
      ctx.font = fs + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = Math.max(3, Math.round(fs / 2.5));
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,20,34,0.92)';
      ctx.strokeText(label, cx, y);
      ctx.fillStyle = color;
      ctx.fillText(label, cx, y);
      y -= fs + S;
    }
    if (e.emote && now < e.emote.until) {
      const ic = A.emoteIcon(e.emote.e);
      const bob = Math.round(Math.sin(now / 110)) * S;
      ctx.drawImage(ic, cx - 7 * S, y - 15 * S + bob, 14 * S, 14 * S);
      y -= 15 * S;
    }
    if (e.bubble && now < e.bubble.until) drawBubble(e.bubble.text, cx, y + 2 * S);
  }
  function viewMap() { return mode === 'play' ? me.map : 'campus'; }

  function render(now) {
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
    const list = [];
    for (const n of npcs.values()) if (n.map === m.id) list.push(n);
    if (mode === 'play') {
      for (const o of others.values()) if (o.map === m.id) list.push(o);
      list.push(me);
    }
    list.sort((a, b) => entPos(a, now)[1] - entPos(b, now)[1]);
    for (const e of list) drawEntity(e, now);
    blit(L.top[frame], mw, mh);
    if (mode === 'play') {
      for (const o of others.values()) if (o.map === m.id) drawLabel(o, now, o.name, '#ffffff');
      drawLabel(me, now, me.name, '#ffe066');
    }
    if (fade.v > 0.001) { ctx.fillStyle = 'rgba(8,8,16,' + fade.v.toFixed(3) + ')'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }
  // ------------------------------------------------------------------ title / character creator
  const OPTS = [
    { k: 'skin', label: 'SKIN', n: W.LOOK_OPTS.skin, color: i => A.PALETTE.skin[i] },
    { k: 'hair', label: 'HAIR', n: W.LOOK_OPTS.hair, color: i => A.PALETTE.hair[i] },
    { k: 'hs', label: 'STYLE', n: W.LOOK_OPTS.hs, text: i => ['SHORT', 'LONG', 'CAP'][i] },
    { k: 'shirt', label: 'SHIRT', n: W.LOOK_OPTS.shirt, color: i => A.PALETTE.shirt[i] },
    { k: 'bag', label: 'BAG', n: W.LOOK_OPTS.bag, color: i => A.PALETTE.bag[i] }
  ];
  const painters = [];
  function buildCreator() {
    const box = $('opts');
    OPTS.forEach(o => {
      const row = document.createElement('div'); row.className = 'opt';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = o.label;
      const prev = document.createElement('button'); prev.type = 'button'; prev.textContent = '<'; prev.setAttribute('aria-label', 'Previous ' + o.label);
      const val = document.createElement('span'); val.className = 'val';
      const next = document.createElement('button'); next.type = 'button'; next.textContent = '>'; next.setAttribute('aria-label', 'Next ' + o.label);
      const paint = () => {
        const i = me.look[o.k] || 0;
        if (o.color) { val.textContent = ''; val.style.background = o.color(i); val.classList.add('sw'); }
        else { val.textContent = o.text(i); val.style.background = ''; }
      };
      const step = d => { me.look[o.k] = ((me.look[o.k] || 0) + d + o.n) % o.n; paint(); SFX.init(); SFX.play('cursor'); store.set('look', me.look); };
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
      SFX.init(); SFX.play('select'); store.set('look', me.look);
    });
  }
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
  function submit(e) {
    if (e) e.preventDefault();
    const name = $('name-input').value.replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 12);
    if (!name) { $('name-input').focus(); $('name-input').classList.add('shake'); setTimeout(() => $('name-input').classList.remove('shake'), 400); return; }
    SFX.init(); SFX.play('select');
    me.name = name;
    store.set('name', name); store.set('look', me.look);
    net.wantJoin = true;
    $('enter-btn').disabled = true;
    $('enter-btn').textContent = 'JOINING...';
    if (net.connected) net.join();
    else setStatus('Waiting for the server...');
    setTimeout(() => { if (mode === 'title') { $('enter-btn').disabled = false; $('enter-btn').textContent = 'ENTER CAMPUS'; } }, 6000);
  }
  function enterPlay(returning) {
    mode = 'play';
    $('login').classList.add('hidden');
    document.body.classList.add('playing');
    fade.v = 1; fadeTo(0, 600);
    SFX.startMusic();
    if (!store.get('seenHelp', false)) { toggleHelp(true); store.set('seenHelp', true); }
    logSys(returning ? 'Welcome back, ' + me.name + '!' : 'Welcome to Brightleaf Academy, ' + me.name + '!');
    logSys('Explore the campus with your friends. Press H for help.');
  }
  $('name-input').value = store.get('name', '');
  $('login-form').addEventListener('submit', submit);
  buildCreator();

  // ------------------------------------------------------------------ touch controls
  if (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) document.body.classList.add('touch');
  document.querySelectorAll('#touch [data-dir]').forEach(b => {
    const d = b.dataset.dir;
    b.addEventListener('pointerdown', e => { e.preventDefault(); SFX.init(); pressDir(d); });
    const up = () => releaseDir(d);
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
  });
  $('btn-b').addEventListener('pointerdown', e => {
    e.preventDefault();
    if (helpOpen) { cancel(); return; }
    running = !running;
    $('btn-b').classList.toggle('on', running);
  });
  $('btn-chat').addEventListener('click', openChat);

  // ------------------------------------------------------------------ mini games
  function stopWalking() { dirStack.length = 0; tap = null; running = false; $('btn-b').classList.remove('on'); if (document.activeElement === chatInput) closeChat(); }
  LR.init({
    look: () => me.look,
    send: m => net.send(m),
    onOpen: () => { stopWalking(); Phone.toggle(false); Bag.toggle(false); },
    onScore: score => net.send({ t: 'game_score', game: 'lunchrush', score })
  });
  Phone.init({
    send: m => net.send(m),
    best: () => LR.getBest(),
    playSingle: () => LR.offer(),
    onOpen: () => { stopWalking(); Bag.toggle(false); }
  });
  Bag.init({ onOpen: () => { stopWalking(); Phone.toggle(false); } });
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
    state: () => ({ mode, fadeBusy: fade.busy, helpOpen, canControl: canControl() })
  };
})();
