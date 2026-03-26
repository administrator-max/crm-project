-- ============================================================
-- Gunung Prisma CRM Dashboard — PostgreSQL Schema
-- Neon DB (ap-southeast-1)
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- P1: MARKET BLUEPRINT
-- ============================================================

CREATE TABLE IF NOT EXISTS global_manufacturers (
  id           SERIAL PRIMARY KEY,
  sort_order   INT NOT NULL,
  brand        VARCHAR(100) NOT NULL,
  mill_name    VARCHAR(150) NOT NULL,
  country      VARCHAR(100) NOT NULL,
  category     VARCHAR(20) DEFAULT 'global' CHECK (category IN ('global','china')),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS china_manufacturers (
  id           SERIAL PRIMARY KEY,
  sort_order   INT NOT NULL,
  brand        VARCHAR(100) NOT NULL,
  mill_name    VARCHAR(200) NOT NULL,
  city_province VARCHAR(150),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trading_offices (
  id             SERIAL PRIMARY KEY,
  sort_order     INT NOT NULL,
  company_name   VARCHAR(200) NOT NULL,
  brand          VARCHAR(200),
  annual_volume_mt NUMERIC(10,3) NOT NULL DEFAULT 0,
  market_share_pct NUMERIC(6,4),
  color_hex      VARCHAR(10),
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stockists (
  id            SERIAL PRIMARY KEY,
  sort_order    INT NOT NULL,
  category      VARCHAR(20) NOT NULL CHECK (category IN ('OEM','Fabricator','Distributor')),
  company_name  VARCHAR(200) NOT NULL,
  location      VARCHAR(200),
  annual_volume_mt INT NOT NULL DEFAULT 0,
  size_range    VARCHAR(100),
  remarks       TEXT,
  api_status    VARCHAR(10) CHECK (api_status IN ('API-P','API-U',NULL)),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS heavy_equipment_suppliers (
  id                 SERIAL PRIMARY KEY,
  sort_order         INT NOT NULL,
  company_name       VARCHAR(200) NOT NULL,
  brand              VARCHAR(200),
  common_size        TEXT,
  type_of_vehicle    TEXT,
  est_units_sold     INT NOT NULL DEFAULT 0,
  ow_per_unit_mt     NUMERIC(6,1) NOT NULL DEFAULT 0,
  total_ow_mt        NUMERIC(10,1) GENERATED ALWAYS AS (est_units_sold * ow_per_unit_mt) STORED,
  est_wrp_volume_mt  NUMERIC(10,2) GENERATED ALWAYS AS (est_units_sold * ow_per_unit_mt * 0.08) STORED,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_owners (
  id                 SERIAL PRIMARY KEY,
  sort_order         INT NOT NULL DEFAULT 0,
  sort_order_label   VARCHAR(5),
  company_name       VARCHAR(200) NOT NULL,
  commodity          VARCHAR(100),
  site_mine          VARCHAR(200),
  common_size        TEXT,
  application_notes  TEXT,
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- P2: PRODUCT GRADE
-- ============================================================

CREATE TABLE IF NOT EXISTS product_grades (
  id              SERIAL PRIMARY KEY,
  sort_order      INT NOT NULL,
  grade_code      VARCHAR(50) NOT NULL,
  technology      VARCHAR(100),
  category        VARCHAR(10) NOT NULL CHECK (category IN ('WR','HiS','CCO')),
  available_brands TEXT,
  function_desc   VARCHAR(200),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- P3: SALES PIPELINE
-- ============================================================

CREATE TABLE IF NOT EXISTS pipeline_opportunities (
  id              SERIAL PRIMARY KEY,
  opportunity_date DATE NOT NULL,
  customer        VARCHAR(200) NOT NULL,
  location        VARCHAR(200),
  product         VARCHAR(300) NOT NULL,
  volume_kg       NUMERIC(15,2) NOT NULL DEFAULT 0,
  source          VARCHAR(200),
  buying_price_kg NUMERIC(12,2),
  selling_price_kg NUMERIC(12,2),
  cogs            NUMERIC(15,2) GENERATED ALWAYS AS (volume_kg * buying_price_kg) STORED,
  revenue         NUMERIC(15,2) GENERATED ALWAYS AS (volume_kg * selling_price_kg) STORED,
  transport       NUMERIC(15,2) DEFAULT 0,
  financing       NUMERIC(15,2) DEFAULT 0,
  margin          NUMERIC(15,2) GENERATED ALWAYS AS (
                    (volume_kg * selling_price_kg)
                    - (volume_kg * buying_price_kg)
                    - transport
                    - financing
                  ) STORED,
  margin_pct      NUMERIC(8,6) GENERATED ALWAYS AS (
                    CASE WHEN (volume_kg * selling_price_kg) > 0
                    THEN (
                      (volume_kg * selling_price_kg)
                      - (volume_kg * buying_price_kg)
                      - transport
                      - financing
                    ) / (volume_kg * selling_price_kg)
                    ELSE 0 END
                  ) STORED,
  payment_term    VARCHAR(50),
  stage           VARCHAR(30) NOT NULL DEFAULT 'Quotation'
                    CHECK (stage IN ('Inquiries','Qualified Leads','Technical Discussion','Quotation','Negotiation','Won','Lost')),
  probability_pct NUMERIC(4,2) DEFAULT 0.60,
  expected_close_date DATE,
  sales_owner     VARCHAR(100),
  notes           TEXT,
  attachment      VARCHAR(50) CHECK (attachment IN ('Quotation','PO','Payment','Delivery Order','Invoice',NULL)),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Index for pipeline filtering
CREATE INDEX IF NOT EXISTS idx_pipeline_stage   ON pipeline_opportunities(stage);
CREATE INDEX IF NOT EXISTS idx_pipeline_owner   ON pipeline_opportunities(sales_owner);
CREATE INDEX IF NOT EXISTS idx_pipeline_date    ON pipeline_opportunities(opportunity_date);
CREATE INDEX IF NOT EXISTS idx_pipeline_customer ON pipeline_opportunities(customer);

-- ============================================================
-- P4: CUSTOMER RELATIONSHIP
-- ============================================================

CREATE TABLE IF NOT EXISTS crm_accounts (
  id          SERIAL PRIMARY KEY,
  sort_order  INT NOT NULL,
  company     VARCHAR(200) NOT NULL UNIQUE,
  idea        TEXT,
  subsector   TEXT,
  synthesis   TEXT,
  nextstep    TEXT,
  status      VARCHAR(100),
  owner       VARCHAR(100),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_contacts (
  id          SERIAL PRIMARY KEY,
  account_id  INT NOT NULL REFERENCES crm_accounts(id) ON DELETE CASCADE,
  sort_order  INT DEFAULT 1,
  name        VARCHAR(200),
  email       VARCHAR(200),
  phone       VARCHAR(50),
  role        VARCHAR(200),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_sub_sectors (
  id          SERIAL PRIMARY KEY,
  account_id  INT NOT NULL REFERENCES crm_accounts(id) ON DELETE CASCADE,
  sort_order  INT DEFAULT 1,
  sector_name VARCHAR(200) NOT NULL,
  product_interest VARCHAR(200),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_next_steps (
  id          SERIAL PRIMARY KEY,
  account_id  INT NOT NULL REFERENCES crm_accounts(id) ON DELETE CASCADE,
  sort_order  INT DEFAULT 1,
  step_text   TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- P5: SALES ACTIVITY LOG
-- ============================================================

CREATE TABLE IF NOT EXISTS sales_activities (
  id                  SERIAL PRIMARY KEY,
  activity_date       DATE NOT NULL,
  sales_person        VARCHAR(100) NOT NULL,
  customer_visited    VARCHAR(200),
  calls_made          INT DEFAULT 0,
  meetings            INT DEFAULT 0,
  quotations_sent     INT DEFAULT 0,
  new_opportunities   INT DEFAULT 0,
  deals_closed        INT DEFAULT 0,
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_date   ON sales_activities(activity_date);
CREATE INDEX IF NOT EXISTS idx_activity_person ON sales_activities(sales_person);

-- ============================================================
-- PX: EQUIPMENT MRO MODEL
-- ============================================================

CREATE TABLE IF NOT EXISTS mro_models (
  id                       SERIAL PRIMARY KEY,
  customer                 VARCHAR(200),
  site                     VARCHAR(200),
  equipment_type           VARCHAR(200),
  equipment_qty            INT DEFAULT 0,
  wear_part                VARCHAR(200),
  replacement_cycle_months NUMERIC(6,2) DEFAULT 12,
  plate_weight_kg          NUMERIC(10,2) DEFAULT 0,
  est_annual_demand_t      NUMERIC(10,4) GENERATED ALWAYS AS (
                             CASE WHEN replacement_cycle_months > 0
                             THEN (equipment_qty * plate_weight_kg * (12.0 / replacement_cycle_months)) / 1000
                             ELSE 0 END
                           ) STORED,
  notes                    TEXT,
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  updated_at               TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Trigger: auto-update updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_pipeline_updated
  BEFORE UPDATE ON pipeline_opportunities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER trg_crm_updated
  BEFORE UPDATE ON crm_accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER trg_mro_updated
  BEFORE UPDATE ON mro_models
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- v2 MIGRATIONS (safe to run on existing DB — all use IF NOT EXISTS)
-- ============================================================
ALTER TABLE crm_accounts             ADD COLUMN IF NOT EXISTS subsector        TEXT;
ALTER TABLE crm_accounts             ADD COLUMN IF NOT EXISTS nextstep         TEXT;
ALTER TABLE project_owners           ADD COLUMN IF NOT EXISTS sort_order_label VARCHAR(5);
ALTER TABLE heavy_equipment_suppliers ADD COLUMN IF NOT EXISTS common_size     TEXT;
ALTER TABLE heavy_equipment_suppliers ADD COLUMN IF NOT EXISTS type_of_vehicle TEXT;