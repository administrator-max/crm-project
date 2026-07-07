# CLAUDE.md — Gunung Prisma CRM Dashboard

> ⚠️ Catatan: file `CLAUDE.md` di folder parent (`C:\Users\arjuna.putranto\Downloads\CLAUDE.md`)
> menjelaskan sistem **multi-agent (Drive/Sheet/DocuSign)** yang **TIDAK ADA hubungannya**
> dengan project ini. Abaikan instruksi itu saat bekerja di `crm_project`. File inilah
> sumber kebenaran untuk repo ini.

---

## APA INI

Aplikasi web **CRM Intelligence Dashboard** untuk Gunung Prisma (sektor wear-resistant
steel plate / WRP). Single-page app + REST API.

- **Backend**: Node.js + Express (`server.js`).
- **Database**: **Google Sheets** (spreadsheet `1h0XsXsOH7kFhEKNVL4YCBJsdqd-wLDpigOhq0KrEtIQ`)
  via Data Access Layer `db/sheetsdb.js` + skema `db/sheetSchema.js`. (Sejak 2026-07-07 —
  re-platform dari PostgreSQL/Neon. Lihat `logs/2026-07-07_log.md`.)
- **Frontend**: static SPA di `public/` (vanilla JS, tanpa framework/bundler)
- **Deploy**: `Procfile` → `web: node server.js` (Heroku-style / Railway)

> ⚠️ **Backend sekarang = Google Sheets, bukan Postgres.** Kode Postgres lama disimpan di
> `server_pg.js.backup` (rollback: `cp server_pg.js.backup server.js`). Neon masih ada tapi
> hanya sumber untuk script migrasi data. Sheet **wajib** di-share (Editor) ke service account
> `crm-project-bot@eagle1-492706.iam.gserviceaccount.com`.
>
> **Aturan Sheets (WAJIB):** jangan pernah menulis kolom generated (`cogs`, `revenue`, `margin`,
> `margin_pct`, `total_ow_mt`, `est_wrp_volume_mt`, `est_annual_demand_t`) — diisi formula per-baris
> oleh Sheet. Skema kanonik = `db/sheetSchema.js` (urutan kolom mirror Postgres). Tambah/ubah kolom →
> update `db/sheetSchema.js` lalu `npm run setup-sheet`.

---

## STRUKTUR FILE

```
crm_project/
├── server.js              # SELURUH backend: auth, routes, Excel export, auto-migration
├── check_server.js        # Smoke test: cek route penting ada di server.js
├── package.json           # scripts: start, dev, seed, setup, fix
├── Procfile               # web: node server.js
├── .env                   # kredensial (PGHOST/PGDATABASE/PGUSER/PGPASSWORD, PORT) — JANGAN commit
├── .sessions.json         # session token store (persist saat restart) — JANGAN commit
├── server_pg.js.backup    # backend Postgres LAMA (rollback point) — JANGAN diedit
├── db/
│   ├── sheetSchema.js     # ⭐ SUMBER KEBENARAN skema Sheet (kolom + formula generated)
│   ├── sheetsdb.js        # ⭐ Data Access Layer Google Sheets (dipakai server.js)
│   ├── schema.sql         # DDL Postgres LAMA (historis; skema kini di sheetSchema.js)
│   ├── seed.js, migrate*.js  # tooling Postgres LAMA (untuk migrasi data saja)
├── scripts/
│   ├── setup_sheet_db.js  # buat/refresh struktur tab Sheet (npm run setup-sheet)
│   └── migrate_data_to_sheet.js  # salin data Neon → Sheet (read-only ke Neon)
└── public/
    ├── index.html         # SPA shell + 6 tab halaman
    ├── login.html         # halaman login
    ├── css/styles.css
    └── js/app.js          # SELURUH logika frontend (~103KB)
```

---

## HALAMAN / MODUL (6 tab di `index.html`)

| Tab | ID | Nama | Tabel utama |
|---|---|---|---|
| 🗺️ | p1 | Market Blueprint | global_manufacturers, china_manufacturers, trading_offices, stockists, heavy_equipment_suppliers, project_owners |
| 🔩 | p2 | Product Grade | product_grades |
| 📊 | p3 | Sales Pipeline | pipeline_opportunities |
| 🤝 | p4 | Customer List (CRM) | crm_accounts, crm_contacts, crm_sub_sectors, crm_next_steps |
| 🏭 | px | Supplier List | (subset Market Blueprint) |
| 📋 | p5 | Sales Activity | sales_activities, activity_edit_history |

---

## ARSITEKTUR BACKEND (`server.js`)

> **Data layer:** semua route memanggil `db` dari `db/sheetsdb.js` (BUKAN `pool.query`).
> `sheetsdb` = cache per-tab + invalidasi saat tulis (realtime), `loadMany()` batchGet multi-tab
> (hemat kuota 60 read/min/user), retry backoff pada 429/5xx, CRUD sadar kolom generated (formula
> per-baris), id serial via tab `_meta`. Agregasi (pipeline summary, crm accounts, market overview)
> dihitung di JS dari `db.all(table)` — tabel kecil (ratusan baris). Skema/urutan kolom kanonik =
> `db/sheetSchema.js`. `startup` memanggil `db.init()` (auth service account), server tetap listen
> walau init gagal (cek log). **Tidak ada lagi `ensureSchema()`/auto-migration** — struktur Sheet
> dikelola `npm run setup-sheet`.

Urutan dalam file:
1. **Users** — sumber kebenaran = tabel DB `app_users` (email, password, name, display, role).
   `SEED_USERS` (hardcoded di `server.js`) hanya dipakai **sekali** untuk mengisi tabel saat
   masih kosong (lihat `ensureSchema()`). Password plaintext, tanpa hashing. Login membaca DB
   (fallback ke `SEED_USERS` bila DB error). Role: `admin` / `user` / `observer`.
   Tambah/hapus user dilakukan lewat **UI admin** (tombol ⚙️ di header) → endpoint `/api/users`.
2. **Session** — token random hex, disimpan ke `.sessions.json`. `requireAuth` cek
   `Authorization: Bearer <token>`. `requireAdmin` tambahan: hanya role `admin`.
   Guard global menolak semua operasi tulis untuk role `observer` (read-only).
3. **auditLog()** — fire-and-forget insert ke tabel `audit_log` (non-fatal jika tabel belum ada).
4. **Middleware** — JSON parser, no-cache header untuk `/api`, request logger ke stderr.
5. **Routes** (prefix `/api`): auth, audit-log, export, debug, health/version/db-status, market (P1 + CRUD), products (P2), pipeline (P3), crm (P4), activities (P5), mro (PX).
6. **makeExcel()** — generator XLSX **dari nol** (zlib + manual ZIP, tanpa library). Dipakai endpoint export.
7. **Catch unmatched** → 404 JSON untuk mutasi; SPA fallback `*` → `index.html`.
8. **ensureSchema()** — auto-migration saat startup (`ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS`). Server tetap jalan walau migration gagal.

### Pola penting
- **Generated columns** di Postgres: `cogs`, `revenue`, `margin`, `margin_pct` (pipeline), `total_ow_mt`/`est_wrp_volume_mt` (heavy equipment), `est_annual_demand_t` (mro). **Jangan** coba INSERT/UPDATE kolom ini.
- **Stage aktif = `'Quotation'`** — hampir semua agregasi pipeline filter `WHERE stage='Quotation'`.
- **Kolom `action`** (pipeline & crm_accounts) diupdate **terpisah** via `PATCH .../action`, bukan lewat PUT utama. Nilai dibatasi enum Follow Up.
- **Route spesifik sebelum generic**: sub-route `/api/pipeline/summary` dll. harus dideklarasi sebelum `GET /api/pipeline`.
- **Fallback kolom**: beberapa route (activities) punya try/catch + SAVEPOINT untuk DB yang belum migrate kolom `execution`/`updated_at`/`updated_by`.

---

## DATABASE

- Skema kanonik: `db/schema.sql`. Perubahan skema **harus** ditambahkan di situ DAN di `ensureSchema()` (`server.js`) agar idempotent saat deploy.
- **seed_tables** (wajib ada data, diisi `seed.js`): global_manufacturers, china_manufacturers, trading_offices, stockists, heavy_equipment_suppliers, project_owners, product_grades, pipeline_opportunities, crm_accounts, crm_contacts.
- **user_tables** (mulai kosong, diisi user runtime): sales_activities, mro_models.

### Setup / perintah
```bash
npm install
npm run setup     # migrate.js + seed.js
npm run dev       # nodemon
npm start         # node server.js
npm run seed      # re-seed
npm run fix       # migrate_fix.js
node check_server.js   # smoke test struktur server.js
```

---

## ENVIRONMENT

Dibaca dari `.env` (via dotenv). **Tidak ada hardcode kredensial.**

**Server (backend Sheets):**

| Var | Fungsi |
|---|---|
| `SHEET_ID` | ID spreadsheet (default sudah di kode) |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | **isi** JSON service account (untuk Heroku/Vercel) — ATAU |
| `SHEET_SA_JSON` / `GOOGLE_APPLICATION_CREDENTIALS` | **path** file JSON (lokal/dev) |
| `SHEET_CACHE_TTL_MS` | TTL cache baca (default 3000; kecilkan → lebih realtime, lebih banyak call) |
| `PORT` | port HTTP (default 3000) |

**Hanya untuk script migrasi data** (`scripts/migrate_data_to_sheet.js`, read-only ke Neon):
`PGHOST` `PGDATABASE` `PGUSER` `PGPASSWORD`.

⚠️ User login app disimpan di tab Sheet `app_users` (di-seed dari data lama; fallback `SEED_USERS`
di `server.js` bila Sheet error). Dikelola via UI admin (⚙️). Password masih plaintext.

---

## ATURAN KERJA (WAJIB DIIKUTI)

### 1. Logging setiap update
**Setiap kali melakukan update / perubahan pada project ini, WAJIB membuat file log.**

- Lokasi: `logs/`
- Format nama: `{YYYY-MM-DD}_log.md` (contoh: `2026-06-18_log.md`)
- Satu file per tanggal. Jika file tanggal tsb sudah ada → **tambahkan entry baru di bawah**, jangan timpa.
- Setiap entry minimal berisi:
  ```markdown
  ## [HH:MM] Judul singkat perubahan

  **Konteks/Alasan:** kenapa perubahan dilakukan
  **File diubah:**
  - path/file — ringkasan perubahan
  **Detail:** penjelasan teknis
  **Verifikasi:** cara cek / hasil test (mis. `node check_server.js`, restart, dll.)
  ```
- Buat entry **setelah** perubahan selesai dan terverifikasi, bukan sebelum.
- Berlaku untuk: perubahan kode, skema DB, config, dependency, dan dokumentasi non-trivial.
- Tidak perlu log untuk: membaca file, menjawab pertanyaan, atau eksplorasi tanpa mengubah apa pun.

### 2. Prinsip umum
- Skema DB berubah → update `db/schema.sql` **dan** `ensureSchema()` di `server.js`.
- Jangan tulis ke generated column.
- Jangan commit `.env` / `.sessions.json` (sudah di `.gitignore`).
- Tambah route mutasi → pastikan pakai `requireAuth` jika perlu proteksi, dan letakkan route spesifik sebelum generic.
- Setelah ubah `server.js`, jalankan `node check_server.js` sebagai sanity check.
- Jangan hapus endpoint `/api/debug/*` tanpa konfirmasi (dipakai troubleshooting).
