/* Brightleaf Academy Online - languages.
   Every text the player sees goes through T('English text', { name: value }). The translations live in
   js/lang/<code>.js, one file per language, as a list of "English text": "translation". Anything a
   language file does not have falls back to English, so a missing line never breaks the game.
   Place names (buildings, floors, rooms, areas) go through I18N.place(), which also understands
   patterns like "Pu Hall 2F" or "Room 201".
   Static text in index.html is marked with data-i18n (text), data-i18n-html (text with markup),
   data-i18n-ph (placeholder) and data-i18n-aria (aria-label); I18N.apply() fills them in. */
(function (root) {
  'use strict';
  // The game offers English and Chinese. The other four are translated (js/lang/my.js, id.js, vi.js, ms.js)
  // but hidden: to bring one back, remove its "hidden: true" here and its comment marks in index.html.
  const ALL_LANGS = [
    { id: 'en', name: 'English' },
    { id: 'zh', name: '中文' },
    { id: 'my', name: 'မြန်မာ', hidden: true },
    { id: 'id', name: 'Bahasa Indonesia', hidden: true },
    { id: 'vi', name: 'Tiếng Việt', hidden: true },
    { id: 'ms', name: 'Bahasa Melayu', hidden: true }
  ];
  const LANGS = ALL_LANGS.filter(l => !l.hidden);
  const HTML_LANG = { en: 'en', zh: 'zh-Hant', my: 'my', id: 'id', vi: 'vi', ms: 'ms' };
  // languages whose letters the pixel font cannot draw use the device's own font instead
  const SYSTEM_FONT = { zh: true, my: true, vi: true };
  const DICT = {}, listeners = [];
  let lang = 'en';
  try { const saved = JSON.parse(localStorage.getItem('bao_lang')); if (saved) lang = saved; } catch (e) { /* storage blocked */ }
  if (!LANGS.some(l => l.id === lang)) lang = 'en';

  function add(id, words) { DICT[id] = Object.assign(DICT[id] || {}, words); }
  const fill = (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m)) : s);
  function t(s, v) {
    const d = DICT[lang];
    return fill(d && d[s] != null ? d[s] : s, v);
  }
  // Notice tags: a word like LEAVE means "leave of absence" here, not "leave the room", so a tag may have its own entry.
  function tag(s) {
    const d = DICT[lang], k = 'tag:' + s;
    return d && d[k] != null ? d[k] : t(s);
  }
  const PATTERNS = [
    [/^(.+) (\d+)F$/, m => t('{b} {n}F', { b: place(m[1]), n: m[2] })],
    [/^Room (\d+)$/, m => t('Room {n}', { n: m[1] })],
    [/^Classroom (\S+)$/, m => t('Classroom {n}', { n: m[1] })],
    [/^Lecture Room (\d+)$/, m => t('Lecture Room {n}', { n: m[1] })],
    [/^Guest Room (\S+)$/, m => t('Guest Room {n}', { n: m[1] })]
  ];
  function place(s) {
    s = String(s || '');
    const d = DICT[lang];
    if (lang === 'en' || !d) return s;
    if (d[s] != null) return d[s];
    for (const [re, fn] of PATTERNS) { const m = re.exec(s); if (m) return fn(m); }
    return s;
  }
  // the English text an element had in index.html is its key (read once, then kept on the element)
  const squash = s => String(s).trim().replace(/\s+/g, ' ');
  function apply(scope) {
    const el = scope || document;
    el.querySelectorAll('[data-i18n]').forEach(n => { if (n._i18n == null) n._i18n = n.dataset.i18n || squash(n.textContent); n.textContent = t(n._i18n); });
    el.querySelectorAll('[data-i18n-html]').forEach(n => {          // our own text with <b> marks, never player text
      if (n._i18nHtml == null) n._i18nHtml = n.dataset.i18nHtml || squash(n.innerHTML);
      n.innerHTML = t(n._i18nHtml);
    });
    el.querySelectorAll('[data-i18n-ph]').forEach(n => { if (n._i18nPh == null) n._i18nPh = n.dataset.i18nPh || n.placeholder; n.placeholder = t(n._i18nPh); });
    el.querySelectorAll('[data-i18n-aria]').forEach(n => { if (n._i18nAria == null) n._i18nAria = n.dataset.i18nAria || n.getAttribute('aria-label') || ''; n.setAttribute('aria-label', t(n._i18nAria)); });
  }
  function mark() {
    document.documentElement.lang = HTML_LANG[lang] || 'en';
    if (!document.body) return;
    for (const l of LANGS) document.body.classList.toggle('lang-' + l.id, l.id === lang);
    document.body.classList.toggle('sysfont', !!SYSTEM_FONT[lang]);
  }
  function set(id) {
    if (!LANGS.some(l => l.id === id)) return;
    lang = id;
    try { localStorage.setItem('bao_lang', JSON.stringify(id)); } catch (e) { /* storage blocked */ }
    mark(); apply();
    listeners.forEach(fn => { try { fn(id); } catch (e) { console.error(e); } });
  }
  // text the pixel font can draw (plain English letters, digits and signs)
  const ascii = s => /^[\x20-\x7e]*$/.test(String(s));
  // a canvas font for this language: the pixel font, or the device's font a little bigger
  function canvasFont(px, bold) {
    if (!SYSTEM_FONT[lang]) return px + 'px "Press Start 2P", monospace';
    return (bold ? '700 ' : '') + Math.round(px * 1.45) + 'px "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Myanmar Text", "Noto Sans Myanmar", "Segoe UI", sans-serif';
  }
  document.addEventListener('DOMContentLoaded', () => { mark(); apply(); });

  root.I18N = {
    LANGS, add, t, tag, place, set, apply, ascii, canvasFont,
    get: () => lang, systemFont: () => !!SYSTEM_FONT[lang], onChange: fn => listeners.push(fn), has: (id, s) => !!(DICT[id] && DICT[id][s] != null),
    keys: id => Object.keys(DICT[id] || {})
  };
  root.T = t;
})(typeof self !== 'undefined' ? self : this);
