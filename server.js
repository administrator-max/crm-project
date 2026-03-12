// server.js — Gunung Prisma CRM Dashboard
require('dotenv').config();
const express    = require('express');
const { Pool }   = require('pg');
const path       = require('path');

const app  = express();
const port = process.env.PORT || 3000;

// ─── DB POOL ─────────────────────────────────────────────────
const pool = new Pool({
  host:     process.env.PGHOST,
  database: process.env.PGDATABASE,
  user:     process.env.PGUSER,
  password: process.env.PGPASSWORD,
  port:     5432,
  ssl:      { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── ROUTES ──────────────────────────────────────────────────

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, timestamp: new Date().toISOString() });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ── P1: Market Blueprint ──────────────────────────────────────
app.get('/api/market/overview', async (req, res) => {
  try {
    const [mfr, china, trading, stockOEM, stockFab, stockDist, he] = await Promise.all([
      pool.query('SELECT COUNT(*) as count FROM global_manufacturers'),
      pool.query('SELECT COUNT(*) as count FROM china_manufacturers'),
      pool.query('SELECT SUM(annual_volume_mt) as total FROM trading_offices'),
      pool.query("SELECT COUNT(*) as count, SUM(annual_volume_mt) as vol FROM stockists WHERE category='OEM'"),
      pool.query("SELECT COUNT(*) as count, SUM(annual_volume_mt) as vol FROM stockists WHERE category='Fabricator'"),
      pool.query("SELECT COUNT(*) as count, SUM(annual_volume_mt) as vol FROM stockists WHERE category='Distributor'"),
      pool.query('SELECT SUM(est_units_sold) as units, SUM(total_ow_mt) as ow FROM heavy_equipment_suppliers'),
    ]);
    res.json({
      globalMfr:    parseInt(mfr.rows[0].count),
      chinaMfr:     parseInt(china.rows[0].count),
      tradingTotal: parseFloat(trading.rows[0].total),
      stockOEM:     { count: parseInt(stockOEM.rows[0].count),  vol: parseFloat(stockOEM.rows[0].vol) },
      stockFab:     { count: parseInt(stockFab.rows[0].count),  vol: parseFloat(stockFab.rows[0].vol) },
      stockDist:    { count: parseInt(stockDist.rows[0].count), vol: parseFloat(stockDist.rows[0].vol) },
      heUnits:      parseInt(he.rows[0].units),
      heOW:         parseFloat(he.rows[0].ow),
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/market/manufacturers', async (req, res) => {
  try {
    const [global, china] = await Promise.all([
      pool.query('SELECT * FROM global_manufacturers ORDER BY sort_order'),
      pool.query('SELECT * FROM china_manufacturers ORDER BY sort_order'),
    ]);
    res.json({ global: global.rows, china: china.rows });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/market/trading', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM trading_offices ORDER BY sort_order');
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/market/stockists', async (req, res) => {
  try {
    const { category } = req.query;
    const q = category
      ? "SELECT * FROM stockists WHERE category=$1 ORDER BY sort_order"
      : "SELECT * FROM stockists ORDER BY category, sort_order";
    const result = await pool.query(q, category ? [category] : []);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/market/heavy-equipment', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM heavy_equipment_suppliers ORDER BY sort_order');
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── P2: Product Grade ─────────────────────────────────────────
app.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    const q = category
      ? 'SELECT * FROM product_grades WHERE category=$1 ORDER BY sort_order'
      : 'SELECT * FROM product_grades ORDER BY category, sort_order';
    const result = await pool.query(q, category ? [category] : []);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── P3: Sales Pipeline ────────────────────────────────────────
app.get('/api/pipeline', async (req, res) => {
  try {
    const { stage, owner, q } = req.query;
    let where = [];
    let vals  = [];
    let idx   = 1;
    if (stage)  { where.push(`stage = $${idx++}`);        vals.push(stage); }
    if (owner)  { where.push(`sales_owner = $${idx++}`);  vals.push(owner); }
    if (q)      {
      where.push(`(LOWER(customer) LIKE $${idx} OR LOWER(product) LIKE $${idx} OR LOWER(location) LIKE $${idx})`);
      vals.push(`%${q.toLowerCase()}%`); idx++;
    }
    const sql = `SELECT * FROM pipeline_opportunities ${where.length ? 'WHERE '+where.join(' AND ') : ''} ORDER BY opportunity_date`;
    const result = await pool.query(sql, vals);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/pipeline/summary', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE stage='Quotation')   AS active_deals,
        COUNT(*) FILTER (WHERE stage='Lost')        AS lost_deals,
        ROUND(SUM(revenue)  FILTER (WHERE stage='Quotation'))  AS pipeline_revenue,
        ROUND(SUM(margin)   FILTER (WHERE stage='Quotation'))  AS pipeline_margin,
        ROUND(AVG(margin_pct) FILTER (WHERE stage='Quotation') * 100, 2) AS avg_margin_pct,
        ROUND(SUM(revenue)  FILTER (WHERE stage='Lost'))       AS lost_revenue
      FROM pipeline_opportunities
    `);
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/pipeline/by-customer', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT customer, ROUND(SUM(revenue)) as total_revenue, ROUND(SUM(margin)) as total_margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY customer ORDER BY total_revenue DESC
    `);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/pipeline/by-payment', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT payment_term, ROUND(SUM(revenue)) as total_revenue
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY payment_term ORDER BY total_revenue DESC
    `);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/pipeline/by-owner', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT sales_owner,
             COUNT(*) as deals,
             ROUND(SUM(revenue)) as revenue,
             ROUND(SUM(margin)) as margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY sales_owner ORDER BY revenue DESC
    `);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CRUD for pipeline
app.post('/api/pipeline', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `INSERT INTO pipeline_opportunities
         (opportunity_date,customer,location,product,volume_kg,source,
          buying_price_kg,selling_price_kg,transport,financing,
          payment_term,stage,probability_pct,expected_close_date,sales_owner,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [r.opportunity_date, r.customer, r.location, r.product, r.volume_kg, r.source,
       r.buying_price_kg, r.selling_price_kg, r.transport||0, r.financing||0,
       r.payment_term, r.stage||'Quotation', r.probability_pct||0.6,
       r.expected_close_date, r.sales_owner, r.notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/pipeline/:id', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `UPDATE pipeline_opportunities SET
         opportunity_date=$1, customer=$2, location=$3, product=$4, volume_kg=$5,
         source=$6, buying_price_kg=$7, selling_price_kg=$8, transport=$9, financing=$10,
         payment_term=$11, stage=$12, probability_pct=$13, expected_close_date=$14,
         sales_owner=$15, notes=$16
       WHERE id=$17 RETURNING *`,
      [r.opportunity_date, r.customer, r.location, r.product, r.volume_kg,
       r.source, r.buying_price_kg, r.selling_price_kg, r.transport||0, r.financing||0,
       r.payment_term, r.stage, r.probability_pct, r.expected_close_date,
       r.sales_owner, r.notes, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/pipeline/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM pipeline_opportunities WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── P4: CRM ───────────────────────────────────────────────────
app.get('/api/crm/accounts', async (req, res) => {
  try {
    const accounts = await pool.query('SELECT * FROM crm_accounts ORDER BY sort_order');
    const out = [];
    for (const acct of accounts.rows) {
      const [contacts, sectors, steps] = await Promise.all([
        pool.query('SELECT * FROM crm_contacts WHERE account_id=$1 ORDER BY sort_order', [acct.id]),
        pool.query('SELECT * FROM crm_sub_sectors WHERE account_id=$1 ORDER BY sort_order', [acct.id]),
        pool.query('SELECT * FROM crm_next_steps WHERE account_id=$1 ORDER BY sort_order', [acct.id]),
      ]);
      // attach pipeline data
      const pipeline = await pool.query(
        `SELECT COUNT(*) as total_deals,
                COUNT(*) FILTER(WHERE stage='Quotation') as active_deals,
                COUNT(*) FILTER(WHERE stage='Lost') as lost_deals,
                ROUND(SUM(revenue) FILTER(WHERE stage='Quotation')) as active_revenue,
                ROUND(SUM(margin) FILTER(WHERE stage='Quotation')) as active_margin
         FROM pipeline_opportunities WHERE customer=$1`,
        [acct.company]
      );
      out.push({ ...acct, contacts: contacts.rows, sub_sectors: sectors.rows, next_steps: steps.rows, pipeline: pipeline.rows[0] });
    }
    res.json(out);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/crm/accounts/:id', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `UPDATE crm_accounts SET idea=$1,synthesis=$2,status=$3,owner=$4 WHERE id=$5 RETURNING *`,
      [r.idea, r.synthesis, r.status, r.owner, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── P5: Sales Activity ────────────────────────────────────────
app.get('/api/activities', async (req, res) => {
  try {
    const { from, to, person } = req.query;
    let where = [], vals = [], idx = 1;
    if (from)   { where.push(`activity_date >= $${idx++}`); vals.push(from); }
    if (to)     { where.push(`activity_date <= $${idx++}`); vals.push(to); }
    if (person) { where.push(`sales_person = $${idx++}`);   vals.push(person); }
    const sql = `SELECT * FROM sales_activities ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY activity_date DESC`;
    res.json((await pool.query(sql, vals)).rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/activities', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `INSERT INTO sales_activities (activity_date,sales_person,customer_visited,calls_made,meetings,quotations_sent,new_opportunities,deals_closed,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [r.activity_date, r.sales_person, r.customer_visited, r.calls_made||0, r.meetings||0,
       r.quotations_sent||0, r.new_opportunities||0, r.deals_closed||0, r.notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/activities/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sales_activities WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ── PX: MRO Model ─────────────────────────────────────────────
app.get('/api/mro', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *, ROUND(est_annual_demand_t,4) as est_annual_demand_t
      FROM mro_models ORDER BY id
    `);
    res.json(result.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/mro/summary', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*) as entries, ROUND(SUM(est_annual_demand_t),2) as total_demand_t FROM mro_models
    `);
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/mro', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `INSERT INTO mro_models (customer,site,equipment_type,equipment_qty,wear_part,replacement_cycle_months,plate_weight_kg,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *, ROUND(est_annual_demand_t,4) as est_annual_demand_t`,
      [r.customer, r.site, r.equipment_type, r.equipment_qty||0, r.wear_part,
       r.replacement_cycle_months||12, r.plate_weight_kg||0, r.notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/mro/:id', async (req, res) => {
  try {
    const r = req.body;
    const result = await pool.query(
      `UPDATE mro_models SET customer=$1,site=$2,equipment_type=$3,equipment_qty=$4,wear_part=$5,
       replacement_cycle_months=$6,plate_weight_kg=$7,notes=$8 WHERE id=$9
       RETURNING *, ROUND(est_annual_demand_t,4) as est_annual_demand_t`,
      [r.customer, r.site, r.equipment_type, r.equipment_qty, r.wear_part,
       r.replacement_cycle_months, r.plate_weight_kg, r.notes, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/mro/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM mro_models WHERE id=$1', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─── SPA catch-all ────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
  console.log(`🚀 Gunung Prisma CRM running on port ${port}`);
});
