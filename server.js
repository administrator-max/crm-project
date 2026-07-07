// server.js — Gunung Prisma CRM Dashboard v3 (Google Sheets backend)
// Data layer = Google Sheets via db/sheetsdb.js (menggantikan PostgreSQL/Neon).
// Backup versi Postgres: server_pg.js.backup
'use strict';
require('dotenv').config();

const express = require('express');
const path    = require('path');
const crypto  = require('crypto');
const fs      = require('fs');
const db      = require('./db/sheetsdb');

// ─── USERS SEED (fallback bila tabel app_users bermasalah) ────────
const SEED_USERS = {
  'irma.chairani@selarasprima.com':    { password: '2509', name: 'Irma',          display: 'Irma',          role: 'admin'    },
  'angely.setiawan@gunungprisma.com':  { password: '2511', name: 'Angely',        display: 'Angely',        role: 'admin'    },
  'jessica.nathania@gunungprisma.com': { password: '2401', name: 'Jessica',       display: 'Jessica',       role: 'observer' },
  'administrator@gunungcapital.com':   { password: '1234', name: 'Administrator',  display: 'Administrator', role: 'admin'    },
};

// ─── SESSION (persist ke file) ────────────────────────────────────
const SESSION_FILE = path.join(__dirname, '.sessions.json');
let sessions = {};
try { sessions = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')); } catch (_) {}
function saveSessions() { try { fs.writeFileSync(SESSION_FILE, JSON.stringify(sessions)); } catch (_) {} }
function makeToken() { return crypto.randomBytes(32).toString('hex'); }

function getUser(req) {
  const auth = req.headers['authorization'] || '';
  const token = auth.replace('Bearer ', '').trim();
  return token ? sessions[token] : null;
}
function requireAuth(req, res, next) {
  const user = getUser(req);
  process.stderr.write(`[AUTH] ${req.method} ${req.originalUrl} user=${user ? user.name : 'null'}\n`);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  req.user = user; next();
}
function requireAdmin(req, res, next) {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  if (user.role !== 'admin') return res.status(403).json({ error: 'Forbidden — master admin only' });
  req.user = user; next();
}

// ─── audit log (fire-and-forget) ──────────────────────────────────
async function auditLog(user, action, detail) {
  try {
    await db.insert('audit_log', { username: user.email, user_name: user.name, action, detail: detail || {}, logged_at: new Date().toISOString() });
  } catch (_) { /* non-fatal */ }
}

const app  = express();
const port = process.env.PORT || 3000;
app.use(express.json());

// request logger
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) process.stderr.write(`[REQ] ${req.method} ${req.originalUrl}\n`);
  next();
});
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache'); res.setHeader('Expires', '0');
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origJson = res.json.bind(res);
    res.json = function (body) {
      const ts = new Date().toISOString();
      if (res.statusCode >= 400) console.error(`[${ts}] ❌ ${req.method} ${req.url} → ${res.statusCode}`, body);
      else console.log(`[${ts}] ✅ ${req.method} ${req.url} → ${res.statusCode}`);
      return origJson(body);
    };
    console.log(`[${new Date().toISOString()}] ➡  ${req.method} ${req.url}`, JSON.stringify(req.body).substring(0, 300));
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { etag: false, setHeaders: (res, fp) => { if (fp.endsWith('.html') || fp.endsWith('.js')) res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate'); } }));

const ok   = (res, data) => res.json(data);
const fail = (res, e)    => res.status(500).json({ error: e.message });

// ─── OBSERVER GUARD — read-only ───────────────────────────────────
app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!req.path.startsWith('/api/')) return next();
  if (req.path.startsWith('/api/auth/')) return next();
  const user = getUser(req);
  if (user && user.role === 'observer') {
    process.stderr.write(`[OBSERVER-BLOCK] ${req.method} ${req.originalUrl} user=${user.name}\n`);
    return res.status(403).json({ error: 'Akun observer bersifat read-only — tidak dapat mengubah data.' });
  }
  next();
});

// ─── util aggregate ───────────────────────────────────────────────
const R = (n) => Math.round(Number(n) || 0);
const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v) || 0);
function sortByNum(arr, field) { return [...arr].sort((a, b) => num(a[field]) - num(b[field])); }
const isQ = (r) => r.stage === 'Quotation';
const norm = (s) => String(s || '').trim().toLowerCase();

// ═══════════════════ AUTH ═══════════════════
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const em = String(email || '').trim();
  let user = null;
  try {
    const users = await db.all('app_users');
    user = users.find((u) => norm(u.email) === norm(em)) || null;
  } catch (e) {
    user = SEED_USERS[em] ? { email: em, ...SEED_USERS[em] } : null;
  }
  if (!user && SEED_USERS[em]) user = { email: em, ...SEED_USERS[em] };
  if (!user || String(user.password) !== String(password)) return res.status(401).json({ error: 'Email atau password salah.' });
  const token = makeToken();
  sessions[token] = { email: user.email || em, name: user.name, display: user.display, role: user.role || 'user' };
  saveSessions();
  await auditLog(sessions[token], 'LOGIN', { email: user.email || em });
  ok(res, { token, name: user.name, display: user.display, email: user.email || em, role: user.role || 'user' });
});

app.post('/api/auth/logout', (req, res) => {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '').trim();
  if (token && sessions[token]) { auditLog(sessions[token], 'LOGOUT', {}); delete sessions[token]; saveSessions(); }
  ok(res, { ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  ok(res, user);
});

// ═══════════════════ USER MANAGEMENT (admin) ═══════════════════
const VALID_ROLES = ['admin', 'user', 'observer'];

app.get('/api/users', requireAdmin, async (req, res) => {
  try {
    const users = await db.all('app_users');
    const out = users.map((u) => ({ email: u.email, name: u.name, display: u.display, role: u.role, created_at: u.created_at }))
      .sort((a, b) => String(a.role).localeCompare(String(b.role)) || String(a.name).localeCompare(String(b.name)));
    ok(res, out);
  } catch (e) { fail(res, e); }
});

app.post('/api/users', requireAdmin, async (req, res) => {
  try {
    const d = req.body || {};
    const email = String(d.email || '').trim().toLowerCase();
    const password = String(d.password || '').trim();
    const name = String(d.name || '').trim();
    const display = String(d.display || d.name || '').trim();
    const role = VALID_ROLES.includes(d.role) ? d.role : 'user';
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Email tidak valid.' });
    if (!password) return res.status(400).json({ error: 'Password wajib diisi.' });
    if (!name) return res.status(400).json({ error: 'Nama wajib diisi.' });
    const users = await db.all('app_users');
    if (users.some((u) => norm(u.email) === email)) return res.status(409).json({ error: 'Email sudah terdaftar.' });
    const rowIns = await db.insert('app_users', { email, password, name, display, role });
    await auditLog(req.user, 'USER_ADD', { email, role });
    ok(res, { email: rowIns.email, name: rowIns.name, display: rowIns.display, role: rowIns.role, created_at: rowIns.created_at });
  } catch (e) { fail(res, e); }
});

app.delete('/api/users/:email', requireAdmin, async (req, res) => {
  try {
    const email = String(req.params.email || '').trim().toLowerCase();
    if (email === norm(req.user.email)) return res.status(400).json({ error: 'Tidak bisa menghapus akun Anda sendiri.' });
    const users = await db.all('app_users');
    const target = users.find((u) => norm(u.email) === email);
    if (!target) return res.status(404).json({ error: 'User tidak ditemukan.' });
    if (target.role === 'admin') {
      const admins = users.filter((u) => u.role === 'admin').length;
      if (admins <= 1) return res.status(400).json({ error: 'Tidak bisa menghapus admin terakhir.' });
    }
    await db.removeWhere('app_users', (u) => norm(u.email) === email);
    for (const [tok, s] of Object.entries(sessions)) if (norm(s.email) === email) delete sessions[tok];
    saveSessions();
    await auditLog(req.user, 'USER_REMOVE', { email });
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

app.get('/api/sales-persons', requireAuth, async (req, res) => {
  try {
    const users = await db.all('app_users');
    const names = [...new Set(users.filter((u) => u.role !== 'observer').map((u) => u.name))].sort((a, b) => String(a).localeCompare(String(b)));
    ok(res, names);
  } catch (e) { fail(res, e); }
});

// ═══════════════════ AUDIT LOG ═══════════════════
app.get('/api/audit-log', requireAdmin, async (req, res) => {
  try {
    const { from, to, user: uq } = req.query;
    let rows = await db.all('audit_log');
    rows = rows.filter((r) => {
      const d = String(r.logged_at || '').slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (uq && r.username !== uq) return false;
      return true;
    });
    rows.sort((a, b) => String(b.logged_at).localeCompare(String(a.logged_at)));
    ok(res, rows.slice(0, 200));
  } catch (e) { fail(res, e); }
});

// ═══════════════════ EXPORT ═══════════════════
app.get('/api/export/activities', requireAuth, async (req, res) => {
  try {
    const { from, to, person } = req.query;
    let rows = await db.all('sales_activities');
    rows = rows.filter((r) => {
      const d = String(r.activity_date || '').slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (person && r.sales_person !== person) return false;
      return true;
    }).sort((a, b) => String(b.activity_date).localeCompare(String(a.activity_date)));
    const headers = [
      { label: 'Date', style: 'date' }, { label: 'Sales Person', style: 'text' }, { label: 'Customer Visited', style: 'text' },
      { label: 'Calls Made', style: 'number' }, { label: 'Meetings', style: 'number' }, { label: 'Quotations Sent', style: 'number' },
      { label: 'New Opportunities', style: 'number' }, { label: 'Deals Closed', style: 'number' }, { label: 'Notes', style: 'text' }, { label: 'Execution', style: 'text' },
    ];
    const colWidths = [13, 14, 32, 12, 12, 17, 19, 14, 50, 12];
    const data = rows.map((r) => [r.activity_date, r.sales_person, r.customer_visited, r.calls_made, r.meetings, r.quotations_sent, r.new_opportunities, r.deals_closed, r.notes, r.execution]);
    const buf = makeExcel([{ name: 'Sales Activity', headers, rows: data, colWidths }]);
    await auditLog(req.user, 'EXPORT_ACTIVITIES', { from, to, person, rows: rows.length });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="sales_activities.xlsx"');
    res.send(buf);
  } catch (e) { fail(res, e); }
});

app.get('/api/export/customers', requireAuth, async (req, res) => {
  try {
    await db.loadMany(['crm_accounts', 'crm_contacts', 'pipeline_opportunities', 'sales_activities']);
    await db.loadMany(['crm_accounts', 'crm_contacts', 'pipeline_opportunities', 'sales_activities']);
    await db.loadMany(['crm_accounts', 'crm_contacts', 'pipeline_opportunities', 'sales_activities']);
    const [accounts, contacts, pipeline, activities] = await Promise.all([
      db.all('crm_accounts'), db.all('crm_contacts'), db.all('pipeline_opportunities'), db.all('sales_activities'),
    ]);
    const rows = sortByNum(accounts, 'sort_order').map((a) => {
      const c = sortByNum(contacts.filter((x) => num(x.account_id) === num(a.id)), 'sort_order')[0] || {};
      const deals = pipeline.filter((p) => p.customer === a.company);
      const q = deals.filter(isQ);
      const acts = activities.filter((s) => s.customer_visited === a.company);
      const lastVisit = acts.reduce((m, s) => (s.activity_date > m ? s.activity_date : m), '');
      return [
        a.sort_order, a.company, a.subsector, a.status, a.owner, a.nextstep, a.synthesis,
        c.name, c.phone, c.email, c.role,
        deals.length, q.length, R(q.reduce((s, p) => s + num(p.revenue), 0)), R(q.reduce((s, p) => s + num(p.margin), 0)),
        acts.reduce((s, x) => s + num(x.calls_made), 0), acts.reduce((s, x) => s + num(x.meetings), 0), acts.reduce((s, x) => s + num(x.quotations_sent), 0), lastVisit || null,
      ];
    });
    const headers = [
      { label: 'No', style: 'number' }, { label: 'Company', style: 'text' }, { label: 'Subsector', style: 'text' }, { label: 'Status', style: 'text' },
      { label: 'Owner', style: 'text' }, { label: 'Next Step', style: 'text' }, { label: 'Synthesis', style: 'text' }, { label: 'Contact Name', style: 'text' },
      { label: 'Contact Phone', style: 'text' }, { label: 'Contact Email', style: 'text' }, { label: 'Contact Role', style: 'text' }, { label: 'Total Deals', style: 'number' },
      { label: 'Active Deals', style: 'number' }, { label: 'Active Revenue', style: 'number' }, { label: 'Active Margin', style: 'number' }, { label: 'Total Calls', style: 'number' },
      { label: 'Total Meetings', style: 'number' }, { label: 'Total Quotations', style: 'number' }, { label: 'Last Visit', style: 'date' },
    ];
    const colWidths = [6, 32, 20, 22, 12, 35, 40, 20, 16, 28, 16, 12, 13, 16, 14, 12, 15, 17, 13];
    const buf = makeExcel([{ name: 'Customer List', headers, rows, colWidths }]);
    await auditLog(req.user, 'EXPORT_CUSTOMERS', { rows: rows.length });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="customer_list.xlsx"');
    res.send(buf);
  } catch (e) { fail(res, e); }
});

// ═══════════════════ EXCEL HELPER (identik versi PG) ═══════════════
function makeExcel(sheets) {
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="3"><font><sz val="10"/><name val="Calibri"/></font><font><sz val="10"/><b/><name val="Calibri"/><color rgb="FFFFFFFF"/></font><font><sz val="10"/><b/><name val="Calibri"/></font></fonts>
  <fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B3D6B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF4F6FA"/></patternFill></fill></fills>
  <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFDDE3ED"/></left><right style="thin"><color rgb="FFDDE3ED"/></right><top style="thin"><color rgb="FFDDE3ED"/></top><bottom style="thin"><color rgb="FFDDE3ED"/></bottom><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0"  fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0"  fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0"  fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="3"  fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="14" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0"  fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
  const sheetXmls = sheets.map((sheet) => {
    const colDefs = (sheet.colWidths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const headerRow = '<row r="1" ht="22" customHeight="1">' + sheet.headers.map((h, ci) => `<c r="${String.fromCharCode(65 + ci)}1" s="1" t="inlineStr"><is><t>${esc(h.label)}</t></is></c>`).join('') + '</row>';
    const dataRows = sheet.rows.map((row, ri) => {
      const rn = ri + 2;
      const cells = sheet.headers.map((h, ci) => {
        const col = String.fromCharCode(65 + ci); const val = row[ci]; const ref = `${col}${rn}`;
        if (h.style === 'number') { const n = parseFloat(val); return isNaN(n) ? `<c r="${ref}" s="2" t="inlineStr"><is><t></t></is></c>` : `<c r="${ref}" s="3"><v>${n}</v></c>`; }
        if (h.style === 'date' && val) { const dd = new Date(val); if (!isNaN(dd)) { const serial = Math.floor((dd - new Date(1899, 11, 30)) / 86400000); return `<c r="${ref}" s="4"><v>${serial}</v></c>`; } }
        return `<c r="${ref}" s="2" t="inlineStr"><is><t>${esc(val ?? '')}</t></is></c>`;
      }).join('');
      return `<row r="${rn}">${cells}</row>`;
    });
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0" showGridLines="1"><selection activeCell="A1"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="16"/><cols>${colDefs}</cols>
  <sheetData>${headerRow}${dataRows.join('')}</sheetData>
  <autoFilter ref="A1:${String.fromCharCode(64 + sheet.headers.length)}1"/>
</worksheet>`;
    return { name: sheet.name, xml };
  });
  const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetXmls.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 2}"/>`).join('')}</sheets></workbook>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${sheetXmls.map((s, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`;
  const pkgRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheetXmls.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  const zlib = require('zlib');
  const deflateRaw = (str) => zlib.deflateRawSync(Buffer.from(str, 'utf8'), { level: 6 });
  const crc32 = (buf) => { const table = (() => { const t = []; for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t.push(c); } return t; })(); let crc = 0xFFFFFFFF; for (const b of buf) crc = table[(crc ^ b) & 0xFF] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; };
  const u16le = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
  const u32le = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
  const files = [
    { name: '[Content_Types].xml', data: contentTypes }, { name: '_rels/.rels', data: pkgRels },
    { name: 'xl/workbook.xml', data: wbXml }, { name: 'xl/styles.xml', data: styles }, { name: 'xl/_rels/workbook.xml.rels', data: relsXml },
    ...sheetXmls.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.xml })),
  ];
  const locals = [], parts = [];
  for (const f of files) {
    const raw = Buffer.from(f.data, 'utf8'); const comp = deflateRaw(f.data); const crc = crc32(raw); const nameB = Buffer.from(f.name, 'utf8'); const offset = parts.reduce((s, p) => s + p.length, 0);
    parts.push(Buffer.concat([Buffer.from([0x50, 0x4B, 0x03, 0x04]), u16le(20), u16le(0), u16le(8), u16le(0), u16le(0), u32le(crc), u32le(comp.length), u32le(raw.length), u16le(nameB.length), u16le(0), nameB, comp]));
    locals.push({ nameB, crc, compLen: comp.length, rawLen: raw.length, offset });
  }
  const cdOffset = parts.reduce((s, p) => s + p.length, 0);
  const cdParts = locals.map((l) => Buffer.concat([Buffer.from([0x50, 0x4B, 0x01, 0x02]), u16le(20), u16le(20), u16le(0), u16le(8), u16le(0), u16le(0), u32le(l.crc), u32le(l.compLen), u32le(l.rawLen), u16le(l.nameB.length), u16le(0), u16le(0), u16le(0), u16le(0), u32le(0), u32le(l.offset), l.nameB]));
  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
  const eocd = Buffer.concat([Buffer.from([0x50, 0x4B, 0x05, 0x06]), u16le(0), u16le(0), u16le(files.length), u16le(files.length), u32le(cdSize), u32le(cdOffset), u16le(0)]);
  return Buffer.concat([...parts, ...cdParts, eocd]);
}

// ═══════════════════ DEBUG ═══════════════════
app.get('/api/debug/pipeline/:id', async (req, res) => {
  try {
    const r = await db.find('pipeline_opportunities', 'id', parseInt(req.params.id, 10));
    ok(res, r ? { id: r.id, customer: r.customer, sales_owner: r.sales_owner, opportunity_date: r.opportunity_date } : { error: 'not found' });
  } catch (e) { fail(res, e); }
});
app.post('/api/debug/pipeline/:id/owner', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    let updateResult = null, updateError = null;
    try { const u = await db.update('pipeline_opportunities', 'id', id, { sales_owner: req.body.sales_owner }); updateResult = u ? { id: u.id, sales_owner: u.sales_owner } : null; }
    catch (ue) { updateError = ue.message; }
    ok(res, { backend: 'google-sheets', update_result: updateResult, update_error: updateError });
  } catch (e) { fail(res, e); }
});

// ═══════════════════ HEALTH / VERSION / STATUS ═══════════════════
app.get('/api/health', async (req, res) => { try { await db.all('_meta'); ok(res, { status: 'ok' }); } catch (e) { fail(res, e); } });
app.get('/api/version', (req, res) => res.json({ version: 'SHEETS-v1', built: '2026-07-07', backend: 'google-sheets' }));
app.get('/api/db-status', async (req, res) => {
  try {
    const seed_tables = ['global_manufacturers', 'china_manufacturers', 'trading_offices', 'stockists', 'heavy_equipment_suppliers', 'project_owners', 'product_grades', 'pipeline_opportunities', 'crm_accounts', 'crm_contacts'];
    const user_tables = ['sales_activities', 'mro_models'];
    await db.loadMany([...seed_tables, ...user_tables]);
    const counts = {};
    for (const t of [...seed_tables, ...user_tables]) counts[t] = (await db.all(t)).length;
    ok(res, { seeded: seed_tables.every((t) => (counts[t] || 0) > 0), tables: counts, user_tables, seed_tables });
  } catch (e) { fail(res, e); }
});

// ═══════════════════ P1: MARKET BLUEPRINT ═══════════════════
app.get('/api/market/overview', async (req, res) => {
  try {
    await db.loadMany(['global_manufacturers', 'china_manufacturers', 'trading_offices', 'stockists', 'heavy_equipment_suppliers']);
    const [g, c, t, st, he] = await Promise.all([
      db.all('global_manufacturers'), db.all('china_manufacturers'), db.all('trading_offices'), db.all('stockists'), db.all('heavy_equipment_suppliers'),
    ]);
    const byCat = (cat) => { const rows = st.filter((s) => s.category === cat); return { count: rows.length, vol: rows.reduce((a, s) => a + num(s.annual_volume_mt), 0) }; };
    ok(res, {
      globalMfr: g.length, chinaMfr: c.length,
      tradingTotal: t.reduce((a, x) => a + num(x.annual_volume_mt), 0),
      stockOEM: byCat('OEM'), stockFab: byCat('Fabricator'), stockDist: byCat('Distributor'),
      heUnits: he.reduce((a, x) => a + num(x.est_units_sold), 0), heOW: he.reduce((a, x) => a + num(x.total_ow_mt), 0),
    });
  } catch (e) { fail(res, e); }
});

app.get('/api/market/manufacturers', async (req, res) => {
  try {
    await db.loadMany(['global_manufacturers', 'china_manufacturers']);
    const [g, c] = await Promise.all([db.all('global_manufacturers'), db.all('china_manufacturers')]);
    ok(res, { global: sortByNum(g, 'sort_order'), china: sortByNum(c, 'sort_order') });
  } catch (e) { fail(res, e); }
});
app.get('/api/market/trading', async (req, res) => { try { ok(res, sortByNum(await db.all('trading_offices'), 'sort_order')); } catch (e) { fail(res, e); } });
app.get('/api/market/stockists', async (req, res) => {
  try {
    const { category } = req.query;
    let rows = await db.all('stockists');
    if (category) rows = sortByNum(rows.filter((s) => s.category === category), 'sort_order');
    else rows = [...rows].sort((a, b) => String(a.category).localeCompare(String(b.category)) || num(a.sort_order) - num(b.sort_order));
    ok(res, rows);
  } catch (e) { fail(res, e); }
});
app.get('/api/market/heavy-equipment', async (req, res) => { try { ok(res, sortByNum(await db.all('heavy_equipment_suppliers'), 'sort_order')); } catch (e) { fail(res, e); } });
app.get('/api/market/project-owners', async (req, res) => { try { ok(res, sortByNum(await db.all('project_owners'), 'sort_order')); } catch (e) { fail(res, e); } });

// ─── SUPPLIER CRUD ───
app.post('/api/market/manufacturers/global', async (req, res) => {
  try {
    const d = req.body; const so = await db.nextSortOrder('global_manufacturers');
    const r = await db.insert('global_manufacturers', { sort_order: so, brand: d.brand, mill_name: d.mill_name, country: d.country, category: 'global', notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null });
    ok(res, r);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/manufacturers/global/:id', async (req, res) => {
  try { const d = req.body; const r = await db.update('global_manufacturers', 'id', req.params.id, { brand: d.brand, mill_name: d.mill_name, country: d.country, notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null }); ok(res, r); } catch (e) { fail(res, e); }
});
app.delete('/api/market/manufacturers/global/:id', async (req, res) => { try { await db.remove('global_manufacturers', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

app.post('/api/market/manufacturers/china', async (req, res) => {
  try {
    const d = req.body; const so = await db.nextSortOrder('china_manufacturers');
    const r = await db.insert('china_manufacturers', { sort_order: so, brand: d.brand, mill_name: d.mill_name, city_province: d.city_province || null, notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null });
    ok(res, r);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/manufacturers/china/:id', async (req, res) => {
  try { const d = req.body; const r = await db.update('china_manufacturers', 'id', req.params.id, { brand: d.brand, mill_name: d.mill_name, city_province: d.city_province || null, notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null }); ok(res, r); } catch (e) { fail(res, e); }
});
app.delete('/api/market/manufacturers/china/:id', async (req, res) => { try { await db.remove('china_manufacturers', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

app.post('/api/market/trading', async (req, res) => {
  try {
    const d = req.body; const so = await db.nextSortOrder('trading_offices');
    const r = await db.insert('trading_offices', { sort_order: so, company_name: d.company_name, brand: d.brand || null, annual_volume_mt: d.annual_volume_mt || 0, market_share_pct: d.market_share_pct || 0, color_hex: d.color_hex || '#0B3D6B', notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, location: d.location || null });
    ok(res, r);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/trading/:id', async (req, res) => {
  try { const d = req.body; const r = await db.update('trading_offices', 'id', req.params.id, { company_name: d.company_name, brand: d.brand || null, annual_volume_mt: d.annual_volume_mt || 0, market_share_pct: d.market_share_pct || 0, color_hex: d.color_hex || '#0B3D6B', notes: d.notes || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, location: d.location || null }); ok(res, r); } catch (e) { fail(res, e); }
});
app.delete('/api/market/trading/:id', async (req, res) => { try { await db.remove('trading_offices', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

app.post('/api/market/stockists', async (req, res) => {
  try {
    const d = req.body; const so = await db.nextSortOrder('stockists');
    const r = await db.insert('stockists', { sort_order: so, category: d.category, company_name: d.company_name, location: d.location || null, annual_volume_mt: d.annual_volume_mt || 0, size_range: d.size_range || null, remarks: d.remarks || null, api_status: d.api_status || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null });
    ok(res, r);
  } catch (e) { fail(res, e); }
});
app.put('/api/market/stockists/:id', async (req, res) => {
  try { const d = req.body; const r = await db.update('stockists', 'id', req.params.id, { category: d.category, company_name: d.company_name, location: d.location || null, annual_volume_mt: d.annual_volume_mt || 0, size_range: d.size_range || null, remarks: d.remarks || null, api_status: d.api_status || null, contact_name: d.contact_name || null, contact_phone: d.contact_phone || null, website: d.website || null }); ok(res, r); } catch (e) { fail(res, e); }
});
app.delete('/api/market/stockists/:id', async (req, res) => { try { await db.remove('stockists', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

// ═══════════════════ P2: PRODUCT GRADES ═══════════════════
app.get('/api/products', async (req, res) => {
  try {
    const { category } = req.query;
    let rows = await db.all('product_grades');
    if (category) rows = sortByNum(rows.filter((p) => p.category === category), 'sort_order');
    else rows = [...rows].sort((a, b) => String(a.category).localeCompare(String(b.category)) || num(a.sort_order) - num(b.sort_order));
    ok(res, rows);
  } catch (e) { fail(res, e); }
});

// ─── P3: SALES PIPELINE ───────────────────────────────────
app.get('/api/pipeline/summary', async (req, res) => {
  try {
    const rows = await db.all('pipeline_opportunities');
    const q = rows.filter(isQ), lost = rows.filter((r) => r.stage === 'Lost');
    const avgMpct = q.length ? q.reduce((s, r) => s + num(r.margin_pct), 0) / q.length : 0;
    ok(res, {
      active_deals: q.length, lost_deals: lost.length,
      pipeline_revenue: R(q.reduce((s, r) => s + num(r.revenue), 0)), pipeline_margin: R(q.reduce((s, r) => s + num(r.margin), 0)),
      avg_margin_pct: Math.round(avgMpct * 100 * 100) / 100, lost_revenue: R(lost.reduce((s, r) => s + num(r.revenue), 0)),
    });
  } catch (e) { fail(res, e); }
});
app.get('/api/pipeline/by-customer', async (req, res) => {
  try {
    const q = (await db.all('pipeline_opportunities')).filter(isQ);
    const m = new Map();
    for (const r of q) { const k = r.customer; const o = m.get(k) || { customer: k, total_revenue: 0, total_margin: 0 }; o.total_revenue += num(r.revenue); o.total_margin += num(r.margin); m.set(k, o); }
    const out = [...m.values()].map((o) => ({ customer: o.customer, total_revenue: R(o.total_revenue), total_margin: R(o.total_margin) })).sort((a, b) => b.total_revenue - a.total_revenue);
    ok(res, out);
  } catch (e) { fail(res, e); }
});
app.get('/api/pipeline/by-payment', async (req, res) => {
  try {
    const q = (await db.all('pipeline_opportunities')).filter(isQ);
    const m = new Map();
    for (const r of q) { const k = r.payment_term; const o = m.get(k) || { payment_term: k, total_revenue: 0 }; o.total_revenue += num(r.revenue); m.set(k, o); }
    ok(res, [...m.values()].map((o) => ({ payment_term: o.payment_term, total_revenue: R(o.total_revenue) })).sort((a, b) => b.total_revenue - a.total_revenue));
  } catch (e) { fail(res, e); }
});
app.get('/api/pipeline/by-owner', async (req, res) => {
  try {
    const q = (await db.all('pipeline_opportunities')).filter(isQ);
    const m = new Map();
    for (const r of q) { const k = r.sales_owner; const o = m.get(k) || { sales_owner: k, deals: 0, revenue: 0, margin: 0 }; o.deals += 1; o.revenue += num(r.revenue); o.margin += num(r.margin); m.set(k, o); }
    ok(res, [...m.values()].map((o) => ({ sales_owner: o.sales_owner, deals: o.deals, revenue: R(o.revenue), margin: R(o.margin) })).sort((a, b) => b.revenue - a.revenue));
  } catch (e) { fail(res, e); }
});
app.get('/api/pipeline/weighted', async (req, res) => {
  try {
    const q = (await db.all('pipeline_opportunities')).filter(isQ);
    ok(res, { weighted_pipeline: R(q.reduce((s, r) => s + num(r.revenue) * num(r.probability_pct), 0)) });
  } catch (e) { fail(res, e); }
});

app.get('/api/pipeline', async (req, res) => {
  try {
    const { stage, owner, q } = req.query;
    await db.loadMany(['pipeline_opportunities', 'crm_accounts']);
    const [pipe, accounts] = await Promise.all([db.all('pipeline_opportunities'), db.all('crm_accounts')]);
    const actByCompany = new Map(accounts.map((a) => [norm(a.company), a.action]));
    let rows = pipe;
    if (stage) rows = rows.filter((r) => r.stage === stage);
    if (owner) rows = rows.filter((r) => r.sales_owner === owner);
    if (q) { const ql = q.toLowerCase(); rows = rows.filter((r) => norm(r.customer).includes(ql) || norm(r.product).includes(ql) || norm(r.location).includes(ql)); }
    rows = [...rows].sort((a, b) => String(a.opportunity_date).localeCompare(String(b.opportunity_date)));
    ok(res, rows.map((r) => ({ ...r, company_action: actByCompany.has(norm(r.customer)) ? actByCompany.get(norm(r.customer)) : null })));
  } catch (e) { fail(res, e); }
});

function closeDate(d) {
  return d.probability_pct > 0
    ? new Date(new Date(d.opportunity_date).getTime() + 120 * 86400000).toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];
}

app.post('/api/pipeline', requireAuth, async (req, res) => {
  try {
    const d = req.body;
    const r = await db.insert('pipeline_opportunities', {
      opportunity_date: d.opportunity_date, customer: d.customer, location: d.location, product: d.product, volume_kg: d.volume_kg, source: d.source,
      buying_price_kg: d.buying_price_kg, selling_price_kg: d.selling_price_kg, transport: d.transport || 0, financing: d.financing || 0,
      payment_term: d.payment_term, stage: d.stage || 'Quotation', probability_pct: d.probability_pct || 0.6, expected_close_date: closeDate(d), sales_owner: d.sales_owner, notes: d.notes, attachment: d.attachment || null, action: d.action || null,
    });
    ok(res, r);
  } catch (e) { fail(res, e); }
});

app.put('/api/pipeline/:id', requireAuth, async (req, res) => {
  try {
    const d = req.body; const id = parseInt(req.params.id, 10);
    const exists = await db.find('pipeline_opportunities', 'id', id);
    if (!exists) return res.status(404).json({ error: 'Pipeline opportunity not found: ' + id });
    const r = await db.update('pipeline_opportunities', 'id', id, {
      opportunity_date: d.opportunity_date, customer: d.customer, location: d.location, product: d.product, volume_kg: d.volume_kg, source: d.source,
      buying_price_kg: d.buying_price_kg, selling_price_kg: d.selling_price_kg, transport: d.transport || 0, financing: d.financing || 0,
      payment_term: d.payment_term, stage: d.stage, probability_pct: d.probability_pct, expected_close_date: closeDate(d), sales_owner: d.sales_owner, notes: d.notes, attachment: d.attachment || null,
    });
    ok(res, r);
  } catch (e) { console.error('[PUT /pipeline] ERROR:', e.message); fail(res, e); }
});
app.delete('/api/pipeline/:id', requireAuth, async (req, res) => { try { await db.remove('pipeline_opportunities', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

app.patch('/api/pipeline/:id/action', requireAuth, async (req, res) => {
  try {
    const { action } = req.body;
    const allowed = ['Follow Up 0-7 days', 'Follow Up 7-14 days', 'Follow Up 14-28 days', 'Follow Up >30 days', null, ''];
    if (!allowed.includes(action)) return res.status(400).json({ error: 'Invalid action value' });
    const r = await db.update('pipeline_opportunities', 'id', req.params.id, { action: action || null });
    ok(res, r ? { id: r.id, action: r.action } : null);
  } catch (e) { fail(res, e); }
});

// ═══════════════════ P4: CRM ═══════════════════
app.get('/api/crm/accounts', async (req, res) => {
  try {
    const [accounts, contacts, sectors, steps, pipeline, activities] = await Promise.all([
      db.all('crm_accounts'), db.all('crm_contacts'), db.all('crm_sub_sectors'), db.all('crm_next_steps'), db.all('pipeline_opportunities'), db.all('sales_activities'),
    ]);
    const result = sortByNum(accounts, 'sort_order').map((a) => {
      const deals = pipeline.filter((p) => p.customer === a.company);
      const q = deals.filter(isQ);
      const withAction = deals.filter((p) => p.action != null).sort((x, y) => String(y.opportunity_date).localeCompare(String(x.opportunity_date)));
      const acts = activities.filter((s) => s.customer_visited === a.company);
      const lastVisit = acts.reduce((m, s) => (s.activity_date > m ? s.activity_date : m), '');
      return {
        ...a,
        contacts: sortByNum(contacts.filter((c) => num(c.account_id) === num(a.id)), 'sort_order'),
        sub_sectors: sortByNum(sectors.filter((c) => num(c.account_id) === num(a.id)), 'sort_order'),
        next_steps: sortByNum(steps.filter((c) => num(c.account_id) === num(a.id)), 'sort_order'),
        pipeline: {
          total_deals: deals.length, active_deals: q.length, lost_deals: deals.filter((p) => p.stage === 'Lost').length,
          active_revenue: R(q.reduce((s, p) => s + num(p.revenue), 0)), active_margin: R(q.reduce((s, p) => s + num(p.margin), 0)),
          latest_action: withAction[0] ? withAction[0].action : null, latest_action_date: withAction[0] ? withAction[0].opportunity_date : null,
        },
        activity_stats: {
          total_calls: acts.reduce((s, x) => s + num(x.calls_made), 0), total_meetings: acts.reduce((s, x) => s + num(x.meetings), 0),
          total_quotations: acts.reduce((s, x) => s + num(x.quotations_sent), 0), last_visit: lastVisit || null,
        },
      };
    });
    ok(res, result);
  } catch (e) { fail(res, e); }
});

// ═══════════════════ P5: SALES ACTIVITY ═══════════════════
app.get('/api/activities', async (req, res) => {
  try {
    const { from, to, person } = req.query;
    let rows = await db.all('sales_activities');
    rows = rows.filter((r) => {
      const d = String(r.activity_date || '').slice(0, 10);
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (person && r.sales_person !== person) return false;
      return true;
    }).sort((a, b) => String(b.activity_date).localeCompare(String(a.activity_date)));
    ok(res, rows);
  } catch (e) { fail(res, e); }
});

app.post('/api/activities', async (req, res) => {
  try {
    const d = req.body;
    const r = await db.insert('sales_activities', { activity_date: d.activity_date, sales_person: d.sales_person, customer_visited: d.customer_visited, calls_made: d.calls_made || 0, meetings: d.meetings || 0, quotations_sent: d.quotations_sent || 0, new_opportunities: d.new_opportunities || 0, deals_closed: d.deals_closed || 0, notes: d.notes, execution: d.execution || 'Planning' });
    ok(res, r);
  } catch (e) { fail(res, e); }
});

app.put('/api/activities/:id', async (req, res) => {
  try {
    const d = req.body; const id = req.params.id;
    const prev = await db.find('sales_activities', 'id', id);
    if (!prev) return fail(res, new Error('Activity not found'));
    const r = await db.update('sales_activities', 'id', id, {
      activity_date: d.activity_date, sales_person: d.sales_person, customer_visited: d.customer_visited,
      calls_made: d.calls_made || 0, meetings: d.meetings || 0, quotations_sent: d.quotations_sent || 0,
      new_opportunities: d.new_opportunities || 0, deals_closed: d.deals_closed || 0, notes: d.notes,
      execution: d.execution || 'Planning', updated_by: d.updated_by || null,
    });
    ok(res, r);
    // edit history — fire-and-forget
    try {
      const fields = ['activity_date', 'sales_person', 'customer_visited', 'calls_made', 'meetings', 'quotations_sent', 'new_opportunities', 'deals_closed', 'notes', 'execution'];
      const changes = {};
      fields.forEach((f) => { if (String(prev[f] ?? '') !== String(d[f] ?? '')) changes[f] = { from: prev[f], to: d[f] }; });
      await db.insert('activity_edit_history', { activity_id: num(id), edited_by: d.updated_by || null, field_changes: changes, snapshot: r });
    } catch (histErr) { console.warn('[PUT /activities] History insert skipped:', histErr.message); }
  } catch (e) { fail(res, e); }
});

app.get('/api/activities/:id/history', async (req, res) => {
  try {
    let rows = await db.where('activity_edit_history', (r) => num(r.activity_id) === num(req.params.id));
    rows = rows.sort((a, b) => String(b.edited_at).localeCompare(String(a.edited_at))).map((r) => ({ id: r.id, edited_at: r.edited_at, edited_by: r.edited_by, field_changes: r.field_changes }));
    ok(res, rows);
  } catch (e) { fail(res, e); }
});

app.delete('/api/activities/:id', async (req, res) => { try { await db.remove('sales_activities', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

// ═══════════════════ PX: MRO MODEL ═══════════════════
const round4 = (v) => Math.round(num(v) * 1e4) / 1e4;
app.get('/api/mro/summary', async (req, res) => {
  try {
    const rows = await db.all('mro_models');
    ok(res, { entries: rows.length, total_demand_t: Math.round(rows.reduce((s, r) => s + num(r.est_annual_demand_t), 0) * 100) / 100 });
  } catch (e) { fail(res, e); }
});
app.get('/api/mro', async (req, res) => {
  try { const rows = sortByNum(await db.all('mro_models'), 'id').map((r) => ({ ...r, est_annual_demand_t: round4(r.est_annual_demand_t) })); ok(res, rows); } catch (e) { fail(res, e); }
});
app.post('/api/mro', async (req, res) => {
  try {
    const d = req.body;
    const r = await db.insert('mro_models', { customer: d.customer, site: d.site, equipment_type: d.equipment_type, equipment_qty: d.equipment_qty || 0, wear_part: d.wear_part, replacement_cycle_months: d.replacement_cycle_months || 12, plate_weight_kg: d.plate_weight_kg || 0, notes: d.notes });
    ok(res, { ...r, est_annual_demand_t: round4(r.est_annual_demand_t) });
  } catch (e) { fail(res, e); }
});
app.put('/api/mro/:id', async (req, res) => {
  try {
    const d = req.body;
    const r = await db.update('mro_models', 'id', req.params.id, { customer: d.customer, site: d.site, equipment_type: d.equipment_type, equipment_qty: d.equipment_qty, wear_part: d.wear_part, replacement_cycle_months: d.replacement_cycle_months, plate_weight_kg: d.plate_weight_kg, notes: d.notes });
    ok(res, r ? { ...r, est_annual_demand_t: round4(r.est_annual_demand_t) } : null);
  } catch (e) { fail(res, e); }
});
app.delete('/api/mro/:id', async (req, res) => { try { await db.remove('mro_models', 'id', req.params.id); ok(res, { ok: true }); } catch (e) { fail(res, e); } });

// ═══════════════════ CRM ACCOUNTS write ═══════════════════
app.post('/api/crm/accounts', async (req, res) => {
  try {
    const d = req.body;
    const so = await db.nextSortOrder('crm_accounts');
    const acct = await db.insert('crm_accounts', { sort_order: so, company: d.company, idea: d.idea || null, subsector: d.subsector || null, synthesis: d.synthesis || null, nextstep: d.nextstep || null, status: d.status || 'On-going 1 Inquiry', owner: d.owner || 'Jordan' });
    const accountId = acct.id;
    if (Array.isArray(d.contacts)) {
      for (let i = 0; i < d.contacts.length; i++) {
        const c = d.contacts[i];
        if (!c.name && !c.phone && !c.email) continue;
        await db.insert('crm_contacts', { account_id: accountId, sort_order: i + 1, name: c.name || null, email: c.email || null, phone: c.phone || null, role: c.role || null });
      }
    }
    if (d.subsector) await db.insert('crm_sub_sectors', { account_id: accountId, sort_order: 1, sector_name: d.subsector, product_interest: d.idea || null });
    if (d.nextstep) await db.insert('crm_next_steps', { account_id: accountId, sort_order: 1, step_text: d.nextstep });
    ok(res, acct);
  } catch (e) { fail(res, e); }
});

app.put('/api/crm/accounts/:id', async (req, res) => {
  try {
    const d = req.body; const id = req.params.id;
    const r = await db.update('crm_accounts', 'id', id, { company: d.company || null, idea: d.idea || null, subsector: d.subsector || null, synthesis: d.synthesis || null, nextstep: d.nextstep || null, status: d.status || null, owner: d.owner || null });
    if (!r) return fail(res, new Error('Account not found'));
    if (Array.isArray(d.contacts)) {
      await db.removeWhere('crm_contacts', (c) => num(c.account_id) === num(id));
      for (let i = 0; i < d.contacts.length; i++) {
        const c = d.contacts[i];
        if (!c.name && !c.phone && !c.email) continue;
        await db.insert('crm_contacts', { account_id: num(id), sort_order: i + 1, name: c.name || null, email: c.email || null, phone: c.phone || null, role: c.role || null });
      }
    }
    if (d.nextstep !== undefined) {
      await db.removeWhere('crm_next_steps', (c) => num(c.account_id) === num(id));
      if (d.nextstep) await db.insert('crm_next_steps', { account_id: num(id), sort_order: 1, step_text: d.nextstep });
    }
    if (d.subsector !== undefined) {
      await db.removeWhere('crm_sub_sectors', (c) => num(c.account_id) === num(id));
      if (d.subsector) await db.insert('crm_sub_sectors', { account_id: num(id), sort_order: 1, sector_name: d.subsector, product_interest: d.idea || null });
    }
    ok(res, r);
  } catch (e) { fail(res, e); }
});

app.delete('/api/crm/accounts/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await db.remove('crm_accounts', 'id', id);
    // cascade
    await db.removeWhere('crm_contacts', (c) => num(c.account_id) === num(id));
    await db.removeWhere('crm_sub_sectors', (c) => num(c.account_id) === num(id));
    await db.removeWhere('crm_next_steps', (c) => num(c.account_id) === num(id));
    ok(res, { ok: true });
  } catch (e) { fail(res, e); }
});

app.patch('/api/crm/accounts/:id/action', async (req, res) => {
  try {
    const { action } = req.body;
    const allowed = ['Follow Up 0-7 days', 'Follow Up 7-14 days', 'Follow Up 14-28 days', 'Follow Up >30 days', null, ''];
    if (!allowed.includes(action)) return res.status(400).json({ error: 'Invalid action value' });
    const r = await db.update('crm_accounts', 'id', req.params.id, { action: action || null });
    ok(res, r ? { id: r.id, company: r.company, action: r.action } : null);
  } catch (e) { fail(res, e); }
});

// ─── unmatched API mutations ───
app.use((req, res, next) => {
  if (['PUT', 'POST', 'DELETE', 'PATCH'].includes(req.method)) {
    process.stderr.write(`[UNMATCHED] ${req.method} ${req.originalUrl}\n`);
    return res.status(404).json({ error: 'Route not found: ' + req.method + ' ' + req.originalUrl });
  }
  next();
});

// ─── SPA fallback ───
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// ─── STARTUP ───
db.init()
  .then(() => console.log('[sheetsdb] connected to Google Sheet'))
  .catch((e) => console.error('[sheetsdb] INIT FAILED — pastikan Sheet di-share ke service account:', e.message))
  .finally(() => app.listen(port, () => console.log(`CRM (Sheets backend) listening on :${port}`)));
