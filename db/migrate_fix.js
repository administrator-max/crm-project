// db/migrate_fix.js — Fix semua kolom & tabel yang mungkin belum ada
// Jalankan: node db/migrate_fix.js
'use strict';
require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log('🔧 Running fix migrations...\n');
  const steps = [
    ['sales_activities.execution',        `ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS execution  VARCHAR(20) DEFAULT 'Planning' CHECK (execution IN ('Planning','Actual'))`],
    ['sales_activities.updated_at',        `ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ`],
    ['sales_activities.updated_by',        `ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100)`],
    ['pipeline_opportunities.attachment',  `ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS attachment VARCHAR(50) CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice'))`],
    ['pipeline_opportunities.action',      `ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS action    VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'))`],
    ['crm_accounts.action',                `ALTER TABLE crm_accounts           ADD COLUMN IF NOT EXISTS action    VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'))`],
    ['crm_accounts.subsector',             `ALTER TABLE crm_accounts           ADD COLUMN IF NOT EXISTS subsector TEXT`],
    ['crm_accounts.nextstep',              `ALTER TABLE crm_accounts           ADD COLUMN IF NOT EXISTS nextstep  TEXT`],
    ['audit_log table',                    `CREATE TABLE IF NOT EXISTS audit_log (
       id SERIAL PRIMARY KEY, username VARCHAR(200), user_name VARCHAR(100),
       action VARCHAR(100), detail JSONB, logged_at TIMESTAMPTZ DEFAULT NOW()
     )`],
    ['audit_log index',                    `CREATE INDEX IF NOT EXISTS audit_log_logged_at_idx ON audit_log(logged_at DESC)`],
    ['activity_edit_history table',        `CREATE TABLE IF NOT EXISTS activity_edit_history (
       id SERIAL PRIMARY KEY,
       activity_id INT NOT NULL REFERENCES sales_activities(id) ON DELETE CASCADE,
       edited_at TIMESTAMPTZ DEFAULT NOW(), edited_by VARCHAR(100),
       field_changes JSONB, snapshot JSONB
     )`],
    ['activity_edit_history index',        `CREATE INDEX IF NOT EXISTS idx_aeh_activity ON activity_edit_history(activity_id)`],
    ['sync crm nextstep',                  `UPDATE crm_accounts a SET nextstep=(SELECT step_text FROM crm_next_steps WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE nextstep IS NULL`],
    ['sync crm subsector',                 `UPDATE crm_accounts a SET subsector=(SELECT sector_name FROM crm_sub_sectors WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE subsector IS NULL`],
  ];

  let ok = 0, skipped = 0;
  for (const [name, sql] of steps) {
    try {
      await pool.query(sql);
      console.log(`  ✅ ${name}`);
      ok++;
    } catch (e) {
      console.log(`  ⚠️  ${name}: ${e.message.split('\n')[0]}`);
      skipped++;
    }
  }
  console.log(`\n🎉 Done — ${ok} applied, ${skipped} skipped`);
}

run().catch(e => { console.error('❌ Fatal:', e.message); process.exit(1); })
     .finally(() => pool.end());
