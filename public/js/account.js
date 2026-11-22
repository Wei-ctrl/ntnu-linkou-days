/* Brightleaf Academy Online - accounts saved in this browser (localStorage).
   An account holds everything a player owns: name, look, coins, best scores, backpack, and where
   they were standing. Several accounts can live in one browser; the title screen lists them.
   Each account is stored under its own key (bao_acc_<id>), so two windows playing different
   accounts at the same time can never overwrite each other's saves. */
(function () {
  'use strict';
  const PREFIX = 'bao_acc_', LAST = 'bao_last';
  const START_COINS = 100;
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const drop = k => { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } };
  const newId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const valid = a => a && typeof a === 'object' && a.id && a.name;

  function make(name, look, id) {
    return {
      id: id || newId(), name: String(name), look: Object.assign({ skin: 0, hair: 0, hs: 0, shirt: 1, bag: 0 }, look),
      coins: START_COINS, best: {}, bag: [], pos: null, created: Date.now(), played: 0
    };
  }
  function load() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) { const a = read(k, null); if (valid(a)) out.push(a); }
      }
    } catch (e) { /* storage blocked */ }
    return out;
  }

  // older saves: a list of accounts in one key, or before that a single name and look
  const oldList = read('bao_accounts', null);
  if (Array.isArray(oldList)) { oldList.filter(valid).forEach(a => write(PREFIX + a.id, a)); drop('bao_accounts'); }
  const oldName = read('bao_name', null);
  if (oldName) {
    const a = make(oldName, read('bao_look', null), read('bao_token', null));
    write(PREFIX + a.id, a); write(LAST, a.id);
  }
  ['bao_name', 'bao_look', 'bao_token'].forEach(drop);

  let current = null;
  const save = () => { if (current) write(PREFIX + current.id, current); };

  window.Account = {
    START_COINS,
    // most recently played first
    all: () => load().sort((a, b) => (b.played || b.created || 0) - (a.played || a.created || 0)),
    find: id => { const a = read(PREFIX + id, null); return valid(a) ? a : null; },
    nameTaken: name => load().some(a => a.name.toLowerCase() === String(name).toLowerCase()),
    create(name, look) { const a = make(name, look); write(PREFIX + a.id, a); return a; },
    remove(id) { drop(PREFIX + id); if (read(LAST, null) === id) drop(LAST); },
    use(a) { current = a; a.played = Date.now(); write(LAST, a.id); save(); },
    current: () => current,
    save,
    // returns the new balance; balances never go below 0
    addCoins(n) {
      if (!current) return 0;
      current.coins = Math.max(0, Math.round((current.coins | 0) + n));
      save();
      return current.coins;
    }
  };
})();
