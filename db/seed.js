// seed.js — Gunung Prisma CRM Dashboard v2
// 30 pipeline rows · 19 CRM accounts · 15 fabricators · 9 project owners · 8 HE suppliers
// Run: node db/seed.js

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

// ─── DATA ─────────────────────────────────────────────────────

const GLOBAL_MANUFACTURERS = [
  { sort_order:1,  brand:'Hardox®',    mill_name:'SSAB AB',                   country:'Sweden'        },
  { sort_order:2,  brand:'Raex®',      mill_name:'SSAB AB',                   country:'Finland/Sweden' },
  { sort_order:3,  brand:'XAR®',       mill_name:'Thyssenkrupp AG',           country:'Germany'       },
  { sort_order:4,  brand:'Brinar',     mill_name:'Salzgitter AG',             country:'Germany'       },
  { sort_order:5,  brand:'Dillidur',   mill_name:'Dillinger Hütte',           country:'Germany'       },
  { sort_order:6,  brand:'Quard®',     mill_name:'NLMK Clabecq',              country:'Belgium'       },
  { sort_order:7,  brand:'Sidur',      mill_name:'SIJ Acroni',                country:'Slovenia'      },
  { sort_order:8,  brand:'Durostat®',  mill_name:'voestalpine Stahl',         country:'Austria'       },
  { sort_order:9,  brand:'Abrex™',     mill_name:'Nippon Steel',              country:'Japan'         },
  { sort_order:10, brand:'Sumihard',   mill_name:'Nippon Steel',              country:'Japan'         },
  { sort_order:11, brand:'Everhard',   mill_name:'JFE Steel Corp.',           country:'Japan'         },
  { sort_order:12, brand:'HyHard',     mill_name:'Hyundai Steel',             country:'South Korea'   },
  { sort_order:13, brand:'Creusabro®', mill_name:'ArcelorMittal',             country:'France'        },
  { sort_order:14, brand:'Fora',       mill_name:'Amardeep Steel',            country:'India'         },
  { sort_order:15, brand:'Bisplate',   mill_name:'Bisalloy Steels',           country:'Australia'     },
  { sort_order:16, brand:'Duroxite®',  mill_name:'SSAB AB',                   country:'Sweden/Global' },
  { sort_order:17, brand:'Deemex',     mill_name:'Elkat SA',                  country:'Greece'        },
  { sort_order:18, brand:'Wodon',      mill_name:'Tianjin Wodon',             country:'China'         },
  { sort_order:19, brand:'Arcoplate',  mill_name:'Alloy Steel International', country:'Australia'     },
];

const CHINA_MANUFACTURERS = [
  { sort_order:1, brand:'BW',      mill_name:'Shandong Baowu (Baosteel)',                 city_province:'Shanghai / Baoshan'    },
  { sort_order:2, brand:'Ansteel', mill_name:'Angang Steel (Ansteel)',                    city_province:'Anshan, Liaoning'      },
  { sort_order:3, brand:'Ni-RES',  mill_name:'Nanjing Steel (NISCO)',                     city_province:'Nanjing, Jiangsu'      },
  { sort_order:4, brand:'HBIS',    mill_name:'Hebei Steel (Hesteel)',                     city_province:'Shijiazhuang, Hebei'   },
  { sort_order:5, brand:'Wusteel', mill_name:'Wuyang Steel - HBIS',                       city_province:'Wugang, Henan'         },
  { sort_order:6, brand:'BH',      mill_name:'Shandong Baohua',                           city_province:'Liaocheng, Shandong'   },
  { sort_order:7, brand:'XT - NM', mill_name:'Hunan Valin Xiangtan Iron and Steel (XISC)',city_province:'Hunan Valin'           },
  { sort_order:8, brand:'XC - NM', mill_name:'Xinyu Iron and Steel (Xingang)',            city_province:'Jiangxi, China'        },
];

const TRADING_OFFICES = [
  { sort_order:1,  company_name:'MetalOne Corp.',                brand:'Everhard',             annual_volume_mt:6834.128, color_hex:'#0B3D6B' },
  { sort_order:2,  company_name:'NLMK Plate S.A',               brand:'Quard',                annual_volume_mt:6509.635, color_hex:'#1A5AA0' },
  { sort_order:3,  company_name:'JFE Shoji Corp.',               brand:'Everhard',             annual_volume_mt:5320.616, color_hex:'#1A7F7A' },
  { sort_order:4,  company_name:'Sumitomo Corp.',                brand:'Abrex',                annual_volume_mt:3648.366, color_hex:'#2AA9A3' },
  { sort_order:5,  company_name:'Hanwa Indonesia Co Ltd',        brand:'Everhard & Abrex',     annual_volume_mt:3525.337, color_hex:'#E8A020' },
  { sort_order:6,  company_name:'Marubeni–Itochu Steel',         brand:'Everhard & Abrex',     annual_volume_mt:3046.981, color_hex:'#D4890A' },
  { sort_order:7,  company_name:'SSAB Indonesia',                brand:'Hardox, Strenx, Raex', annual_volume_mt:2735.329, color_hex:'#6B8EBE' },
  { sort_order:8,  company_name:'Bisalloy Indonesia',            brand:'Bisplate',             annual_volume_mt:1759.321, color_hex:'#8EB4D8' },
  { sort_order:9,  company_name:'Nippon Steel Trading Corp.',    brand:'Abrex + Creusabro',    annual_volume_mt:1657.741, color_hex:'#A0C4E0' },
  { sort_order:10, company_name:'Singapore Jinteng International',brand:'NM',                  annual_volume_mt:1436.357, color_hex:'#B8D4E8' },
  { sort_order:11, company_name:'Fine Steel',                    brand:'NM - Angang',          annual_volume_mt:750.000,  color_hex:'#C8DFF0' },
  { sort_order:12, company_name:'Hubei Yimeiyuan International', brand:'NM',                   annual_volume_mt:248.000,  color_hex:'#A0B8D0' },
  { sort_order:13, company_name:'Gnee Steel',                    brand:'NM',                   annual_volume_mt:180.370,  color_hex:'#92AABF' },
  { sort_order:14, company_name:'Shandong Kunda Steel',          brand:'NM',                   annual_volume_mt:109.625,  color_hex:'#849CAF' },
  { sort_order:15, company_name:'Tianjin Teda Ganghua Trade',    brand:'NM',                   annual_volume_mt:86.333,   color_hex:'#768E9F' },
  { sort_order:16, company_name:'Shandong Xinzhou Metal Products',brand:'NM',                  annual_volume_mt:55.000,   color_hex:'#688090' },
  { sort_order:17, company_name:'Centaurus Enterprises',         brand:'NM',                   annual_volume_mt:45.459,   color_hex:'#5A7280' },
  { sort_order:18, company_name:'SteelExpress (H.K)',            brand:'NM + Hardox',          annual_volume_mt:17.263,   color_hex:'#4C6470' },
  { sort_order:19, company_name:'Microsi International',         brand:'NM',                   annual_volume_mt:5.652,    color_hex:'#3E5660' },
];

// v2: OEM=4, Fabricators=15 (2 new), Distributors=9
const STOCKISTS = [
  { sort_order:1,  category:'OEM',        company_name:'Tira Austenite, Tbk',            location:'Pulogadung, HO',           annual_volume_mt:5500, size_range:'6–100mm', remarks:'OEM Brand = Tira Wear (TW)',                              api_status:'API-P' },
  { sort_order:2,  category:'OEM',        company_name:'Triratna Metalindo Sejahtera',    location:'Delta Silicon, Cikarang',  annual_volume_mt:7000, size_range:'6–150mm', remarks:'Brand: Everhard, Abrex, Sidur, Simax, NM',               api_status:'API-P' },
  { sort_order:3,  category:'OEM',        company_name:'Hydraxle Perkasa',               location:'LPPU Curug, Tangerang',    annual_volume_mt:4900, size_range:'6–15mm',  remarks:'Refer design – Free Brand',                              api_status:'API-P' },
  { sort_order:4,  category:'OEM',        company_name:'Sutindo Project',                location:'Jakarta',                  annual_volume_mt:3500, size_range:'6–100mm', remarks:'Co-brand from Nisco – NiRes',                            api_status:'API-U' },
  { sort_order:1,  category:'Fabricator', company_name:'PT. Krupindo Lestari',           location:'P. Jayakarta, Jakarta',    annual_volume_mt:200,  size_range:'6–25mm',  remarks:'Hardox & Quard Distributor, open to use NM',            api_status:'API-U' },
  { sort_order:2,  category:'Fabricator', company_name:'PT. Sanggar Sarana Baja',        location:'Millennium IE, Tigaraksa', annual_volume_mt:500,  size_range:'12–20mm', remarks:'Branded brand, open to use NM',                         api_status:'API-P' },
  { sort_order:3,  category:'Fabricator', company_name:'PT. Sigma Rekayasa Eng.',        location:'Kawasan Jababeka',         annual_volume_mt:300,  size_range:'6–20mm',  remarks:'Used to Branded Brand (JP & EU)',                       api_status:'API-U' },
  { sort_order:4,  category:'Fabricator', company_name:'PT. UT Pandu Engineering',       location:'Kawasan Jababeka I',       annual_volume_mt:8000, size_range:'6–20mm',  remarks:'Branded brand, small portion XT NM',                    api_status:'API-P' },
  { sort_order:5,  category:'Fabricator', company_name:'PT. Growth Asia',               location:'Medan',                    annual_volume_mt:150,  size_range:'40–50mm', remarks:'Branded brand, open to use NM',                         api_status:'API-P' },
  { sort_order:6,  category:'Fabricator', company_name:'PT. Maxima Mandiri Indonusa',   location:'Kawasan Delta Silicon',    annual_volume_mt:500,  size_range:'6–50mm',  remarks:'Hardox Distributor, NM from Valin Xiangtan',            api_status:'API-P' },
  { sort_order:7,  category:'Fabricator', company_name:'PT. Loco Steel',                location:'Jakarta',                  annual_volume_mt:100,  size_range:'6–20mm',  remarks:null,                                                    api_status:null    },
  { sort_order:8,  category:'Fabricator', company_name:'PT. Bintang Baja Cemerlang',    location:'Kelapa Gading, Jakut',     annual_volume_mt:50,   size_range:'6–20mm',  remarks:'Hardox, Abrex',                                         api_status:'API-U' },
  { sort_order:9,  category:'Fabricator', company_name:'PT. Barkat Agra Yuda',          location:'Surabaya',                 annual_volume_mt:100,  size_range:'6–20mm',  remarks:null,                                                    api_status:null    },
  { sort_order:10, category:'Fabricator', company_name:'PT. Jaya Teknik Perkasa',       location:'Surabaya',                 annual_volume_mt:100,  size_range:'6–20mm',  remarks:null,                                                    api_status:null    },
  { sort_order:11, category:'Fabricator', company_name:'PT. Pindad',                    location:'Bandung',                  annual_volume_mt:150,  size_range:'6–20mm',  remarks:'Other potential = Ballistic Steel',                     api_status:'API-P' },
  { sort_order:12, category:'Fabricator', company_name:'PT. Steel Force Indonesia',     location:'Jakarta',                  annual_volume_mt:1000, size_range:'6–25mm',  remarks:'Raex 400t, open to NM & Q690',                          api_status:'API-P' },
  { sort_order:13, category:'Fabricator', company_name:'PT. Suprabakti Mandiri',        location:'Jakarta',                  annual_volume_mt:200,  size_range:'8–12mm',  remarks:'Arcoplate (CCO), Hardox (WR)',                          api_status:'API-P' },
  { sort_order:14, category:'Fabricator', company_name:'PT. Global Asia Sorowako',      location:'Makassar',                 annual_volume_mt:100,  size_range:'8–40mm',  remarks:'Hardox, Wearpro',                                       api_status:'API-U' },
  { sort_order:15, category:'Fabricator', company_name:'PT. Topsco Steel Indonesia',    location:'Jakarta',                  annual_volume_mt:50,   size_range:'8–12mm',  remarks:'Hardox, NM',                                            api_status:'API-P' },
  { sort_order:1,  category:'Distributor',company_name:'PT. Karya Benteng Baru Semesta',location:'Cilegon',                  annual_volume_mt:50,   size_range:'6–20mm',  remarks:'Amman Mineral Project, DOK Perkapalan',                 api_status:null    },
  { sort_order:2,  category:'Distributor',company_name:'PT. Persada Nusantara',          location:'Jakarta – Karawang',       annual_volume_mt:100,  size_range:'6–25mm',  remarks:'SANY close relationship with Persada (SM490)',          api_status:null    },
  { sort_order:3,  category:'Distributor',company_name:'PT. Benteng Anugerah',           location:'Surabaya',                 annual_volume_mt:50,   size_range:'6–20mm',  remarks:'Amman Mineral Project, DOK Perkapalan',                 api_status:null    },
  { sort_order:4,  category:'Distributor',company_name:'PT. Dananjaya Sukses Mandiri',   location:'Jakarta',                  annual_volume_mt:100,  size_range:'6–20mm',  remarks:'Europe brand; target PT. Bukit Asam next year',         api_status:null    },
  { sort_order:5,  category:'Distributor',company_name:'PT. Karyawaja Ekamulia',         location:'Jakarta – Kemayoran',      annual_volume_mt:200,  size_range:null,      remarks:'UTPE close relationship with KEM',                      api_status:null    },
  { sort_order:6,  category:'Distributor',company_name:'PT. Metra Baja Asia',            location:'Jakarta',                  annual_volume_mt:200,  size_range:'8–50mm',  remarks:'Hardox, Abrex, Everhard, Creusabro',                    api_status:'API-U' },
  { sort_order:7,  category:'Distributor',company_name:'PT. Triplon Metal Indo',         location:'Jakarta',                  annual_volume_mt:200,  size_range:'8–50mm',  remarks:'Hardox, Raex, Abrex, Bisalloy, Everhard, XAR, Creusabro',api_status:'API-U'},
  { sort_order:8,  category:'Distributor',company_name:'PT. Besindo Prima Steel',        location:'Jakarta',                  annual_volume_mt:200,  size_range:'8–50mm',  remarks:'Hardox, Abrex, Bisalloy, Everhard',                     api_status:'API-U' },
  { sort_order:9,  category:'Distributor',company_name:'PT. Bima Bisalloy',              location:'Jakarta',                  annual_volume_mt:500,  size_range:'8–50mm',  remarks:'Bisalloy (Bisplate)',                                   api_status:'API-P' },
];

const HEAVY_EQUIPMENT_SUPPLIERS = [
  { sort_order:1, company_name:'PT United Tractors Tbk (Astra)', brand:'Komatsu Only',       common_size:'10–50mm', type_of_vehicle:'Excavator + Dump Trucks (80%)', est_units_sold:6850, ow_per_unit_mt:22 },
  { sort_order:2, company_name:'PT Trakindo Utama',               brand:'Caterpillar',        common_size:null,      type_of_vehicle:null,                            est_units_sold:2800, ow_per_unit_mt:22 },
  { sort_order:3, company_name:'PT Hexindo Adiperkasa Tbk',       brand:'Hitachi',            common_size:null,      type_of_vehicle:null,                            est_units_sold:2000, ow_per_unit_mt:22 },
  { sort_order:4, company_name:'PT Daya Kobelco',                 brand:'Kobelco',            common_size:null,      type_of_vehicle:null,                            est_units_sold:1700, ow_per_unit_mt:21 },
  { sort_order:5, company_name:'PT Indotruck Utama',              brand:'Volvo CE',           common_size:null,      type_of_vehicle:null,                            est_units_sold:1000, ow_per_unit_mt:20 },
  { sort_order:6, company_name:'PT Intraco Penta',                brand:'LiuGong',            common_size:null,      type_of_vehicle:null,                            est_units_sold:850,  ow_per_unit_mt:20 },
  { sort_order:7, company_name:'PT SANY Indonesia',               brand:'SANY',               common_size:null,      type_of_vehicle:null,                            est_units_sold:3600, ow_per_unit_mt:21 },
  { sort_order:8, company_name:'PT XCMG Indonesia',               brand:'XCMG – Gaya Makmur', common_size:null,      type_of_vehicle:null,                            est_units_sold:2700, ow_per_unit_mt:21 },
];

// v2: 9 project owners
const PROJECT_OWNERS = [
  { sort_order:1, sort_order_label:'a', company_name:'PT. Freeport Indonesia Tbk',          commodity:'Copper, Gold', site_mine:'Grasberg Mine, Papua',                  common_size:'8–30mm · W600–2000mm',  application_notes:'Haul/dump trucks 16% · Excavators 2% · Others 2% · Plant/conveyors/crushers 80%' },
  { sort_order:2, sort_order_label:'b', company_name:'PT. Adaro Energy Indonesia Tbk',       commodity:'Coal',         site_mine:'Tabalong Mine, S. Kalimantan',           common_size:'4–50mm · W2000–3000mm', application_notes:'Haul/dump trucks 72% · Excavators 3% · Others 5% · Plant 20%'                   },
  { sort_order:3, sort_order_label:'c', company_name:'PT. Amman Mineral Internationals Tbk', commodity:'Copper, Gold', site_mine:'Batu Hijau Mine, Sumbawa NTB',           common_size:'10–50mm · W2000–3000mm',application_notes:'Haul/dump trucks 45% · Excavators 30% · Others 15% · Plant 10%'                },
  { sort_order:4, sort_order_label:'d', company_name:'PT. Vale Indonesia',                   commodity:'Nickel',       site_mine:'Sorowako Mine, Sulawesi',                common_size:'6–40mm · W2000–3000mm', application_notes:'Haul/dump trucks 30% · Excavators 5% · Others 5% · Plant/conveyors 60%'          },
  { sort_order:5, sort_order_label:'e', company_name:'PT. Bukit Asam Tbk',                   commodity:'Coal',         site_mine:'Tanjung Enim, Sumatera Selatan',         common_size:'8–50mm · W2000–3000mm', application_notes:'Haul/dump trucks 48% · Excavators 25% · Others 25% · Plant 2%'                   },
  { sort_order:6, sort_order_label:'f', company_name:'PT. Aneka Tambang Tbk',                commodity:'Nickel, Gold', site_mine:'Pongkor–W. Java · Pomala–SulTeng',       common_size:'8–30mm · W600–2000mm',  application_notes:'Haul/dump trucks 25% · Excavators 30% · Others 20% · Plant 25%'                 },
  { sort_order:7, sort_order_label:'g', company_name:'PT. Kalimantan Aluminium Industry',    commodity:'Alumina',      site_mine:'Tanjung Selor, Kalimantan Timur',        common_size:'8–30mm · W600–2000mm',  application_notes:'Haul/dump trucks 25% · Excavators 30% · Others 20% · Plant 25%'                 },
  { sort_order:8, sort_order_label:'h', company_name:'PT. Archi Indonesia',                  commodity:'Gold',         site_mine:'Tokotidung, Manado, North Sulawesi',     common_size:'8–30mm · W600–2000mm',  application_notes:'Haul/dump trucks 25% · Excavators 30% · Others 20% · Plant 25%'                 },
  { sort_order:9, sort_order_label:'i', company_name:'PT. Timah Tbk',                        commodity:'Tin',          site_mine:'Bangka Belitung, Sumatera',              common_size:'8–30mm · W600–2000mm',  application_notes:'Haul/dump trucks 25% · Excavators 30% · Others 20% · Plant 25%'                 },
];

const PRODUCT_GRADES = [
  { sort_order:1,  grade_code:'HB 400',     technology:'TMCP – Water QT',          category:'WR',  available_brands:'Hardox, Everhard, Abrex, WearPro, NM',    function_desc:'Abrasion – Impact'            },
  { sort_order:2,  grade_code:'HB 450',     technology:'TMCP – Water QT',          category:'WR',  available_brands:'Hardox, Everhard, Abrex, WearPro, NM',    function_desc:'Abrasion – Impact'            },
  { sort_order:3,  grade_code:'HB 500',     technology:'TMCP – Water QT',          category:'WR',  available_brands:'Hardox, Everhard, Abrex, WearPro, NM',    function_desc:'Abrasion – Impact'            },
  { sort_order:4,  grade_code:'HB 550',     technology:'TMCP – Water QT',          category:'WR',  available_brands:'Hardox, Everhard, Abrex, WearPro, NM',    function_desc:'Abrasion – Impact'            },
  { sort_order:5,  grade_code:'CRB 4800',   technology:'TMCP – Oil QT',            category:'WR',  available_brands:'Creusabro',                               function_desc:'Abrasion – Impact (Hi Temp.)' },
  { sort_order:6,  grade_code:'CRB 8000',   technology:'TMCP – Oil QT',            category:'WR',  available_brands:'Creusabro',                               function_desc:'Abrasion – Impact (Hi Temp.)' },
  { sort_order:7,  grade_code:'S690 Q',     technology:'TMCP – HSLA',              category:'HiS', available_brands:'Baohua Q690D',                            function_desc:'Structural Support'           },
  { sort_order:8,  grade_code:'S890 Q',     technology:'TMCP – HSLA',              category:'HiS', available_brands:'Baohua Q890D',                            function_desc:'Structural Support'           },
  { sort_order:9,  grade_code:'CCO 3 on 3', technology:'Chromium Carbide Overlay', category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
  { sort_order:10, grade_code:'CCO 4 on 6', technology:'Chromium Carbide Overlay', category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
  { sort_order:11, grade_code:'CCO 5 on 8', technology:'Chromium Carbide Overlay', category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
  { sort_order:12, grade_code:'CCO 6 on 8', technology:'Chromium Carbide Overlay', category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
  { sort_order:13, grade_code:'CCO 8 on 10',technology:'Chromium Carbide Overlay', category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
  { sort_order:14, grade_code:'CCO 12 on 12',technology:'Chromium Carbide Overlay',category:'CCO', available_brands:'Arcoplate, Wodon, Zhangjiagang YaoYu',    function_desc:'Abrasion – Sliding'           },
];

// v2: 30 pipeline rows (24 original + 6 new Mar-2026)
const PIPELINE = [
  // ── 24 original rows ──────────────────────────────────────────────────────────────────
  { d:'2025-12-02', c:'PT. Timah Tbk (Tin)',                    l:'Bangka',             p:'ST42.2/A36',                        v:292989,  s:'ISBS',                bp:9978,    sp:15997,    tr:24025098,    fi:0,           pay:'90 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2025-12-30', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Pipa Galv. Sch40 OD 1/2 inch',     v:5313,    s:'Gracia',              bp:20950,   sp:31999.5,  tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2025-12-30', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'SS400-Q235',                       v:11520,   s:'DHJ',                 bp:14100,   sp:26000,    tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2026-01-07', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Equilateral angle steel',          v:14520,   s:'ISBS',                bp:9290,    sp:24499.7,  tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2026-01-07', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Steel pattern plate',              v:5369,    s:'LS',                  bp:9500,    sp:28800,    tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2026-01-07', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Steel plate',                      v:5369,    s:'ISBS',                bp:9460,    sp:24999.8,  tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2026-01-07', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Steel plate (2)',                  v:6853,    s:'ISBS',                bp:9960,    sp:24999.8,  tr:0,           fi:0,           pay:'SKBDN', st:'Lost',      pr:0,    o:'Jordan', n:''                                 },
  { d:'2026-01-08', c:'PT. Suprabakti Mandiri',                 l:'Jakarta',            p:'WRP 450 + JFE 400',                v:27319,   s:'Triratna/CIS',        bp:28750,   sp:35875,    tr:3000000,     fi:0,           pay:'30 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-01-08', c:'PT. Global Asia Sorowako',               l:'Makassar',           p:'WEARPRO 450',                      v:21192,   s:'BAP',                 bp:28000,   sp:33000,    tr:0,           fi:0,           pay:'30 D',  st:'Lost',      pr:0,    o:'Irma',   n:''                                 },
  { d:'2026-01-12', c:'PT. Dananjaya Sukses Mandiri',           l:'Jakarta',            p:'NM 500',                           v:18840,   s:'Shandong Bao',        bp:18068,   sp:25000,    tr:0,           fi:0,           pay:'CASH',  st:'Lost',      pr:0,    o:'Irma',   n:''                                 },
  { d:'2026-01-19', c:'PT. Tira Austenite, Tbk',               l:'Jakarta',            p:'Q690',                             v:9420,    s:'Shandong Bao',        bp:17346,   sp:23000,    tr:4000000,     fi:0,           pay:'CASH',  st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-01-19', c:'PT. Suprabakti Mandiri',                 l:'Jakarta',            p:'AR 400',                           v:8478,    s:'Triratna',            bp:26000,   sp:33000,    tr:3000000,     fi:0,           pay:'30 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-01-22', c:'PT. Sanggar Sarana Baja',                l:'Jakarta',            p:'NM 450 + S690Q (OPTILOAD)',         v:302884,  s:'China',               bp:17700,   sp:25000,    tr:12115360,    fi:70000000,    pay:'SKBDN', st:'Quotation', pr:0.60, o:'Irma',   n:'OPTILOAD; also inquired by SSB'    },
  { d:'2026-01-23', c:'PT. Sanggar Sarana Baja',                l:'Jakarta',            p:'NM 450 + S690Q (BUCKET 6030)',     v:62410,   s:'China',               bp:17379.99,sp:27750,    tr:10609700,    fi:25000000,    pay:'SKBDN', st:'Quotation', pr:0.60, o:'Irma',   n:'BUCKET 6030; also inquired by SSB' },
  { d:'2026-01-23', c:'PT. Steel Force Indonesia',              l:'Jakarta',            p:'NM 450',                           v:164627,  s:'China',               bp:17700,   sp:25000,    tr:0,           fi:0,           pay:'CASH',  st:'Lost',      pr:0,    o:'Irma',   n:''                                 },
  { d:'2026-01-27', c:'PT. Tira Austenite, Tbk',               l:'Jakarta',            p:'Grinding Ball SBC 220×450, 40MM',  v:152000,  s:'Silvery Dragon',      bp:16734,   sp:23000,    tr:6080000,     fi:30000000,    pay:'SKBDN', st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-01-27', c:'PT. YGP Persada Indonesia',             l:'Jakarta',            p:'Steel SM490',                      v:40000,   s:'GRP',                 bp:11050,   sp:11700,    tr:4000000,     fi:0,           pay:'CASH',  st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-01-28', c:'PT. Topsco Steel Indonesia',             l:'Jakarta',            p:'NM 450, NM 500, Wearpro, JFE',    v:18656,   s:'China/CIS/BAP',       bp:17700,   sp:25000,    tr:4104320,     fi:10000000,    pay:'SKBDN', st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-01-29', c:'PT. Suprabakti Mandiri',                 l:'Jakarta',            p:'Plat A516 Gr 70+N',               v:2188,    s:'KEM',                 bp:15500,   sp:20700,    tr:4499956,     fi:0,           pay:'CASH',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-02-09', c:'PT. YGP Persada Indonesia',             l:'Jakarta',            p:'Steel SM490',                      v:749706,  s:'KEM/GRP/Triratna',    bp:12179,   sp:12953,    tr:42171150,    fi:0,           pay:'CASH',  st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-02-10', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Steel Plate, Angle, Roundbar, UNP',v:170605,  s:'Topsco/LS/ISBS',      bp:20148,   sp:44383,    tr:1149277700,  fi:310000000,   pay:'30 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-02-23', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'Galvanized Steel Pipe',            v:25226,   s:'Gracia',              bp:18872,   sp:41600,    tr:115005461.4, fi:23136963.84, pay:'30 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-03-03', c:'PT. Maxima Mandiri Indonusa',            l:'Jakarta',            p:'XT – NM400',                      v:20065,   s:'China – Valin Xiangtan',bp:17376,  sp:24000,    tr:3500000,     fi:0,           pay:'CASH',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  { d:'2026-03-04', c:'PT. Suprabakti Mandiri',                 l:'Jakarta',            p:'CCO Wodon',                       v:6005,    s:'China – Tianjin',     bp:28532,   sp:51833,    tr:4011340,     fi:12000000,    pay:'30 D',  st:'Quotation', pr:0.60, o:'Jordan', n:''                                 },
  // ── 6 new rows (v2 — March 2026) ──────────────────────────────────────────────────────
  { d:'2026-03-11', c:'PT. Tira Austenite, Tbk',               l:'Jakarta',            p:'Plate SA286C & Plate A515 GR 70',  v:156870,  s:'China – Jingye',      bp:12300,   sp:16110,    tr:0,           fi:0,           pay:'30 D',  st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-03-11', c:'PT. Kalimantan Aluminium Industry',      l:'Bulungan, Tj Selor', p:'φ530mm Thickness15mm Q355B',      v:42921,   s:'Gracia',              bp:14900,   sp:20355.39, tr:0,           fi:0,           pay:'30 D',  st:'Quotation', pr:0.60, o:'Irma',   n:''                                 },
  { d:'2026-03-11', c:'PT. Steel Force Indonesia',              l:'Jakarta',            p:'NM 450 + Q690D',                  v:191600,  s:'China',               bp:17700,   sp:23000,    tr:0,           fi:0,           pay:'CASH',  st:'Quotation', pr:0,    o:'Irma',   n:'Quick Sell – Ready Stock'          },
  { d:'2026-03-11', c:'PT. Krupindo Lestari',                   l:'Jakarta',            p:'NM 450 + Q690D',                  v:191600,  s:'China',               bp:17700,   sp:23000,    tr:0,           fi:0,           pay:'CASH',  st:'Quotation', pr:0,    o:'Irma',   n:'Quick Sell – Ready Stock'          },
  { d:'2026-03-12', c:'Sutindo Project',                        l:'Jakarta',            p:'NM 450 + Q690D',                  v:191600,  s:'China',               bp:17700,   sp:23000,    tr:0,           fi:0,           pay:'CASH',  st:'Quotation', pr:0,    o:'Irma',   n:'Quick Sell – Ready Stock'          },
  { d:'2026-03-12', c:'PT. Dananjaya Sukses Mandiri',           l:'Jakarta',            p:'NM 450 + Q690D',                  v:191600,  s:'China',               bp:17700,   sp:23000,    tr:0,           fi:0,           pay:'CASH',  st:'Quotation', pr:0,    o:'Irma',   n:'Quick Sell – Ready Stock'          },
];

// v2: 19 CRM accounts (full contact details)
const CRM_ACCOUNTS = [
  { so:1,  co:'PT. Kalimantan Aluminium Industry (Alumina)', idea:'Project Alamtri Geo — Support Steel Supply',           sub:'Alumina Plant · Power Plant · Packaging Ingot · Refinery', syn:'Support Steel Supply',                                  nxt:'1. Payment Term: SKBDN → 30TT\n2. Margin adjustment: 40% → 20%',                              sta:'On-going 2 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Arie Kristian',em:'Arie.Kristian@alamtri.com',ph:null,ro:null},{so:2,nm:'Firzie',em:null,ph:'0812-1898-0302',ro:'HO Procurement Officer'},{so:3,nm:'Leon Tandela',em:null,ph:'0852-1091-2520',ro:null}] },
  { so:2,  co:'PT. Maxima Mandiri Indonusa',                  idea:'XT NM · CCO Plate',                                   sub:'Fabrication – Sawit Plant · Heavy Equipment',              syn:'Import NM from Valin Xiangtan',                          nxt:'1. Sent Quotation – XT NM400',                                                                sta:'On-going 1 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Iwan Sopyan',em:null,ph:'0811-9772-201',ro:null}] },
  { so:3,  co:'PT. Topsco Steel Indonesia',                   idea:'CCO Plate',                                           sub:'Specialized Fabrication',                                  syn:'Import CCO from Tianjin (Wodon) · Zhangjiagang YaoYu',  nxt:'1. Sent Quotation – WODON Plate',                                                             sta:'On-going 1 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Galang',em:null,ph:'0877-4825-3345',ro:null}] },
  { so:4,  co:'PT. Tira Austenite, Tbk',                      idea:'NM 450 · NM 500 · Q690 · Other Steel',               sub:'Brand Owner Creusabro · Special Steel · Government Projects',syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Plate SA286C & Plate A515 GR 70',                                         sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Yelinda',em:null,ph:'0821-3128-6080',ro:'Head of Operation'},{so:2,nm:'Riezkita',em:null,ph:'0878-8526-3558',ro:'Operation Staff'}] },
  { so:5,  co:'PT. Steel Force Indonesia',                     idea:'NM 450 · NM 500 · Q690',                             sub:'Steel Trader · Steel Fabricator',                          syn:'Import from China Mill',                                 nxt:'1. Send Quotation – NM 450 & Q690',                                                           sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Rahmat',em:null,ph:'0811-9784-414',ro:'Head of Sales'},{so:2,nm:'Yuyun Nurmala',em:null,ph:'0813-8949-2823',ro:'Sales'}] },
  { so:6,  co:'PT. Krupindo Lestari',                          idea:'NM 450 · NM 500 · Q690',                             sub:'Steel Fabricator · Distributor of Quards · Steel Trader',  syn:'Import from China Mill',                                 nxt:'1. Send Quotation – NM 450 & Q690',                                                           sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Johny',em:null,ph:'0877-7756-6969',ro:'Head of Sales'},{so:2,nm:'Selvi',em:null,ph:'0858-8569-0457',ro:'Sales'}] },
  { so:7,  co:'PT. Sanggar Sarana Baja',                       idea:'NM 450 · NM 500 · Q690',                             sub:'Steel Fabricator',                                         syn:'Import from China Mill',                                 nxt:'1. Send Quotation – NM 450, NM 500 & Q690',                                                   sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Julisa',em:null,ph:'0813-1684-5789',ro:'SCM Manager'},{so:2,nm:'Robbie',em:null,ph:'0822-8454-1018',ro:'SCM Staff'}] },
  { so:8,  co:'PT. Global Asia Sorowako',                      idea:'Wearpro',                                             sub:'Steel Fabricator · Steel Distributor · Supplier to VALE',  syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Wearpro (to supply VALE Project)',                                         sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Ibu Andy Nur Asia',em:null,ph:'0812-8506-6449',ro:'Owner'}] },
  { so:9,  co:'PT. Dananjaya Sukses Mandiri',                  idea:'Wearplate',                                           sub:'Steel Distributor',                                        syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – NM 450, NM 500 & Q690 (support PT. Bukit Asam)',                          sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Giyanto Agas',em:null,ph:'0812-8433-575',ro:'Direktur'}] },
  { so:10, co:'PT. Topsco Steel Indonesia (Irma)',              idea:'Wearplate & Other Steel Products',                   sub:'Steel Fabricator · Steel Trader',                          syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – NM 450, NM 500',                                                          sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Andhika',em:null,ph:'0857-1445-2010',ro:'Sales'}] },
  { so:11, co:'PT. Pindad',                                     idea:'Wearplate · HSS · Mildsteel',                        sub:'State-owned — Defense & Security · Industrial Products',   syn:'Import from China Mill · Also sourcing local',          nxt:'1. Registered as Vendor (Eproc base)',                                                         sta:'Manage Eproc',       own:'Irma',   contacts:[{so:1,nm:'Deden M Manaf',em:null,ph:'0813-2153-7573',ro:'SCM'}] },
  { so:12, co:'PT. Timah Tbk (Tin)',                            idea:'Wearplate & Other Steel Products',                   sub:'Mining Company (Bangka Belitung, Riau, Kalimantan)',        syn:'Import from China Mill · Also sourcing local',          nxt:'1. Registered as Vendor (Eproc base) via Pengadaan.com',                                      sta:'Manage Eproc',       own:'Irma',   contacts:[{so:1,nm:'Via E-Proc',em:null,ph:'—',ro:'Pengadaan.com'}] },
  { so:13, co:'Sutindo Project',                                idea:'Wearplate & Other Steel Products',                   sub:'Steel Fabricator · Steel Distributor',                     syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – NM 450, NM 500 & Q690',                                                   sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Sunaryadi',em:null,ph:'0813-3283-8888',ro:'Direktur Sales'}] },
  { so:14, co:'PT. Benteng Anugerah',                           idea:'Wearplate & Other Steel Products',                   sub:'Steel Fabricator · Steel Distributor',                     syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Wearplate',                                                               sta:'On-going 1 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Megawati',em:null,ph:'0821-4003-1882',ro:null},{so:2,nm:'RW Veve',em:null,ph:'0813-3300-1550',ro:null}] },
  { so:15, co:'PT. Persada Nusantara',                          idea:'Wearplate – Japan & Europe Brand',                   sub:'Steel Fabricator · Steel Distributor',                     syn:'Sourcing local',                                        nxt:'1. Send Quotation – JFE Everhard',                                                            sta:'On-going 1 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Esti',em:null,ph:'0813-3283-8888',ro:null},{so:2,nm:'Echa',em:null,ph:'0813-3283-8888',ro:null}] },
  { so:16, co:'PT. Besindo Prima Steel',                        idea:'Wearplate & Other Steel Products',                   sub:'Steel Distributor',                                        syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Wearplate',                                                               sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Indra',em:null,ph:'0821-3560-1918',ro:'Sales'}] },
  { so:17, co:'PT. Archi Indonesia (Gold)',                     idea:'Wearplate & Other Steel Products',                   sub:'Mining Company (Sulawesi Utara)',                           syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – SS304',                                                                   sta:'On-going 1 Inquiry', own:'Jordan', contacts:[{so:1,nm:'Yazid Fadhlurrohman',em:null,ph:'0817-1722-1404',ro:'SCM'},{so:2,nm:'Sylvia Oktaviany',em:null,ph:'—',ro:'SCM'}] },
  { so:18, co:'Hydraxle Perkasa',                               idea:'Wearplate & Other Steel Products',                   sub:'Steel Fabricator – Dump Truck ADR',                        syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Wearplate',                                                               sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Candera Aseng',em:null,ph:'0812-1816-2589',ro:null},{so:2,nm:'Mario',em:null,ph:'0815-1199-1999',ro:null},{so:3,nm:'Devina Gunawan',em:null,ph:'0821-2355-3080',ro:'SCM'},{so:4,nm:'Idi',em:null,ph:'0813-1163-3888',ro:'SCM'}] },
  { so:19, co:'PT. Growth Asia',                                idea:'Wearplate & Other Steel Products',                   sub:'Steel Fabricator',                                         syn:'Import from China Mill · Also sourcing local',          nxt:'1. Send Quotation – Wearplate',                                                               sta:'On-going 1 Inquiry', own:'Irma',   contacts:[{so:1,nm:'Handono',em:null,ph:'0811-642-113',ro:null},{so:2,nm:'Winnie',em:null,ph:'0878-6879-6318',ro:'SCM'},{so:3,nm:'Redman Wijaya',em:null,ph:'—',ro:'Marketing'}] },
];

// ─── SEED FUNCTIONS ──────────────────────────────────────────

async function truncate(c, ...tables) {
  for (const t of tables) await c.query(`TRUNCATE ${t} RESTART IDENTITY CASCADE`);
}

async function seedGlobalManufacturers(c) {
  await truncate(c, 'global_manufacturers');
  for (const r of GLOBAL_MANUFACTURERS)
    await c.query('INSERT INTO global_manufacturers(sort_order,brand,mill_name,country,category) VALUES($1,$2,$3,$4,$5)',
      [r.sort_order,r.brand,r.mill_name,r.country,'global']);
  console.log(`  ✓ global_manufacturers: ${GLOBAL_MANUFACTURERS.length} rows`);
}

async function seedChinaManufacturers(c) {
  await truncate(c, 'china_manufacturers');
  for (const r of CHINA_MANUFACTURERS)
    await c.query('INSERT INTO china_manufacturers(sort_order,brand,mill_name,city_province) VALUES($1,$2,$3,$4)',
      [r.sort_order,r.brand,r.mill_name,r.city_province]);
  console.log(`  ✓ china_manufacturers: ${CHINA_MANUFACTURERS.length} rows`);
}

async function seedTradingOffices(c) {
  await truncate(c, 'trading_offices');
  const total = TRADING_OFFICES.reduce((s,x) => s+x.annual_volume_mt, 0);
  for (const r of TRADING_OFFICES)
    await c.query('INSERT INTO trading_offices(sort_order,company_name,brand,annual_volume_mt,market_share_pct,color_hex) VALUES($1,$2,$3,$4,$5,$6)',
      [r.sort_order,r.company_name,r.brand,r.annual_volume_mt,r.annual_volume_mt/total,r.color_hex]);
  console.log(`  ✓ trading_offices: ${TRADING_OFFICES.length} rows`);
}

async function seedStockists(c) {
  await truncate(c, 'stockists');
  for (const r of STOCKISTS)
    await c.query('INSERT INTO stockists(sort_order,category,company_name,location,annual_volume_mt,size_range,remarks,api_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [r.sort_order,r.category,r.company_name,r.location,r.annual_volume_mt,r.size_range,r.remarks,r.api_status]);
  console.log(`  ✓ stockists: ${STOCKISTS.length} rows (OEM=4, Fab=15, Dist=9)`);
}

async function seedHeavyEquipment(c) {
  await truncate(c, 'heavy_equipment_suppliers');
  for (const r of HEAVY_EQUIPMENT_SUPPLIERS)
    await c.query('INSERT INTO heavy_equipment_suppliers(sort_order,company_name,brand,common_size,type_of_vehicle,est_units_sold,ow_per_unit_mt) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [r.sort_order,r.company_name,r.brand,r.common_size,r.type_of_vehicle,r.est_units_sold,r.ow_per_unit_mt]);
  console.log(`  ✓ heavy_equipment_suppliers: ${HEAVY_EQUIPMENT_SUPPLIERS.length} rows`);
}

async function seedProjectOwners(c) {
  await truncate(c, 'project_owners');
  for (const r of PROJECT_OWNERS)
    await c.query('INSERT INTO project_owners(sort_order,sort_order_label,company_name,commodity,site_mine,common_size,application_notes) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [r.sort_order,r.sort_order_label,r.company_name,r.commodity,r.site_mine,r.common_size,r.application_notes]);
  console.log(`  ✓ project_owners: ${PROJECT_OWNERS.length} rows`);
}

async function seedProductGrades(c) {
  await truncate(c, 'product_grades');
  for (const r of PRODUCT_GRADES)
    await c.query('INSERT INTO product_grades(sort_order,grade_code,technology,category,available_brands,function_desc) VALUES($1,$2,$3,$4,$5,$6)',
      [r.sort_order,r.grade_code,r.technology,r.category,r.available_brands,r.function_desc]);
  console.log(`  ✓ product_grades: ${PRODUCT_GRADES.length} rows`);
}

async function seedPipeline(c) {
  await truncate(c, 'pipeline_opportunities');
  for (const r of PIPELINE) {
    const closeDate = r.pr > 0
      ? new Date(new Date(r.d).getTime() + 120*86400000).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    await c.query(
      `INSERT INTO pipeline_opportunities
         (opportunity_date,customer,location,product,volume_kg,source,buying_price_kg,selling_price_kg,
          transport,financing,payment_term,stage,probability_pct,expected_close_date,sales_owner,notes)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [r.d,r.c,r.l,r.p,r.v,r.s,r.bp,r.sp,r.tr,r.fi,r.pay,r.st,r.pr,closeDate,r.o,r.n]);
  }
  console.log(`  ✓ pipeline_opportunities: ${PIPELINE.length} rows (24 original + 6 new Mar-2026)`);
}

async function seedCRM(c) {
  await truncate(c, 'crm_next_steps','crm_sub_sectors','crm_contacts','crm_accounts');
  for (const a of CRM_ACCOUNTS) {
    const res = await c.query(
      'INSERT INTO crm_accounts(sort_order,company,idea,subsector,synthesis,nextstep,status,owner) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [a.so,a.co,a.idea,a.sub,a.syn,a.nxt,a.sta,a.own]);
    const aid = res.rows[0].id;
    for (const ct of a.contacts)
      await c.query('INSERT INTO crm_contacts(account_id,sort_order,name,email,phone,role) VALUES($1,$2,$3,$4,$5,$6)',
        [aid,ct.so,ct.nm,ct.em,ct.ph,ct.ro]);
    // Insert sub_sectors from idea/sub as single entry
    await c.query('INSERT INTO crm_sub_sectors(account_id,sort_order,sector_name,product_interest) VALUES($1,$2,$3,$4)',
      [aid,1,a.sub,a.idea]);
    await c.query('INSERT INTO crm_next_steps(account_id,sort_order,step_text) VALUES($1,$2,$3)',
      [aid,1,a.nxt]);
  }
  console.log(`  ✓ crm_accounts: ${CRM_ACCOUNTS.length} rows + contacts/sub-sectors/next-steps`);
}

// ─── MAIN ────────────────────────────────────────────────────
async function main() {
  const client = await pool.connect();
  try {
    console.log('🌱 Gunung Prisma CRM v2 — seeding database...\n');
    await client.query('BEGIN');
    await seedGlobalManufacturers(client);
    await seedChinaManufacturers(client);
    await seedTradingOffices(client);
    await seedStockists(client);
    await seedHeavyEquipment(client);
    await seedProjectOwners(client);
    await seedProductGrades(client);
    await seedPipeline(client);
    await seedCRM(client);
    await client.query('COMMIT');
    console.log('\n✅ Seed v2 complete.');
    console.log('   Pipeline: 30 rows | CRM: 19 accounts | Stockists: 28 (4+15+9) | Project Owners: 9');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
main();
