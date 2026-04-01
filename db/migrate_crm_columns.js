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
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS subsector TEXT;`);
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS nextstep  TEXT;`);
    await pool.query(`ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS action VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'));`);
    console.log('✅ crm_accounts');

    await pool.query(`ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS attachment VARCHAR(50) CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice'));`);
    await pool.query(`ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS action VARCHAR(50) CHECK (action IN ('Follow Up 0-7 days','Follow Up 7-14 days','Follow Up 14-28 days','Follow Up >30 days'));`);
    console.log('✅ pipeline_opportunities');

    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS execution VARCHAR(20) DEFAULT 'Planning' CHECK (execution IN ('Planning','Actual'));`);
    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;`);
    await pool.query(`ALTER TABLE sales_activities ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100);`);
    console.log('✅ sales_activities');

    // Edit history table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS activity_edit_history (
        id            SERIAL PRIMARY KEY,
        activity_id   INT NOT NULL REFERENCES sales_activities(id) ON DELETE CASCADE,
        edited_at     TIMESTAMPTZ DEFAULT NOW(),
        edited_by     VARCHAR(100),
        field_changes JSONB,
        snapshot      JSONB
      );
      CREATE INDEX IF NOT EXISTS idx_aeh_activity ON activity_edit_history(activity_id);
    `);
    console.log('✅ activity_edit_history table');

    // Sync CRM data lama
    await pool.query(`UPDATE crm_accounts a SET nextstep=(SELECT step_text FROM crm_next_steps WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE nextstep IS NULL;`);
    await pool.query(`UPDATE crm_accounts a SET subsector=(SELECT sector_name FROM crm_sub_sectors WHERE account_id=a.id ORDER BY sort_order LIMIT 1) WHERE subsector IS NULL;`);
    console.log('✅ CRM data synced');
    console.log('\n🎉 All migrations complete!');
  } catch (e) { console.error('❌', e.message); process.exit(1); }
  finally { await pool.end(); }
}
run();