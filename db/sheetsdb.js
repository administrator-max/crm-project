// db/sheetsdb.js — Data Access Layer: Google Sheets sebagai database (pengganti Postgres).
//
// - Baca: cache in-memory per-tab (TTL) + INVALIDASI saat tulis → realtime.
// - loadMany(): ambil banyak tab dalam SATU batchGet → hemat kuota (60 read/min/user).
// - Retry exponential-backoff pada 429/5xx (kuota transient).
// - Tulis: insert/update/remove sadar kolom generated (formula per-baris, tidak ditimpa).
// - id serial via _meta (guard max(existing)+1). Konversi tipe: angka, '' → null, jsonb parse.
//
// Semua fungsi async. Panggil init() sekali sebelum dipakai.

'use strict';
const { google } = require('googleapis');
const { TABLES, META_TAB, colLetter, letterMap } = require('./sheetSchema');

const SHEET_ID = process.env.SHEET_ID || '1h0XsXsOH7kFhEKNVL4YCBJsdqd-wLDpigOhq0KrEtIQ';
const SA_JSON = process.env.SHEET_SA_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\arjuna.putranto\\Downloads\\eagle1-492706-8c4c2d7f8091.json';
const CACHE_TTL_MS = Number(process.env.SHEET_CACHE_TTL_MS || 3000);
const MAX_ROW = 5000;

let sheets = null;
const sheetIdByTab = new Map();
const cache = new Map(); // tab → { rows, ts }

const META_DEF = { cols: ['table_name', 'next_id'], gen: {}, jsonb: [] };
function defOf(table) { return table === META_TAB ? META_DEF : TABLES[table]; }

// ── retry wrapper (429 / 5xx) ─────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(fn) {
  let delay = 500;
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); }
    catch (e) {
      const code = e.code || (e.response && e.response.status);
      const retriable = code === 429 || code === 500 || code === 503 || /quota|rate limit|backend error|internal error/i.test(e.message || '');
      if (!retriable || attempt >= 4) throw e;
      await sleep(delay + Math.floor(Math.random() * 250));
      delay *= 2; // 0.5s → 1s → 2s → 4s
    }
  }
}
const api = {
  meta: (p) => call(() => sheets.spreadsheets.get(p)),
  get: (p) => call(() => sheets.spreadsheets.values.get(p)),
  batchGet: (p) => call(() => sheets.spreadsheets.values.batchGet(p)),
  update: (p) => call(() => sheets.spreadsheets.values.update(p)),
  vBatchUpdate: (p) => call(() => sheets.spreadsheets.values.batchUpdate(p)),
  batchUpdate: (p) => call(() => sheets.spreadsheets.batchUpdate(p)),
};

// ── util konversi ─────────────────────────────────────────────────
function toCell(col, def, v) {
  if (v === null || v === undefined) return '';
  if (def.jsonb && def.jsonb.includes(col)) return typeof v === 'string' ? v : JSON.stringify(v);
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}
function fromCell(col, def, v) {
  if (v === '' || v === undefined || v === null) return null;
  if (def.jsonb && def.jsonb.includes(col)) { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch (_) { return v; } }
  return v;
}
function lastColLetter(table) { return colLetter(defOf(table).cols.length - 1); }
function parseRows(table, raw) {
  const def = defOf(table);
  const rows = [];
  for (let i = 0; i < (raw || []).length; i++) {
    const arr = raw[i];
    if (!arr || arr.every((x) => x === '' || x === undefined || x === null)) continue;
    const obj = { _row: i + 2 };
    def.cols.forEach((col, ci) => { obj[col] = fromCell(col, def, arr[ci]); });
    rows.push(obj);
  }
  return rows;
}

// ── init ──────────────────────────────────────────────────────────
async function init() {
  if (sheets) return;
  // Kredensial: GOOGLE_SERVICE_ACCOUNT_JSON (isi JSON, untuk Heroku/Vercel) atau keyFile (path lokal)
  const scopes = ['https://www.googleapis.com/auth/spreadsheets'];
  const inlineJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const auth = inlineJson
    ? new google.auth.GoogleAuth({ credentials: JSON.parse(inlineJson), scopes })
    : new google.auth.GoogleAuth({ keyFile: SA_JSON, scopes });
  sheets = google.sheets({ version: 'v4', auth });
  const meta = await api.meta({ spreadsheetId: SHEET_ID });
  for (const s of meta.data.sheets) sheetIdByTab.set(s.properties.title, s.properties.sheetId);
}
function gid(table) { if (!sheetIdByTab.has(table)) throw new Error(`Tab '${table}' tidak ada`); return sheetIdByTab.get(table); }

// ── read (cached) ─────────────────────────────────────────────────
function fresh(table) { const c = cache.get(table); return c && Date.now() - c.ts < CACHE_TTL_MS ? c.rows : null; }

async function load(table) {
  const f = fresh(table); if (f) return f;
  const resp = await api.get({ spreadsheetId: SHEET_ID, range: `${table}!A2:${lastColLetter(table)}${MAX_ROW}`, valueRenderOption: 'UNFORMATTED_VALUE' });
  const rows = parseRows(table, resp.data.values);
  cache.set(table, { rows, ts: Date.now() });
  return rows;
}

// ambil beberapa tab sekaligus (SATU batchGet untuk yang belum ter-cache) → hemat kuota
async function loadMany(tables) {
  const need = tables.filter((t) => !fresh(t));
  if (need.length) {
    const resp = await api.batchGet({ spreadsheetId: SHEET_ID, ranges: need.map((t) => `${t}!A2:${lastColLetter(t)}${MAX_ROW}`), valueRenderOption: 'UNFORMATTED_VALUE' });
    (resp.data.valueRanges || []).forEach((vr, i) => { const t = need[i]; cache.set(t, { rows: parseRows(t, vr.values), ts: Date.now() }); });
  }
}

function invalidate(table) { cache.delete(table); }
function strip(obj) { const o = { ...obj }; delete o._row; return o; }

// ── query helpers ─────────────────────────────────────────────────
async function all(table) { return (await load(table)).map(strip); }
async function find(table, field, value) { const r = (await load(table)).find((x) => String(x[field]) === String(value)); return r ? strip(r) : null; }
async function findRaw(table, field, value) { return (await load(table)).find((x) => String(x[field]) === String(value)) || null; }
async function where(table, pred) { return (await load(table)).filter(pred).map(strip); }

// ── sequence via _meta ────────────────────────────────────────────
async function nextval(table) {
  const [metaRows, rows] = [await load(META_TAB), await load(table)];
  const mrow = metaRows.find((r) => r.table_name === table);
  let maxId = 0; for (const r of rows) { const n = Number(r.id); if (Number.isFinite(n) && n > maxId) maxId = n; }
  const id = Math.max(mrow ? Number(mrow.next_id) || 1 : 1, maxId + 1);
  if (mrow) { await api.update({ spreadsheetId: SHEET_ID, range: `${META_TAB}!B${mrow._row}`, valueInputOption: 'RAW', requestBody: { values: [[id + 1]] } }); invalidate(META_TAB); }
  return id;
}
async function nextSortOrder(table, field = 'sort_order') {
  const rows = await load(table); let m = 0;
  for (const r of rows) { const n = Number(r[field]); if (Number.isFinite(n) && n > m) m = n; }
  return m + 1;
}

// ── insert ────────────────────────────────────────────────────────
async function insert(table, obj) {
  const def = defOf(table); const cols = def.cols; const genNames = Object.keys(def.gen);
  const data = { ...obj };
  if (def.serial && (data.id === undefined || data.id === null)) data.id = await nextval(table);
  const nowIso = new Date().toISOString();
  if (cols.includes('created_at') && data.created_at == null) data.created_at = nowIso;
  if (cols.includes('updated_at') && data.updated_at == null) data.updated_at = nowIso;

  const rows = await load(table);
  const nextRow = rows.length + 2;
  const L = letterMap(table); const C = (name) => L[name];

  const rawData = [];
  cols.forEach((col) => { if (def.gen[col]) return; rawData.push({ range: `${table}!${L[col]}${nextRow}`, values: [[toCell(col, def, data[col])]] }); });
  await api.vBatchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'RAW', data: rawData } });
  if (genNames.length) {
    const genData = genNames.map((g) => ({ range: `${table}!${L[g]}${nextRow}`, values: [[def.gen[g](nextRow, C)]] }));
    await api.vBatchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'USER_ENTERED', data: genData } });
  }
  invalidate(table);
  return await readRow(table, nextRow);
}

async function readRow(table, rowNum) {
  const def = defOf(table);
  const resp = await api.get({ spreadsheetId: SHEET_ID, range: `${table}!A${rowNum}:${lastColLetter(table)}${rowNum}`, valueRenderOption: 'UNFORMATTED_VALUE' });
  const arr = (resp.data.values && resp.data.values[0]) || [];
  const obj = {}; def.cols.forEach((col, ci) => { obj[col] = fromCell(col, def, arr[ci]); });
  return obj;
}

// ── update ────────────────────────────────────────────────────────
async function update(table, idField, idValue, patch) {
  const def = defOf(table);
  const target = await findRaw(table, idField, idValue);
  if (!target) return null;
  const row = target._row; const L = letterMap(table);
  const data = { ...patch };
  if (def.cols.includes('updated_at') && data.updated_at === undefined) data.updated_at = new Date().toISOString();
  const cells = [];
  for (const col of Object.keys(data)) { if (!def.cols.includes(col) || def.gen[col]) continue; cells.push({ range: `${table}!${L[col]}${row}`, values: [[toCell(col, def, data[col])]] }); }
  if (cells.length) await api.vBatchUpdate({ spreadsheetId: SHEET_ID, requestBody: { valueInputOption: 'RAW', data: cells } });
  invalidate(table);
  return await readRow(table, row);
}

// ── delete ────────────────────────────────────────────────────────
async function remove(table, idField, idValue) {
  const target = await findRaw(table, idField, idValue);
  if (!target) return false;
  await api.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests: [{ deleteDimension: { range: { sheetId: gid(table), dimension: 'ROWS', startIndex: target._row - 1, endIndex: target._row } } }] } });
  invalidate(table);
  return true;
}
async function removeWhere(table, pred) {
  const rows = (await load(table)).filter(pred);
  if (!rows.length) return 0;
  const reqs = rows.sort((a, b) => b._row - a._row).map((r) => ({ deleteDimension: { range: { sheetId: gid(table), dimension: 'ROWS', startIndex: r._row - 1, endIndex: r._row } } }));
  await api.batchUpdate({ spreadsheetId: SHEET_ID, requestBody: { requests: reqs } });
  invalidate(table);
  return rows.length;
}

module.exports = { init, all, find, findRaw, where, load, loadMany, insert, update, remove, removeWhere, nextval, nextSortOrder, invalidate };
