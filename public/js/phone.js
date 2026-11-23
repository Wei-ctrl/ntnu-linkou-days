/* 回憶僑大 NTNU Linkou Days - the phone. It slides up from the bottom-right corner (P key or the
   PHONE button). The Mini Games app lists the mini games so you can play from anywhere on campus:
   Lunch Rush, Night Patrol and Class Rush, alone or against a friend by creating or joining a room
   with a 4-letter code. Missions lists goals that pay coins once claimed, Announcements keeps the
   notices you saved from the board in the Administration Building, and NET sells clothes.
   Every text goes through T() so it follows the chosen language. */
(function () {
  'use strict';
  const A = window.ART, SFX = window.SFX;
  const { R, P, box } = A.px;
  const $ = id => document.getElementById(id);
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s), place = s => (window.I18N ? I18N.place(s) : s);
  const MODES = {
    lines: { n: 1, name: 'TWO LINES', text: 'Two counters, two lines. You both get the same orders. Serve more students to win.' },
    shared: { n: 2, name: 'ONE LINE', text: 'Two counters share one line. Finish the box first to get each student.' }
  };
  let hooks = {}, el, screen, openFlag = false, view = 'home', room = null, joinError = '', notice = '';
  let pickedMode = 'lines', betError = '', peek = null, game = 'lunch';
  const GAME_NAME = { lunch: 'LUNCH RUSH', patrol: 'NIGHT PATROL', class: 'CLASS RUSH' };
  const gameName = g => T(GAME_NAME[g] || 'LUNCH RUSH');
  const modeText = (g, mode) => g === 'patrol' || g === 'class' ? gameName(g) : (MODES[mode] ? MODES[mode].n + '  ' + T(MODES[mode].name) : gameName('lunch'));
  const BETS = [10, 25, 50, 100];
  const coins = () => (hooks.coins ? hooks.coins() : 0);
  // a server message: translate it (with its numbers) when the server says which sentence it is
  const serverText = msg => T(msg.key || msg.text || '', msg.vars);

  function init(h) {
    hooks = h || {};
    el = $('phone'); screen = $('ph-screen');
    $('ph-home').addEventListener('click', () => { SFX.play(offline() ? 'bump' : 'cursor'); show('home'); });
    $('ph-close').addEventListener('click', () => { SFX.play('cursor'); toggle(false); });
    const tick = () => { const d = new Date(); $('ph-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    tick(); setInterval(tick, 10000);
    if (window.I18N) I18N.onChange(() => { if (openFlag) show(view); });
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
  const BACK = { tasks: 'home', net: 'home', missions: 'home', mission: 'missions', news: 'home', newsitem: 'news', lunch: 'tasks', patrol: 'tasks', class: 'tasks', create: 'mp', join: 'mp', confirm: 'join', waiting: 'mp' };
  function back() {
    if (view === 'offline') { toggle(false); return; }
    if (view === 'waiting') { cancelRoom(); return; }
    if (view === 'home') { toggle(false); return; }
    if (view === 'mp') { show(game); return; }                   // back to that game's menu
    if (view === 'bet') { show(game === 'lunch' ? 'create' : 'mp'); return; }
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
    b.type = 'button'; b.setAttribute('aria-label', T('Back'));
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

  function patrolIcon(g) {                              // a crescent moon over a dark lawn, and a glowing cigarette
    box(g, 1, 1, 14, 14, '#1c2448', '#0c0c18');
    R(g, 2, 11, 12, 3, '#24402e');
    R(g, 8, 3, 4, 5, '#ffe9a0'); R(g, 7, 4, 1, 3, '#ffe9a0'); R(g, 9, 2, 2, 1, '#ffe9a0'); R(g, 9, 8, 2, 1, '#ffe9a0');
    R(g, 10, 3, 2, 4, '#1c2448'); P(g, 12, 4, '#1c2448');
    P(g, 3, 3, '#ffffff'); P(g, 5, 6, '#9aa8d8'); P(g, 13, 9, '#9aa8d8');
    R(g, 4, 10, 3, 1, '#e8e8e0'); P(g, 7, 10, '#ff7a2a'); P(g, 7, 8, '#8a92a8'); P(g, 8, 7, '#6a7290');
  }
  function missionsIcon(g) {                            // a flag on a hill
    box(g, 1, 1, 14, 14, '#3a8a5a', '#0c0c18');
    R(g, 2, 11, 12, 3, '#2a6a40'); R(g, 4, 10, 8, 1, '#2a6a40');
    R(g, 6, 3, 1, 8, '#e8e8e0');
    R(g, 7, 3, 5, 3, '#e83a3a'); R(g, 7, 6, 3, 1, '#e83a3a'); R(g, 7, 3, 5, 1, '#ff7a6a');
    P(g, 11, 11, '#ffe066'); P(g, 3, 12, '#ffe066');
  }
  function netIcon(g) {                                 // a T-shirt on a shop-red tile
    box(g, 1, 1, 14, 14, '#d83838', '#0c0c18');
    R(g, 4, 4, 8, 2, '#ffffff'); R(g, 2, 5, 3, 3, '#ffffff'); R(g, 11, 5, 3, 3, '#ffffff'); R(g, 5, 6, 6, 7, '#ffffff');
    R(g, 7, 4, 2, 1, '#d83838'); R(g, 5, 12, 6, 1, '#d8dce8'); P(g, 2, 7, '#d8dce8'); P(g, 13, 7, '#d8dce8');
  }
  function newsIcon(g) {                                // a pinned notice
    box(g, 1, 1, 14, 14, '#c89058', '#0c0c18');
    box(g, 3, 4, 10, 10, '#fbf8ee', '#8a7a60');
    R(g, 5, 7, 6, 1, '#9a9a9a'); R(g, 5, 9, 6, 1, '#9a9a9a'); R(g, 5, 11, 4, 1, '#9a9a9a');
    R(g, 5, 5, 6, 1, '#c8382e'); P(g, 8, 3, '#e83a3a'); P(g, 8, 2, '#ffffff');
  }
  const offline = () => !!(hooks.offline && hooks.offline());
  function noSignalIcon(g) {                                    // signal bars with a red cross
    for (let i = 0; i < 4; i++) R(g, 1 + i * 3, 12 - i * 3, 2, 3 + i * 3, '#6a7290');
    for (let k = 0; k < 5; k++) { R(g, 9 + k, 9 + k, 2, 1, '#ff6a5a'); R(g, 13 - k, 9 + k, 2, 1, '#ff6a5a'); }
  }
  const cjkClass = t => (window.Notices && Notices.hasCJK(t) ? 'cjk' : '');
  function show(v) {
    const off = offline();
    el.classList.toggle('offline', off);
    $('ph-carrier').textContent = off ? T('NO SERVICE') : 'NTNU 5G';
    $('ph-close').setAttribute('aria-label', T('Close the phone'));
    screen.textContent = '';
    if (off) {                                                  // nothing on the phone works without a signal
      view = 'offline';
      const box = node('div', 'ph-offline');
      box.append(icon(noSignalIcon, 64), node('b', '', T('NO INTERNET CONNECTION')), node('span', '', T('There is no signal inside the Auditorium. Step outside to use your phone.')));
      screen.appendChild(box);
      return;
    }
    view = v;
    const add = (...n) => n.forEach(x => screen.appendChild(x));
    if (v === 'home') {
      const grid = node('div', 'ph-apps');
      const app = (draw, label, to, badge) => {
        const b = node('button', 'ph-app');
        b.type = 'button';
        b.append(icon(draw, 34), node('span', '', label));
        if (badge) b.appendChild(node('i', 'ph-badge', String(badge)));
        b.addEventListener('click', () => { SFX.play('select'); show(to); });
        grid.appendChild(b);
      };
      app(tasksIcon, T('Mini Games'), 'tasks');
      app(missionsIcon, T('Missions'), 'missions', hooks.claimable ? hooks.claimable() : 0);
      app(newsIcon, window.I18N && I18N.get() !== 'en' ? T('Announcements') : 'Announce­ments', 'news');
      app(netIcon, 'NET', 'net');
      add(node('div', 'ph-hello', 'LINKOU OS'), grid);
    } else if (v === 'net') {
      const have = coins(), look = hooks.look ? hooks.look() : {};
      const sprite = lk => g => g.drawImage(A.charSheet(lk), 0, 0, 16, 16, 0, 0, 16, 16);
      add(header('NET'));
      const me = node('div', 'net-me');
      const txt = node('div', 'net-me-txt');
      txt.append(node('b', '', T('YOUR LOOK')), node('span', '', T('{n} COINS', { n: have })));
      me.append(icon(sprite(look), 48), txt);
      add(me);
      const tabs = node('div', 'net-tabs');
      for (const [k, label] of [['top', 'TOPS'], ['hat', 'HATS'], ['acc', 'EXTRAS'], ['lady', 'LADIES']]) {
        const t = node('button', 'net-tab' + (k === 'lady' ? ' lady' : '') + (netTab === k ? ' on' : ''), T(label));
        t.type = 'button';
        t.addEventListener('click', () => { SFX.play('cursor'); netTab = k; show('net'); });
        tabs.appendChild(t);
      }
      add(tabs);
      const grid = node('div', 'net-grid');
      // LADIES lists the dresses, hair accessories and jewellery (lady: true) from all three kinds
      const list = [];
      for (const kind of netTab === 'lady' ? ['top', 'hat', 'acc'] : [netTab]) {
        (A.CLOTHES[kind] || []).forEach((item, i) => { if (item && !!item.lady === (netTab === 'lady')) list.push({ kind, item, i }); });
      }
      list.forEach(({ kind, item, i }) => {
        const owned = !!(hooks.owned && hooks.owned(kind, i)), wearing = (look[kind] | 0) === i;
        const card = node('div', 'net-item' + (wearing ? ' wearing' : ''));
        card.append(icon(sprite(Object.assign({}, look, { [kind]: i })), 40), node('b', '', T(item.name)),
          node('span', 'price', wearing ? T('WEARING') : owned ? T('OWNED') : T('{n} COINS', { n: item.price })));
        const act = (label, cls, fn) => { const b = node('button', 'net-btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };
        let b;
        if (wearing) b = act(T('TAKE OFF'), 'alt', () => { SFX.play('cursor'); if (hooks.wear) hooks.wear(kind, 0); show('net'); });
        else if (owned) b = act(T('WEAR'), '', () => { SFX.play('select'); if (hooks.wear) hooks.wear(kind, i); show('net'); });
        else {
          b = act(T('BUY'), 'buy', () => { netMsg = hooks.buy ? hooks.buy(kind, i) || '' : ''; show('net'); });
          b.disabled = have < item.price;
        }
        card.appendChild(b);
        grid.appendChild(card);
      });
      add(grid, node('p', 'ph-error', netMsg),
        node('p', 'ph-note', T('Buy once, wear any time. Everyone on campus sees your new look. Earn coins with tasks and missions.')));
      netMsg = '';
    } else if (v === 'missions') {
      add(header(T('MISSIONS')), node('p', 'ph-note', T('Finish a mission, then claim its coins here.')));
      let group = '';
      // in each group: ready to claim first, then in progress, then the ones already claimed
      const all = hooks.missions ? hooks.missions() : [], groups = [...new Set(all.map(m => m.group))];
      const rank = m => (m.done && !m.claimed ? 0 : m.claimed ? 2 : 1);
      for (const m of all.slice().sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || rank(a) - rank(b))) {
        if (m.group !== group) { group = m.group; add(node('div', 'ph-group', T(group))); }
        add(missionRow(m));
      }
    } else if (v === 'mission') {
      const m = (hooks.missions ? hooks.missions() : []).find(x => x.id === pickedMission);
      if (!m) { show('missions'); return; }
      add(header(T('MISSION')), missionRow(m, true));
      if (m.missing && m.missing.length && !m.done) {
        add(node('p', 'ph-note', T('Still to visit:')));
        const ul = node('div', 'ph-missing');
        for (const name of m.missing) ul.appendChild(node('span', '', place(name)));
        add(ul);
      }
    } else if (v === 'news') {
      const saved = hooks.saved ? hooks.saved() : [];
      add(header(T('ANNOUNCEMENTS')));
      if (!saved.length) {
        add(node('p', 'ph-note', T('No saved announcements yet.')),
          node('p', 'ph-note', T('Read the notice board in the Administration Building 1F hallway (walk into the board), then press SAVE TO PHONE.')));
        return;
      }
      for (const n of saved) {
        const b = node('button', 'ph-news');
        b.type = 'button';
        if (n.tag) b.appendChild(node('span', 'tag', (window.I18N ? I18N.tag(n.tag) : n.tag)));
        b.append(node('b', cjkClass(n.title), n.title), node('span', 'date', n.date || ''));
        b.addEventListener('click', () => { SFX.play('select'); pickedNews = n.id; show('newsitem'); });
        add(b);
      }
    } else if (v === 'newsitem') {
      const n = (hooks.saved ? hooks.saved() : []).find(x => x.id === pickedNews);
      if (!n) { show('news'); return; }
      const card = node('div', 'ph-paper');
      if (n.tag) card.appendChild(node('span', 'tag', (window.I18N ? I18N.tag(n.tag) : n.tag)));
      card.append(node('b', cjkClass(n.title), n.title));
      if (n.date) card.appendChild(node('span', 'date', n.date));
      if (n.summary) card.appendChild(node('p', '', n.summary));
      add(header(T('ANNOUNCEMENT')), card);
      const read = button(T('READ FULL ANNOUNCEMENT'), '', () => { if (hooks.openUrl) hooks.openUrl(n.url); }, T('Opens the official page'));
      read.disabled = !n.url;
      add(read, button(T('REMOVE'), 'alt', () => { if (hooks.unsave) hooks.unsave(n.id); show('news'); }, T('Take it off your phone')));
    } else if (v === 'tasks') {
      add(header(T('MINI GAMES')));
      if (hooks.busy && hooks.busy()) { add(node('p', 'ph-error', T('You are in the middle of a game right now. Finish it first.'))); return; }
      const task = (title, where, bestText, draw, to) => {
        const item = node('button', 'ph-task');
        item.type = 'button';
        const txt = node('span', 'txt');
        txt.append(node('b', '', title), node('span', '', where), node('span', 'best', bestText));
        item.append(icon(draw, 32), txt);
        item.addEventListener('click', () => { SFX.play('select'); game = to; show(to); });
        return item;
      };
      add(task(gameName('lunch'), place('Student Cafeteria'), T('Best: {n}', { n: hooks.best ? hooks.best() : 0 }), g => g.drawImage(A.dishIcon(0), 0, 0), 'lunch'),
        task(gameName('patrol'), T('All over campus'), T('Best: {n}', { n: (hooks.patrolBest ? hooks.patrolBest() : 0) + '/8' }), patrolIcon, 'patrol'),
        task(gameName('class'), T('Every classroom'), T('Best: {n}', { n: (hooks.classBest ? hooks.classBest() : 0) + '/5' }), g => { if (hooks.classIcon) hooks.classIcon(g); }, 'class'),
        node('p', 'ph-note', T('More tasks are coming soon.')));
    } else if (v === 'patrol') {
      add(header(gameName('patrol')),
        node('p', 'ph-note', T('Night falls. Catch the students smoking on campus: walk right up to them. Sneak up from behind, running is loud! 3 minutes, 5 coins per catch.')),
        button(T('SINGLE PLAYER'), '', () => { toggle(false); if (hooks.playPatrol) hooks.playPatrol(); }, T('Catch all 8 for a bonus')),
        button(T('MULTIPLAYER'), 'alt', () => show('mp'), T('Who catches more? Bet coins')));
    } else if (v === 'class') {
      add(header(gameName('class')),
        node('p', 'ph-note', T('You overslept! Get to 5 classes all over campus before each bell. Follow the arrows and run! 4 coins per class on time.')),
        button(T('SINGLE PLAYER'), '', () => { toggle(false); if (hooks.playClass) hooks.playClass(); }, T('Make every class for a bonus')),
        button(T('MULTIPLAYER'), 'alt', () => show('mp'), T('Race a friend to class. Bet coins')));
    } else if (v === 'lunch') {
      add(header(gameName('lunch')),
        node('p', 'ph-note', T('Serve lunch boxes as fast as you can. 1 main dish + 3 side dishes, 60 seconds. Earn 2 coins per student.')),
        button(T('SINGLE PLAYER'), '', () => { toggle(false); if (hooks.playSingle) hooks.playSingle(); }, T('Beat your best score')),
        button(T('MULTIPLAYER'), 'alt', () => show('mp'), T('Bet coins against a friend')));
    } else if (v === 'mp') {
      add(header(gameName(game)));
      if (notice) { add(node('p', 'ph-error', notice)); notice = ''; }
      add(button(T('CREATE ROOM'), '', () => { if (game !== 'lunch') { pickedMode = game === 'patrol' ? 'hunt' : 'race'; betError = ''; show('bet'); } else show('create'); }, T('Get a code for your friend')),
        button(T('JOIN ROOM'), 'alt', () => { joinError = ''; show('join'); }, T("Type your friend's code")));
    } else if (v === 'create') {
      add(header(T('PICK A MODE')));
      for (const id of ['lines', 'shared']) {
        const m = MODES[id];
        add(button(m.n + '  ' + T(m.name), id === 'lines' ? '' : 'alt', () => { pickedMode = id; betError = ''; show('bet'); }, T(m.text)));
      }
    } else if (v === 'bet') {
      const have = coins();
      add(header(T('SET YOUR BET')),
        node('p', 'ph-note', T('{mode}. You have {n} coins.', { mode: modeText(game, pickedMode), n: have })),
        node('p', 'ph-note', T("You both bet the same amount. The winner takes the loser's bet. A draw gives both back.")));
      if (have < 1) { add(node('p', 'ph-error', T('You have no coins to bet. Play a task on your own to earn some.'))); return; }
      const grid = node('div', 'ph-bets');
      for (const b of BETS) {
        const btn = button(b + '', '', () => createRoom(pickedMode, b));
        btn.disabled = b > have;
        grid.appendChild(btn);
      }
      const input = node('input', 'ph-input small');
      input.type = 'number'; input.min = '1'; input.max = String(have); input.placeholder = T('OTHER');
      input.setAttribute('aria-label', T('Bet amount'));
      const go = () => {
        const b = Math.floor(Number(input.value));
        if (!(b >= 1)) { betError = T('Type a bet of at least 1 coin.'); show('bet'); return; }
        if (b > have) { betError = T('You only have {n} coins.', { n: have }); show('bet'); return; }
        createRoom(pickedMode, b);
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      add(grid, input, button(T('BET THIS AMOUNT'), 'alt', go), node('p', 'ph-error', betError));
    } else if (v === 'waiting') {
      add(header(T('YOUR ROOM')));
      if (!room || !room.code) { add(node('p', 'ph-note', T('Making a room...'))); return; }
      add(node('p', 'ph-note', T('Room code')), node('div', 'ph-code', room.code),
        node('p', 'ph-mode', T('{mode} - BET {n} COINS', { mode: modeText(room.game, room.mode), n: room.bet })),
        node('p', 'ph-note', T('Tell your friend to open PHONE > MINI GAMES > {game} > MULTIPLAYER > JOIN ROOM and type this code.', { game: gameName(room.game) })),
        node('p', 'ph-wait', T('Waiting for a friend')),
        button(T('CANCEL'), 'alt', cancelRoom));
    } else if (v === 'join') {
      add(header(T('JOIN ROOM')), node('p', 'ph-note', T("Type your friend's 4-letter room code.")));
      const input = node('input', 'ph-input');
      input.maxLength = 4; input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = T('CODE');
      input.setAttribute('aria-label', T('Room code'));
      input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
      const go = () => { const c = input.value; if (c.length !== 4) { joinError = T('Codes have 4 letters or numbers.'); show('join'); return; } joinError = ''; hooks.send({ t: 'lr_peek', code: c }); err.textContent = T('Looking for the room...'); err.className = 'ph-note'; };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      const err = node('p', 'ph-error', joinError);
      add(input, button(T('FIND ROOM'), '', go), err);
      setTimeout(() => input.focus(), 30);
    } else if (v === 'confirm' && peek) {
      const have = coins();
      add(header(T('JOIN ROOM')),
        node('div', 'ph-code', peek.code),
        node('p', 'ph-mode', peek.game === 'lunch' || !GAME_NAME[peek.game] ? gameName('lunch') + ': ' + modeText('lunch', peek.mode) : gameName(peek.game)),
        node('p', 'ph-note', T('Host: {name}', { name: peek.host })),
        node('p', 'ph-mode', T('BET: {n} COINS', { n: peek.bet })),
        node('p', 'ph-note', T('You have {n} coins. Win and you get their bet; lose and they get yours.', { n: have })));
      if (have < peek.bet) add(node('p', 'ph-error', T('You need {n} coins to join this room.', { n: peek.bet })));
      else {
        const err = node('p', 'ph-note', '');
        add(button(T('JOIN AND BET {n}', { n: peek.bet }), '', () => { hooks.send({ t: 'lr_join', code: peek.code, coins: coins() }); err.textContent = T('Joining...'); }), err);
      }
      add(button(T('BACK'), 'alt', () => show('join')));
    }
  }
  let pickedMission = null, pickedNews = null, netTab = 'top', netMsg = '';
  function missionRow(m, full) {
    const row = node(full ? 'div' : 'button', 'ph-mission' + (m.done && !m.claimed ? ' ready' : '') + (m.claimed ? ' claimed' : ''));
    if (!full) { row.type = 'button'; row.addEventListener('click', () => { SFX.play('select'); pickedMission = m.id; show('mission'); }); }
    const top = node('div', 'top');
    top.append(node('b', '', T(m.title)), node('span', 'rw', '+' + m.reward));
    const bar = node('div', 'bar'), fill = node('i');
    fill.style.width = Math.round(100 * m.progress / m.goal) + '%';
    bar.appendChild(fill);
    row.append(top, node('span', 'txt', T(m.text)));
    const foot = node('div', 'foot');
    foot.append(bar, node('span', 'n', m.claimed ? T('CLAIMED') : m.progress + '/' + m.goal));
    row.appendChild(foot);
    if (m.done && !m.claimed) {
      const c = node('button', 'ph-claim', T('CLAIM +{n} COINS', { n: m.reward }));
      c.type = 'button';
      c.addEventListener('click', e => { e.stopPropagation(); if (hooks.claim && hooks.claim(m.id)) { SFX.play('serve'); show(view); } });
      row.appendChild(c);
    }
    return row;
  }
  // redraw what is on screen (a mission finished, coins changed...)
  function refresh() { if (openFlag && ['home', 'missions', 'mission', 'news', 'net'].includes(view)) show(view); }
  function createRoom(mode, bet) {
    room = { game, mode, bet, code: null };
    hooks.send({ t: 'lr_create', game, mode, bet, coins: coins() });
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
      room = { code: msg.code, game: msg.game || 'lunch', mode: msg.mode, bet: msg.bet };
      if (openFlag && (view === 'waiting' || view === 'create')) show('waiting');
    } else if (msg.t === 'lr_info') {
      peek = { code: msg.code, game: msg.game || 'lunch', mode: msg.mode, bet: msg.bet | 0, host: String(msg.host || '') };
      if (openFlag && view === 'join') show('confirm');
    } else if (msg.t === 'lr_error') {
      if (view === 'waiting' && room && !room.code) {          // making the room failed (the bet)
        room = null; betError = serverText(msg);
        if (openFlag) show('bet');
        return;
      }
      joinError = serverText(msg);
      if (openFlag && (view === 'join' || view === 'confirm')) show('join');
    } else if (msg.t === 'lr_start') {                   // the match begins: put the phone away
      room = null;
      toggle(false);
    } else if (msg.t === 'lr_left' && room) {            // our waiting room was closed
      room = null;
      notice = msg.expired ? T('Your room expired. Make a new one.') : T('The room was closed.');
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

  window.Phone = { init, toggle, onNet, key, reset, refresh, isOpen: () => openFlag };
})();
