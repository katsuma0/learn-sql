// Practice database for Backcountry SQL.
//
// Real data
//   parks                         names, year established and area from Wikipedia (Dec 2026);
//                                 region, park_class and car_camping are general-knowledge labels.
//   players, games, box_scores    Toronto Raptors, from ESPN. See raptors-data.js.
//   fish_species                  real Ontario species.
//   cars                          real Toyota and Lexus models; horsepower and seats are
//                                 approximate figures for the current generation.
// Made up (generated the same way on every load)
//   campers, reservations, catches, listings
//   the auto finance tables, which are built by finance-data.js
(function (root) {
  const RAPTORS = root.RaptorsData;
  const FINANCE = root.FinanceData;

  // name, region, park_class, established, area_km2, car_camping, booking weight, fish (species ids, most common first)
  const PARKS = [
    ['Algonquin', 'Central', 'Natural Environment', 1893, 7723, 1, 12, [10, 9, 5, 2, 8]],
    ['Arrowhead', 'Central', 'Natural Environment', 1971, 12.37, 1, 4, [5, 10, 2, 8]],
    ['Awenda', 'Central', 'Natural Environment', 1975, 29.15, 1, 3, [5, 3, 1, 2, 7]],
    ['Bon Echo', 'Southeast', 'Natural Environment', 1965, 66.43, 1, 5, [9, 5, 6, 3, 1, 2]],
    ['Charleston Lake', 'Southeast', 'Natural Environment', 1972, 23.53, 1, 3, [9, 5, 6, 3, 2]],
    ['Frontenac', 'Southeast', 'Natural Environment', 1974, 52.14, 0, 3, [6, 5, 3, 2, 10, 8]],
    ['Grundy Lake', 'Central', 'Natural Environment', 1959, 36.14, 1, 4, [5, 6, 3, 1, 8, 7]],
    ['Kawartha Highlands', 'Central', 'Natural Environment', 1989, 375.87, 0, 4, [5, 6, 9, 4, 2]],
    ['Killarney', 'Northeast', 'Wilderness', 1964, 493.25, 1, 7, [5, 3, 9, 2]],
    ['Killbear', 'Central', 'Natural Environment', 1960, 17.6, 1, 6, [5, 3, 1, 9, 7]],
    ['Lady Evelyn-Smoothwater', 'Northeast', 'Wilderness', 1973, 724, 0, 1, [10, 1, 3, 5, 9]],
    ['Lake Superior', 'Northeast', 'Natural Environment', 1944, 1556.46, 1, 3, [10, 9, 11, 13, 14]],
    ['Long Point', 'Southwest', 'Recreational', 1921, 1.5, 1, 2, [6, 5, 2, 3, 15]],
    ['MacGregor Point', 'Southwest', 'Natural Environment', 1975, 12.04, 1, 3, [5, 11, 13, 2, 14]],
    ['Neys', 'Northwest', 'Natural Environment', 1965, 53.83, 1, 1, [9, 11, 3, 1, 14]],
    ['Pinery', 'Southwest', 'Natural Environment', 1957, 25.32, 1, 6, [2, 5, 15, 11, 6]],
    ['Polar Bear', 'Far North', 'Wilderness', 1970, 23552, 0, 0, []],
    ["Presqu'ile", 'Southeast', 'Natural Environment', 1922, 9.37, 1, 3, [2, 12, 13, 5, 3, 11]],
    ['Quetico', 'Northwest', 'Wilderness', 1913, 4760, 1, 3, [1, 3, 5, 9]],
    ['Rondeau', 'Southwest', 'Natural Environment', 1894, 32.54, 1, 2, [6, 2, 3, 15, 8]],
    ['Sandbanks', 'Southeast', 'Natural Environment', 1970, 15.51, 1, 6, [2, 5, 3, 1, 6]],
    ['Silent Lake', 'Central', 'Natural Environment', 1977, 16.1, 1, 3, [9, 5, 6, 8]],
    ['Sleeping Giant', 'Northwest', 'Natural Environment', 1944, 243.91, 1, 2, [3, 1, 5, 9, 11]],
    ['Wabakimi', 'Northwest', 'Wilderness', 1983, 8920.61, 0, 1, [1, 3, 9, 14]],
    ['Wasaga Beach', 'Central', 'Recreational', 1959, 18.44, 0, 0, []], // day use only: nobody camps here
    ['Woodland Caribou', 'Northwest', 'Wilderness', 1983, 4500, 0, 1, [1, 3, 9]]
  ];
  // Parks where a car-camping park also has backcountry sites.
  const HAS_BACKCOUNTRY = ['Algonquin', 'Killarney', 'Quetico', 'Lake Superior', 'Sleeping Giant', 'Bon Echo', 'Charleston Lake'];

  // name, family, native to Ontario, [min cm, max cm], weight factor
  const SPECIES = [
    ['Walleye', 'Perch', 1, [32, 72], 0.96],
    ['Yellow Perch', 'Perch', 1, [16, 33], 1.3],
    ['Northern Pike', 'Pike', 1, [45, 105], 0.7],
    ['Muskellunge', 'Pike', 1, [80, 125], 0.72],
    ['Smallmouth Bass', 'Sunfish', 1, [25, 52], 1.5],
    ['Largemouth Bass', 'Sunfish', 1, [25, 54], 1.7],
    ['Rock Bass', 'Sunfish', 1, [14, 26], 1.9],
    ['Pumpkinseed', 'Sunfish', 1, [10, 20], 2.2],
    ['Lake Trout', 'Trout and salmon', 1, [40, 88], 1.05],
    ['Brook Trout', 'Trout and salmon', 1, [20, 46], 1.1],
    ['Rainbow Trout', 'Trout and salmon', 0, [35, 75], 1.1],
    ['Brown Trout', 'Trout and salmon', 0, [35, 70], 1.2],
    ['Chinook Salmon', 'Trout and salmon', 0, [60, 102], 1.2],
    ['Lake Whitefish', 'Trout and salmon', 1, [35, 58], 1.1],
    ['Channel Catfish', 'Catfish', 1, [35, 75], 1.2],
    ['Lake Sturgeon', 'Sturgeon', 1, [0, 0], 0] // protected: never in the catch log
  ];

  // id, name, email, city, joined, invited_by, trips weight, angler level, backcountry lean
  const CAMPERS = [
    [1, 'Priya Sharma', 'priya.sharma@canoemail.ca', 'Toronto', '2021-04-12', null, 5, 0.6, 0.2],
    [2, 'Marcus Bell', 'marcus.bell@northpost.ca', 'Hamilton', '2021-05-30', null, 4, 0.9, 0.3],
    [3, 'Sophie Tremblay', 'sophie.tremblay@trailbox.com', 'Ottawa', '2021-07-18', 1, 5, 0.3, 0.5],
    [4, 'Kenji Watanabe', 'kenji.watanabe@canoemail.ca', 'Toronto', '2021-09-03', 1, 6, 0.9, 0.6],
    [5, 'Aaliyah Grant', 'aaliyah.grant@northpost.ca', 'Mississauga', '2022-02-11', 2, 3, 0, 0.1],
    [6, 'Tom Kowalski', 'tom.kowalski@trailbox.com', 'Barrie', '2022-03-27', null, 6, 0.9, 0.4],
    [7, 'Mei-Ling Chen', 'meiling.chen@canoemail.ca', 'Markham', '2022-05-06', 4, 3, 0.3, 0.2],
    [8, 'Darnell Brooks', 'darnell.brooks@northpost.ca', 'Toronto', '2022-06-19', 1, 4, 0.6, 0.3],
    [9, 'Hannah Lavoie', 'hannah.lavoie@trailbox.com', 'Sudbury', '2022-08-01', 6, 5, 0.9, 0.7],
    [10, 'Omar Haddad', 'omar.haddad@canoemail.ca', 'London', '2022-09-14', null, 3, 0.6, 0.1],
    [11, 'Rachel Nguyen', 'rachel.nguyen@northpost.ca', 'Kingston', '2023-01-22', 3, 4, 0.3, 0.4],
    [12, 'Lucas Ferreira', 'lucas.ferreira@trailbox.com', null, '2023-03-05', 8, 2, 0.6, 0.2],
    [13, 'Emily MacDonald', 'emily.macdonald@canoemail.ca', 'Thunder Bay', '2023-04-17', 9, 4, 0.9, 0.8],
    [14, 'Jamal Idris', 'jamal.idris@northpost.ca', 'Toronto', '2023-05-29', 8, 3, 0, 0.2],
    [15, 'Chloe Bouchard', 'chloe.bouchard@trailbox.com', 'Ottawa', '2023-07-08', 3, 3, 0.3, 0.3],
    [16, 'Ravi Patel', 'ravi.patel@canoemail.ca', 'Brampton', '2023-08-20', 5, 2, 0.6, 0.1],
    [17, 'Nora Lindqvist', 'nora.lindqvist@northpost.ca', null, '2024-02-02', null, 3, 0.9, 0.5],
    [18, 'Ethan Clarke', 'ethan.clarke@trailbox.com', 'Peterborough', '2024-04-13', 6, 4, 0.6, 0.4],
    [19, 'Fatima Yusuf', 'fatima.yusuf@canoemail.ca', 'Mississauga', '2024-05-25', 5, 2, 0, 0.1],
    [20, 'Owen Fraser', 'owen.fraser@northpost.ca', 'North Bay', '2024-06-30', 9, 3, 0.9, 0.6],
    [21, 'Zoe Papadakis', 'zoe.papadakis@trailbox.com', 'Guelph', '2025-03-15', 10, 2, 0.3, 0.2],
    [22, 'Marc Bell', 'marcus.bell@northpost.ca', 'Hamilton', '2025-05-04', null, 0, 0, 0],   // second account, same email as 2
    [23, 'Isla Moreau', 'isla.moreau@canoemail.ca', 'Kingston', '2025-06-21', 11, 0, 0, 0],   // joined, never booked
    [24, 'P. Sharma', 'priya.sharma@canoemail.ca', null, '2025-08-09', null, 0, 0, 0]         // second account, same email as 1
  ];

  // brand, model, body_style, powertrain, horsepower, seats, built_in, [rough new price, first model year, listing weight]
  const CARS = [
    ['Toyota', 'Corolla', 'Sedan', 'Gas', 169, 5, 'USA', [26000, 2016, 9]],
    ['Toyota', 'Corolla Cross', 'SUV', 'Gas', 169, 5, 'USA', [31000, 2022, 4]],
    ['Toyota', 'Camry', 'Sedan', 'Hybrid', 225, 5, 'USA', [37000, 2016, 7]],
    ['Toyota', 'Prius', 'Hatchback', 'Hybrid', 194, 5, 'Japan', [38000, 2016, 3]],
    ['Toyota', 'Prius Prime', 'Hatchback', 'Plug-in hybrid', 220, 5, 'Japan', [45000, 2017, 1]],
    ['Toyota', 'Crown', 'Sedan', 'Hybrid', 236, 5, 'Japan', [52000, 2023, 1]],
    ['Toyota', 'GR86', 'Coupe', 'Gas', 228, 4, 'Japan', [34000, 2022, 2]],
    ['Toyota', 'GR Corolla', 'Hatchback', 'Gas', 300, 5, 'Japan', [49000, 2023, 2]],
    ['Toyota', 'GR Supra', 'Coupe', 'Gas', 382, 2, 'Austria', [72000, 2020, 2]],
    ['Toyota', 'RAV4', 'SUV', 'Gas', 203, 5, 'Canada', [36000, 2016, 10]],
    ['Toyota', 'RAV4 Hybrid', 'SUV', 'Hybrid', 219, 5, 'Canada', [40000, 2016, 8]],
    ['Toyota', 'RAV4 Prime', 'SUV', 'Plug-in hybrid', 302, 5, 'Japan', [55000, 2021, 2]],
    ['Toyota', 'Highlander', 'SUV', 'Gas', 265, 8, 'USA', [50000, 2016, 5]],
    ['Toyota', 'Grand Highlander', 'SUV', 'Gas', 265, 8, 'USA', [56000, 2024, 2]],
    ['Toyota', '4Runner', 'SUV', 'Gas', 278, 5, 'Japan', [58000, 2016, 4]],
    ['Toyota', 'Land Cruiser', 'SUV', 'Hybrid', 326, 5, 'Japan', [72000, 2024, 1]],
    ['Toyota', 'Sequoia', 'SUV', 'Hybrid', 437, 8, 'USA', [85000, 2023, 1]],
    ['Toyota', 'Tacoma', 'Truck', 'Gas', 278, 5, 'Mexico', [48000, 2016, 6]],
    ['Toyota', 'Tundra', 'Truck', 'Gas', 389, 5, 'USA', [62000, 2016, 4]],
    ['Toyota', 'Sienna', 'Minivan', 'Hybrid', 245, 8, 'USA', [50000, 2016, 4]],
    ['Toyota', 'bZ4X', 'SUV', 'Electric', 201, 5, 'Japan', [50000, 2023, 2]],
    ['Lexus', 'IS 350', 'Sedan', 'Gas', 311, 5, 'Japan', [56000, 2016, 3]],
    ['Lexus', 'IS 500', 'Sedan', 'Gas', 472, 5, 'Japan', [78000, 2022, 1]],
    ['Lexus', 'ES 350', 'Sedan', 'Gas', 302, 5, null, [52000, 2016, 3]],
    ['Lexus', 'LS 500', 'Sedan', 'Gas', 416, 5, 'Japan', [115000, 2018, 0]],
    ['Lexus', 'RC 350', 'Coupe', 'Gas', 311, 4, 'Japan', [62000, 2016, 1]],
    ['Lexus', 'LC 500', 'Coupe', 'Gas', 471, 4, 'Japan', [125000, 2018, 0]],
    ['Lexus', 'UX 300h', 'SUV', 'Hybrid', 196, 5, 'Japan', [46000, 2025, 1]],
    ['Lexus', 'NX 350', 'SUV', 'Gas', 275, 5, 'Canada', [56000, 2022, 4]],
    ['Lexus', 'NX 350h', 'SUV', 'Hybrid', 240, 5, 'Canada', [58000, 2022, 3]],
    ['Lexus', 'RX 350', 'SUV', 'Gas', 275, 5, 'Canada', [65000, 2016, 6]],
    ['Lexus', 'RX 350h', 'SUV', 'Hybrid', 246, 5, 'Canada', [68000, 2023, 2]],
    ['Lexus', 'RX 500h', 'SUV', 'Hybrid', 366, 5, 'Canada', [85000, 2023, 1]],
    ['Lexus', 'TX 350', 'SUV', 'Gas', 275, 7, 'USA', [72000, 2024, 1]],
    ['Lexus', 'GX 550', 'SUV', 'Gas', 349, 7, 'Japan', [92000, 2024, 2]],
    ['Lexus', 'LX 600', 'SUV', 'Gas', 409, 7, 'Japan', [125000, 2022, 0]],
    ['Lexus', 'RZ 450e', 'SUV', 'Electric', 308, 5, 'Japan', [68000, 2023, 1]]
  ];
  const LISTING_CITIES = [['Toronto', 9], ['Mississauga', 6], ['Brampton', 4], ['Markham', 4], ['Vaughan', 3], ['Ottawa', 5],
    ['Hamilton', 4], ['London', 3], ['Kitchener', 3], ['Barrie', 2], ['Sudbury', 2], ['Thunder Bay', 1], ['Windsor', 2], ['Kingston', 2], ['Oshawa', 2]];
  const COLOURS = [['White', 6], ['Black', 5], ['Silver', 4], ['Grey', 5], ['Blue', 3], ['Red', 2], ['Green', 1]];

  const SCHEMA = `
    CREATE TABLE parks (
      park_id     INTEGER PRIMARY KEY,
      name        TEXT NOT NULL,
      region      TEXT NOT NULL,
      park_class  TEXT NOT NULL,
      established INTEGER NOT NULL,
      area_km2    REAL NOT NULL,
      car_camping INTEGER NOT NULL
    );
    CREATE TABLE campers (
      camper_id  INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      email      TEXT NOT NULL,
      city       TEXT,
      joined     TEXT NOT NULL,
      invited_by INTEGER REFERENCES campers(camper_id)
    );
    CREATE TABLE reservations (
      reservation_id INTEGER PRIMARY KEY,
      camper_id      INTEGER NOT NULL REFERENCES campers(camper_id),
      park_id        INTEGER NOT NULL REFERENCES parks(park_id),
      check_in       TEXT NOT NULL,
      nights         INTEGER NOT NULL,
      site_type      TEXT NOT NULL,
      party_size     INTEGER NOT NULL,
      nightly_fee    REAL NOT NULL
    );
    CREATE TABLE fish_species (
      species_id INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      family     TEXT NOT NULL,
      native     INTEGER NOT NULL
    );
    CREATE TABLE catches (
      catch_id   INTEGER PRIMARY KEY,
      camper_id  INTEGER NOT NULL REFERENCES campers(camper_id),
      park_id    INTEGER NOT NULL REFERENCES parks(park_id),
      species_id INTEGER NOT NULL REFERENCES fish_species(species_id),
      caught_on  TEXT NOT NULL,
      length_cm  REAL NOT NULL,
      weight_kg  REAL,
      released   INTEGER NOT NULL
    );
    CREATE TABLE players (
      player_id  INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      position   TEXT,
      jersey     INTEGER,
      age        INTEGER,
      height_cm  INTEGER,
      weight_kg  INTEGER,
      college    TEXT,
      country    TEXT,
      experience INTEGER,
      salary_usd INTEGER
    );
    CREATE TABLE games (
      game_id      INTEGER PRIMARY KEY,
      game_date    TEXT NOT NULL,
      opponent     TEXT NOT NULL,
      venue        TEXT NOT NULL,
      result       TEXT NOT NULL,
      raptors_pts  INTEGER NOT NULL,
      opponent_pts INTEGER NOT NULL,
      overtime     INTEGER NOT NULL,
      attendance   INTEGER,
      nba_cup      INTEGER NOT NULL
    );
    CREATE TABLE box_scores (
      game_id    INTEGER NOT NULL REFERENCES games(game_id),
      player_id  INTEGER NOT NULL REFERENCES players(player_id),
      starter    INTEGER NOT NULL,
      minutes    INTEGER NOT NULL,
      points     INTEGER NOT NULL,
      rebounds   INTEGER NOT NULL,
      assists    INTEGER NOT NULL,
      steals     INTEGER NOT NULL,
      blocks     INTEGER NOT NULL,
      turnovers  INTEGER NOT NULL,
      fg_made    INTEGER NOT NULL,
      fg_att     INTEGER NOT NULL,
      three_made INTEGER NOT NULL,
      three_att  INTEGER NOT NULL,
      ft_made    INTEGER NOT NULL,
      ft_att     INTEGER NOT NULL,
      fouls      INTEGER NOT NULL,
      plus_minus INTEGER NOT NULL,
      PRIMARY KEY (game_id, player_id)
    );
    CREATE TABLE cars (
      car_id     INTEGER PRIMARY KEY,
      brand      TEXT NOT NULL,
      model      TEXT NOT NULL,
      body_style TEXT NOT NULL,
      powertrain TEXT NOT NULL,
      horsepower INTEGER NOT NULL,
      seats      INTEGER NOT NULL,
      built_in   TEXT
    );
    CREATE TABLE listings (
      listing_id INTEGER PRIMARY KEY,
      car_id     INTEGER NOT NULL REFERENCES cars(car_id),
      model_year INTEGER NOT NULL,
      km         INTEGER NOT NULL,
      price      INTEGER NOT NULL,
      colour     TEXT NOT NULL,
      city       TEXT NOT NULL,
      seller     TEXT NOT NULL,
      listed_on  TEXT NOT NULL,
      sold_on    TEXT
    );`;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pad = n => String(n).padStart(2, '0');
  const iso = ms => { const d = new Date(ms); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  const addDays = (date, n) => iso(Date.parse(date + 'T00:00:00Z') + n * 86400000);

  // Random helpers with their own seed, so each data set comes out the same on every load.
  function makeTools(db, seed) {
    const rand = mulberry32(seed);
    const int = n => Math.floor(rand() * n);
    const weighted = pairs => { // pairs: [value, weight]
      let total = 0; for (const p of pairs) total += p[1];
      let r = rand() * total;
      for (const p of pairs) { r -= p[1]; if (r < 0) return p[0]; }
      return pairs[pairs.length - 1][0];
    };
    const insert = (sql, rows) => { const st = db.prepare(sql); rows.forEach(r => st.run(r)); st.free(); };
    return { rand, int, weighted, insert, pad, addDays };
  }

  function buildDatabase(SQL) {
    const db = new SQL.Database();
    const { rand, int, weighted, insert } = makeTools(db, 416905);

    db.run(SCHEMA + FINANCE.SCHEMA);
    db.run('BEGIN');

    // ---- real tables
    insert('INSERT INTO parks VALUES (?,?,?,?,?,?,?)', PARKS.map((p, i) => [i + 1, p[0], p[1], p[2], p[3], p[4], p[5]]));
    insert('INSERT INTO fish_species VALUES (?,?,?,?)', SPECIES.map((s, i) => [i + 1, s[0], s[1], s[2]]));
    insert('INSERT INTO cars VALUES (?,?,?,?,?,?,?,?)', CARS.map((c, i) => [i + 1, c[0], c[1], c[2], c[3], c[4], c[5], c[6]]));
    insert('INSERT INTO players VALUES (?,?,?,?,?,?,?,?,?,?,?)', RAPTORS.players);
    insert('INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?)', RAPTORS.games);
    insert('INSERT INTO box_scores VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', RAPTORS.box);

    // ---- made-up camping club
    insert('INSERT INTO campers VALUES (?,?,?,?,?,?)', CAMPERS.map(c => c.slice(0, 6)));

    const parkPairs = PARKS.map((p, i) => [i, p[6]]);
    const camperPairs = CAMPERS.map(c => [c, c[6]]);
    const reservations = [];
    while (reservations.length < 170) {
      const camper = weighted(camperPairs);
      const pi = weighted(parkPairs);
      const park = PARKS[pi];
      const lean = camper[8];
      if (!park[5] && rand() > lean + 0.2) continue; // paddle-in parks suit some people more than others
      const year = weighted([[2024, 28], [2025, 34], [2026, 38]]);
      const month = weighted([[5, 1], [6, 2], [7, 4], [8, 4], [9, 2], [10, 1]]);
      const day = 1 + int(month === 6 || month === 9 ? 30 : 31);
      const checkIn = year + '-' + pad(month) + '-' + pad(day);
      if (checkIn < camper[4] || checkIn > '2026-10-20') continue; // no trips before joining the club
      let type = 'car';
      if (!park[5]) type = 'backcountry';
      else if (HAS_BACKCOUNTRY.includes(park[0]) && rand() < lean) type = 'backcountry';
      else if (rand() < 0.14) type = 'roofed';
      const nights = type === 'backcountry' ? 2 + int(5) : type === 'roofed' ? 2 + int(2) : weighted([[1, 2], [2, 5], [3, 4], [4, 2], [5, 1], [7, 1]]);
      const party = type === 'backcountry' ? 1 + int(4) : 1 + int(6);
      const fee = type === 'backcountry' ? 12.5 * party : type === 'roofed' ? weighted([[98, 1], [124, 1], [147.5, 1]]) : weighted([[43.5, 1], [48, 1], [54.25, 1]]);
      reservations.push({ camper, pi, checkIn, nights, type, party, fee });
    }
    reservations.sort((a, b) => (a.checkIn < b.checkIn ? -1 : a.checkIn > b.checkIn ? 1 : a.camper[0] - b.camper[0]));
    insert('INSERT INTO reservations VALUES (?,?,?,?,?,?,?,?)',
      reservations.map((r, i) => [i + 1, r.camper[0], r.pi + 1, r.checkIn, r.nights, r.type, r.party, r.fee]));

    // ---- made-up catch log: fish are caught on camping trips
    const catches = [];
    reservations.forEach(r => {
      const level = r.camper[7], fish = PARKS[r.pi][7];
      if (!level || !fish.length) return;
      for (let n = 0; n < r.nights; n++) {
        let tries = rand() < level * 0.6 ? 1 : 0;
        if (tries && rand() < level * 0.3) tries = 2;
        for (let k = 0; k < tries; k++) {
          const sid = weighted(fish.map((id, j) => [id, fish.length - j]));
          const sp = SPECIES[sid - 1];
          const len = Math.round((sp[3][0] + (sp[3][1] - sp[3][0]) * Math.pow(rand(), 1.4)) * 2) / 2;
          const weight = rand() < 0.22 ? null : Math.round(sp[4] * 1e-5 * len * len * len * (0.9 + rand() * 0.2) * 100) / 100;
          const released = sid === 4 ? 1 : rand() < 0.55 ? 1 : 0;
          catches.push([r.camper[0], r.pi + 1, sid, addDays(r.checkIn, n), len, weight, released]);
        }
      }
    });
    catches.sort((a, b) => (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[0] - b[0]));
    insert('INSERT INTO catches VALUES (?,?,?,?,?,?,?,?)', catches.map((c, i) => [i + 1].concat(c)));

    // ---- made-up used car listings
    const carPairs = CARS.map((c, i) => [i, c[7][2]]);
    const listStart = Date.parse('2026-06-15T00:00:00Z');
    const listings = [];
    while (listings.length < 240) {
      const ci = weighted(carPairs);
      const meta = CARS[ci][7];
      const year = Math.max(meta[1], 2016) + int(2026 - Math.max(meta[1], 2016)); // up to 2025
      const age = 2026 - year;
      const km = Math.max(3000, Math.round((age + 0.3) * (11000 + rand() * 11000) / 100) * 100);
      const seller = rand() < 0.7 ? 'Dealer' : 'Private';
      let price = meta[0] * Math.pow(0.89, age) * (1 - Math.min(0.22, km / 1500000)) * (0.94 + rand() * 0.12);
      price = seller === 'Dealer' ? Math.round(price / 1000) * 1000 - 5 : Math.round(price / 100) * 100;
      const listedMs = listStart + int(176) * 86400000; // through 2026-12-07
      const listed = iso(listedMs);
      let sold = null;
      if (rand() < 0.62) { const s = iso(listedMs + (2 + int(44)) * 86400000); if (s <= '2026-12-10') sold = s; }
      listings.push([ci + 1, year, km, price, weighted(COLOURS), weighted(LISTING_CITIES), seller, listed, sold]);
    }
    listings.sort((a, b) => (a[7] < b[7] ? -1 : a[7] > b[7] ? 1 : a[0] - b[0]));
    insert('INSERT INTO listings VALUES (?,?,?,?,?,?,?,?,?,?)', listings.map((l, i) => [i + 1].concat(l)));

    // ---- made-up auto finance book: the dealers finance the same Toyota and Lexus models
    FINANCE.build(db, makeTools(db, 2026), CARS.map((c, i) => ({ id: i + 1, brand: c[0], price: c[7][0], weight: c[7][2] + 1 })));

    db.run('COMMIT');
    return db;
  }

  const TABLE_GROUPS = [
    {
      title: 'Ontario parks, camping and fishing', key: 'outdoors',
      tables: [
        ['parks', 'real', '26 Ontario provincial parks. car_camping is 1 or 0.'],
        ['campers', 'made up', 'Members of a camping club. invited_by points at another camper.'],
        ['reservations', 'made up', 'One row per camping trip booked. site_type is car, backcountry or roofed.'],
        ['fish_species', 'real', 'Ontario sport fish. native is 1 or 0.'],
        ['catches', 'made up', 'The club catch log. weight_kg is NULL when the fish was not weighed.']
      ]
    },
    {
      title: 'Toronto Raptors ' + RAPTORS.season, key: 'raptors',
      tables: [
        ['players', 'real', 'Current roster. salary_usd is NULL where none is listed.'],
        ['games', 'real', 'Every game played so far. venue is home or away, result is W or L.'],
        ['box_scores', 'real', 'One row per player per game they played in.']
      ]
    },
    {
      title: 'Toyota and Lexus', key: 'cars',
      tables: [
        ['cars', 'real', 'Models sold in Canada. Horsepower and seats are approximate, for the current generation.'],
        ['listings', 'made up', 'Used car ads across Ontario. sold_on is NULL while the car is still for sale.']
      ]
    },
    FINANCE.GROUP
  ];

  root.PracticeData = {
    buildDatabase, TABLE_GROUPS,
    raptors: { season: RAPTORS.season, fetched: RAPTORS.fetched, record: RAPTORS.record },
    financeAsOf: FINANCE.AS_OF
  };
})(typeof window !== 'undefined' ? window : globalThis);
