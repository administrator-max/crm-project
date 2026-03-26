// migrate_attachment.js — add attachment column to pipeline_opportunities
'use strict';
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log('Running migration: add attachment column...');
  try {
    await pool.query(`
      ALTER TABLE pipeline_opportunities
      ADD COLUMN IF NOT EXISTS attachment VARCHAR(50)
        CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice'));
    `);
    console.log('✅ Column "attachment" added to pipeline_opportunities');
  } catch (e) {
    console.error('❌ Migration failed:', e.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();