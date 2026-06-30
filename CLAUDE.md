# CLAUDE.md — Gunung Prisma CRM Dashboard

> ⚠️ Catatan: file `CLAUDE.md` di folder parent (`C:\Users\arjuna.putranto\Downloads\CLAUDE.md`)
> menjelaskan sistem **multi-agent (Drive/Sheet/DocuSign)** yang **TIDAK ADA hubungannya**
> dengan project ini. Abaikan instruksi itu saat bekerja di `crm_project`. File inilah
> sumber kebenaran untuk repo ini.

---

## APA INI

Aplikasi web **CRM Intelligence Dashboard** untuk Gunung Prisma (sektor wear-resistant
steel plate / WRP). Single-page app + REST API + PostgreSQL (Neon, ap-southeast-1).

- **Backend**: Node.js + Express (`server.js`, satu file, ~1300 baris)
- **Database**: PostgreSQL via `pg` Pool (Neon, SSL)
- **Frontend**: static SPA di `public/` (vanilla JS, tanpa framework/bundler)
- **Deploy**: `Procfile` → `web: node server.js` (Heroku-style / Railway)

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
├── db/
│   ├── schema.sql         # DDL lengkap semua tabel (sumber kebenaran skema)
│   ├── seed.js            # isi data awal tabel seed (npm run seed)
│   ├── migrate.js         # migration dasar
│   ├── migrate_fix.js     # perbaikan skema (npm run fix)
│   ├── migrate_*.js       # migration tambahan (auth, attachment, crm_columns, supplier_list)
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

Dibaca dari `.env` (via dotenv). **Tidak ada hardcode kredensial DB.**

| Var | Fungsi |
|---|---|
| `PGHOST` `PGDATABASE` `PGUSER` `PGPASSWORD` | koneksi Neon Postgres (port 5432, SSL) |
| `PORT` | port HTTP (default 3000) |

⚠️ User login app disimpan di tabel DB `app_users` (di-seed sekali dari `SEED_USERS` di
`server.js`). Dikelola via UI admin (⚙️). Bukan di env. Password masih plaintext.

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
