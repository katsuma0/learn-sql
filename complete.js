// Backcountry SQL: suggestions while you type in a query box.
// Tab takes the highlighted suggestion, the arrow keys move through the list, Esc closes it and
// Ctrl + Space opens it by hand. Enter keeps the indent of the line above.
(function (root) {
  'use strict';

  // Written out the way the lessons write them. A suggestion with two words saves the second one.
  // COMMON words sit with the column names at the top of the list, LESS common ones follow, RARE ones come last.
  const COMMON = ('SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|DISTINCT|AS|AND|OR|NOT|IN|NOT IN|BETWEEN|LIKE|' +
    'IS NULL|IS NOT NULL|NULL|CASE|JOIN|INNER JOIN|LEFT JOIN|ON|UNION|UNION ALL|WITH|EXISTS|NOT EXISTS|ASC|DESC|OVER|PARTITION BY').split('|');
  const LESS = ('OFFSET|CROSS JOIN|USING|INTERSECT|EXCEPT|BY|ALL|ROWS BETWEEN|UNBOUNDED PRECEDING|CURRENT ROW|PRECEDING|FOLLOWING|VALUES|SET').split('|');
  const RARE = ('INSERT INTO|UPDATE|DELETE FROM|CREATE TABLE|CREATE VIEW|DROP TABLE|DROP VIEW|ALTER TABLE|ADD COLUMN|' +
    'PRIMARY KEY|REFERENCES|DEFAULT|INTEGER|TEXT|REAL|TRUE|FALSE').split('|');
  const CASE_PARTS = ['WHEN', 'THEN', 'ELSE', 'END'];
  const STARTERS = ['SELECT', 'WITH', 'INSERT INTO', 'UPDATE', 'DELETE FROM', 'CREATE TABLE', 'CREATE VIEW', 'DROP TABLE', 'DROP VIEW', 'ALTER TABLE'];
  const COMMON_FUNCTIONS = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE'];
  const FUNCTIONS = ('TOTAL|ABS|NULLIF|IFNULL|IIF|CAST|LENGTH|UPPER|LOWER|TRIM|LTRIM|RTRIM|' +
    'SUBSTR|REPLACE|INSTR|PRINTF|GROUP_CONCAT|DATE|DATETIME|JULIANDAY|STRFTIME|' +
    'ROW_NUMBER|RANK|DENSE_RANK|NTILE|LAG|LEAD|FIRST_VALUE|LAST_VALUE').split('|');
  // Words that can follow a table name, so they are never mistaken for its alias.
  const RESERVED = new Set(('SELECT FROM WHERE GROUP HAVING ORDER LIMIT OFFSET JOIN INNER LEFT RIGHT FULL CROSS OUTER NATURAL ON USING ' +
    'UNION INTERSECT EXCEPT AS AND OR NOT IN IS NULL SET VALUES WITH WHEN THEN ELSE END CASE BY ASC DESC OVER ' +
    'INTEGER INT TEXT REAL NUMERIC DATE VARCHAR CHAR FLOAT DOUBLE BOOLEAN').split(' '));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TABLE_WORDS = new Set(['FROM', 'JOIN', 'INTO', 'UPDATE', 'TABLE']);
  const MAX_ITEMS = 40;
  const isWord = ch => /[A-Za-z0-9_]/.test(ch || '');

  // Replaces string literals, quoted names and comments with spaces (same length), so the rest can be read
  // with simple patterns. `inside(pos)` tells whether the caret sits in one of them.
  function scan(text) {
    const spans = [];
    let clean = '', i = 0;
    const n = text.length;
    while (i < n) {
      const ch = text[i], next = text[i + 1];
      let j = -1, closed = true;
      if (ch === "'" || ch === '"' || ch === '`') {
        j = i + 1;
        while (j < n) { if (text[j] === ch) { if (text[j + 1] === ch) j += 2; else break; } else j++; }
        closed = j < n;
        j = Math.min(j + 1, n);
      } else if (ch === '-' && next === '-') {
        j = text.indexOf('\n', i); if (j < 0) j = n;
        closed = false; // the caret at the end of a comment line is still in the comment
      } else if (ch === '/' && next === '*') {
        j = text.indexOf('*/', i + 2);
        closed = j >= 0;
        j = closed ? j + 2 : n;
      }
      if (j < 0) { clean += ch; i++; continue; }
      spans.push([i, j, closed]);
      for (let k = i; k < j; k++) clean += text[k] === '\n' ? '\n' : ' ';
      i = j;
    }
    const inside = pos => spans.some(s => pos > s[0] && (pos < s[1] || (pos === s[1] && !s[2])));
    return { clean, inside };
  }

  // The tables a statement reads, with their aliases, and the names it defines with WITH.
  function sources(stmt, tables) {
    const refs = [], ctes = [];
    const re = /\b(?:from|join|update|into)\s+([A-Za-z_]\w*)(?:\s+(?:as\s+)?([A-Za-z_]\w*))?/gi;
    let m;
    while ((m = re.exec(stmt))) {
      const table = tables.find(t => t.name.toLowerCase() === m[1].toLowerCase());
      const alias = m[2] && !RESERVED.has(m[2].toUpperCase()) ? m[2] : null;
      refs.push({ name: m[1], table: table || null, alias });
      // "FROM a JOIN b": the word after the table is a keyword, so look again from there.
      if (m[2] && !alias) re.lastIndex = m.index + m[0].length - m[2].length;
    }
    const cte = /(?:\bwith\b|,)\s*(?:recursive\s+)?([A-Za-z_]\w*)\s+as\s*\(/gi;
    while ((m = cte.exec(stmt))) if (!RESERVED.has(m[1].toUpperCase())) ctes.push(m[1]);
    // "AVG(points) AS ppg": ppg can be used again in ORDER BY, GROUP BY and HAVING.
    const names = [];
    const named = /\bas\s+([A-Za-z_]\w*)/gi;
    while ((m = named.exec(stmt))) {
      const name = m[1], low = name.toLowerCase();
      if (RESERVED.has(name.toUpperCase()) || names.includes(name)) continue;
      if (refs.some(r => r.alias && r.alias.toLowerCase() === low) || ctes.some(c => c.toLowerCase() === low)) continue;
      names.push(name);
    }
    return { refs, ctes, names };
  }

  // 0 when `name` starts with `word`, 1 when a part after an underscore does, -1 otherwise.
  function matchKind(name, word) {
    if (!word) return 0;
    const n = name.toLowerCase(), w = word.toLowerCase();
    if (n.startsWith(w)) return 0;
    return n.includes('_' + w) ? 1 : -1;
  }

  /*
   * What to offer at `pos` in `text`.
   *   ctx.tables  [{ name, rows, cols: [{ name, type }] }]
   *   ctx.prefer  names of the tables the lesson uses, tried first while the query has no FROM yet
   *   ctx.manual  true when the list was asked for with Ctrl + Space
   * Returns { start, end, word, items: [{ text, kind, detail }] } or null.
   */
  function suggest(text, pos, ctx) {
    const tables = ctx.tables || [];
    const { clean, inside } = scan(text);
    if (inside(pos)) return null;

    let start = pos;
    while (start > 0 && isWord(clean[start - 1])) start--;
    const word = clean.slice(start, pos);
    if (/^\d/.test(word)) return null;
    const dotted = clean[start - 1] === '.';
    if (!ctx.manual) {
      if (isWord(clean[pos])) return null;               // the caret is in the middle of a word
      if (!dotted && word.length < 2) return null;
    }

    const stmtStart = clean.lastIndexOf(';', pos - 1) + 1;
    let stmtEnd = clean.indexOf(';', pos); if (stmtEnd < 0) stmtEnd = clean.length;
    const src = sources(clean.slice(stmtStart, stmtEnd), tables);
    const before = clean.slice(stmtStart, start);
    const prev = (/([A-Za-z_]+)\s*$/.exec(before) || [])[1];
    const prevWord = prev ? prev.toUpperCase() : '';

    const items = [];
    const add = (name, kind, detail, tier) => {
      const k = matchKind(name, word);
      if (k < 0 || name.toLowerCase() === word.toLowerCase()) return;
      items.push({ text: name, kind, detail, k, tier, sort: name.toLowerCase() });
    };
    const addColumns = (list, tier) => {
      const seen = {};
      list.forEach(t => t.cols.forEach(c => { (seen[c.name] = seen[c.name] || []).push(t.name); }));
      Object.keys(seen).forEach(name => {
        const from = seen[name];
        add(name, 'column', from.length > 2 ? from.slice(0, 2).join(', ') + ' +' + (from.length - 2) : from.join(', '), tier);
      });
    };
    const prefer = tables.filter(t => (ctx.prefer || []).includes(t.name));
    const others = tables.filter(t => !prefer.includes(t));

    if (dotted) {
      // After "p." or "parks.": only that table's columns.
      let q = start - 1;
      while (q > 0 && isWord(clean[q - 1])) q--;
      const name = clean.slice(q, start - 1).toLowerCase();
      if (!name || /^\d/.test(name)) return null;
      const ref = src.refs.find(r => r.alias && r.alias.toLowerCase() === name) || src.refs.find(r => !r.alias && r.name.toLowerCase() === name);
      const table = (ref && ref.table) || (!ref && tables.find(t => t.name.toLowerCase() === name));
      if (table) table.cols.forEach(c => add(c.name, 'column', c.type || table.name, 0));
      else if (ref || src.ctes.some(c => c.toLowerCase() === name)) return null;   // a WITH name: its columns are not known here
      else { addColumns(prefer, 0); addColumns(others, 1); }                        // an alias that is not written yet
    } else if (TABLE_WORDS.has(prevWord)) {
      tables.forEach(t => add(t.name, 'table', t.rows + ' rows', 0));
      src.ctes.forEach(name => add(name, 'table', 'from WITH', 0));
    } else if (!before.trim()) {
      STARTERS.forEach(k => add(k, 'keyword', '', 0));
    } else {
      if (prevWord === 'GROUP' || prevWord === 'ORDER' || prevWord === 'PARTITION') add('BY', 'keyword', '', 0);
      const openCase = (before.match(/\bcase\b/gi) || []).length > (before.match(/\bend\b/gi) || []).length;
      CASE_PARTS.forEach(k => add(k, 'keyword', '', openCase ? 0 : 2.5));
      const used = [];
      src.refs.forEach(r => { if (r.table && !used.includes(r.table)) used.push(r.table); });
      const first = word ? 1 : 0.5;   // with nothing typed yet, column names lead the list
      if (used.length) addColumns(used, first);
      else { addColumns(prefer, first); addColumns(others, 3); }   // no FROM yet: the lesson's own tables are the best guess
      src.refs.forEach(r => { if (r.alias) add(r.alias, 'alias', 'for ' + r.name, 1); });
      src.names.forEach(name => add(name, 'name', 'named in this query', 1));
      COMMON.forEach(k => add(k, 'keyword', '', 1));
      COMMON_FUNCTIONS.forEach(f => add(f, 'function', '', 1));
      LESS.forEach(k => add(k, 'keyword', '', 1.5));
      FUNCTIONS.forEach(f => add(f, 'function', '', 1.5));
      tables.forEach(t => add(t.name, 'table', t.rows + ' rows', 2));
      src.ctes.forEach(name => add(name, 'table', 'from WITH', 2));
      RARE.forEach(k => add(k, 'keyword', '', 2.5));
    }
    if (!items.length) return null;

    // Names that start with what was typed come first, then by how likely they are, then by the alphabet.
    items.sort((a, b) => a.k - b.k || a.tier - b.tier || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
    const seen = new Set();
    const unique = items.filter(it => { if (seen.has(it.sort)) return false; seen.add(it.sort); return true; });
    return { start, end: pos, word, items: unique.slice(0, MAX_ITEMS) };
  }

  // ------------------------------------------------------------------ the list on screen
  let cfg = null;        // { root, tables, prefer, enabled }
  let box = null, list = null, live = null, mirror = null;
  let state = null;      // { ta, start, end, items, index, moved }
  let quiet = false;     // true while our own insert fires its input event
  let closeTimer = null;

  function build() {
    box = document.createElement('div');
    box.className = 'ac';
    box.hidden = true;
    box.innerHTML = '<ul class="ac-list" role="listbox" id="ac-list" aria-label="Suggestions"></ul>' +
      '<p class="ac-foot"><span class="ac-keys"><kbd>Tab</kbd> takes it <span aria-hidden="true">·</span> <kbd>Esc</kbd> closes</span>' +
      '<span class="ac-touch">Tap a name to use it</span></p>';
    list = box.firstChild;
    live = document.createElement('div');
    live.className = 'sr-only';
    live.setAttribute('aria-live', 'polite');
    mirror = document.createElement('div');
    mirror.setAttribute('aria-hidden', 'true');
    document.body.append(box, live, mirror);

    // Keep the caret in the query box when a suggestion is clicked or tapped.
    box.addEventListener('mousedown', event => event.preventDefault());
    box.addEventListener('click', event => {
      const li = event.target.closest('[data-i]');
      if (li && state) { state.index = +li.dataset.i; accept(); }
    });
  }

  // Where a character of the query box sits on screen.
  function caretPoint(ta, index) {
    const cs = getComputedStyle(ta);
    mirror.style.cssText = 'position:absolute;top:0;left:-9999px;visibility:hidden;white-space:pre;';
    ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing', 'lineHeight', 'tabSize',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach(p => { mirror.style[p] = cs[p]; });
    mirror.textContent = ta.value.slice(0, index);
    const mark = document.createElement('span');
    mark.textContent = '​';
    mirror.appendChild(mark);
    const r = ta.getBoundingClientRect();
    const point = {
      left: r.left + ta.clientLeft + mark.offsetLeft - ta.scrollLeft,
      top: r.top + ta.clientTop + mark.offsetTop - ta.scrollTop,
      height: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5
    };
    mirror.textContent = '';
    return point;
  }

  function place() {
    const p = caretPoint(state.ta, state.start);
    const edge = state.ta.getBoundingClientRect();
    if (p.top < Math.max(0, edge.top - p.height) || p.top > Math.min(window.innerHeight, edge.bottom)) return close();
    box.style.left = '0px'; box.style.top = '0px';
    const w = box.offsetWidth, h = box.offsetHeight;
    // A panel docked along the bottom edge (the table list on a narrow screen) must not cover the list.
    const dock = document.querySelector('[data-dock="bottom"]');
    const floor = dock ? dock.getBoundingClientRect().top : window.innerHeight;
    let top = p.top + p.height + 2;
    if (top + h > floor - 4 && p.top - h - 2 > 0) top = p.top - h - 2;
    const left = Math.max(6, Math.min(p.left, window.innerWidth - w - 6));
    box.style.left = Math.round(left) + 'px';
    box.style.top = Math.round(top) + 'px';
  }

  function draw() {
    const n = state.word.length;
    list.innerHTML = state.items.map((it, i) => {
      const hit = it.text.toLowerCase().startsWith(state.word.toLowerCase()) ? n : 0;
      const name = (hit ? '<b>' + esc(it.text.slice(0, hit)) + '</b>' : '') + esc(it.text.slice(hit)) + (it.kind === 'function' ? '()' : '');
      return '<li role="option" id="ac-' + i + '" data-i="' + i + '" class="ac-item ac-' + it.kind + (i === state.index ? ' on' : '') + '" aria-selected="' + (i === state.index) + '">' +
        '<span class="ac-name">' + name + '</span><span class="ac-kind">' + esc(it.kind === 'column' || it.kind === 'alias' || it.kind === 'name' ? it.detail || it.kind : it.kind + (it.detail ? ' · ' + it.detail : '')) + '</span></li>';
    }).join('');
    state.ta.setAttribute('aria-activedescendant', 'ac-' + state.index);
    const on = list.children[state.index];
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }

  function open(ta, found) {
    const wasOpen = !!state;
    state = { ta, start: found.start, end: found.end, word: found.word, items: found.items, index: 0, moved: false };
    ta.setAttribute('aria-controls', 'ac-list');
    ta.setAttribute('aria-autocomplete', 'list');
    box.hidden = false;
    draw();
    place();
    if (!wasOpen) live.textContent = found.items.length + (found.items.length === 1 ? ' suggestion' : ' suggestions') + '. Tab takes the first one.';
  }

  function close() {
    clearTimeout(closeTimer);
    if (!state) return;
    state.ta.removeAttribute('aria-activedescendant');
    state = null;
    box.hidden = true;
    live.textContent = '';
  }

  function update(ta, manual) {
    if (ta.selectionStart !== ta.selectionEnd) return close();
    const found = suggest(ta.value, ta.selectionStart, { tables: cfg.tables(), prefer: cfg.prefer ? cfg.prefer() : [], manual });
    if (found) open(ta, found); else close();
  }

  // Types `text` over the characters from `start` to `end`, the way the keyboard would, so undo still works.
  function insert(ta, start, end, text) {
    ta.focus();
    ta.setSelectionRange(start, end);
    quiet = true;
    let done = false;
    try { done = document.execCommand('insertText', false, text); } catch (e) { done = false; }
    if (!done) {
      ta.setRangeText(text, start, end, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
    quiet = false;
  }

  function accept() {
    if (!state) return;
    const { ta, start, end, items, index } = state;
    const item = items[index];
    close();
    insert(ta, start, end, item.text);
  }

  const isEditor = el => el instanceof HTMLTextAreaElement && el.classList.contains('sql');

  function onKeydown(event) {
    const ta = event.target;
    if (!isEditor(ta) || event.isComposing) return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;

    if (state && state.ta === ta) {
      if (plain && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        const n = state.items.length;
        state.index = (state.index + (event.key === 'ArrowDown' ? 1 : n - 1)) % n;
        state.moved = true;
        draw();
        return;
      }
      if (plain && !event.shiftKey && (event.key === 'Tab' || (event.key === 'Enter' && state.moved))) {
        event.preventDefault();
        accept();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', 'Tab'].includes(event.key)) close();
    }

    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key === ' ' || event.code === 'Space')) {
      event.preventDefault();
      if (cfg.enabled()) update(ta, true);
      return;
    }

    // Enter keeps the indent of the line you were on.
    if (event.key === 'Enter' && plain && !event.shiftKey && ta.selectionStart === ta.selectionEnd) {
      const pos = ta.selectionStart;
      const lineStart = ta.value.lastIndexOf('\n', pos - 1) + 1;
      const indent = /^[ \t]*/.exec(ta.value.slice(lineStart, pos))[0];
      if (indent) {
        event.preventDefault();
        insert(ta, pos, pos, '\n' + indent);
      }
    }
  }

  function onInput(event) {
    const ta = event.target;
    if (!isEditor(ta) || quiet) return;
    const typed = event.inputType === 'insertText' || event.inputType === 'deleteContentBackward';
    if (typed && cfg.enabled()) update(ta, false); else close();
  }

  function init(options) {
    cfg = options;
    build();
    cfg.root.addEventListener('keydown', onKeydown);
    cfg.root.addEventListener('input', onInput);
    cfg.root.addEventListener('focusout', event => { if (state && event.target === state.ta) closeTimer = setTimeout(close, 120); });
    cfg.root.addEventListener('mousedown', event => { if (state && event.target === state.ta) close(); });
    // The list is pinned to the caret, so it follows when the page moves under it.
    window.addEventListener('scroll', event => { if (state && !box.contains(event.target)) place(); }, true);
    window.addEventListener('resize', () => { if (state) place(); });
  }

  root.BackcountryComplete = { init, suggest, close: () => close() };
})(typeof window !== 'undefined' ? window : globalThis);
