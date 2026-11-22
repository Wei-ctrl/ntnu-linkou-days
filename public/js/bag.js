/* Brightleaf Academy Online - the backpack (I key or the BAG button). It shows your coins and items,
   which are saved in your account in this browser. Nothing in the game gives items yet. */
(function () {
  'use strict';
  const SFX = window.SFX;
  const $ = id => document.getElementById(id);
  const SLOTS = 12;
  let hooks = {}, el, grid, empty, items = [], openFlag = false;

  function init(h) {
    hooks = h || {};
    el = $('bag'); grid = $('bag-grid'); empty = $('bag-empty');
    $('bag-x').addEventListener('click', () => toggle(false));
    el.addEventListener('click', e => { if (e.target === el) toggle(false); });
    render();
  }
  // items look like { id, name, qty }
  function setItems(list) { items = Array.isArray(list) ? list.filter(i => i && i.name) : []; render(); }
  function setCoins(n) { $('bag-coins').textContent = String(Math.max(0, n | 0)); }
  function render() {
    grid.textContent = '';
    for (let i = 0; i < SLOTS; i++) {
      const s = document.createElement('div');
      s.className = 'bag-slot';
      const it = items[i];
      if (it) {
        s.classList.add('full'); s.title = it.name;
        const n = document.createElement('span'); n.className = 'nm'; n.textContent = it.name;
        s.appendChild(n);
        if (it.qty > 1) { const q = document.createElement('span'); q.className = 'qty'; q.textContent = 'x' + (it.qty | 0); s.appendChild(q); }
      }
      grid.appendChild(s);
    }
    empty.classList.toggle('hidden', items.length > 0);
  }
  function toggle(force) {
    const want = force == null ? !openFlag : !!force;
    if (want === openFlag) return;
    openFlag = want;
    el.classList.toggle('hidden', !want);
    if (want) { SFX.init(); SFX.play('cursor'); if (hooks.onOpen) hooks.onOpen(); }
  }
  function key(e) {
    if (e.code === 'Escape' || e.code === 'KeyI' || e.code === 'KeyX') { e.preventDefault(); toggle(false); }
  }

  window.Bag = { init, toggle, setItems, setCoins, key, isOpen: () => openFlag };
})();
