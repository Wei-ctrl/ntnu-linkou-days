/* 回憶僑大 NTNU Linkou Days - the notice board in the Administration Building 1F.
   Walk into the board to open it: a cork board with the school's announcements pinned to it, a page at
   a time (the arrow buttons or the left and right keys turn the page).
   Pick one to read it; READ FULL ANNOUNCEMENT opens the official page in a new tab, and SAVE TO PHONE
   keeps it in the phone's Announcements app. The notices come from public/js/announcements.js. */
(function () {
  'use strict';
  const SFX = window.SFX;
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const $ = id => document.getElementById(id);
  const PAPER = ['#fbf8ee', '#f8e870', '#a8e0f8', '#f8c0d4', '#c8f0b8', '#fbf8ee'];
  let hooks = {}, root, board, detail, pager, pageEl, prevBtn, nextBtn, list = null, loading = null, openFlag = false, current = null;
  let page = 0, perPage = 6;

  function init(h) {
    hooks = h || {};
    root = $('notice'); board = $('nb-board'); detail = $('nb-detail');
    pager = $('nb-pager'); pageEl = $('nb-page'); prevBtn = $('nb-prev'); nextBtn = $('nb-next');
    $('nb-close').addEventListener('click', () => { SFX.play('cursor'); close(); });
    prevBtn.addEventListener('click', () => turn(-1));
    nextBtn.addEventListener('click', () => turn(1));
    window.addEventListener('resize', () => { if (openFlag && !current && list) { const first = page * perPage; drawPage(first); } });
    root.addEventListener('click', e => { if (e.target === root) close(); });
    if (window.I18N) I18N.onChange(() => { if (openFlag) { if (current) showDetail(current); else showBoard(); } });
  }
  const safeUrl = u => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
  // load (once) the list of notices
  function fetchList() {
    if (list) return Promise.resolve(list);
    if (!loading) {
      loading = Promise.resolve(window.ANNOUNCEMENTS || [])
        .then(a => {
          list = (Array.isArray(a) ? a : []).filter(n => n && n.id && n.title).map(n => ({
            id: String(n.id), title: String(n.title), date: String(n.date || ''), tag: String(n.tag || ''),
            summary: String(n.summary || ''), url: safeUrl(n.url)
          }));
          if (hooks.onList) hooks.onList(list);
          return list;
        })
        .catch(() => { loading = null; return null; });
    }
    return loading;
  }
  function node(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  // text with Chinese (or Japanese/Korean) characters gets a real font for them: the pixel font has none
  const hasCJK = t => /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(String(t || ''));
  const title = (tag, text) => node(tag, hasCJK(text) ? 'cjk' : '', text);

  function open() {
    if (openFlag) return;
    openFlag = true;
    root.classList.remove('hidden');
    SFX.init(); SFX.play('select');
    if (hooks.onOpen) hooks.onOpen();
    showBoard();
  }
  function close() {
    if (!openFlag) return;
    openFlag = false; current = null;
    root.classList.add('hidden');
    if (hooks.onClose) hooks.onClose();
  }
  function showBoard() {
    current = null;
    detail.classList.add('hidden'); pager.classList.remove('hidden'); pageEl.classList.remove('hidden');
    board.textContent = '';
    board.style.gridTemplateColumns = board.style.gridTemplateRows = '';
    board.appendChild(node('p', 'nb-loading', T('Loading notices...')));
    prevBtn.disabled = nextBtn.disabled = true; pageEl.textContent = '';
    fetchList().then(l => {
      if (!openFlag || current) return;
      board.textContent = '';
      if (!l) { board.appendChild(node('p', 'nb-loading', T('Could not load the notices. Try again later.'))); return; }
      if (!l.length) { board.appendChild(node('p', 'nb-loading', T('Nothing pinned up right now.'))); return; }
      drawPage(page * perPage);
    });
  }
  // how many notes fit on the board without scrolling: columns x rows from its size
  // (measured with the board empty, so the notes already on it don't hold it at its old size)
  function layout() {
    board.textContent = ''; board.style.gridTemplateRows = '';
    const small = window.innerHeight <= 520;              // a phone held sideways: smaller notes (see style.css)
    const pad = small ? 16 : 28, gap = small ? 10 : 16, noteW = small ? 140 : 170, noteH = small ? 78 : 112;
    const w = board.clientWidth || 600, h = board.clientHeight || 320;
    const cols = Math.max(1, Math.min(3, Math.floor((w - pad + gap) / (noteW + gap))));
    const rows = Math.max(1, Math.min(3, Math.floor((h - pad + gap) / (noteH + gap))));
    return { cols, rows };
  }
  // show the page that holds the note at index 'first'
  function drawPage(first) {
    const { cols, rows } = layout(), l = list || [];
    perPage = cols * rows;
    const pages = Math.max(1, Math.ceil(l.length / perPage));
    page = Math.max(0, Math.min(pages - 1, Math.floor((first || 0) / perPage)));
    board.textContent = '';
    board.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    board.style.gridTemplateRows = 'repeat(' + rows + ', minmax(0, 1fr))';
    prevBtn.disabled = page <= 0; nextBtn.disabled = page >= pages - 1;
    pageEl.textContent = T('PAGE {n} / {total}', { n: page + 1, total: pages });
    l.slice(page * perPage, page * perPage + perPage).forEach((n, k) => {
        const i = page * perPage + k;
        const b = node('button', 'nb-note');
        b.type = 'button';
        b.style.background = PAPER[i % PAPER.length];
        b.style.setProperty('--tilt', (((i * 7) % 5) - 2) * 0.8 + 'deg');
        if (n.tag) b.appendChild(node('span', 'nb-tag', I18N.tag(n.tag)));
        b.appendChild(title('b', n.title));
        if (n.date) b.appendChild(node('span', 'nb-date', n.date));
        if (hooks.isSaved && hooks.isSaved(n.id)) b.appendChild(node('span', 'nb-saved', T('SAVED')));
        b.addEventListener('click', () => { SFX.play('select'); showDetail(n); });
        board.appendChild(b);
    });
  }
  function turn(d) {
    if (!list || current) return;
    const pages = Math.max(1, Math.ceil(list.length / perPage)), to = page + d;
    if (to < 0 || to >= pages) { SFX.play('bump'); return; }
    SFX.play('cursor');
    drawPage(to * perPage);
  }
  // one notice, read in full; a saved notice from the phone can be shown the same way
  function showDetail(n) {
    current = n;
    pager.classList.add('hidden'); pageEl.classList.add('hidden'); detail.classList.remove('hidden');
    detail.textContent = '';
    const paper = node('div', 'nb-paper');
    if (n.tag) paper.appendChild(node('span', 'nb-tag', I18N.tag(n.tag)));
    paper.appendChild(title('h3', n.title));
    if (n.date) paper.appendChild(node('p', 'nb-date', n.date));
    if (n.summary) paper.appendChild(node('p', 'nb-summary', n.summary));
    const btns = node('div', 'nb-btns');
    const read = node('button', 'lr-btn', T('READ FULL ANNOUNCEMENT'));
    read.type = 'button';
    read.disabled = !n.url;
    read.addEventListener('click', () => { SFX.play('select'); openPage(n.url); });
    const saveBtn = node('button', 'lr-btn alt');
    saveBtn.type = 'button';
    const paint = () => { const on = !!(hooks.isSaved && hooks.isSaved(n.id)); saveBtn.textContent = on ? T('SAVED  (REMOVE)') : T('SAVE TO PHONE'); saveBtn.classList.toggle('on', on); };
    saveBtn.addEventListener('click', () => {
      SFX.play('pick');
      if (hooks.isSaved && hooks.isSaved(n.id)) { if (hooks.unsave) hooks.unsave(n.id); }
      else if (hooks.save) hooks.save(n);
      paint();
    });
    paint();
    const back = node('button', 'lr-btn alt', T('BACK TO THE BOARD'));
    back.type = 'button';
    back.addEventListener('click', () => { SFX.play('cursor'); showBoard(); });
    btns.append(read, saveBtn, back);
    paper.appendChild(btns);
    if (!n.url) paper.appendChild(node('p', 'nb-date', T('The link to this announcement is coming soon.')));
    detail.appendChild(paper);
    if (hooks.onRead) hooks.onRead(n);
  }
  function openPage(url) {
    url = safeUrl(url);
    if (!url) return;
    const w = window.open(url, '_blank', 'noopener');
    if (w) w.opener = null;
  }
  function key(e) {
    if (!openFlag) return false;
    if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); if (current) showBoard(); else close(); }
    else if (!current && (e.code === 'ArrowLeft' || e.code === 'KeyA')) { e.preventDefault(); if (!e.repeat) turn(-1); }
    else if (!current && (e.code === 'ArrowRight' || e.code === 'KeyD')) { e.preventDefault(); if (!e.repeat) turn(1); }
    return true;
  }

  window.Notices = { init, open, close, key, fetchList, openPage, isOpen: () => openFlag, safeUrl, hasCJK };
})();
