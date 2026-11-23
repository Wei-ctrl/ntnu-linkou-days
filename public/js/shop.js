/* 回憶僑大 NTNU Linkou Days - shops you walk into: the vending machines (drinks) and the Fulishe mini mart
   (snacks and drinks). What you buy goes into your backpack, where you can eat or drink it.
   The food, its prices and which shop sells what are WORLD.FOODS and WORLD.SHOPS in world.js. */
(function () {
  'use strict';
  const SFX = window.SFX, A = window.ART, W = window.WORLD;
  const T = (s, v) => (window.I18N ? I18N.t(s, v) : s);
  const $ = id => document.getElementById(id);
  let hooks = {}, el, shop = null, note = null;

  function init(h) {
    hooks = h || {};
    el = $('shop');
    $('shop-x').addEventListener('click', close);
    el.addEventListener('click', e => { if (e.target === el) close(); });
    if (window.I18N) I18N.onChange(() => { if (shop) render(); });
  }
  function open(kind) {
    if (!W.SHOPS[kind] || shop) return;
    shop = kind; note = null;
    el.dataset.shop = kind;
    el.classList.remove('hidden');
    SFX.init(); SFX.play('cursor');
    if (hooks.onOpen) hooks.onOpen(kind);
    render();
  }
  function close() {
    if (!shop) return;
    shop = null;
    el.classList.add('hidden');
  }
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  function icon(id) {
    const cv = node('canvas', 'shop-ic'); cv.width = 16; cv.height = 16;
    cv.getContext('2d').drawImage(A.foodIcon(id), 0, 0);
    return cv;
  }
  function render() {
    const s = W.SHOPS[shop], have = hooks.coins ? hooks.coins() : 0;
    $('shop-title').textContent = T(s.title);
    $('shop-coins').textContent = String(have);
    const list = $('shop-list');
    list.textContent = '';
    for (const kind of s.kinds) {
      if (s.kinds.length > 1) list.appendChild(node('div', 'shop-head', T(kind === 'drink' ? 'DRINKS' : 'SNACKS')));
      for (const f of W.FOODS.filter(x => x.kind === kind)) {
        const row = node('div', 'shop-item' + (f.smelly ? ' smelly' : ''));
        const txt = node('div', 'shop-txt'), n = hooks.inBag ? hooks.inBag(f.id) : 0;
        const name = node('b', '', T(f.name));
        if (f.smelly) name.appendChild(node('i', 'shop-tag', T('SMELLY!')));
        txt.append(name, node('span', '', T('{n} COINS', { n: f.price }) + (n ? '  ·  ' + T('{n} in your bag', { n }) : '')));
        const b = node('button', 'shop-buy', T('BUY'));
        b.type = 'button';
        b.disabled = have < f.price;
        b.addEventListener('click', () => {
          const err = hooks.buy ? hooks.buy(f.id, shop) : '';
          note = err ? { text: err, bad: true } : { text: T('{item} went into your backpack.', { item: T(f.name) }) };
          render();
        });
        row.append(icon(f.id), txt, b);
        list.appendChild(row);
      }
    }
    const msg = $('shop-msg');
    msg.textContent = note ? note.text : T(shop === 'vending' ? 'Pick a drink.' : 'What would you like?');
    msg.classList.toggle('bad', !!(note && note.bad));
  }
  function key(e) {
    if (e.code === 'Escape' || e.code === 'KeyX') { e.preventDefault(); close(); }
  }

  window.Shop = { init, open, close, key, isOpen: () => !!shop };
})();
