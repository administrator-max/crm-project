'use strict';
require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({
  host: process.env.PGHOST, database: process.env.PGDATABASE,
  user: process.env.PGUSER, password: process.env.PGPASSWORD,
  port: 5432, ssl: { rejectUnauthorized: false },
});
async function run() {
  console.log('Adding supplier fields...');
  try {
    // global_manufacturers
    await pool.query(`ALTER TABLE global_manufacturers ADD COLUMN IF NOT EXISTS notes TEXT;`);
    await pool.query(`ALTER TABLE global_manufacturers ADD COLUMN IF NOT EXISTS contact_name VARCHAR(200);`);
    await pool.query(`ALTER TABLE global_manufacturers ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(100);`);
    await pool.query(`ALTER TABLE global_manufacturers ADD COLUMN IF NOT EXISTS website VARCHAR(300);`);
    console.log('✅ global_manufacturers');

    // china_manufacturers
    await pool.query(`ALTER TABLE china_manufacturers ADD COLUMN IF NOT EXISTS notes TEXT;`);
    await pool.query(`ALTER TABLE china_manufacturers ADD COLUMN IF NOT EXISTS contact_name VARCHAR(200);`);
    await pool.query(`ALTER TABLE china_manufacturers ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(100);`);
    await pool.query(`ALTER TABLE china_manufacturers ADD COLUMN IF NOT EXISTS website VARCHAR(300);`);
    console.log('✅ china_manufacturers');

    // trading_offices
    await pool.query(`ALTER TABLE trading_offices ADD COLUMN IF NOT EXISTS notes TEXT;`);
    await pool.query(`ALTER TABLE trading_offices ADD COLUMN IF NOT EXISTS contact_name VARCHAR(200);`);
    await pool.query(`ALTER TABLE trading_offices ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(100);`);
    await pool.query(`ALTER TABLE trading_offices ADD COLUMN IF NOT EXISTS location VARCHAR(200);`);
    console.log('✅ trading_offices');

    // stockists (already has remarks, add contact fields)
    await pool.query(`ALTER TABLE stockists ADD COLUMN IF NOT EXISTS contact_name VARCHAR(200);`);
    await pool.query(`ALTER TABLE stockists ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(100);`);
    await pool.query(`ALTER TABLE stockists ADD COLUMN IF NOT EXISTS website VARCHAR(300);`);
    console.log('✅ stockists');

    console.log('\n🎉 Supplier fields migration complete!');
  } catch(e) { console.error('❌', e.message); process.exit(1); }
  finally { await pool.end(); }
}
run();