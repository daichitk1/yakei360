// 星の表を作る：npm の d3-celestial（BSD-3-Clause, © 2015 Olaf Frohn。元は XHIP: Anderson & Francis 2012）の data/stars.6.json から、
// 4.7等までで東京から見える星を選び、1つ6文字（赤経2・赤緯2・等級1・色1）に詰めて app/stars.js の TABLE に入れる文字列を出す
// 使い方: node tools/stars.js path/to/stars.6.json
const J = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')), A = []; for (let i = 40; i < 127; i++) if (i !== 92 && i !== 96) A.push(String.fromCharCode(i));
const two = v => A[Math.floor(v / 85)] + A[v % 85], cl = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
const out = J.features.map(f => ({ ra: (f.geometry.coordinates[0] + 360) % 360, de: f.geometry.coordinates[1], m: f.properties.mag, c: +f.properties.bv || 0 })).filter(s => s.m <= 4.7 && s.de > -53).sort((a, b) => a.m - b.m);
process.stdout.write(out.map(s => two(cl(s.ra * 20, 0, 7199)) + two(cl((s.de + 90) * 20, 0, 3600)) + A[cl((s.m + 1.5) * 10, 0, 84)] + A[cl((s.c + .4) * 30, 0, 84)]).join('')); process.stderr.write(out.length + ' stars\n');
