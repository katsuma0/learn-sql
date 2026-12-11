# Backcountry SQL

An interactive SQL course that runs entirely in the browser. It starts at the first `SELECT`
and ends with the reporting queries a business or risk data analyst writes at a car lender,
plus a guide to Tableau.

- 22 lessons, 174 exercises. Every answer is checked by running it.
- Practice data on Ontario parks, camping and fishing, the Toronto Raptors season,
  Toyota and Lexus cars, and a made-up book of car loans and leases.
- The tables stay docked beside the lesson, with their columns and sample rows.
- Suggestions while you type: Tab completes keywords, table names and column names.
- No install and no server. Progress is saved in the browser.

## Open it

There are three ways to use it outside a chat. All three are the same site.

1. **From this folder.** Open `index.html` in a browser. Nothing needs to be built or installed.
   If you prefer a local server, run `python3 -m http.server 8000` and visit `http://localhost:8000`.
2. **As a web page.** Turn on GitHub Pages for the repository: Settings, then Pages, then
   "Deploy from a branch", pick the branch and the `/ (root)` folder, and save. About a minute
   later the site is at `https://<your-user-name>.github.io/learn-sql/`, and every push updates it.
3. **As one file.** `node tools/build-offline.js` packs the whole site into
   `offline/backcountry-sql.html` (about 2 MB). Copy that file anywhere and open it with a double
   click. It needs no internet connection.

Each copy keeps its own progress, in the browser you open it with.

### The hosted copy

`node tools/build-artifact.js` writes another copy of the site into `artifact-build/`, for
publishing as a hosted page. It differs in two ways. The SQL engine comes from a CDN (jsDelivr,
with unpkg as a backup), pinned to sql.js 1.17.0 and checked against the hash of
`vendor/sql-asm.js`. The fonts come from Google Fonts. That copy needs an internet connection;
the other copies do not.

### Working in it

- **Tables** (top right) shows or hides the table list. It sits down the right side, or along the
  bottom on a narrow screen. Drag its edge to resize it, or focus the edge and use the arrow keys.
  Open a table for its columns; "Sample rows" shows its first rows in the same panel.
- **Suggestions** appear as you type in a query box. Tab takes the highlighted one, the arrow keys
  move through the list, Esc closes it, and Ctrl + Space opens it by hand. They can be switched off
  under Settings at the bottom of the lesson list.
- **Ctrl + Enter** runs the query in the box. Enter keeps the indent of the line above.

## What is in it

| Lessons | Group | Covers |
|---|---|---|
| 1 to 4 | Basics | SELECT, WHERE, ORDER BY, LIMIT, DISTINCT, NULL |
| 5 to 6 | Summarising | COUNT, SUM, AVG, GROUP BY, HAVING |
| 7 to 9 | Joining tables | INNER JOIN, LEFT JOIN, self joins, longer chains |
| 10 to 13 | Shaping results | CASE, subqueries, UNION and friends, CTEs |
| 14 to 17 | Interview level | Window functions, dates and text, changing data, classic questions |
| 18 to 22 | Analyst track | Data checks, portfolio reporting, delinquency and roll rates, vintages and losses, SQL for Tableau |

Lessons 1 to 17 each end with an **On the job** section: the same idea practised on loan and
lease tables. Reference pages: a playground, an interview cheat sheet, a Tableau guide and a
finance glossary. Some results are also drawn as a chart, to show what Tableau would make of
the same rows.

## The data: what is real and what is not

| Tables | Status |
|---|---|
| `parks`, `fish_species` | Real. Park years and areas are from Wikipedia. |
| `players`, `games`, `box_scores` | Real. ESPN public feeds, 2026-27 season through December 10, 2026. |
| `cars` | Real Toyota and Lexus models. Horsepower and seats are approximate. |
| `campers`, `reservations`, `catches`, `listings` | Made up. |
| `dealers`, `customers`, `applications`, `contracts`, `payments`, `monthly_status`, `chargeoffs` | Made up. |

The loans and leases are invented from a seeded random generator in `finance-data.js`. The
lender, its dealers and its customers do not exist, and nothing here describes a real company.
Late-payment and loss rates are set far higher than a real lender's so the exercises have
enough to count. The finance data is "as of" November 30, 2026.

### Problems planted in the finance data (spoilers for lesson 18)

- Five applications entered twice.
- Three credit scores outside the 300 to 900 range.
- Six city names with stray spaces or odd capitals.
- One contract marked `charged_off` with no row in `chargeoffs`.
- One dealer with no applications, and one that stopped writing contracts in 2025.

## How answers are checked

Each exercise has a reference answer. Your query and the reference both run on a fresh copy
of the database and the two results are compared. Column names are ignored, numbers are
compared to three decimals, and row order only counts when the question asks for a sort.
Exercises that change data are checked with a follow-up query.

The database is SQLite (through [sql.js](https://github.com/sql-js/sql.js)). Where
PostgreSQL, SQL Server or MySQL differ, the lesson says so.

## Files

| File | What it holds |
|---|---|
| `index.html`, `styles.css` | Page shell and styling |
| `app.js` | Lesson viewer, query runner, answer checker, reference pages |
| `chart.js` | Small SVG bar and line charts drawn from a query result |
| `complete.js` | Suggestions while typing in a query box |
| `lessons.js` | Lessons 1 to 17 and the cheat sheet |
| `job-track.js` | On-the-job exercises, lessons 18 to 22, Tableau guide, glossary |
| `data.js` | Schema and data for parks, camping, fishing and cars; builds the database |
| `finance-data.js` | Schema and generator for the loan and lease tables |
| `raptors-data.js` | Raptors roster, games and box scores (generated) |
| `vendor/sql-asm.js` | sql.js 1.17.0, the SQLite engine compiled to JavaScript |
| `fonts/` | Barlow, Barlow Condensed and IBM Plex Mono |
| `tools/` | Maintenance and build scripts (below) |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

## Maintenance

Check that every reference answer and lesson example still runs:

```bash
node tools/check-answers.js
```

Refresh the Raptors data from ESPN (Node 18 or newer):

```bash
node tools/update-raptors.mjs
```

The refresh script checks each box score against the final score before it writes anything.

Build the hosted copy and the one-file copy after any change:

```bash
node tools/build-artifact.js
```

```bash
node tools/build-offline.js
```

## Limits worth knowing

- The Tableau guide and the finance glossary are study aids, not official documentation or
  any company's definitions. Check details against the Tableau version you use.
- Car horsepower and seat counts are approximate. Check a spec sheet before quoting them.
- This site is not affiliated with Toyota, Lexus, the Toronto Raptors, ESPN or Tableau.

## Licences

- sql.js: MIT (`vendor/SQLJS-LICENSE`).
- Fonts: SIL Open Font License (`fonts/Barlow-LICENSE.txt`, `fonts/IBM-Plex-Mono-LICENSE.txt`).
