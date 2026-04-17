// Jalankan: node check_server.js
// Script ini mengecek apakah server.js sudah benar

const fs = require('fs');
const path = require('path');

const serverFile = path.join(__dirname, 'server.js');

if (!fs.existsSync(serverFile)) {
  console.error('❌ server.js tidak ditemukan di folder ini:', __dirname);
  process.exit(1);
}

const src = fs.readFileSync(serverFile, 'utf8');

const checks = [
  { label: 'Auth login route',          pattern: "app.post('/api/auth/login'" },
  { label: 'PUT pipeline route',        pattern: "app.put('/api/pipeline/:id'" },
  { label: 'PUT activities route',      pattern: "app.put('/api/activities/:id'" },
  { label: 'console.log debug pipeline',pattern: "[PUT /pipeline]" },
  { label: 'Export Excel endpoint',     pattern: "app.get('/api/export/activities'" },
  { label: 'makeExcel function',        pattern: 'function makeExcel(' },
  { label: 'No duplicate P3 section',   pattern: null }, // special check
  { label: 'Robin in USERS',            pattern: "robin.wijayanto@selarasprima.com" },
];

let allOk = true;
checks.forEach(c => {
  if (c.pattern === null) {
    // Count how many times P3 section appears
    const count = (src.match(/\/\/ ─── P3: SALES PIPELINE/g) || []).length;
    const ok = count === 1;
    console.log((ok ? '✅' : '❌') + ' No duplicate P3 section (found ' + count + ')');
    if (!ok) allOk = false;
    return;
  }
  const ok = src.includes(c.pattern);
  console.log((ok ? '✅' : '❌') + ' ' + c.label);
  if (!ok) allOk = false;
});

console.log('');
if (allOk) {
  console.log('✅ server.js sudah benar! Pastikan sudah restart dengan: node server.js');
} else {
  console.log('❌ server.js ini BUKAN versi terbaru. Ganti dengan file dari output Claude.');
}

// Cek port yang sedang dipakai
console.log('\nFile ini ada di:', serverFile);
console.log('Ukuran file:', src.length, 'bytes');
console.log('Total routes:', (src.match(/^app\.(get|post|put|delete|patch)/gm) || []).length);
