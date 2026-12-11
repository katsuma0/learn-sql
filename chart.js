// Backcountry SQL: small SVG bar and line charts drawn from a query result. No dependencies.
//   render(container, spec)  draws the chart and returns true, or returns false when the rows do not fit the spec
//   suggest(result)          proposes a spec for any result set, or null when a table is the better view
// spec: { type: 'bar' | 'line', columns, rows, x, y, series, title, unit, xLabel, step, note }
//   x, y and series are column positions. unit '$' goes in front of numbers; any other unit goes after.
//   step: true draws a line that stays flat until the next value, which suits running counts.
// Colours are the CSS variables --viz-1 to --viz-4, given to series in name order so a series keeps
// its colour whatever order the rows arrive in.
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const MAX_BARS = 20;
  const MAX_SERIES = 4;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FONT = '12px Barlow, "Segoe UI", system-ui, sans-serif';

  function svgEl(name, attrs, parent, text) {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function htmlEl(name, cls, text, parent) {
    const node = document.createElement(name);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  // ------------------------------------------------------------------ text and numbers
  let ruler = null;
  function measure(text, weight) {
    if (ruler === null) {
      try { ruler = document.createElement('canvas').getContext('2d'); } catch (e) { ruler = false; }
    }
    if (!ruler) return String(text).length * 6.8;
    ruler.font = (weight || 500) + ' ' + FONT;
    return ruler.measureText(String(text)).width;
  }
  function fit(text, width, weight) {
    text = String(text);
    if (measure(text, weight) <= width) return text;
    let cut = text.length - 1;
    while (cut > 1 && measure(text.slice(0, cut) + '…', weight) > width) cut--;
    return text.slice(0, cut) + '…';
  }

  const withUnit = (text, negative, unit) => (negative ? '−' : '') + (unit === '$' ? '$' : '') + text + (unit && unit !== '$' ? unit : '');
  const short = x => String(parseFloat(x.toPrecision(3)));
  function compact(v, unit) {
    const a = Math.abs(v);
    let text;
    if (a >= 1e9) text = short(a / 1e9) + 'B';
    else if (a >= 1e6) text = short(a / 1e6) + 'M';
    else if (a >= 1e4) text = short(a / 1e3) + 'K';
    else text = a.toLocaleString('en-CA', { maximumFractionDigits: a < 100 ? 2 : 1 });
    return withUnit(text, v < 0, unit);
  }
  function full(v, unit) {
    return withUnit(Math.abs(v).toLocaleString('en-CA', { maximumFractionDigits: 2 }), v < 0, unit);
  }

  function niceTicks(lo, hi, count, wholeNumbers) {
    if (hi === lo) hi = lo + 1;
    const rough = (hi - lo) / Math.max(1, count);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    let step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    if (wholeNumbers && step < 1) step = 1;
    const first = Math.floor(lo / step) * step, last = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = first; v <= last + step / 2; v += step) ticks.push(parseFloat(v.toPrecision(12)));
    return ticks;
  }

  const labelText = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(parseFloat(v.toFixed(6))) : String(v);
  function dateKind(v) {
    if (typeof v !== 'string') return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'day';
    if (/^\d{4}-\d{2}$/.test(v)) return 'month';
    if (/^(19|20)\d{2}$/.test(v)) return 'year';
    return null;
  }
  function longDate(v, kind) {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(v);
    if (!m || kind === 'year') return String(v);
    const month = MONTHS[+m[2] - 1] || m[2];
    return kind === 'day' ? month + ' ' + (+m[3]) + ', ' + m[1] : month + ' ' + m[1];
  }

  // ------------------------------------------------------------------ rows to chart data
  function prepare(spec) {
    const rows = spec.rows || [];
    const width = (spec.columns || []).length;
    const xi = spec.x, yi = spec.y, si = spec.series;
    const wanted = [xi, yi].concat(si === undefined ? [] : [si]);
    if (wanted.some(i => !(i >= 0 && i < width))) return null;
    const usable = rows.filter(r => r[yi] !== null && r[xi] !== null);
    if (!usable.length || usable.some(r => typeof r[yi] !== 'number' || !isFinite(r[yi]))) return null;
    const base = { unit: spec.unit || '', skipped: rows.length - usable.length };

    if (spec.type === 'bar') {
      if (usable.length > MAX_BARS) return null;
      return Object.assign(base, { type: 'bar', items: usable.map(r => ({ label: labelText(r[xi]), value: r[yi] })) });
    }

    const numericX = usable.every(r => typeof r[xi] === 'number');
    const kinds = new Set(usable.map(r => dateKind(r[xi])));
    const kind = !numericX && kinds.size === 1 ? [...kinds][0] : null;
    const xs = [...new Set(usable.map(r => r[xi]))];
    if (numericX) xs.sort((a, b) => a - b); else if (kind) xs.sort();
    const names = si === undefined ? [''] : [...new Set(usable.map(r => labelText(r[si])))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (names.length > MAX_SERIES || xs.length < 2) return null;
    const position = new Map(xs.map((x, i) => [x, i]));
    const series = names.map((name, k) => ({ name, slot: k + 1, points: [] }));
    usable.forEach(r => {
      const s = series[si === undefined ? 0 : names.indexOf(labelText(r[si]))];
      s.points.push({ i: position.get(r[xi]), y: r[yi] });
    });
    series.forEach(s => s.points.sort((a, b) => a.i - b.i));
    // Two values for one series at the same x cannot be a line.
    if (series.some(s => s.points.some((p, k) => k > 0 && p.i === s.points[k - 1].i))) return null;
    return Object.assign(base, { type: 'line', xs, numericX, kind, series, xLabel: spec.xLabel || '', step: !!spec.step });
  }

  // ------------------------------------------------------------------ hover, tap and keyboard
  // `stops` is how many values can be pointed at. nearest(x, y) maps a pointer position to a stop (or -1).
  // show(i) draws the highlight and returns what the tooltip should say and where it should sit.
  function interact(plot, svg, stops, nearest, show, hide) {
    const tip = htmlEl('div', 'viz-tip', null, plot);
    tip.hidden = true;
    const live = htmlEl('p', 'sr-only', null, plot);
    live.setAttribute('aria-live', 'polite');
    let current = -1;

    function open(i, speak) {
      current = i;
      const info = show(i);
      tip.textContent = '';
      htmlEl('div', 'viz-tip-head', info.head, tip);
      info.rows.forEach(r => {
        const row = htmlEl('div', 'viz-tip-row', null, tip);
        if (r.slot) htmlEl('span', 'viz-swatch', null, row).style.background = 'var(--viz-' + r.slot + ')';
        if (r.name) htmlEl('span', 'viz-tip-name', r.name, row);
        htmlEl('span', 'viz-tip-value', r.value, row);
      });
      tip.hidden = false;
      const w = tip.offsetWidth, h = tip.offsetHeight, W = plot.clientWidth, H = plot.clientHeight;
      let left = info.x + 12;
      if (left + w > W) left = (info.flip === undefined ? info.x : info.flip) - 12 - w;
      tip.style.left = Math.max(0, Math.min(left, W - w)) + 'px';
      tip.style.top = Math.max(0, Math.min(info.y - h / 2, H - h)) + 'px';
      if (speak) live.textContent = info.head + ': ' + info.rows.map(r => (r.name ? r.name + ' ' : '') + r.value).join(', ');
    }
    function close() {
      if (current < 0) return;
      current = -1;
      hide();
      tip.hidden = true;
    }
    function point(event) {
      const box = svg.getBoundingClientRect();
      const i = nearest(event.clientX - box.left, event.clientY - box.top);
      if (i < 0) close(); else if (i !== current) open(i, false);
    }
    svg.addEventListener('pointermove', point);
    svg.addEventListener('pointerdown', point);
    svg.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') close(); });
    plot.onblur = close;
    plot.onkeydown = event => {
      const key = event.key;
      let i;
      if (key === 'ArrowRight' || key === 'ArrowDown') i = current < 0 ? 0 : Math.min(stops - 1, current + 1);
      else if (key === 'ArrowLeft' || key === 'ArrowUp') i = current < 0 ? stops - 1 : Math.max(0, current - 1);
      else if (key === 'Home') i = 0;
      else if (key === 'End') i = stops - 1;
      else if (key === 'Escape') { close(); return; }
      else return;
      event.preventDefault();
      open(i, true);
    };
  }

  // ------------------------------------------------------------------ bars
  // Horizontal bars: thin, square at the baseline, rounded at the data end, the value written at the tip.
  function barPath(from, to, y, h) {
    const dir = to >= from ? 1 : -1;
    const r = Math.min(4, h / 2, Math.abs(to - from));
    return 'M' + from + ',' + y + 'H' + (to - dir * r) + 'Q' + to + ',' + y + ' ' + to + ',' + (y + r) +
      'V' + (y + h - r) + 'Q' + to + ',' + (y + h) + ' ' + (to - dir * r) + ',' + (y + h) + 'H' + from + 'Z';
  }

  function drawBars(plot, data, W) {
    const ROW = 30, THICK = 16, PAD = 2;
    const H = PAD * 2 + ROW * data.items.length;
    const svg = svgEl('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' }, plot);
    const values = data.items.map(d => d.value);
    const texts = values.map(v => compact(v, data.unit));
    const valueW = Math.ceil(Math.max(...texts.map(t => measure(t, 600)))) + 12;
    const labelW = Math.min(Math.ceil(Math.max(...data.items.map(d => measure(d.label, 500)))) + 14, Math.floor(W * 0.38));
    const min = Math.min(0, ...values), max = Math.max(0, ...values);
    const left = labelW + (min < 0 ? valueW : 0), right = Math.max(left + 20, W - valueW);
    const sx = v => left + (max === min ? 0 : (v - min) / (max - min)) * (right - left);
    const zero = sx(0);
    const groups = data.items.map((d, i) => {
      const y = PAD + i * ROW, mid = y + ROW / 2, end = sx(d.value);
      const g = svgEl('g', { class: 'viz-row' }, svg);
      svgEl('rect', { class: 'viz-band', x: 0, y, width: W, height: ROW }, g);
      svgEl('text', { class: 'viz-label', x: labelW - 10, y: mid, 'text-anchor': 'end', 'dominant-baseline': 'central' }, g, fit(d.label, labelW - 14, 500));
      if (Math.abs(end - zero) >= 0.5) svgEl('path', { class: 'viz-bar', d: barPath(zero, end, y + (ROW - THICK) / 2, THICK) }, g);
      svgEl('text', { class: 'viz-value', x: d.value < 0 ? end - 6 : end + 6, y: mid, 'text-anchor': d.value < 0 ? 'end' : 'start', 'dominant-baseline': 'central' }, g, texts[i]);
      return g;
    });
    svgEl('line', { class: 'viz-axis', x1: zero, x2: zero, y1: PAD, y2: H - PAD }, svg);

    interact(plot, svg, data.items.length,
      (x, y) => { const i = Math.floor((y - PAD) / ROW); return i >= 0 && i < data.items.length ? i : -1; },
      i => {
        groups.forEach((g, k) => g.classList.toggle('on', k === i));
        const d = data.items[i], end = sx(d.value);
        const after = d.value < 0 ? zero : end + measure(texts[i], 600);
        return { x: after, flip: Math.min(end, zero) + 12, y: PAD + i * ROW + ROW / 2, head: d.label, rows: [{ value: full(d.value, data.unit) }] };
      },
      () => groups.forEach(g => g.classList.remove('on')));
  }

  // ------------------------------------------------------------------ lines
  function drawLines(plot, data, W) {
    const H = W < 440 ? 220 : 260;
    const svg = svgEl('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true', focusable: 'false' }, plot);
    const all = [].concat(...data.series.map(s => s.points.map(p => p.y)));
    const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all), 4, all.every(Number.isInteger));
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const tickTexts = ticks.map(t => compact(t, data.unit));
    const many = data.series.length > 1;
    const ends = data.series.map(s => {
      const p = s.points[s.points.length - 1], value = compact(p.y, data.unit);
      return { s, p, value, width: measure(value, 500) + (many ? measure(s.name, 600) + 5 : 0) };
    });
    const m = {
      top: 14,
      right: Math.min(Math.ceil(Math.max(...ends.map(e => e.width))) + 18, Math.floor(W * 0.34)),
      bottom: data.xLabel ? 48 : 30,
      left: Math.ceil(Math.max(...tickTexts.map(t => measure(t, 400)))) + 12
    };
    const pw = Math.max(40, W - m.left - m.right), ph = H - m.top - m.bottom;
    const n = data.xs.length;
    const xv = i => data.numericX ? data.xs[i] : i;
    const xmin = xv(0), xmax = xv(n - 1);
    const px = v => m.left + (xmax === xmin ? 0.5 : (v - xmin) / (xmax - xmin)) * pw;
    const sx = i => px(xv(i));
    const sy = v => m.top + (1 - (v - y0) / (y1 - y0)) * ph;

    // Hairline grid with the value axis on the left.
    ticks.forEach((t, k) => {
      svgEl('line', { class: t === 0 ? 'viz-axis' : 'viz-grid', x1: m.left, x2: m.left + pw, y1: sy(t), y2: sy(t) }, svg);
      svgEl('text', { class: 'viz-tick', x: m.left - 8, y: sy(t), 'text-anchor': 'end', 'dominant-baseline': 'central' }, svg, tickTexts[k]);
    });

    // A handful of x labels, however many points there are.
    const room = Math.max(2, Math.min(7, Math.floor(pw / 72)));
    let marks;
    if (data.numericX) {
      marks = niceTicks(xmin, xmax, room, data.xs.every(Number.isInteger)).filter(t => t >= xmin && t <= xmax).map(t => ({ x: px(t), text: String(t) }));
    } else {
      // Evenly spaced, and for months a step people expect: every 2, 3, 4, 6 or 12.
      let step = Math.max(1, Math.ceil((n - 1) / Math.max(1, room - 1)));
      if (data.kind === 'day' || data.kind === 'month') step = [1, 2, 3, 4, 6, 12, 24, 36, 60].find(k => k >= step) || step;
      let picks = [];
      for (let i = 0; i < n; i += step) picks.push(i);
      if (picks.length < 2) picks = [0, n - 1];
      let lastYear = null;
      marks = picks.map(i => {
        const v = data.xs[i];
        let text = fit(labelText(v), 80, 400);
        if (data.kind === 'day' || data.kind === 'month') {
          const year = v.slice(0, 4);
          text = MONTHS[+v.slice(5, 7) - 1] + (year !== lastYear ? ' ' + year : '');
          lastYear = year;
        }
        return { x: sx(i), text };
      });
    }
    marks.forEach(t => {
      const half = measure(t.text, 400) / 2;
      const x = Math.max(half, Math.min(t.x, W - half));
      svgEl('text', { class: 'viz-tick', x, y: m.top + ph + 18, 'text-anchor': 'middle' }, svg, t.text);
    });
    if (data.xLabel) svgEl('text', { class: 'viz-tick', x: m.left + pw / 2, y: H - 6, 'text-anchor': 'middle' }, svg, data.xLabel);

    // 2px lines. A point marker on every value only when there are few of them.
    data.series.forEach(s => {
      const colour = 'var(--viz-' + s.slot + ')';
      const d = s.points.map((p, k) => {
        const x = sx(p.i).toFixed(1), y = sy(p.y).toFixed(1);
        return k === 0 ? 'M' + x + ',' + y : data.step ? 'H' + x + 'V' + y : 'L' + x + ',' + y;
      }).join('');
      if (s.points.length > 1) svgEl('path', { class: 'viz-line', d, style: 'stroke:' + colour }, svg);
      if (s.points.length <= 12) s.points.slice(0, -1).forEach(p => svgEl('circle', { class: 'viz-dot', cx: sx(p.i), cy: sy(p.y), r: 4, style: 'fill:' + colour }, svg));
    });

    // Each line ends in a dot and a label, nudged apart when two lines finish close together.
    const labelY = ends.map(e => sy(e.p.y));
    const order = ends.map((e, k) => k).sort((a, b) => labelY[a] - labelY[b]);
    for (let k = 1; k < order.length; k++) {
      const a = order[k - 1], b = order[k];
      if (Math.abs(sx(ends[a].p.i) - sx(ends[b].p.i)) < 90 && labelY[b] - labelY[a] < 15) labelY[b] = labelY[a] + 15;
    }
    ends.forEach((e, k) => {
      const x = sx(e.p.i);
      svgEl('circle', { class: 'viz-dot', cx: x, cy: sy(e.p.y), r: 4.5, style: 'fill:var(--viz-' + e.s.slot + ')' }, svg);
      // A line that stops before the right edge is labelled above its last point, clear of the lines that carry on.
      const early = x < m.left + pw - 24;
      const at = early ? { x: Math.max(m.left + e.width / 2, x), y: sy(e.p.y) - 14, 'text-anchor': 'middle' } : { x: x + 9, y: labelY[k] };
      const label = svgEl('text', Object.assign({ class: 'viz-end', 'dominant-baseline': 'central' }, at), svg);
      if (many) svgEl('tspan', { class: 'viz-end-name' }, label, fit(e.s.name, Math.max(24, W - x - 16 - measure(e.value, 500)), 600));
      svgEl('tspan', many ? { dx: 5 } : {}, label, e.value);
    });

    const hover = svgEl('g', { class: 'viz-hover' }, svg);
    interact(plot, svg, n,
      x => {
        if (x < m.left - 14 || x > m.left + pw + 14) return -1;
        let best = 0;
        for (let i = 1; i < n; i++) if (Math.abs(sx(i) - x) < Math.abs(sx(best) - x)) best = i;
        return best;
      },
      i => {
        hover.textContent = '';
        const x = sx(i);
        svgEl('line', { class: 'viz-cross', x1: x, x2: x, y1: m.top, y2: m.top + ph }, hover);
        const rows = [];
        data.series.forEach(s => {
          const p = s.points.find(q => q.i === i);
          if (!p) return;
          svgEl('circle', { class: 'viz-dot', cx: x, cy: sy(p.y), r: 5, style: 'fill:var(--viz-' + s.slot + ')' }, hover);
          rows.push({ slot: many ? s.slot : 0, name: many ? s.name : '', value: full(p.y, data.unit) });
        });
        const v = data.xs[i];
        const head = data.numericX ? (data.xLabel ? data.xLabel + ': ' : '') + labelText(v) : data.kind ? longDate(v, data.kind) : labelText(v);
        return { x, y: m.top + 26, head, rows };
      },
      () => { hover.textContent = ''; });
  }

  // ------------------------------------------------------------------ public
  function render(container, spec) {
    const data = prepare(spec);
    if (!data) return false;
    container.textContent = '';
    const figure = htmlEl('figure', 'viz', null, container);
    if (spec.title) htmlEl('figcaption', 'viz-title', spec.title, figure);
    if (data.type === 'line' && data.series.length > 1) {
      const legend = htmlEl('ul', 'viz-legend', null, figure);
      data.series.forEach(s => {
        const item = htmlEl('li', null, null, legend);
        htmlEl('span', 'viz-swatch', null, item).style.background = 'var(--viz-' + s.slot + ')';
        htmlEl('span', null, s.name, item);
      });
    }
    const plot = htmlEl('div', 'viz-plot', null, figure);
    plot.tabIndex = 0;
    plot.setAttribute('role', 'group');
    const count = data.type === 'bar' ? data.items.length + ' bars' : data.xs.length + ' points' + (data.series.length > 1 ? ' for each of ' + data.series.length + ' lines' : '');
    plot.setAttribute('aria-label', (spec.title ? spec.title + '. ' : '') + (data.type === 'bar' ? 'Bar' : 'Line') + ' chart, ' + count + '. Use the arrow keys to step through the values. The table below has the same numbers.');
    const notes = [];
    if (spec.note) notes.push(spec.note);
    if (data.skipped) notes.push(data.skipped + (data.skipped === 1 ? ' row with no value is' : ' rows with no value are') + ' not drawn.');
    notes.push('Hover, tap or use the arrow keys for exact values.');
    htmlEl('p', 'viz-note', notes.join(' '), figure);

    let drawn = 0;
    const draw = () => {
      const W = Math.max(260, Math.floor(plot.clientWidth) || 640);
      if (W === drawn) return;
      drawn = W;
      plot.textContent = '';
      (data.type === 'bar' ? drawBars : drawLines)(plot, data, W);
    };
    draw();
    if (typeof ResizeObserver === 'function') {
      const watcher = new ResizeObserver(() => { if (plot.isConnected) draw(); else watcher.disconnect(); });
      watcher.observe(plot);
    }
    return true;
  }

  // Picks a chart for an arbitrary result: a label column plus a number column. Dates make a line, names make bars.
  function suggest(res) {
    if (!res || !res.values || res.values.length < 2 || res.columns.length < 2 || res.truncated) return null;
    const rows = res.values;
    const cols = res.columns.map((name, i) => {
      const present = rows.map(r => r[i]).filter(v => v !== null);
      return {
        i, name,
        numeric: present.length > 0 && present.every(v => typeof v === 'number'),
        dates: present.length === rows.length && present.every(v => dateKind(v)),
        unique: new Set(present.map(labelText)).size === rows.length
      };
    });
    const label = cols.find(c => !c.numeric) || (cols[0].unique ? cols[0] : null);
    if (!label) return null;
    const measureCol = cols.find(c => c.numeric && c !== label);
    if (!measureCol) return null;
    const title = measureCol.name + ' by ' + label.name;
    if (label.dates && rows.length >= 3) {
      if (label.unique) return { type: 'line', x: label.i, y: measureCol.i, title };
      const split = cols.find(c => c !== label && !c.numeric && new Set(rows.map(r => labelText(r[c.i]))).size <= MAX_SERIES &&
        new Set(rows.map(r => labelText(r[label.i]) + '\u0001' + labelText(r[c.i]))).size === rows.length);
      return split ? { type: 'line', x: label.i, y: measureCol.i, series: split.i, title: title + ', split by ' + split.name } : null;
    }
    if (label.unique && rows.length <= MAX_BARS) return { type: 'bar', x: label.i, y: measureCol.i, title };
    return null;
  }

  root.BackcountryChart = { render, suggest };
})(typeof window !== 'undefined' ? window : globalThis);
