// server.js — Gunung Prisma CRM Dashboard v2
'use strict';
require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const path    = require('path');


const crypto  = require('crypto');

// ─── USERS (hardcoded) ────────────────────────────────────────
const USERS = {
  'jordan.suharto@selarasprima.com':  { password: '2508', name: 'Jordan', display: 'Jordan' },
  'irma.chairani@selarasprima.com':   { password: '2509', name: 'Irma',   display: 'Irma'   },
  'robin.wijayanto@selarasprima.com': { password: '2510', name: 'Robin',  display: 'Robin'  },
};

// Simple in-memory session store (survives restarts via DB if needed later)
const sessions = {};
function makeToken() { return crypto.randomBytes(32).toString('hex'); }

// Auth middleware — attach user to req if valid token
function getUser(req) {
  const auth = req.headers['authorization'] || '';
  const token = auth.replace('Bearer ', '').trim();
  return token ? sessions[token] : null;
}
function requireAuth(req, res, next) {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  req.user = user;
  next();
}

// Audit log helper — fire-and-forget
async function auditLog(pool, user, action, detail) {
  try {
    await pool.query(
      `INSERT INTO audit_log (username, user_name, action, detail, logged_at)
       VALUES ($1,$2,$3,$4,NOW())`,
      [user.email, user.name, action, JSON.stringify(detail)]
    );
  } catch(_) { /* table may not exist yet — non-fatal */ }
}

const app  = express();
const port = process.env.PORT || 3000;

const pool = new Pool({
  host:     process.env.PGHOST,
  database: process.env.PGDATABASE,
  user:     process.env.PGUSER,
  password: process.env.PGPASSWORD,
  port:     5432,
  ssl:      { rejectUnauthorized: false },
  max: 10,
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ok   = (res, data) => res.json(data);
const fail = (res, e)    => res.status(500).json({ error: e.message });


// ─── AUTH ─────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = USERS[email];
  if (!user || user.password !== String(password)) {
    return res.status(401).json({ error: 'Email atau password salah.' });
  }
  const token = makeToken();
  sessions[token] = { email, name: user.name, display: user.display };
  await auditLog(pool, sessions[token], 'LOGIN', { email });
  ok(res, { token, name: user.name, display: user.display, email });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers['authorization'] || '';
  const token = auth.replace('Bearer ', '').trim();
  if (token && sessions[token]) {
    auditLog(pool, sessions[token], 'LOGOUT', {});
    delete sessions[token];
  }
  ok(res, { ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  ok(res, user);
});

// ─── AUDIT LOG READ ───────────────────────────────────────────
app.get('/api/audit-log', requireAuth, async (req, res) => {
  try {
    const { from, to, user: uq } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (from) { where.push(`logged_at >= $${i++}`); vals.push(from); }
    if (to)   { where.push(`logged_at <= $${i++}`); vals.push(to + ' 23:59:59'); }
    if (uq)   { where.push(`username = $${i++}`);   vals.push(uq); }
    const sql = `SELECT * FROM audit_log${where.length?' WHERE '+where.join(' AND '):''} ORDER BY logged_at DESC LIMIT 200`;
    ok(res, (await pool.query(sql, vals)).rows);
  } catch(e) { fail(res, e); }
});

// ─── EXPORT ENDPOINTS ─────────────────────────────────────────
// Export Sales Activities as CSV
app.get('/api/export/activities', requireAuth, async (req, res) => {
  try {
    const { from, to, person } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (from)   { where.push(`activity_date >= $${i++}`); vals.push(from); }
    if (to)     { where.push(`activity_date <= $${i++}`); vals.push(to); }
    if (person) { where.push(`sales_person = $${i++}`);   vals.push(person); }
    const sql = `SELECT activity_date,sales_person,customer_visited,calls_made,meetings,quotations_sent,new_opportunities,deals_closed,notes,execution
                 FROM sales_activities${where.length?' WHERE '+where.join(' AND '):''} ORDER BY activity_date DESC`;
    const rows = (await pool.query(sql, vals)).rows;

    const header = ['Date','Sales Person','Customer Visited','Calls Made','Meetings','Quotations Sent','New Opportunities','Deals Closed','Notes','Execution'];
    const escape = v => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g,'""') + '"' : s;
    };
    const csv = [header.join(',')]
      .concat(rows.map(r => [r.activity_date,r.sales_person,r.customer_visited,r.calls_made,r.meetings,r.quotations_sent,r.new_opportunities,r.deals_closed,r.notes,r.execution].map(escape).join(',')))
      .join('\n');

    await auditLog(pool, req.user, 'EXPORT_ACTIVITIES', { from, to, person, rows: rows.length });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sales_activities.csv"');
    res.send(csv);
  } catch(e) { fail(res, e); }
});

// Export CRM Customer List as CSV
app.get('/api/export/customers', requireAuth, async (req, res) => {
  try {
    const rows = (await pool.query(
      `SELECT a.sort_order, a.company, a.subsector, a.status, a.owner, a.nextstep, a.synthesis,
              c.name AS contact_name, c.phone AS contact_phone, c.email AS contact_email, c.role AS contact_role,
              p.total_deals, p.active_deals, p.active_revenue, p.active_margin,
              ac.total_calls, ac.total_meetings, ac.total_quotations, ac.last_visit
       FROM crm_accounts a
       LEFT JOIN LATERAL (SELECT name,phone,email,role FROM crm_contacts WHERE account_id=a.id ORDER BY sort_order LIMIT 1) c ON true
       LEFT JOIN LATERAL (SELECT COUNT(*) AS total_deals,
                                  COUNT(*) FILTER(WHERE stage='Quotation') AS active_deals,
                                  COALESCE(ROUND(SUM(revenue) FILTER(WHERE stage='Quotation')),0) AS active_revenue,
                                  COALESCE(ROUND(SUM(margin)  FILTER(WHERE stage='Quotation')),0) AS active_margin
                           FROM pipeline_opportunities WHERE customer=a.company) p ON true
       LEFT JOIN LATERAL (SELECT COALESCE(SUM(calls_made),0) AS total_calls,
                                  COALESCE(SUM(meetings),0) AS total_meetings,
                                  COALESCE(SUM(quotations_sent),0) AS total_quotations,
                                  MAX(activity_date) AS last_visit
                           FROM sales_activities WHERE customer_visited=a.company) ac ON true
       ORDER BY a.sort_order`
    )).rows;

    const header = ['No','Company','Subsector','Status','Owner','Next Step','Synthesis','Contact Name','Contact Phone','Contact Email','Contact Role','Total Deals','Active Deals','Active Revenue','Active Margin','Total Calls','Total Meetings','Total Quotations','Last Visit'];
    const escape = v => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g,'""') + '"' : s;
    };
    const csv = [header.join(',')]
      .concat(rows.map(r => [r.sort_order,r.company,r.subsector,r.status,r.owner,r.nextstep,r.synthesis,r.contact_name,r.contact_phone,r.contact_email,r.contact_role,r.total_deals,r.active_deals,r.active_revenue,r.active_margin,r.total_calls,r.total_meetings,r.total_quotations,r.last_visit].map(escape).join(',')))
      .join('\n');

    await auditLog(pool, req.user, 'EXPORT_CUSTOMERS', { rows: rows.length });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="customer_list.csv"');
    res.send(csv);
  } catch(e) { fail(res, e); }
});

// ─── HEALTH ───────────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try { await pool.query('SELECT 1'); ok(res, { status: 'ok' }); }
  catch (e) { fail(res, e); }
});

app.get('/api/db-status', async (req, res) => {
  try {
    // seed_tables = tables that must have data (populated by seed.js)
    // user_tables = tables populated by users at runtime (start empty by design)
    const seed_tables = [
      'global_manufacturers','china_manufacturers','trading_offices',
      'stockists','heavy_equipment_suppliers','project_owners',
      'product_grades','pipeline_opportunities','crm_accounts','crm_contacts'
    ];
    const user_tables = ['sales_activities','mro_models'];
    const tables = [...seed_tables, ...user_tables];
    const counts = {};
    for (const t of tables) {
      const r = await pool.query(`SELECT COUNT(*) AS n FROM ${t}`);
      counts[t] = parseInt(r.rows[0].n);
    }
    const seeded = seed_tables.every(t => (counts[t]||0) > 0);
    ok(res, { seeded, tables: counts, user_tables, seed_tables });
  } catch (e) { fail(res, e); }
});

// ─── P1: MARKET BLUEPRINT ─────────────────────────────────────
app.get('/api/market/overview', async (req, res) => {
  try {
    const [g, c, t, oe, fa, di, he] = await Promise.all([
      pool.query('SELECT COUNT(*) AS n FROM global_manufacturers'),
      pool.query('SELECT COUNT(*) AS n FROM china_manufacturers'),
      pool.query('SELECT COALESCE(SUM(annual_volume_mt),0) AS total FROM trading_offices'),
      pool.query("SELECT COUNT(*) AS n, COALESCE(SUM(annual_volume_mt),0) AS v FROM stockists WHERE category='OEM'"),
      pool.query("SELECT COUNT(*) AS n, COALESCE(SUM(annual_volume_mt),0) AS v FROM stockists WHERE category='Fabricator'"),
      pool.query("SELECT COUNT(*) AS n, COALESCE(SUM(annual_volume_mt),0) AS v FROM stockists WHERE category='Distributor'"),
      pool.query('SELECT COALESCE(SUM(est_units_sold),0) AS units, COALESCE(SUM(total_ow_mt),0) AS ow FROM heavy_equipment_suppliers'),
    ]);
    ok(res, {
      globalMfr:    +g.rows[0].n,
      chinaMfr:     +c.rows[0].n,
      tradingTotal: +t.rows[0].total,
      stockOEM:     { count: +oe.rows[0].n, vol: +oe.rows[0].v },
      stockFab:     { count: +fa.rows[0].n, vol: +fa.rows[0].v },
      stockDist:    { count: +di.rows[0].n, vol: +di.rows[0].v },
      heUnits:      +he.rows[0].units,
      heOW:         +he.rows[0].ow,
    });
  } catch (e) { fail(res, e); }
});

app.get('/api/market/manufacturers', async (req, res) => {
  try {
    const [g, c] = await Promise.all([
      pool.query('SELECT * FROM global_manufacturers ORDER BY sort_order'),
      pool.query('SELECT * FROM china_manufacturers ORDER BY sort_order'),
    ]);
    ok(res, { global: g.rows, china: c.rows });
  } catch (e) { fail(res, e); }
});

app.get('/api/market/trading', async (req, res) => {
  try {
    ok(res, (await pool.query('SELECT * FROM trading_offices ORDER BY sort_order')).rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/market/stockists', async (req, res) => {
  try {
    const { category } = req.query;
    const r = category
      ? await pool.query('SELECT * FROM stockists WHERE category=$1 ORDER BY sort_order', [category])
      : await pool.query('SELECT * FROM stockists ORDER BY category, sort_order');
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/market/heavy-equipment', async (req, res) => {
  try {
    ok(res, (await pool.query('SELECT * FROM heavy_equipment_suppliers ORDER BY sort_order')).rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/market/project-owners', async (req, res) => {
  try {
    ok(res, (await pool.query('SELECT * FROM project_owners ORDER BY sort_order')).rows);
  } catch (e) { fail(res, e); }
});

// ─── SUPPLIER CRUD ────────────────────────────────────────────

// Mill — Global
app.post('/api/market/manufacturers/global', async (req, res) => {
  try {
    const d = req.body;
    const so = +(await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM global_manufacturers')).rows[0].n;
    const r = await pool.query(
      `INSERT INTO global_manufacturers (sort_order,brand,mill_name,country,category,notes,contact_name,contact_phone,website) VALUES ($1,$2,$3,$4,'global',$5,$6,$7,$8) RETURNING *`,
      [so, d.brand, d.mill_name, d.country, d.notes||null, d.contact_name||null, d.contact_phone||null, d.website||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/manufacturers/global/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE global_manufacturers SET brand=$1,mill_name=$2,country=$3,notes=$4,contact_name=$5,contact_phone=$6,website=$7 WHERE id=$8 RETURNING *`,
      [d.brand, d.mill_name, d.country, d.notes||null, d.contact_name||null, d.contact_phone||null, d.website||null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.delete('/api/market/manufacturers/global/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM global_manufacturers WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// Mill — China
app.post('/api/market/manufacturers/china', async (req, res) => {
  try {
    const d = req.body;
    const so = +(await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM china_manufacturers')).rows[0].n;
    const r = await pool.query(
      `INSERT INTO china_manufacturers (sort_order,brand,mill_name,city_province,notes,contact_name,contact_phone,website) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [so, d.brand, d.mill_name, d.city_province||null, d.notes||null, d.contact_name||null, d.contact_phone||null, d.website||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/manufacturers/china/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE china_manufacturers SET brand=$1,mill_name=$2,city_province=$3,notes=$4,contact_name=$5,contact_phone=$6,website=$7 WHERE id=$8 RETURNING *`,
      [d.brand, d.mill_name, d.city_province||null, d.notes||null, d.contact_name||null, d.contact_phone||null, d.website||null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.delete('/api/market/manufacturers/china/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM china_manufacturers WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// Trading Office
app.post('/api/market/trading', async (req, res) => {
  try {
    const d = req.body;
    const so = +(await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM trading_offices')).rows[0].n;
    const r = await pool.query(
      `INSERT INTO trading_offices (sort_order,company_name,brand,annual_volume_mt,market_share_pct,color_hex,notes,contact_name,contact_phone,location) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [so, d.company_name, d.brand||null, d.annual_volume_mt||0, d.market_share_pct||0, d.color_hex||'#0B3D6B', d.notes||null, d.contact_name||null, d.contact_phone||null, d.location||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/trading/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE trading_offices SET company_name=$1,brand=$2,annual_volume_mt=$3,market_share_pct=$4,color_hex=$5,notes=$6,contact_name=$7,contact_phone=$8,location=$9 WHERE id=$10 RETURNING *`,
      [d.company_name, d.brand||null, d.annual_volume_mt||0, d.market_share_pct||0, d.color_hex||'#0B3D6B', d.notes||null, d.contact_name||null, d.contact_phone||null, d.location||null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.delete('/api/market/trading/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM trading_offices WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// Stockist (Distributor / Fabricator / OEM)
app.post('/api/market/stockists', async (req, res) => {
  try {
    const d = req.body;
    const so = +(await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS n FROM stockists')).rows[0].n;
    const r = await pool.query(
      `INSERT INTO stockists (sort_order,category,company_name,location,annual_volume_mt,size_range,remarks,api_status,contact_name,contact_phone,website) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [so, d.category, d.company_name, d.location||null, d.annual_volume_mt||0, d.size_range||null, d.remarks||null, d.api_status||null, d.contact_name||null, d.contact_phone||null, d.website||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/stockists/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE stockists SET category=$1,company_name=$2,location=$3,annual_volume_mt=$4,size_range=$5,remarks=$6,api_status=$7,contact_name=$8,contact_phone=$9,website=$10 WHERE id=$11 RETURNING *`,
      [d.category, d.company_name, d.location||null, d.annual_volume_mt||0, d.size_range||null, d.remarks||null, d.api_status||null, d.contact_name||null, d.contact_phone||null, d.website||null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});
app.delete('/api/market/stockists/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM stockists WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// ─── P2: PRODUCT GRADES ───────────────────────────────────────
app.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    const r = category
      ? await pool.query('SELECT * FROM product_grades WHERE category=$1 ORDER BY sort_order', [category])
      : await pool.query('SELECT * FROM product_grades ORDER BY category, sort_order');
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

// ─── P3: SALES PIPELINE ───────────────────────────────────────
// NOTE: Specific sub-routes MUST be declared before the generic GET /api/pipeline

app.get('/api/pipeline/summary', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE stage='Quotation')  AS active_deals,
        COUNT(*) FILTER (WHERE stage='Lost')       AS lost_deals,
        COALESCE(ROUND(SUM(revenue) FILTER (WHERE stage='Quotation')),0)          AS pipeline_revenue,
        COALESCE(ROUND(SUM(margin)  FILTER (WHERE stage='Quotation')),0)          AS pipeline_margin,
        COALESCE(ROUND(AVG(margin_pct) FILTER (WHERE stage='Quotation')*100,2),0) AS avg_margin_pct,
        COALESCE(ROUND(SUM(revenue) FILTER (WHERE stage='Lost')),0)               AS lost_revenue
      FROM pipeline_opportunities
    `);
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-customer', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT customer,
             COALESCE(ROUND(SUM(revenue)),0) AS total_revenue,
             COALESCE(ROUND(SUM(margin)),0)  AS total_margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY customer ORDER BY total_revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-payment', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT payment_term, COALESCE(ROUND(SUM(revenue)),0) AS total_revenue
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY payment_term ORDER BY total_revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-owner', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT sales_owner,
             COUNT(*) AS deals,
             COALESCE(ROUND(SUM(revenue)),0) AS revenue,
             COALESCE(ROUND(SUM(margin)),0)  AS margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY sales_owner ORDER BY revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/weighted', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT COALESCE(ROUND(SUM(revenue * probability_pct)),0) AS weighted_pipeline
      FROM pipeline_opportunities WHERE stage='Quotation'
    `);
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline', async (req, res) => {
  try {
    const { stage, owner, q } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (stage) { where.push(`stage=$${i++}`);       vals.push(stage); }
    if (owner) { where.push(`sales_owner=$${i++}`); vals.push(owner); }
    if (q) {
      where.push(`(LOWER(customer) LIKE $${i} OR LOWER(product) LIKE $${i} OR LOWER(location) LIKE $${i})`);
      vals.push(`%${q.toLowerCase()}%`);
    }
    const sql = `
      SELECT p.*, ca.action AS company_action
      FROM pipeline_opportunities p
      LEFT JOIN crm_accounts ca ON LOWER(TRIM(ca.company)) = LOWER(TRIM(p.customer))
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.opportunity_date`;
    ok(res, (await pool.query(sql, vals)).rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/pipeline', async (req, res) => {
  try {
    const d = req.body;
    const close = d.probability_pct > 0
      ? new Date(new Date(d.opportunity_date).getTime() + 120*86400000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const r = await pool.query(
      `INSERT INTO pipeline_opportunities
         (opportunity_date,customer,location,product,volume_kg,source,
          buying_price_kg,selling_price_kg,transport,financing,
          payment_term,stage,probability_pct,expected_close_date,sales_owner,notes,attachment,action)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
      [d.opportunity_date,d.customer,d.location,d.product,d.volume_kg,d.source,
       d.buying_price_kg,d.selling_price_kg,d.transport||0,d.financing||0,
       d.payment_term,d.stage||'Quotation',d.probability_pct||0.6,close,d.sales_owner,d.notes,d.attachment||null,d.action||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/pipeline/:id', async (req, res) => {
  try {
    const d = req.body;
    const close = d.probability_pct > 0
      ? new Date(new Date(d.opportunity_date).getTime() + 120*86400000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const r = await pool.query(
      `UPDATE pipeline_opportunities SET
         opportunity_date=$1,customer=$2,location=$3,product=$4,volume_kg=$5,source=$6,
         buying_price_kg=$7,selling_price_kg=$8,transport=$9,financing=$10,
         payment_term=$11,stage=$12,probability_pct=$13,expected_close_date=$14,
         sales_owner=$15,notes=$16,attachment=$17,
         action = CASE WHEN $18::text IS NOT NULL THEN $18::varchar(50) ELSE action END
       WHERE id=$19 RETURNING *`,
      [d.opportunity_date,d.customer,d.location,d.product,d.volume_kg,d.source,
       d.buying_price_kg,d.selling_price_kg,d.transport||0,d.financing||0,
       d.payment_term,d.stage,d.probability_pct,close,d.sales_owner,d.notes,d.attachment||null,
       d.action !== undefined ? (d.action||null) : null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.delete('/api/pipeline/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM pipeline_opportunities WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// PATCH — inline update single field (action)
app.patch('/api/pipeline/:id/action', async (req, res) => {
  try {
    const { action } = req.body;
    const allowed = ['Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days', null, ''];
    if (!allowed.includes(action)) { return res.status(400).json({ error: 'Invalid action value' }); }
    const r = await pool.query(
      'UPDATE pipeline_opportunities SET action=$1 WHERE id=$2 RETURNING id, action',
      [action || null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

// ─── P4: CRM ──────────────────────────────────────────────────
app.get('/api/crm/accounts', async (req, res) => {
  try {
    const accounts = (await pool.query('SELECT * FROM crm_accounts ORDER BY sort_order')).rows;
    const result = [];
    for (const a of accounts) {
      const [contacts, sectors, steps, pipe, acts] = await Promise.all([
        pool.query('SELECT * FROM crm_contacts WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query('SELECT * FROM crm_sub_sectors WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query('SELECT * FROM crm_next_steps WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query(`SELECT COUNT(*) AS total_deals,
                       COUNT(*) FILTER(WHERE stage='Quotation') AS active_deals,
                       COUNT(*) FILTER(WHERE stage='Lost')      AS lost_deals,
                       COALESCE(ROUND(SUM(revenue) FILTER(WHERE stage='Quotation')),0) AS active_revenue,
                       COALESCE(ROUND(SUM(margin)  FILTER(WHERE stage='Quotation')),0) AS active_margin,
                       (SELECT action FROM pipeline_opportunities
                        WHERE customer=$1 AND action IS NOT NULL
                        ORDER BY opportunity_date DESC LIMIT 1) AS latest_action,
                       (SELECT opportunity_date FROM pipeline_opportunities
                        WHERE customer=$1 AND action IS NOT NULL
                        ORDER BY opportunity_date DESC LIMIT 1) AS latest_action_date
                    FROM pipeline_opportunities WHERE customer=$1`, [a.company]),
        pool.query(`SELECT COALESCE(SUM(calls_made),0) AS total_calls,
                       COALESCE(SUM(meetings),0) AS total_meetings,
                       COALESCE(SUM(quotations_sent),0) AS total_quotations,
                       MAX(activity_date) AS last_visit
                    FROM sales_activities WHERE customer_visited=$1`, [a.company]),
      ]);
      result.push({ ...a, contacts: contacts.rows, sub_sectors: sectors.rows, next_steps: steps.rows, pipeline: pipe.rows[0], activity_stats: acts.rows[0] });
    }
    ok(res, result);
  } catch (e) { fail(res, e); }
});

// ─── P5: SALES ACTIVITY ───────────────────────────────────────
app.get('/api/activities', async (req, res) => {
  try {
    const { from, to, person } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (from)   { where.push(`activity_date >= $${i++}`); vals.push(from); }
    if (to)     { where.push(`activity_date <= $${i++}`); vals.push(to); }
    if (person) { where.push(`sales_person = $${i++}`);   vals.push(person); }
    const sql = `SELECT * FROM sales_activities${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY activity_date DESC`;
    ok(res, (await pool.query(sql, vals)).rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/activities', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `INSERT INTO sales_activities (activity_date,sales_person,customer_visited,calls_made,meetings,quotations_sent,new_opportunities,deals_closed,notes,execution)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [d.activity_date,d.sales_person,d.customer_visited,d.calls_made||0,d.meetings||0,
       d.quotations_sent||0,d.new_opportunities||0,d.deals_closed||0,d.notes,d.execution||'Planning']
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/activities/:id', async (req, res) => {
  try {
    const d  = req.body;
    const id = req.params.id;

    // Ambil data lama untuk diff
    const old = await pool.query('SELECT * FROM sales_activities WHERE id=$1', [id]);
    if (!old.rows.length) return fail(res, new Error('Activity not found'));
    const prev = old.rows[0];

    // Update data
    const r = await pool.query(
      `UPDATE sales_activities SET
         activity_date=$1, sales_person=$2, customer_visited=$3,
         calls_made=$4, meetings=$5, quotations_sent=$6,
         new_opportunities=$7, deals_closed=$8, notes=$9,
         execution=$10, updated_at=NOW(), updated_by=$11
       WHERE id=$12 RETURNING *`,
      [d.activity_date, d.sales_person, d.customer_visited,
       d.calls_made||0, d.meetings||0, d.quotations_sent||0,
       d.new_opportunities||0, d.deals_closed||0, d.notes,
       d.execution||'Planning', d.updated_by||null, id]
    );

    // Hitung field changes (diff)
    const fields = ['activity_date','sales_person','customer_visited','calls_made','meetings',
                    'quotations_sent','new_opportunities','deals_closed','notes','execution'];
    const changes = {};
    fields.forEach(f => {
      const oldVal = prev[f] !== null && prev[f] !== undefined ? String(prev[f]).substring(0,10) === prev[f]?.toISOString?.()?.substring(0,10) ? String(prev[f]).substring(0,10) : String(prev[f]) : null;
      const newVal = d[f] !== undefined ? String(d[f] || '') : null;
      if (String(prev[f]||'') !== String(d[f]||'')) changes[f] = { from: prev[f], to: d[f] };
    });

    // Simpan ke history
    await pool.query(
      `INSERT INTO activity_edit_history (activity_id, edited_by, field_changes, snapshot)
       VALUES ($1,$2,$3,$4)`,
      [id, d.updated_by||null, JSON.stringify(changes), JSON.stringify(r.rows[0])]
    );

    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/activities/:id/history', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT id, edited_at, edited_by, field_changes
       FROM activity_edit_history
       WHERE activity_id=$1
       ORDER BY edited_at DESC`,
      [req.params.id]
    );
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.delete('/api/activities/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sales_activities WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// ─── PX: MRO MODEL ────────────────────────────────────────────
app.get('/api/mro/summary', async (req, res) => {
  try {
    const r = await pool.query('SELECT COUNT(*) AS entries, COALESCE(ROUND(SUM(est_annual_demand_t),2),0) AS total_demand_t FROM mro_models');
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/mro', async (req, res) => {
  try {
    ok(res, (await pool.query('SELECT *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t FROM mro_models ORDER BY id')).rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/mro', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `INSERT INTO mro_models (customer,site,equipment_type,equipment_qty,wear_part,replacement_cycle_months,plate_weight_kg,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t`,
      [d.customer,d.site,d.equipment_type,d.equipment_qty||0,d.wear_part,d.replacement_cycle_months||12,d.plate_weight_kg||0,d.notes]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/mro/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE mro_models SET customer=$1,site=$2,equipment_type=$3,equipment_qty=$4,wear_part=$5,replacement_cycle_months=$6,plate_weight_kg=$7,notes=$8
       WHERE id=$9 RETURNING *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t`,
      [d.customer,d.site,d.equipment_type,d.equipment_qty,d.wear_part,d.replacement_cycle_months,d.plate_weight_kg,d.notes,req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.delete('/api/mro/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM mro_models WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});



// ─── P2: PRODUCT GRADES ───────────────────────────────────────
app.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    const r = category
      ? await pool.query('SELECT * FROM product_grades WHERE category=$1 ORDER BY sort_order', [category])
      : await pool.query('SELECT * FROM product_grades ORDER BY category, sort_order');
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

// ─── P3: SALES PIPELINE ───────────────────────────────────────
// NOTE: Specific sub-routes MUST be declared before the generic GET /api/pipeline

app.get('/api/pipeline/summary', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE stage='Quotation')  AS active_deals,
        COUNT(*) FILTER (WHERE stage='Lost')       AS lost_deals,
        COALESCE(ROUND(SUM(revenue) FILTER (WHERE stage='Quotation')),0)          AS pipeline_revenue,
        COALESCE(ROUND(SUM(margin)  FILTER (WHERE stage='Quotation')),0)          AS pipeline_margin,
        COALESCE(ROUND(AVG(margin_pct) FILTER (WHERE stage='Quotation')*100,2),0) AS avg_margin_pct,
        COALESCE(ROUND(SUM(revenue) FILTER (WHERE stage='Lost')),0)               AS lost_revenue
      FROM pipeline_opportunities
    `);
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-customer', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT customer,
             COALESCE(ROUND(SUM(revenue)),0) AS total_revenue,
             COALESCE(ROUND(SUM(margin)),0)  AS total_margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY customer ORDER BY total_revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-payment', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT payment_term, COALESCE(ROUND(SUM(revenue)),0) AS total_revenue
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY payment_term ORDER BY total_revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/by-owner', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT sales_owner,
             COUNT(*) AS deals,
             COALESCE(ROUND(SUM(revenue)),0) AS revenue,
             COALESCE(ROUND(SUM(margin)),0)  AS margin
      FROM pipeline_opportunities WHERE stage='Quotation'
      GROUP BY sales_owner ORDER BY revenue DESC
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline/weighted', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT COALESCE(ROUND(SUM(revenue * probability_pct)),0) AS weighted_pipeline
      FROM pipeline_opportunities WHERE stage='Quotation'
    `);
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline', async (req, res) => {
  try {
    const { stage, owner, q } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (stage) { where.push(`stage=$${i++}`);       vals.push(stage); }
    if (owner) { where.push(`sales_owner=$${i++}`); vals.push(owner); }
    if (q) {
      where.push(`(LOWER(customer) LIKE $${i} OR LOWER(product) LIKE $${i} OR LOWER(location) LIKE $${i})`);
      vals.push(`%${q.toLowerCase()}%`);
    }
    const sql = `
      SELECT p.*, ca.action AS company_action
      FROM pipeline_opportunities p
      LEFT JOIN crm_accounts ca ON LOWER(TRIM(ca.company)) = LOWER(TRIM(p.customer))
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.opportunity_date`;
    ok(res, (await pool.query(sql, vals)).rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/pipeline', async (req, res) => {
  try {
    const d = req.body;
    const close = d.probability_pct > 0
      ? new Date(new Date(d.opportunity_date).getTime() + 120*86400000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const r = await pool.query(
      `INSERT INTO pipeline_opportunities
         (opportunity_date,customer,location,product,volume_kg,source,
          buying_price_kg,selling_price_kg,transport,financing,
          payment_term,stage,probability_pct,expected_close_date,sales_owner,notes,attachment,action)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
      [d.opportunity_date,d.customer,d.location,d.product,d.volume_kg,d.source,
       d.buying_price_kg,d.selling_price_kg,d.transport||0,d.financing||0,
       d.payment_term,d.stage||'Quotation',d.probability_pct||0.6,close,d.sales_owner,d.notes,d.attachment||null,d.action||null]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/pipeline/:id', async (req, res) => {
  try {
    const d = req.body;
    const close = d.probability_pct > 0
      ? new Date(new Date(d.opportunity_date).getTime() + 120*86400000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const r = await pool.query(
      `UPDATE pipeline_opportunities SET
         opportunity_date=$1,customer=$2,location=$3,product=$4,volume_kg=$5,source=$6,
         buying_price_kg=$7,selling_price_kg=$8,transport=$9,financing=$10,
         payment_term=$11,stage=$12,probability_pct=$13,expected_close_date=$14,
         sales_owner=$15,notes=$16,attachment=$17,
         action = CASE WHEN $18::text IS NOT NULL THEN $18::varchar(50) ELSE action END
       WHERE id=$19 RETURNING *`,
      [d.opportunity_date,d.customer,d.location,d.product,d.volume_kg,d.source,
       d.buying_price_kg,d.selling_price_kg,d.transport||0,d.financing||0,
       d.payment_term,d.stage,d.probability_pct,close,d.sales_owner,d.notes,d.attachment||null,
       d.action !== undefined ? (d.action||null) : null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.delete('/api/pipeline/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM pipeline_opportunities WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// PATCH — inline update single field (action)
app.patch('/api/pipeline/:id/action', async (req, res) => {
  try {
    const { action } = req.body;
    const allowed = ['Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days', null, ''];
    if (!allowed.includes(action)) { return res.status(400).json({ error: 'Invalid action value' }); }
    const r = await pool.query(
      'UPDATE pipeline_opportunities SET action=$1 WHERE id=$2 RETURNING id, action',
      [action || null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

// ─── P4: CRM ──────────────────────────────────────────────────
app.get('/api/crm/accounts', async (req, res) => {
  try {
    const accounts = (await pool.query('SELECT * FROM crm_accounts ORDER BY sort_order')).rows;
    const result = [];
    for (const a of accounts) {
      const [contacts, sectors, steps, pipe, acts] = await Promise.all([
        pool.query('SELECT * FROM crm_contacts WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query('SELECT * FROM crm_sub_sectors WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query('SELECT * FROM crm_next_steps WHERE account_id=$1 ORDER BY sort_order', [a.id]),
        pool.query(`SELECT COUNT(*) AS total_deals,
                       COUNT(*) FILTER(WHERE stage='Quotation') AS active_deals,
                       COUNT(*) FILTER(WHERE stage='Lost')      AS lost_deals,
                       COALESCE(ROUND(SUM(revenue) FILTER(WHERE stage='Quotation')),0) AS active_revenue,
                       COALESCE(ROUND(SUM(margin)  FILTER(WHERE stage='Quotation')),0) AS active_margin,
                       (SELECT action FROM pipeline_opportunities
                        WHERE customer=$1 AND action IS NOT NULL
                        ORDER BY opportunity_date DESC LIMIT 1) AS latest_action,
                       (SELECT opportunity_date FROM pipeline_opportunities
                        WHERE customer=$1 AND action IS NOT NULL
                        ORDER BY opportunity_date DESC LIMIT 1) AS latest_action_date
                    FROM pipeline_opportunities WHERE customer=$1`, [a.company]),
        pool.query(`SELECT COALESCE(SUM(calls_made),0) AS total_calls,
                       COALESCE(SUM(meetings),0) AS total_meetings,
                       COALESCE(SUM(quotations_sent),0) AS total_quotations,
                       MAX(activity_date) AS last_visit
                    FROM sales_activities WHERE customer_visited=$1`, [a.company]),
      ]);
      result.push({ ...a, contacts: contacts.rows, sub_sectors: sectors.rows, next_steps: steps.rows, pipeline: pipe.rows[0], activity_stats: acts.rows[0] });
    }
    ok(res, result);
  } catch (e) { fail(res, e); }
});

// ─── P5: SALES ACTIVITY ───────────────────────────────────────
app.get('/api/activities', async (req, res) => {
  try {
    const { from, to, person } = req.query;
    const where = [], vals = [];
    let i = 1;
    if (from)   { where.push(`activity_date >= $${i++}`); vals.push(from); }
    if (to)     { where.push(`activity_date <= $${i++}`); vals.push(to); }
    if (person) { where.push(`sales_person = $${i++}`);   vals.push(person); }
    const sql = `SELECT * FROM sales_activities${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY activity_date DESC`;
    ok(res, (await pool.query(sql, vals)).rows);
  } catch (e) { fail(res, e); }
});

// Get distinct companies that have activities
app.get('/api/activities/companies', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT customer_visited AS company,
             COUNT(*) AS total,
             COUNT(*) FILTER(WHERE execution='Actual') AS actual_count,
             MAX(activity_date) AS last_date,
             array_agg(DISTINCT sales_person) FILTER(WHERE sales_person IS NOT NULL) AS persons
      FROM sales_activities
      WHERE customer_visited IS NOT NULL AND customer_visited != ''
      GROUP BY customer_visited
      ORDER BY last_date DESC NULLS LAST
    `);
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

// Get activities for a specific company
app.get('/api/activities/by-company/:company', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT * FROM sales_activities WHERE customer_visited=$1 ORDER BY activity_date DESC`,
      [decodeURIComponent(req.params.company)]
    );
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/activities', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `INSERT INTO sales_activities (activity_date,sales_person,customer_visited,calls_made,meetings,quotations_sent,new_opportunities,deals_closed,notes,execution)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [d.activity_date,d.sales_person,d.customer_visited,d.calls_made||0,d.meetings||0,
       d.quotations_sent||0,d.new_opportunities||0,d.deals_closed||0,d.notes,d.execution||'Planning']
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/activities/:id', async (req, res) => {
  try {
    const d  = req.body;
    const id = req.params.id;

    // Ambil data lama untuk diff
    const old = await pool.query('SELECT * FROM sales_activities WHERE id=$1', [id]);
    if (!old.rows.length) return fail(res, new Error('Activity not found'));
    const prev = old.rows[0];

    // Update data
    const r = await pool.query(
      `UPDATE sales_activities SET
         activity_date=$1, sales_person=$2, customer_visited=$3,
         calls_made=$4, meetings=$5, quotations_sent=$6,
         new_opportunities=$7, deals_closed=$8, notes=$9,
         execution=$10, updated_at=NOW(), updated_by=$11
       WHERE id=$12 RETURNING *`,
      [d.activity_date, d.sales_person, d.customer_visited,
       d.calls_made||0, d.meetings||0, d.quotations_sent||0,
       d.new_opportunities||0, d.deals_closed||0, d.notes,
       d.execution||'Planning', d.updated_by||null, id]
    );

    // Hitung field changes (diff)
    const fields = ['activity_date','sales_person','customer_visited','calls_made','meetings',
                    'quotations_sent','new_opportunities','deals_closed','notes','execution'];
    const changes = {};
    fields.forEach(f => {
      const oldVal = prev[f] !== null && prev[f] !== undefined ? String(prev[f]).substring(0,10) === prev[f]?.toISOString?.()?.substring(0,10) ? String(prev[f]).substring(0,10) : String(prev[f]) : null;
      const newVal = d[f] !== undefined ? String(d[f] || '') : null;
      if (String(prev[f]||'') !== String(d[f]||'')) changes[f] = { from: prev[f], to: d[f] };
    });

    // Simpan ke history
    await pool.query(
      `INSERT INTO activity_edit_history (activity_id, edited_by, field_changes, snapshot)
       VALUES ($1,$2,$3,$4)`,
      [id, d.updated_by||null, JSON.stringify(changes), JSON.stringify(r.rows[0])]
    );

    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/activities/:id/history', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT id, edited_at, edited_by, field_changes
       FROM activity_edit_history
       WHERE activity_id=$1
       ORDER BY edited_at DESC`,
      [req.params.id]
    );
    ok(res, r.rows);
  } catch (e) { fail(res, e); }
});

app.delete('/api/activities/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM sales_activities WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// ─── PX: MRO MODEL ────────────────────────────────────────────
app.get('/api/mro/summary', async (req, res) => {
  try {
    const r = await pool.query('SELECT COUNT(*) AS entries, COALESCE(ROUND(SUM(est_annual_demand_t),2),0) AS total_demand_t FROM mro_models');
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.get('/api/mro', async (req, res) => {
  try {
    ok(res, (await pool.query('SELECT *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t FROM mro_models ORDER BY id')).rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/mro', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `INSERT INTO mro_models (customer,site,equipment_type,equipment_qty,wear_part,replacement_cycle_months,plate_weight_kg,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t`,
      [d.customer,d.site,d.equipment_type,d.equipment_qty||0,d.wear_part,d.replacement_cycle_months||12,d.plate_weight_kg||0,d.notes]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/mro/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await pool.query(
      `UPDATE mro_models SET customer=$1,site=$2,equipment_type=$3,equipment_qty=$4,wear_part=$5,replacement_cycle_months=$6,plate_weight_kg=$7,notes=$8
       WHERE id=$9 RETURNING *, ROUND(est_annual_demand_t,4) AS est_annual_demand_t`,
      [d.customer,d.site,d.equipment_type,d.equipment_qty,d.wear_part,d.replacement_cycle_months,d.plate_weight_kg,d.notes,req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.delete('/api/mro/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM mro_models WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});


app.post('/api/crm/accounts', async (req, res) => {
  try {
    const d = req.body;
    // Get next sort_order
    const maxRes = await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS next FROM crm_accounts');
    const sortOrder = +maxRes.rows[0].next;

    const acct = await pool.query(
      `INSERT INTO crm_accounts (sort_order,company,idea,subsector,synthesis,nextstep,status,owner)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [sortOrder, d.company, d.idea||null, d.subsector||null, d.synthesis||null,
       d.nextstep||null, d.status||'On-going 1 Inquiry', d.owner||'Jordan']
    );
    const accountId = acct.rows[0].id;

    // Insert contacts
    if (d.contacts && d.contacts.length) {
      for (let i = 0; i < d.contacts.length; i++) {
        const c = d.contacts[i];
        if (!c.name && !c.phone && !c.email) continue;
        await pool.query(
          'INSERT INTO crm_contacts (account_id,sort_order,name,email,phone,role) VALUES ($1,$2,$3,$4,$5,$6)',
          [accountId, i+1, c.name||null, c.email||null, c.phone||null, c.role||null]
        );
      }
    }

    // Insert sub_sectors
    if (d.subsector) {
      await pool.query(
        'INSERT INTO crm_sub_sectors (account_id,sort_order,sector_name,product_interest) VALUES ($1,$2,$3,$4)',
        [accountId, 1, d.subsector, d.idea||null]
      );
    }

    // Insert next_steps
    if (d.nextstep) {
      await pool.query(
        'INSERT INTO crm_next_steps (account_id,sort_order,step_text) VALUES ($1,$2,$3)',
        [accountId, 1, d.nextstep]
      );
    }

    ok(res, acct.rows[0]);
  } catch (e) { fail(res, e); }
});

app.put('/api/crm/accounts/:id', async (req, res) => {
  try {
    const d  = req.body;
    const id = req.params.id;

    // Update main account row
    const r = await pool.query(
      `UPDATE crm_accounts
         SET company=$1, idea=$2, subsector=$3, synthesis=$4, nextstep=$5, status=$6, owner=$7
       WHERE id=$8 RETURNING *`,
      [d.company||null, d.idea||null, d.subsector||null, d.synthesis||null,
       d.nextstep||null, d.status||null, d.owner||null, id]
    );
    if (!r.rows.length) { fail(res, new Error('Account not found')); return; }

    // Update contacts — delete existing then re-insert
    if (Array.isArray(d.contacts)) {
      await pool.query('DELETE FROM crm_contacts WHERE account_id=$1', [id]);
      for (let i = 0; i < d.contacts.length; i++) {
        const c = d.contacts[i];
        if (!c.name && !c.phone && !c.email) continue;
        await pool.query(
          'INSERT INTO crm_contacts (account_id,sort_order,name,email,phone,role) VALUES ($1,$2,$3,$4,$5,$6)',
          [id, i+1, c.name||null, c.email||null, c.phone||null, c.role||null]
        );
      }
    }

    // Update nextstep in crm_next_steps table too (keep in sync)
    if (d.nextstep !== undefined) {
      await pool.query('DELETE FROM crm_next_steps WHERE account_id=$1', [id]);
      if (d.nextstep) {
        await pool.query(
          'INSERT INTO crm_next_steps (account_id,sort_order,step_text) VALUES ($1,$2,$3)',
          [id, 1, d.nextstep]
        );
      }
    }

    // Update subsector in crm_sub_sectors table too (keep in sync)
    if (d.subsector !== undefined) {
      await pool.query('DELETE FROM crm_sub_sectors WHERE account_id=$1', [id]);
      if (d.subsector) {
        await pool.query(
          'INSERT INTO crm_sub_sectors (account_id,sort_order,sector_name,product_interest) VALUES ($1,$2,$3,$4)',
          [id, 1, d.subsector, d.idea||null]
        );
      }
    }

    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

app.delete('/api/crm/accounts/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM crm_accounts WHERE id=$1', [req.params.id]);
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

// PATCH — update action per company/account
app.patch('/api/crm/accounts/:id/action', async (req, res) => {
  try {
    const { action } = req.body;
    const allowed = ['Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days', null, ''];
    if (!allowed.includes(action)) return res.status(400).json({ error: 'Invalid action value' });
    const r = await pool.query(
      'UPDATE crm_accounts SET action=$1 WHERE id=$2 RETURNING id, company, action',
      [action || null, req.params.id]
    );
    ok(res, r.rows[0]);
  } catch (e) { fail(res, e); }
});

// ─── SPA Fallback ─────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => console.log(`Gunung Prisma CRM running on port ${port}`));