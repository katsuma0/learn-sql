// A made-up auto finance book for Backcountry SQL: dealers, customers, credit applications,
// loan and lease contracts, monthly payments, month-end status and charge-offs.
//
// None of it is real. No real lender, dealer or person is described. Late-payment and loss rates are
// set far higher than a real prime book so that a few hundred contracts give you something to count.
//
// Problems planted on purpose, for the data-quality lesson:
//   applications   5 double submissions (same customer, dealer, car and day), 3 impossible credit scores
//   customers      6 hand-typed cities with stray spaces or odd capitals; some missing income and employment
//   chargeoffs     1 contract is marked charged_off but has no row here
//
// data.js calls FinanceData.build() while it builds the practice database.
(function (root) {
  const AS_OF = '2026-11-30'; // everything is "as of" this month end

  const SCHEMA = `
    CREATE TABLE dealers (
      dealer_id INTEGER PRIMARY KEY,
      name      TEXT NOT NULL,
      brand     TEXT NOT NULL,
      city      TEXT NOT NULL,
      province  TEXT NOT NULL
    );
    CREATE TABLE customers (
      customer_id    INTEGER PRIMARY KEY,
      name           TEXT NOT NULL,
      city           TEXT NOT NULL,
      province       TEXT NOT NULL,
      employment     TEXT,
      annual_income  INTEGER,
      customer_since TEXT NOT NULL
    );
    CREATE TABLE applications (
      application_id   INTEGER PRIMARY KEY,
      customer_id      INTEGER NOT NULL REFERENCES customers(customer_id),
      dealer_id        INTEGER NOT NULL REFERENCES dealers(dealer_id),
      car_id           INTEGER NOT NULL REFERENCES cars(car_id),
      applied_on       TEXT NOT NULL,
      product          TEXT NOT NULL,
      amount_requested INTEGER NOT NULL,
      credit_score     INTEGER,
      decision         TEXT NOT NULL,
      decided_on       TEXT
    );
    CREATE TABLE contracts (
      contract_id     INTEGER PRIMARY KEY,
      application_id  INTEGER NOT NULL REFERENCES applications(application_id),
      customer_id     INTEGER NOT NULL REFERENCES customers(customer_id),
      dealer_id       INTEGER NOT NULL REFERENCES dealers(dealer_id),
      car_id          INTEGER NOT NULL REFERENCES cars(car_id),
      product         TEXT NOT NULL,
      start_date      TEXT NOT NULL,
      term_months     INTEGER NOT NULL,
      apr             REAL NOT NULL,
      vehicle_price   INTEGER NOT NULL,
      amount_financed INTEGER NOT NULL,
      residual_value  INTEGER,
      monthly_payment REAL NOT NULL,
      credit_score    INTEGER,
      status          TEXT NOT NULL,
      closed_on       TEXT
    );
    CREATE TABLE payments (
      payment_id  INTEGER PRIMARY KEY,
      contract_id INTEGER NOT NULL REFERENCES contracts(contract_id),
      due_date    TEXT NOT NULL,
      amount_due  REAL NOT NULL,
      paid_on     TEXT,
      amount_paid REAL NOT NULL
    );
    CREATE INDEX idx_payments_contract ON payments (contract_id);
    CREATE TABLE monthly_status (
      contract_id   INTEGER NOT NULL REFERENCES contracts(contract_id),
      month_end     TEXT NOT NULL,
      balance       REAL NOT NULL,
      days_past_due INTEGER NOT NULL,
      PRIMARY KEY (contract_id, month_end)
    );
    CREATE TABLE chargeoffs (
      contract_id    INTEGER PRIMARY KEY REFERENCES contracts(contract_id),
      charged_off_on TEXT NOT NULL,
      amount         REAL NOT NULL,
      recovered      REAL NOT NULL
    );`;

  // name, brand, city, province, volume weight, last month it wrote business (or null)
  const DEALERS = [
    ['Canoe Lake Toyota', 'Toyota', 'Toronto', 'ON', 10, null],
    ['Red Pine Toyota', 'Toyota', 'Mississauga', 'ON', 8, null],
    ['Silver Birch Lexus', 'Lexus', 'Markham', 'ON', 6, null],
    ['Whitewater Toyota', 'Toyota', 'Ottawa', 'ON', 6, null],
    ['Tamarack Toyota', 'Toyota', 'Hamilton', 'ON', 6, '2025-08'], // stopped sending applications after Aug 2025
    ['Blue Heron Toyota', 'Toyota', 'London', 'ON', 4, null],
    ['Granite Ridge Toyota', 'Toyota', 'Sudbury', 'ON', 2, null],
    ['Mont Boreal Toyota', 'Toyota', 'Montreal', 'QC', 8, null],
    ['Boreal Lexus', 'Lexus', 'Laval', 'QC', 4, null],
    ['Riviere Bleue Toyota', 'Toyota', 'Quebec City', 'QC', 4, null],
    ['Tidewater Toyota', 'Toyota', 'Vancouver', 'BC', 7, null],
    ['Cedar Coast Lexus', 'Lexus', 'Burnaby', 'BC', 4, null],
    ['Orchard Valley Toyota', 'Toyota', 'Kelowna', 'BC', 2, null],
    ['Larkspur Toyota', 'Toyota', 'Calgary', 'AB', 6, null],
    ['Aspen Parkland Toyota', 'Toyota', 'Edmonton', 'AB', 5, null],
    ['Bur Oak Toyota', 'Toyota', 'Winnipeg', 'MB', 3, null],
    ['Harbour Light Toyota', 'Toyota', 'Halifax', 'NS', 3, null],
    ['Foxglove Lexus', 'Lexus', 'Edmonton', 'AB', 0, null] // brand new: no applications yet
  ];

  const CITIES = {
    ON: [['Toronto', 9], ['Mississauga', 5], ['Brampton', 4], ['Markham', 3], ['Vaughan', 2], ['Ottawa', 5], ['Hamilton', 4], ['London', 3], ['Kitchener', 3], ['Barrie', 2], ['Sudbury', 2], ['Oshawa', 2], ['Windsor', 1]],
    QC: [['Montreal', 8], ['Laval', 3], ['Quebec City', 4], ['Gatineau', 2], ['Longueuil', 2], ['Sherbrooke', 1]],
    BC: [['Vancouver', 6], ['Surrey', 4], ['Burnaby', 3], ['Richmond', 2], ['Victoria', 2], ['Kelowna', 2]],
    AB: [['Calgary', 6], ['Edmonton', 5], ['Red Deer', 1], ['Lethbridge', 1]],
    MB: [['Winnipeg', 5], ['Brandon', 1]],
    NS: [['Halifax', 4], ['Dartmouth', 1]],
    SK: [['Saskatoon', 1], ['Regina', 1]],
    NB: [['Moncton', 1], ['Fredericton', 1]]
  };

  const FIRST = ['Liam', 'Olivia', 'Noah', 'Emma', 'Lucas', 'Charlotte', 'Ethan', 'Amelia', 'Benjamin', 'Sophia', 'William', 'Ava', 'James', 'Mia', 'Logan', 'Isla',
    'Jacob', 'Chloe', 'Nathan', 'Zoe', 'Daniel', 'Hannah', 'Samuel', 'Leah', 'Gabriel', 'Maya', 'Thomas', 'Sarah', 'Aarav', 'Priya', 'Arjun', 'Ananya',
    'Wei', 'Mei', 'Jin', 'Hiro', 'Yuki', 'Omar', 'Fatima', 'Yusuf', 'Layla', 'Amir', 'Zainab', 'Kwame', 'Amara', 'Chidi', 'Ngozi', 'Mateo',
    'Sofia', 'Diego', 'Valentina', 'Luca', 'Giulia', 'Marco', 'Elena', 'Pierre', 'Camille', 'Antoine', 'Juliette', 'Mathieu', 'Elodie', 'Sean', 'Connor', 'Andrei',
    'Irina', 'Tomasz', 'Nikhil', 'Simran', 'Harpreet', 'Jasmine', 'Tyler', 'Brooke', 'Kayla', 'Dylan', 'Megan', 'Jordan', 'Ryan', 'Emily', 'Kevin', 'Nicole'];
  const LAST = ['Smith', 'Brown', 'Tremblay', 'Martin', 'Roy', 'Wilson', 'MacDonald', 'Gagnon', 'Johnson', 'Taylor', 'Cote', 'Campbell', 'Anderson', 'Leblanc', 'Lee', 'Jones',
    'White', 'Williams', 'Miller', 'Thompson', 'Gauthier', 'Young', 'Morin', 'Bouchard', 'Scott', 'Stewart', 'Pelletier', 'Lavoie', 'Robinson', 'Moore', 'Belanger', 'Fraser',
    'Reid', 'Singh', 'Patel', 'Sharma', 'Gill', 'Sidhu', 'Dhillon', 'Khan', 'Ahmed', 'Ali', 'Hussain', 'Chen', 'Wang', 'Li', 'Zhang', 'Liu',
    'Wong', 'Chan', 'Lam', 'Kim', 'Park', 'Nguyen', 'Tran', 'Pham', 'Garcia', 'Rodriguez', 'Santos', 'Reyes', 'Cruz', 'Fernandez', 'Rossi', 'Ricci',
    'Kowalski', 'Nowak', 'Popescu', 'Ivanov', 'Petrov', 'Okafor', 'Mensah', 'Adeyemi', 'Hassan', 'Ibrahim', 'Yamamoto', 'Tanaka', 'Sato', 'Murphy', 'Kelly', 'Friesen',
    'Klassen', 'Schmidt', 'Clarke', 'Walker', 'Hall', 'Wright', 'King', 'Baker', 'Green', 'Adams', 'Nelson', 'Mitchell', 'Carter', 'Evans', 'Turner', 'Parker'];

  // Chance of [catching up fully, paying one instalment] when 1, 2, 3 or 4+ instalments behind.
  // Otherwise nothing is paid and the contract slips one more month behind.
  const CATCH_UP = { 1: [0.42, 0.33], 2: [0.28, 0.37], 3: [0.2, 0.35], 4: [0.12, 0.25] };
  const BASE_RATE = { 2023: 7.4, 2024: 6.9, 2025: 5.9, 2026: 5.2 }; // going rate for the best credit, by year
  const CHARGE_OFF_DAYS = 120;

  function build(db, tools, cars) {
    const { rand, int, weighted, insert, pad, addDays } = tools;
    const pick = list => list[int(list.length)];
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const normal = (mean, sd) => mean + sd * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
    const cents = v => Math.round(v * 100) / 100;
    const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
    const addMonths = (date, k) => { // every date used here has a day of 28 or less, so the day always exists
      const total = (+date.slice(0, 4)) * 12 + (+date.slice(5, 7)) - 1 + k;
      return Math.floor(total / 12) + '-' + pad(total % 12 + 1) + date.slice(7);
    };
    const monthEnd = date => { const y = +date.slice(0, 4), m = +date.slice(5, 7); return date.slice(0, 8) + pad(new Date(Date.UTC(y, m, 0)).getUTCDate()); };
    const nextMonthEnd = date => monthEnd(addMonths(date.slice(0, 8) + '01', 1));

    // ---- applications, oldest first
    const dates = [];
    for (let i = 0, ym = '2023-01-01'; ym <= '2026-11-01'; i++, ym = addMonths(ym, 1)) {
      const season = [0.8, 0.85, 1.05, 1.15, 1.2, 1.15, 1.05, 1, 1, 0.95, 0.9, 0.85][+ym.slice(5, 7) - 1];
      const n = Math.round((11 + i * 0.2) * season + rand() * 3);
      for (let j = 0; j < n; j++) dates.push(ym.slice(0, 8) + pad(1 + int(28)));
    }
    dates.sort();

    const customers = [], usedNames = new Set();
    function newCustomer(dealer, date) {
      let name;
      do { name = pick(FIRST) + ' ' + pick(LAST); } while (usedNames.has(name));
      usedNames.add(name);
      let province = dealer[3];
      const far = rand(); // a few customers live in a province with no dealer
      if ((province === 'AB' && far < 0.12) || (province === 'MB' && far < 0.15)) province = 'SK';
      else if (province === 'NS' && far < 0.3) province = 'NB';
      const base = clamp(Math.round(normal(716, 74)), 455, 880);
      const c = {
        name, province, dealerProvince: dealer[3], since: date, lastApp: date, base,
        city: weighted(CITIES[province].map(p => [p[0], p[0] === dealer[2] ? p[1] * 4 : p[1]])),
        employment: rand() < 0.04 ? null : weighted([['Salaried', 55], ['Hourly', 20], ['Self-employed', 14], ['Retired', 8]]),
        income: rand() < 0.06 ? null : Math.max(24000, Math.round((30000 + Math.pow(rand(), 1.6) * 150000 + (base - 600) * 60) / 500) * 500),
        noFile: rand() < 0.03
      };
      customers.push(c);
      return c;
    }

    const apps = [];
    dates.forEach(date => {
      const dealerIndex = weighted(DEALERS.map((d, i) => [i, d[5] && date.slice(0, 7) > d[5] ? 0 : d[4]]));
      const dealer = DEALERS[dealerIndex];
      let customer = null;
      if (rand() < 0.3) { // a returning customer
        for (let t = 0; t < 12 && !customer; t++) {
          const c = customers.length ? pick(customers) : null;
          if (c && c.dealerProvince === dealer[3] && c.lastApp <= addMonths(date.slice(0, 8) + '01', -10)) customer = c;
        }
      }
      if (!customer) customer = newCustomer(dealer, date);
      customer.lastApp = date;

      const score = customer.noFile ? null : clamp(customer.base + Math.round(normal(0, 12)), 300, 900);
      const car = weighted(cars.filter(c => c.brand === dealer[1]).map(c => [c, c.weight]));
      const product = rand() < (dealer[1] === 'Lexus' ? 0.55 : 0.32) ? 'lease' : 'loan';
      const price = Math.round(car.price * (0.97 + rand() * 0.15) / 100) * 100;
      const ltv = product === 'lease' ? 0.8 + rand() * 0.2 : Math.min(1.2, 0.7 + rand() * 0.45 + (score !== null && score < 660 ? 0.05 : 0));
      const amount = Math.round(price * ltv / 50) * 50;

      let decision = 'withdrawn', decided = null;
      if (rand() >= 0.04) {
        const chance = score === null ? 0.35 : score >= 760 ? 0.97 : score >= 700 ? 0.93 : score >= 640 ? 0.8 : score >= 580 ? 0.52 : 0.18;
        decision = rand() < chance ? 'approved' : 'declined';
        decided = addDays(date, weighted([[0, 6], [1, 3], [2, 1], [3, 1]]));
      }
      const app = { customer, dealerIndex, car, date, product, price, amount, score, decision, decided, contract: null };
      apps.push(app);

      if (decision === 'approved' && rand() < 0.74) {
        let start = addDays(decided, int(12));
        if (+start.slice(8) > 28) start = start.slice(0, 8) + '28';
        if (start <= AS_OF) app.contract = makeContract(app, start);
      }
    });

    function makeContract(app, start) {
      const lease = app.product === 'lease';
      const term = lease ? weighted([[24, 2], [36, 4], [48, 3]]) : weighted([[36, 1], [48, 2], [60, 5], [72, 5], [84, 4]]);
      const s = app.score;
      let apr;
      if (s !== null && s >= 700 && rand() < 0.22) apr = weighted([[0, 1], [0.99, 2], [1.99, 3], [2.99, 3], [3.49, 2]]); // a promotional rate
      else {
        const tier = s === null ? 4 : s >= 760 ? 0 : s >= 700 ? 1 : s >= 640 ? 2.5 : s >= 580 ? 5 : 8;
        apr = cents(Math.round((BASE_RATE[start.slice(0, 4)] + tier + (lease ? -0.3 : 0) + (rand() - 0.5)) * 20) / 20);
      }
      const residual = lease ? Math.round(app.price * ({ 24: 0.62, 36: 0.54, 48: 0.45 }[term] + (rand() - 0.5) * 0.06) / 100) * 100 : null;
      const r = apr / 1200, P = app.amount, R = residual || 0;
      const payment = r ? (P - R / Math.pow(1 + r, term)) * r / (1 - Math.pow(1 + r, -term)) : (P - R) / term;
      const balanceAfter = n => { // what is still owed after n instalments
        const b = r ? P * Math.pow(1 + r, n) - payment * (Math.pow(1 + r, n) - 1) / r : P - n * payment;
        return Math.max(0, cents(b));
      };

      // How likely this customer is to miss or be late in any one month.
      let miss = s === null ? 0.08 : s >= 760 ? 0.007 : s >= 700 ? 0.018 : s >= 640 ? 0.042 : s >= 580 ? 0.085 : 0.13;
      if (P / app.price > 1.05) miss *= 1.4;
      if (rand() < 0.03) miss *= 5;
      const late = 0.04 + miss * 1.2;

      // Every instalment due by the as-of date, as if the contract never closed early.
      const inst = [];
      for (let k = 1; k <= term; k++) {
        const due = addMonths(start, k);
        if (due > AS_OF) break;
        inst.push({ due, paid: null });
      }
      let behind = 0, payoff = null;
      for (let k = 0; k < inst.length && !payoff; k++) {
        const due = inst[k].due, u = rand();
        if (!behind) {
          if (u < miss) { behind = 1; continue; }
          inst[k].paid = u < miss + late ? addDays(due, 1 + int(20)) : addDays(due, -int(3));
          if (k < term - 1 && rand() < 0.004) { payoff = inst[k].paid; inst.length = k + 1; } // paid off early
        } else {
          const odds = CATCH_UP[Math.min(behind, 4)], when = addDays(due, int(13));
          if (u < odds[0]) { for (let j = k - behind; j <= k; j++) inst[j].paid = when; behind = 0; }
          else if (u < odds[0] + odds[1]) inst[k - behind].paid = when; // the oldest unpaid instalment gets paid
          else behind++;
        }
      }
      const pastDue = at => { // days since the oldest instalment that was due and still unpaid on that day
        const oldest = inst.find(p => p.due <= at && (!p.paid || p.paid > at));
        return oldest ? days(oldest.due, at) : 0;
      };

      // Walk the month ends. The contract is written off at the first one where it is 120 or more days past due.
      const status = [];
      let state = 'active', closed = null;
      const stopAt = payoff && payoff <= AS_OF ? payoff : AS_OF;
      for (let at = monthEnd(start); at <= stopAt && state === 'active'; at = nextMonthEnd(at)) {
        if (payoff && at >= payoff) break;
        const dpd = pastDue(at);
        status.push([at, balanceAfter(inst.filter(p => p.paid && p.paid <= at).length), dpd]);
        if (dpd >= CHARGE_OFF_DAYS) { state = 'charged_off'; closed = at; }
      }
      const cut = closed || AS_OF; // nothing after the charge-off, or after the as-of date, has happened yet
      const kept = inst.filter(p => p.due <= cut);
      kept.forEach(p => { if (p.paid && p.paid > cut) p.paid = null; });
      if (state === 'active') {
        if (payoff && payoff <= AS_OF) { state = 'closed'; closed = payoff; }
        else if (kept.length === term && kept.every(p => p.paid)) {
          state = 'closed';
          closed = kept.reduce((latest, p) => (p.paid > latest ? p.paid : latest), '');
          while (status.length && status[status.length - 1][0] >= closed) status.pop();
        }
      }
      return { app, start, term, apr, residual, payment: cents(payment), state, closed, inst: kept, status };
    }

    // ---- planted problems
    const approved = apps.filter(a => a.decision === 'approved');
    const copies = [[approved[15], 'approved'], [approved[120], 'approved'], [approved[260], 'approved'], [apps[70], 'withdrawn'], [apps[330], 'withdrawn']];
    copies.forEach(([original, decision]) => { // the dealer pressed submit twice
      const copy = Object.assign({}, original, { decision, decided: decision === 'approved' ? original.decided : null, contract: null });
      apps.splice(apps.indexOf(original) + 1, 0, copy);
    });
    const declined = apps.filter(a => a.decision === 'declined' && a.score !== null);
    declined[7].score = 0; declined[61].score = 0; declined[declined.length - 9].score = 999; // scores run from 300 to 900
    [[12, c => c.toLowerCase()], [57, c => c.toUpperCase()], [130, c => c + ' '], [201, c => ' ' + c], [266, c => c.toLowerCase()], [310, c => c.toUpperCase() + ' ']]
      .forEach(([i, mess]) => { if (customers[i]) customers[i].city = mess(customers[i].city); });

    // ---- write everything out
    insert('INSERT INTO dealers VALUES (?,?,?,?,?)', DEALERS.map((d, i) => [i + 1, d[0], d[1], d[2], d[3]]));
    customers.forEach((c, i) => { c.id = i + 1; });
    insert('INSERT INTO customers VALUES (?,?,?,?,?,?,?)', customers.map(c => [c.id, c.name, c.city, c.province, c.employment, c.income, c.since]));
    apps.forEach((a, i) => { a.id = i + 1; });
    insert('INSERT INTO applications VALUES (?,?,?,?,?,?,?,?,?,?)',
      apps.map(a => [a.id, a.customer.id, a.dealerIndex + 1, a.car.id, a.date, a.product, a.amount, a.score, a.decision, a.decided]));

    const contracts = apps.filter(a => a.contract).map(a => a.contract);
    contracts.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.app.id - b.app.id));
    contracts.forEach((c, i) => { c.id = i + 1; });
    insert('INSERT INTO contracts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', contracts.map(c =>
      [c.id, c.app.id, c.app.customer.id, c.app.dealerIndex + 1, c.app.car.id, c.app.product, c.start, c.term, c.apr,
        c.app.price, c.app.amount, c.residual, c.payment, c.app.score, c.state, c.closed]));

    const payments = [];
    contracts.forEach(c => c.inst.forEach(p => payments.push([c.id, p.due, c.payment, p.paid, p.paid ? c.payment : 0])));
    payments.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] - b[0]));
    insert('INSERT INTO payments VALUES (?,?,?,?,?,?)', payments.map((p, i) => [i + 1].concat(p)));

    const status = [];
    contracts.forEach(c => c.status.forEach(s => status.push([c.id, s[0], s[1], s[2]])));
    insert('INSERT INTO monthly_status VALUES (?,?,?,?)', status);

    const lost = contracts.filter(c => c.state === 'charged_off');
    const chargeoffs = lost.map(c => {
      const owed = c.status[c.status.length - 1][1];
      // The repossessed vehicle is sold a month or two later, so the newest write-offs have nothing recovered yet.
      return [c.id, c.closed, owed, c.closed >= '2026-10-01' ? 0 : cents(owed * (0.3 + rand() * 0.4))];
    });
    chargeoffs.splice(Math.floor(chargeoffs.length / 2), 1); // planted: one write-off never reached this table
    insert('INSERT INTO chargeoffs VALUES (?,?,?,?)', chargeoffs);
  }

  const GROUP = {
    title: 'Auto finance: loans and leases', key: 'finance',
    tables: [
      ['dealers', 'made up', 'Invented Toyota and Lexus dealers that send in credit applications. Any match with a real dealership is a coincidence.'],
      ['customers', 'made up', 'Invented people who applied for financing. city is typed in by hand, so it is not always tidy.'],
      ['applications', 'made up', 'One row per credit application. decision is approved, declined or withdrawn.'],
      ['contracts', 'made up', 'Loans and leases that were signed. status is active, closed or charged_off. apr is a yearly percentage.'],
      ['payments', 'made up', 'One row per monthly instalment due by Nov 30, 2026. paid_on is NULL while it is unpaid.'],
      ['monthly_status', 'made up', 'A photo of every open contract at each month end: balance owing and days past due.'],
      ['chargeoffs', 'made up', 'Contracts written off as a loss, and what was recovered afterwards.']
    ]
  };

  root.FinanceData = { SCHEMA, build, GROUP, AS_OF };
})(typeof window !== 'undefined' ? window : globalThis);
