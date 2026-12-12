// Pakai: node set-name.js "Nama Aplikasimu"
const fs = require('fs');
const name = process.argv.slice(2).join(' ').trim();
if (!name) { console.log('Pakai: node set-name.js "Nama Aplikasimu"'); process.exit(1); }
const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';
fs.writeFileSync('config.json', JSON.stringify({ appName: name }, null, 2));
const p = JSON.parse(fs.readFileSync('package.json', 'utf8'));
p.productName = name; p.name = slug;
p.build.productName = name; p.build.appId = 'com.' + slug.replace(/-/g, '') + '.app';
fs.writeFileSync('package.json', JSON.stringify(p, null, 2));
console.log('Nama diubah menjadi:', name);
