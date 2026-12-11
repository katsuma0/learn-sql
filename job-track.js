// The analyst track for Backcountry SQL: everything aimed at a business or risk data analyst job
// in auto finance.
//   ON_THE_JOB   a short note and a few exercises added to the end of each core lesson
//   LESSONS      five extra lessons on the loan and lease tables
//   GLOSSARY     auto finance and data warehouse words
//   TABLEAU      a guide to Tableau for someone who knows the SQL in this course
//   CHEAT        one more section for the interview cheat sheet
// Exercises use the same fields as lessons.js, plus an optional chart:
//   chart: { type: 'bar' | 'line', x: column, y: column, series: column, title, unit, xLabel, step }   (columns count from 0)
(function (root) {
  const TIER = "CASE WHEN credit_score IS NULL THEN 'No score' WHEN credit_score >= 760 THEN 'Tier 1' WHEN credit_score >= 700 THEN 'Tier 2' WHEN credit_score >= 640 THEN 'Tier 3' ELSE 'Tier 4' END";
  const bucket = col => "CASE WHEN " + col + " = 0 THEN '0 Current' WHEN " + col + " < 30 THEN '1-29' WHEN " + col + " < 60 THEN '30-59' WHEN " + col + " < 90 THEN '60-89' ELSE '90+' END";
  const LATEST = '(SELECT MAX(month_end) FROM monthly_status)';
  const MONTHS_ON_BOOK = "(strftime('%Y', x.charged_off_on) - strftime('%Y', c.start_date)) * 12 + (strftime('%m', x.charged_off_on) - strftime('%m', c.start_date))";
  const T = 'Auto finance';

  const ON_THE_JOB = {
    select: {
      note: `<p>The same two words work on a lender's data. The <code>contracts</code> table has one row per loan or lease. Open it in the Tables list and press <strong>Sample rows</strong> before you write anything. Looking at real rows first is the habit that saves an analyst the most time.</p>`,
      exercises: [
        { tag: T, prompt: 'Show the <code>contract_id</code>, <code>product</code>, <code>term_months</code> and <code>apr</code> of every contract.', solution: 'SELECT contract_id, product, term_months, apr FROM contracts;', hint: 'Four column names, then FROM contracts.' },
        { tag: T, prompt: 'For every contract show the <code>contract_id</code> and the total of all its scheduled payments: <code>monthly_payment</code> times <code>term_months</code>. Call it <code>total_of_payments</code>.', solution: 'SELECT contract_id, monthly_payment * term_months AS total_of_payments FROM contracts;', hint: 'monthly_payment * term_months AS total_of_payments' }
      ]
    },
    where: {
      note: `<p>Most requests an analyst gets start as a filter: which product, which dates, which rate. Dates here are text in <code>YYYY-MM-DD</code> form, so <code>start_date &gt;= '2026-01-01'</code> means "started in 2026 or later".</p>`,
      exercises: [
        { tag: T, prompt: 'Show the <code>contract_id</code>, <code>apr</code> and <code>amount_financed</code> of leases with an <code>apr</code> below 3. These are promotional rates.', solution: "SELECT contract_id, apr, amount_financed FROM contracts WHERE product = 'lease' AND apr < 3;", hint: "product = 'lease' AND apr < 3" },
        { tag: T, prompt: 'Show the <code>contract_id</code>, <code>start_date</code> and <code>term_months</code> of loans that started in 2026 with a term of 72 or 84 months.', solution: "SELECT contract_id, start_date, term_months FROM contracts WHERE product = 'loan' AND start_date >= '2026-01-01' AND term_months IN (72, 84);", hint: "Three tests joined by AND: the product, start_date >= '2026-01-01', and term_months IN (72, 84)." },
        { tag: T, prompt: 'From <code>applications</code>, show the <code>application_id</code>, <code>credit_score</code> and <code>amount_requested</code> of declined applications that had a credit score of 700 or more.', solution: "SELECT application_id, credit_score, amount_requested FROM applications WHERE decision = 'declined' AND credit_score >= 700;", hint: "decision = 'declined' AND credit_score >= 700" }
      ]
    },
    sorting: {
      note: `<p>Top 5 and top 10 lists are a staple of reporting: biggest contracts, highest rates, oldest accounts. Always say how ties are broken. Without a tie-breaker, two runs of the same report can come back in a different order.</p>`,
      exercises: [
        { tag: T, prompt: 'Show the <code>contract_id</code>, <code>amount_financed</code> and <code>apr</code> of the 5 largest contracts by amount financed, largest first. If two are the same size, put the lower <code>contract_id</code> first.', solution: 'SELECT contract_id, amount_financed, apr FROM contracts ORDER BY amount_financed DESC, contract_id LIMIT 5;', ordered: true, hint: 'ORDER BY amount_financed DESC, contract_id LIMIT 5' },
        { tag: T, prompt: 'List each lease <code>term_months</code> once, shortest first.', solution: "SELECT DISTINCT term_months FROM contracts WHERE product = 'lease' ORDER BY term_months;", ordered: true, hint: "SELECT DISTINCT term_months … WHERE product = 'lease' ORDER BY term_months" }
      ]
    },
    nulls: {
      note: `<p>In lending data a NULL usually means something. <code>closed_on</code> is NULL because the contract is still open. <code>annual_income</code> is NULL because the customer did not state one. Do not swap a missing number for 0 unless zero is true: an average income with zeros mixed in is simply wrong.</p>`,
      exercises: [
        { tag: T, prompt: 'Show the <code>contract_id</code> and <code>start_date</code> of contracts that are still open (no <code>closed_on</code> date).', solution: 'SELECT contract_id, start_date FROM contracts WHERE closed_on IS NULL;', hint: 'WHERE closed_on IS NULL' },
        { tag: T, prompt: 'Show each customer\'s <code>name</code> and <code>employment</code>, with the text <code>Not recorded</code> where employment is missing.', solution: "SELECT name, COALESCE(employment, 'Not recorded') FROM customers;", hint: "COALESCE(employment, 'Not recorded')" }
      ]
    },
    aggregates: {
      note: `<p>Portfolio reporting is mostly these five functions. Watch the division: <code>COUNT(credit_score) / COUNT(*)</code> divides one whole number by another and gives 0. Multiply by <code>100.0</code> first to get a percentage with decimals.</p>`,
      exercises: [
        { tag: T, prompt: 'In one row, show the number of contracts and the total <code>amount_financed</code>.', solution: 'SELECT COUNT(*), SUM(amount_financed) FROM contracts;', hint: 'COUNT(*) and SUM(amount_financed) in the same SELECT.' },
        { tag: T, prompt: 'What is the average <code>apr</code> of active loans, rounded to 2 decimals?', solution: "SELECT ROUND(AVG(apr), 2) FROM contracts WHERE product = 'loan' AND status = 'active';", hint: "ROUND(AVG(apr), 2) with WHERE product = 'loan' AND status = 'active'" },
        { tag: T, prompt: 'What percentage of applications have a credit score on file? Round to 1 decimal.', solution: 'SELECT ROUND(100.0 * COUNT(credit_score) / COUNT(*), 1) FROM applications;', hint: 'COUNT(credit_score) skips the NULLs. 100.0 * COUNT(credit_score) / COUNT(*)' }
      ]
    },
    'group-by': {
      note: `<p>One column to group by and one number to add up: that is every summary table you will be asked for, and every bar chart. In Tableau you would drag <em>Product</em> to Rows and <em>SUM(Amount Financed)</em> to Columns, and the query it sends to the database is a GROUP BY like the ones below.</p>`,
      exercises: [
        { tag: T, prompt: 'For each <code>product</code> show the number of contracts, the total <code>amount_financed</code> and the average <code>apr</code> rounded to 2 decimals.', solution: 'SELECT product, COUNT(*), SUM(amount_financed), ROUND(AVG(apr), 2) FROM contracts GROUP BY product;', hint: 'GROUP BY product with COUNT(*), SUM(amount_financed) and ROUND(AVG(apr), 2).' },
        { tag: T, prompt: 'For each <code>decision</code> in <code>applications</code>, show the number of applications and the average <code>credit_score</code> rounded to a whole number.', solution: 'SELECT decision, COUNT(*), ROUND(AVG(credit_score)) FROM applications GROUP BY decision;', hint: 'GROUP BY decision. ROUND(x) with no second number rounds to a whole number.' },
        { tag: T, prompt: 'Show the <code>dealer_id</code> and contract count of dealers with at least 30 contracts. Most contracts first; sort ties by <code>dealer_id</code>.', solution: 'SELECT dealer_id, COUNT(*) AS n FROM contracts GROUP BY dealer_id HAVING COUNT(*) >= 30 ORDER BY n DESC, dealer_id;', ordered: true, hint: 'GROUP BY dealer_id HAVING COUNT(*) >= 30 ORDER BY the count DESC, dealer_id' }
      ]
    },
    'inner-join': {
      note: `<p>A contract row stores only ids. The customer's name is in <code>customers</code>, the dealer's province is in <code>dealers</code> and the model is in <code>cars</code>. Tables that describe things are called <strong>dimension tables</strong>. Tables that record events and amounts, like <code>contracts</code> and <code>payments</code>, are <strong>fact tables</strong>. Most analyst queries are one fact table joined to a few dimensions.</p>`,
      exercises: [
        { tag: T, prompt: 'For every contract show the <code>contract_id</code>, the customer\'s <code>name</code> and the <code>amount_financed</code>.', solution: 'SELECT c.contract_id, cu.name, c.amount_financed FROM contracts c JOIN customers cu ON cu.customer_id = c.customer_id;', hint: 'contracts JOIN customers ON the two customer_id columns.' },
        { tag: T, prompt: 'Show each car <code>model</code> and how many contracts financed it. Most popular first; sort ties by model A to Z.', solution: 'SELECT ca.model, COUNT(*) AS n FROM contracts c JOIN cars ca ON ca.car_id = c.car_id GROUP BY ca.car_id, ca.model ORDER BY n DESC, ca.model;', ordered: true, hint: 'contracts JOIN cars, GROUP BY the car, ORDER BY the count DESC, then model.' },
        { tag: T, prompt: 'Show each dealer <code>province</code>, the number of contracts written there and the total <code>amount_financed</code>.', solution: 'SELECT d.province, COUNT(*), SUM(c.amount_financed) FROM contracts c JOIN dealers d ON d.dealer_id = c.dealer_id GROUP BY d.province;', hint: 'contracts JOIN dealers, then GROUP BY d.province.' }
      ]
    },
    'left-join': {
      note: `<p>Two things about outer joins come up at work all the time. First, "which ones are missing?" questions (approved but never signed, dealers with no business) are a LEFT JOIN with IS NULL. Second, a filter on the <em>right-hand</em> table belongs in the <code>ON</code>, not in the <code>WHERE</code>. Put it in WHERE and the rows with no match are thrown away again, which quietly turns your LEFT JOIN into an INNER JOIN.</p>
        <pre>SELECT d.name, COUNT(c.contract_id) AS leases
FROM dealers d
LEFT JOIN contracts c
       ON c.dealer_id = d.dealer_id
      AND c.product = 'lease'       -- filter the right-hand table here
GROUP BY d.dealer_id, d.name;</pre>`,
      exercises: [
        { tag: T, prompt: 'Show the <code>application_id</code> and <code>applied_on</code> of approved applications that never became a contract.', solution: "SELECT a.application_id, a.applied_on FROM applications a LEFT JOIN contracts c ON c.application_id = a.application_id WHERE a.decision = 'approved' AND c.contract_id IS NULL;", hint: "applications LEFT JOIN contracts ON application_id, then WHERE a.decision = 'approved' AND c.contract_id IS NULL." },
        { tag: T, prompt: 'Show every dealer <code>name</code> and how many contracts it started in 2026, including dealers with 0.', solution: "SELECT d.name, COUNT(c.contract_id) FROM dealers d LEFT JOIN contracts c ON c.dealer_id = d.dealer_id AND c.start_date >= '2026-01-01' GROUP BY d.dealer_id, d.name;", hint: "Put the date test in the ON: LEFT JOIN contracts c ON c.dealer_id = d.dealer_id AND c.start_date >= '2026-01-01'. In a WHERE it would drop the dealers with no 2026 contracts." },
        { tag: T, prompt: 'For every charged-off contract, show the <code>contract_id</code>, the <code>closed_on</code> date and the amount recovered. Show 0 where the contract has no row in <code>chargeoffs</code>.', solution: "SELECT c.contract_id, c.closed_on, COALESCE(x.recovered, 0) FROM contracts c LEFT JOIN chargeoffs x ON x.contract_id = c.contract_id WHERE c.status = 'charged_off';", hint: "contracts LEFT JOIN chargeoffs, WHERE c.status = 'charged_off', and COALESCE(x.recovered, 0)." }
      ]
    },
    'more-joins': {
      note: `<p>A self join also compares rows of the same table with each other. To pair up each customer's contracts, join <code>contracts</code> to itself on <code>customer_id</code> and add <code>a.contract_id &lt; b.contract_id</code>. That keeps each pair once and stops a contract being paired with itself.</p>`,
      exercises: [
        { tag: T, prompt: 'For each dealer <code>province</code> and car <code>brand</code>, show the number of contracts.', solution: 'SELECT d.province, ca.brand, COUNT(*) FROM contracts c JOIN dealers d ON d.dealer_id = c.dealer_id JOIN cars ca ON ca.car_id = c.car_id GROUP BY d.province, ca.brand;', hint: 'contracts → dealers for the province, contracts → cars for the brand. GROUP BY both.' },
        { tag: T, prompt: 'Some customers have more than one contract. Show each pair of contracts that belong to the same customer once: the <code>customer_id</code>, the lower <code>contract_id</code> and the higher <code>contract_id</code>.', solution: 'SELECT a.customer_id, a.contract_id, b.contract_id FROM contracts a JOIN contracts b ON b.customer_id = a.customer_id AND a.contract_id < b.contract_id;', hint: 'contracts a JOIN contracts b ON b.customer_id = a.customer_id AND a.contract_id < b.contract_id' },
        { tag: T, prompt: 'For every contract that was charged off, show the customer <code>name</code>, the dealer <code>name</code> and the car <code>model</code>.', solution: "SELECT cu.name, d.name, ca.model FROM contracts c JOIN customers cu ON cu.customer_id = c.customer_id JOIN dealers d ON d.dealer_id = c.dealer_id JOIN cars ca ON ca.car_id = c.car_id WHERE c.status = 'charged_off';", hint: "Three joins out of contracts: to customers, dealers and cars. Then WHERE c.status = 'charged_off'." }
      ]
    },
    case: {
      note: `<p>CASE is how raw numbers become the bands a business talks in: credit tiers, late-payment buckets, small and large contracts. The tiers below are made up for this site, and every lender has its own cut-offs. Test for NULL first. NULL fails every comparison, so without that line a missing score would fall through to ELSE and be labelled as the worst tier.</p>`,
      exercises: [
        { tag: T, prompt: 'Give every contract a credit tier from its <code>credit_score</code>: <code>Tier 1</code> for 760 and up, <code>Tier 2</code> for 700 to 759, <code>Tier 3</code> for 640 to 699, <code>Tier 4</code> below 640, and <code>No score</code> when the score is missing. Show the <code>contract_id</code>, the <code>credit_score</code> and the tier.', solution: 'SELECT contract_id, credit_score, ' + TIER + ' FROM contracts;', hint: "CASE WHEN credit_score IS NULL THEN 'No score' WHEN credit_score >= 760 THEN 'Tier 1' WHEN credit_score >= 700 THEN 'Tier 2' … ELSE 'Tier 4' END" },
        { tag: T, prompt: 'For each of those tiers, show the tier, the number of contracts and the average <code>apr</code> rounded to 2 decimals.', solution: 'SELECT ' + TIER + ' AS tier, COUNT(*), ROUND(AVG(apr), 2) FROM contracts GROUP BY tier;', hint: 'Name the CASE with AS tier, then GROUP BY tier.' },
        { tag: T, prompt: 'For each <code>product</code>, show three counts side by side: how many contracts are <code>active</code>, how many are <code>closed</code> and how many are <code>charged_off</code>.', solution: "SELECT product, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END), SUM(CASE WHEN status = 'charged_off' THEN 1 ELSE 0 END) FROM contracts GROUP BY product;", hint: "Three SUM(CASE WHEN status = '…' THEN 1 ELSE 0 END) columns, GROUP BY product." }
      ]
    },
    subqueries: {
      note: `<p><code>monthly_status</code> is a <strong>snapshot</strong> table: a new set of rows is added at every month end. Reports nearly always want the latest set. Do not type the date in. Ask the table for it, so the same query still works next month:</p>
        <pre>WHERE month_end = (SELECT MAX(month_end) FROM monthly_status)</pre>`,
      exercises: [
        { tag: T, prompt: 'For the latest month end only, show the <code>contract_id</code>, <code>balance</code> and <code>days_past_due</code> of contracts that are 30 or more days past due.', solution: 'SELECT contract_id, balance, days_past_due FROM monthly_status WHERE month_end = ' + LATEST + ' AND days_past_due >= 30;', hint: 'WHERE month_end = (SELECT MAX(month_end) FROM monthly_status) AND days_past_due >= 30' },
        { tag: T, prompt: 'Show the <code>name</code> of every customer who has a charged-off contract. Each customer once.', solution: "SELECT name FROM customers WHERE customer_id IN (SELECT customer_id FROM contracts WHERE status = 'charged_off');", hint: "WHERE customer_id IN (SELECT customer_id FROM contracts WHERE status = 'charged_off')" },
        { tag: T, prompt: 'How many customers have never had a contract? One number. Try it with <code>NOT EXISTS</code>.', solution: 'SELECT COUNT(*) FROM customers cu WHERE NOT EXISTS (SELECT 1 FROM contracts c WHERE c.customer_id = cu.customer_id);', hint: 'SELECT COUNT(*) FROM customers cu WHERE NOT EXISTS (SELECT 1 FROM contracts c WHERE c.customer_id = cu.customer_id)' }
      ]
    },
    'set-operations': {
      note: `<p>UNION ALL is also how you turn several date columns into one tidy list of events, one row per thing that happened. That long shape is what timelines and Tableau like best.</p>`,
      exercises: [
        { tag: T, prompt: 'Which provinces have customers but no dealer?', solution: 'SELECT province FROM customers EXCEPT SELECT province FROM dealers;', hint: 'SELECT province FROM customers EXCEPT SELECT province FROM dealers' },
        { tag: T, prompt: 'Build an event list for contracts. One row with the <code>contract_id</code>, the <code>start_date</code> and the text <code>opened</code> for every contract, plus one row with the <code>contract_id</code>, the <code>closed_on</code> date and the contract\'s <code>status</code> for every contract that has closed.', solution: "SELECT contract_id, start_date, 'opened' FROM contracts UNION ALL SELECT contract_id, closed_on, status FROM contracts WHERE closed_on IS NOT NULL;", hint: "Two SELECTs from contracts joined by UNION ALL. The second one needs WHERE closed_on IS NOT NULL." }
      ]
    },
    cte: {
      note: `<p>Real report queries are built in steps: first one row per contract, then one row per dealer, then the ratio. Name each step with a CTE and say out loud what one row of it stands for. That sentence is called the <strong>grain</strong>, and saying it catches most mistakes before they happen.</p>`,
      exercises: [
        { tag: T, prompt: 'For each dealer with at least 40 applications, show the <code>dealer_id</code>, the number of applications, the number approved and the approval rate as a percentage rounded to 1 decimal.', solution: "WITH d AS (SELECT dealer_id, COUNT(*) AS apps, SUM(CASE WHEN decision = 'approved' THEN 1 ELSE 0 END) AS approved FROM applications GROUP BY dealer_id) SELECT dealer_id, apps, approved, ROUND(100.0 * approved / apps, 1) FROM d WHERE apps >= 40;", hint: "CTE: per dealer_id, COUNT(*) and SUM(CASE WHEN decision = 'approved' THEN 1 ELSE 0 END). Then 100.0 * approved / apps, keeping apps >= 40." },
        { tag: T, prompt: 'An instalment is missed when its <code>paid_on</code> is NULL. Show the <code>contract_id</code>, the customer\'s <code>name</code> and the number of missed instalments for contracts with 3 or more. Most missed first; sort ties by <code>contract_id</code>.', solution: 'WITH missed AS (SELECT contract_id, COUNT(*) AS n FROM payments WHERE paid_on IS NULL GROUP BY contract_id) SELECT m.contract_id, cu.name, m.n FROM missed m JOIN contracts c ON c.contract_id = m.contract_id JOIN customers cu ON cu.customer_id = c.customer_id WHERE m.n >= 3 ORDER BY m.n DESC, m.contract_id;', ordered: true, hint: 'CTE: missed instalments per contract_id from payments. Then join to contracts and on to customers, keep n >= 3 and sort.' }
      ]
    },
    windows: {
      note: `<p>Windows answer "compared with the row before" and "first, second, third for each customer". Risk reporting leans on them. This month against last month for the same contract is <code>LAG(…) OVER (PARTITION BY contract_id ORDER BY month_end)</code>.</p>`,
      exercises: [
        { tag: T, prompt: 'Number each customer\'s contracts in the order they started. Show <code>customer_id</code>, <code>contract_id</code>, <code>start_date</code> and the number (1 for their first contract). Break ties by <code>contract_id</code>.', solution: 'SELECT customer_id, contract_id, start_date, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY start_date, contract_id) FROM contracts;', hint: 'ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY start_date, contract_id)' },
        { tag: T, prompt: 'Follow one contract into trouble. For contract 9, show each <code>month_end</code>, its <code>days_past_due</code> and the <code>days_past_due</code> one month earlier (NULL for its first month). Oldest month first.', solution: 'SELECT month_end, days_past_due, LAG(days_past_due) OVER (ORDER BY month_end) FROM monthly_status WHERE contract_id = 9 ORDER BY month_end;', ordered: true, hint: 'LAG(days_past_due) OVER (ORDER BY month_end), with WHERE contract_id = 9.' },
        { tag: T, prompt: 'Show the 2 largest contracts of each dealer by <code>amount_financed</code>: <code>dealer_id</code>, <code>contract_id</code>, <code>amount_financed</code>. Break ties by <code>contract_id</code>.', solution: 'WITH r AS (SELECT dealer_id, contract_id, amount_financed, ROW_NUMBER() OVER (PARTITION BY dealer_id ORDER BY amount_financed DESC, contract_id) AS rn FROM contracts) SELECT dealer_id, contract_id, amount_financed FROM r WHERE rn <= 2;', hint: 'ROW_NUMBER() OVER (PARTITION BY dealer_id ORDER BY amount_financed DESC, contract_id) in a CTE, then keep rn <= 2.' }
      ]
    },
    'dates-text': {
      note: `<p>Month buckets and date differences are daily work in finance: volume by month, days late, when a lease ends. Hand-typed text is the other daily chore. <code>TRIM</code> removes stray spaces and <code>UPPER</code> or <code>LOWER</code> makes spellings match before you group. Group by the cleaned expression itself: if you only reuse the column's own name, the database groups by the untidy original.</p>`,
      exercises: [
        { tag: T, prompt: 'For contracts that started in 2026, show the month as <code>YYYY-MM</code>, the number of contracts and the total <code>amount_financed</code>. Earliest month first.', solution: "SELECT strftime('%Y-%m', start_date) AS month, COUNT(*), SUM(amount_financed) FROM contracts WHERE start_date >= '2026-01-01' GROUP BY month ORDER BY month;", ordered: true, hint: "strftime('%Y-%m', start_date) AS month, WHERE start_date >= '2026-01-01', GROUP BY month ORDER BY month." },
        { tag: T, prompt: 'For every lease show the <code>contract_id</code>, the <code>start_date</code> and the date the lease ends: the start date plus <code>term_months</code> months.', solution: "SELECT contract_id, start_date, date(start_date, '+' || term_months || ' months') FROM contracts WHERE product = 'lease';", hint: "date(start_date, '+' || term_months || ' months')" },
        { tag: T, prompt: 'For instalments that were paid after their due date, show the <code>payment_id</code> and the number of days late.', solution: 'SELECT payment_id, julianday(paid_on) - julianday(due_date) FROM payments WHERE paid_on > due_date;', hint: 'julianday(paid_on) - julianday(due_date), WHERE paid_on > due_date' },
        { tag: T, prompt: 'City names in <code>customers</code> were typed by hand, so some have stray spaces or odd capitals. Show each city in capitals with the spaces trimmed off, and its number of customers, for the 5 cities with the most customers. Most first; sort ties by city.', solution: 'SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) AS n FROM customers GROUP BY UPPER(TRIM(city)) ORDER BY n DESC, clean_city LIMIT 5;', ordered: true, hint: 'SELECT UPPER(TRIM(city)) AS clean_city, COUNT(*) … GROUP BY UPPER(TRIM(city)). Grouping by plain city would keep the untidy spellings apart.' }
      ]
    },
    'changing-data': {
      note: `<p>Analysts rarely change production data, but they build their own tables and views all the time. A <strong>view</strong> saves a query under a name, and you can select from it like a table. <code>CREATE TABLE … AS SELECT</code> saves a query's result as a new table. A tidy view or summary table is exactly what you would point Tableau at.</p>
        <pre>CREATE VIEW lexus_contracts AS
SELECT c.contract_id, c.start_date, c.amount_financed
FROM contracts c
JOIN cars ca ON ca.car_id = c.car_id
WHERE ca.brand = 'Lexus';

CREATE TABLE lexus_by_year AS
SELECT strftime('%Y', start_date) AS year, COUNT(*) AS contracts
FROM lexus_contracts
GROUP BY year;</pre>`,
      exercises: [
        { tag: T, prompt: 'Create a view called <code>active_leases</code> that returns these columns for active leases, in this order: <code>contract_id</code>, <code>customer_id</code>, <code>start_date</code>, <code>term_months</code>.', solution: "CREATE VIEW active_leases AS SELECT contract_id, customer_id, start_date, term_months FROM contracts WHERE product = 'lease' AND status = 'active';", check: 'SELECT * FROM active_leases;', hint: "CREATE VIEW active_leases AS SELECT … FROM contracts WHERE product = 'lease' AND status = 'active'" },
        { tag: T, prompt: 'Build a summary table called <code>dealer_summary</code> with one row for each dealer that has contracts, and three columns in this order: the <code>dealer_id</code>, the number of contracts and the total <code>amount_financed</code>.', solution: 'CREATE TABLE dealer_summary AS SELECT dealer_id, COUNT(*) AS contracts, SUM(amount_financed) AS financed FROM contracts GROUP BY dealer_id;', check: 'SELECT * FROM dealer_summary;', hint: 'CREATE TABLE dealer_summary AS SELECT dealer_id, COUNT(*), SUM(amount_financed) FROM contracts GROUP BY dealer_id' }
      ]
    },
    classics: {
      note: `<p>The same patterns again, on the kind of tables you would meet in the job. If an interviewer hands you a schema like this one, expect "find the duplicates", "who did both" and "latest row for each customer".</p>`,
      exercises: [
        { tag: T, prompt: 'Some applications were entered twice. Find every combination of <code>customer_id</code>, <code>dealer_id</code>, <code>car_id</code> and <code>applied_on</code> that appears more than once. Show those four columns and the number of copies.', solution: 'SELECT customer_id, dealer_id, car_id, applied_on, COUNT(*) FROM applications GROUP BY customer_id, dealer_id, car_id, applied_on HAVING COUNT(*) > 1;', hint: 'GROUP BY all four columns, HAVING COUNT(*) > 1.' },
        { tag: T, prompt: 'Show the <code>name</code> of customers who have had both a loan and a lease.', solution: 'SELECT cu.name FROM customers cu JOIN contracts c ON c.customer_id = cu.customer_id GROUP BY cu.customer_id, cu.name HAVING COUNT(DISTINCT c.product) = 2;', hint: 'Join customers to contracts, group by customer, HAVING COUNT(DISTINCT c.product) = 2.' },
        { tag: T, prompt: 'For each customer with a contract, show the <code>customer_id</code> and the <code>contract_id</code>, <code>product</code> and <code>start_date</code> of their most recent contract. If two started the same day, take the higher <code>contract_id</code>.', solution: 'WITH r AS (SELECT customer_id, contract_id, product, start_date, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY start_date DESC, contract_id DESC) AS rn FROM contracts) SELECT customer_id, contract_id, product, start_date FROM r WHERE rn = 1;', hint: 'ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY start_date DESC, contract_id DESC) in a CTE, keep rn = 1.' }
      ]
    }
  };

  const LESSONS = [
    {
      id: 'data-quality', group: 'Analyst track', title: 'Check the data first',
      blurb: 'Row counts, gaps, ranges, duplicates, reconciling.',
      body: `
        <p>Wrong numbers in a report usually come from data nobody looked at. Before you analyse a table, profile it. Five checks cover most of what goes wrong:</p>
        <ol>
          <li><strong>Size and key.</strong> How many rows are there, and is the key really unique?</li>
          <li><strong>Missing values.</strong> <code>COUNT(*) - COUNT(col)</code> is the number of NULLs in a column.</li>
          <li><strong>Ranges.</strong> <code>MIN</code> and <code>MAX</code> of every number and date. Impossible values show up straight away.</li>
          <li><strong>Duplicates.</strong> <code>GROUP BY</code> the columns that should identify a row, <code>HAVING COUNT(*) &gt; 1</code>.</li>
          <li><strong>Reconciliation.</strong> Two tables that should agree: do they? <code>LEFT JOIN … IS NULL</code> finds what one has and the other lacks.</li>
        </ol>
        <pre>SELECT COUNT(*)                         AS row_count,
       COUNT(DISTINCT contract_id)      AS contracts,
       COUNT(*) - COUNT(closed_on)      AS still_open,
       MIN(start_date)                  AS first_start,
       MAX(start_date)                  AS last_start
FROM contracts;</pre>
        <p>To remove duplicates, number the copies and keep the first:</p>
        <pre>WITH numbered AS (
  SELECT *, ROW_NUMBER() OVER (
              PARTITION BY customer_id, dealer_id, car_id, applied_on
              ORDER BY application_id) AS copy
  FROM applications
)
SELECT * FROM numbered WHERE copy = 1;</pre>
        <p class="note">The finance tables on this site have problems planted in them on purpose: applications entered twice, impossible credit scores, untidy city names and one write-off that is missing from <code>chargeoffs</code>. "How would you check this data before you use it?" is a fair interview question for any analyst job, and the five checks above are a solid answer.</p>`,
      exercises: [
        { tag: T, prompt: 'Profile <code>applications</code> in one row: the number of rows, the number of rows with no <code>credit_score</code>, the lowest score and the highest score.', solution: 'SELECT COUNT(*), COUNT(*) - COUNT(credit_score), MIN(credit_score), MAX(credit_score) FROM applications;', hint: 'COUNT(*), COUNT(*) - COUNT(credit_score), MIN(credit_score), MAX(credit_score)' },
        { tag: T, prompt: 'Canadian credit scores run from 300 to 900. Show the <code>application_id</code>, <code>credit_score</code> and <code>decision</code> of applications with a score outside that range.', solution: 'SELECT application_id, credit_score, decision FROM applications WHERE credit_score < 300 OR credit_score > 900;', hint: 'WHERE credit_score < 300 OR credit_score > 900' },
        { tag: T, prompt: 'In lesson 6 you averaged the credit score of declined applications with those bad scores still in. What is the average for declined applications, rounded to a whole number, when you count only scores from 300 to 900?', solution: "SELECT ROUND(AVG(credit_score)) FROM applications WHERE decision = 'declined' AND credit_score BETWEEN 300 AND 900;", hint: "WHERE decision = 'declined' AND credit_score BETWEEN 300 AND 900" },
        { tag: T, prompt: 'In <code>payments</code>, each contract should have only one instalment per due date. Check it: in one row, show the number of rows in <code>payments</code> and the number of different <code>contract_id</code> and <code>due_date</code> pairs. If the two numbers match, the key is clean.', solution: 'SELECT COUNT(*), (SELECT COUNT(*) FROM (SELECT DISTINCT contract_id, due_date FROM payments)) FROM payments;', hint: 'SELECT COUNT(*), (SELECT COUNT(*) FROM (SELECT DISTINCT contract_id, due_date FROM payments)) FROM payments' },
        { tag: T, prompt: 'Some applications were entered twice (same <code>customer_id</code>, <code>dealer_id</code>, <code>car_id</code> and <code>applied_on</code>). Number the copies in each group by <code>application_id</code> and show the <code>application_id</code> of every second copy: the rows you would remove.', solution: 'WITH r AS (SELECT application_id, ROW_NUMBER() OVER (PARTITION BY customer_id, dealer_id, car_id, applied_on ORDER BY application_id) AS rn FROM applications) SELECT application_id FROM r WHERE rn > 1;', hint: 'ROW_NUMBER() OVER (PARTITION BY customer_id, dealer_id, car_id, applied_on ORDER BY application_id) in a CTE, then keep rn > 1.' },
        { tag: T, prompt: 'Reconcile two tables. Show the <code>contract_id</code> and <code>closed_on</code> date of contracts whose <code>status</code> is <code>charged_off</code> but which have no row in <code>chargeoffs</code>.', solution: "SELECT c.contract_id, c.closed_on FROM contracts c LEFT JOIN chargeoffs x ON x.contract_id = c.contract_id WHERE c.status = 'charged_off' AND x.contract_id IS NULL;", hint: "contracts LEFT JOIN chargeoffs, WHERE c.status = 'charged_off' AND x.contract_id IS NULL" },
        { tag: T, prompt: 'Find the untidy cities. Show the <code>customer_id</code> and <code>city</code> of customers whose city has a space at either end, or is typed all in capitals, or all in lower case.', solution: 'SELECT customer_id, city FROM customers WHERE city <> TRIM(city) OR city = UPPER(city) OR city = LOWER(city);', hint: 'city <> TRIM(city) finds stray spaces. city = UPPER(city) finds all capitals, city = LOWER(city) all lower case. Join the three with OR.' }
      ]
    },
    {
      id: 'portfolio', group: 'Analyst track', title: 'Portfolio reporting',
      blurb: 'Volumes, rates, mix and change over time.',
      body: `
        <p>These are the questions a business analyst at a lender answers every month: how much did we write, at what rates, what is the mix, and how did it change? A handful of patterns covers them.</p>
        <p><strong>Funnel rates.</strong> Approval rate is approved applications divided by all applications. Booking rate is signed contracts divided by approved applications.</p>
        <pre>SELECT COUNT(*) AS applications,
       SUM(CASE WHEN decision = 'approved' THEN 1 ELSE 0 END) AS approved,
       ROUND(100.0 * SUM(CASE WHEN decision = 'approved' THEN 1 ELSE 0 END)
             / COUNT(*), 1) AS approval_pct
FROM applications;</pre>
        <p><strong>Weighted average.</strong> The average rate on the money lent is not <code>AVG(apr)</code>. A $90,000 contract should count for more than a $20,000 one:</p>
        <pre>SELECT SUM(apr * amount_financed) / SUM(amount_financed) AS weighted_apr
FROM contracts;</pre>
        <p><strong>Ratio of sums, not average of ratios.</strong> For a portfolio figure, add up the top and the bottom first, then divide. Averaging each contract's own ratio answers a different question. Tableau has the same trap: <code>SUM([A]) / SUM([B])</code> is not <code>AVG([A] / [B])</code>.</p>
        <p><strong>Share of total.</strong> Divide each group's total by the total of all groups. The inner SUM is per group and the outer one, with an empty <code>OVER ()</code>, adds the groups together:</p>
        <pre>SELECT product,
       100.0 * SUM(amount_financed) / SUM(SUM(amount_financed)) OVER () AS pct
FROM contracts
GROUP BY product;</pre>
        <p><strong>Change over time.</strong> Group by month or year in a CTE, then compare each row with the one before using <code>LAG</code>.</p>
        <p class="note">Say the definition along with the number. "Approval rate is approved over all applications, withdrawn ones included" stops an argument before it starts.</p>`,
      exercises: [
        { tag: T, prompt: 'Show the funnel in one row: the number of applications, the number approved, the number of contracts, the approval rate (approved ÷ applications) and the booking rate (contracts ÷ approved). Both rates as percentages rounded to 1 decimal.', solution: "SELECT COUNT(*), SUM(CASE WHEN a.decision = 'approved' THEN 1 ELSE 0 END), COUNT(c.contract_id), ROUND(100.0 * SUM(CASE WHEN a.decision = 'approved' THEN 1 ELSE 0 END) / COUNT(*), 1), ROUND(100.0 * COUNT(c.contract_id) / SUM(CASE WHEN a.decision = 'approved' THEN 1 ELSE 0 END), 1) FROM applications a LEFT JOIN contracts c ON c.application_id = a.application_id;", hint: "applications LEFT JOIN contracts ON application_id. COUNT(*) is applications, SUM(CASE WHEN a.decision = 'approved' …) is approved, COUNT(c.contract_id) is contracts. Multiply by 100.0 before dividing." },
        { tag: T, prompt: 'For each <code>product</code>, show the plain average <code>apr</code> and the average weighted by <code>amount_financed</code>. Round both to 2 decimals.', solution: 'SELECT product, ROUND(AVG(apr), 2), ROUND(SUM(apr * amount_financed) / SUM(amount_financed), 2) FROM contracts GROUP BY product;', hint: 'ROUND(SUM(apr * amount_financed) / SUM(amount_financed), 2) is the weighted one.' },
        { tag: T, prompt: 'For each dealer <code>province</code>, show the total <code>amount_financed</code> and its share of the whole book as a percentage rounded to 1 decimal. Biggest first.', solution: 'SELECT d.province, SUM(c.amount_financed) AS financed, ROUND(100.0 * SUM(c.amount_financed) / SUM(SUM(c.amount_financed)) OVER (), 1) FROM contracts c JOIN dealers d ON d.dealer_id = c.dealer_id GROUP BY d.province ORDER BY financed DESC;', ordered: true, hint: '100.0 * SUM(c.amount_financed) / SUM(SUM(c.amount_financed)) OVER (), grouped by d.province.', chart: { type: 'bar', x: 0, y: 1, title: 'Amount financed by province', unit: '$' } },
        { tag: T, prompt: 'For 2026, show each month as <code>YYYY-MM</code>, the number of contracts started and the change from the month before (NULL for January). Earliest first.', solution: "WITH m AS (SELECT strftime('%Y-%m', start_date) AS month, COUNT(*) AS n FROM contracts WHERE start_date >= '2026-01-01' GROUP BY month) SELECT month, n, n - LAG(n) OVER (ORDER BY month) FROM m ORDER BY month;", ordered: true, hint: 'CTE: contracts per month in 2026. Then n - LAG(n) OVER (ORDER BY month).', chart: { type: 'line', x: 0, y: 1, title: 'Contracts started per month, 2026' } },
        { tag: T, prompt: 'Year over year. For each year of <code>start_date</code>, show the year, the total <code>amount_financed</code> and the growth on the year before as a percentage rounded to 1 decimal (NULL for the first year). Earliest first. The last year only runs to November.', solution: "WITH y AS (SELECT strftime('%Y', start_date) AS yr, SUM(amount_financed) AS financed FROM contracts GROUP BY yr) SELECT yr, financed, ROUND(100.0 * (financed - LAG(financed) OVER (ORDER BY yr)) / LAG(financed) OVER (ORDER BY yr), 1) FROM y ORDER BY yr;", ordered: true, hint: 'CTE: total per year. Then 100.0 * (financed - LAG(financed) OVER (ORDER BY yr)) / LAG(financed) OVER (ORDER BY yr).' },
        { tag: T, prompt: 'Loan-to-value (LTV) is <code>amount_financed</code> ÷ <code>vehicle_price</code>. Above 100% the customer borrowed more than the vehicle cost, because taxes and fees were rolled in. In one row, show how many contracts are above 100% and what percentage of all contracts that is, rounded to 1 decimal.', solution: 'SELECT SUM(CASE WHEN amount_financed > vehicle_price THEN 1 ELSE 0 END), ROUND(100.0 * SUM(CASE WHEN amount_financed > vehicle_price THEN 1 ELSE 0 END) / COUNT(*), 1) FROM contracts;', hint: 'SUM(CASE WHEN amount_financed > vehicle_price THEN 1 ELSE 0 END) counts them. Divide 100.0 times that by COUNT(*).' },
        { tag: T, prompt: 'Payment-to-income, two ways. For contracts whose customer has an <code>annual_income</code> on file, show in one row: total <code>monthly_payment</code> ÷ total monthly income (income ÷ 12), and the average of each contract\'s own payment ÷ monthly income. Both as percentages rounded to 1 decimal. They are not the same number.', solution: 'SELECT ROUND(100.0 * SUM(c.monthly_payment) / SUM(cu.annual_income / 12.0), 1), ROUND(AVG(100.0 * c.monthly_payment / (cu.annual_income / 12.0)), 1) FROM contracts c JOIN customers cu ON cu.customer_id = c.customer_id WHERE cu.annual_income IS NOT NULL;', hint: 'Join contracts to customers and keep annual_income IS NOT NULL. First: 100.0 * SUM(c.monthly_payment) / SUM(cu.annual_income / 12.0). Second: AVG(100.0 * c.monthly_payment / (cu.annual_income / 12.0)). Use 12.0, not 12, so the income is not cut to a whole number.' },
        { tag: T, prompt: 'A lease coming to an end is a chance to keep the customer. Show the month (<code>YYYY-MM</code>) and the number of active leases that reach the end of their term in each month of 2027. Earliest first. A month with none will be missing from your result: GROUP BY cannot make a row out of nothing.', solution: "SELECT strftime('%Y-%m', date(start_date, '+' || term_months || ' months')) AS month, COUNT(*) FROM contracts WHERE product = 'lease' AND status = 'active' AND date(start_date, '+' || term_months || ' months') BETWEEN '2027-01-01' AND '2027-12-31' GROUP BY month ORDER BY month;", ordered: true, hint: "The end date is date(start_date, '+' || term_months || ' months'). Keep the ones BETWEEN '2027-01-01' AND '2027-12-31' and group by strftime('%Y-%m', …)." }
      ]
    },
    {
      id: 'delinquency', group: 'Analyst track', title: 'Delinquency and roll rates',
      blurb: 'Days past due, buckets and who moves between them.',
      body: `
        <p>A contract is <strong>delinquent</strong> when a payment is overdue. <strong>Days past due</strong> (DPD) counts the days since the oldest unpaid instalment was due. Lenders group DPD into <strong>buckets</strong>: current, 1 to 29, 30 to 59, 60 to 89, and 90 or more.</p>
        <p><code>monthly_status</code> has one row for every open contract at every month end, with its <code>balance</code> and <code>days_past_due</code>. The latest month end is the state of the book today.</p>
        <pre>SELECT contract_id, days_past_due,
       CASE WHEN days_past_due = 0  THEN '0 Current'
            WHEN days_past_due &lt; 30 THEN '1-29'
            WHEN days_past_due &lt; 60 THEN '30-59'
            WHEN days_past_due &lt; 90 THEN '60-89'
            ELSE '90+' END AS bucket
FROM monthly_status
WHERE month_end = (SELECT MAX(month_end) FROM monthly_status);</pre>
        <p>The <strong>delinquency rate</strong> is usually measured in dollars: the balance that is 30 or more days past due, divided by the total balance. Always say whether a rate is by balance or by number of contracts. They can tell different stories.</p>
        <p>A <strong>roll rate</strong> is the share of contracts in one bucket that are in a worse bucket a month later. To measure it, put each row next to the same contract's row from the month before with <code>LAG</code>, then count the moves. A contract that goes back to 0 has <strong>cured</strong>.</p>
        <pre>SELECT contract_id, month_end, days_past_due,
       LAG(days_past_due) OVER (PARTITION BY contract_id
                                ORDER BY month_end) AS dpd_last_month
FROM monthly_status;</pre>
        <p class="note">In this made-up book a contract is written off at the first month end where it is 120 or more days past due, and that month is its last row. The late-payment rates here are far higher than a real prime lender would see, so that the buckets have enough contracts to practise on.</p>`,
      exercises: [
        { tag: T, prompt: 'For the latest month end, show each bucket (<code>0 Current</code>, <code>1-29</code>, <code>30-59</code>, <code>60-89</code>, <code>90+</code>), the number of contracts in it and their total <code>balance</code> rounded to whole dollars.', solution: 'SELECT ' + bucket('days_past_due') + ' AS bucket, COUNT(*), ROUND(SUM(balance)) FROM monthly_status WHERE month_end = ' + LATEST + ' GROUP BY bucket;', hint: 'Use the CASE from the lesson AS bucket, filter to the latest month_end, GROUP BY bucket with COUNT(*) and ROUND(SUM(balance)).' },
        { tag: T, prompt: 'What is the 30+ delinquency rate at the latest month end, by balance? That is the balance 30 or more days past due ÷ the total balance, as a percentage rounded to 2 decimals.', solution: 'SELECT ROUND(100.0 * SUM(CASE WHEN days_past_due >= 30 THEN balance ELSE 0 END) / SUM(balance), 2) FROM monthly_status WHERE month_end = ' + LATEST + ';', hint: '100.0 * SUM(CASE WHEN days_past_due >= 30 THEN balance ELSE 0 END) / SUM(balance)' },
        { tag: T, prompt: 'Show that rate as a trend: every <code>month_end</code> in 2026 and its 30+ delinquency rate by balance, rounded to 2 decimals. Earliest first.', solution: "SELECT month_end, ROUND(100.0 * SUM(CASE WHEN days_past_due >= 30 THEN balance ELSE 0 END) / SUM(balance), 2) FROM monthly_status WHERE month_end >= '2026-01-01' GROUP BY month_end ORDER BY month_end;", ordered: true, hint: "The same calculation, with WHERE month_end >= '2026-01-01' GROUP BY month_end ORDER BY month_end.", chart: { type: 'line', x: 0, y: 1, title: '30+ delinquency rate by balance, 2026', unit: '%' } },
        { tag: T, prompt: 'Is late payment linked to credit tier? For the latest month end, show each credit tier (the same tiers as lesson 10, from the contract\'s <code>credit_score</code>), the number of open contracts and the number that are 30 or more days past due.', solution: 'SELECT ' + TIER.replace(/credit_score/g, 'c.credit_score') + ' AS tier, COUNT(*), SUM(CASE WHEN m.days_past_due >= 30 THEN 1 ELSE 0 END) FROM monthly_status m JOIN contracts c ON c.contract_id = m.contract_id WHERE m.month_end = ' + LATEST + ' GROUP BY tier;', hint: 'monthly_status JOIN contracts for the credit_score, filter to the latest month_end, GROUP BY the tier CASE, and SUM(CASE WHEN m.days_past_due >= 30 THEN 1 ELSE 0 END).' },
        { tag: T, prompt: 'Start of a roll rate. Show the <code>contract_id</code>, <code>month_end</code>, <code>days_past_due</code> and the previous month\'s <code>days_past_due</code> for every row where the contract was 30 to 59 days past due the month before.', solution: 'WITH s AS (SELECT contract_id, month_end, days_past_due, LAG(days_past_due) OVER (PARTITION BY contract_id ORDER BY month_end) AS prev_dpd FROM monthly_status) SELECT contract_id, month_end, days_past_due, prev_dpd FROM s WHERE prev_dpd BETWEEN 30 AND 59;', hint: 'CTE with LAG(days_past_due) OVER (PARTITION BY contract_id ORDER BY month_end) AS prev_dpd, then WHERE prev_dpd BETWEEN 30 AND 59.' },
        { tag: T, prompt: 'Now the roll rate itself. Of all those rows (30 to 59 days past due the month before), show how many there are, the percentage that are now 60 or more days past due (rolled) and the percentage that are back to 0 (cured). Round both to 1 decimal.', solution: 'WITH s AS (SELECT days_past_due, LAG(days_past_due) OVER (PARTITION BY contract_id ORDER BY month_end) AS prev_dpd FROM monthly_status) SELECT COUNT(*), ROUND(100.0 * SUM(CASE WHEN days_past_due >= 60 THEN 1 ELSE 0 END) / COUNT(*), 1), ROUND(100.0 * SUM(CASE WHEN days_past_due = 0 THEN 1 ELSE 0 END) / COUNT(*), 1) FROM s WHERE prev_dpd BETWEEN 30 AND 59;', hint: 'Same CTE. Then COUNT(*), 100.0 * SUM(CASE WHEN days_past_due >= 60 THEN 1 ELSE 0 END) / COUNT(*), and the same with days_past_due = 0.' },
        { tag: T, prompt: 'Stretch question: the full roll table. Across the whole history, count how often a contract moved from each bucket one month to each bucket the next. Show the bucket the month before, the bucket now and the number of times. Use the five bucket labels from the lesson.', solution: 'WITH s AS (SELECT days_past_due AS dpd, LAG(days_past_due) OVER (PARTITION BY contract_id ORDER BY month_end) AS prev FROM monthly_status), b AS (SELECT ' + bucket('prev') + ' AS from_bucket, ' + bucket('dpd') + ' AS to_bucket FROM s WHERE prev IS NOT NULL) SELECT from_bucket, to_bucket, COUNT(*) FROM b GROUP BY from_bucket, to_bucket;', hint: 'Step 1: each row with LAG(days_past_due) as prev. Step 2: turn prev and days_past_due into bucket labels with two CASEs, leaving out rows where prev IS NULL. Step 3: GROUP BY both labels and COUNT(*).' },
        { tag: T, prompt: 'Where does <code>days_past_due</code> come from? Rebuild it from <code>payments</code>. For every active contract with an unpaid instalment, show the <code>contract_id</code> and the number of days from its oldest unpaid <code>due_date</code> to <code>2026-11-30</code>.', solution: "SELECT p.contract_id, julianday('2026-11-30') - julianday(MIN(p.due_date)) FROM payments p JOIN contracts c ON c.contract_id = p.contract_id WHERE p.paid_on IS NULL AND c.status = 'active' GROUP BY p.contract_id;", hint: "payments JOIN contracts, WHERE p.paid_on IS NULL AND c.status = 'active', GROUP BY p.contract_id, and julianday('2026-11-30') - julianday(MIN(p.due_date))." }
      ]
    },
    {
      id: 'vintage', group: 'Analyst track', title: 'Vintages and losses',
      blurb: 'Group contracts by when they started, then follow them.',
      body: `
        <p>A <strong>vintage</strong> (or cohort) is all the contracts that started in the same period. Comparing vintages is how a lender sees whether newer business is turning out better or worse than older business.</p>
        <p>When a lender gives up on collecting, the balance is <strong>charged off</strong> as a loss. Money that comes back later, mostly from selling the vehicle, is a <strong>recovery</strong>. <strong>Net loss</strong> is the amount charged off minus the amount recovered.</p>
        <pre>SELECT strftime('%Y', c.start_date) AS vintage,
       COUNT(*)             AS contracts,
       COUNT(x.contract_id) AS written_off
FROM contracts c
LEFT JOIN chargeoffs x ON x.contract_id = c.contract_id
GROUP BY vintage;</pre>
        <p>The LEFT JOIN matters: a vintage with no losses must still appear, with 0.</p>
        <p>Age is counted in <strong>months on book</strong>: the number of months from the start date to the date you are looking at.</p>
        <div class="scroll"><table class="ref">
          <tr><th>Database</th><th>Months from a to b</th></tr>
          <tr><td>SQLite (here)</td><td><code>(strftime('%Y', b) - strftime('%Y', a)) * 12 + (strftime('%m', b) - strftime('%m', a))</code></td></tr>
          <tr><td>SQL Server, Snowflake</td><td><code>DATEDIFF(month, a, b)</code></td></tr>
          <tr><td>PostgreSQL</td><td><code>(EXTRACT(YEAR FROM b) - EXTRACT(YEAR FROM a)) * 12 + (EXTRACT(MONTH FROM b) - EXTRACT(MONTH FROM a))</code></td></tr>
        </table></div>
        <p>A <strong>first payment default</strong> is a contract whose very first instalment is missed. It is watched closely because it can point to fraud or to an approval that should not have happened.</p>
        <p class="note">Young vintages always look clean. A contract from this year has not had time to go wrong, so compare vintages at the same age, not at today's date.</p>`,
      exercises: [
        { tag: T, prompt: 'For each vintage year (the year of <code>start_date</code>), show the year, the number of contracts and the number whose <code>status</code> is <code>charged_off</code>.', solution: "SELECT strftime('%Y', start_date) AS vintage, COUNT(*), SUM(CASE WHEN status = 'charged_off' THEN 1 ELSE 0 END) FROM contracts GROUP BY vintage;", hint: "strftime('%Y', start_date) AS vintage, COUNT(*), SUM(CASE WHEN status = 'charged_off' THEN 1 ELSE 0 END), GROUP BY vintage." },
        { tag: T, prompt: 'Net loss rate by vintage year, using the <code>chargeoffs</code> table. Show the year, the total <code>amount_financed</code>, the net loss (<code>amount</code> minus <code>recovered</code>, and 0 for a year with none) rounded to whole dollars, and the net loss as a percentage of the amount financed, rounded to 2 decimals.', solution: "SELECT strftime('%Y', c.start_date) AS vintage, SUM(c.amount_financed), ROUND(COALESCE(SUM(x.amount - x.recovered), 0)), ROUND(100.0 * COALESCE(SUM(x.amount - x.recovered), 0) / SUM(c.amount_financed), 2) FROM contracts c LEFT JOIN chargeoffs x ON x.contract_id = c.contract_id GROUP BY vintage;", hint: 'contracts LEFT JOIN chargeoffs, GROUP BY the year. Net loss is COALESCE(SUM(x.amount - x.recovered), 0).', chart: { type: 'bar', x: 0, y: 3, title: 'Net loss as a share of amount financed, by vintage', unit: '%' } },
        { tag: T, prompt: 'How much comes back? In one row, show the total <code>amount</code> charged off, the total <code>recovered</code> (both rounded to whole dollars) and recovered as a percentage of the amount, rounded to 1 decimal. Leave out write-offs from October 2026 onward, because those vehicles have not been sold yet.', solution: "SELECT ROUND(SUM(amount)), ROUND(SUM(recovered)), ROUND(100.0 * SUM(recovered) / SUM(amount), 1) FROM chargeoffs WHERE charged_off_on < '2026-10-01';", hint: "WHERE charged_off_on < '2026-10-01', then ROUND(SUM(amount)), ROUND(SUM(recovered)) and 100.0 * SUM(recovered) / SUM(amount)." },
        { tag: T, prompt: 'How old were contracts when they were written off? For each row in <code>chargeoffs</code>, show the <code>contract_id</code> and its months on book: the number of months from the contract\'s <code>start_date</code> to <code>charged_off_on</code>.', solution: 'SELECT x.contract_id, ' + MONTHS_ON_BOOK + ' FROM chargeoffs x JOIN contracts c ON c.contract_id = x.contract_id;', hint: "Join chargeoffs to contracts. Months = (year of charged_off_on - year of start_date) * 12 + (month of charged_off_on - month of start_date), using strftime('%Y', …) and strftime('%m', …)." },
        { tag: T, prompt: 'First payment default. Show the <code>contract_id</code> of contracts whose first instalment was never paid, or was paid 30 or more days after it was due.', solution: 'WITH f AS (SELECT contract_id, due_date, paid_on, ROW_NUMBER() OVER (PARTITION BY contract_id ORDER BY due_date) AS rn FROM payments) SELECT contract_id FROM f WHERE rn = 1 AND (paid_on IS NULL OR julianday(paid_on) - julianday(due_date) >= 30);', hint: 'Number each contract\'s instalments by due_date with ROW_NUMBER(). Keep rn = 1 where paid_on IS NULL OR julianday(paid_on) - julianday(due_date) >= 30.' },
        { tag: T, prompt: 'Stretch question: a vintage curve. For the 2023 and 2024 vintages, show the vintage year, the months on book at which write-offs happened and the running count of write-offs up to that age. Sort by vintage, then months on book.', solution: "WITH co AS (SELECT strftime('%Y', c.start_date) AS vintage, " + MONTHS_ON_BOOK + " AS mob FROM chargeoffs x JOIN contracts c ON c.contract_id = x.contract_id WHERE c.start_date < '2025-01-01'), by_mob AS (SELECT vintage, mob, COUNT(*) AS n FROM co GROUP BY vintage, mob) SELECT vintage, mob, SUM(n) OVER (PARTITION BY vintage ORDER BY mob) FROM by_mob ORDER BY vintage, mob;", ordered: true, hint: 'Step 1: each write-off with its vintage year and months on book (start_date before 2025). Step 2: count per vintage and months on book. Step 3: SUM(n) OVER (PARTITION BY vintage ORDER BY mob).', chart: { type: 'line', x: 1, y: 2, series: 0, step: true, xLabel: 'Months on book', title: 'Running count of write-offs, by vintage year' } }
      ]
    },
    {
      id: 'tableau', group: 'Analyst track', title: 'SQL for Tableau',
      blurb: 'Shape the data so the chart is easy.',
      body: `
        <p>Tableau writes SQL for you. Drag <em>Province</em> to Rows and <em>SUM(Amount Financed)</em> to Columns and it sends the database a GROUP BY. So everything in this course carries over. Only the words change.</p>
        <div class="scroll"><table class="ref">
          <tr><th>In Tableau</th><th>In SQL</th></tr>
          <tr><td>A dimension in the view</td><td>a column in <code>GROUP BY</code></td></tr>
          <tr><td>A measure, such as <code>SUM([Balance])</code></td><td><code>SUM(balance)</code></td></tr>
          <tr><td>A filter on a dimension</td><td><code>WHERE</code></td></tr>
          <tr><td>A filter on a measure</td><td><code>HAVING</code></td></tr>
          <tr><td>A calculated field with IF</td><td><code>CASE WHEN</code></td></tr>
          <tr><td><code>{ FIXED [Customer Id] : MIN([Start Date]) }</code></td><td><code>MIN(start_date) OVER (PARTITION BY customer_id)</code></td></tr>
          <tr><td><code>RUNNING_SUM(SUM([Amount]))</code></td><td><code>SUM(SUM(amount)) OVER (ORDER BY month)</code></td></tr>
        </table></div>
        <p>The <a href="#tableau-guide">Tableau guide</a> has the full list and the questions interviewers ask. Three habits make a data source that behaves:</p>
        <ol>
          <li><strong>Know the grain.</strong> Say what one row is. Tableau will happily add up a column that your join repeated.</li>
          <li><strong>Keep it long, not wide.</strong> One row per month and product with one <code>balance</code> column is better than a column for every month.</li>
          <li><strong>Aggregate in the right place.</strong> For a very large table, summarise in SQL (a view or custom SQL) and hand Tableau the summary. Otherwise keep the detail and let Tableau add it up.</li>
        </ol>
        <p>The classic mistake is a join that <strong>fans out</strong>. A contract has many payments, so joining <code>contracts</code> to <code>payments</code> repeats <code>amount_financed</code> once per payment and its total explodes. Add the payments up to one row per contract first, then join.</p>
        <p class="note">When you get an exercise right in this lesson, the result is also drawn as a chart: the same picture Tableau would make from those rows.</p>`,
      exercises: [
        { tag: T, prompt: 'A bar chart needs one dimension and one measure. Show each car <code>body_style</code> and the number of contracts that financed one, most first; sort ties by body style.', solution: 'SELECT ca.body_style, COUNT(*) AS n FROM contracts c JOIN cars ca ON ca.car_id = c.car_id GROUP BY ca.body_style ORDER BY n DESC, ca.body_style;', ordered: true, hint: 'contracts JOIN cars, GROUP BY ca.body_style, COUNT(*), ORDER BY the count DESC, then body style.', chart: { type: 'bar', x: 0, y: 1, title: 'Contracts by body style' } },
        { tag: T, prompt: 'A line chart needs a date and a measure. For every <code>month_end</code>, show the total <code>balance</code> of the book rounded to whole dollars. Earliest first.', solution: 'SELECT month_end, ROUND(SUM(balance)) FROM monthly_status GROUP BY month_end ORDER BY month_end;', ordered: true, hint: 'GROUP BY month_end, ROUND(SUM(balance)), ORDER BY month_end.', chart: { type: 'line', x: 0, y: 1, title: 'Total balance at each month end', unit: '$' } },
        { tag: T, prompt: 'A second dimension becomes colour. For every <code>month_end</code> from 2025 on and each <code>product</code>, show the month end, the product and the total balance rounded to whole dollars. Sort by month end, then product.', solution: "SELECT m.month_end, c.product, ROUND(SUM(m.balance)) FROM monthly_status m JOIN contracts c ON c.contract_id = m.contract_id WHERE m.month_end >= '2025-01-01' GROUP BY m.month_end, c.product ORDER BY m.month_end, c.product;", ordered: true, hint: "monthly_status JOIN contracts for the product, WHERE m.month_end >= '2025-01-01', GROUP BY m.month_end, c.product, ORDER BY both.", chart: { type: 'line', x: 0, y: 2, series: 1, title: 'Balance at each month end, by product', unit: '$' } },
        { tag: T, prompt: 'A join that double counts. For each <code>product</code>, show the total <code>amount_financed</code> and the total <code>amount_paid</code> from <code>payments</code>, rounded to 2 decimals. Joining the two tables directly repeats every contract once per payment, so add up the payments for each contract first. Contracts with no payments yet still count.', solution: 'WITH paid AS (SELECT contract_id, SUM(amount_paid) AS paid FROM payments GROUP BY contract_id) SELECT c.product, SUM(c.amount_financed), ROUND(SUM(COALESCE(p.paid, 0)), 2) FROM contracts c LEFT JOIN paid p ON p.contract_id = c.contract_id GROUP BY c.product;', hint: 'CTE: SUM(amount_paid) per contract_id. Then contracts LEFT JOIN that CTE, GROUP BY product, SUM(c.amount_financed) and ROUND(SUM(COALESCE(p.paid, 0)), 2).' },
        { tag: T, prompt: 'In Tableau, <code>{ FIXED [Customer Id] : MIN([Start Date]) }</code> puts the customer\'s first start date on every row. Write it in SQL: for every contract show the <code>contract_id</code>, <code>customer_id</code>, <code>start_date</code>, the customer\'s first start date, and <code>New</code> if this contract started on that first date or <code>Repeat</code> if it started later.', solution: "SELECT contract_id, customer_id, start_date, MIN(start_date) OVER (PARTITION BY customer_id), CASE WHEN start_date = MIN(start_date) OVER (PARTITION BY customer_id) THEN 'New' ELSE 'Repeat' END FROM contracts;", hint: "MIN(start_date) OVER (PARTITION BY customer_id) is the first start date. Compare start_date with it inside a CASE." },
        { tag: T, prompt: 'Tableau\'s <code>RUNNING_SUM</code> in SQL. For 2026, show each month (<code>YYYY-MM</code>), the <code>amount_financed</code> that month and the running total for the year so far. Earliest first.', solution: "WITH m AS (SELECT strftime('%Y-%m', start_date) AS month, SUM(amount_financed) AS financed FROM contracts WHERE start_date >= '2026-01-01' GROUP BY month) SELECT month, financed, SUM(financed) OVER (ORDER BY month) FROM m ORDER BY month;", ordered: true, hint: 'CTE: amount financed per month in 2026. Then SUM(financed) OVER (ORDER BY month).', chart: { type: 'line', x: 0, y: 2, title: 'Amount financed in 2026, running total', unit: '$' } },
        { tag: T, prompt: 'Long, not wide. For the latest month end, return three rows for each <code>product</code>: the product, a measure name and its value. The measures are <code>contracts</code> (the number of contracts in that snapshot), <code>balance</code> (their total balance rounded to whole dollars) and <code>past_due_30</code> (the number that are 30 or more days past due).', solution: "WITH latest AS (SELECT c.product, m.balance, m.days_past_due FROM monthly_status m JOIN contracts c ON c.contract_id = m.contract_id WHERE m.month_end = " + LATEST + ") SELECT product, 'contracts', COUNT(*) FROM latest GROUP BY product UNION ALL SELECT product, 'balance', ROUND(SUM(balance)) FROM latest GROUP BY product UNION ALL SELECT product, 'past_due_30', SUM(CASE WHEN days_past_due >= 30 THEN 1 ELSE 0 END) FROM latest GROUP BY product;", hint: "CTE: the latest month's rows joined to contracts for the product. Then three SELECTs from it, each with GROUP BY product and its own text label, glued together with UNION ALL." }
      ]
    }
  ];

  // [word, what it means, lesson to practise it in (optional)]
  const GLOSSARY = [
    {
      title: 'The products',
      terms: [
        ['Captive finance company', 'A lender owned by a car maker. It finances that maker\'s vehicles for customers and for dealers. Toyota Financial Services is the captive for Toyota and Lexus.'],
        ['Retail loan', 'The customer borrows to buy the vehicle, repays in monthly instalments and owns it outright at the end. Also called a finance contract.'],
        ['Lease', 'The customer pays to use the vehicle for a fixed term, then hands it back or buys it for the residual value.'],
        ['Residual value', 'What the vehicle is expected to be worth when the lease ends. It is set on day one. In this data it is the <code>residual_value</code> column, NULL for loans.'],
        ['Term', 'The length of the contract in months: <code>term_months</code>.'],
        ['APR', 'Annual percentage rate: the yearly interest rate on the contract. Stored here as a percentage, so 6.49 means 6.49%.'],
        ['Subvented rate', 'A promotional rate below the going rate, such as 0.99%, paid for by the car maker to help sell vehicles.', 'where'],
        ['Amount financed', 'The money actually lent: the price plus taxes and fees, minus the down payment and trade-in.'],
        ['Wholesale or floorplan financing', 'Loans to dealers so they can keep vehicles in stock. It is a large part of a captive lender\'s business, and it is not in this practice data.']
      ]
    },
    {
      title: 'Getting a contract',
      terms: [
        ['Application', 'A request for credit sent in by a dealer for a customer. One row in <code>applications</code>.'],
        ['Credit score', 'A number from a credit bureau that sums up how a person has handled debt. In Canada it runs from 300 to 900, and higher means lower risk.', 'data-quality'],
        ['Credit tier', 'A band of credit scores that a lender treats alike for pricing and approval. Every lender has its own cut-offs.', 'case'],
        ['Approval rate', 'Approved applications ÷ all applications.', 'portfolio'],
        ['Booking rate', 'Signed contracts ÷ approved applications. Also called the funding, capture or take rate. Not every approved customer signs.', 'portfolio'],
        ['Origination', 'Creating a new contract. "Originations" is the volume of new business in a period.', 'portfolio'],
        ['Loan-to-value (LTV)', 'Amount financed ÷ the value of the vehicle. Above 100% means the customer owes more than the vehicle is worth.', 'portfolio'],
        ['Payment-to-income (PTI)', 'The monthly payment ÷ the customer\'s monthly income.', 'portfolio']
      ]
    },
    {
      title: 'Paying it back',
      terms: [
        ['Instalment', 'One scheduled monthly payment. One row in <code>payments</code>.'],
        ['Days past due (DPD)', 'The number of days since the oldest unpaid instalment was due. 0 means the contract is current.', 'delinquency'],
        ['Delinquent', 'Behind on payments. Usually reported from 30 days past due.', 'delinquency'],
        ['Delinquency bucket', 'A range of days past due: current, 1 to 29, 30 to 59, 60 to 89, 90 or more.', 'delinquency'],
        ['Cure', 'A delinquent contract catches up and is current again.', 'delinquency'],
        ['Prepayment', 'Paying the contract off before the end of its term, often when the customer trades the vehicle in.'],
        ['Maturity', 'The end of the term. For a lease it is the moment the customer returns the vehicle, buys it or takes a new one.', 'portfolio']
      ]
    },
    {
      title: 'When payments stop',
      terms: [
        ['Default', 'The customer has stopped paying as agreed. The exact definition varies; 90 days past due is a common line.'],
        ['Repossession', 'The lender takes the vehicle back to sell it.'],
        ['Charge-off', 'The lender writes the remaining balance off as a loss. Also called a write-off. In this data it happens at 120 days past due.', 'vintage'],
        ['Recovery', 'Money collected after a charge-off, mostly from selling the vehicle.', 'vintage'],
        ['Net loss', 'The amount charged off minus recoveries.', 'vintage'],
        ['First payment default', 'The very first instalment is missed. A warning sign for fraud or a poor approval.', 'vintage']
      ]
    },
    {
      title: 'Looking at the whole book',
      terms: [
        ['Portfolio, book, receivables', 'All the contracts that are open, or the money owed on them.'],
        ['As-of date', 'The date a report describes. Everything here is as of November 30, 2026.'],
        ['Snapshot', 'A copy of the state of every contract on one date. <code>monthly_status</code> holds one per month end.', 'subqueries'],
        ['Delinquency rate', 'Delinquent balance ÷ total balance (or delinquent contracts ÷ all contracts). Say which.', 'delinquency'],
        ['Roll rate', 'The share of contracts in one delinquency bucket that move to a worse bucket by the next month.', 'delinquency'],
        ['Vintage or cohort', 'All the contracts that started in the same month, quarter or year.', 'vintage'],
        ['Months on book', 'The age of a contract in months since it started.', 'vintage'],
        ['Net charge-off rate', 'Net losses in a period ÷ the average balance in that period, usually stated per year.'],
        ['Weighted average', 'An average where bigger contracts count for more, such as the average APR weighted by amount financed.', 'portfolio']
      ]
    },
    {
      title: 'Risk words you may hear',
      terms: [
        ['PD, LGD, EAD', 'Probability of default (how likely a contract is to go bad), loss given default (the share of the balance lost if it does) and exposure at default (the balance at that moment). Expected loss = PD × LGD × EAD.'],
        ['Expected credit loss (ECL)', 'The loss a lender expects on its book and must set money aside for. Under the IFRS 9 accounting standard, contracts are grouped into three stages: performing, credit risk has risen significantly, and credit-impaired.'],
        ['Scorecard', 'A model that turns facts about an applicant into a score used to approve, decline or price the application.'],
        ['Risk appetite', 'How much risk the business has decided it is willing to take, usually written down as limits that reports are checked against.']
      ]
    },
    {
      title: 'Data warehouse words',
      terms: [
        ['Fact table', 'A table of events or measurements, with numbers you add up: <code>payments</code>, <code>monthly_status</code>, <code>contracts</code>.', 'inner-join'],
        ['Dimension table', 'A table that describes things you group and filter by: <code>customers</code>, <code>dealers</code>, <code>cars</code>.', 'inner-join'],
        ['Star schema', 'One fact table in the middle joined to several dimension tables around it. The usual layout for reporting.'],
        ['Grain', 'What one row of a table stands for: one payment, one contract per month end. Know it before you join or sum.', 'cte'],
        ['ETL / ELT', 'Extract, transform, load: the jobs that copy data from the systems that run the business into the warehouse and tidy it on the way.'],
        ['Data mart', 'A part of the warehouse built for one team or subject, such as risk or sales.'],
        ['View', 'A saved query that you can select from like a table.', 'changing-data'],
        ['Slowly changing dimension', 'A dimension that keeps history, such as a customer\'s old and new address, each with the dates it applied.']
      ]
    }
  ];

  const TABLEAU = {
    intro: `<p>Tableau is a tool for turning tables into charts and dashboards by dragging fields around. Underneath, it sends queries to the database for you. If you can write the SQL in this course, you already understand what Tableau is doing. This page maps one onto the other and lists the questions that come up in interviews.</p>`,
    ideas: `
      <p>Every field in Tableau is either a dimension or a measure.</p>
      <ul>
        <li>A <strong>dimension</strong> is something you group by: province, product, credit tier, month. It decides how many marks are drawn.</li>
        <li>A <strong>measure</strong> is a number you aggregate: balance, amount financed, a count. Tableau wraps it in SUM, AVG, COUNT and so on.</li>
        <li><strong>Discrete</strong> fields show as blue pills and make headers. <strong>Continuous</strong> fields show as green pills and make an axis. A date can be either: discrete months make twelve columns, a continuous date makes a timeline.</li>
        <li>The dimensions in the view set its <strong>level of detail</strong>. Add one and the marks split further, exactly like adding a column to GROUP BY.</li>
      </ul>
      <p>Two examples from this site's data. Each one is a real query, run as you opened this page, with the chart those rows make.</p>`,
    examples: [
      { title: 'Rows: Province. Columns: SUM(Amount Financed).', sql: 'SELECT d.province, SUM(c.amount_financed) AS amount_financed\nFROM contracts c\nJOIN dealers d ON d.dealer_id = c.dealer_id\nGROUP BY d.province\nORDER BY amount_financed DESC;', chart: { type: 'bar', x: 0, y: 1, title: 'Amount financed by province', unit: '$' } },
      { title: 'Columns: Month End. Rows: 30+ delinquency rate. Colour: Product.', sql: "SELECT m.month_end, c.product,\n       ROUND(100.0 * SUM(CASE WHEN m.days_past_due >= 30 THEN m.balance ELSE 0 END)\n             / SUM(m.balance), 2) AS rate_30_plus\nFROM monthly_status m\nJOIN contracts c ON c.contract_id = m.contract_id\nWHERE m.month_end >= '2025-01-01'\nGROUP BY m.month_end, c.product\nORDER BY m.month_end, c.product;", chart: { type: 'line', x: 0, y: 2, series: 1, title: '30+ delinquency rate by balance, by product', unit: '%' } }
    ],
    map: [
      ['A dimension on Rows or Columns', '<code>GROUP BY</code> that column'],
      ['<code>SUM([Balance])</code>, <code>AVG([Apr])</code>', '<code>SUM(balance)</code>, <code>AVG(apr)</code>'],
      ['<code>COUNTD([Customer Id])</code>', '<code>COUNT(DISTINCT customer_id)</code>'],
      ['Filter on a dimension', '<code>WHERE</code>'],
      ['Filter on an aggregated measure', '<code>HAVING</code>'],
      ['Sort', '<code>ORDER BY</code>'],
      ['Top N filter', '<code>ORDER BY … LIMIT N</code>, or <code>RANK()</code>'],
      ['Calculated field on each row: <code>[Amount Financed] / [Vehicle Price]</code>', 'an expression in <code>SELECT</code>'],
      ['<code>IF … THEN … ELSEIF … ELSE … END</code>', '<code>CASE WHEN … THEN … ELSE … END</code>'],
      ['<code>IFNULL([Employment], \'Not recorded\')</code>, <code>ZN([Recovered])</code>', '<code>COALESCE(employment, \'Not recorded\')</code>, <code>COALESCE(recovered, 0)</code>'],
      ['<code>DATETRUNC(\'month\', [Start Date])</code>', '<code>strftime(\'%Y-%m\', start_date)</code> here; <code>DATE_TRUNC(\'month\', start_date)</code> in PostgreSQL and Snowflake'],
      ['<code>DATEDIFF(\'day\', [Due Date], [Paid On])</code>', '<code>julianday(paid_on) - julianday(due_date)</code> here; <code>DATEDIFF(day, due_date, paid_on)</code> in SQL Server and Snowflake'],
      ['Relationship or join between tables', '<code>JOIN … ON</code>'],
      ['Union of tables', '<code>UNION ALL</code>'],
      ['Pivot columns to rows', 'one <code>SELECT</code> per column, glued with <code>UNION ALL</code>'],
      ['A dimension on Columns making a crosstab', '<code>SUM(CASE WHEN … THEN x ELSE 0 END)</code> for each column'],
      ['<code>{ FIXED [Customer Id] : MIN([Start Date]) }</code>', '<code>MIN(start_date) OVER (PARTITION BY customer_id)</code>, or a grouped subquery joined back'],
      ['<code>RUNNING_SUM(SUM([Amount]))</code>', '<code>SUM(SUM(amount)) OVER (ORDER BY month)</code>'],
      ['<code>LOOKUP(SUM([Balance]), -1)</code>', '<code>LAG(SUM(balance)) OVER (ORDER BY month)</code>'],
      ['<code>RANK(SUM([Amount]))</code>', '<code>RANK() OVER (ORDER BY SUM(amount) DESC)</code>'],
      ['<code>SUM([Amount]) / TOTAL(SUM([Amount]))</code>', '<code>SUM(amount) / SUM(SUM(amount)) OVER ()</code>'],
      ['A parameter', 'a value you type into the <code>WHERE</code> each time'],
      ['Custom SQL, or a database view, as the data source', 'the query itself']
    ],
    sections: [
      {
        title: 'Connecting to data',
        html: `
          <ul>
            <li><strong>Live connection</strong>: every click sends a query to the database. The data is always current, and speed depends on the database.</li>
            <li><strong>Extract</strong>: Tableau copies the data into its own fast file (a <code>.hyper</code> file) and refreshes it on a schedule. Usually quicker, and as fresh as the last refresh.</li>
          </ul>
          <p>Four ways to combine tables:</p>
          <div class="scroll"><table class="ref">
            <tr><th>Method</th><th>What happens</th><th>Reach for it when</th></tr>
            <tr><td>Relationship</td><td>You link the tables and Tableau works out the join for each chart, at the right grain. It does not repeat rows.</td><td>Tables have different grains, such as contracts and payments. This is the default.</td></tr>
            <tr><td>Join</td><td>The tables are merged into one flat table first, exactly as in SQL. A one-to-many join repeats rows.</td><td>You need the merged table itself, or a specific join type.</td></tr>
            <tr><td>Blend</td><td>Two separate data sources are each summarised, then matched on a shared field, for one sheet.</td><td>The data lives in two places that cannot be joined.</td></tr>
            <tr><td>Union</td><td>Rows of one table are stacked under another.</td><td>The same layout is split across files or months.</td></tr>
          </table></div>
          <p>You can also paste a query in as <strong>custom SQL</strong>, or point Tableau at a database view. Tableau wraps custom SQL inside its own queries, which can be slow, so a view or the relationship model is often the better choice. Use custom SQL when you need the database to do something first: fix the grain, clean a column, or cut a huge table down.</p>`
      },
      {
        title: 'Four kinds of calculation',
        html: `
          <div class="scroll"><table class="ref">
            <tr><th>Kind</th><th>Worked out</th><th>Example</th></tr>
            <tr><td>Row-level</td><td>for every row of the data</td><td><code>[Amount Financed] / [Vehicle Price]</code></td></tr>
            <tr><td>Aggregate</td><td>for every mark in the view</td><td><code>SUM([Amount Financed]) / SUM([Vehicle Price])</code></td></tr>
            <tr><td>Level of detail (LOD)</td><td>at a grain you name, whatever the view shows</td><td><code>{ FIXED [Customer Id] : MIN([Start Date]) }</code></td></tr>
            <tr><td>Table calculation</td><td>last, across the numbers already in the view</td><td><code>RUNNING_SUM(SUM([Amount Financed]))</code></td></tr>
          </table></div>
          <p>The first two rows are the "ratio of sums or average of ratios" question from the portfolio lesson. They give different answers, and the aggregate one is nearly always what a portfolio figure needs.</p>
          <p>Calculated fields you would build for this site's data:</p>
          <pre>// 30+ delinquency rate by balance
SUM(IF [Days Past Due] >= 30 THEN [Balance] END) / SUM([Balance])

// Credit tier
IF ISNULL([Credit Score]) THEN 'No score'
ELSEIF [Credit Score] >= 760 THEN 'Tier 1'
ELSEIF [Credit Score] >= 700 THEN 'Tier 2'
ELSEIF [Credit Score] >= 640 THEN 'Tier 3'
ELSE 'Tier 4' END

// New or repeat customer
IF [Start Date] = { FIXED [Customer Id] : MIN([Start Date]) }
THEN 'New' ELSE 'Repeat' END

// Change in balance from the month before
SUM([Balance]) - LOOKUP(SUM([Balance]), -1)</pre>`
      },
      {
        title: 'The order Tableau does things in',
        html: `
          <p>Like SQL, Tableau works in a fixed order, and it explains most "why did my number not change?" puzzles. Filters higher in the list happen first.</p>
          <ol>
            <li>Extract filters</li>
            <li>Data source filters</li>
            <li>Context filters</li>
            <li>Sets, Top N and conditional filters, and <code>FIXED</code> LOD calculations</li>
            <li>Dimension filters</li>
            <li><code>INCLUDE</code> and <code>EXCLUDE</code> LOD calculations, and data blending</li>
            <li>Measure filters</li>
            <li>Table calculations, totals and forecasts</li>
            <li>Table calculation filters</li>
            <li>Trend lines and reference lines</li>
          </ol>
          <p>The one to remember: a <code>FIXED</code> calculation and a Top N filter are worked out <em>before</em> ordinary dimension filters. If a filter must apply first, right-click it and choose <strong>Add to Context</strong>.</p>`
      },
      {
        title: 'A delinquency dashboard, start to finish',
        html: `
          <p>A sketch of how the SQL in the analyst lessons turns into a dashboard. It is a useful story to tell when someone asks how you would build one.</p>
          <ol>
            <li><strong>Data source.</strong> A view with one row per contract per month end: month end, balance, days past due, bucket, plus the product, credit tier, province and vintage year joined on from <code>contracts</code> and <code>dealers</code>. State the grain in the view's name or description.</li>
            <li><strong>Headline numbers.</strong> Total balance, 30+ rate by balance, 60+ rate, and net loss so far this year, each for the latest month end.</li>
            <li><strong>Trend.</strong> A line of the 30+ rate by month end, with product on colour.</li>
            <li><strong>Where it is.</strong> Bars of the 30+ rate by credit tier and by province.</li>
            <li><strong>Movement.</strong> A roll-rate table: the bucket last month against the bucket this month.</li>
            <li><strong>Filters.</strong> One row at the top: as-of month, product, province. They apply to every chart, so the numbers always agree with each other.</li>
            <li><strong>Check it.</strong> Before anyone sees it, compare the dashboard's total balance with a plain SQL query. If they differ, a join is repeating rows or a filter is hiding some.</li>
          </ol>`
      }
    ],
    qa: [
      ['What is the difference between a dimension and a measure?', 'A dimension is a field you group and slice by, such as product or province. A measure is a number you aggregate, such as balance. Dimensions decide how many marks there are; measures decide their size or position.'],
      ['Discrete or continuous? Blue or green?', 'Discrete fields (blue) have separate values and create headers. Continuous fields (green) form an unbroken range and create an axis. It is a separate question from dimension or measure: a date dimension can be either.'],
      ['Live connection or extract?', 'Live queries the database every time, so it is always current and only as fast as the database. An extract is a copy in Tableau\'s own fast format that is refreshed on a schedule. Use an extract for speed, live when the data must be up to the minute.'],
      ['Join, relationship, blend or union?', 'A join merges tables into one flat table and can repeat rows. A relationship links tables and lets Tableau join them at the right grain for each chart. A blend combines two separate data sources after each is summarised. A union stacks rows.'],
      ['Why did my total double after I added a table?', 'The join is one-to-many, so each row on the "one" side is repeated and summed more than once. Fix it by using a relationship, by summarising the "many" table to one row per key first, or with a FIXED calculation.'],
      ['What is a level of detail (LOD) expression?', 'A calculation done at a grain you choose, not the grain of the view. FIXED uses exactly the dimensions you list. INCLUDE adds dimensions to the view\'s grain. EXCLUDE removes them. In SQL terms, a subquery with its own GROUP BY, or a window function with PARTITION BY.'],
      ['Table calculation or LOD expression?', 'A table calculation runs last, on the numbers already in the view: running totals, rank, difference from the previous mark. An LOD expression is sent to the database and can use a grain that is not in the view. If the answer needs rows that are not on screen, it is an LOD.'],
      ['What is a context filter?', 'A filter that is applied before the others. FIXED calculations and Top N filters normally ignore ordinary dimension filters. Adding a filter to context makes them respect it.'],
      ['Parameter or filter?', 'A filter removes rows. A parameter is a single value the user picks, which does nothing by itself until you use it in a calculation, a filter or a reference line. Parameters let users change the measure shown, a threshold or a Top N.'],
      ['Group, set or bin?', 'A group merges members of a dimension into a new label, such as several provinces into "West". A set marks members as in or out by a rule or a selection. A bin cuts a measure into equal ranges, such as credit scores in steps of 20.'],
      ['COUNT or COUNTD?', 'COUNT counts rows that are not NULL. COUNTD counts different values, the same as COUNT(DISTINCT …) in SQL. After a join that repeats rows, COUNTD of the key is the safe one.'],
      ['How does Tableau treat NULLs?', 'Aggregates skip them, as in SQL. ZN() turns a NULL number into 0, IFNULL() swaps in a default, and ISNULL() tests for one. NULLs on an axis are left out and flagged in the corner of the chart.'],
      ['What is a dual axis chart?', 'Two measures drawn on the same chart with a separate axis each. It is useful for a rate and a volume together, but the two scales are arbitrary, so it can suggest a link that is not there. Two charts stacked on a shared time axis are often clearer.'],
      ['How do you make a slow dashboard faster?', 'Use an extract, and filter or aggregate it to what is needed. Show fewer marks and fewer sheets. Prefer context and data source filters to many quick filters with "only relevant values". Avoid heavy custom SQL and row-level string work. Then use Tableau\'s performance recording to see which step is slow.'],
      ['What are dashboard actions?', 'Ways for one sheet to drive others: filter actions, highlight actions, URL actions, go-to-sheet actions, and set or parameter actions that change a value when the user clicks a mark.'],
      ['What are .twb, .twbx and .hyper files?', 'A .twb is a workbook without data. A .twbx is a packaged workbook that includes its extracts and local files, so it can be sent to someone. A .hyper file is an extract.'],
      ['What would you do in SQL and what in Tableau?', 'In SQL: joins, cleaning, fixing the grain, heavy calculations and anything that should be the same in every report. In Tableau: aggregation for the view, interactive filtering, simple calculated fields and layout. A good rule is one clean, well-described data source feeding many simple charts.']
    ]
  };

  // Extra cheat sheet section, shown after the SQL ones.
  const CHEAT = {
    title: 'Questions for an analyst role',
    qa: [
      ['How do you check a table before you use it?', 'Count the rows and confirm the key is unique. Count NULLs in the columns you need. Look at the MIN and MAX of numbers and dates. Look for duplicates. Then reconcile a total against a second source.'],
      ['What is the grain of a table?', 'What one row stands for: one contract, one payment, one contract per month end. If you cannot say it in one sentence, do not join or sum yet.'],
      ['Fact table or dimension table?', 'Facts record events and amounts you add up, such as payments. Dimensions describe the things you group and filter by, such as customers, dealers and vehicles.'],
      ['Your total doubled after a join. Why?', 'The join is one-to-many, so rows on the "one" side were repeated. Summarise the "many" table to one row per key first, then join.'],
      ['Where does a filter go: WHERE, ON or HAVING?', 'WHERE filters rows. HAVING filters groups. In a LEFT JOIN, a filter on the right-hand table goes in ON, or the unmatched rows are thrown away.'],
      ['Ratio of sums or average of ratios?', 'For a portfolio figure, sum the top and the bottom and then divide. The average of each row\'s own ratio treats a small contract the same as a large one.'],
      ['How do you get the latest row for each customer?', 'ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY the_date DESC) in a CTE, then keep the rows numbered 1.'],
      ['How do you compare this month with last month?', 'Group to one row per month, then LAG(value) OVER (ORDER BY month). Add PARTITION BY to do it separately for each contract or product.'],
      ['What is a snapshot table?', 'A table that stores the state of every account on set dates, such as each month end. Filter to one date before you add anything up, or you count every account many times.'],
      ['Explain a delinquency rate and a roll rate.', 'Delinquency rate: the balance that is 30 or more days past due divided by the total balance. Roll rate: the share of accounts in one late-payment bucket that are in a worse bucket a month later.'],
      ['Someone says your number is wrong. What do you do?', 'Ask which number they expected and where it came from. Compare definitions, filters, dates and grain. Rebuild the figure with the simplest query you can and reconcile the two step by step.'],
      ['How do SQL and Tableau work together?', 'SQL shapes the data: joins, cleaning and the right grain, often saved as a view. Tableau reads that and handles the aggregation, filters and layout. Keep business rules in one place so every dashboard agrees.']
    ]
  };

  root.JobTrack = { ON_THE_JOB, LESSONS, GLOSSARY, TABLEAU, CHEAT };
})(typeof window !== 'undefined' ? window : globalThis);
