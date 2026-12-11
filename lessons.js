// Lessons and exercises for Backcountry SQL.
// An exercise is checked by running `solution` and the learner's query on fresh copies
// of the database and comparing the results.
//   tag            which data set the exercise uses (shown on the card)
//   ordered: true  row order must match too
//   check: '...'   for statements that change data: this query runs afterwards and its result is compared
(function (root) {
  const LESSONS = [
    {
      id: 'select', group: 'Basics', title: 'SELECT and FROM',
      blurb: 'Pick columns from one table.',
      body: `
        <p>A database keeps data in <strong>tables</strong>. A table has <strong>columns</strong> (the fields) and <strong>rows</strong> (the records). The <code>parks</code> table has one row per park and columns such as <code>name</code> and <code>area_km2</code>. Almost every query starts with two words:</p>
        <pre>SELECT name, region     -- which columns you want
FROM parks;             -- which table they live in</pre>
        <p><code>SELECT *</code> means every column. It is handy for a first look at a table. In real work and in interviews, name the columns you need.</p>
        <p>You can calculate in the SELECT list and name the result with <code>AS</code> (an <strong>alias</strong>):</p>
        <pre>SELECT opponent, raptors_pts - opponent_pts AS margin
FROM games;</pre>
        <p class="note">SQL keywords are not case sensitive and line breaks do not matter. Capitals for keywords are a habit that makes queries easier to read. The semicolon ends a statement.</p>`,
      exercises: [
        { tag: 'Parks', prompt: 'Show every column of the <code>parks</code> table.', solution: 'SELECT * FROM parks;', hint: 'SELECT * FROM the table.' },
        { tag: 'Raptors', prompt: 'Show only the <code>name</code> and <code>position</code> of every player.', solution: 'SELECT name, position FROM players;', hint: 'List the two column names with a comma between them.' },
        { tag: 'Cars', prompt: 'Show the <code>brand</code>, <code>model</code> and <code>horsepower</code> of every car.', solution: 'SELECT brand, model, horsepower FROM cars;', hint: 'Three column names, then FROM cars.' },
        { tag: 'Parks', prompt: 'Show each park\'s <code>name</code> and its size in hectares. One square kilometre is 100 hectares. Call the second column <code>hectares</code>.', solution: 'SELECT name, area_km2 * 100 AS hectares FROM parks;', hint: 'area_km2 * 100 AS hectares' }
      ]
    },
    {
      id: 'where', group: 'Basics', title: 'Filtering with WHERE',
      blurb: 'Keep only the rows you want.',
      body: `
        <p><code>WHERE</code> keeps only the rows that pass a test. It comes after <code>FROM</code>.</p>
        <pre>SELECT model, horsepower
FROM cars
WHERE brand = 'Toyota';</pre>
        <table class="ref">
          <tr><th>Test</th><th>Example</th></tr>
          <tr><td>Compare</td><td><code>horsepower &gt; 300</code>, <code>result &lt;&gt; 'W'</code> (not equal)</td></tr>
          <tr><td>Combine</td><td><code>brand = 'Lexus' AND seats = 7</code>, <code>… OR …</code>, <code>NOT …</code></td></tr>
          <tr><td>One of a list</td><td><code>region IN ('Central', 'Southeast')</code></td></tr>
          <tr><td>Range, both ends included</td><td><code>established BETWEEN 1950 AND 1970</code></td></tr>
          <tr><td>Text pattern</td><td><code>name LIKE 'Kill%'</code> (<code>%</code> is any text, <code>_</code> is one character)</td></tr>
        </table>
        <p>Text goes in <strong>single quotes</strong>. Dates in this database are text like <code>'2026-11-29'</code>, so <code>&gt;=</code> and <code>&lt;</code> compare them correctly.</p>
        <p class="note">When you mix AND and OR, use brackets. <code>a OR b AND c</code> is read as <code>a OR (b AND c)</code>, which is rarely what you meant.</p>`,
      exercises: [
        { tag: 'Cars', prompt: 'Show the <code>model</code> and <code>horsepower</code> of every Lexus.', solution: "SELECT model, horsepower FROM cars WHERE brand = 'Lexus';", hint: "WHERE brand = 'Lexus'" },
        { tag: 'Cars', prompt: 'Show the <code>brand</code>, <code>model</code> and <code>horsepower</code> of cars with more than 300 horsepower.', solution: 'SELECT brand, model, horsepower FROM cars WHERE horsepower > 300;', hint: 'WHERE horsepower > 300' },
        { tag: 'Parks', prompt: 'Show the <code>name</code> and <code>established</code> year of parks established from 1950 to 1970, both years included.', solution: 'SELECT name, established FROM parks WHERE established BETWEEN 1950 AND 1970;', hint: 'BETWEEN 1950 AND 1970' },
        { tag: 'Parks', prompt: 'Show the <code>name</code> of every park that has <code>Lake</code> anywhere in its name.', solution: "SELECT name FROM parks WHERE name LIKE '%Lake%';", hint: "LIKE '%Lake%'" },
        { tag: 'Raptors', prompt: 'Show the <code>game_date</code>, <code>opponent</code> and <code>raptors_pts</code> of every home win.', solution: "SELECT game_date, opponent, raptors_pts FROM games WHERE venue = 'home' AND result = 'W';", hint: "venue = 'home' AND result = 'W'" },
        { tag: 'Cars', prompt: 'From <code>listings</code>, show the <code>listing_id</code>, <code>city</code>, <code>price</code> and <code>km</code> of cars in Toronto or Mississauga priced under 30000.', solution: "SELECT listing_id, city, price, km FROM listings WHERE city IN ('Toronto', 'Mississauga') AND price < 30000;", hint: "city IN ('Toronto', 'Mississauga') AND price < 30000" },
        { tag: 'Cars', prompt: 'Show the <code>model</code>, <code>powertrain</code> and <code>horsepower</code> of cars that are a <code>Hybrid</code> or a <code>Plug-in hybrid</code> and make at least 300 horsepower.', solution: "SELECT model, powertrain, horsepower FROM cars WHERE (powertrain = 'Hybrid' OR powertrain = 'Plug-in hybrid') AND horsepower >= 300;", hint: 'Put the OR part in brackets, or use IN (…).' }
      ]
    },
    {
      id: 'sorting', group: 'Basics', title: 'ORDER BY, LIMIT, DISTINCT',
      blurb: 'Sort, take the top few, remove repeats.',
      body: `
        <p>Rows come back in no guaranteed order unless you ask. <code>ORDER BY</code> sorts them: <code>ASC</code> is smallest first (the default), <code>DESC</code> is largest first.</p>
        <pre>SELECT name, area_km2
FROM parks
ORDER BY area_km2 DESC, name   -- second column breaks ties
LIMIT 5;                       -- keep only the first 5 rows</pre>
        <p><code>DISTINCT</code> removes duplicate rows from the result:</p>
        <pre>SELECT DISTINCT region FROM parks;</pre>
        <p class="note">Every "top N" question is ORDER BY plus LIMIT. SQL Server writes it <code>SELECT TOP 5 …</code> and Oracle uses <code>FETCH FIRST 5 ROWS ONLY</code>. The idea is the same.</p>`,
      exercises: [
        { tag: 'Parks', prompt: 'Show the <code>name</code> and <code>area_km2</code> of the 5 biggest parks, biggest first.', solution: 'SELECT name, area_km2 FROM parks ORDER BY area_km2 DESC LIMIT 5;', ordered: true, hint: 'ORDER BY area_km2 DESC LIMIT 5' },
        { tag: 'Cars', prompt: 'List each <code>body_style</code> in the cars table once, in alphabetical order.', solution: 'SELECT DISTINCT body_style FROM cars ORDER BY body_style;', ordered: true, hint: 'SELECT DISTINCT body_style … ORDER BY body_style' },
        { tag: 'Raptors', prompt: 'Show the <code>name</code> and <code>age</code> of the 3 oldest players, oldest first.', solution: 'SELECT name, age FROM players ORDER BY age DESC LIMIT 3;', ordered: true, hint: 'Sort by age DESC and LIMIT 3.' },
        { tag: 'Cars', prompt: 'Show the <code>model</code> and <code>horsepower</code> of every Lexus, most powerful first. Where two are tied, sort those by model A to Z.', solution: "SELECT model, horsepower FROM cars WHERE brand = 'Lexus' ORDER BY horsepower DESC, model;", ordered: true, hint: 'WHERE comes before ORDER BY. Sort by horsepower DESC, then model.' },
        { tag: 'Raptors', prompt: 'Show the <code>game_date</code>, <code>opponent</code> and <code>raptors_pts</code> of the 3 games where the Raptors scored the most, highest first. If two games tie, put the earlier one first.', solution: 'SELECT game_date, opponent, raptors_pts FROM games ORDER BY raptors_pts DESC, game_date LIMIT 3;', ordered: true, hint: 'ORDER BY raptors_pts DESC, game_date LIMIT 3' }
      ]
    },
    {
      id: 'nulls', group: 'Basics', title: 'NULL: missing values',
      blurb: 'The value that is not a value.',
      body: `
        <p><code>NULL</code> means "no value here". It is not zero and it is not an empty string. A listing that has not sold has a NULL <code>sold_on</code>. Interviewers like NULL because it behaves oddly:</p>
        <ul>
          <li><code>sold_on = NULL</code> is never true. Use <code>IS NULL</code> or <code>IS NOT NULL</code>.</li>
          <li><code>city &lt;&gt; 'Toronto'</code> also skips the rows where city is NULL.</li>
          <li>Any maths with NULL gives NULL.</li>
        </ul>
        <pre>SELECT listing_id, price FROM listings WHERE sold_on IS NULL;</pre>
        <p><code>COALESCE(a, b, …)</code> returns the first value that is not NULL. It is the standard way to fill in a default:</p>
        <pre>SELECT catch_id, COALESCE(weight_kg, 0) AS weight_kg
FROM catches;</pre>`,
      exercises: [
        { tag: 'Cars', prompt: 'Show the <code>listing_id</code> and <code>price</code> of listings that are still for sale (no <code>sold_on</code> date).', solution: 'SELECT listing_id, price FROM listings WHERE sold_on IS NULL;', hint: 'WHERE sold_on IS NULL' },
        { tag: 'Raptors', prompt: 'Show the <code>name</code> of players who have no salary listed.', solution: 'SELECT name FROM players WHERE salary_usd IS NULL;', hint: 'salary_usd IS NULL' },
        { tag: 'Fishing', prompt: 'Show the <code>catch_id</code> and <code>weight_kg</code> of catches that were weighed.', solution: 'SELECT catch_id, weight_kg FROM catches WHERE weight_kg IS NOT NULL;', hint: 'IS NOT NULL' },
        { tag: 'Camping', prompt: 'Show every camper\'s <code>name</code> and city, with the text <code>Unknown</code> where the city is missing.', solution: "SELECT name, COALESCE(city, 'Unknown') AS city FROM campers;", hint: "COALESCE(city, 'Unknown')" },
        { tag: 'Camping', prompt: 'Show the <code>name</code> of every camper who does not live in Toronto. Campers with no city on file count as not living in Toronto.', solution: "SELECT name FROM campers WHERE city <> 'Toronto' OR city IS NULL;", hint: "city <> 'Toronto' alone drops the NULL rows. Add OR city IS NULL." }
      ]
    },
    {
      id: 'aggregates', group: 'Summarising', title: 'Aggregate functions',
      blurb: 'Count, total and average.',
      body: `
        <p>Aggregate functions squash many rows into one number.</p>
        <table class="ref">
          <tr><th>Function</th><th>Gives you</th></tr>
          <tr><td><code>COUNT(*)</code></td><td>number of rows</td></tr>
          <tr><td><code>COUNT(col)</code></td><td>number of rows where col is not NULL</td></tr>
          <tr><td><code>COUNT(DISTINCT col)</code></td><td>number of different values</td></tr>
          <tr><td><code>SUM</code>, <code>AVG</code>, <code>MIN</code>, <code>MAX</code></td><td>total, average, smallest, largest (NULLs are ignored)</td></tr>
        </table>
        <pre>SELECT COUNT(*) AS games,
       ROUND(AVG(opponent_pts), 1) AS avg_allowed
FROM games;</pre>
        <p class="note"><code>COUNT(*)</code> versus <code>COUNT(col)</code> is a very common interview question. The first counts rows, the second skips NULLs.</p>
        <p class="note">Dividing two whole numbers drops the decimals in most databases (<code>7 / 2</code> is <code>3</code>). Write <code>7 / 2.0</code> or multiply by <code>1.0</code> to get a decimal answer.</p>`,
      exercises: [
        { tag: 'Raptors', prompt: 'How many games have the Raptors played?', solution: 'SELECT COUNT(*) FROM games;', hint: 'COUNT(*)' },
        { tag: 'Raptors', prompt: 'What is the Raptors\' average points per game, rounded to 1 decimal place?', solution: 'SELECT ROUND(AVG(raptors_pts), 1) FROM games;', hint: 'ROUND(AVG(raptors_pts), 1)' },
        { tag: 'Raptors', prompt: 'In one row, show the most and the fewest points the Raptors have scored in a game.', solution: 'SELECT MAX(raptors_pts), MIN(raptors_pts) FROM games;', hint: 'MAX(…) and MIN(…) in the same SELECT.' },
        { tag: 'Fishing', prompt: 'In one row, show the number of catches and the number of catches that have a weight.', solution: 'SELECT COUNT(*), COUNT(weight_kg) FROM catches;', hint: 'COUNT(*) counts rows. COUNT(weight_kg) skips NULLs.' },
        { tag: 'Cars', prompt: 'How many different cities have listings?', solution: 'SELECT COUNT(DISTINCT city) FROM listings;', hint: 'COUNT(DISTINCT city)' },
        { tag: 'Camping', prompt: 'How many nights have been booked in total across all reservations?', solution: 'SELECT SUM(nights) FROM reservations;', hint: 'SUM(nights)' }
      ]
    },
    {
      id: 'group-by', group: 'Summarising', title: 'GROUP BY and HAVING',
      blurb: 'One summary row per group.',
      body: `
        <p><code>GROUP BY</code> splits the rows into groups and runs the aggregate once per group.</p>
        <pre>SELECT region, COUNT(*) AS parks
FROM parks
GROUP BY region;</pre>
        <p>The rule: every column in SELECT must either be in the GROUP BY or sit inside an aggregate function.</p>
        <p><code>HAVING</code> filters groups after they are built. <code>WHERE</code> filters rows before grouping.</p>
        <pre>SELECT region, COUNT(*) AS parks
FROM parks
WHERE car_camping = 1        -- drop rows first
GROUP BY region
HAVING COUNT(*) &gt; 2;         -- then drop small groups</pre>
        <p class="note">"What is the difference between WHERE and HAVING?" is asked constantly. WHERE cannot use aggregates. HAVING can.</p>`,
      exercises: [
        { tag: 'Raptors', prompt: 'Show each <code>result</code> (W or L) and how many games ended that way.', solution: 'SELECT result, COUNT(*) FROM games GROUP BY result;', hint: 'GROUP BY result' },
        { tag: 'Raptors', prompt: 'For home and away games, show the <code>venue</code>, the number of games and the average Raptors points rounded to 1 decimal.', solution: 'SELECT venue, COUNT(*), ROUND(AVG(raptors_pts), 1) FROM games GROUP BY venue;', hint: 'GROUP BY venue with COUNT(*) and ROUND(AVG(raptors_pts), 1).' },
        { tag: 'Cars', prompt: 'Show each <code>brand</code> and <code>powertrain</code> combination and how many models it has.', solution: 'SELECT brand, powertrain, COUNT(*) FROM cars GROUP BY brand, powertrain;', hint: 'You can group by two columns: GROUP BY brand, powertrain.' },
        { tag: 'Parks', prompt: 'Show only the regions that have more than 3 parks, with their park count.', solution: 'SELECT region, COUNT(*) FROM parks GROUP BY region HAVING COUNT(*) > 3;', hint: 'HAVING COUNT(*) > 3' },
        { tag: 'Raptors', prompt: 'Using <code>box_scores</code>: for each <code>player_id</code> show the number of games played and total <code>points</code>. Keep only players with at least 15 games.', solution: 'SELECT player_id, COUNT(*), SUM(points) FROM box_scores GROUP BY player_id HAVING COUNT(*) >= 15;', hint: 'GROUP BY player_id HAVING COUNT(*) >= 15' },
        { tag: 'Cars', prompt: 'For each <code>city</code> with at least 15 listings, show the city, the number of listings and the average price rounded to the nearest dollar. Most listings first; sort ties by city A to Z.', solution: 'SELECT city, COUNT(*) AS n, ROUND(AVG(price)) FROM listings GROUP BY city HAVING COUNT(*) >= 15 ORDER BY n DESC, city;', ordered: true, hint: 'GROUP BY city HAVING COUNT(*) >= 15 ORDER BY the count DESC, city' }
      ]
    },
    {
      id: 'inner-join', group: 'Joining tables', title: 'INNER JOIN',
      blurb: 'Put two tables back together.',
      body: `
        <p>Data is split across tables so nothing is stored twice. A listing row stores only a <code>car_id</code>, not the brand and model. A <strong>join</strong> puts the pieces back together by matching a <strong>foreign key</strong> (<code>listings.car_id</code>) to a <strong>primary key</strong> (<code>cars.car_id</code>).</p>
        <pre>SELECT c.model, l.model_year, l.price
FROM listings AS l
JOIN cars AS c ON c.car_id = l.car_id;</pre>
        <p><code>l</code> and <code>c</code> are table aliases. They save typing and say which table each column comes from. <code>JOIN</code> on its own means <code>INNER JOIN</code>: only rows with a match on both sides survive.</p>
        <p>Chain more joins to reach further. A box score line knows its game and its player:</p>
        <pre>FROM box_scores b
JOIN players p ON p.player_id = b.player_id
JOIN games   g ON g.game_id   = b.game_id</pre>`,
      exercises: [
        { tag: 'Cars', prompt: 'For every listing show the car\'s <code>brand</code> and <code>model</code>, then the listing\'s <code>model_year</code> and <code>price</code>.', solution: 'SELECT c.brand, c.model, l.model_year, l.price FROM listings l JOIN cars c ON c.car_id = l.car_id;', hint: 'JOIN cars ON the two car_id columns.' },
        { tag: 'Raptors', prompt: 'For the first game of the season (<code>game_id</code> 1), show each player\'s <code>name</code> and <code>points</code>.', solution: 'SELECT p.name, b.points FROM box_scores b JOIN players p ON p.player_id = b.player_id WHERE b.game_id = 1;', hint: 'box_scores JOIN players, then WHERE b.game_id = 1.' },
        { tag: 'Fishing', prompt: 'For every catch longer than 80 cm, show the camper\'s name, the species name and the <code>length_cm</code>.', solution: 'SELECT c.name, s.name, k.length_cm FROM catches k JOIN campers c ON c.camper_id = k.camper_id JOIN fish_species s ON s.species_id = k.species_id WHERE k.length_cm > 80;', hint: 'catches joins to campers and to fish_species. Two JOINs.' },
        { tag: 'Raptors', prompt: 'Who leads the team in scoring? Show each player\'s <code>name</code>, games played and points per game rounded to 1 decimal. Highest scorer first; sort ties by name.', solution: 'SELECT p.name, COUNT(*), ROUND(AVG(b.points), 1) AS ppg FROM box_scores b JOIN players p ON p.player_id = b.player_id GROUP BY p.player_id, p.name ORDER BY ppg DESC, p.name;', ordered: true, hint: 'Join, GROUP BY the player, ROUND(AVG(b.points), 1), ORDER BY that DESC.' },
        { tag: 'Camping', prompt: 'Show each park <code>name</code> and how many reservations it has. Parks with no reservations can be left out.', solution: 'SELECT pk.name, COUNT(*) FROM reservations r JOIN parks pk ON pk.park_id = r.park_id GROUP BY pk.park_id, pk.name;', hint: 'Join reservations to parks, then GROUP BY the park.' }
      ]
    },
    {
      id: 'left-join', group: 'Joining tables', title: 'LEFT JOIN and missing rows',
      blurb: 'Keep rows that have no match.',
      body: `
        <p>An inner join drops rows that have no partner. A <code>LEFT JOIN</code> keeps <em>every</em> row from the left table and fills the right side with NULL when nothing matches.</p>
        <pre>SELECT pk.name, r.check_in
FROM parks pk
LEFT JOIN reservations r ON r.park_id = pk.park_id;</pre>
        <p>That gives the classic pattern for "find things that have no …": left join, then keep the rows where the right side is NULL.</p>
        <pre>SELECT pk.name
FROM parks pk
LEFT JOIN reservations r ON r.park_id = pk.park_id
WHERE r.reservation_id IS NULL;</pre>
        <table class="ref">
          <tr><th>Join</th><th>Keeps</th></tr>
          <tr><td><code>INNER JOIN</code></td><td>only matching pairs</td></tr>
          <tr><td><code>LEFT JOIN</code></td><td>all left rows, plus matches</td></tr>
          <tr><td><code>RIGHT JOIN</code></td><td>all right rows, plus matches (a LEFT JOIN written backwards)</td></tr>
          <tr><td><code>FULL OUTER JOIN</code></td><td>all rows from both sides</td></tr>
          <tr><td><code>CROSS JOIN</code></td><td>every combination of rows</td></tr>
        </table>
        <p class="note">To count with a left join use <code>COUNT(r.reservation_id)</code>, not <code>COUNT(*)</code>. Otherwise a park with no reservations shows 1 instead of 0.</p>`,
      exercises: [
        { tag: 'Camping', prompt: 'Show every park <code>name</code> with its number of reservations, including parks with 0.', solution: 'SELECT pk.name, COUNT(r.reservation_id) FROM parks pk LEFT JOIN reservations r ON r.park_id = pk.park_id GROUP BY pk.park_id, pk.name;', hint: 'LEFT JOIN and COUNT(r.reservation_id).' },
        { tag: 'Camping', prompt: 'Show the <code>name</code> of parks that nobody has reserved.', solution: 'SELECT pk.name FROM parks pk LEFT JOIN reservations r ON r.park_id = pk.park_id WHERE r.reservation_id IS NULL;', hint: 'LEFT JOIN … WHERE r.reservation_id IS NULL' },
        { tag: 'Fishing', prompt: 'Show the <code>name</code> of fish species that have never been caught.', solution: 'SELECT s.name FROM fish_species s LEFT JOIN catches k ON k.species_id = s.species_id WHERE k.catch_id IS NULL;', hint: 'fish_species LEFT JOIN catches, keep rows where the catch is NULL.' },
        { tag: 'Cars', prompt: 'Show the <code>brand</code> and <code>model</code> of cars that have no listings.', solution: 'SELECT c.brand, c.model FROM cars c LEFT JOIN listings l ON l.car_id = c.car_id WHERE l.listing_id IS NULL;', hint: 'Same pattern, starting from cars.' },
        { tag: 'Raptors', prompt: 'Show the <code>name</code> of players on the roster who have not played in a game yet.', solution: 'SELECT p.name FROM players p LEFT JOIN box_scores b ON b.player_id = p.player_id WHERE b.game_id IS NULL;', hint: 'players LEFT JOIN box_scores WHERE b.game_id IS NULL' },
        { tag: 'Fishing', prompt: 'Show every camper\'s <code>name</code> and how many fish they have caught, including campers with 0.', solution: 'SELECT c.name, COUNT(k.catch_id) FROM campers c LEFT JOIN catches k ON k.camper_id = c.camper_id GROUP BY c.camper_id, c.name;', hint: 'LEFT JOIN catches and COUNT(k.catch_id).' }
      ]
    },
    {
      id: 'more-joins', group: 'Joining tables', title: 'Self joins and longer chains',
      blurb: 'A table joined to itself, and three-table paths.',
      body: `
        <p>A table can join to <strong>itself</strong>. In <code>campers</code>, <code>invited_by</code> holds the <code>camper_id</code> of another camper. Give the table two aliases and treat them as two tables:</p>
        <pre>SELECT c.name AS camper, i.name AS invited_by
FROM campers c
JOIN campers i ON i.camper_id = c.invited_by;</pre>
        <p>The "employees and their managers" interview question is exactly this.</p>
        <p>To answer a question, first work out the path between the tables. "Points each player scored at home" needs <code>box_scores → games</code> for the venue and <code>box_scores → players</code> for the name. "Trout caught per region" needs <code>catches → fish_species</code> and <code>catches → parks</code>.</p>
        <p class="note">Say the path out loud in an interview before you write anything. It shows you understand the data model, and it is where most mistakes get caught.</p>`,
      exercises: [
        { tag: 'Camping', prompt: 'For each camper who was invited, show their <code>name</code> and the name of the camper who invited them.', solution: 'SELECT c.name, i.name FROM campers c JOIN campers i ON i.camper_id = c.invited_by;', hint: 'JOIN campers i ON i.camper_id = c.invited_by' },
        { tag: 'Camping', prompt: 'Show each camper\'s <code>name</code> and how many people they invited. Only include campers who invited at least one person.', solution: 'SELECT i.name, COUNT(*) FROM campers c JOIN campers i ON i.camper_id = c.invited_by GROUP BY i.camper_id, i.name;', hint: 'Same self join, then GROUP BY the inviter.' },
        { tag: 'Raptors', prompt: 'Show each player\'s <code>name</code> and the total points they have scored in home games.', solution: "SELECT p.name, SUM(b.points) FROM box_scores b JOIN games g ON g.game_id = b.game_id JOIN players p ON p.player_id = b.player_id WHERE g.venue = 'home' GROUP BY p.player_id, p.name;", hint: "box_scores → games for venue, box_scores → players for name. WHERE g.venue = 'home'." },
        { tag: 'Camping', prompt: 'Show the 5 campers who have spent the most on camping: <code>name</code> and total cost (nights × nightly_fee, summed over their reservations), biggest spender first.', solution: 'SELECT c.name, SUM(r.nights * r.nightly_fee) AS spent FROM reservations r JOIN campers c ON c.camper_id = r.camper_id GROUP BY c.camper_id, c.name ORDER BY spent DESC LIMIT 5;', ordered: true, hint: 'SUM(r.nights * r.nightly_fee), GROUP BY camper, ORDER BY it DESC, LIMIT 5.' },
        { tag: 'Fishing', prompt: 'Show each park <code>region</code> and how many fish of the <code>Trout and salmon</code> family were caught there.', solution: "SELECT pk.region, COUNT(*) FROM catches k JOIN parks pk ON pk.park_id = k.park_id JOIN fish_species s ON s.species_id = k.species_id WHERE s.family = 'Trout and salmon' GROUP BY pk.region;", hint: 'catches → parks for region, catches → fish_species for family.' }
      ]
    },
    {
      id: 'case', group: 'Shaping results', title: 'CASE expressions',
      blurb: 'If / else inside a query.',
      body: `
        <p><code>CASE</code> is SQL's if / else. It returns one value per row.</p>
        <pre>SELECT model,
       CASE
         WHEN horsepower &lt; 200 THEN 'commuter'
         WHEN horsepower &lt; 300 THEN 'quick'
         ELSE 'fast'
       END AS feel
FROM cars;</pre>
        <p>Conditions are tested top to bottom and the first match wins.</p>
        <p>Put a CASE inside an aggregate to count different things side by side. This is called <strong>conditional aggregation</strong> and it comes up often:</p>
        <pre>SELECT COUNT(*) AS games,
       SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END) AS wins
FROM games;</pre>`,
      exercises: [
        { tag: 'Cars', prompt: 'Show each car <code>model</code> and a label: <code>commuter</code> under 200 horsepower, <code>quick</code> under 300, otherwise <code>fast</code>.', solution: "SELECT model, CASE WHEN horsepower < 200 THEN 'commuter' WHEN horsepower < 300 THEN 'quick' ELSE 'fast' END FROM cars;", hint: 'CASE WHEN … THEN … WHEN … THEN … ELSE … END' },
        { tag: 'Cars', prompt: 'Count how many models fall under each of those three labels. Show the label and the count.', solution: "SELECT CASE WHEN horsepower < 200 THEN 'commuter' WHEN horsepower < 300 THEN 'quick' ELSE 'fast' END AS feel, COUNT(*) FROM cars GROUP BY feel;", hint: 'GROUP BY the CASE expression, or its alias.' },
        { tag: 'Raptors', prompt: 'For home and away, show the <code>venue</code>, the number of games and the number of wins.', solution: "SELECT venue, COUNT(*), SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END) FROM games GROUP BY venue;", hint: "SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END)" },
        { tag: 'Raptors', prompt: 'For every game show the <code>game_date</code>, <code>opponent</code>, the margin (<code>raptors_pts - opponent_pts</code>) and a label: <code>big win</code> for a margin of 15 or more, <code>win</code> for any other win, <code>close loss</code> for a loss by 5 or fewer, otherwise <code>loss</code>.', solution: "SELECT game_date, opponent, raptors_pts - opponent_pts, CASE WHEN raptors_pts - opponent_pts >= 15 THEN 'big win' WHEN raptors_pts > opponent_pts THEN 'win' WHEN raptors_pts - opponent_pts >= -5 THEN 'close loss' ELSE 'loss' END FROM games;", hint: 'Test the biggest margin first: >= 15, then > 0, then >= -5, ELSE.' },
        { tag: 'Fishing', prompt: 'For each species that has been caught, show the species name, how many were released and how many were kept. <code>released</code> is 1 or 0.', solution: 'SELECT s.name, SUM(k.released), SUM(CASE WHEN k.released = 0 THEN 1 ELSE 0 END) FROM catches k JOIN fish_species s ON s.species_id = k.species_id GROUP BY s.species_id, s.name;', hint: 'SUM(k.released) counts the 1s. SUM(CASE WHEN k.released = 0 THEN 1 ELSE 0 END) counts the kept fish.' }
      ]
    },
    {
      id: 'subqueries', group: 'Shaping results', title: 'Subqueries',
      blurb: 'A query inside a query.',
      body: `
        <p>A subquery is a query in brackets inside another query.</p>
        <p><strong>Returning one value</strong>, used like a number:</p>
        <pre>SELECT model, horsepower FROM cars
WHERE horsepower &gt; (SELECT AVG(horsepower) FROM cars);</pre>
        <p><strong>Returning a list</strong>, used with <code>IN</code>:</p>
        <pre>SELECT name FROM parks
WHERE park_id IN (SELECT park_id FROM catches WHERE length_cm &gt; 100);</pre>
        <p><strong>Correlated</strong>: the inner query refers to the outer row and runs once per row. <code>EXISTS</code> asks "is there at least one matching row?"</p>
        <pre>SELECT c.model FROM cars c
WHERE NOT EXISTS (SELECT 1 FROM listings l WHERE l.car_id = c.car_id);</pre>
        <p class="note">Avoid <code>NOT IN</code> with a subquery that can return NULL: one NULL makes the whole test fail and you get zero rows. <code>NOT EXISTS</code> is the safe choice.</p>`,
      exercises: [
        { tag: 'Cars', prompt: 'Show the <code>brand</code>, <code>model</code> and <code>horsepower</code> of cars with more horsepower than the average car.', solution: 'SELECT brand, model, horsepower FROM cars WHERE horsepower > (SELECT AVG(horsepower) FROM cars);', hint: 'Compare against (SELECT AVG(horsepower) FROM cars).' },
        { tag: 'Raptors', prompt: 'Show the <code>game_date</code>, <code>opponent</code> and <code>raptors_pts</code> of games where the Raptors scored more than their season average.', solution: 'SELECT game_date, opponent, raptors_pts FROM games WHERE raptors_pts > (SELECT AVG(raptors_pts) FROM games);', hint: 'WHERE raptors_pts > (SELECT AVG(raptors_pts) FROM games)' },
        { tag: 'Camping', prompt: 'Show the <code>name</code> of campers who have booked at least one <code>backcountry</code> site. Each camper once.', solution: "SELECT name FROM campers WHERE camper_id IN (SELECT camper_id FROM reservations WHERE site_type = 'backcountry');", hint: 'WHERE camper_id IN (subquery on reservations)' },
        { tag: 'Camping', prompt: 'Using <code>NOT EXISTS</code>, show the <code>name</code> of parks that nobody has reserved.', solution: 'SELECT pk.name FROM parks pk WHERE NOT EXISTS (SELECT 1 FROM reservations r WHERE r.park_id = pk.park_id);', hint: 'WHERE NOT EXISTS (SELECT 1 FROM reservations r WHERE r.park_id = pk.park_id)' },
        { tag: 'Fishing', prompt: 'For each species, show the <code>species_id</code>, <code>length_cm</code> and <code>caught_on</code> of its longest catch. If two catches tie, show both.', solution: 'SELECT k.species_id, k.length_cm, k.caught_on FROM catches k WHERE k.length_cm = (SELECT MAX(k2.length_cm) FROM catches k2 WHERE k2.species_id = k.species_id);', hint: 'WHERE k.length_cm = (SELECT MAX(k2.length_cm) FROM catches k2 WHERE k2.species_id = k.species_id)' },
        { tag: 'Raptors', prompt: 'What is the highest-scoring game by any Raptor this season? Show the player\'s <code>name</code>, the <code>points</code> and the <code>game_date</code>.', solution: 'SELECT p.name, b.points, g.game_date FROM box_scores b JOIN players p ON p.player_id = b.player_id JOIN games g ON g.game_id = b.game_id WHERE b.points = (SELECT MAX(points) FROM box_scores);', hint: 'Join the three tables, then WHERE b.points = (SELECT MAX(points) FROM box_scores).' }
      ]
    },
    {
      id: 'set-operations', group: 'Shaping results', title: 'UNION and friends',
      blurb: 'Stack or compare two results.',
      body: `
        <p>Joins put tables side by side. <strong>Set operations</strong> stack one result on top of another. Both queries must return the same number of columns, with matching types.</p>
        <table class="ref">
          <tr><th>Operator</th><th>Result</th></tr>
          <tr><td><code>UNION</code></td><td>rows from either query, duplicates removed</td></tr>
          <tr><td><code>UNION ALL</code></td><td>rows from both queries, duplicates kept (faster)</td></tr>
          <tr><td><code>INTERSECT</code></td><td>only rows that appear in both</td></tr>
          <tr><td><code>EXCEPT</code></td><td>rows from the first that are not in the second (<code>MINUS</code> in Oracle)</td></tr>
        </table>
        <pre>SELECT city FROM campers
UNION
SELECT city FROM listings;</pre>
        <p class="note">"UNION or UNION ALL?" is a standard question. Use UNION ALL unless you need duplicates removed, because removing them costs a sort.</p>`,
      exercises: [
        { tag: 'Camping + Cars', prompt: 'Make one list of every city that appears in <code>campers</code> or in <code>listings</code>. Each city once, and leave out NULL.', solution: 'SELECT city FROM campers WHERE city IS NOT NULL UNION SELECT city FROM listings;', hint: 'SELECT city FROM campers WHERE city IS NOT NULL UNION SELECT city FROM listings' },
        { tag: 'Camping + Cars', prompt: 'Which cities have both a camper and a car listing?', solution: 'SELECT city FROM campers INTERSECT SELECT city FROM listings;', hint: 'INTERSECT' },
        { tag: 'Camping + Cars', prompt: 'Which cities have car listings but no camper?', solution: 'SELECT city FROM listings EXCEPT SELECT city FROM campers WHERE city IS NOT NULL;', hint: 'SELECT city FROM listings EXCEPT SELECT city FROM campers' },
        { tag: 'Raptors', prompt: 'Build a scoreboard with one row per team per game: the <code>game_date</code>, the team name and the points. Use the text <code>Toronto Raptors</code> for the Raptors rows.', solution: "SELECT game_date, 'Toronto Raptors', raptors_pts FROM games UNION ALL SELECT game_date, opponent, opponent_pts FROM games;", hint: "Two SELECTs from games joined by UNION ALL. The first uses the text 'Toronto Raptors' and raptors_pts, the second opponent and opponent_pts." }
      ]
    },
    {
      id: 'cte', group: 'Shaping results', title: 'CTEs: WITH',
      blurb: 'Name a step, then build on it.',
      body: `
        <p>A <strong>common table expression</strong> names a query so the next step can use it like a table. It turns a nested puzzle into steps you read top to bottom.</p>
        <pre>WITH per_player AS (
  SELECT player_id, AVG(points) AS ppg
  FROM box_scores
  GROUP BY player_id
)
SELECT ROUND(MAX(ppg), 1) AS best_ppg
FROM per_player;</pre>
        <p>You can define several, separated by commas, and later ones can use earlier ones. In an interview, building the answer as CTEs lets you explain your thinking one step at a time.</p>`,
      exercises: [
        { tag: 'Camping', prompt: 'Among campers who have booked at least once, what is the average number of reservations per camper? Round to 1 decimal.', solution: 'WITH per_camper AS (SELECT camper_id, COUNT(*) AS n FROM reservations GROUP BY camper_id) SELECT ROUND(AVG(n), 1) FROM per_camper;', hint: 'First a CTE with reservations per camper_id, then AVG over it.' },
        { tag: 'Camping', prompt: 'Show the <code>name</code> and reservation count of campers who have booked more than that average.', solution: 'WITH per_camper AS (SELECT camper_id, COUNT(*) AS n FROM reservations GROUP BY camper_id) SELECT c.name, p.n FROM per_camper p JOIN campers c ON c.camper_id = p.camper_id WHERE p.n > (SELECT AVG(n) FROM per_camper);', hint: 'Use the CTE twice: once joined to campers, once inside (SELECT AVG(n) FROM per_camper).' },
        { tag: 'Raptors', prompt: 'Show the <code>name</code>, points per game and minutes per game (both rounded to 1 decimal) of players who average at least 10 points and at least 20 minutes.', solution: 'WITH avgs AS (SELECT player_id, AVG(points) AS ppg, AVG(minutes) AS mpg FROM box_scores GROUP BY player_id) SELECT p.name, ROUND(a.ppg, 1), ROUND(a.mpg, 1) FROM avgs a JOIN players p ON p.player_id = a.player_id WHERE a.ppg >= 10 AND a.mpg >= 20;', hint: 'CTE: AVG(points) and AVG(minutes) per player_id. Then join to players and filter.' },
        { tag: 'Cars', prompt: 'Show each <code>brand</code> and its share of all listings as a percentage rounded to 1 decimal.', solution: 'WITH b AS (SELECT c.brand, COUNT(*) AS n FROM listings l JOIN cars c ON c.car_id = l.car_id GROUP BY c.brand) SELECT brand, ROUND(100.0 * n / (SELECT SUM(n) FROM b), 1) FROM b;', hint: 'CTE: listings per brand. Then 100.0 * n / (SELECT SUM(n) FROM the CTE).' }
      ]
    },
    {
      id: 'windows', group: 'Interview level', title: 'Window functions',
      blurb: 'Rank and compare rows without collapsing them.',
      body: `
        <p>GROUP BY collapses rows. A <strong>window function</strong> calculates across a set of rows but keeps every row. The <code>OVER (…)</code> part defines the window.</p>
        <pre>SELECT species_id, catch_id, length_cm,
       ROW_NUMBER() OVER (
         PARTITION BY species_id        -- restart for each species
         ORDER BY length_cm DESC        -- numbering order inside it
       ) AS rn
FROM catches;</pre>
        <table class="ref">
          <tr><th>Function</th><th>On tied values 311, 311, 302</th></tr>
          <tr><td><code>ROW_NUMBER()</code></td><td>1, 2, 3 (always unique)</td></tr>
          <tr><td><code>RANK()</code></td><td>1, 1, 3 (leaves a gap)</td></tr>
          <tr><td><code>DENSE_RANK()</code></td><td>1, 1, 2 (no gap)</td></tr>
        </table>
        <p>Also worth knowing: <code>SUM(x) OVER (ORDER BY game_date)</code> is a running total, and <code>LAG(x)</code> / <code>LEAD(x)</code> read the previous / next row.</p>
        <p><strong>Top N per group</strong> is the most asked window question. You cannot filter on a window function in WHERE, so wrap it in a CTE:</p>
        <pre>WITH ranked AS (
  SELECT …, ROW_NUMBER() OVER (PARTITION BY species_id ORDER BY length_cm DESC) AS rn
  FROM catches
)
SELECT * FROM ranked WHERE rn &lt;= 2;</pre>`,
      exercises: [
        { tag: 'Fishing', prompt: 'Show <code>species_id</code>, <code>catch_id</code>, <code>length_cm</code> and a row number that restarts for each species, longest catch first. Break ties by <code>catch_id</code>.', solution: 'SELECT species_id, catch_id, length_cm, ROW_NUMBER() OVER (PARTITION BY species_id ORDER BY length_cm DESC, catch_id) FROM catches;', hint: 'ROW_NUMBER() OVER (PARTITION BY species_id ORDER BY length_cm DESC, catch_id)' },
        { tag: 'Fishing', prompt: 'Show the 2 longest catches of each species: <code>species_id</code>, <code>catch_id</code>, <code>length_cm</code>. Break ties by <code>catch_id</code>.', solution: 'WITH r AS (SELECT species_id, catch_id, length_cm, ROW_NUMBER() OVER (PARTITION BY species_id ORDER BY length_cm DESC, catch_id) AS rn FROM catches) SELECT species_id, catch_id, length_cm FROM r WHERE rn <= 2;', hint: 'Put the previous query in a CTE and filter rn <= 2.' },
        { tag: 'Cars', prompt: 'Rank every car by horsepower, most powerful first. Show <code>model</code>, <code>horsepower</code>, then <code>RANK()</code>, then <code>DENSE_RANK()</code>.', solution: 'SELECT model, horsepower, RANK() OVER (ORDER BY horsepower DESC), DENSE_RANK() OVER (ORDER BY horsepower DESC) FROM cars;', hint: 'RANK() OVER (ORDER BY horsepower DESC) and the same with DENSE_RANK().' },
        { tag: 'Raptors', prompt: 'Show each game\'s <code>game_date</code>, <code>result</code> and the running total of wins up to and including that game. Oldest game first.', solution: "SELECT game_date, result, SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END) OVER (ORDER BY game_date) FROM games ORDER BY game_date;", ordered: true, hint: "SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END) OVER (ORDER BY game_date)" },
        { tag: 'Raptors', prompt: 'Show each game\'s <code>game_date</code>, <code>raptors_pts</code> and the change in points from the previous game (NULL for the first game). Oldest first.', solution: 'SELECT game_date, raptors_pts, raptors_pts - LAG(raptors_pts) OVER (ORDER BY game_date) FROM games ORDER BY game_date;', ordered: true, hint: 'raptors_pts - LAG(raptors_pts) OVER (ORDER BY game_date)' },
        { tag: 'Raptors', prompt: 'Show each player\'s best scoring game: <code>name</code>, <code>game_date</code> and <code>points</code>. If a player has two games tied for their best, show the earlier one.', solution: 'WITH r AS (SELECT player_id, game_id, points, ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY points DESC, game_id) AS rn FROM box_scores) SELECT p.name, g.game_date, r.points FROM r JOIN players p ON p.player_id = r.player_id JOIN games g ON g.game_id = r.game_id WHERE r.rn = 1;', hint: 'ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY points DESC, game_id) in a CTE, keep rn = 1, then join for the name and date.' }
      ]
    },
    {
      id: 'dates-text', group: 'Interview level', title: 'Dates and text',
      blurb: 'Months, date maths and string functions.',
      body: `
        <p>Date functions differ the most between databases. This practice database is SQLite. Learn the idea, and in an interview say that you would check the exact function name for the database in use.</p>
        <div class="scroll"><table class="ref">
          <tr><th>Task</th><th>SQLite (here)</th><th>PostgreSQL</th><th>MySQL</th></tr>
          <tr><td>Month of a date</td><td><code>strftime('%Y-%m', d)</code></td><td><code>TO_CHAR(d, 'YYYY-MM')</code></td><td><code>DATE_FORMAT(d, '%Y-%m')</code></td></tr>
          <tr><td>Year</td><td><code>strftime('%Y', d)</code></td><td><code>EXTRACT(YEAR FROM d)</code></td><td><code>YEAR(d)</code></td></tr>
          <tr><td>Add days</td><td><code>date(d, '+3 days')</code></td><td><code>d + INTERVAL '3 days'</code></td><td><code>DATE_ADD(d, INTERVAL 3 DAY)</code></td></tr>
          <tr><td>Days between</td><td><code>julianday(b) - julianday(a)</code></td><td><code>b - a</code></td><td><code>DATEDIFF(b, a)</code></td></tr>
          <tr><td>Today</td><td><code>date('now')</code></td><td><code>CURRENT_DATE</code></td><td><code>CURDATE()</code></td></tr>
        </table></div>
        <p>Text functions are more uniform: <code>UPPER</code>, <code>LOWER</code>, <code>LENGTH</code>, <code>TRIM</code>, <code>REPLACE</code>, <code>SUBSTR(text, start, length)</code>, and <code>||</code> to glue strings together (<code>CONCAT</code> in MySQL).</p>
        <pre>SELECT brand || ' ' || model AS car FROM cars;</pre>`,
      exercises: [
        { tag: 'Camping', prompt: 'For reservations with a <code>check_in</code> in 2026, show each month as <code>YYYY-MM</code> and the number of reservations. Earliest month first.', solution: "SELECT strftime('%Y-%m', check_in) AS month, COUNT(*) FROM reservations WHERE check_in >= '2026-01-01' AND check_in < '2027-01-01' GROUP BY month ORDER BY month;", ordered: true, hint: "strftime('%Y-%m', check_in), filtered to 2026, GROUP BY it, ORDER BY it." },
        { tag: 'Raptors', prompt: 'Show the Raptors\' record by month: the month as <code>YYYY-MM</code>, wins, then losses. Earliest month first.', solution: "SELECT strftime('%Y-%m', game_date) AS month, SUM(CASE WHEN result = 'W' THEN 1 ELSE 0 END), SUM(CASE WHEN result = 'L' THEN 1 ELSE 0 END) FROM games GROUP BY month ORDER BY month;", ordered: true, hint: "Group by strftime('%Y-%m', game_date) and use two SUM(CASE …) columns." },
        { tag: 'Camping', prompt: 'For every reservation show the <code>reservation_id</code>, the <code>check_in</code> date and the check-out date (check-in plus the number of nights).', solution: "SELECT reservation_id, check_in, date(check_in, '+' || nights || ' days') FROM reservations;", hint: "date(check_in, '+' || nights || ' days')" },
        { tag: 'Cars', prompt: 'For every listing that has sold, show the <code>listing_id</code> and the number of days it took to sell.', solution: 'SELECT listing_id, julianday(sold_on) - julianday(listed_on) FROM listings WHERE sold_on IS NOT NULL;', hint: 'julianday(sold_on) - julianday(listed_on), WHERE sold_on IS NOT NULL' },
        { tag: 'Camping', prompt: 'Show each email domain (the part after <code>@</code>) and how many campers use it.', solution: "SELECT SUBSTR(email, INSTR(email, '@') + 1) AS domain, COUNT(*) FROM campers GROUP BY domain;", hint: "SUBSTR(email, INSTR(email, '@') + 1), then GROUP BY it." },
        { tag: 'Raptors', prompt: 'Build a label for each player that looks like <code>#4 Scottie Barnes</code>: a hash, the jersey number, a space, then the name.', solution: "SELECT '#' || jersey || ' ' || name FROM players;", hint: "'#' || jersey || ' ' || name" }
      ]
    },
    {
      id: 'changing-data', group: 'Interview level', title: 'Changing data and tables',
      blurb: 'INSERT, UPDATE, DELETE, CREATE.',
      body: `
        <p>So far you have only read data. These statements change it. Every run here starts from a fresh copy of the database, so you cannot break anything.</p>
        <pre>INSERT INTO fish_species (name, family, native)
VALUES ('Black Crappie', 'Sunfish', 1);

UPDATE listings SET price = price - 500 WHERE listing_id = 12;

DELETE FROM catches WHERE length_cm &lt; 15;</pre>
        <p class="note"><code>UPDATE</code> and <code>DELETE</code> without a <code>WHERE</code> hit every row. Run the same WHERE as a SELECT first to see what you are about to change.</p>
        <p>Creating a table means choosing column types and <strong>constraints</strong>:</p>
        <pre>CREATE TABLE gear (
  gear_id   INTEGER PRIMARY KEY,               -- unique id for each row
  camper_id INTEGER NOT NULL
            REFERENCES campers(camper_id),     -- foreign key
  item      TEXT NOT NULL,
  bought_on TEXT DEFAULT CURRENT_DATE
);</pre>
        <p>An <strong>index</strong> makes lookups on a column fast, at the cost of slower writes:</p>
        <pre>CREATE INDEX idx_catches_species ON catches (species_id);</pre>
        <table class="ref">
          <tr><th>Command</th><th>What it removes</th></tr>
          <tr><td><code>DELETE</code></td><td>chosen rows; can be rolled back</td></tr>
          <tr><td><code>TRUNCATE</code></td><td>all rows, fast; the table stays</td></tr>
          <tr><td><code>DROP TABLE</code></td><td>the table itself</td></tr>
        </table>`,
      exercises: [
        { tag: 'Fishing', prompt: 'Add a new species: name <code>Black Crappie</code>, family <code>Sunfish</code>, native <code>1</code>.', solution: "INSERT INTO fish_species (name, family, native) VALUES ('Black Crappie', 'Sunfish', 1);", check: "SELECT name, family, native FROM fish_species WHERE name = 'Black Crappie';", hint: 'INSERT INTO fish_species (name, family, native) VALUES (…)' },
        { tag: 'Cars', prompt: 'Knock 1000 off the <code>price</code> of every listing in Toronto that has not sold.', solution: "UPDATE listings SET price = price - 1000 WHERE city = 'Toronto' AND sold_on IS NULL;", check: 'SELECT listing_id, price FROM listings ORDER BY listing_id;', hint: "UPDATE listings SET price = price - 1000 WHERE …" },
        { tag: 'Fishing', prompt: 'Delete every catch that was not weighed.', solution: 'DELETE FROM catches WHERE weight_kg IS NULL;', check: 'SELECT COUNT(*), COUNT(weight_kg) FROM catches;', hint: 'DELETE FROM catches WHERE weight_kg IS NULL' },
        { tag: 'Camping', prompt: 'Create a table <code>gear</code> with three columns in this order: <code>gear_id</code> (integer primary key), <code>camper_id</code> (integer), <code>item</code> (text).', solution: 'CREATE TABLE gear (gear_id INTEGER PRIMARY KEY, camper_id INTEGER, item TEXT);', check: "SELECT name, UPPER(type), pk FROM pragma_table_info('gear') ORDER BY cid;", hint: 'CREATE TABLE gear (gear_id INTEGER PRIMARY KEY, …)' },
        { tag: 'Cars', prompt: 'Create an index called <code>idx_listings_car</code> on the <code>car_id</code> column of <code>listings</code>.', solution: 'CREATE INDEX idx_listings_car ON listings (car_id);', check: "SELECT il.name, ii.name FROM pragma_index_list('listings') il JOIN pragma_index_info(il.name) ii WHERE il.name = 'idx_listings_car';", hint: 'CREATE INDEX idx_listings_car ON listings (car_id)' }
      ]
    },
    {
      id: 'classics', group: 'Interview level', title: 'Classic interview questions',
      blurb: 'The patterns that keep coming back.',
      body: `
        <p>These patterns show up again and again with different table names. If you can write each one without help, you are in good shape.</p>
        <ul>
          <li><strong>Second highest value</strong>: the max of everything below the max, or <code>DENSE_RANK() = 2</code>.</li>
          <li><strong>Find duplicates</strong>: <code>GROUP BY</code> the column, <code>HAVING COUNT(*) &gt; 1</code>.</li>
          <li><strong>Top N per group</strong>: <code>ROW_NUMBER()</code> or <code>RANK()</code> with <code>PARTITION BY</code> in a CTE, then filter.</li>
          <li><strong>Rows with no match</strong>: <code>LEFT JOIN … IS NULL</code> or <code>NOT EXISTS</code>.</li>
          <li><strong>Did both A and B</strong>: filter to A and B, group, <code>HAVING COUNT(DISTINCT …) = 2</code>.</li>
          <li><strong>Share of total</strong>: divide by a total from a subquery or <code>SUM(…) OVER ()</code>.</li>
          <li><strong>Streaks</strong> ("gaps and islands"): subtract two row numbers so each run of equal values gets its own group number.</li>
        </ul>
        <p>How to work in the room: repeat the question back, name the tables and the path between them, say what one row of the answer represents, then write. Mention edge cases out loud: ties, NULLs, duplicates.</p>`,
      exercises: [
        { tag: 'Cars', prompt: 'What is the second-highest horsepower figure in the <code>cars</code> table? One number.', solution: 'SELECT MAX(horsepower) FROM cars WHERE horsepower < (SELECT MAX(horsepower) FROM cars);', hint: 'MAX of everything smaller than the MAX.' },
        { tag: 'Camping', prompt: 'Find email addresses used by more than one camper. Show the <code>email</code> and how many campers share it.', solution: 'SELECT email, COUNT(*) FROM campers GROUP BY email HAVING COUNT(*) > 1;', hint: 'GROUP BY email HAVING COUNT(*) > 1' },
        { tag: 'Raptors', prompt: 'For every game, show who led the Raptors in scoring: <code>game_date</code>, player <code>name</code> and <code>points</code>. If two players tie for the lead, show both.', solution: 'WITH r AS (SELECT game_id, player_id, points, RANK() OVER (PARTITION BY game_id ORDER BY points DESC) AS rk FROM box_scores) SELECT g.game_date, p.name, r.points FROM r JOIN games g ON g.game_id = r.game_id JOIN players p ON p.player_id = r.player_id WHERE r.rk = 1;', hint: 'RANK() OVER (PARTITION BY game_id ORDER BY points DESC) in a CTE, keep rk = 1, then join for the date and name.' },
        { tag: 'Camping', prompt: 'Show the <code>name</code> of campers who have reserved at both <code>Algonquin</code> and <code>Killarney</code>.', solution: "SELECT c.name FROM campers c JOIN reservations r ON r.camper_id = c.camper_id JOIN parks pk ON pk.park_id = r.park_id WHERE pk.name IN ('Algonquin', 'Killarney') GROUP BY c.camper_id, c.name HAVING COUNT(DISTINCT pk.park_id) = 2;", hint: 'Keep reservations at those two parks, group by camper, HAVING COUNT(DISTINCT pk.park_id) = 2.' },
        { tag: 'Cars', prompt: 'For each <code>brand</code>, what percentage of its listings have sold? Round to 1 decimal.', solution: 'SELECT c.brand, ROUND(100.0 * COUNT(l.sold_on) / COUNT(*), 1) FROM listings l JOIN cars c ON c.car_id = l.car_id GROUP BY c.brand;', hint: 'COUNT(l.sold_on) counts only sold listings. Divide by COUNT(*) and multiply by 100.0.' },
        { tag: 'Camping', prompt: 'For each camper who has booked, show their <code>name</code>, the park name and the <code>check_in</code> date of their very first reservation. Break ties by <code>reservation_id</code>.', solution: 'WITH f AS (SELECT camper_id, park_id, check_in, ROW_NUMBER() OVER (PARTITION BY camper_id ORDER BY check_in, reservation_id) AS rn FROM reservations) SELECT c.name, pk.name, f.check_in FROM f JOIN campers c ON c.camper_id = f.camper_id JOIN parks pk ON pk.park_id = f.park_id WHERE f.rn = 1;', hint: 'ROW_NUMBER() OVER (PARTITION BY camper_id ORDER BY check_in, reservation_id), keep rn = 1, then join for the names.' },
        { tag: 'Raptors', prompt: 'Stretch question. What are the Raptors\' longest winning streak and longest losing streak? Show the <code>result</code> (W or L) and the length of its longest streak.', solution: 'WITH g AS (SELECT result, ROW_NUMBER() OVER (ORDER BY game_date) - ROW_NUMBER() OVER (PARTITION BY result ORDER BY game_date) AS grp FROM games), runs AS (SELECT result, grp, COUNT(*) AS n FROM g GROUP BY result, grp) SELECT result, MAX(n) FROM runs GROUP BY result;', hint: 'ROW_NUMBER() OVER (ORDER BY game_date) minus ROW_NUMBER() OVER (PARTITION BY result ORDER BY game_date) is the same number for every game in one streak. Group by result and that number, count, then take the MAX per result.' }
      ]
    }
  ];

  const CHEATSHEET = [
    {
      title: 'The order a query really runs in',
      html: `<ol class="order"><li><code>FROM</code> and <code>JOIN</code></li><li><code>WHERE</code></li><li><code>GROUP BY</code></li><li><code>HAVING</code></li><li><code>SELECT</code> (and window functions)</li><li><code>DISTINCT</code></li><li><code>ORDER BY</code></li><li><code>LIMIT</code></li></ol>
      <p>This explains why WHERE cannot use an alias from SELECT or an aggregate, and why ORDER BY can.</p>`
    },
    {
      title: 'Questions you will be asked in words',
      qa: [
        ['WHERE vs HAVING?', 'WHERE filters rows before grouping. HAVING filters groups after grouping and can use aggregates.'],
        ['INNER vs LEFT JOIN?', 'INNER keeps only matching pairs. LEFT keeps every row from the left table and fills NULLs where there is no match.'],
        ['UNION vs UNION ALL?', 'Both stack two results. UNION removes duplicates, which is slower. UNION ALL keeps everything.'],
        ['Primary key vs foreign key?', 'A primary key uniquely identifies a row; it cannot be NULL or repeat. A foreign key is a column that points at a primary key in another table.'],
        ['COUNT(*) vs COUNT(col)?', 'COUNT(*) counts rows. COUNT(col) counts rows where col is not NULL. COUNT(DISTINCT col) counts different values.'],
        ['RANK vs DENSE_RANK vs ROW_NUMBER?', 'On ties: ROW_NUMBER gives 1, 2, 3. RANK gives 1, 1, 3. DENSE_RANK gives 1, 1, 2.'],
        ['DELETE vs TRUNCATE vs DROP?', 'DELETE removes chosen rows. TRUNCATE empties the table quickly. DROP removes the table itself.'],
        ['What is an index?', 'A lookup structure on one or more columns that makes searches and joins on them fast, at the cost of slower writes and extra storage.'],
        ['What is normalization?', 'Splitting data into tables so each fact is stored once: the horsepower of a RAV4 lives only in cars, not on every listing. It prevents inconsistent copies. The cost is more joins.'],
        ['Subquery vs CTE?', 'Same power for most cases. A CTE has a name, reads top to bottom and can be reused in the query.'],
        ['What is a view?', 'A saved query you can select from like a table.'],
        ['What is a transaction? What does ACID mean?', 'A transaction is a group of statements that succeed or fail together (BEGIN … COMMIT, or ROLLBACK). ACID: Atomic (all or nothing), Consistent (rules always hold), Isolated (transactions do not see each other half done), Durable (committed data survives a crash).'],
        ['CHAR vs VARCHAR?', 'CHAR(n) is fixed length and padded. VARCHAR(n) stores only what you put in, up to n.'],
        ['How would you speed up a slow query?', 'Look at the execution plan (EXPLAIN), add indexes on filter and join columns, select only the columns you need, filter early, and avoid wrapping indexed columns in functions inside WHERE.']
      ]
    },
    {
      title: 'NULL traps',
      html: `<ul><li><code>x = NULL</code> is never true. Use <code>IS NULL</code>.</li><li><code>x &lt;&gt; 'a'</code> does not return rows where x is NULL.</li><li><code>NOT IN (…)</code> returns nothing if the list contains a NULL.</li><li>Aggregates skip NULLs. <code>AVG</code> divides by the non-NULL count.</li><li><code>COALESCE(x, 0)</code> swaps NULL for a default.</li></ul>`
    },
    {
      title: 'Skeleton to memorise',
      html: `<pre>WITH step AS (
  SELECT …
)
SELECT   col, AGG(x) AS total
FROM     table_a a
JOIN     table_b b ON b.id = a.b_id
WHERE    row filter
GROUP BY col
HAVING   group filter
ORDER BY total DESC
LIMIT    10;</pre>`
    }
  ];

  root.PracticeLessons = { LESSONS, CHEATSHEET };
})(typeof window !== 'undefined' ? window : globalThis);
