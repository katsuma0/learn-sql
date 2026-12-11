#!/usr/bin/env node
/*
 * Builds the copy of the site that is published as a hosted page.
 *
 * The repository copy carries its SQL engine and its fonts as files, so it works offline and
 * straight from index.html. The hosted copy leaves those third-party files out and loads the
 * same things from public CDNs instead:
 *
 *   - the SQL engine from jsDelivr, with unpkg as a backup. Both are pinned to one release and
 *     checked against the hash of vendor/sql-asm.js, so the browser runs the same bytes.
 *   - the fonts from Google Fonts.
 *
 * Everything else is copied unchanged.
 *
 *   node tools/build-artifact.js             writes ./artifact-build
 *   node tools/build-artifact.js <folder>    writes somewhere else
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'artifact-build'));

// This must name the release that vendor/sql-asm.js was copied from. If the two ever disagree,
// the hash check fails in the browser and the page says that the engine did not load.
const ENGINE_FILE = 'sql.js@1.17.0/dist/sql-asm-memory-growth.js';
const ENGINE_CDNS = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'];

const FONTS_URL = 'https://fonts.googleapis.com/css2'
  + '?family=Barlow:ital,wght@0,400;0,500;0,600;1,400'
  + '&family=Barlow+Condensed:wght@500;600;700'
  + '&family=IBM+Plex+Mono:wght@400;500'
  + '&display=swap';

const COPIED = ['app.js', 'chart.js', 'complete.js', 'data.js', 'finance-data.js', 'job-track.js', 'lessons.js', 'raptors-data.js'];

const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function replaceOnce(text, needle, replacement, what) {
  const parts = text.split(needle);
  if (parts.length !== 2) throw new Error('Expected exactly one ' + what + ', found ' + (parts.length - 1) + '.');
  return parts[0] + replacement + parts[1];
}

function buildPage() {
  const engineBytes = fs.readFileSync(path.join(ROOT, 'vendor/sql-asm.js'));
  const integrity = 'sha384-' + crypto.createHash('sha384').update(engineBytes).digest('base64');
  const tag = cdn => '<script src="' + cdn + ENGINE_FILE + '" integrity="' + integrity + '" crossorigin="anonymous"></script>';
  const backup = tag(ENGINE_CDNS[1]).replace('</script>', '<\\/script>');
  const engine = tag(ENGINE_CDNS[0]) + '\n'
    + "<script>window.initSqlJs || document.write('" + backup + "');</script>";

  const fonts = '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    + '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    + '<link rel="stylesheet" href="' + FONTS_URL.replace(/&/g, '&amp;') + '">\n';

  let html = read('index.html');
  html = replaceOnce(html, '<script src="vendor/sql-asm.js"></script>', engine, 'engine script tag');
  html = replaceOnce(html, '<link rel="stylesheet" href="styles.css">', fonts + '<link rel="stylesheet" href="styles.css">', 'stylesheet link');
  return html;
}

function buildStyles() {
  const lines = read('styles.css').split('\n');
  const kept = lines.filter(line => !line.startsWith('@font-face'));
  const removed = lines.length - kept.length;
  if (removed !== 9) throw new Error('Expected 9 @font-face rules in styles.css, found ' + removed + '.');
  let css = kept.join('\n');
  css = replaceOnce(css, '/* Fonts are served from this folder (SIL Open Font License, see fonts/). */',
    '/* Fonts come from Google Fonts in this copy (see index.html). */', 'font comment');
  if (css.includes('fonts/')) throw new Error('styles.css still points at the fonts folder.');
  return css;
}

function main() {
  if (OUT === ROOT) throw new Error('Choose an output folder other than the repository itself.');
  const files = { 'index.html': buildPage(), 'styles.css': buildStyles() };
  for (const file of COPIED) files[file] = read(file);

  fs.mkdirSync(OUT, { recursive: true });
  let total = 0;
  for (const [file, text] of Object.entries(files)) {
    fs.writeFileSync(path.join(OUT, file), text);
    total += Buffer.byteLength(text);
  }
  console.log('Wrote ' + Object.keys(files).length + ' files (' + Math.round(total / 1024) + ' KB) to ' + OUT);
}

try {
  main();
} catch (err) {
  console.error('Build failed: ' + err.message);
  process.exit(1);
}
