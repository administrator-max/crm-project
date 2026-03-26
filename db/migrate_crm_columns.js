// migrate_crm_columns.js — add subsector & nextstep columns to crm_accounts
'use strict';
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log('Running migration: crm_accounts columns...');
  try {
    await pool.query(`
      ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS subsector  TEXT;
      ALTER TABLE crm_accounts ADD COLUMN IF NOT EXISTS nextstep   TEXT;
      ALTER TABLE pipeline_opportunities ADD COLUMN IF NOT EXISTS attachment VARCHAR(50)
        CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice'));
    `);
    console.log('✅ Columns added: crm_accounts.subsector, crm_accounts.nextstep, pipeline_opportunities.attachment');

    // Sync nextstep dari crm_next_steps ke kolom baru (untuk data lama)
    await pool.query(`
      UPDATE crm_accounts a
      SET nextstep = (
        SELECT step_text FROM crm_next_steps
        WHERE account_id = a.id ORDER BY sort_order LIMIT 1
      )
      WHERE nextstep IS NULL;
    `);

    // Sync subsector dari crm_sub_sectors ke kolom baru (untuk data lama)
    await pool.query(`
      UPDATE crm_accounts a
      SET subsector = (
        SELECT sector_name FROM crm_sub_sectors
        WHERE account_id = a.id ORDER BY sort_order LIMIT 1
      )
      WHERE subsector IS NULL;
    `);

    console.log('✅ Existing data synced from relation tables to new columns');
  } catch (e) {
    console.error('❌ Migration failed:', e.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();