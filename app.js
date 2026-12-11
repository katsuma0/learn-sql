// Backcountry SQL: lesson viewer, query runner and answer checker.
(function () {
  'use strict';

  const CORE = window.PracticeLessons;
  const JOB = window.JobTrack;
  const DATA = window.PracticeData;
  const CHART = window.BackcountryChart;
  const COMPLETE = window.BackcountryComplete;

  // The core lessons, each followed by its "On the job" exercises, then the analyst track.
  const LESSONS = CORE.LESSONS.map(lesson => {
    const extra = JOB.ON_THE_JOB[lesson.id];
    return extra ? Object.assign({}, lesson, { jobNote: extra.note, coreCount: lesson.exercises.length, exercises: lesson.exercises.concat(extra.exercises) }) : lesson;
  }).concat(JOB.LESSONS);
  const CHEATSHEET = CORE.CHEATSHEET.concat([JOB.CHEAT]);

  const MAX_ROWS = 2000;   // rows read from one statement before we stop
  const SHOW_ROWS = 100;   // rows drawn in a result table
  const STORE_KEY = 'backcountry-sql:v1';

  const byId = id => document.getElementById(id);
  const main = byId('main');
  const nav = byId('nav');
  const schema = byId('schema');
  const schemaBody = byId('schema-body');
  const resizer = byId('schema-resize');
  const root = document.documentElement;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

  // Flat list of exercises with stable ids like "where-3".
  const EXERCISES = [];
  LESSONS.forEach(lesson => lesson.exercises.forEach((ex, i) => {
    ex.id = lesson.id + '-' + (i + 1);
    ex.n = i + 1;
    ex.lesson = lesson;
    EXERCISES.push(ex);
  }));
  const exerciseById = id => EXERCISES.find(e => e.id === id);

  // ------------------------------------------------------------------ saved progress
  // prefs: tables (true or false once the reader has chosen), tablesW and tablesH (panel size), complete (false = no suggestions)
  const store = { done: {}, drafts: {}, play: '', prefs: {} };
  function loadStore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        Object.assign(store.done, saved.done || {});
        Object.assign(store.drafts, saved.drafts || {});
        if (typeof saved.play === 'string') store.play = saved.play;
        if (saved.prefs && typeof saved.prefs === 'object') Object.assign(store.prefs, saved.prefs);
      }
    } catch (e) { /* storage unavailable: carry on without it */ }
  }
  let saveTimer = null;
  function saveStore() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
    }, 200);
  }
  const solvedCount = () => EXERCISES.filter(e => store.done[e.id]).length;

  // ------------------------------------------------------------------ database
  let SQL = null;        // sql.js module
  let baseBytes = null;  // pristine database image
  let refDb = null;      // read-only copy for the table reference
  let playDb = null;     // the playground's own copy, keeps changes until reset
  const expectedCache = {};
  const TABLES = [];

  const freshDb = () => new SQL.Database(baseBytes);

  // Runs every statement in `sql`. Returns the result sets plus a note for each statement that returned none.
  function runStatements(db, sql) {
    const results = [], notes = [];
    let stmt = null;
    try {
      for (stmt of db.iterateStatements(sql)) {
        const columns = stmt.getColumnNames();
        if (!columns.length) {
          stmt.step();
          const text = typeof stmt.getSQL === 'function' ? stmt.getSQL() : '';
          const changes = /^\s*(insert|update|delete|replace)\b/i.test(text) || /^\s*with\b[\s\S]*\b(insert|update|delete)\b/i.test(text);
          notes.push(changes ? plural(db.getRowsModified(), 'row') + ' changed.' : 'Statement ran.');
          continue;
        }
        const values = [];
        let truncated = false;
        while (stmt.step()) {
          if (values.length >= MAX_ROWS) { truncated = true; break; }
          values.push(stmt.get());
        }
        results.push({ columns, values, truncated });
      }
    } catch (err) {
      if (stmt) { try { stmt.free(); } catch (e) { /* already freed */ } }
      throw err;
    }
    return { results, notes };
  }

  // Runs a learner's (or the reference) SQL for an exercise on a fresh database.
  function runForExercise(ex, sql) {
    const db = freshDb();
    try {
      const own = runStatements(db, sql);
      let res = own.results.length ? own.results[own.results.length - 1] : null;
      if (ex.check) {
        let checked;
        try { checked = runStatements(db, ex.check); }
        catch (err) { return { res: null, notes: own.notes, checkError: String((err && err.message) || err) }; }
        res = checked.results.length ? checked.results[checked.results.length - 1] : null;
      }
      return { res, notes: own.notes };
    } finally { db.close(); }
  }
  const expectedFor = ex => expectedCache[ex.id] || (expectedCache[ex.id] = runForExercise(ex, ex.solution).res);

  // ------------------------------------------------------------------ comparing results
  const cellKey = v => v === null ? '\u0000null' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : v instanceof Uint8Array ? '[blob]' : String(v);
  const rowKey = row => row.map(cellKey).join('\u0001');

  function compare(got, want, ordered, ex) {
    if (!got) return { ok: false, why: ex.check ? 'The check query returned nothing after your statement.' : 'That ran, but it did not return a result. This exercise needs a SELECT.' };
    if (got.truncated) return { ok: false, why: 'Your query returns more than ' + MAX_ROWS + ' rows and ' + plural(want.values.length, 'row') + ' ' + (want.values.length === 1 ? 'is' : 'are') + ' expected. A join is probably missing its ON condition.' };
    if (got.columns.length !== want.columns.length) {
      return { ok: false, why: 'Expected ' + plural(want.columns.length, 'column') + ', your result has ' + got.columns.length + '. Check which columns the question asks for.' };
    }
    if (got.values.length !== want.values.length) {
      return { ok: false, why: 'Expected ' + plural(want.values.length, 'row') + ', your query returned ' + got.values.length + '.' };
    }
    const g = got.values.map(rowKey), w = want.values.map(rowKey);
    const sameInOrder = g.every((k, i) => k === w[i]);
    if (sameInOrder) return { ok: true };
    const gs = g.slice().sort(), ws = w.slice().sort();
    const sameSet = gs.every((k, i) => k === ws[i]);
    if (sameSet) return ordered ? { ok: false, why: 'These are the right rows in the wrong order. Check your ORDER BY.' } : { ok: true };
    // Point at one row that should not be there.
    const left = {};
    w.forEach(k => { left[k] = (left[k] || 0) + 1; });
    let stray = null;
    for (let i = 0; i < g.length; i++) {
      if (left[g[i]]) left[g[i]]--; else { stray = got.values[i]; break; }
    }
    const sample = stray ? ' For example, this row is not in the expected result: ' + stray.map(v => v === null ? 'NULL' : fmt(v)).join(' | ') : '';
    return { ok: false, why: 'The number of rows and columns is right, but some values differ.' + sample };
  }

  // ------------------------------------------------------------------ drawing results
  function fmt(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(6)));
    if (v instanceof Uint8Array) return '[' + v.length + ' bytes]';
    return String(v);
  }

  function tableHTML(res, opts) {
    opts = opts || {};
    const limit = opts.limit || SHOW_ROWS;
    const n = res.values.length;
    const head = '<tr>' + res.columns.map(c => '<th scope="col">' + esc(c) + '</th>').join('') + '</tr>';
    const body = res.values.slice(0, limit).map(row => '<tr>' + row.map(v =>
      v === null ? '<td class="null">NULL</td>' : '<td' + (typeof v === 'number' ? ' class="num"' : '') + '>' + esc(fmt(v)) + '</td>').join('') + '</tr>').join('');
    let foot = opts.foot;
    if (!foot) {
      foot = res.truncated ? 'Stopped after the first ' + MAX_ROWS + ' rows' : plural(n, 'row');
      if (n > limit) foot += ', showing the first ' + limit;
    }
    return '<div class="result"><div class="scroll" tabindex="0" role="region" aria-label="' + esc(opts.label || 'Query result') + '"><table class="grid"><thead>' + head + '</thead><tbody>' + body +
      '</tbody></table></div><p class="rowcount">' + esc(foot) + '</p></div>';
  }

  const statusHTML = (kind, title, text) => '<div class="status ' + kind + '"><strong>' + esc(title) + '</strong>' + (text ? '<span>' + text + '</span>' : '') + '</div>';

  function errorHTML(err) {
    const msg = String((err && err.message) || err);
    if (/abort|out of memory/i.test(msg)) {
      return statusHTML('bad', 'The SQL engine stopped', 'That query used more memory than the browser allows. Reload the page to carry on. Your progress is saved.');
    }
    let tip = 'Read the message for the word it points at, then check the lesson text above.';
    if (/no such column/i.test(msg)) tip = 'Check the spelling against the Tables list. If the column lives in a joined table, check the alias in front of it.';
    else if (/no such table/i.test(msg)) tip = 'Check the spelling against the Tables list.';
    else if (/ambiguous column name/i.test(msg)) tip = 'Two of your tables have a column with that name. Put the table alias in front of it, like p.name.';
    else if (/misuse of aggregate/i.test(msg)) tip = 'COUNT, SUM and AVG cannot go in WHERE. Filter groups with HAVING instead.';
    else if (/incomplete input/i.test(msg)) tip = 'The query ends too early. Look for a bracket or quote that was never closed.';
    else if (/syntax error/i.test(msg)) tip = 'Look at the quoted word and just before it. A missing comma, bracket or keyword is the usual cause.';
    else if (/no such function/i.test(msg)) tip = 'That function does not exist in SQLite. The lesson on dates and text lists the SQLite names.';
    return statusHTML('bad', 'SQL error', esc(msg) + '<br>' + esc(tip));
  }

  // Lays a one-line answer out over several lines so it is easier to read.
  function pretty(sql) {
    const KEYWORDS = ['UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT', 'LEFT JOIN', 'JOIN', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'VALUES', 'SET', 'SELECT'];
    const s = sql.trim();
    const stack = []; // true for a bracket that opens a subquery
    let out = '', i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "'") {
        let j = i + 1;
        while (j < s.length) { if (s[j] === "'") { if (s[j + 1] === "'") j += 2; else break; } else j++; }
        out += s.slice(i, j + 1); i = j + 1; continue;
      }
      if (ch === '(') { stack.push(/^\(\s*SELECT\b/i.test(s.slice(i, i + 12))); out += ch; i++; continue; }
      if (ch === ')') { stack.pop(); out += ch; i++; continue; }
      if (/\s/.test(ch)) {
        let j = i; while (j < s.length && /\s/.test(s[j])) j++;
        const rest = s.slice(j, j + 12).toUpperCase();
        const kw = KEYWORDS.find(k => rest.startsWith(k) && !/[A-Z_]/.test(rest[k.length] || ''));
        const inClause = !stack.length || stack[stack.length - 1];
        if (kw && inClause) { out += '\n' + '  '.repeat(stack.filter(Boolean).length); i = j; continue; }
        out += ' '; i = j; continue;
      }
      out += ch; i++;
    }
    return out;
  }

  // ------------------------------------------------------------------ navigation
  const VIEWS = ['start', 'playground', 'cheat-sheet', 'tableau-guide', 'glossary'];
  function currentRoute() {
    const h = (location.hash || '').replace(/^#/, '');
    if (VIEWS.includes(h) || LESSONS.some(l => l.id === h)) return h;
    return 'start';
  }

  function renderNav() {
    const route = currentRoute();
    const link = (id, label, extra) => '<a class="nav-link' + (route === id ? ' on' : '') + '" href="#' + id + '"' + (route === id ? ' aria-current="page"' : '') + '>' + (extra || '') + '<span class="nav-t">' + esc(label) + '</span></a>';
    let html = '<div class="nav-block">' + link('start', 'Start here') + '</div>';
    let group = null;
    LESSONS.forEach((lesson, i) => {
      if (lesson.group !== group) {
        if (group) html += '</ul>';
        group = lesson.group;
        html += '<h2 class="nav-group">' + esc(group) + '</h2><ul class="nav-list">';
      }
      const total = lesson.exercises.length;
      const done = lesson.exercises.filter(e => store.done[e.id]).length;
      const on = route === lesson.id;
      html += '<li><a class="nav-link' + (on ? ' on' : '') + (done === total ? ' complete' : '') + '" href="#' + lesson.id + '"' + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="nav-n">' + (i + 1) + '</span><span class="nav-t">' + esc(lesson.title) + '</span>' +
        '<span class="nav-c" aria-label="' + done + ' of ' + total + ' solved">' + done + '/' + total + '</span></a></li>';
    });
    html += '</ul><h2 class="nav-group">Reference</h2><div class="nav-block">' + link('playground', 'Playground') + link('cheat-sheet', 'Interview cheat sheet') +
      link('tableau-guide', 'Tableau guide') + link('glossary', 'Finance glossary') + '</div>' +
      '<h2 class="nav-group">Settings</h2><div class="nav-block nav-settings">' +
      '<button type="button" class="btn quiet" id="toggle-complete" aria-pressed="' + completeOn() + '">Suggestions while typing: ' + (completeOn() ? 'on' : 'off') + '</button>' +
      '<button type="button" class="btn quiet" id="reset-progress">Reset my progress</button></div>';
    nav.innerHTML = html;
  }

  function renderProgress() {
    const done = solvedCount(), total = EXERCISES.length;
    byId('progress-text').textContent = done + ' of ' + total + ' solved';
    byId('progress-fill').style.width = (total ? (100 * done / total) : 0) + '%';
    byId('progress').setAttribute('aria-valuenow', String(done));
    byId('progress').setAttribute('aria-valuemax', String(total));
  }

  // ------------------------------------------------------------------ table reference
  function buildSchema() {
    DATA.TABLE_GROUPS.forEach(group => group.tables.forEach(([name, kind, note]) => {
      const info = refDb.exec('PRAGMA table_info(' + name + ')')[0].values;
      const fkRes = refDb.exec('PRAGMA foreign_key_list(' + name + ')')[0];
      const fks = fkRes ? fkRes.values : [];
      const rows = refDb.exec('SELECT COUNT(*) FROM ' + name)[0].values[0][0];
      TABLES.push({
        name, kind, note, group, rows,
        cols: info.map(c => {
          const fk = fks.find(f => f[3] === c[1]);
          return { name: c[1], type: String(c[2]).toLowerCase(), pk: c[5] > 0, fk: fk ? fk[2] + '.' + fk[4] : null };
        })
      });
    }));

    let html = '<p class="schema-tip">Open a table for its columns and a few of its rows. The ones this lesson uses open by themselves. Drag the edge of this panel to resize it.</p>';
    DATA.TABLE_GROUPS.forEach(group => {
      html += '<h3 class="schema-group g-' + group.key + '">' + esc(group.title) + '</h3>';
      TABLES.filter(t => t.group === group).forEach(t => {
        html += '<details class="tbl" data-table="' + t.name + '"><summary><code>' + t.name + '</code><span class="pill ' + (t.kind === 'real' ? 'real' : 'made') + '">' + t.kind + '</span>' +
          '<span class="tbl-rows">' + t.rows + '</span></summary><p class="tbl-note">' + esc(t.note) + '</p><ul class="cols">' +
          t.cols.map(c => '<li><code>' + c.name + '</code><span class="col-meta">' + c.type + (c.pk ? ' · key' : '') + (c.fk ? ' · → ' + c.fk : '') + '</span></li>').join('') +
          '</ul><button type="button" class="btn small" data-rows="' + t.name + '" id="rows-' + t.name + '" aria-expanded="false" aria-controls="rowsout-' + t.name + '">Sample rows</button>' +
          '<div class="tbl-sample" id="rowsout-' + t.name + '" hidden></div></details>';
      });
    });
    schemaBody.innerHTML = html;
  }

  function tablesUsedBy(lesson) {
    const text = lesson.exercises.map(e => e.solution + ' ' + (e.check || '')).join(' ');
    return TABLES.filter(t => new RegExp('\\b' + t.name + '\\b').test(text)).map(t => t.name);
  }

  // Opens the tables a page uses. Tables the reader opened by hand stay open from page to page.
  const keptOpen = new Set();
  let pageTables = [];
  function openTables(names) {
    pageTables = names;
    schema.querySelectorAll('details.tbl').forEach(d => { d.open = names.includes(d.dataset.table) || keptOpen.has(d.dataset.table); });
  }

  const SAMPLE_ROWS = 10;
  function toggleRows(button) {
    const name = button.dataset.rows;
    const t = TABLES.find(x => x.name === name);
    const out = byId('rowsout-' + name);
    if (!t || !out) return;
    const show = out.hidden;
    if (show) {
      const res = runStatements(refDb, 'SELECT * FROM ' + name + ' LIMIT ' + SAMPLE_ROWS).results[0];
      out.innerHTML = tableHTML(res, { limit: SAMPLE_ROWS, label: 'First rows of ' + name, foot: t.rows > SAMPLE_ROWS ? 'First ' + SAMPLE_ROWS + ' of ' + t.rows + ' rows' : plural(t.rows, 'row') });
    } else out.textContent = '';
    out.hidden = !show;
    button.setAttribute('aria-expanded', String(show));
    button.textContent = show ? 'Hide rows' : 'Sample rows';
  }

  // ---- the table panel: docked beside the lesson, down the right side or (narrow screens) along the bottom
  const narrow = window.matchMedia('(max-width: 820px)');
  const tablesOpen = () => typeof store.prefs.tables === 'boolean' ? store.prefs.tables : !narrow.matches;
  const dockedBelow = () => tablesOpen() && narrow.matches;

  function sizeLimits() {
    if (dockedBelow()) return { min: 130, max: Math.round(window.innerHeight * 0.75) };
    const navBeside = getComputedStyle(nav).position !== 'fixed';
    const room = byId('layout').clientWidth - (navBeside ? nav.offsetWidth : 0) - 360;
    return { min: 240, max: Math.max(240, Math.min(760, room)) };
  }

  function applyTables() {
    const open = tablesOpen();
    root.classList.toggle('tables-open', store.prefs.tables === true);
    root.classList.toggle('tables-closed', store.prefs.tables === false);
    byId('toggle-tables').setAttribute('aria-expanded', String(open));
    schema.dataset.dock = !open ? '' : narrow.matches ? 'bottom' : 'side';
    const lim = sizeLimits();
    resizer.setAttribute('aria-orientation', dockedBelow() ? 'horizontal' : 'vertical');
    resizer.setAttribute('aria-valuemin', String(lim.min));
    resizer.setAttribute('aria-valuemax', String(lim.max));
    if (open) resizer.setAttribute('aria-valuenow', String(dockedBelow() ? schema.offsetHeight : schema.offsetWidth));
  }

  function setTables(open) {
    store.prefs.tables = open;
    saveStore();
    applyTables();
  }

  function setPanelSize(value) {
    const below = dockedBelow();
    const lim = sizeLimits();
    const size = Math.round(Math.max(lim.min, Math.min(lim.max, value)));
    root.style.setProperty(below ? '--schema-h' : '--schema-w', size + 'px');
    store.prefs[below ? 'tablesH' : 'tablesW'] = size;
    resizer.setAttribute('aria-valuenow', String(size));
  }

  resizer.addEventListener('pointerdown', event => {
    if (event.button) return;
    event.preventDefault();
    resizer.setPointerCapture(event.pointerId);
    root.classList.add('resizing');
    const move = ev => {
      const box = schema.getBoundingClientRect();
      setPanelSize(dockedBelow() ? box.bottom - ev.clientY : box.right - ev.clientX);
    };
    const stop = () => {
      resizer.removeEventListener('pointermove', move);
      resizer.removeEventListener('pointerup', stop);
      resizer.removeEventListener('pointercancel', stop);
      root.classList.remove('resizing');
      saveStore();
    };
    resizer.addEventListener('pointermove', move);
    resizer.addEventListener('pointerup', stop);
    resizer.addEventListener('pointercancel', stop);
  });
  resizer.addEventListener('keydown', event => {
    const below = dockedBelow();
    const bigger = below ? 'ArrowUp' : 'ArrowLeft', smaller = below ? 'ArrowDown' : 'ArrowRight';
    if (event.key !== bigger && event.key !== smaller) return;
    event.preventDefault();
    setPanelSize((below ? schema.offsetHeight : schema.offsetWidth) + (event.key === bigger ? 24 : -24));
    saveStore();
  });
  resizer.addEventListener('dblclick', () => {   // back to the size it started with
    const below = dockedBelow();
    root.style.removeProperty(below ? '--schema-h' : '--schema-w');
    delete store.prefs[below ? 'tablesH' : 'tablesW'];
    saveStore();
    applyTables();
  });
  narrow.addEventListener('change', applyTables);
  window.addEventListener('resize', () => { if (tablesOpen()) applyTables(); });

  const completeOn = () => store.prefs.complete !== false;

  // ------------------------------------------------------------------ views
  const tagClass = tag => /finance/i.test(tag) ? 't-finance' : /raptors/i.test(tag) ? 't-raptors' : /^cars$/i.test(tag) ? 't-cars' : 't-outdoors';

  function exerciseHTML(ex) {
    const total = ex.lesson.exercises.length;
    const solved = !!store.done[ex.id];
    const id = ex.id;
    return '<section class="ex' + (solved ? ' solved' : '') + '" data-ex="' + id + '" id="ex-' + id + '">' +
      '<div class="ex-head"><span class="tag ' + tagClass(ex.tag) + '">' + esc(ex.tag) + '</span><span class="ex-n">Exercise ' + ex.n + ' of ' + total + '</span>' +
      '<span class="ex-state" id="state-' + id + '">' + (solved ? 'Solved' : '') + '</span></div>' +
      '<p class="ex-prompt">' + ex.prompt + '</p>' +
      '<label class="sr-only" for="sql-' + id + '">Your SQL for exercise ' + ex.n + '</label>' +
      '<textarea class="sql" id="sql-' + id + '" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" placeholder="Write your query here">' + esc(store.drafts[id] || '') + '</textarea>' +
      '<div class="ex-actions">' +
      '<button type="button" class="btn go" data-act="run" id="run-' + id + '">Run</button>' +
      '<button type="button" class="btn" data-act="hint" id="hint-' + id + '" aria-expanded="false">Hint</button>' +
      '<button type="button" class="btn" data-act="expected" id="expected-' + id + '" aria-expanded="false">Expected result</button>' +
      '<button type="button" class="btn" data-act="answer" id="answer-' + id + '" aria-expanded="false">Show answer</button>' +
      '</div><div class="ex-extra" id="extra-' + id + '" hidden></div><div class="ex-out" id="out-' + id + '" aria-live="polite"></div></section>';
  }

  function lessonNavHTML(lesson) {
    const i = LESSONS.indexOf(lesson);
    const prev = LESSONS[i - 1], next = LESSONS[i + 1];
    return '<nav class="pager" aria-label="Lessons">' +
      (prev ? '<a class="btn" href="#' + prev.id + '">Back: ' + esc(prev.title) + '</a>' : '<a class="btn" href="#start">Back: Start here</a>') +
      (next ? '<a class="btn go" href="#' + next.id + '">Next: ' + esc(next.title) + '</a>' : '<a class="btn go" href="#tableau-guide">Next: Tableau guide</a>') + '</nav>';
  }

  function renderLesson(lesson) {
    const i = LESSONS.indexOf(lesson);
    const core = lesson.coreCount || lesson.exercises.length;
    main.innerHTML = '<article class="lesson">' +
      '<header class="lesson-head"><p class="eyebrow">Lesson ' + (i + 1) + ' of ' + LESSONS.length + ' · ' + esc(lesson.group) + '</p><h1 tabindex="-1">' + esc(lesson.title) + '</h1></header>' +
      '<div class="prose">' + lesson.body + '</div>' +
      '<h2 class="section-title">Practice</h2>' +
      '<p class="practice-tip">Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> in the box to run. As you type, a list of matching names appears: <kbd>Tab</kbd> takes the highlighted one. Column names in your result do not matter. Row order only matters when the question asks for a sort.</p>' +
      lesson.exercises.slice(0, core).map(exerciseHTML).join('') +
      (lesson.jobNote ? '<h2 class="section-title job-title"><span class="tag t-finance" aria-hidden="true"></span>On the job</h2><div class="prose">' + lesson.jobNote + '</div>' +
        lesson.exercises.slice(core).map(exerciseHTML).join('') : '') +
      lessonNavHTML(lesson) + '</article>';
    main.querySelectorAll('textarea.sql').forEach(grow);
    openTables(tablesUsedBy(lesson));
  }

  const SAMPLES = [
    { label: 'Raptors scoring leaders', sql: 'SELECT p.name, COUNT(*) AS games, ROUND(AVG(b.points), 1) AS ppg\nFROM box_scores b\nJOIN players p ON p.player_id = b.player_id\nGROUP BY p.name\nORDER BY ppg DESC\nLIMIT 5;', chart: { type: 'bar', x: 0, y: 2, title: 'Points per game' } },
    { label: 'Biggest parks', sql: 'SELECT name, region, area_km2\nFROM parks\nORDER BY area_km2 DESC\nLIMIT 5;', chart: { type: 'bar', x: 0, y: 2, title: 'The five biggest parks', unit: ' km²' } },
    { label: 'Longest fish by species', sql: 'SELECT s.name AS species, MAX(k.length_cm) AS longest_cm, COUNT(*) AS caught\nFROM catches k\nJOIN fish_species s ON s.species_id = k.species_id\nGROUP BY s.name\nORDER BY longest_cm DESC;', chart: { type: 'bar', x: 0, y: 1, title: 'Longest catch of each species', unit: ' cm' } },
    { label: 'Cheapest RAV4 Hybrids for sale', sql: "SELECT l.model_year, l.km, l.price, l.city\nFROM listings l\nJOIN cars c ON c.car_id = l.car_id\nWHERE c.model = 'RAV4 Hybrid' AND l.sold_on IS NULL\nORDER BY l.price\nLIMIT 5;" },
    { label: 'Late loans by month', sql: "SELECT month_end,\n       ROUND(100.0 * SUM(CASE WHEN days_past_due >= 30 THEN balance ELSE 0 END)\n             / SUM(balance), 2) AS pct_30_days_late\nFROM monthly_status\nWHERE month_end >= '2025-01-01'\nGROUP BY month_end\nORDER BY month_end;", chart: { type: 'line', x: 0, y: 1, title: 'Share of the loan and lease balance that is 30 or more days past due', unit: '%' } }
  ];

  // Draws a result as a chart in `slot`. Returns false when the rows do not suit the chart.
  function drawChart(slot, spec, res, note) {
    return !!slot && !!res && CHART.render(slot, Object.assign({}, spec, { columns: res.columns, rows: res.values, note }));
  }

  const niceDate = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : d; };

  function renderStart() {
    const one = q => refDb.exec(q)[0].values[0];
    const rows = name => TABLES.find(t => t.name === name).rows;
    const [games, lastGame, wins] = one("SELECT COUNT(*), MAX(game_date), SUM(result = 'W') FROM games");
    const done = solvedCount();
    const nextLesson = LESSONS.find(l => l.exercises.some(e => !store.done[e.id]));
    const cta = !done ? '<a class="btn go big" href="#select">Start lesson 1</a>'
      : nextLesson ? '<a class="btn go big" href="#' + nextLesson.id + '">Carry on: ' + esc(nextLesson.title) + '</a>'
        : '<a class="btn go big" href="#playground">Everything solved. Open the playground</a>';

    let route = '', group = null;
    LESSONS.forEach((lesson, i) => {
      if (lesson.group !== group) { if (group) route += '</ol>'; group = lesson.group; route += '<h3 class="route-group">' + esc(group) + '</h3><ol class="route" start="' + (i + 1) + '">'; }
      const d = lesson.exercises.filter(e => store.done[e.id]).length, t = lesson.exercises.length;
      route += '<li class="' + (d === t ? 'complete' : '') + '"><span class="route-n" aria-hidden="true">' + (i + 1) + '</span><a href="#' + lesson.id + '">' + esc(lesson.title) + '</a><span class="route-blurb">' + esc(lesson.blurb) + '</span><span class="route-count">' + d + '/' + t + '</span></li>';
    });
    route += '</ol>';

    main.innerHTML = '<article class="start">' +
      '<header class="hero"><p class="eyebrow">SQL from the first SELECT to the analyst interview</p>' +
      '<h1 tabindex="-1">Learn SQL on parks, box scores and Toyotas</h1>' +
      '<p class="lede">' + LESSONS.length + ' short lessons and ' + EXERCISES.length + ' exercises that run in your browser, written for someone who has never typed a query. You learn on Ontario parks, this season\'s Raptors games and a lot full of Toyotas and Lexuses, then use each idea on the car loans and leases a business or risk analyst works with. Every answer is checked as you go.</p>' +
      '<div class="hero-actions">' + cta + '<a class="btn big" href="#tableau-guide">Tableau guide</a><a class="btn big" href="#cheat-sheet">Interview cheat sheet</a></div></header>' +

      '<section class="try"><h2 class="section-title">Try a query</h2><p>This is a live database. Pick an example or change the query, then press Run.</p>' +
      '<div class="chips" role="group" aria-label="Example queries">' + SAMPLES.map((s, i) => '<button type="button" class="chip" data-sample="' + i + '" id="sample-' + i + '">' + esc(s.label) + '</button>').join('') + '</div>' +
      '<label class="sr-only" for="sql-try">Example query</label><textarea class="sql" id="sql-try" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off">' + esc(SAMPLES[0].sql) + '</textarea>' +
      '<div class="ex-actions"><button type="button" class="btn go" data-act="try-run" id="run-try">Run</button></div><div class="ex-out" id="out-try" aria-live="polite"></div></section>' +

      '<section><h2 class="section-title">What you will query</h2><div class="data-cards">' +
      '<div class="data-card g-outdoors"><h3>Ontario parks, camping and fishing</h3><p>' + rows('parks') + ' real provincial parks with the year each was established and its area. A made-up camping club supplies ' + rows('campers') + ' members, ' + rows('reservations') + ' trips and a catch log of ' + rows('catches') + ' fish across ' + rows('fish_species') + ' real species.</p></div>' +
      '<div class="data-card g-raptors"><h3>Toronto Raptors ' + esc(DATA.raptors.season) + '</h3><p>Real box scores for all ' + games + ' games through ' + esc(niceDate(lastGame)) + ' (' + wins + ' wins, ' + (games - wins) + ' losses) and the current roster of ' + rows('players') + '. That is ' + rows('box_scores') + ' player lines to add up yourself.</p></div>' +
      '<div class="data-card g-cars"><h3>Toyota and Lexus</h3><p>' + rows('cars') + ' real models with powertrain, horsepower and where they are built, plus ' + rows('listings') + ' made-up used car ads from Toronto to Thunder Bay.</p></div>' +
      '<div class="data-card g-finance"><h3>Car loans and leases</h3><p>A made-up lender\'s book: ' + rows('applications') + ' credit applications, ' + rows('contracts') + ' loans and leases, ' + rows('payments').toLocaleString('en-CA') + ' monthly payments and a snapshot of every account at each month end. Built for practising approval rates, late payments and losses.</p></div>' +
      '</div><p class="source">Raptors data is from ESPN, fetched ' + esc(niceDate(DATA.raptors.fetched)) + '. Park years and areas are from Wikipedia. Car horsepower and seat counts are approximate, so check a spec sheet before quoting them. The campers, trips, catches and car ads are invented so there is something to join and count. So is everything in the loans and leases: the lender, its dealers and its customers do not exist, and its late-payment and loss rates are set far higher than a real lender\'s so the exercises have something to find.</p></section>' +

      '<section><h2 class="section-title">How it works</h2><ol class="steps">' +
      '<li><strong>Read the short lesson.</strong> Each one covers a single idea with an example you can copy.</li>' +
      '<li><strong>Write the query and run it.</strong> Your result is compared with the expected one. Hints, the expected result and the answer are one click away.</li>' +
      '<li><strong>Keep the tables beside you.</strong> The Tables button at the top docks every table next to the lesson, with its columns and sample rows. As you type, press <kbd>Tab</kbd> to take a suggested keyword, table or column name.</li>' +
      '<li><strong>Do the "On the job" exercises.</strong> Every lesson ends with the same idea on loan and lease data, the kind of tables an analyst at a lender queries.</li>' +
      '</ol><p class="source">Progress and drafts are saved in this browser only. The database runs on SQLite; where PostgreSQL, SQL Server or MySQL differ, the lesson says so.</p></section>' +

      '<section><h2 class="section-title">A plan for an analyst interview</h2><ol class="steps">' +
      '<li><strong>Lessons 1 to 9, in order.</strong> SELECT, filters, sorting, NULLs, grouping and joins. Try every exercise before you open the answer. Nothing later works without these.</li>' +
      '<li><strong>Lessons 10 to 17.</strong> CASE, subqueries, CTEs and window functions. Reporting queries are built from these, and interviews test them.</li>' +
      '<li><strong>Lessons 18 to 22, the analyst track.</strong> Checking data before you trust it, portfolio reports, late payments and roll rates, losses by vintage, and shaping data for Tableau.</li>' +
      '<li><strong>Then the reference pages.</strong> Read the <a href="#tableau-guide">Tableau guide</a>, the <a href="#glossary">finance glossary</a> and the <a href="#cheat-sheet">cheat sheet</a>. Practise saying out loud what one row of your result stands for, what you filtered and why.</li>' +
      '</ol><p class="source">No site can tell you what one company will ask. This plan covers what analyst interviews commonly test: joins, grouping, CASE, window functions and explaining your result in plain words.</p></section>' +

      '<section><h2 class="section-title">The route</h2>' + route + '</section></article>';
    grow(byId('sql-try'));
    runTry();
    openTables([]);
  }

  function renderPlayground() {
    main.innerHTML = '<article class="lesson"><header class="lesson-head"><p class="eyebrow">Reference</p><h1 tabindex="-1">Playground</h1></header>' +
      '<div class="prose"><p>Run anything you like against the practice database. You can write several statements separated by semicolons. Changes you make here (INSERT, UPDATE, DELETE, CREATE) stay until you reset the database.</p>' +
      '<p>When a result has a label column and a number column, a button offers to draw it as a chart.</p></div>' +
      '<label class="sr-only" for="sql-play">Playground SQL</label><textarea class="sql tall" id="sql-play" rows="8" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" placeholder="SELECT * FROM parks;">' + esc(store.play) + '</textarea>' +
      '<div class="ex-actions"><button type="button" class="btn go" data-act="play-run" id="run-play">Run</button><button type="button" class="btn" data-act="play-reset" id="reset-play">Reset database</button></div>' +
      '<div class="ex-out" id="out-play" aria-live="polite"></div></article>';
    grow(byId('sql-play'));
    openTables([]);
  }

  const qaHTML = list => '<dl class="qa">' + list.map(q => '<div><dt>' + esc(q[0]) + '</dt><dd>' + esc(q[1]) + '</dd></div>').join('') + '</dl>';

  function renderCheatSheet() {
    main.innerHTML = '<article class="lesson"><header class="lesson-head"><p class="eyebrow">Reference</p><h1 tabindex="-1">Interview cheat sheet</h1></header>' +
      '<div class="prose"><p>Read this the night before. The first half of most SQL interviews is questions in words. The second half is writing queries like the ones in <a href="#classics">lesson 17</a>.</p></div>' +
      CHEATSHEET.map(sec => '<section class="sheet"><h2 class="section-title">' + esc(sec.title) + '</h2>' +
        (sec.html ? '<div class="prose">' + sec.html + '</div>' : '') + (sec.qa ? qaHTML(sec.qa) : '') + '</section>').join('') +
      '<nav class="pager" aria-label="Pages"><a class="btn" href="#classics">Back: Classic interview questions</a><a class="btn go" href="#tableau-guide">Next: Tableau guide</a></nav></article>';
    openTables([]);
  }

  function renderTableauGuide() {
    const T = JOB.TABLEAU;
    main.innerHTML = '<article class="lesson"><header class="lesson-head"><p class="eyebrow">Reference</p><h1 tabindex="-1">Tableau guide</h1></header>' +
      '<div class="prose">' + T.intro + '</div>' +
      '<section class="sheet"><h2 class="section-title">Dimensions, measures and the query behind a chart</h2><div class="prose">' + T.ideas + '</div>' +
      T.examples.map((ex, i) => '<div class="shelf"><p class="shelf-title"><span class="extra-label">In Tableau</span>' + esc(ex.title) + '</p>' +
        '<p class="extra-label">The same thing in SQL</p><pre class="code">' + esc(ex.sql) + '</pre><div id="viz-tab-' + i + '"></div>' +
        '<details class="rows"><summary>Show the rows behind the chart</summary><div id="rows-tab-' + i + '"></div></details></div>').join('') + '</section>' +
      '<section class="sheet"><h2 class="section-title">Tableau to SQL</h2><div class="scroll"><table class="ref"><tr><th scope="col">In Tableau</th><th scope="col">In SQL</th></tr>' +
      T.map.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table></div></section>' +
      T.sections.map(sec => '<section class="sheet"><h2 class="section-title">' + esc(sec.title) + '</h2><div class="prose">' + sec.html + '</div></section>').join('') +
      '<section class="sheet"><h2 class="section-title">Questions you may be asked</h2>' + qaHTML(T.qa) + '</section>' +
      '<p class="source">This guide is a study aid written for this site, not Tableau documentation. Menu names and some behaviour differ between Tableau versions, so check anything you plan to rely on in the version you use.</p>' +
      '<nav class="pager" aria-label="Pages"><a class="btn" href="#tableau">Back: SQL for Tableau</a><a class="btn go" href="#glossary">Next: Finance glossary</a></nav></article>';
    T.examples.forEach((ex, i) => {
      try {
        const res = runStatements(refDb, ex.sql).results[0];
        drawChart(byId('viz-tab-' + i), ex.chart, res);
        byId('rows-tab-' + i).innerHTML = tableHTML(res, { limit: 12 });
      } catch (err) { byId('viz-tab-' + i).innerHTML = errorHTML(err); }
    });
    openTables(['contracts', 'dealers', 'monthly_status']);
  }

  function renderGlossary() {
    const practise = id => {
      const i = LESSONS.findIndex(l => l.id === id);
      return i < 0 ? '' : ' <a class="gloss-link" href="#' + id + '">Practise in lesson ' + (i + 1) + '</a>';
    };
    main.innerHTML = '<article class="lesson"><header class="lesson-head"><p class="eyebrow">Reference</p><h1 tabindex="-1">Finance glossary</h1></header>' +
      '<div class="prose"><p>The words a business or risk analyst at a car lender hears every day, in plain English. Each company defines some of them in its own way, so when a number matters, ask how the term is defined where you work.</p></div>' +
      JOB.GLOSSARY.map(sec => '<section class="sheet"><h2 class="section-title">' + esc(sec.title) + '</h2><dl class="qa">' +
        sec.terms.map(t => '<div><dt>' + esc(t[0]) + '</dt><dd>' + t[1] + (t[2] ? practise(t[2]) : '') + '</dd></div>').join('') + '</dl></section>').join('') +
      '<p class="source">Written as a study aid. It is general knowledge about car lending, not any one company\'s definitions.</p>' +
      '<nav class="pager" aria-label="Pages"><a class="btn" href="#tableau-guide">Back: Tableau guide</a><a class="btn go" href="#playground">Open the playground</a></nav></article>';
    openTables([]);
  }

  function render(keepScroll) {
    const route = currentRoute();
    document.body.classList.remove('show-nav');
    if (COMPLETE) COMPLETE.close();
    renderNav();
    renderProgress();
    if (!SQL) return;
    if (route === 'start') renderStart();
    else if (route === 'playground') renderPlayground();
    else if (route === 'cheat-sheet') renderCheatSheet();
    else if (route === 'tableau-guide') renderTableauGuide();
    else if (route === 'glossary') renderGlossary();
    else renderLesson(LESSONS.find(l => l.id === route));
    if (!keepScroll) window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ actions
  function grow(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 84), 420) + 'px';
  }

  function runExercise(ex) {
    const out = byId('out-' + ex.id);
    const sql = byId('sql-' + ex.id).value.trim();
    if (!sql) { out.innerHTML = statusHTML('warn', 'Nothing to run yet', 'Write a query in the box first.'); return; }
    let got, want;
    try { want = expectedFor(ex); got = runForExercise(ex, sql); }
    catch (err) { out.innerHTML = errorHTML(err); return; }
    if (got.checkError) {
      out.innerHTML = statusHTML('warn', 'Not yet', 'Your statement ran, but the check query that follows it failed: ' + esc(got.checkError) + '. Open "Expected result" to see the check query.');
      return;
    }
    const verdict = compare(got.res, want, !!ex.ordered, ex);
    const shown = got.res ? (ex.check ? '<p class="out-label">After your statement, the check query returns:</p>' : '') + tableHTML(got.res) : '';

    if (!verdict.ok) {
      out.innerHTML = statusHTML('warn', 'Not yet', esc(verdict.why)) + shown;
      return;
    }
    const first = !store.done[ex.id];
    store.done[ex.id] = true;
    saveStore();
    byId('ex-' + ex.id).classList.add('solved');
    byId('state-' + ex.id).textContent = 'Solved';
    if (first) { renderNav(); renderProgress(); }

    const lesson = ex.lesson;
    const nextEx = lesson.exercises.find(e => !store.done[e.id]);
    const nextLesson = LESSONS[LESSONS.indexOf(lesson) + 1];
    let follow;
    if (nextEx) follow = '<button type="button" class="btn small" data-act="goto" data-target="' + nextEx.id + '">Go to exercise ' + nextEx.n + '</button>';
    else if (nextLesson) follow = 'Lesson complete. <a class="btn small" href="#' + nextLesson.id + '">Next: ' + esc(nextLesson.title) + '</a>';
    else follow = 'That was the last lesson. <a class="btn small" href="#tableau-guide">Read the Tableau guide</a>';
    out.innerHTML = statusHTML('good', 'Correct', follow) + (ex.chart ? '<div id="viz-' + ex.id + '"></div>' : '') + shown;
    if (ex.chart) drawChart(byId('viz-' + ex.id), ex.chart, got.res, 'Your result as a chart, the way Tableau would draw these rows.');
  }

  function toggleExtra(ex, kind) {
    const box = byId('extra-' + ex.id);
    const buttons = ['hint', 'expected', 'answer'].map(k => byId(k + '-' + ex.id));
    const wasOpen = !box.hidden && box.dataset.kind === kind;
    buttons.forEach(b => b.setAttribute('aria-expanded', 'false'));
    if (wasOpen) { box.hidden = true; box.innerHTML = ''; return; }
    let html = '';
    if (kind === 'hint') html = '<p class="extra-label">Hint</p><p>' + esc(ex.hint) + '</p>';
    else if (kind === 'answer') {
      html = '<p class="extra-label">One way to write it</p><pre class="code">' + esc(pretty(ex.solution)) + '</pre>' +
        '<button type="button" class="btn small" data-act="use-answer" id="use-' + ex.id + '">Put it in the editor</button>';
    } else {
      try {
        const want = expectedFor(ex);
        html = '<p class="extra-label">Expected result</p>' +
          (ex.check ? '<p>After your statement runs, this check query is run and compared:</p><pre class="code">' + esc(pretty(ex.check)) + '</pre>' : '') +
          tableHTML(want, { limit: 8 });
      } catch (err) { html = errorHTML(err); }
    }
    box.innerHTML = html;
    box.dataset.kind = kind;
    box.hidden = false;
    byId(kind + '-' + ex.id).setAttribute('aria-expanded', 'true');
  }

  function runTry() {
    const out = byId('out-try');
    const sql = byId('sql-try').value.trim();
    if (!sql) { out.innerHTML = statusHTML('warn', 'Nothing to run yet', 'Pick an example above or write a query.'); return; }
    const db = freshDb();
    try {
      const r = runStatements(db, sql);
      const res = r.results[r.results.length - 1];
      out.innerHTML = res ? '<div id="viz-try"></div>' + tableHTML(res) : statusHTML('good', 'Done', esc(r.notes.join(' ')));
      // An untouched example is drawn as a chart too.
      const sample = SAMPLES.find(s => s.sql.trim() === sql);
      if (sample && sample.chart) drawChart(byId('viz-try'), sample.chart, res);
    } catch (err) { out.innerHTML = errorHTML(err); }
    finally { db.close(); }
  }

  let playResult = null; // the last result set, kept for the chart button
  function runPlayground() {
    const out = byId('out-play');
    const sql = byId('sql-play').value.trim();
    if (!sql) { out.innerHTML = statusHTML('warn', 'Nothing to run yet', 'Write a query in the box first.'); return; }
    if (!playDb) playDb = freshDb();
    playResult = null;
    try {
      const r = runStatements(playDb, sql);
      let html = r.notes.length ? statusHTML('good', 'Done', esc(r.notes.join(' '))) : '';
      html += r.results.slice(0, -1).map(res => tableHTML(res)).join('');
      if (r.results.length) {
        playResult = r.results[r.results.length - 1];
        if (CHART.suggest(playResult)) html += '<div class="chart-bar"><button type="button" class="btn small" data-act="play-chart" id="chart-play" aria-expanded="false">Show as a chart</button></div><div id="viz-play" hidden></div>';
        html += tableHTML(playResult);
      }
      out.innerHTML = html || statusHTML('good', 'Done', 'The statement ran and returned nothing.');
    } catch (err) { out.innerHTML = errorHTML(err); }
  }

  function togglePlayChart(button) {
    const slot = byId('viz-play');
    const show = slot.hidden;
    slot.hidden = !show;
    if (show) {
      const spec = playResult && CHART.suggest(playResult);
      if (!spec || !drawChart(slot, spec, playResult, 'Drawn from the result below.')) { slot.hidden = true; return; }
    } else slot.textContent = '';
    button.setAttribute('aria-expanded', String(show));
    button.textContent = show ? 'Hide the chart' : 'Show as a chart';
  }

  function resetPlayground() {
    if (playDb) { try { playDb.close(); } catch (e) { /* ignore */ } }
    playDb = freshDb();
    playResult = null;
    byId('out-play').innerHTML = statusHTML('good', 'Database reset', 'Every table is back to how it started.');
  }

  main.addEventListener('click', event => {
    const sample = event.target.closest('[data-sample]');
    if (sample) {
      const ta = byId('sql-try');
      ta.value = SAMPLES[+sample.dataset.sample].sql;
      grow(ta);
      runTry();
      return;
    }
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'try-run') return runTry();
    if (act === 'play-run') return runPlayground();
    if (act === 'play-reset') return resetPlayground();
    if (act === 'play-chart') return togglePlayChart(button);
    if (act === 'goto') {
      const target = byId('ex-' + button.dataset.target);
      if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); const ta = byId('sql-' + button.dataset.target); if (ta) ta.focus({ preventScroll: true }); }
      return;
    }
    const card = button.closest('[data-ex]');
    const ex = card && exerciseById(card.dataset.ex);
    if (!ex) return;
    if (act === 'run') runExercise(ex);
    else if (act === 'hint' || act === 'expected' || act === 'answer') toggleExtra(ex, act);
    else if (act === 'use-answer') {
      const ta = byId('sql-' + ex.id);
      ta.value = pretty(ex.solution);
      store.drafts[ex.id] = ta.value;
      saveStore();
      grow(ta);
      ta.focus();
    }
  });

  main.addEventListener('input', event => {
    const ta = event.target;
    if (!(ta instanceof HTMLTextAreaElement)) return;
    grow(ta);
    if (ta.id === 'sql-play') store.play = ta.value;
    else if (ta.id.startsWith('sql-') && ta.id !== 'sql-try') store.drafts[ta.id.slice(4)] = ta.value;
    else return;
    saveStore();
  });

  main.addEventListener('keydown', event => {
    const ta = event.target;
    if (!(ta instanceof HTMLTextAreaElement)) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (ta.id === 'sql-try') runTry();
      else if (ta.id === 'sql-play') runPlayground();
      else { const ex = exerciseById(ta.id.slice(4)); if (ex) runExercise(ex); }
    }
  });

  nav.addEventListener('click', event => {
    if (event.target.closest('#toggle-complete')) {
      store.prefs.complete = !completeOn();
      saveStore();
      if (COMPLETE) COMPLETE.close();
      renderNav();
      byId('toggle-complete').focus();
      return;
    }
    const reset = event.target.closest('#reset-progress');
    if (!reset) return;
    if (reset.dataset.armed) {
      store.done = {}; store.drafts = {}; store.play = '';
      saveStore();
      render();
    } else {
      reset.dataset.armed = '1';
      reset.textContent = 'Click again to clear everything';
      setTimeout(() => { if (reset.isConnected) { delete reset.dataset.armed; reset.textContent = 'Reset my progress'; } }, 4000);
    }
  });

  schema.addEventListener('click', event => {
    const rows = event.target.closest('[data-rows]');
    if (rows) return toggleRows(rows);
    if (event.target.closest('#hide-tables')) { setTables(false); byId('toggle-tables').focus(); return; }
    // Remember which tables the reader opened or closed by hand.
    const summary = event.target.closest('summary');
    const details = summary && summary.parentElement;
    if (details && details.dataset.table) {
      if (details.open) keptOpen.delete(details.dataset.table); else keptOpen.add(details.dataset.table);
    }
  });

  byId('toggle-tables').addEventListener('click', () => setTables(!tablesOpen()));

  // The lesson list is a drawer when there is no room for it beside the lesson.
  document.addEventListener('click', event => {
    if (event.target.closest('#open-nav')) { document.body.classList.toggle('show-nav'); return; }
    if (event.target.id === 'scrim') document.body.classList.remove('show-nav');
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') document.body.classList.remove('show-nav'); });

  window.addEventListener('hashchange', () => {
    render();
    const h1 = main.querySelector('h1');
    if (h1) h1.focus({ preventScroll: true });
  });

  // ------------------------------------------------------------------ start up
  function fail(message) {
    main.innerHTML = '<article class="lesson"><h1>The practice database did not load</h1><p>' + esc(message) + '</p><p>Reload the page to try again.</p></article>';
  }

  loadStore();
  applyTables();
  renderNav();
  renderProgress();
  if (COMPLETE) COMPLETE.init({ root: main, tables: () => TABLES, prefer: () => pageTables, enabled: completeOn });
  if (typeof window.initSqlJs !== 'function') {
    fail('The SQL engine did not load. It is a separate file, so this is usually a dropped or blocked connection.');
  } else {
    window.initSqlJs().then(module => {
      SQL = module;
      const built = DATA.buildDatabase(SQL);
      baseBytes = built.export();
      built.close();
      refDb = freshDb();
      buildSchema();
      render(true);
      applyTables();
    }).catch(err => fail(String((err && err.message) || err)));
  }

  // Handy in the console, and used by automated checks.
  window.BackcountrySQL = { pretty, compare, lessons: LESSONS, exercises: EXERCISES, tables: TABLES };
})();
