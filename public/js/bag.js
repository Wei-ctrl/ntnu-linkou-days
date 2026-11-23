/* 回憶僑大 NTNU Linkou Days - the backpack (I key or the BAG button). It shows your coins, your student ID
   card and the food and drinks you bought at a vending machine or the Fulishe mini mart. Tap one, then
   EAT or DRINK. Everything is saved in your account in this browser. */
(function () {
  'use strict';
  const SFX = window.SFX, A = window.ART, W = window.WORLD;
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const $ = id => document.getElementById(id);
  let hooks = {}, el, grid, empty, items = [], openFlag = false, pick = null;
  const food = id => W.FOODS.find(f => f.id === id) || null;

  function init(h) {
    hooks = h || {};
    el = $('bag'); grid = $('bag-grid'); empty = $('bag-empty');
    $('bag-x').addEventListener('click', () => toggle(false));
    el.addEventListener('click', e => { if (e.target === el) toggle(false); });
    $('bag-id').addEventListener('click', () => { if (hooks.showId) hooks.showId(); });
    $('bag-use-btn').addEventListener('click', () => { if (pick && hooks.use) hooks.use(pick); });
    if (window.I18N) I18N.onChange(render);
    render();
  }
  // items look like { id, name, qty }; the ids are the food in WORLD.FOODS
  function setItems(list) {
    items = Array.isArray(list) ? list.filter(i => i && food(i.id) && (i.qty | 0) > 0) : [];
    if (pick && !items.some(i => i.id === pick)) pick = null;
    render();
  }
  function setCoins(n) { $('bag-coins').textContent = String(Math.max(0, n | 0)); }
  function drawIcon(cv, id) { const g = cv.getContext('2d'); g.clearRect(0, 0, 16, 16); g.drawImage(A.foodIcon(id), 0, 0); }
  function render() {
    grid.textContent = '';
    const slots = Math.max(12, Math.ceil(items.length / 4) * 4);
    for (let i = 0; i < slots; i++) {
      const it = items[i];
      if (!it) { const s = document.createElement('div'); s.className = 'bag-slot'; grid.appendChild(s); continue; }
      const f = food(it.id), s = document.createElement('button');
      s.type = 'button';
      s.className = 'bag-slot full' + (it.id === pick ? ' on' : '');
      s.title = T(f.name); s.setAttribute('aria-label', T(f.name));
      const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16; cv.className = 'ic';
      drawIcon(cv, it.id);
      s.appendChild(cv);
      if (it.qty > 1) { const q = document.createElement('span'); q.className = 'qty'; q.textContent = 'x' + (it.qty | 0); s.appendChild(q); }
      s.addEventListener('click', () => { SFX.play('cursor'); pick = pick === it.id ? null : it.id; render(); });
      grid.appendChild(s);
    }
    // the chosen item: its name, how many you have, and EAT or DRINK
    const it = items.find(i => i.id === pick), use = $('bag-use');
    use.classList.toggle('hidden', !it);
    if (it) {
      const f = food(it.id);
      drawIcon($('bag-use-ic'), it.id);
      $('bag-use-name').textContent = T(f.name);
      $('bag-use-qty').textContent = T('{n} in your bag', { n: it.qty });
      $('bag-use-btn').textContent = T(f.kind === 'drink' ? 'DRINK' : 'EAT');
    }
    empty.textContent = items.length ? T('Tap something to eat or drink it.') : T('Your backpack is empty. Buy drinks from a vending machine and snacks at Fulishe.');
    empty.classList.toggle('hidden', !!it);
  }
  function toggle(force) {
    const want = force == null ? !openFlag : !!force;
    if (want === openFlag) return;
    openFlag = want;
    el.classList.toggle('hidden', !want);
    if (want) { pick = null; render(); SFX.init(); SFX.play('cursor'); if (hooks.onOpen) hooks.onOpen(); }
    else if (hooks.onClose) hooks.onClose();
  }
  function key(e) {
    if (e.code === 'Escape' || e.code === 'KeyI' || e.code === 'KeyX') { e.preventDefault(); toggle(false); }
  }

  window.Bag = { init, toggle, setItems, setCoins, key, isOpen: () => openFlag };
})();
