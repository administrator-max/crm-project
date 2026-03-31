// migrate_crm_columns.js — add all missing columns
'use strict';
require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false },
});
async function run() {
  console.log('Running migrations...');
  try {
    // crm_accounts
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS subsector TEXT;`);
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS nextstep  TEXT;`);
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS action VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'));`);
    console.log('✅ crm_accounts: subsector, nextstep, action');
    // pipeline_opportunities
    await pool.query(`ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS attachment VARCHAR(50) CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice'));`);
    await pool.query(`ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS action VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'));`);
    console.log('✅ pipeline_opportunities: attachment, action');
    // sales_activities
    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS execution VARCHAR(20) DEFAULT 'Planning' CHECK (execution IN ('Planning','Actual'));`);
    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;`);
    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);`);
    console.log('✅ sales_activities: execution, updated_at, updated_by');
    // Sync data lama
    await pool.query(`UPDATE crm_accounts a SET nextstep=(SELECT step_text FROM crm_next_steps WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE nextstep IS NULL;`);
    await pool.query(`UPDATE crm_accounts a SET subsector=(SELECT sector_name FROM crm_sub_sectors WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE subsector IS NULL;`);
    console.log('✅ CRM data synced');
    console.log('\n🎉 All migrations complete!');
  } catch (e) { console.error('❌ Migration failed:', e.message); process.exit(1); }
  finally { await pool.end(); }
}
run();