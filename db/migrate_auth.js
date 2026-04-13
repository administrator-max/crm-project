// db/migrate_auth.js — Create audit_log table
'use strict';
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false }
});
async function run() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id          SERIAL PRIMARY KEY,
      username    VARCHAR(120),
      user_name   VARCHAR(60),
      action      VARCHAR(80),
      detail      JSONB,
      logged_at   TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS audit_log_username_idx ON audit_log(username);
    CREATE INDEX IF NOT EXISTS audit_log_logged_at_idx ON audit_log(logged_at DESC);
  `);
  console.log('✅ audit_log table created');
  await pool.end();
}
run().catch(e => { console.error(e); process.exit(1); });