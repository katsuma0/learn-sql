// Runs every exercise's reference answer, and every complete example in the lesson text, on a fresh
// copy of the practice database. An answer that fails or returns no rows is reported.
//   node tools/check-answers.js            summary only
//   node tools/check-answers.js --verbose  one line per exercise
const path = require('path');
const root = path.join(__dirname, '..');
const initSqlJs = require(path.join(root, 'vendor/sql-asm.js'));
['raptors-data.js', 'finance-data.js', 'data.js', 'lessons.js', 'job-track.js'].forEach(file => require(path.join(root, file)));
const { PracticeData, PracticeLessons, JobTrack } = globalThis;
const verbose = process.argv.includes('--verbose');
const unescape = html => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const warn = console.warn;
console.warn = () => {}; // the SQL engine prints a notice about its build on start-up
initSqlJs().then(SQL => {
  console.warn = warn;
  const built = PracticeData.buildDatabase(SQL);
  const image = built.export();
  built.close();
  let checked = 0, problems = 0;
  const report = text => { problems++; console.log(text); };
  const onFreshDb = work => { const db = new SQL.Database(image); try { return work(db); } finally { db.close(); } };

  function exercises(label, list) {
    list.forEach((ex, i) => {
      checked++;
      const name = label + ' ' + (i + 1);
      try {
        const sets = onFreshDb(db => { const own = db.exec(ex.solution); return ex.check ? db.exec(ex.check) : own; });
        const last = sets[sets.length - 1];
        const rows = last ? last.values.length : 0;
        if (verbose) console.log(name.padEnd(24), String(rows).padStart(5), 'rows');
        if (!rows) report(name + ': the answer returns no rows');
        if (ex.chart && last) {
          const used = [ex.chart.x, ex.chart.y].concat(ex.chart.series === undefined ? [] : [ex.chart.series]);
          if (used.some(c => !(c >= 0 && c < last.columns.length))) report(name + ': the chart uses a column the answer does not return');
          else if (last.values.some(r => r[ex.chart.y] !== null && typeof r[ex.chart.y] !== 'number')) report(name + ': the chart value column is not a number');
        }
      } catch (err) { report(name + ': ' + err.message); }
    });
  }
  function examples(label, html) {
    for (const match of html.matchAll(/<pre>([\s\S]*?)<\/pre>/g)) {
      const sql = unescape(match[1]);
      if (sql.includes('…') || !/^\s*(SELECT|WITH|INSERT|CREATE)\b/i.test(sql)) continue; // a pattern, not a full statement
      checked++;
      try { onFreshDb(db => db.exec(sql)); } catch (err) { report(label + ' example: ' + err.message + '\n' + sql); }
    }
  }

  for (const lesson of PracticeLessons.LESSONS) {
    examples(lesson.id, lesson.body);
    exercises(lesson.id, lesson.exercises);
    const job = JobTrack.ON_THE_JOB[lesson.id];
    if (!job) { report(lesson.id + ': no "On the job" section'); continue; }
    examples(lesson.id + ' (on the job)', job.note);
    exercises(lesson.id + ' (on the job)', job.exercises);
  }
  for (const id of Object.keys(JobTrack.ON_THE_JOB)) {
    if (!PracticeLessons.LESSONS.some(l => l.id === id)) report('"On the job" section for a lesson that does not exist: ' + id);
  }
  for (const lesson of JobTrack.LESSONS) {
    examples(lesson.id, lesson.body);
    exercises(lesson.id, lesson.exercises);
  }
  exercises('Tableau guide example', JobTrack.TABLEAU.examples.map(e => ({ solution: e.sql, chart: e.chart })));
  for (const section of JobTrack.GLOSSARY) {
    for (const term of section.terms) {
      if (term[2] && !PracticeLessons.LESSONS.concat(JobTrack.LESSONS).some(l => l.id === term[2])) report('Glossary term "' + term[0] + '" points at a lesson that does not exist: ' + term[2]);
    }
  }
  console.log('Checked ' + checked + ' queries, ' + problems + (problems === 1 ? ' problem.' : ' problems.'));
  process.exit(problems ? 1 : 0);
});
