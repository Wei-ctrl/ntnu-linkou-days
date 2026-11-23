/* Brightleaf Academy Online - the notice board in the Administration Building 1F.
   Walk into the board to open it: a cork board with the school's announcements pinned to it.
   Pick one to read it; READ FULL ANNOUNCEMENT opens the official page in a new tab, and SAVE TO PHONE
   keeps it in the phone's Announcements app. The notices come from public/announcements.json. */
(function () {
  'use strict';
  const SFX = window.SFX;
  const $ = id => document.getElementById(id);
  const PAPER = ['#fbf8ee', '#f8e870', '#a8e0f8', '#f8c0d4', '#c8f0b8', '#fbf8ee'];
  let hooks = {}, root, board, detail, list = null, loading = null, openFlag = false, current = null;

  function init(h) {
    hooks = h || {};
    root = $('notice'); board = $('nb-board'); detail = $('nb-detail');
    $('nb-close').addEventListener('click', () => { SFX.play('cursor'); close(); });
    root.addEventListener('click', e => { if (e.target === root) close(); });
  }
  const safeUrl = u => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
  // load (once) the list of notices
  function fetchList() {
    if (list) return Promise.resolve(list);
    if (!loading) {
      loading = fetch('announcements.json', { cache: 'no-cache' })
        .then(r => r.json())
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
    detail.classList.add('hidden'); board.classList.remove('hidden');
    board.textContent = '';
    board.appendChild(node('p', 'nb-loading', 'Loading notices...'));
    fetchList().then(l => {
      if (!openFlag || current) return;
      board.textContent = '';
      if (!l) { board.appendChild(node('p', 'nb-loading', 'Could not load the notices. Try again later.')); return; }
      if (!l.length) { board.appendChild(node('p', 'nb-loading', 'Nothing pinned up right now.')); return; }
      l.forEach((n, i) => {
        const b = node('button', 'nb-note');
        b.type = 'button';
        b.style.background = PAPER[i % PAPER.length];
        b.style.setProperty('--tilt', (((i * 7) % 5) - 2) * 0.8 + 'deg');
        if (n.tag) b.appendChild(node('span', 'nb-tag', n.tag));
        b.appendChild(node('b', '', n.title));
        if (n.date) b.appendChild(node('span', 'nb-date', n.date));
        if (hooks.isSaved && hooks.isSaved(n.id)) b.appendChild(node('span', 'nb-saved', 'SAVED'));
        b.addEventListener('click', () => { SFX.play('select'); showDetail(n); });
        board.appendChild(b);
      });
    });
  }
  // one notice, read in full; a saved notice from the phone can be shown the same way
  function showDetail(n) {
    current = n;
    board.classList.add('hidden'); detail.classList.remove('hidden');
    detail.textContent = '';
    const paper = node('div', 'nb-paper');
    if (n.tag) paper.appendChild(node('span', 'nb-tag', n.tag));
    paper.appendChild(node('h3', '', n.title));
    if (n.date) paper.appendChild(node('p', 'nb-date', n.date));
    if (n.summary) paper.appendChild(node('p', 'nb-summary', n.summary));
    const btns = node('div', 'nb-btns');
    const read = node('button', 'lr-btn', 'READ FULL ANNOUNCEMENT');
    read.type = 'button';
    read.disabled = !n.url;
    read.addEventListener('click', () => { SFX.play('select'); openPage(n.url); });
    const saveBtn = node('button', 'lr-btn alt');
    saveBtn.type = 'button';
    const paint = () => { const on = !!(hooks.isSaved && hooks.isSaved(n.id)); saveBtn.textContent = on ? 'SAVED  (REMOVE)' : 'SAVE TO PHONE'; saveBtn.classList.toggle('on', on); };
    saveBtn.addEventListener('click', () => {
      SFX.play('pick');
      if (hooks.isSaved && hooks.isSaved(n.id)) { if (hooks.unsave) hooks.unsave(n.id); }
      else if (hooks.save) hooks.save(n);
      paint();
    });
    paint();
    const back = node('button', 'lr-btn alt', 'BACK TO THE BOARD');
    back.type = 'button';
    back.addEventListener('click', () => { SFX.play('cursor'); showBoard(); });
    btns.append(read, saveBtn, back);
    paper.appendChild(btns);
    if (!n.url) paper.appendChild(node('p', 'nb-date', 'The link to this announcement is coming soon.'));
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
    return true;
  }

  window.Notices = { init, open, close, key, fetchList, openPage, isOpen: () => openFlag, safeUrl };
})();
