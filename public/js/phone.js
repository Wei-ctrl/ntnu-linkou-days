/* Brightleaf Academy Online - the phone. It slides up from the bottom-right corner (P key or the
   PHONE button). The Tasks app lists the mini games so you can play from anywhere on campus:
   Lunch Rush alone, or against a friend by creating or joining a room with a 4-letter code. */
(function () {
  'use strict';
  const A = window.ART, SFX = window.SFX;
  const { R, P, box } = A.px;
  const $ = id => document.getElementById(id);
  const MODES = {
    lines: { n: 1, name: 'TWO LINES', text: 'Two counters, two lines. You both get the same orders. Serve more students to win.' },
    shared: { n: 2, name: 'ONE LINE', text: 'Two counters share one line. Finish the box first to get each student.' }
  };
  let hooks = {}, el, screen, openFlag = false, view = 'home', room = null, joinError = '', notice = '';

  function init(h) {
    hooks = h || {};
    el = $('phone'); screen = $('ph-screen');
    $('ph-home').addEventListener('click', () => { SFX.play('cursor'); show('home'); });
    const tick = () => { const d = new Date(); $('ph-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    tick(); setInterval(tick, 10000);
  }
  function toggle(force) {
    const want = force == null ? !openFlag : !!force;
    if (want === openFlag) return;
    openFlag = want;
    el.classList.toggle('open', want);
    el.setAttribute('aria-hidden', String(!want));
    if (want) { SFX.init(); SFX.play('cursor'); show(room ? 'waiting' : 'home'); if (hooks.onOpen) hooks.onOpen(); }
    else if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
  }

  // ------------------------------------------------------------------ screens
  const BACK = { tasks: 'home', lunch: 'tasks', mp: 'lunch', create: 'mp', join: 'mp', waiting: 'mp' };
  function back() {
    if (view === 'waiting') { cancelRoom(); return; }
    if (view === 'home') { toggle(false); return; }
    show(BACK[view] || 'home');
  }
  function node(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function button(label, cls, fn, sub) {
    const b = node('button', 'ph-btn ' + (cls || ''));
    b.type = 'button';
    b.appendChild(node('span', 'l', label));
    if (sub) b.appendChild(node('span', 's', sub));
    b.addEventListener('click', () => { SFX.play('select'); fn(); });
    return b;
  }
  function header(title) {
    const h = node('div', 'ph-head');
    const b = node('button', 'ph-back', '<');
    b.type = 'button'; b.setAttribute('aria-label', 'Back');
    b.addEventListener('click', () => { SFX.play('cursor'); back(); });
    h.append(b, node('span', 't', title));
    return h;
  }
  function icon(draw, size) {
    const cv = node('canvas'); cv.width = 16; cv.height = 16; draw(cv.getContext('2d'));
    cv.style.width = cv.style.height = (size || 32) + 'px';
    return cv;
  }
  function tasksIcon(g) {                                // a clipboard with a tick
    box(g, 2, 2, 12, 13, '#b07a42'); box(g, 4, 4, 8, 10, '#fbf8ee', '#8a6a40');
    box(g, 5, 1, 6, 3, '#9aa2ae');
    R(g, 5, 6, 3, 1, '#9aa2ae'); R(g, 5, 9, 3, 1, '#9aa2ae'); R(g, 5, 12, 3, 1, '#9aa2ae');
    P(g, 9, 7, '#2f9a4a'); P(g, 10, 8, '#2f9a4a'); P(g, 11, 7, '#2f9a4a'); P(g, 12, 6, '#2f9a4a');
  }

  function show(v) {
    view = v;
    screen.textContent = '';
    const add = (...n) => n.forEach(x => screen.appendChild(x));
    if (v === 'home') {
      const grid = node('div', 'ph-apps');
      const app = node('button', 'ph-app');
      app.type = 'button';
      app.append(icon(tasksIcon, 34), node('span', '', 'Tasks'));
      app.addEventListener('click', () => { SFX.play('select'); show('tasks'); });
      grid.appendChild(app);
      add(node('div', 'ph-hello', 'BRIGHTLEAF OS'), grid);
    } else if (v === 'tasks') {
      const item = node('button', 'ph-task');
      item.type = 'button';
      const txt = node('span', 'txt');
      txt.append(node('b', '', 'LUNCH RUSH'), node('span', '', 'Student Cafeteria'), node('span', 'best', 'Best: ' + (hooks.best ? hooks.best() : 0)));
      item.append(icon(g => g.drawImage(A.dishIcon(0), 0, 0), 32), txt);
      item.addEventListener('click', () => { SFX.play('select'); show('lunch'); });
      add(header('TASKS'), item, node('p', 'ph-note', 'More tasks are coming soon.'));
    } else if (v === 'lunch') {
      add(header('LUNCH RUSH'),
        node('p', 'ph-note', 'Serve lunch boxes as fast as you can. 1 main dish + 3 side dishes, 60 seconds.'),
        button('SINGLE PLAYER', '', () => { toggle(false); if (hooks.playSingle) hooks.playSingle(); }, 'Beat your best score'),
        button('MULTIPLAYER', 'alt', () => show('mp'), 'Play a friend with a room code'));
    } else if (v === 'mp') {
      add(header('MULTIPLAYER'));
      if (notice) { add(node('p', 'ph-error', notice)); notice = ''; }
      add(button('CREATE ROOM', '', () => show('create'), 'Get a code for your friend'),
        button('JOIN ROOM', 'alt', () => { joinError = ''; show('join'); }, "Type your friend's code"));
    } else if (v === 'create') {
      add(header('PICK A MODE'));
      for (const id of ['lines', 'shared']) {
        const m = MODES[id];
        add(button(m.n + '  ' + m.name, id === 'lines' ? '' : 'alt', () => createRoom(id), m.text));
      }
    } else if (v === 'waiting') {
      add(header('YOUR ROOM'));
      if (!room || !room.code) { add(node('p', 'ph-note', 'Making a room...')); return; }
      add(node('p', 'ph-note', 'Room code'), node('div', 'ph-code', room.code),
        node('p', 'ph-mode', MODES[room.mode].n + '  ' + MODES[room.mode].name),
        node('p', 'ph-note', 'Tell your friend to open PHONE > TASKS > LUNCH RUSH > MULTIPLAYER > JOIN ROOM and type this code.'),
        node('p', 'ph-wait', 'Waiting for a friend'),
        button('CANCEL', 'alt', cancelRoom));
    } else if (v === 'join') {
      add(header('JOIN ROOM'), node('p', 'ph-note', "Type your friend's 4-letter room code."));
      const input = node('input', 'ph-input');
      input.maxLength = 4; input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = 'CODE';
      input.setAttribute('aria-label', 'Room code');
      input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
      const go = () => { const c = input.value; if (c.length !== 4) { joinError = 'Codes have 4 letters or numbers.'; show('join'); return; } joinError = ''; hooks.send({ t: 'lr_join', code: c }); err.textContent = 'Joining...'; err.className = 'ph-note'; };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      const err = node('p', 'ph-error', joinError);
      add(input, button('JOIN', '', go), err);
      setTimeout(() => input.focus(), 30);
    }
  }
  function createRoom(mode) {
    room = { mode, code: null };
    hooks.send({ t: 'lr_create', mode });
    show('waiting');
  }
  function cancelRoom() {
    if (room) hooks.send({ t: 'lr_leave' });
    room = null;
    show('mp');
  }

  // ------------------------------------------------------------------ server messages
  function onNet(msg) {
    if (msg.t === 'lr_room') {
      room = { code: msg.code, mode: msg.mode };
      if (openFlag && (view === 'waiting' || view === 'create')) show('waiting');
    } else if (msg.t === 'lr_error') {
      joinError = msg.text;
      if (openFlag && view === 'join') show('join');
    } else if (msg.t === 'lr_start') {                   // the match begins: put the phone away
      room = null;
      toggle(false);
    } else if (msg.t === 'lr_left' && room) {            // our waiting room was closed
      room = null;
      notice = msg.expired ? 'Your room expired. Make a new one.' : 'The room was closed.';
      if (openFlag && view === 'waiting') show('mp');
    }
  }
  function reset() { room = null; if (openFlag) show('home'); }

  function key(e) {
    const typing = document.activeElement && document.activeElement.tagName === 'INPUT' && el.contains(document.activeElement);
    if (e.code === 'Escape') { e.preventDefault(); back(); return; }
    if (typing) return;                                  // let the code box receive letters
    if (e.code === 'KeyP') { e.preventDefault(); toggle(false); }
  }

  window.Phone = { init, toggle, onNet, key, reset, isOpen: () => openFlag };
})();
