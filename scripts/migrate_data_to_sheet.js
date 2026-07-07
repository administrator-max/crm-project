#!/usr/bin/env node
/**
 * migrate_data_to_sheet.js — Salin data existing dari Neon PostgreSQL → Google Sheet.
 *
 * - Kolom & urutan dari db/sheetSchema.js (mirror Postgres).
 * - Kolom generated diisi FORMULA PER-BARIS (USER_ENTERED); kolom biasa ditulis RAW
 *   (angka→numerik, teks→literal, aman dari formula-injection).
 * - Tipe (date/timestamp/jsonb/numeric) dideteksi dari information_schema.
 * - IDEMPOTENT: baris data dikosongkan dulu lalu ditulis ulang (mirror DB).
 * - Set _meta.next_id = max(id)+1.
 *
 * Read-only terhadap Postgres. Jalankan: node scripts/migrate_data_to_sheet.js
 */

require('dotenv').config();
const { Pool } = require('pg');
const { google } = require('googleapis');
const { TABLES, DATA_TABS, META_TAB, colLetter, letterMap } = require('../db/sheetSchema');

const SHEET_ID = process.env.SHEET_ID || '1h0XsXsOH7kFhEKNVL4YCBJsdqd-wLDpigOhq0KrEtIQ';
const SA_JSON = process.env.SHEET_SA_JSON || 'C:\\Users\\arjuna.putranto\\Downloads\\eagle1-492706-8c4c2d7f8091.json';
const MAX_CLEAR_ROW = 5000;
const NUMERIC = new Set(['integer', 'bigint', 'smallint', 'numeric', 'double precision', 'real']);

function convert(val, type) {
  if (val === null || val === undefined) return '';
  if (NUMERIC.has(type)) { const n = Number(val); return Number.isFinite(n) ? n : ''; }
  if (type === 'date') {
    if (val instanceof Date) return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
    return String(val).slice(0, 10);
  }
  if (type.startsWith('timestamp')) return val instanceof Date ? val.toISOString() : String(val);
  if (type === 'jsonb' || type === 'json') return typeof val === 'string' ? val : JSON.stringify(val);
  return String(val);
}

// segmen kolom kontigu yang MELEWATI kolom generated
function segments(colsLen, genIdx) {
  const segs = []; let start = null;
  for (let i = 0; i < colsLen; i++) {
    if (genIdx.has(i)) { if (start !== null) { segs.push([start, i - 1]); start = null; } }
    else if (start === null) start = i;
  }
  if (start !== null) segs.push([start, colsLen - 1]);
  return segs;
}

async function main() {
  const miss = ['PGHOST', 'PGDATABASE', 'PGUSER', 'PGPASSWORD'].filter((k) => !process.env[k]);
  if (miss.length) { console.error('❌ Env DB kurang:', miss.join(', ')); process.exit(1); }

  const pool = new Pool({ host: process.env.PGHOST, database: process.env.PGDATABASE, user: process.env.PGUSER, password: process.env.PGPASSWORD, port: 5432, ssl: { rejectUnauthorized: false }, max: 5 });
  const auth = new google.auth.GoogleAuth({ keyFile: SA_JSON, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const sheets = google.sheets({ version: 'v4', auth });

  const nextIds = {};

  for (const table of DATA_TABS) {
    const def = TABLES[table];
    const cols = def.cols;
    const genNames = Object.keys(def.gen);

    // tipe kolom
    const typeRes = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name=$1`, [table]);
    if (typeRes.rowCount === 0) { console.log(`  – ${table}: SKIP (tak ada di DB)`); continue; }
    const typeMap = new Map(typeRes.rows.map((r) => [r.column_name, r.data_type]));
    const present = cols.filter((c) => typeMap.has(c));

    const orderBy = present.includes('id') ? 'id' : present.includes('email') ? 'email' : present[0];
    const dataRes = await pool.query(`SELECT ${present.map((c) => `"${c}"`).join(', ')} FROM "${table}" ORDER BY "${orderBy}"`);

    const matrix = dataRes.rows.map((row) => cols.map((c) => (typeMap.has(c) ? convert(row[c], typeMap.get(c)) : '')));

    if (def.serial) {
      let maxId = 0;
      for (const row of dataRes.rows) if (typeof row.id === 'number' && row.id > maxId) maxId = row.id;
      nextIds[table] = maxId + 1;
    }

    const genIdx = new Set(genNames.map((g) => cols.indexOf(g)));
    const segs = segments(cols.length, genIdx);
    const L = letterMap(table);

    // 1. bersihkan baris lama (semua kolom, formula generated akan ditulis ulang)
    await sheets.spreadsheets.values.batchClear({ spreadsheetId: SHEET_ID, requestBody: { ranges: [`${table}!A2:${colLetter(cols.length - 1)}${MAX_CLEAR_ROW}`] } });

    if (matrix.length) {
      // 2. tulis kolom non-generated (RAW) per segmen
      const rawData = segs.map(([a, b]) => ({ range: `${table}!${colLetter(a)}2:${colLetter(b)}${1 + matrix.length}`, values: matrix.map((r) => r.slice(a, b + 1)) }));
      if (rawData.length) await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'RAW', data: rawData } });

      // 3. tulis kolom generated (formula per-baris, USER_ENTERED)
      if (genNames.length) {
        const C = (name) => L[name];
        const genData = genNames.map((g) => ({
          range: `${table}!${L[g]}2:${L[g]}${1 + matrix.length}`,
          values: matrix.map((_, idx) => [def.gen[g](idx + 2, C)]),
        }));
        await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'USER_ENTERED', data: genData } });
      }
    }

    console.log(`  ✔ ${table} — ${matrix.length} baris${genNames.length ? ` (gen: ${genNames.join(', ')})` : ''}`);
  }

  // 4. _meta.next_id
  const metaRows = (await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `${META_TAB}!A2:A100` })).data.values || [];
  const updates = [];
  metaRows.forEach((r, i) => { if (nextIds[r[0]] !== undefined) updates.push({ range: `${META_TAB}!B${i + 2}`, values: [[nextIds[r[0]]]] }); });
  if (updates.length) await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'RAW', data: updates } });

  await pool.end();
  console.log('\n✅ Migrasi selesai. _meta.next_id:', JSON.stringify(nextIds));
}

main().catch((e) => { console.error('\n❌ Error:', e.message); process.exit(1); });
