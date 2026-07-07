# Design — Google Sheets sebagai Database CRM (persiapan re-platform)

**Tanggal:** 2026-07-07
**Status:** Approved (design), persiapan struktur — belum re-platform app
**Target Sheet:** `1h0XsXsOH7kFhEKNVL4YCBJsdqd-wLDpigOhq0KrEtIQ`
**Service account:** `crm-project-bot@eagle1-492706.iam.gserviceaccount.com` (project `eagle1-492706`)

---

## Tujuan

Menyiapkan **struktur** Google Sheet yang akan menjadi database live saat aplikasi CRM di-re-platform
dari PostgreSQL (Neon) ke Google Sheets. Ini **bukan** migrasi data dan **bukan** mengubah `server.js`.
Deliverable: satu spreadsheet dengan semua tab, header, generated-column formula, tab sequence, dan tab
summary — siap dipetakan 1:1 oleh app nanti.

Prinsip: bentuk schema di Sheet dibuat semirip mungkin dengan Postgres agar perilaku (dan performa yang
bisa dicapai Sheets) sedekat mungkin.

## Non-Goals

- Tidak menyalin data existing dari Neon (itu langkah terpisah).
- Tidak mengubah `server.js` / frontend (re-platform menyusul).
- Tidak menghapus atau menyentuh Postgres.

---

## Realita performa (penting)

Bottleneck app berbasis Sheets = **latency API Google Sheets (~100–400ms/call) + kuota (~60 read + 60
write / menit / user)** — bukan kecepatan recalc formula. Sheets akan selalu lebih lambat per-operasi
dibanding Neon. Keputusan schema di bawah meminimalkan jumlah call dan meniru fitur Postgres, bukan
menjanjikan paritas kecepatan absolut.

---

## Struktur Spreadsheet

### 1. Tab data (17) — 1 tab per tabel

Satu tab per tabel DB. **Row 1 = nama kolom persis urutan schema** supaya app memetakan `row[header]` 1:1.
Header row di-freeze + bold.

| Tab | Kolom (urut schema) |
|---|---|
| `global_manufacturers` | id, sort_order, brand, mill_name, country, category, created_at |
| `china_manufacturers` | id, sort_order, brand, mill_name, city_province, created_at |
| `trading_offices` | id, sort_order, company_name, brand, annual_volume_mt, market_share_pct, color_hex, created_at |
| `stockists` | id, sort_order, category, company_name, location, annual_volume_mt, size_range, remarks, api_status, created_at |
| `heavy_equipment_suppliers` | id, sort_order, company_name, brand, common_size, type_of_vehicle, est_units_sold, ow_per_unit_mt, **total_ow_mt**, **est_wrp_volume_mt**, created_at |
| `project_owners` | id, sort_order, sort_order_label, company_name, commodity, site_mine, common_size, application_notes, created_at |
| `product_grades` | id, sort_order, grade_code, technology, category, available_brands, function_desc, created_at |
| `pipeline_opportunities` | id, opportunity_date, customer, location, product, volume_kg, source, buying_price_kg, selling_price_kg, **cogs**, **revenue**, transport, financing, **margin**, **margin_pct**, payment_term, stage, probability_pct, expected_close_date, sales_owner, notes, attachment, action, created_at, updated_at |
| `crm_accounts` | id, sort_order, company, idea, subsector, synthesis, nextstep, status, owner, action, created_at, updated_at |
| `crm_contacts` | id, account_id, sort_order, name, email, phone, role, created_at |
| `crm_sub_sectors` | id, account_id, sort_order, sector_name, product_interest, created_at |
| `crm_next_steps` | id, account_id, sort_order, step_text, created_at |
| `sales_activities` | id, activity_date, sales_person, customer_visited, calls_made, meetings, quotations_sent, new_opportunities, deals_closed, notes, created_at |
| `mro_models` | id, customer, site, equipment_type, equipment_qty, wear_part, replacement_cycle_months, plate_weight_kg, **est_annual_demand_t**, notes, created_at, updated_at |
| `app_users` | email, password, name, display, role, created_at |
| `audit_log` | id, username, user_name, action, detail, logged_at |
| `activity_edit_history` | id, activity_id, edited_at, edited_by, field_changes, snapshot |

**Kolom bold = generated.** Tidak ditulis app; diisi `ARRAYFORMULA` (lihat §2).

### 2. Generated columns → `ARRAYFORMULA` hidup

**Pola:** header kolom generated tetap teks biasa di row 1. Di **row 2** kolom itu diletakkan satu
`ARRAYFORMULA` yang mereferensi seluruh kolom sumber (`F2:F`, dst) sehingga hasilnya *spill* ke bawah dan
auto-extend setiap kali app meng-`append` baris baru — tanpa perlu menulis ulang formula per baris. Sel
generated pada baris kosong menghasilkan `""` (via `IF(sumber="";"")`). App **tidak menulis** sel ini;
karena kolom generated ada di tengah urutan kolom, app menulis per-range (bukan seluruh row) dan melewati
kolom generated. Contoh (huruf kolom mengikuti urutan header final di §1):

```
total_ow_mt (heavy_equipment_suppliers):
  row2: =ARRAYFORMULA(IF(G2:G="";"";G2:G*H2:H))        // est_units_sold*ow_per_unit_mt
est_wrp_volume_mt:
  row2: =ARRAYFORMULA(IF(G2:G="";"";G2:G*H2:H*0.08))

pipeline_opportunities:
  cogs    row2: =ARRAYFORMULA(IF(F2:F="";"";F2:F*H2:H))              // volume_kg*buying_price_kg
  revenue row2: =ARRAYFORMULA(IF(F2:F="";"";F2:F*I2:I))              // volume_kg*selling_price_kg
  margin  row2: =ARRAYFORMULA(IF(F2:F="";"";F2:F*I2:I - F2:F*H2:H - L2:L - M2:M))  // rev-cogs-transport-financing
  margin_pct row2: =ARRAYFORMULA(IF((F2:F*I2:I)>0;(F2:F*I2:I - F2:F*H2:H - L2:L - M2:M)/(F2:F*I2:I);0))

mro_models:
  est_annual_demand_t row2: =ARRAYFORMULA(IF(H2:H>0;(E2:E*I2:I*(12/H2:H))/1000;0))  // qty*plate_kg*(12/cycle)/1000
```

Kolom huruf dihitung dari urutan header final (script yang menentukan, bukan hardcode manual — lihat
Implementasi). App **tidak boleh** menulis sel generated (sama seperti aturan Postgres existing).

Catatan real-time: setelah `append`, respons API tidak mengembalikan nilai formula; jika app butuh nilai
generated segera, lakukan 1 read tambahan (`valueRenderOption=UNFORMATTED_VALUE`).

### 3. Tab `_meta` — emulasi SERIAL

Kolom: `table_name | next_id`. Satu baris per tabel ber-`id` serial. App membaca+increment sel ini saat
insert (mirip `nextval`), jadi tidak perlu scan seluruh kolom id untuk cari max. Seed `next_id=1`
(atau = max id existing + 1 saat data dimigrasi nanti).

### 4. Tab `_summary_pipeline` — emulasi index+agregat

Precompute yang dipakai `/api/pipeline/summary` memakai formula (`SUMIFS`/`QUERY`) atas
`pipeline_opportunities` yang difilter `stage='Quotation'`: total revenue, total cogs, total margin,
count, avg margin_pct, breakdown per sales_owner. App baca range kecil ini alih-alih menarik semua baris
lalu menjumlah di JS. Recalc ditangani Sheets.

---

## Prasyarat & Implementasi

- **Sharing:** Sheet harus di-share (Editor) ke `crm-project-bot@eagle1-492706.iam.gserviceaccount.com`.
  Tanpa ini API menolak. Diverifikasi di awal script.
- **Dependency:** `googleapis` (devDependency; hanya untuk script setup, tidak masuk runtime app).
- **Script:** `scripts/setup_sheet_db.js` — idempotent:
  1. Auth service account (JSON via path env `SHEET_SA_JSON`, default ke path yang diberikan).
  2. Baca metadata spreadsheet; buat tab yang belum ada (skip yang sudah ada — tidak menimpa data).
  3. Tulis header row tiap tab (dari definisi kolom terpusat di script).
  4. Hitung huruf kolom generated dari urutan header, tulis `ARRAYFORMULA` di row 2.
  5. Buat `_meta` (seed next_id=1) & `_summary_pipeline`.
  6. Freeze + bold row 1; set number/date format kolom numeric/tanggal.
  7. Print ringkasan: tab dibuat, tab dilewati.
- **Sumber kebenaran kolom** = definisi di script (dicocokkan dengan `db/schema.sql`). Jika schema berubah,
  update script lalu jalankan ulang (aman, idempotent).

## Verifikasi

- Jalankan script → semua 17 + `_meta` + `_summary_pipeline` tab ada.
- Buka Sheet: header benar, formula generated menghitung saat baris uji diisi manual, `_summary` bereaksi.
- Jalankan ulang script → "skipped (already exists)" untuk semua, tidak ada duplikasi/overwrite.

## Risiko

- Generated `ARRAYFORMULA` bisa ketimpa kalau app menulis seluruh row termasuk kolom generated — mitigasi:
  app harus skip kolom generated (aturan sama dengan Postgres, sudah didokumentasikan di CLAUDE.md).
- Kuota Sheets API bisa jadi bottleneck saat re-platform — di luar scope ini; ditangani dgn batch + cache.
- Sheet belum di-share ke service account → script gagal auth; ditangani dgn pesan error jelas.
