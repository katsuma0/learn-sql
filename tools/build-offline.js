#!/usr/bin/env node
/*
 * Packs the whole site into one HTML file that works offline.
 * Styles, fonts, scripts, data and the SQL engine all go inside the file, so it can be copied
 * anywhere and opened with a double click. Progress is saved in the browser that opens it.
 *
 *   node tools/build-offline.js             writes ./offline/backcountry-sql.html
 *   node tools/build-offline.js <file>      writes somewhere else
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'offline', 'backcountry-sql.html'));
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function main() {
  let html = read('index.html');

  // Fonts go into the stylesheet as data, the stylesheet goes into the page.
  let fonts = 0;
  const css = read('styles.css').replace(/url\('(fonts\/[^']+\.woff2)'\)/g, (all, file) => {
    fonts++;
    return 'url(data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, file)).toString('base64') + ')';
  });
  if (fonts !== 9 || css.includes("url('fonts/")) throw new Error('Expected 9 font files in styles.css, packed ' + fonts + '.');
  const link = '<link rel="stylesheet" href="styles.css">';
  if (html.split(link).length !== 2) throw new Error('Expected exactly one stylesheet link.');
  html = html.replace(link, () => '<style>\n' + css + '</style>');

  // Every script file goes into the page in the same order.
  let scripts = 0;
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (all, file) => {
    const code = read(file);
    if (/<\/script|<!--/i.test(code)) throw new Error(file + ' contains text that cannot sit inside a script tag.');
    scripts++;
    return '<script>\n' + code + '\n</script>';
  });
  if (scripts !== 9 || /<script src=/.test(html)) throw new Error('Expected 9 script files, packed ' + scripts + '.');

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log('Wrote ' + OUT + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MB, ' + scripts + ' scripts and ' + fonts + ' fonts inside)');
}

try {
  main();
} catch (err) {
  console.error('Build failed: ' + err.message);
  process.exit(1);
}
