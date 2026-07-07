#!/usr/bin/env node
/**
 * setup_sheet_db.js — Siapkan struktur Google Sheet sebagai database CRM.
 *
 * Membuat tab data (header = kolom dari db/sheetSchema.js, mirror urutan Postgres),
 * tab _meta (emulasi SERIAL id), dan _summary_pipeline (agregat Quotation).
 *
 * Kolom generated TIDAK diberi ARRAYFORMULA di sini — nilainya diisi FORMULA PER-BARIS
 * oleh migrasi / DAL saat insert (lebih aman untuk CRUD baris).
 *
 * IDEMPOTENT: tab existing (header sudah terisi) dilewati. Aman dijalankan berulang.
 *
 * Env: SHEET_ID, SHEET_SA_JSON (punya default). Jalankan: node scripts/setup_sheet_db.js
 * Prasyarat: Sheet di-share (Editor) ke service account.
 */

const { google } = require('googleapis');
const { TABLES, DATA_TABS, META_TAB, SUMMARY_TAB, colLetter, letterMap } = require('../db/sheetSchema');

const SHEET_ID = process.env.SHEET_ID || '1h0XsXsOH7kFhEKNVL4YCBJsdqd-wLDpigOhq0KrEtIQ';
const SA_JSON = process.env.SHEET_SA_JSON || 'C:\\Users\\arjuna.putranto\\Downloads\\eagle1-492706-8c4c2d7f8091.json';

async function main() {
  const auth = new google.auth.GoogleAuth({ keyFile: SA_JSON, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const sheets = google.sheets({ version: 'v4', auth });

  let meta;
  try { meta = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID }); }
  catch (e) {
    console.error('\n❌ Gagal akses spreadsheet:', e.errors?.[0]?.message || e.message);
    console.error('   Pastikan Sheet di-share (Editor) ke service account.');
    process.exit(1);
  }

  const existing = new Map(meta.data.sheets.map((s) => [s.properties.title, s.properties]));

  // definisi semua tab (data + meta + summary)
  const allTabs = [
    ...DATA_TABS.map((name) => ({ name, cols: TABLES[name].cols, minCols: TABLES[name].cols.length })),
    { name: META_TAB, cols: ['table_name', 'next_id'], minCols: 2 },
    { name: SUMMARY_TAB, cols: ['metric', 'value'], minCols: 8 },
  ];
  const minColsOf = (t) => Math.max(t.minCols || 0, t.cols.length, 2);

  // 1. buat tab yang belum ada
  const addReq = allTabs.filter((t) => !existing.has(t.name))
    .map((t) => ({ addSheet: { properties: { title: t.name, gridProperties: { rowCount: 2000, columnCount: minColsOf(t) } } } }));
  if (addReq.length) {
    const res = await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests: addReq } });
    res.data.replies.forEach((r) => existing.set(r.addSheet.properties.title, r.addSheet.properties));
  }

  // 2. pastikan kolom cukup
  const colFix = [];
  for (const t of allTabs) {
    const props = existing.get(t.name);
    if (props && (props.gridProperties.columnCount || 0) < minColsOf(t)) {
      colFix.push({ updateSheetProperties: { properties: { sheetId: props.sheetId, gridProperties: { columnCount: minColsOf(t) } }, fields: 'gridProperties.columnCount' } });
    }
  }
  if (colFix.length) await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests: colFix } });

  // 3. tab mana yang kosong (A1 belum ada) → perlu diisi header
  const a1 = await sheets.spreadsheets.values.batchGet({ spreadsheetId: SHEET_ID, ranges: allTabs.map((t) => `${t.name}!A1`) });
  const created = [], skipped = [];
  allTabs.forEach((t, i) => {
    const v = a1.data.valueRanges[i]?.values?.[0]?.[0];
    (v === undefined || v === '') ? created.push(t.name) : skipped.push(t.name);
  });

  // 4. tulis/refresh header SEMUA tab (header = turunan skema, aman ditimpa; cegah drift)
  const headerData = allTabs.map((t) => ({ range: `${t.name}!A1`, values: [t.cols] }));
  await sheets.spreadsheets.values.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'RAW', data: headerData } });

  // 5. seed _meta (tabel serial → next_id=1)
  if (created.includes(META_TAB)) {
    const rows = DATA_TABS.filter((t) => TABLES[t].serial).map((t) => [t, 1]);
    await sheets.spreadsheets.values.update({ spreadsheetId: SHEET_ID, range: `${META_TAB}!A2`, valueInputOption: 'RAW', requestBody: { values: rows } });
  }

  // 6. isi _summary_pipeline
  if (created.includes(SUMMARY_TAB)) {
    const P = 'pipeline_opportunities';
    const L = letterMap(P);
    const cols = TABLES[P].cols.length;
    const summaryRows = [
      ['total_revenue_quotation', `=SUMIF(${P}!${L.stage}2:${L.stage},"Quotation",${P}!${L.revenue}2:${L.revenue})`],
      ['total_cogs_quotation', `=SUMIF(${P}!${L.stage}2:${L.stage},"Quotation",${P}!${L.cogs}2:${L.cogs})`],
      ['total_margin_quotation', `=SUMIF(${P}!${L.stage}2:${L.stage},"Quotation",${P}!${L.margin}2:${L.margin})`],
      ['count_quotation', `=COUNTIF(${P}!${L.stage}2:${L.stage},"Quotation")`],
      ['avg_margin_pct_quotation', `=IFERROR(AVERAGEIF(${P}!${L.stage}2:${L.stage},"Quotation",${P}!${L.margin_pct}2:${L.margin_pct}),0)`],
    ];
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: {
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `${SUMMARY_TAB}!A2`, values: summaryRows },
          { range: `${SUMMARY_TAB}!D1`, values: [[`=QUERY(${P}!A2:${colLetter(cols - 1)}, "select ${L.sales_owner}, sum(${L.revenue}), sum(${L.margin}) where ${L.stage} = 'Quotation' group by ${L.sales_owner} order by sum(${L.margin}) desc label ${L.sales_owner} 'sales_owner', sum(${L.revenue}) 'revenue', sum(${L.margin}) 'margin'", 0)`]] },
        ],
      },
    });
  }

  // 7. freeze + bold header
  const fmt = [];
  for (const name of created) {
    const sheetId = existing.get(name).sheetId;
    fmt.push(
      { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } },
      { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } }
    );
  }
  if (fmt.length) await sheets.spreadsheets.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests: fmt } });

  console.log(`✅ Setup selesai. Dibuat (${created.length}): ${created.join(', ') || '-'}`);
  console.log(`   Dilewati (${skipped.length}): ${skipped.join(', ') || '-'}`);
  console.log(`   URL: https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit`);
}

main().catch((e) => { console.error('\n❌ Error:', e.message); process.exit(1); });
