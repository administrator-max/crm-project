// db/sheetSchema.js — SATU SUMBER KEBENARAN struktur Google Sheet (mirror skema Neon Postgres).
// Dipakai oleh: scripts/setup_sheet_db.js, scripts/migrate_data_to_sheet.js, db/sheetsdb.js (server).
//
// Urutan kolom = urutan ordinal aktual di Postgres (information_schema) per 2026-07-07.
// Kolom generated TIDAK ditulis sebagai data — diisi FORMULA PER-BARIS (bukan ARRAYFORMULA)
// supaya aman untuk insert/update/delete baris (tidak bentrok dengan spill array).

'use strict';

// index 0-based → huruf kolom A1 (0→A, 25→Z, 26→AA)
function colLetter(i) {
  let s = '';
  i += 1;
  while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

// Definisi tabel. `cols` = urutan header. `gen` = { colName: (row, C) => formulaString }
//   row = nomor baris sheet (mis. 5); C(name) = huruf kolom sumber (mis. 'F').
// `jsonb` = kolom yang disimpan sebagai JSON string (di-parse saat baca).
// `serial` = true bila punya kolom id auto-increment (dilacak di tab _meta).
const TABLES = {
  global_manufacturers: {
    cols: ['id', 'sort_order', 'brand', 'mill_name', 'country', 'category', 'created_at', 'notes', 'contact_name', 'contact_phone', 'website'],
    gen: {}, serial: true,
  },
  china_manufacturers: {
    cols: ['id', 'sort_order', 'brand', 'mill_name', 'city_province', 'created_at', 'notes', 'contact_name', 'contact_phone', 'website'],
    gen: {}, serial: true,
  },
  trading_offices: {
    cols: ['id', 'sort_order', 'company_name', 'brand', 'annual_volume_mt', 'market_share_pct', 'color_hex', 'created_at', 'notes', 'contact_name', 'contact_phone', 'location'],
    gen: {}, serial: true,
  },
  stockists: {
    cols: ['id', 'sort_order', 'category', 'company_name', 'location', 'annual_volume_mt', 'size_range', 'remarks', 'api_status', 'created_at', 'contact_name', 'contact_phone', 'website'],
    gen: {}, serial: true,
  },
  heavy_equipment_suppliers: {
    cols: ['id', 'sort_order', 'company_name', 'brand', 'common_size', 'type_of_vehicle', 'est_units_sold', 'ow_per_unit_mt', 'total_ow_mt', 'est_wrp_volume_mt', 'created_at'],
    gen: {
      total_ow_mt: (r, C) => `=IF(${C('est_units_sold')}${r}="","",${C('est_units_sold')}${r}*${C('ow_per_unit_mt')}${r})`,
      est_wrp_volume_mt: (r, C) => `=IF(${C('est_units_sold')}${r}="","",${C('est_units_sold')}${r}*${C('ow_per_unit_mt')}${r}*0.08)`,
    },
    serial: true,
  },
  project_owners: {
    cols: ['id', 'sort_order', 'company_name', 'commodity', 'site_mine', 'common_size', 'application_notes', 'created_at', 'sort_order_label'],
    gen: {}, serial: true,
  },
  product_grades: {
    cols: ['id', 'sort_order', 'grade_code', 'technology', 'category', 'available_brands', 'function_desc', 'created_at'],
    gen: {}, serial: true,
  },
  pipeline_opportunities: {
    cols: ['id', 'opportunity_date', 'customer', 'location', 'product', 'volume_kg', 'source', 'buying_price_kg', 'selling_price_kg', 'cogs', 'revenue', 'transport', 'financing', 'margin', 'margin_pct', 'payment_term', 'stage', 'probability_pct', 'expected_close_date', 'sales_owner', 'notes', 'created_at', 'updated_at', 'attachment', 'action'],
    gen: {
      cogs: (r, C) => `=IF(${C('volume_kg')}${r}="","",${C('volume_kg')}${r}*${C('buying_price_kg')}${r})`,
      revenue: (r, C) => `=IF(${C('volume_kg')}${r}="","",${C('volume_kg')}${r}*${C('selling_price_kg')}${r})`,
      margin: (r, C) => `=IF(${C('volume_kg')}${r}="","",${C('volume_kg')}${r}*${C('selling_price_kg')}${r}-${C('volume_kg')}${r}*${C('buying_price_kg')}${r}-N(${C('transport')}${r})-N(${C('financing')}${r}))`,
      margin_pct: (r, C) => `=IF(${C('volume_kg')}${r}*${C('selling_price_kg')}${r}>0,(${C('volume_kg')}${r}*${C('selling_price_kg')}${r}-${C('volume_kg')}${r}*${C('buying_price_kg')}${r}-N(${C('transport')}${r})-N(${C('financing')}${r}))/(${C('volume_kg')}${r}*${C('selling_price_kg')}${r}),0)`,
    },
    serial: true,
  },
  crm_accounts: {
    cols: ['id', 'sort_order', 'company', 'idea', 'synthesis', 'status', 'owner', 'created_at', 'updated_at', 'subsector', 'nextstep', 'action'],
    gen: {}, serial: true,
  },
  crm_contacts: {
    cols: ['id', 'account_id', 'sort_order', 'name', 'email', 'phone', 'role', 'created_at'],
    gen: {}, serial: true,
  },
  crm_sub_sectors: {
    cols: ['id', 'account_id', 'sort_order', 'sector_name', 'product_interest', 'created_at'],
    gen: {}, serial: true,
  },
  crm_next_steps: {
    cols: ['id', 'account_id', 'sort_order', 'step_text', 'created_at'],
    gen: {}, serial: true,
  },
  sales_activities: {
    cols: ['id', 'activity_date', 'sales_person', 'customer_visited', 'calls_made', 'meetings', 'quotations_sent', 'new_opportunities', 'deals_closed', 'notes', 'created_at', 'execution', 'updated_at', 'updated_by'],
    gen: {}, serial: true,
  },
  mro_models: {
    cols: ['id', 'customer', 'site', 'equipment_type', 'equipment_qty', 'wear_part', 'replacement_cycle_months', 'plate_weight_kg', 'est_annual_demand_t', 'notes', 'created_at', 'updated_at'],
    gen: {
      est_annual_demand_t: (r, C) => `=IF(N(${C('replacement_cycle_months')}${r})>0,(N(${C('equipment_qty')}${r})*N(${C('plate_weight_kg')}${r})*(12/${C('replacement_cycle_months')}${r}))/1000,0)`,
    },
    serial: true,
  },
  app_users: {
    cols: ['email', 'password', 'name', 'display', 'role', 'created_at'],
    gen: {}, serial: false,
  },
  audit_log: {
    cols: ['id', 'username', 'user_name', 'action', 'detail', 'logged_at'],
    gen: {}, serial: true, jsonb: ['detail'],
  },
  activity_edit_history: {
    cols: ['id', 'activity_id', 'edited_at', 'edited_by', 'field_changes', 'snapshot'],
    gen: {}, serial: true, jsonb: ['field_changes', 'snapshot'],
  },
};

const META_TAB = '_meta';
const SUMMARY_TAB = '_summary_pipeline';

// nama semua tab data dalam urutan tetap
const DATA_TABS = Object.keys(TABLES);

// helper: bangun objek {colName: 'HURUF'} untuk satu tabel
function letterMap(table) {
  const m = {};
  TABLES[table].cols.forEach((c, i) => { m[c] = colLetter(i); });
  return m;
}

module.exports = { TABLES, DATA_TABS, META_TAB, SUMMARY_TAB, colLetter, letterMap };
