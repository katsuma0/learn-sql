// Refreshes raptors-data.js from ESPN's public team feeds.
//   node tools/update-raptors.mjs                 current season, writes ../raptors-data.js
//   node tools/update-raptors.mjs --season 2027   the season that ends in that year
//   node tools/update-raptors.mjs --out file.js   write somewhere else (to compare before replacing)
// Needs Node 18 or newer. Every box score is checked against the final score before anything is written.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : undefined; };
const now = new Date();
const season = Number(option('season')) || (now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear());
const out = option('out') || fileURLToPath(new URL('../raptors-data.js', import.meta.url));
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';

async function get(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'backcountry-sql-updater' } });
  if (!res.ok) throw new Error(res.status + ' from ' + url);
  return res.json();
}
const localDate = iso => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const num = v => { const n = parseInt(String(v).replace('+', ''), 10); if (Number.isNaN(n)) throw new Error('bad number ' + v); return n; };

const schedule = await get(API + '/teams/tor/schedule?season=' + season + '&seasontype=2');
const roster = await get(API + '/teams/tor/roster');

const players = new Map(); // ESPN athlete id -> row
let nextId = 0;
for (const a of roster.athletes) {
  players.set(String(a.id), {
    player_id: ++nextId, name: a.displayName, position: a.position ? a.position.abbreviation : null,
    jersey: a.jersey != null ? num(a.jersey) : null, age: a.age ?? null,
    height_cm: a.height ? Math.round(a.height * 2.54) : null, weight_kg: a.weight ? Math.round(a.weight * 0.45359237) : null,
    college: a.college && a.college.name ? a.college.name : null,
    country: a.birthPlace && a.birthPlace.country ? a.birthPlace.country : null,
    experience: a.experience && a.experience.years != null ? a.experience.years : null,
    salary_usd: a.contract && a.contract.salary ? a.contract.salary : null
  });
}

const games = [], lines = [];
const finished = schedule.events.filter(e => e.competitions[0].status.type.completed).sort((a, b) => (a.date < b.date ? -1 : 1));
for (const [i, event] of finished.entries()) {
  const c = event.competitions[0];
  const tor = c.competitors.find(x => x.team.abbreviation === 'TOR'), opp = c.competitors.find(x => x.team.abbreviation !== 'TOR');
  const game = {
    game_id: i + 1, game_date: localDate(event.date), opponent: opp.team.displayName, venue: tor.homeAway,
    result: tor.winner ? 'W' : 'L', raptors_pts: tor.score.value, opponent_pts: opp.score.value,
    overtime: c.status.period > 4 ? 1 : 0, attendance: c.attendance || null,
    nba_cup: (c.notes || []).some(n => /NBA Cup/i.test(n.headline || '')) ? 1 : 0
  };
  if ((game.raptors_pts > game.opponent_pts) !== (game.result === 'W')) throw new Error('result does not match the score for event ' + event.id);
  games.push(game);

  const summary = await get(API + '/summary?event=' + event.id);
  const stats = summary.boxscore.players.find(p => p.team.abbreviation === 'TOR').statistics[0];
  const at = key => { const n = stats.keys.indexOf(key); if (n < 0) throw new Error('box score has no ' + key); return n; };
  const K = {
    min: at('minutes'), pts: at('points'), fg: at('fieldGoalsMade-fieldGoalsAttempted'), three: at('threePointFieldGoalsMade-threePointFieldGoalsAttempted'),
    ft: at('freeThrowsMade-freeThrowsAttempted'), reb: at('rebounds'), ast: at('assists'), to: at('turnovers'), stl: at('steals'), blk: at('blocks'), pf: at('fouls'), pm: at('plusMinus')
  };
  let total = 0;
  for (const a of stats.athletes) {
    if (a.didNotPlay || !a.stats || !a.stats.length) continue;
    const id = String(a.athlete.id);
    // Someone who played but has since left the roster still needs a row in players.
    if (!players.has(id)) {
      players.set(id, {
        player_id: ++nextId, name: a.athlete.displayName, position: a.athlete.position ? a.athlete.position.abbreviation : null,
        jersey: a.athlete.jersey != null ? num(a.athlete.jersey) : null, age: null, height_cm: null, weight_kg: null, college: null, country: null, experience: null, salary_usd: null
      });
    }
    const s = a.stats, pair = v => v.split('-').map(num);
    const [fgm, fga] = pair(s[K.fg]), [tpm, tpa] = pair(s[K.three]), [ftm, fta] = pair(s[K.ft]);
    const line = {
      game_id: game.game_id, player_id: players.get(id).player_id, starter: a.starter ? 1 : 0, minutes: num(s[K.min]), points: num(s[K.pts]),
      rebounds: num(s[K.reb]), assists: num(s[K.ast]), steals: num(s[K.stl]), blocks: num(s[K.blk]), turnovers: num(s[K.to]),
      fg_made: fgm, fg_att: fga, three_made: tpm, three_att: tpa, ft_made: ftm, ft_att: fta, fouls: num(s[K.pf]), plus_minus: num(s[K.pm])
    };
    if (line.points !== 2 * (fgm - tpm) + 3 * tpm + ftm) throw new Error('points do not add up for ' + a.athlete.displayName + ' in event ' + event.id);
    total += line.points;
    lines.push(line);
  }
  if (total !== game.raptors_pts) throw new Error('box score adds to ' + total + ', final score was ' + game.raptors_pts + ' (event ' + event.id + ')');
  await new Promise(done => setTimeout(done, 120));
}

const PK = ['player_id', 'name', 'position', 'jersey', 'age', 'height_cm', 'weight_kg', 'college', 'country', 'experience', 'salary_usd'];
const GK = ['game_id', 'game_date', 'opponent', 'venue', 'result', 'raptors_pts', 'opponent_pts', 'overtime', 'attendance', 'nba_cup'];
const LK = ['game_id', 'player_id', 'starter', 'minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fg_made', 'fg_att', 'three_made', 'three_att', 'ft_made', 'ft_att', 'fouls', 'plus_minus'];
const rows = (list, keys) => list.map(o => '    ' + JSON.stringify(keys.map(k => o[k]))).join(',\n');
const name = schedule.season.displayName, record = schedule.team.recordSummary, fetched = schedule.timestamp;
writeFileSync(out, `// Toronto Raptors, ${name} regular season. Real data.
// Source: ESPN public team schedule, roster and box score feeds, fetched ${fetched}.
// Record at that time: ${record}. Regenerate with: node tools/update-raptors.mjs
(function (root) {
  root.RaptorsData = {
    season: ${JSON.stringify(name)},
    fetched: ${JSON.stringify(fetched)},
    record: ${JSON.stringify(record)},
    playerColumns: ${JSON.stringify(PK)},
    players: [
${rows([...players.values()], PK)}
    ],
    gameColumns: ${JSON.stringify(GK)},
    games: [
${rows(games, GK)}
    ],
    boxColumns: ${JSON.stringify(LK)},
    box: [
${rows(lines, LK)}
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
`);
console.log(`Wrote ${out}: ${name}, record ${record}, ${players.size} players, ${games.length} games, ${lines.length} box score lines.`);
