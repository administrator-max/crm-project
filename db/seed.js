// seed.js — Gunung Prisma CRM Dashboard
// Populates all PostgreSQL tables from the master dataset
// Run: node seed.js

require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.PGHOST,
  database: process.env.PGDATABASE,
  user:     process.env.PGUSER,
  password: process.env.PGPASSWORD,
  port:     5432,
  ssl:      { rejectUnauthorized: false },
});

// ─── SEED DATA ────────────────────────────────────────────────

const GLOBAL_MANUFACTURERS = [
  { sort_order: 1,  brand: 'Hardox®',    mill_name: 'SSAB AB',                country: 'Sweden',        category: 'global' },
  { sort_order: 2,  brand: 'Raex®',      mill_name: 'SSAB AB',                country: 'Finland/Sweden', category: 'global' },
  { sort_order: 3,  brand: 'XAR®',       mill_name: 'Thyssenkrupp AG',        country: 'Germany',       category: 'global' },
  { sort_order: 4,  brand: 'Brinar',     mill_name: 'Salzgitter AG',          country: 'Germany',       category: 'global' },
  { sort_order: 5,  brand: 'Dillidur',   mill_name: 'Dillinger Hütte',        country: 'Germany',       category: 'global' },
  { sort_order: 6,  brand: 'Quard®',     mill_name: 'NLMK Clabecq',           country: 'Belgium',       category: 'global' },
  { sort_order: 7,  brand: 'Sidur',      mill_name: 'SIJ Acroni',             country: 'Slovenia',      category: 'global' },
  { sort_order: 8,  brand: 'Durostat®',  mill_name: 'voestalpine Stahl',      country: 'Austria',       category: 'global' },
  { sort_order: 9,  brand: 'Abrex™',     mill_name: 'Nippon Steel',           country: 'Japan',         category: 'global' },
  { sort_order: 10, brand: 'Sumihard',   mill_name: 'Nippon Steel',           country: 'Japan',         category: 'global' },
  { sort_order: 11, brand: 'Everhard',   mill_name: 'JFE Steel Corp.',        country: 'Japan',         category: 'global' },
  { sort_order: 12, brand: 'HyHard',     mill_name: 'Hyundai Steel',          country: 'South Korea',   category: 'global' },
  { sort_order: 13, brand: 'Creusabro®', mill_name: 'ArcelorMittal',          country: 'France',        category: 'global' },
  { sort_order: 14, brand: 'Fora',       mill_name: 'Amardeep Steel',         country: 'India',         category: 'global' },
  { sort_order: 15, brand: 'Bisplate',   mill_name: 'Bisalloy Steels',        country: 'Australia',     category: 'global' },
  { sort_order: 16, brand: 'Duroxite®',  mill_name: 'SSAB AB',                country: 'Sweden/Global', category: 'global' },
  { sort_order: 17, brand: 'Deemex',     mill_name: 'Elkat SA',               country: 'Greece',        category: 'global' },
  { sort_order: 18, brand: 'Wodon',      mill_name: 'Tianjin Wodon',          country: 'China',         category: 'global' },
  { sort_order: 19, brand: 'Arcoplate',  mill_name: 'Alloy Steel International', country: 'Australia',  category: 'global' },
];

const CHINA_MANUFACTURERS = [
  { sort_order: 1, brand: 'BW',       mill_name: 'Shandong Baowu (Baosteel)',              city_province: 'Shanghai / Baoshan' },
  { sort_order: 2, brand: 'Ansteel',  mill_name: 'Angang Steel (Ansteel)',                 city_province: 'Anshan, Liaoning' },
  { sort_order: 3, brand: 'Ni-RES',   mill_name: 'Nanjing Steel (NISCO)',                  city_province: 'Nanjing, Jiangsu' },
  { sort_order: 4, brand: 'HBIS',     mill_name: 'Hebei Steel (Hesteel)',                  city_province: 'Shijiazhuang, Hebei' },
  { sort_order: 5, brand: 'Wusteel',  mill_name: 'Wuyang Steel - HBIS',                    city_province: 'Wugang, Henan' },
  { sort_order: 6, brand: 'BH',       mill_name: 'Shangdong Baohua',                       city_province: 'Liaocheng, Shandong' },
  { sort_order: 7, brand: 'XT - NM',  mill_name: 'Hunan Valin Xiangtan Iron and Steel (XISC)', city_province: 'Hunan Valin' },
  { sort_order: 8, brand: 'XC - NM',  mill_name: 'Xinyu Iron and Steel (Xingang)',         city_province: 'Jiangxi, China' },
];

const TRADING_OFFICES = [
  { sort_order: 1,  company_name: 'MetalOne Corp.',              brand: 'Everhard',             annual_volume_mt: 6834.128,    color_hex: '#0B3D6B' },
  { sort_order: 2,  company_name: 'NLMK Plate S.A',             brand: 'Quard',                annual_volume_mt: 6509.635,    color_hex: '#1A5AA0' },
  { sort_order: 3,  company_name: 'JFE Shoji Corp.',             brand: 'Everhard',             annual_volume_mt: 5320.616,    color_hex: '#1A7F7A' },
  { sort_order: 4,  company_name: 'Sumitomo Corp.',              brand: 'Abrex',                annual_volume_mt: 3648.366,    color_hex: '#2AA9A3' },
  { sort_order: 5,  company_name: 'Hanwa Indonesia Co Ltd',      brand: 'Everhard & Abrex',     annual_volume_mt: 3525.337,    color_hex: '#E8A020' },
  { sort_order: 6,  company_name: 'Marubeni–Itochu Steel',       brand: 'Everhard & Abrex',     annual_volume_mt: 3046.981,    color_hex: '#D4890A' },
  { sort_order: 7,  company_name: 'SSAB Indonesia',              brand: 'Hardox, Strenx, Raex', annual_volume_mt: 2735.329,    color_hex: '#6B8EBE' },
  { sort_order: 8,  company_name: 'Bisalloy Indonesia',          brand: 'Bisplate',             annual_volume_mt: 1759.321,    color_hex: '#8EB4D8' },
  { sort_order: 9,  company_name: 'Nippon Steel Trading Corp.',  brand: 'Abrex + Creusabro',    annual_volume_mt: 1657.741,    color_hex: '#A0C4E0' },
  { sort_order: 10, company_name: 'Singapore Jinteng International', brand: 'NM',              annual_volume_mt: 1436.357,    color_hex: '#B8D4E8' },
  { sort_order: 11, company_name: 'Fine Steel',                  brand: 'NM - Angang',          annual_volume_mt: 750.000,     color_hex: '#C8DFF0' },
  { sort_order: 12, company_name: 'Hubei Yimeiyuan International', brand: 'NM',                annual_volume_mt: 248.000,     color_hex: '#A0B8D0' },
  { sort_order: 13, company_name: 'Gnee Steel',                  brand: 'NM',                   annual_volume_mt: 180.370,     color_hex: '#92AABF' },
  { sort_order: 14, company_name: 'Shandong Kunda Steel',        brand: 'NM',                   annual_volume_mt: 109.625,     color_hex: '#849CAF' },
  { sort_order: 15, company_name: 'Tianjin Teda Ganghua Trade',  brand: 'NM',                   annual_volume_mt: 86.333,      color_hex: '#768E9F' },
  { sort_order: 16, company_name: 'Shandong Xinzhou Metal Products', brand: 'NM',              annual_volume_mt: 55.000,      color_hex: '#688090' },
  { sort_order: 17, company_name: 'Centaurus Enterprises',       brand: 'NM',                   annual_volume_mt: 45.459,      color_hex: '#5A7280' },
  { sort_order: 18, company_name: 'SteelExpress (H.K)',          brand: 'NM + Hardox',          annual_volume_mt: 17.263,      color_hex: '#4C6470' },
  { sort_order: 19, company_name: 'Microsi International',       brand: 'NM',                   annual_volume_mt: 5.652,       color_hex: '#3E5660' },
];

const STOCKISTS = [
  // OEM
  { sort_order: 1, category: 'OEM', company_name: 'Tira Austenite, Tbk',           location: 'Pulogadung, HO',             annual_volume_mt: 5500,  size_range: '6–100 mm',  remarks: 'OEM Brand = Tira Wear (TW)',                                    api_status: 'API-P' },
  { sort_order: 2, category: 'OEM', company_name: 'Triratna Metalindo Sejahtera',   location: 'Delta Silicon, Cikarang',    annual_volume_mt: 7000,  size_range: '6–150 mm',  remarks: 'Brand: Everhard, Abrex, Sidur, Simax, NM',                      api_status: 'API-P' },
  { sort_order: 3, category: 'OEM', company_name: 'Hydraxle Perkasa',               location: 'LPPU Curug, Tangerang',      annual_volume_mt: 4900,  size_range: '6–15 mm',   remarks: 'Refer design – Free Brand',                                     api_status: 'API-P' },
  { sort_order: 4, category: 'OEM', company_name: 'Sutindo Project',                location: 'Jakarta',                    annual_volume_mt: 3500,  size_range: '6–100 mm',  remarks: 'Co-brand from Nisco – NiRes',                                   api_status: 'API-U' },
  // Fabricator
  { sort_order: 1, category: 'Fabricator', company_name: 'PT. Krupindo Lestari',          location: 'P. Jayakarta, Jakarta',     annual_volume_mt: 200,   size_range: '6–25 mm',   remarks: 'Hardox Distributor, open to use NM',                            api_status: 'API-U' },
  { sort_order: 2, category: 'Fabricator', company_name: 'PT. Sanggar Sarana Baja',       location: 'Millennium IE, Tigaraksa',  annual_volume_mt: 500,   size_range: '12–20 mm',  remarks: 'Used to Branded Brand (Japan & Europe only)',                   api_status: 'API-P' },
  { sort_order: 3, category: 'Fabricator', company_name: 'PT. Sigma Rekayasa Eng.',       location: 'Kawasan Jababeka',           annual_volume_mt: 300,   size_range: '6–20 mm',   remarks: 'Used to Branded Brand (Japan & Europe only)',                   api_status: 'API-U' },
  { sort_order: 4, category: 'Fabricator', company_name: 'PT. UT Pandu Engineering',      location: 'Kawasan Jababeka I',        annual_volume_mt: 8000,  size_range: '6–20 mm',   remarks: 'Used to Branded Brand (Japan & Europe only), small portion XT NM', api_status: 'API-P' },
  { sort_order: 5, category: 'Fabricator', company_name: 'PT. Growth Asia',               location: 'Medan',                     annual_volume_mt: 150,   size_range: '40–50 mm',  remarks: 'Used to Branded Brand (Japan & Europe only)',                   api_status: 'API-P' },
  { sort_order: 6, category: 'Fabricator', company_name: 'PT. Maxima Mandiri Indonusa',   location: 'Kawasan Delta Silicon',     annual_volume_mt: 500,   size_range: '6–50 mm',   remarks: 'Hardox Distributor, use NM from Valin Xiangtan',                api_status: 'API-P' },
  { sort_order: 7, category: 'Fabricator', company_name: 'PT. Loco Steel',                location: null,                        annual_volume_mt: 100,   size_range: '6–20 mm',   remarks: null,                                                            api_status: null },
  { sort_order: 8, category: 'Fabricator', company_name: 'PT. Bintang Baja Cemerlang',    location: 'Kelapa Gading, Jakut',      annual_volume_mt: 50,    size_range: '6–20 mm',   remarks: 'Hardox, Abrex',                                                api_status: 'API-U' },
  { sort_order: 9, category: 'Fabricator', company_name: 'PT. Barkat Agra Yuda',          location: 'Surabaya',                  annual_volume_mt: 100,   size_range: '6–20 mm',   remarks: null,                                                            api_status: null },
  { sort_order: 10,category: 'Fabricator', company_name: 'PT. Jaya Teknik Perkasa',       location: 'Surabaya',                  annual_volume_mt: 100,   size_range: '6–20 mm',   remarks: null,                                                            api_status: null },
  { sort_order: 11,category: 'Fabricator', company_name: 'PT. Pindad',                    location: 'Bandung',                   annual_volume_mt: 150,   size_range: '6–20 mm',   remarks: 'Other potential = Ballistic Steel',                             api_status: 'API-P' },
  { sort_order: 12,category: 'Fabricator', company_name: 'PT. Steel Force Indonesia',     location: 'Jakarta',                   annual_volume_mt: 1000,  size_range: null,        remarks: 'Raex = 400 ton',                                               api_status: 'API-P' },
  { sort_order: 13,category: 'Fabricator', company_name: 'PT. Suprabakti',                location: 'Jakarta',                   annual_volume_mt: 200,   size_range: '8–12 mm',   remarks: 'Brand: Arcoplate for CCO, Hardox for WR',                      api_status: 'API-P' },
  // Distributor
  { sort_order: 1, category: 'Distributor', company_name: 'PT. Karya Benteng Baru Semesta', location: 'Cilegon',               annual_volume_mt: 50,    size_range: '6–20 mm',   remarks: 'Support Amman Mineral Project, DOK Perkapalan',                 api_status: null },
  { sort_order: 2, category: 'Distributor', company_name: 'PT. Persada Nusantara',          location: 'Jakarta – Karawang',    annual_volume_mt: 100,   size_range: '6–25 mm',   remarks: 'Sany close relationship with Persada (SM490)',                  api_status: null },
  { sort_order: 3, category: 'Distributor', company_name: 'PT. Benteng Anugerah',           location: 'Surabaya',              annual_volume_mt: 50,    size_range: '6–20 mm',   remarks: 'Support Amman Mineral Project, DOK Perkapalan',                 api_status: null },
  { sort_order: 4, category: 'Distributor', company_name: 'PT. Dananjaya Sukses Mandiri',   location: 'Jakarta',               annual_volume_mt: 100,   size_range: '6–20 mm',   remarks: 'Mostly Europe brand. Aiming PT. Bukit Asam next year',          api_status: null },
  { sort_order: 5, category: 'Distributor', company_name: 'PT. Karyawaja Ekamulia',         location: 'Jakarta – Kemayoran',   annual_volume_mt: 200,   size_range: null,        remarks: 'Currently, UTPE close relationship with KEM',                  api_status: null },
  { sort_order: 6, category: 'Distributor', company_name: 'PT. Metra Baja Asia',            location: 'Jakarta',               annual_volume_mt: 200,   size_range: '8–50 mm',   remarks: 'Hardox, Abrex, Everhard, Creusabro',                           api_status: 'API-U' },
  { sort_order: 7, category: 'Distributor', company_name: 'PT. Triplon Metal Indo',         location: 'Jakarta',               annual_volume_mt: 200,   size_range: '8–50 mm',   remarks: 'Hardox, Raex, Abrex, Bisalloy, Everhard, XAR, Creusabro',      api_status: 'API-U' },
  { sort_order: 8, category: 'Distributor', company_name: 'PT. Besindo Prima Steel',        location: 'Jakarta',               annual_volume_mt: 200,   size_range: '8–50 mm',   remarks: 'Hardox, Abrex, Bisalloy, Everhard',                            api_status: 'API-U' },
  { sort_order: 9, category: 'Distributor', company_name: 'PT. Bima Bisalloy',              location: 'Jakarta',               annual_volume_mt: 500,   size_range: '8–50 mm',   remarks: 'Bisalloy (Bisplate)',                                           api_status: 'API-P' },
];

const HEAVY_EQUIPMENT_SUPPLIERS = [
  { sort_order: 1, company_name: 'PT United Tractors Tbk (Astra)', brand: 'Komatsu Only',       est_units_sold: 6850, ow_per_unit_mt: 22 },
  { sort_order: 2, company_name: 'PT SANY Indonesia',               brand: 'SANY',               est_units_sold: 3600, ow_per_unit_mt: 21 },
  { sort_order: 3, company_name: 'PT Trakindo Utama',               brand: 'Caterpillar',        est_units_sold: 2800, ow_per_unit_mt: 22 },
  { sort_order: 4, company_name: 'PT XCMG Indonesia',               brand: 'XCMG – Gaya Makmur', est_units_sold: 2700, ow_per_unit_mt: 21 },
  { sort_order: 5, company_name: 'PT Hexindo Adiperkasa Tbk',       brand: 'Hitachi',            est_units_sold: 2000, ow_per_unit_mt: 22 },
  { sort_order: 6, company_name: 'PT Daya Kobelco',                 brand: 'Kobelco',            est_units_sold: 1700, ow_per_unit_mt: 21 },
  { sort_order: 7, company_name: 'PT Indotruck Utama',              brand: 'Volvo CE',           est_units_sold: 1000, ow_per_unit_mt: 20 },
  { sort_order: 8, company_name: 'PT Intraco Penta',                brand: 'LiuGong',            est_units_sold: 850,  ow_per_unit_mt: 20 },
];

const PRODUCT_GRADES = [
  { sort_order: 1, grade_code: 'HB 400',   technology: 'TMCP – Water QT',  category: 'WR',  available_brands: 'Hardox, Everhard, Abrex, WearPro, NM', function_desc: 'Abrasion – Impact' },
  { sort_order: 2, grade_code: 'HB 450',   technology: 'TMCP – Water QT',  category: 'WR',  available_brands: 'Hardox, Everhard, Abrex, WearPro, NM', function_desc: 'Abrasion – Impact' },
  { sort_order: 3, grade_code: 'HB 500',   technology: 'TMCP – Water QT',  category: 'WR',  available_brands: 'Hardox, Everhard, Abrex, WearPro, NM', function_desc: 'Abrasion – Impact' },
  { sort_order: 4, grade_code: 'HB 550',   technology: 'TMCP – Water QT',  category: 'WR',  available_brands: 'Hardox, Everhard, Abrex, WearPro, NM', function_desc: 'Abrasion – Impact' },
  { sort_order: 5, grade_code: 'CRB 4800', technology: 'TMCP – Oil QT',    category: 'WR',  available_brands: 'Creusabro',                            function_desc: 'Abrasion – Impact (Hi Temp.)' },
  { sort_order: 6, grade_code: 'CRB 8000', technology: 'TMCP – Oil QT',    category: 'WR',  available_brands: 'Creusabro',                            function_desc: 'Abrasion – Impact (Hi Temp.)' },
  { sort_order: 7, grade_code: 'S690 Q',   technology: 'TMCP – HSLA',      category: 'HiS', available_brands: 'Baohua Q690D',                         function_desc: 'Structural Support' },
  { sort_order: 8, grade_code: 'S890 Q',   technology: 'TMCP – HSLA',      category: 'HiS', available_brands: 'Baohua Q890D',                         function_desc: 'Structural Support' },
  { sort_order: 9, grade_code: 'CCO 3+3',  technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: 'Arcoplate, Wodon, Zhangjiagang YaoYu', function_desc: 'Abrasion – Sliding' },
  { sort_order: 10,grade_code: 'CCO 4+6',  technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: 'Arcoplate, Wodon, Zhangjiagang YaoYu', function_desc: 'Abrasion – Sliding' },
  { sort_order: 11,grade_code: 'CCO 5+8',  technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: null,                            function_desc: 'Abrasion – Sliding' },
  { sort_order: 12,grade_code: 'CCO 6+8',  technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: null,                            function_desc: 'Abrasion – Sliding' },
  { sort_order: 13,grade_code: 'CCO 8+10', technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: null,                            function_desc: 'Abrasion – Sliding' },
  { sort_order: 14,grade_code: 'CCO 12+12',technology: 'Chromium Carbide Overlay', category: 'CCO', available_brands: null,                            function_desc: 'Abrasion – Sliding (Heavy)' },
];

// Pipeline — all 24 records, with exact buying/selling prices from Excel
const PIPELINE = [
  { opportunity_date:'2025-12-02', customer:'PT. Timah Tbk',                      location:'Bangka',              product:'ST42.2/A36',                          volume_kg:292989,  source:'ISBS',              buying_price_kg:9978,    selling_price_kg:15997,   transport:24025098, financing:0,          payment_term:'90 D',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2025-12-30', customer:'PT. Kalimantan Aluminium Industry',  location:'Bulungan, Tj Selor',  product:'Pipa Galv. Sch40 OD 1/2 inch',        volume_kg:5313,    source:'Gracia',            buying_price_kg:20950,   selling_price_kg:31999.5, transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2025-12-30', customer:'PT. Kalimantan Aluminium Industry',  location:'Bulungan, Tj Selor',  product:'SS400-Q235',                          volume_kg:11520,   source:'DHJ',               buying_price_kg:14100,   selling_price_kg:26000,   transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-07', customer:'PT. Kaltara Power Indonesia',        location:'Bulungan, Tj Selor',  product:'Equilateral angle steel',             volume_kg:14520,   source:'ISBS',              buying_price_kg:9290,    selling_price_kg:24499.7, transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-07', customer:'PT. Kaltara Power Indonesia',        location:'Bulungan, Tj Selor',  product:'Steel pattern plate',                 volume_kg:5369.4,  source:'LS',                buying_price_kg:9500,    selling_price_kg:28800,   transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-07', customer:'PT. Kaltara Power Indonesia',        location:'Bulungan, Tj Selor',  product:'Steel plate',                         volume_kg:5369.4,  source:'ISBS',              buying_price_kg:9460,    selling_price_kg:24999.8, transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-07', customer:'PT. Kaltara Power Indonesia',        location:'Bulungan, Tj Selor',  product:'Steel plate (2)',                     volume_kg:6853.1,  source:'ISBS',              buying_price_kg:9960,    selling_price_kg:24999.8, transport:0,         financing:0,          payment_term:'SKBDN', stage:'Lost',      probability_pct:0,    sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-08', customer:'PT. Suprabakti*',                    location:'Jakarta',             product:'WRP 450 + JFE 400',                   volume_kg:27319,   source:'Triratna/CIS',      buying_price_kg:28750,   selling_price_kg:35875,   transport:3000000,   financing:0,          payment_term:'30 D',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-08', customer:'PT. Global Asia Sorowako - Vale ID', location:'Makassar',            product:'WEARPRO 450',                         volume_kg:21192,   source:'BAP',               buying_price_kg:28000,   selling_price_kg:33000,   transport:0,         financing:0,          payment_term:'30 D',  stage:'Lost',      probability_pct:0,    sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-12', customer:'PT. Dananjaya',                      location:'Jakarta',             product:'NM 500',                              volume_kg:18840,   source:'Shandong Bao',      buying_price_kg:18068,   selling_price_kg:25000,   transport:0,         financing:0,          payment_term:'CASH',  stage:'Lost',      probability_pct:0,    sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-19', customer:'PT. Tira Austenite Tbk*',            location:'Jakarta',             product:'Q690',                                volume_kg:9420,    source:'Shandong Bao',      buying_price_kg:17346,   selling_price_kg:23000,   transport:4000000,   financing:0,          payment_term:'CASH',  stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-19', customer:'PT. Suprabakti*',                    location:'Jakarta',             product:'AR 400',                              volume_kg:8478,    source:'Triratna',          buying_price_kg:26000,   selling_price_kg:33000,   transport:3000000,   financing:0,          payment_term:'30 D',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-01-22', customer:'PT. Sanggar Sarana Baja',            location:'Jakarta',             product:'NM 450 + S690Q (OPTILOAD)',           volume_kg:302884,  source:'China',             buying_price_kg:17700,   selling_price_kg:25000,   transport:12115360,  financing:70000000,   payment_term:'SKBDN', stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:'OPTILOAD; also inquired by SSB' },
  { opportunity_date:'2026-01-23', customer:'PT. Sanggar Sarana Baja',            location:'Jakarta',             product:'NM 450 + S690Q (BUCKET 6030)',        volume_kg:62410,   source:'China',             buying_price_kg:17379.99, selling_price_kg:27750,  transport:10609700,  financing:25000000,   payment_term:'SKBDN', stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:'BUCKET 6030; also inquired by SSB' },
  { opportunity_date:'2026-01-23', customer:'PT. Steelforce Indonesia',           location:'Jakarta',             product:'NM 450',                              volume_kg:164627,  source:'China',             buying_price_kg:17700,   selling_price_kg:25000,   transport:0,         financing:0,          payment_term:'CASH',  stage:'Lost',      probability_pct:0,    sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-27', customer:'PT. Tira Austenite Tbk*',            location:'Jakarta',             product:'Grinding Ball SBC 220×450, 40MM',     volume_kg:152000,  source:'Silvery Dragon',    buying_price_kg:16734,   selling_price_kg:23000,   transport:6080000,   financing:30000000,   payment_term:'SKBDN', stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-27', customer:'PT. YGP Persada Indonesia',          location:'Jakarta',             product:'Steel SM490',                         volume_kg:40000,   source:'GRP',               buying_price_kg:11050,   selling_price_kg:11700,   transport:4000000,   financing:0,          payment_term:'CASH',  stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-28', customer:'PT. Topsco Steel Indonesia',         location:'Jakarta',             product:'NM 450, NM 500, Wearpro, JFE',        volume_kg:18656,   source:'China, CIS, BAP',   buying_price_kg:17700,   selling_price_kg:25000,   transport:4104320,   financing:10000000,   payment_term:'SKBDN', stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-01-29', customer:'PT. Suprabakti',                     location:'Jakarta',             product:'Plat A516 Gr 70+N',                   volume_kg:2188,    source:'KEM',               buying_price_kg:15500,   selling_price_kg:20700,   transport:4499956,   financing:0,          payment_term:'CASH',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-02-09', customer:'PT. YGP Persada Indonesia',          location:'Jakarta',             product:'Steel SM490',                         volume_kg:749706,  source:'KEM, GRP, Triratna', buying_price_kg:12179,  selling_price_kg:12953,   transport:42171150,  financing:0,          payment_term:'CASH',  stage:'Quotation', probability_pct:0.60, sales_owner:'Irma',   notes:null },
  { opportunity_date:'2026-02-10', customer:'PT. Kalimantan Aluminium Industry',  location:'Bulungan, Tj Selor',  product:'Steel Plate, Angle, Roundbar, UNP',   volume_kg:170605,  source:'Topsco, LS, ISBS',  buying_price_kg:20148,   selling_price_kg:44383,   transport:1149277700, financing:310000000, payment_term:'30 D',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-02-23', customer:'PT. Kalimantan Aluminium Industry',  location:'Bulungan, Tj Selor',  product:'Galvanized Steel Pipe',               volume_kg:25226,   source:'Gracia',            buying_price_kg:18872,   selling_price_kg:41600,   transport:115005461.4, financing:23136963.84, payment_term:'30 D', stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-03-03', customer:'PT. Maxima Mandiri Indonusa',        location:'Jakarta',             product:'XT – NM400',                          volume_kg:20065,   source:'China - Valin Xiantang', buying_price_kg:17376, selling_price_kg:24000,  transport:3500000,   financing:0,          payment_term:'CASH',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
  { opportunity_date:'2026-03-04', customer:'PT. Suprabakti',                     location:'Jakarta',             product:'CCO Wodon',                           volume_kg:6005,    source:'China - Tianjin',   buying_price_kg:28532,   selling_price_kg:51833,   transport:4011340,   financing:12000000,   payment_term:'30 D',  stage:'Quotation', probability_pct:0.60, sales_owner:'Jordan', notes:null },
];

// CRM Accounts
const CRM_ACCOUNTS = [
  {
    sort_order: 1,
    company: 'PT. Kalimantan Aluminium Industry',
    idea: 'Project Alamtri Geo',
    synthesis: 'Support Steel Supply for Alamtri Geo project',
    status: 'On-going · 2 Inquiries',
    owner: 'Jordan',
    contacts: [
      { sort_order:1, name:'Arie Kristian',  email:'Arie.Kristian@alamtri.com', phone:null,             role: null },
      { sort_order:2, name:'Firzie',          email:null,                        phone:'0812-1898-0302', role:'HO Procurement Officer' },
      { sort_order:3, name:'Leon Tandela',    email:null,                        phone:'0852-1091-2520', role:null },
    ],
    sub_sectors: [
      { sort_order:1, sector_name:'Alumina Plant',         product_interest: null },
      { sort_order:2, sector_name:'Power Plant',           product_interest: null },
      { sort_order:3, sector_name:'Packaging Ingot Dept',  product_interest: null },
      { sort_order:4, sector_name:'Refinery Process',      product_interest: null },
    ],
    next_steps: [
      { sort_order:1, step_text:'Payment term: SKBDN → 30TT' },
      { sort_order:2, step_text:'Margin adjustment: 40% → 20%' },
    ],
  },
  {
    sort_order: 2,
    company: 'PT. Maxima Mandiri Indonusa',
    idea: 'XT NM + CCO Plate supply',
    synthesis: 'Import NM from Valin Xiangtan (China)',
    status: 'On-going · 1 Inquiry',
    owner: 'Jordan',
    contacts: [
      { sort_order:1, name:'Iwan Sopyan', email:null, phone:'0811-9772-201', role:null },
    ],
    sub_sectors: [
      { sort_order:1, sector_name:'Fabrication – Sawit Plant',      product_interest:'XT NM' },
      { sort_order:2, sector_name:'Fabrication – Heavy Equipment',  product_interest:'CCO Plate' },
    ],
    next_steps: [
      { sort_order:1, step_text:'✅ Sent Quotation – XT NM400' },
    ],
  },
];

// ─── HELPERS ─────────────────────────────────────────────────

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ─── SEED FUNCTIONS ──────────────────────────────────────────

async function seedGlobalManufacturers(client) {
  await client.query('TRUNCATE global_manufacturers RESTART IDENTITY CASCADE');
  for (const r of GLOBAL_MANUFACTURERS) {
    await client.query(
      `INSERT INTO global_manufacturers (sort_order,brand,mill_name,country,category) VALUES ($1,$2,$3,$4,$5)`,
      [r.sort_order, r.brand, r.mill_name, r.country, r.category]
    );
  }
  console.log(`  ✓ global_manufacturers: ${GLOBAL_MANUFACTURERS.length} rows`);
}

async function seedChinaManufacturers(client) {
  await client.query('TRUNCATE china_manufacturers RESTART IDENTITY CASCADE');
  for (const r of CHINA_MANUFACTURERS) {
    await client.query(
      `INSERT INTO china_manufacturers (sort_order,brand,mill_name,city_province) VALUES ($1,$2,$3,$4)`,
      [r.sort_order, r.brand, r.mill_name, r.city_province]
    );
  }
  console.log(`  ✓ china_manufacturers: ${CHINA_MANUFACTURERS.length} rows`);
}

async function seedTradingOffices(client) {
  await client.query('TRUNCATE trading_offices RESTART IDENTITY CASCADE');
  for (const r of TRADING_OFFICES) {
    const share = r.annual_volume_mt / TRADING_OFFICES.reduce((s,x)=>s+x.annual_volume_mt,0);
    await client.query(
      `INSERT INTO trading_offices (sort_order,company_name,brand,annual_volume_mt,market_share_pct,color_hex) VALUES ($1,$2,$3,$4,$5,$6)`,
      [r.sort_order, r.company_name, r.brand, r.annual_volume_mt, share, r.color_hex]
    );
  }
  console.log(`  ✓ trading_offices: ${TRADING_OFFICES.length} rows`);
}

async function seedStockists(client) {
  await client.query('TRUNCATE stockists RESTART IDENTITY CASCADE');
  for (const r of STOCKISTS) {
    await client.query(
      `INSERT INTO stockists (sort_order,category,company_name,location,annual_volume_mt,size_range,remarks,api_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [r.sort_order, r.category, r.company_name, r.location, r.annual_volume_mt, r.size_range, r.remarks, r.api_status]
    );
  }
  console.log(`  ✓ stockists: ${STOCKISTS.length} rows`);
}

async function seedHeavyEquipment(client) {
  await client.query('TRUNCATE heavy_equipment_suppliers RESTART IDENTITY CASCADE');
  for (const r of HEAVY_EQUIPMENT_SUPPLIERS) {
    await client.query(
      `INSERT INTO heavy_equipment_suppliers (sort_order,company_name,brand,est_units_sold,ow_per_unit_mt)
       VALUES ($1,$2,$3,$4,$5)`,
      [r.sort_order, r.company_name, r.brand, r.est_units_sold, r.ow_per_unit_mt]
    );
  }
  console.log(`  ✓ heavy_equipment_suppliers: ${HEAVY_EQUIPMENT_SUPPLIERS.length} rows`);
}

async function seedProductGrades(client) {
  await client.query('TRUNCATE product_grades RESTART IDENTITY CASCADE');
  for (const r of PRODUCT_GRADES) {
    await client.query(
      `INSERT INTO product_grades (sort_order,grade_code,technology,category,available_brands,function_desc)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [r.sort_order, r.grade_code, r.technology, r.category, r.available_brands, r.function_desc]
    );
  }
  console.log(`  ✓ product_grades: ${PRODUCT_GRADES.length} rows`);
}

async function seedPipeline(client) {
  await client.query('TRUNCATE pipeline_opportunities RESTART IDENTITY CASCADE');
  for (const r of PIPELINE) {
    const closeDate = r.probability_pct > 0
      ? new Date(new Date(r.opportunity_date).getTime() + 120*24*60*60*1000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    await client.query(
      `INSERT INTO pipeline_opportunities
         (opportunity_date,customer,location,product,volume_kg,source,
          buying_price_kg,selling_price_kg,transport,financing,
          payment_term,stage,probability_pct,expected_close_date,sales_owner,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [r.opportunity_date, r.customer, r.location, r.product, r.volume_kg, r.source,
       r.buying_price_kg, r.selling_price_kg, r.transport, r.financing,
       r.payment_term, r.stage, r.probability_pct, closeDate, r.sales_owner, r.notes]
    );
  }
  console.log(`  ✓ pipeline_opportunities: ${PIPELINE.length} rows`);
}

async function seedCRM(client) {
  // Clear dependent tables first
  await client.query('TRUNCATE crm_next_steps, crm_sub_sectors, crm_contacts, crm_accounts RESTART IDENTITY CASCADE');
  for (const acct of CRM_ACCOUNTS) {
    const res = await client.query(
      `INSERT INTO crm_accounts (sort_order,company,idea,synthesis,status,owner)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [acct.sort_order, acct.company, acct.idea, acct.synthesis, acct.status, acct.owner]
    );
    const accountId = res.rows[0].id;
    for (const c of acct.contacts) {
      await client.query(
        `INSERT INTO crm_contacts (account_id,sort_order,name,email,phone,role) VALUES ($1,$2,$3,$4,$5,$6)`,
        [accountId, c.sort_order, c.name, c.email, c.phone, c.role]
      );
    }
    for (const s of acct.sub_sectors) {
      await client.query(
        `INSERT INTO crm_sub_sectors (account_id,sort_order,sector_name,product_interest) VALUES ($1,$2,$3,$4)`,
        [accountId, s.sort_order, s.sector_name, s.product_interest]
      );
    }
    for (const n of acct.next_steps) {
      await client.query(
        `INSERT INTO crm_next_steps (account_id,sort_order,step_text) VALUES ($1,$2,$3)`,
        [accountId, n.sort_order, n.step_text]
      );
    }
  }
  console.log(`  ✓ crm_accounts: ${CRM_ACCOUNTS.length} rows + contacts/sub-sectors/next-steps`);
}

// ─── MAIN ────────────────────────────────────────────────────

async function main() {
  const client = await pool.connect();
  try {
    console.log('🌱 Gunung Prisma CRM — seeding database...\n');
    await client.query('BEGIN');

    await seedGlobalManufacturers(client);
    await seedChinaManufacturers(client);
    await seedTradingOffices(client);
    await seedStockists(client);
    await seedHeavyEquipment(client);
    await seedProductGrades(client);
    await seedPipeline(client);
    await seedCRM(client);

    await client.query('COMMIT');
    console.log('\n✅ Seed complete — all tables populated.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
