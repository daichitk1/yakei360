// 画面：地図 → 3Dの眺め → 案内
import { qualityFor, nextQuality } from './quality.mjs';
import { Night, readBin } from './scene.js';
import { Sky } from './sky.js';
import { INFO, NAME, CHECKED } from './info.js';
import { MARKS } from './marks.js';

const $ = i => document.getElementById(i), D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mem = { get(k) { try { return localStorage.getItem('yakei.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('yakei.' + k, v); } catch { /* 保存できない環境 */ } } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wideQ = matchMedia('(min-width:900px),(min-width:640px) and (max-height:480px)'), panel = () => innerHeight <= 480 ? 292 : 392, coarse = matchMedia('(pointer:coarse)').matches;
let L = mem.get('lang') ? +mem.get('lang') : (/^ja/i.test(navigator.language || 'ja') ? 0 : 1);

/* ───── 文言 ───── */
const T = {
  title: ['夜景360', 'Yakei 360'], load0: ['街の明かりを灯しています', 'Turning on the city lights'], city: { yokohama: ['横浜', 'Yokohama'], tokyo: ['東京', 'Tokyo'] }, mode: { date: ['デート', 'Date'], photo: ['写真', 'Photo'], tour: ['観光', 'Sightseeing'] },
  chip: { free: ['無料', 'Free'], in: ['屋内', 'Indoor'], near: ['駅5分以内', '≤5 min walk'], all: ['終日入れる', 'Open all night'] }, about: ['このサイトについて', 'About'], lang: ['EN', 'JA'], langL: ['Switch to English', '日本語に切り替える'],
  none: ['条件に合う場所がありません。絞り込みを減らしてください。', 'No places match. Try removing a filter.'], peak: ['今夜の見頃', 'Best tonight'], sunset: ['日の入り', 'sunset'],
  time: [['日没', 'Sunset'], ['青い時間', 'Blue hour'], ['夜', 'Night'], ['深夜', 'Late']], back: ['地図へ戻る', 'Back to map'], lab: ['名所の名前', 'Landmark names'], prev: ['前の場所', 'Previous place'], next: ['次の場所', 'Next place'], zin: ['拡大', 'Zoom in'], zout: ['縮小', 'Zoom out'],
  sky: ['空から見る', 'Fly over the city'], skyT: { yokohama: ['横浜の夜空', 'Above Yokohama'], tokyo: ['東京の夜空', 'Above Tokyo'] }, auto: [['おまかせ', '飛行'], ['Auto', 'pilot']], go_: [['すすむ', 'とまる'], ['Go', 'Stop']], long: [['光跡'], ['Trails']], labS: [['名前'], ['Names']], qual: [['自動', '最高', '軽い'], ['Auto', 'Best', 'Light']], qn: ['画質', 'Quality'], alt: [['低空', 'Low'], ['ヘリ', 'Helicopter'], ['高空', 'High'], ['飛行機', 'Airliner']], altN: ['高度', 'altitude'], fh: [['ドラッグで向きを変える', '軽く押すと画面の文字が消えます'], ['Drag to look and steer', 'Tap to hide the controls']], fhW: [['ドラッグで向きを変える・WASDで移動', 'クリックで画面の文字が消えます'], ['Drag to look, WASD to move', 'Click to hide the controls']],
  hint: [['ドラッグで見回す', 'ピンチで拡大'], ['Drag to look around', 'Pinch to zoom']], hintW: [['ドラッグで見回す', 'ホイールで拡大'], ['Drag to look around', 'Scroll to zoom']], for: { date: ['デートに', 'for a date'], photo: ['写真に', 'for photos'], tour: ['観光に', 'for visitors'] },
  way: ['行き方', 'Getting there'], hours: ['時間', 'Hours'], fee: ['料金', 'Price'], off: ['休み', 'Closed'], warn: ['注意', 'Note'], best: ['見頃', 'Best time'], route: ['経路を見る', 'Directions'], site: ['公式・案内サイト', 'Official / guide site'],
  see: ['ここから見えるもの', 'What you can see'], seeN: ['押すとその方向を向きます。', 'Tap one to face it.'], how: ['楽しみ方', 'How to enjoy it'], score: ['点数の内わけ', 'Score breakdown'], vis: [['よく見える', 'Clear'], ['一部が見える', 'Partly'], ['少しだけ', 'A little']],
  est: ['見立て', 'our estimate'], weight: ['配点', 'weight'], fine: [`営業情報は${CHECKED.replaceAll('-', '/')}に確認しました。出かける前に公式サイトで最新の情報を確かめてください。`, `Visitor information checked on ${CHECKED}. Confirm with the official site before you go.`],
  fail: ['読み込めませんでした', 'Could not load this view'], failP: ['通信状況を確かめて、もう一度お試しください。', 'Check your connection and try again.'], retry: ['もう一度', 'Try again'], canvas: ['夜景の3D。矢印キーで見回せます。', '3D night view. Use the arrow keys to look around.'], free: ['無料', 'Free'], paid: ['有料', 'Paid'], min: [m => `駅から${m}分`, m => `${m} min walk`], bus: [m => `バス停から${m}分`, m => `${m} min from bus`]
};
const t = k => T[k][L], pick = a => a ? a[L] : '';
const PART = {
  see: ['名所の見え方', 'Landmarks in view'], open: ['見晴らし', 'Openness'], light: ['明かりの多さ', 'City lights'], frame: ['写真の主役になる名所', 'Strong subject'], water: ['水面の映り込み', 'Reflections'], near: ['駅からの近さ', 'Easy access'], comfort: ['過ごしやすさ', 'Comfort'], around: ['周辺の食事・店', 'Food and shops nearby']
};
const W = { date: { comfort: 24, see: 20, open: 18, water: 14, near: 14, light: 10 }, photo: { frame: 28, water: 20, light: 18, see: 16, open: 14, near: 4 }, tour: { see: 38, open: 15, around: 14, near: 14, light: 11, comfort: 8 } };
const EST = { comfort: 1, around: 1 };

/* ───── 点数 ───── */
export function parts(s, i) {
  const f = x => Math.round(clamp(x, 0, 100));
  return { see: f(100 * (1 - Math.exp(-s.see / 7))), open: f(28 + 74 * Math.sqrt(s.open)), light: f(30 + 70 * Math.log(s.light / 450) / Math.log(13000 / 450)), frame: f(100 * (1 - Math.exp(-(s.frame + Math.max(0, ...s.marks.map(m => m.w * m.v * Math.min(m.s, 40) / 20))) / 5.4))), water: f(100 * Math.sqrt(s.water / 1600)), near: f(i.bus ? 40 : 103 - 3.6 * i.min), comfort: i.comfort, around: i.near };
}
const total = (p, m) => { let a = 0, b = 0; for (const k in W[m]) { a += W[m][k] * p[k]; b += W[m][k]; } return Math.round(a / b); };

/* ───── 太陽 ───── */
function sunAlt(ms) { const n = ms / 864e5 + 2440587.5 - 2451545, g = (357.529 + .98560028 * n) * D, l = (280.459 + .98564736 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D, e = 23.439 * D, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dc = Math.asin(Math.sin(e) * Math.sin(l)), th = ((18.697374558 + 24.06570982441908 * n) % 24 * 15 + 139.7) * D - ra, f = 35.55 * D; return [Math.asin(Math.sin(f) * Math.sin(dc) + Math.cos(f) * Math.cos(dc) * Math.cos(th)) / D, Math.atan2(-Math.cos(dc) * Math.sin(th), Math.sin(dc) * Math.cos(f) - Math.cos(dc) * Math.cos(th) * Math.sin(f))]; }
const SUN = (() => { const n = new Date(Date.now() + 9 * 36e5), noon = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), 3), r = {}; for (let i = 0; i < 600; i++) { const x = noon + i * 6e4, [a, z] = sunAlt(x); if (r.s == null && a <= -.83) { r.s = x; r.az = z; } if (r.a == null && a <= -4) r.a = x; if (r.b == null && a <= -8) { r.b = x; break; } } return r; })();
const hm = x => { const d = new Date(x + 9 * 36e5); return d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const TIMES = [hm(SUN.s), hm((SUN.a + SUN.b) / 2), hm(SUN.b + 6e6), '23:30'];

/* ───── 状態 ───── */
const S = { city: 'yokohama', mode: 'date', chips: new Set(), spot: null, labels: true, time: 1 };
const cv = $('gl'), DATA = {}, cache = new Map();
let N, M, LIST = [], busy = false, need = 3;
const vw = () => innerWidth, vh = () => innerHeight;
const bar = p => { $('l-b').style.width = Math.round(clamp(p, 0, 1) * 100) + '%'; };
const json = async (c, signal) => DATA[c] ??= await fetch(`data/${c}.json`, { signal }).then(r => { if (!r.ok) throw new Error('json ' + r.status); return r.json(); });

function build() {
  const d = DATA[S.city];
  LIST = Object.keys(d).filter(k => INFO[k]).map(k => { const s = d[k], i = INFO[k], p = parts(s, i); return { k, s, i, p, x: s.x, z: s.z, y: s.y, sc: total(p, S.mode) }; }).sort((a, b) => (a.i.shut || 0) - (b.i.shut || 0) || b.sc - a.sc || b.p.see - a.p.see);
  LIST.forEach(o => { const c = S.chips, i = o.i; o.ok = !(c.has('free') && i.pay || c.has('in') && !i.in || c.has('near') && (i.min > 5 || i.bus) || c.has('all') && !i.all); });
}
const shown = () => LIST.filter(o => o.ok);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const seg = (el, items, cur, fn) => { el.innerHTML = items.map(([k, l]) => `<button data-k="${k}" aria-pressed="${k === cur}">${l}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (b) fn(b.dataset.k); }; };
const access = i => i.bus ? T.bus[L](i.min) : T.min[L](i.min);

/* ───── 地図 ───── */
const TAGS = { yokohama: [['みなとみらい', 'Minato Mirai', -700, -760], ['山手', 'Yamate', 1000, 1650], ['関内', 'Kannai', -60, 900], ['東京湾', 'Tokyo Bay', 2100, -1500]], tokyo: [['皇居', 'Imperial Palace', -300, -2000], ['東京湾', 'Tokyo Bay', 3300, 5600], ['隅田川', 'Sumida River', 3000, -2300], ['新宿', 'Shinjuku', -4900, -3500], ['銀座', 'Ginza', 900, -600]] };
let pinEls = [], tagEls = [];
function paint() {
  build(); document.documentElement.lang = L ? 'en' : 'ja'; const h1 = document.querySelector('h1'); h1.textContent = t('title');
  seg($('city'), Object.entries(T.city).map(([k, v]) => [k, v[L]]), S.city, setCity);
  seg($('mode'), Object.entries(T.mode).map(([k, v]) => [k, v[L]]), S.mode, k => { S.mode = k; mem.set('mode', k); paint(); $('cards').scrollTo({ left: 0, top: 0 }); });
  $('chips').innerHTML = Object.entries(T.chip).map(([k, v]) => `<button data-k="${k}" aria-pressed="${S.chips.has(k)}">${v[L]}</button>`).join('');
  $('lang').textContent = t('lang'); $('lang').setAttribute('aria-label', t('langL')); for (const [i, k] of [['about-b', 'about'], ['back', 'back'], ['prev', 'prev'], ['next', 'next'], ['z-in', 'zin'], ['z-out', 'zout'], ['lab', 'lab']]) { $(i).setAttribute('aria-label', t(k)); $(i).title = t(k); }
  cv.setAttribute('aria-label', t('canvas')); $('sky-b').lastElementChild.textContent = t('sky'); $('city').setAttribute('aria-label', L ? 'City' : '街'); $('mode').setAttribute('aria-label', L ? 'Purpose' : '目的'); $('time').setAttribute('aria-label', L ? 'Time of night' : '時間帯');
  $('peak').innerHTML = `${t('peak')} <b>${hm(SUN.a)}–${hm(SUN.b)}</b>${L ? ` (${t('sunset')} ${hm(SUN.s)})` : `（${t('sunset')} ${hm(SUN.s)}）`}`;
  const A = shown(); $('cards')?.remove(); $('none')?.remove();
  if (A.length) {
    const ol = document.createElement('ol'); ol.id = 'cards'; ol.innerHTML = A.map((o, j) => `<li><button class="card${j < 3 ? ' top' : ''}" data-k="${o.k}"><span class="rk">${j + 1}</span><span class="nm">${pick(o.i.n)}<small>${pick(o.i[S.mode])}</small></span><span class="sc">${o.sc}</span></button></li>`).join('');
    ol.onclick = e => { const b = e.target.closest('.card'); if (b) go(b.dataset.k); }; ol.onpointerover = e => { const b = e.target.closest('.card'); if (b && !coarse) hot(b.dataset.k); }; ol.onpointerleave = () => hot(null); $('bar').append(ol); placeCards();
  } else { const p = document.createElement('p'); p.id = 'none'; p.textContent = t('none'); $('bar').append(p); placeCards(); }
  const box = $('pins'); box.innerHTML = TAGS[S.city].map(g => `<span class="tag">${g[L]}</span>`).join('') + LIST.map(o => { const j = A.indexOf(o); return `<button class="pin${j >= 0 && j < 3 ? ' top' : ''}${o.ok ? '' : ' off'}" data-k="${o.k}" aria-label="${esc(pick(o.i.n))} ${o.sc}"><span>${pick(o.i.s || o.i.n)}</span><b>${o.sc}</b></button>`; }).join('');
  tagEls = [...box.querySelectorAll('.tag')]; pinEls = LIST.map(o => { const e = box.querySelector(`.pin[data-k="${o.k}"]`); return { o, e, s: e.firstChild, b: e.lastChild, w: 0 }; }); pinEls.forEach(p => { p.w = p.s.offsetWidth; p.bw = p.b.offsetWidth; }); tagEls.forEach((e, i) => { e._w = e.offsetWidth; e._p = TAGS[S.city][i]; });
  box.onclick = e => { const b = e.target.closest('.pin'); if (b) go(b.dataset.k); }; need = 3; if (S.spot) sheet();
}
const placeCards = () => { const c = $('cards') || $('none'); if (!c) return; (wideQ.matches ? $('bar') : $('map')).append(c); };
let hotK = null; const hot = k => { hotK = k; need = 3; };
function pins() {
  // 奥のピンの棒は手前の点数の後ろを通るので、手前にかぶるときだけ避ける
  const stems = [], heads = [], cross = (x, y, s) => heads.some(b => b[4] < y && x > b[0] - 2 && x < b[2] + 2 && y - s < b[3] && y > b[1] + 2), over = (a, y) => stems.some(q => q[2] > y && q[0] > a[0] - 3 && q[0] < a[2] + 3 && a[1] < q[2] && a[3] > q[1]);
  const boxes = [], hit = (a, m = 3) => boxes.some(b => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m), w = vw(), h = vh();
  const wide = wideQ.matches; if (!wide) { const q = $('bar').getBoundingClientRect(); boxes.push([0, 0, w, q.bottom]); }
  const A = [...pinEls].sort((a, b) => (b.o.k === hotK) - (a.o.k === hotK) || b.o.ok - a.o.ok || b.o.sc - a.o.sc);
  // 点数の高い順に、重ならない高さを探す。入らなければ小さな灯りにして、近づくと開く
  const up = [];
  for (const p of A) {
    const o = p.o, [x, y, z] = M.screen(o.x, Math.min(o.y, 260) * 1.4, o.z), bw = p.bw, on = z < 1 && x > -60 && x < w + 60 && y > -60 && y < h + 90; p.e.hidden = !on; if (!on) continue;
    const pb = s => [x - bw / 2 - 2, y - s - 38, x + bw / 2 + 2, y - s]; let st = 16, dot = o.k !== hotK;
    const lw = p.w, lx = clamp(x, lw / 2 + 6, w - lw / 2 - 6), lb = s => [lx - lw / 2, y - s - 62, lx + lw / 2, y - s - 40], top = p.e.classList.contains('top'); let lab = false;
    if (top) for (const s of [16, 44, 72, 100, 128]) if (!hit(pb(s), 1) && !hit(lb(s), 1) && !over(pb(s), y) && !over(lb(s), 0) && !cross(x, y, s)) { st = s; dot = false; lab = true; break; }
    if (!lab && o.ok) for (const s of top ? [16, 44, 72, 100, 128, 156] : [16, 44, 72, 100]) if (!hit(pb(s), 1) && !over(pb(s), y) && !cross(x, y, s)) { st = s; dot = false; break; }
    if (lab) boxes.push(lb(st));
    if (dot) boxes.push([x - 9, y - 18, x + 9, y]); else { boxes.push(pb(st)); heads.push([...pb(st), y]); stems.push([x, y - st, y]); up.push([p, x, y, st, lab]); }
    p.e.classList.toggle('dot', dot); p.s.style.visibility = 'hidden'; p.e.style.setProperty('--st', st + 'px'); p.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; p.e.style.zIndex = o.k === hotK ? 999 : Math.round(y);
  }
  for (const [p, x, y, st, lab] of up) {
    const lw = p.w, lx = clamp(x, lw / 2 + 6, w - lw / 2 - 6), q = [lx - lw / 2, y - st - 62, lx + lw / 2, y - st - 40], ok = lab || p.o.k === hotK || p.o.ok && !hit(q, 1) && !over(q, 0); if (ok && !lab) boxes.push(q);
    p.s.style.visibility = ok ? '' : 'hidden'; p.s.style.transform = `translateX(${lx - x}px)`;
  }
  for (const e of tagEls) { const g = e._p, [x, y, z] = M.screen(g[2], 0, g[3]), q = [x - e._w / 2, y - 10, x + e._w / 2, y + 10], ok = z < 1 && !hit(q, 4); e.style.visibility = ok ? '' : 'hidden'; e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
}
const tilt = () => vh() > vw() ? .5 : .82;
const pad = () => wideQ.matches ? { l: panel() + 38, r: 96, t: vh() <= 480 ? 80 : 110, b: vh() <= 480 ? 30 : 60 } : { l: 34, r: 34, t: $('bar').offsetHeight + 74, b: 215 };
// 前に開いている途中で落ちていたら、次は軽い表示で開く
let gT = 0, contextLost = false;
function guard() {
  mem.set('open', '1');
  clearTimeout(gT);
  gT = setTimeout(() => mem.set('open', '0'), 9000);
}
addEventListener('pagehide', () => {
  // WebGL 消失後の再読み込みでも pagehide が発火する。次の起動まで保護を残す。
  if (!contextLost) mem.set('open', '0');
});

// 画面遷移中のリクエストだけを中断する。共有の遠景と先読みは別に管理する。
let navigation;
function cancel() {
  navigation?.abort();
  navigation = null;
  busy = false;
  $('l-r').hidden = true; $('l-r').onclick = null; $('load').classList.add('out');
  if (!F.on && !S.spot) {
    $('map').style.opacity = '';
    if (M._back) { [M.tx, M.tz, M.dist, M.pad] = M._back; M._back = null; need = 3; }
  }
}
function begin() {
  cancel();
  busy = true;
  navigation = new AbortController();
  return navigation.signal;
}
function finish(signal) {
  if (signal !== navigation?.signal) return;
  navigation.abort();
  navigation = null;
  busy = false;
}
async function setCity(c, quiet, retry = () => setCity(c)) {
  if (contextLost) return false;
  if (S.spot) leave(false);
  if (F.on) land(false);
  const signal = begin(); guard(); const L0 = $('load'), first = !DATA[c] || !M?.data[c];
  if (first && !quiet) { $('l-t').textContent = T.city[c][L]; $('l-p').textContent = t('load0'); bar(0); L0.classList.remove('out'); }
  try {
    await M.open(c, n => { if (!signal.aborted) bar(n / ({ yokohama: coarse ? 1.9e6 : 3.3e6, tokyo: coarse ? 7.4e6 : 1.02e7 }[c]) * .95); }, signal, json(c, signal));
    if (signal.aborted) return false;
    S.city = c;
    mem.set('city', c);
    hotK = null;
    paint();
    M.pts = LIST;
    M.tilt = tilt();
    M.home(vw(), vh(), pad());
    M.clamp();
    $('cards')?.scrollTo({ left: 0, top: 0 });
    need = 3;
    if (!quiet) {
      draw(0);
      L0.classList.add('out');
    }
    // 地図の URL だけでは、別の都市を読み込んだ後に戻る先を判別できない。
    if (!location.hash) {
      try { history.replaceState({ ...history.state, yakeiCity: c }, ''); }
      catch { /* 履歴へ保存できない環境では現在の都市を使う */ }
    }
    return true;
  } catch (e) {
    if (signal.aborted) return false;
    if (quiet) throw e;
    fail(e, retry);
    return false;
  } finally { finish(signal); }
}
function fail(e, again) { console.error(e); $('load').classList.remove('out'); $('l-t').textContent = t('fail'); $('l-p').textContent = t('failP'); bar(0); const b = $('l-r'); b.hidden = false; b.textContent = t('retry'); b.onclick = () => { b.hidden = true; again(); }; }

/* ───── 3Dの眺め ───── */
const view = { yaw: 0, pitch: 0, fov: 60, vy: 0, vp: 0, to: null, tt: 2 };
// 先読み中に同じ地点が開かれた場合は、進行中の通信を再利用する。
const prefetching = new Map();
function prefetch(k) {
  if (prefetching.has(k) || cache.has(k) || busy) return;
  const job = bin(k).finally(() => prefetching.delete(k));
  prefetching.set(k, job);
  job.catch(() => 0);
}
// 完了した地点だけを LRU に保持する。展開後のバイト数で制限。
const bin = async (k, on, signal) => {
  const data = cache.get(k) || await (prefetching.get(k) || readBin(`data/${k}.json`, on, signal));
  signal?.throwIfAborted();
  cache.delete(k); cache.set(k, data);
  let bytes = [...cache.values()].reduce((n, d) => n + d.bytes, 0);
  while (cache.size > 4 || bytes > 24 * 1024 ** 2) {
    const key = cache.keys().next().value;
    bytes -= cache.get(key).bytes; cache.delete(key);
  }
  return data;
};
function setHash(key) {
  if (location.hash.slice(1) === key) return true;
  const hash = '#' + key;
  try { history.pushState(key ? null : { yakeiCity: S.city }, '', hash); }
  catch {
    // hashchange が遷移を開始するので、呼び出し側では二重に開始しない。
    location.hash = hash;
    return false;
  }
  return true;
}
const baseFov = () => { const a = vw() / vh(); return a < .75 ? 37 : a < 1.2 ? 50 : 62; };
async function go(k, push = true) {
  if (contextLost || !Object.hasOwn(INFO, k)) return;
  const o = LIST.find(q => q.k === k);
  // 読み込み中もブラウザの「戻る」で中断できるよう、履歴を先に確定する。
  if (!o || (push && !setHash(k))) return;
  if (F.on) land(false);
  const signal = begin();
  const from = S.spot, L0 = $('load'); $('l-t').textContent = pick(o.i.n); $('l-p').textContent = pick(o.i[S.mode]); bar(0);
  try {
    const job = bin(k, (n, tt) => { if (!signal.aborted) bar(n / (o.s.b || tt || 1.2e6) * .9); }, signal); job.catch(() => 0);
    if (!from && !calm) { const m = M, a = [m.tx, m.tz, m.dist], pd = { ...m.pad }; M._back = [...a, pd]; $('map').style.opacity = 0; await tween(650, e => { if (signal.aborted) return; m.tx = a[0] + (o.x - a[0]) * e; m.tz = a[1] + (o.z - a[1]) * e; m.dist = a[2] * Math.pow(Math.max(420 / a[2], .06), e); m.pad = { l: pd.l * (1 - e), r: pd.r * (1 - e), t: pd.t * (1 - e), b: pd.b * (1 - e) }; draw(performance.now() / 1e3); }); if (signal.aborted) return; }
    L0.classList.remove('out'); await sleep(from ? 260 : 60); const data = await job;
    if (signal.aborted) return;
    await N.load(data, S.city, undefined, signal);
    if (signal.aborted) return;
    bar(1);
    S.spot = k;
    N.u.uSunAz.value = SUN.az;
    Object.assign(view, { yaw: hero(o), pitch: pitch0(o), fov: baseFov() * (o.i.wide || 1), vy: 0, vp: 0, to: null });
    if (!from) view.tt = N.t = S.time;
    else N.setTime(view.tt);
    $('map').hidden = true;
    $('view').hidden = false;
    document.title = `${pick(o.i.n)} | ${t('title')}`;
    sheet(true);
    N.setTime(view.tt);
    N.yaw = view.yaw;
    N.pitch = view.pitch;
    N.fov = view.fov;
    need = 3;
    draw(performance.now() / 1e3);
    await sleep(30);
    if (signal.aborted) return;
    L0.classList.add('out');
    hint();
    if (kb) cv.focus({ preventScroll: true });
    const i = shown().findIndex(q => q.k === k), nx = shown()[(i + 1) % shown().length]; if (nx && nx.k !== k && !navigator.connection?.saveData) setTimeout(() => S.spot === k && prefetch(nx.k), 2500);
  } catch (e) {
    if (signal.aborted) return;
    cache.delete(k);
    cancel();
    fail(e, () => go(k, push));
  } finally { finish(signal); }
}
// 最初に向く方角：画角の中に、よく見える名所がいちばん多く入る向き
function hero(o) {
  if (o.i.look != null) return (o.i.look[+(vw() > vh())] ?? o.i.look) * D;
  const a = vw() / vh(), h = Math.tan(baseFov() * D / 2), half = a >= 1 ? baseFov() / 2 : Math.atan(h / .62 * a) / D, lim = wideQ.matches ? half * .55 : half * .86; let best = o.s.face ?? 0, bv = -1;
  for (let y = 0; y < 360; y++) { let v = 0; for (const m of o.s.marks) { const d = Math.abs((m.az - y + 540) % 360 - 180); if (d < lim) v += m.w * m.v * (3 + Math.min(m.s, 12)) * (1 - .45 * d / lim); } if (v > bv) { bv = v; best = y; } }
  return best * D;
}
const pitch0 = o => (o.i.pit ?? (o.y > 80 ? (vh() > vw() ? -6 : -8) : (vh() > vw() ? 7 : 6))) * D;
function leave(push = true) {
  if (contextLost) return;
  cancel();
  if (!S.spot) {
    if (push) setHash('');
    return;
  }
  S.spot = null;
  $('view').hidden = true;
  $('map').hidden = false;
  $('map').style.opacity = '';
  document.title = t('title');
  if (push) setHash('');
  if (M._back) {
    [M.tx, M.tz, M.dist, M.pad] = M._back;
    M._back = null;
  } else {
    M.home(vw(), vh(), pad());
  }
  paint();
  N.clear();
  N.setTime(2);
  need = 3;
}
const sleep = ms => new Promise(r => setTimeout(r, ms)), tween = (ms, f) => new Promise(r => { const a = performance.now(), g = () => { const x = Math.min(1, (performance.now() - a) / ms); f(x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); x < 1 ? requestAnimationFrame(g) : r(); }; g(); });
let hinted = 0; function hint() { const e = $('hint'); if (hinted) { e.hidden = true; return; } hinted = 1; const a = T[coarse ? 'hint' : 'hintW'][L]; e.innerHTML = a.join('<br>'); e.hidden = false; e.style.opacity = 1; const off = () => { e.style.opacity = 0; setTimeout(() => e.hidden = true, 500); }; setTimeout(off, 4200); cv.addEventListener('pointerdown', off, { once: true }); }
function step(d) { const A = shown(); if (!A.length) return; const i = A.findIndex(q => q.k === S.spot); go(A[(i + d + A.length) % A.length].k); }

/* ───── 案内 ───── */
let mks = [];
function sheet(reset) {
  const o = LIST.find(q => q.k === S.spot); if (!o) return; const i = o.i, A = shown(), r = A.indexOf(o) + 1;
  $('v-nm').textContent = pick(i.n); $('v-sub').textContent = pick(i.a) + (r ? (L ? ` · No. ${r} ${T.for[S.mode][1]}` : `　${T.for[S.mode][0]} ${r}位`) : '');
  $('i-c').textContent = pick(i[S.mode]); $('i-s').innerHTML = `${o.sc}<small>${T.mode[S.mode][L]}</small>`; $('i-m').textContent = [i.pay ? t('paid') : t('free'), access(i), i.in ? T.chip.in[L] : ''].filter(Boolean).join(L ? ' · ' : '・');
  seg($('time'), T.time.map((a, j) => [String(j), `${a[L]}<small>${TIMES[j]}</small>`]), String(S.time), k => { S.time = +k; [...$('time').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); need = 90; });
  const row = (k, v) => v ? `<dt>${t(k)}</dt><dd>${v}</dd>` : '', q = `${o.s.lat},${o.s.lon}`, ms = [...o.s.marks].sort((a, b) => b.w * b.v * b.s - a.w * a.v * a.s), km = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';
  const w = W[S.mode], sum = Object.values(w).reduce((a, b) => a + b);
  $('body').innerHTML = `<dl>${row('way', pick(i.way))}${row('hours', pick(i.h))}${row('fee', pick(i.fee))}${row('off', pick(i.off))}${row('best', `${hm(SUN.a)}–${hm(SUN.b)}`)}${row('warn', pick(i.warn))}</dl>
  <div class="go"><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${q}" target="_blank" rel="noopener">${t('route')}</a><a href="${i.url}" target="_blank" rel="noopener">${t('site')}</a></div>
  <h3>${t('see')}</h3><p class="fine" style="margin:0 0 8px">${t('seeN')}</p><div class="see">${ms.map(m => `<button data-az="${m.az}" data-el="${m.el}"><span>${pick(NAME[m.k])}</span><small>${km(m.d)}</small><i>${T.vis[m.v > .75 ? 0 : m.v > .4 ? 1 : 2][L]}</i></button>`).join('')}</div>
  <h3>${t('how')}</h3><dl>${['date', 'photo', 'tour'].map(m => `<dt>${T.mode[m][L]}</dt><dd>${pick(i[m])}</dd>`).join('')}</dl>
  <h3>${t('score')}</h3>${Object.keys(w).sort((a, b) => w[b] - w[a]).map(k => `<div class="bar${EST[k] ? ' est' : ''}"><span>${PART[k][L]}<em>${t('weight')} ${Math.round(w[k] / sum * 100)}%${EST[k] ? (L ? ', ' : '・') + t('est') : ''}</em></span><b>${o.p[k]}</b><i><u style="width:${o.p[k]}%"></u></i></div>`).join('')}
  <p class="fine">${t('fine')}</p>`;
  $('body').querySelector('.see').onclick = e => { const b = e.target.closest('button'); if (!b) return; face(+b.dataset.az * D, +b.dataset.el * D); if (!wideQ.matches) open_(false); };
  if (reset) { open_(false); $('body').scrollTop = 0; }
  $('marks').innerHTML = ms.map(m => `<div class="mk">${pick(NAME[m.k])}<small>${km(m.d)}</small></div>`).join(''); mks = ms.map((m, j) => { const e = $('marks').children[j]; return { m, e, w: e.offsetWidth, h: e.offsetHeight }; }); $('marks').hidden = !S.labels; measure(); need = 3;
}
const face = (az, el) => { let d = (az - view.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; view.vy = view.vp = 0; view.to = [view.yaw + d, clamp(el * .5 + (vh() > vw() ? .03 : 0), -.5, .4), Math.min(view.fov, baseFov() * .8)]; need = 90; };
const open_ = v => { $('info').classList.toggle('open', v); $('grab').setAttribute('aria-expanded', v); $('body').inert = !v && !wideQ.matches; };
const measure = () => { if (wideQ.matches) { document.documentElement.style.setProperty('--peek', '0px'); $('body').inert = false; } else { document.documentElement.style.setProperty('--peek', $('grab').offsetHeight + 'px'); $('body').inert = !$('info').classList.contains('open'); } };
function marks() {
  if (!S.labels) return; const boxes = [], w = N.w, h = N.h, R = wideQ.matches ? w - panel() - 24 : w, top = $('top').getBoundingClientRect().bottom, sd = $('side').getBoundingClientRect(); boxes.push([0, 0, w, top], [sd.left, sd.top, sd.right, sd.bottom]);
  for (const q of mks) {
    const p = N.project(q.m.az * D, q.m.el * D); let ok = false;
    if (p && p[0] > 8 && p[0] < R - 8 && p[1] < h - 60) for (const l of [16, 48, 80, 112]) { const x = clamp(p[0], q.w / 2 + 4, R - q.w / 2 - 4), b = [x - q.w / 2, p[1] - l - q.h - 4, x + q.w / 2, p[1] - 4]; if (Math.abs(x - p[0]) > q.w / 2) break; if (!boxes.some(c => b[0] < c[2] + 6 && b[2] > c[0] - 6 && b[1] < c[3] + 3 && b[3] - (l - 8) > c[1] - 3)) { boxes.push([b[0], b[1], b[2], b[1] + q.h]); q.e.style.setProperty('--l', l + 'px'); q.e.style.transform = `translate(${x}px,${p[1] - 4}px) translate(-50%,-100%)`; ok = true; break; } }
    q.e.style.visibility = ok ? '' : 'hidden';
  }
  const hf = Math.atan(Math.tan(N.cam.fov * D / 2) * N.cam.aspect), C = $('comp'), cw = C.clientWidth; [...C.children].forEach((e, j) => { let d = (j * Math.PI / 4 - view.yaw) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const on = Math.abs(d) < hf * 1.05; e.hidden = !on; if (on) e.style.left = (w / 2 - (N.shift || 0) + Math.tan(d) / Math.tan(hf) * w / 2) / cw * 100 + '%'; });
}

/* ───── 空から見る ───── */
const ALT = [130, 380, 1000, 2900], TOUR = {
  yokohama: [[1000, 2250], [420, 1250], [-150, 350], [-1050, -350], [-1000, -1500], [250, -1750], [1600, -900], [2600, 400], [2700, 1700], [1900, 2500]],
  tokyo: [[2100, 5100], [1250, 4200], [150, 2900], [-1700, 1700], [-3300, 1500], [-5600, 700], [-6500, -1200], [-5600, -3400], [-3300, -2700], [-900, -3300], [1400, -2900], [3700, -5700], [5900, -4600], [4200, -2100], [2300, 400], [1600, 2300], [2600, 4300]]
};
const F = { on: false, auto: true, go: true, alt: 1, s: 0, oy: 0, op: 0, vy: 0, vp: 0, sp: 0, lab: true }; let curve = null, fm = [];
const makeCurve = c => { const P = TOUR[c], n = P.length, L = []; let s = 0, last = null; const at = u => { const i = Math.floor(u), f = u - i, q = k => P[(i + k + n) % n], h = d => { const [a, b, c, e] = [-1, 0, 1, 2].map(k => q(k)[d]); return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f * f * f); }; return [h(0), h(1)]; }; for (let i = 0; i <= n * 60; i++) { const p = at(i / 60 % n); if (last) s += Math.hypot(p[0] - last[0], p[1] - last[1]); L.push([s, ...p]); last = p; } return { c, L, len: s, at(d) { d = ((d % s) + s) % s; let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; L[m][0] > d ? b = m : a = m; } const k = (d - L[a][0]) / (L[b][0] - L[a][0] || 1); return [L[a][1] + (L[b][1] - L[a][1]) * k, L[a][2] + (L[b][2] - L[a][2]) * k]; } }; };
const wrap = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
async function fly(push = true) {
  if (contextLost || F.on || !M.pts) return;
  if (push && !setHash('sky-' + S.city)) return;
  if (S.spot) leave(false);
  const signal = begin();
  try {
    guard();
    M.near();
    $('map').style.opacity = 0;
    await tween(calm ? 1 : 420, () => 0);
    if (signal.aborted) return;
    const c = curve = makeCurve(S.city), p = c.at(0), q = c.at(160);
    F.on = true;
    F.auto = true;
    F.go = true;
    F.s = 0;
    F.oy = F.op = F.vy = F.vp = 0;
    F.sp = 30;
    M._home = [M.tx, M.tz, M.dist, { ...M.pad }];
    M.fly = { x: p[0], z: p[1], y: ALT[F.alt], yaw: Math.atan2(q[0] - p[0], -(q[1] - p[1])), pitch: -.2, roll: 0 };
    M.fov = 58;
    view.tt = S.time = 2;
    N.setTime(2);
    $('map').hidden = true;
    $('fly').hidden = false;
    $('fly').classList.remove('clean');
    flyUI();
    document.title = `${T.skyT[S.city][L]} | ${t('title')}`;
    need = 3;
    const h = $('f-hint'); h.innerHTML = T[coarse ? 'fh' : 'fhW'][L].join('<br>'); h.hidden = false; h.style.opacity = 1; setTimeout(() => { h.style.opacity = 0; setTimeout(() => h.hidden = true, 500); }, 5200);
  } catch (e) {
    if (signal.aborted) return;
    if (F.on) land(false); else cancel();
    fail(e, () => fly(push));
  } finally { finish(signal); }
}
function land(push = true) {
  if (contextLost) return;
  cancel();
  if (!F.on) {
    if (push) setHash('');
    return;
  }
  F.on = false;
  M.fly = null;
  M.v.uLong.value = 0;
  $('fly').hidden = true;
  $('map').hidden = false;
  $('map').style.opacity = '';
  [M.tx, M.tz, M.dist, M.pad] = M._home;
  N.setTime(2);
  document.title = t('title');
  if (push) setHash('');
  paint();
  need = 3;
}
function flyUI() {
  $('f-nm').textContent = T.skyT[S.city][L]; $('f-back').setAttribute('aria-label', t('back')); const b = (i, h, on) => { $(i).innerHTML = h; if (on != null) $(i).setAttribute('aria-pressed', on); };
  b('f-auto', T.auto[L].join('<br>'), F.auto); b('f-go', T.go_[L][F.go ? 1 : 0]); b('f-long', T.long[L][0], M.v.uLong.value > 0); b('f-lab', T.labS[L][0], F.lab); b('f-q', `${t('qn')}<br>${T.qual[L][Q.m]}`);
  seg($('f-alt'), T.alt.map((a, j) => [String(j), `${a[L]}<small>${ALT[j].toLocaleString()} m</small>`]), String(F.alt), k => { F.alt = +k; flyUI(); need = 9; }); seg($('f-time'), T.time.map((a, j) => [String(j), `${a[L]}<small>${TIMES[j]}</small>`]), String(S.time), k => { S.time = +k; flyUI(); need = 90; });
  const K = Object.keys(MARKS[S.city]).filter(k => NAME[k] && !['shinjuku', 'marunouchi', 'threetowers'].includes(k)); $('f-marks').innerHTML = K.map(k => `<div class="mk">${pick(NAME[k])}</div>`).join(''); fm = K.map((k, j) => { const e = $('f-marks').children[j]; return { k, e, p: MARKS[S.city][k], w: e.offsetWidth }; }); $('f-marks').hidden = !F.lab;
}
const HT = { landmark: 300, wheel: 116, queens: 175, intercon: 145, baybridge: 178, akarenga: 24, marinetower: 112, hikawa: 40, osan: 22, tokyotower: 358, skytree: 638, rainbow: 130, tochou: 285, roppongi: 270, azabudai: 335, shibuya: 262, fuji: 128, tokyost: 48, gate: 92 };
function flyStep(dt) {
  const f = M.fly, k = 1 - Math.exp(-dt * 1.1), base = Math.max(24, Math.min(150, 20 + f.y * .055)); F.sp += ((F.go ? base : 0) - F.sp) * k; const drag = ptr.size > 0;
  if (!drag) { F.oy += F.vy * dt; F.op += F.vp * dt; const d = Math.exp(-dt * 3); F.vy *= d; F.vp *= d; }
  let tx = f.x, tz = f.z, yaw = f.yaw, roll = 0;
  if (F.auto) { F.s += F.sp * dt; const p = curve.at(F.s), q = curve.at(F.s + 90 + f.y * .12), r = curve.at(F.s + 300 + f.y * .3); tx = p[0]; tz = p[1]; const h = Math.atan2(q[0] - p[0], -(q[1] - p[1])), h2 = Math.atan2(r[0] - q[0], -(r[1] - q[1])); F.h = F.h == null ? h : F.h + wrap(h - F.h) * k; roll = -Math.max(-.12, Math.min(.12, wrap(h2 - h) * .22)); yaw = F.h + F.oy; }
  else { F.h = null; yaw = F.oy; let mx = 0, mz = F.sp; const v = base * 1.7; if (keys.has('w')) mz += v; if (keys.has('s')) mz -= v; if (keys.has('a')) mx -= v; if (keys.has('d')) mx += v; tx += (Math.sin(yaw) * mz + Math.cos(yaw) * mx) * dt; tz += (-Math.cos(yaw) * mz + Math.sin(yaw) * mx) * dt; const [X, Z, W, H] = M.data[S.city].box; tx = clamp(tx, X + 300, X + W - 300); tz = clamp(tz, Z + 300, Z + H - 300); }
  if (keys.size) { const r = .9 * dt; if (keys.has('ArrowLeft')) F.oy -= r; if (keys.has('ArrowRight')) F.oy += r; if (keys.has('ArrowUp')) F.op += r * .6; if (keys.has('ArrowDown')) F.op -= r * .6; }
  F.op = clamp(F.op, -1.15, .75); const hd = Math.atan2(tx - f.x, -(tz - f.z)), mv = Math.hypot(tx - f.x, tz - f.z) > .01 ? hd : yaw, ah = Math.max(80, F.sp * 5); let top = 0; for (const e of [0, .35, .7, 1]) top = Math.max(top, M.top(tx + Math.sin(mv) * ah * e, tz - Math.cos(mv) * ah * e)); const gy = Math.max(ALT[F.alt] + M.height(tx, tz) * .8, top + 38), ky = 1 - Math.exp(-dt * (gy > f.y ? .9 : .45));
  f.x = tx; f.z = tz; f.y += (gy - f.y) * ky; const bp = -((vh() > vw() ? .21 : .16) + .19 * clamp(Math.log(f.y / 130) / Math.log(2900 / 130), 0, 1)); f.pitch += (clamp(bp + F.op, -1.35, .6) - f.pitch) * (drag ? 1 : 1 - Math.exp(-dt * 9)); f.yaw = drag || !F.auto ? yaw : f.yaw + wrap(yaw - f.yaw) * (1 - Math.exp(-dt * 6)); f.roll += (roll - (f.roll || 0)) * k;
  M.fov += ((F.fov || 58) - M.fov) * (1 - Math.exp(-dt * 8)); if (F.go || Math.abs(F.vy) + Math.abs(F.vp) > .002 || keys.size || Math.abs(gy - f.y) > .5 || F.sp > .2) need = Math.max(need, 2);
}
function flyMarks() {
  $('f-sub').textContent = `${t('altN')} ${(Math.round(M.fly.y / 10) * 10).toLocaleString()} m`; if (!F.lab) return; const B = [], w = vw(), h = vh(), c = M.cam.position;
  for (const q of fm.map(q => [Math.hypot(q.p[0] - c.x, q.p[1] - c.z), q]).sort((a, b) => a[0] - b[0])) { const [d, m] = q, [x, y, z] = M.screen(m.p[0], HT[m.k] || 60, m.p[1]), b = [x - m.w / 2, y - 40, x + m.w / 2, y - 8], ok = z < 1 && d < 9000 && d > 60 && x > m.w / 2 && x < w - m.w / 2 && y > 100 && y < h - 170 && !(x > w - 110 && y < 330) && !B.some(e => b[0] < e[2] + 8 && b[2] > e[0] - 8 && b[1] < e[3] + 4 && b[3] > e[1] - 4); if (ok) { B.push(b); m.e.style.transform = `translate(${x}px,${y - 4}px) translate(-50%,-100%)`; m.e.style.opacity = clamp((9000 - d) / 2500, 0, 1); } m.e.style.visibility = ok ? '' : 'hidden'; }
}
const Q = { m: +(mem.get('q') || 0) };
let qualityState, sampling = false;
function quality() {
  qualityState = qualityFor(Q.m, devicePixelRatio, coarse, M.lite);
  sampling = false;
  N.u.uHQ.value = qualityState.hq;
  M.q = qualityState.map;
  resizeRenderer();
}

/* ───── 描画 ───── */
let last = null, cost = 16, t0 = performance.now();
let hiddenAt = document.hidden ? t0 : null;
document.addEventListener('visibilitychange', () => {
  sampling = false;
  last = null;
  if (document.hidden) {
    hiddenAt = performance.now();
    keys.clear();
    ptr.clear();
    pinch = 0;
  } else {
    if (hiddenAt !== null) t0 += performance.now() - hiddenAt;
    hiddenAt = null;
    need = 3;
  }
});
function draw(now) {
  if (!S.spot && !M.scene) return;
  const map = !S.spot; if (map) { N.render(now, M); F.on ? flyMarks() : pins(); } else { N.yaw = view.yaw; N.pitch = view.pitch; N.fov = view.fov; N.shift = wideQ.matches ? (panel() + 16) / 2 : 0; N.render(now); marks(); }
}
function resizeRenderer() {
  const w = vw(), h = vh(), { dpr } = qualityState;
  if (N.w !== w || N.h !== h || N.dpr !== dpr) N.size(w, h, dpr);
  need = 3;
}

function resize() {
  sampling = false;
  resizeRenderer();
  placeCards();
  if (F.on) flyUI();
  measure();
  if (M.pts) {
    M.tilt = tilt();
    if (!F.on && !S.spot) M.home(vw(), vh(), pad());
    if (S.spot) M._back = null;
  }
  if (S.spot) view.fov = clamp(view.fov, 20, 95);
}
function loop(ts) {
  if (contextLost) return;
  requestAnimationFrame(loop);
  if (document.hidden || busy || !M?.pts) {
    sampling = false;
    last = null;
    return;
  }
  const iv = last === null ? 0 : ts - last;
  const dt = Math.min(.06, iv / 1000), v = view;
  if (F.on) { flyStep(dt); if (Math.abs(v.tt - S.time) > .003) { v.tt = calm ? S.time : v.tt + (S.time - v.tt) * (1 - Math.exp(-dt * 2.2)); N.setTime(v.tt); need = Math.max(need, 2); } }
  else if (S.spot) {
    if (v.to) { const k = 1 - Math.exp(-dt * 5); v.yaw += (v.to[0] - v.yaw) * k; v.pitch += (v.to[1] - v.pitch) * k; v.fov += (v.to[2] - v.fov) * k; need = Math.max(need, 2); if (Math.abs(v.to[0] - v.yaw) + Math.abs(v.to[1] - v.pitch) < .002) v.to = null; }
    if (!ptr.size && (Math.abs(v.vy) + Math.abs(v.vp) > .002)) { v.yaw += v.vy * dt; v.pitch = clamp(v.pitch + v.vp * dt, -1.2, 1.2); const k = Math.exp(-dt * 3.2); v.vy *= k; v.vp *= k; need = Math.max(need, 2); }
    if (keys.size) { const r = v.fov * D * .7 * dt; if (keys.has('ArrowLeft')) v.yaw -= r; if (keys.has('ArrowRight')) v.yaw += r; if (keys.has('ArrowUp')) v.pitch = clamp(v.pitch + r, -1.2, 1.2); if (keys.has('ArrowDown')) v.pitch = clamp(v.pitch - r, -1.2, 1.2); need = Math.max(need, 2); }
    if (Math.abs(v.tt - S.time) > .003) { v.tt = calm ? S.time : v.tt + (S.time - v.tt) * (1 - Math.exp(-dt * 3.2)); N.setTime(v.tt); need = Math.max(need, 2); }
  } else if (Math.abs(M.vx || 0) + Math.abs(M.vz || 0) > 1 && !ptr.size) { M.tx += M.vx * dt; M.tz += M.vz * dt; M.clamp(); const k = Math.exp(-dt * 4.5); M.vx *= k; M.vz *= k; need = 2; }
  const active = need > 0, gap = active ? 0 : calm || (!S.spot && !F.on) ? 1e9 : clamp(cost * 2.2, 45, 1200); // 止まっている間は水面と車の灯りだけをゆっくり
  if (!active) sampling = false;
  if (last !== null && iv < gap - 4) return;
  last = ts;
  if (active) need--;
  if (iv < 2000 && (active ? sampling : iv > gap * 1.6)) {
    cost += ((active ? iv : iv - gap) - cost) * .15;
  }
  const previous = qualityState;
  qualityState = nextQuality(previous, active && sampling ? iv : null);
  sampling = active;
  if (qualityState.dpr !== previous.dpr) {
    M.q = qualityState.map;
    resizeRenderer();
  }
  // サイズ変更はキャンバスを消すので、同じフレームのうちに描き直す。
  draw((ts - t0) / 1000 + 100);
}

/* ───── 操作 ───── */
let kb = false; addEventListener('keydown', () => kb = true, true); addEventListener('pointerdown', () => kb = false, true);
const ptr = new Map(), keys = new Set(); let pinch = 0, lastT = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); view.vy = view.vp = 0; view.to = null; M.vx = M.vz = 0; pinch = 0; F.vy = F.vp = 0; F.mv = 0; F.t0 = e.timeStamp; lastT = e.timeStamp; if (S.spot && !wideQ.matches) open_(false); });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p || busy) return; const q = [e.clientX, e.clientY], dt = Math.max(.008, (e.timeStamp - lastT) / 1000);
  if (ptr.size === 1) {
    if (F.on) { const k = M.cam.fov * D / N.h, dx = (p[0] - q[0]) * k, dy = (q[1] - p[1]) * k; F.oy += dx; F.op += dy; F.vy = F.vy * .6 + dx / dt * .4; F.vp = F.vp * .6 + dy / dt * .4; lastT = e.timeStamp; F.mv = (F.mv || 0) + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); }
    else if (S.spot) { const k = N.cam.fov * D / N.h, dx = (p[0] - q[0]) * k, dy = (q[1] - p[1]) * k; view.yaw += dx; view.pitch = clamp(view.pitch + dy, -1.2, 1.2); view.vy = view.vy * .6 + dx / dt * .4; view.vp = view.vp * .6 + dy / dt * .4; lastT = e.timeStamp; }
    else { const a = [M.tx, M.tz]; M.drag(p[0], p[1], q[0], q[1]); M.vx = (M.vx || 0) * .6 + (M.tx - a[0]) / dt * .4; M.vz = (M.vz || 0) * .6 + (M.tz - a[1]) / dt * .4; lastT = e.timeStamp; }
  }
  ptr.set(e.pointerId, q);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; view.vy = view.vp = 0; }
  need = 3;
});
const up = e => { if (F.on && e.type === 'pointerup' && ptr.size === 1 && F.mv < 8 && e.timeStamp - F.t0 < 350) $('fly').classList.toggle('clean'); ptr.delete(e.pointerId); if (e.timeStamp - lastT > 90) F.vy = F.vp = 0; pinch = 0; if (e.timeStamp - lastT > 90) { view.vy = view.vp = 0; M.vx = M.vz = 0; } if (calm) view.vy = view.vp = M.vx = M.vz = 0; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function zoom(k, x = vw() / 2, y = vh() / 2) { if (F.on) F.fov = clamp((F.fov || 58) * k, 18, 85); else if (S.spot) { view.fov = clamp(view.fov * k, 12, 95); view.to = null; } else M.zoomAt(k, x, y); need = 3; }
addEventListener('wheel', e => { if (e.target !== cv && !e.target.closest?.('#pins')) return; e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016), e.clientX, e.clientY); }, { passive: false });
cv.addEventListener('dblclick', e => { if (!S.spot && !F.on) { M.zoomAt(.55, e.clientX, e.clientY); need = 3; } });
cv.addEventListener('keydown', e => { if (F.on) { const c = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (/^(w|a|s|d|Arrow.+)$/.test(c)) { e.preventDefault(); if (/^[wasd]$/.test(c) && F.auto) { F.auto = false; F.oy = M.fly.yaw; F.go = false; flyUI(); } keys.add(c); need = 3; } } else if (e.key.startsWith('Arrow')) { e.preventDefault(); if (S.spot) keys.add(e.key); else { const k = M.dist * .06; M.tx += e.key === 'ArrowRight' ? k : e.key === 'ArrowLeft' ? -k : 0; M.tz += e.key === 'ArrowDown' ? k : e.key === 'ArrowUp' ? -k : 0; M.clamp(); need = 3; } } else if (e.key === '+' || e.key === '=') zoom(.85); else if (e.key === '-') zoom(1.18); });
addEventListener('keyup', e => { keys.delete(e.key); keys.delete(e.key.toLowerCase()); }); addEventListener('blur', () => keys.clear());
addEventListener('keydown', e => { if (e.key === 'Escape' && F.on) land(); else if (e.key === 'Escape' && S.spot && !$('about').open) { if ($('info').classList.contains('open')) open_(false); else leave(); } });
$('sky-b').onclick = () => { fly(); cv.focus({ preventScroll: true }); }; $('f-back').onclick = () => land(); $('f-auto').onclick = () => { F.auto = !F.auto; if (F.auto) { let b = 1e12; for (const [s, x, z] of curve.L) { const d = (x - M.fly.x) ** 2 + (z - M.fly.z) ** 2; if (d < b) { b = d; F.s = s; } } F.oy = 0; F.go = true; if (b > 2.5e5) M.fly.y = Math.max(M.fly.y, ALT[F.alt]); } else F.oy = M.fly.yaw; flyUI(); need = 9; }; $('f-go').onclick = () => { F.go = !F.go; flyUI(); need = 9; };
$('f-long').onclick = () => { M.v.uLong.value = 1 - M.v.uLong.value; flyUI(); need = 3; }; $('f-lab').onclick = () => { F.lab = !F.lab; flyUI(); need = 3; }; $('f-q').onclick = () => { Q.m = (Q.m + 1) % 3; mem.set('q', Q.m); quality(); flyUI(); need = 3; };
$('z-in').onclick = () => zoom(.62); $('z-out').onclick = () => zoom(1.6); $('back').onclick = () => leave(); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('lab').onclick = () => { S.labels = !S.labels; $('lab').setAttribute('aria-pressed', S.labels); $('marks').hidden = !S.labels; need = 3; };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; S.chips.has(k) ? S.chips.delete(k) : S.chips.add(k); const x = $('chips').scrollLeft; paint(); $('chips').scrollLeft = x; };
$('lang').onclick = () => { L = 1 - L; mem.set('lang', L); $('comp').innerHTML = ''; compass(); paint(); if (!S.spot) document.title = t('title'); };
$('grab').onclick = () => { if (!wideQ.matches) open_(!$('info').classList.contains('open')); };
{ let y0 = null; const g = $('grab'); g.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true }); g.addEventListener('touchend', e => { const d = e.changedTouches[0].clientY - y0; if (Math.abs(d) > 24 && !wideQ.matches) { e.preventDefault(); open_(d < 0); } }); }
const compass = () => { $('comp').innerHTML = (L ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['北', '北東', '東', '南東', '南', '南西', '西', '北西']).map(c => `<span>${c}</span>`).join(''); };
$('about-b').onclick = () => { const d = $('about'); d.innerHTML = ABOUT[L]; d.showModal(); d.scrollTop = 0; const h = d.querySelector('h2'); h.tabIndex = -1; h.style.outline = 'none'; h.focus(); d.querySelector('button').onclick = () => d.close(); }; $('about').onclick = e => { if (e.target === $('about')) $('about').close(); };
const fromHash = async () => {
  if (contextLost) return;
  const k = location.hash.slice(1), sk = /^sky-(yokohama|tokyo)$/.exec(k);
  cancel();
  if (F.on && sk?.[1] === S.city) return;
  if (F.on) land(false);
  if (S.spot && k === S.spot) return;
  const savedCity = history.state?.yakeiCity;
  const mapCity = !k && Object.hasOwn(CITY, savedCity) ? savedCity : S.city;
  const c = sk?.[1] || Object.keys(T.city).find(c => CITY[c].includes(k)) || mapCity;
  if (S.spot && (!INFO[k] || c !== S.city)) leave(false);
  if ((!M.pts || c !== S.city) && !await setCity(c, false, fromHash)) return;
  if (location.hash.slice(1) !== k) return;
  if (sk) fly(false); else if (INFO[k]) go(k, false);
};
// 同じ履歴移動で popstate と hashchange が続くので、フラグメント変更だけを扱う。
addEventListener('hashchange', fromHash);
const KEYS = Object.keys(INFO), CITY = { yokohama: KEYS.slice(0, 21), tokyo: KEYS.slice(21) };
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => resize(), 80); });
const ABOUT = [`<h2>このサイトについて</h2><p>横浜と東京の夜景スポット42か所を、目的に合わせて点数で並べ、その場所に立ったときの眺めを3Dで再現しています。</p>
<h3>点数の出し方</h3><p>国土交通省の3D都市モデル「PLATEAU」の建物を使い、それぞれの場所から360度の見え方を計算しました。名所が建物に隠れないか、空がどれだけ開けているか、明かりがどれだけ視界に入るか、水面にどれだけ映るかを数にしています。過ごしやすさと周辺の店は、制作側の見立てです。</p>
<h3>実際と違うところ</h3><p>建物の位置と高さは実データです。建物の用途は東京がPLATEAUの記録、横浜は用途地域と規模からの推定です。窓明かり、街路灯の位置、看板、車、電車、空、水面は推定と演出で、写真ではありません。市街の外側の灯りは、駅の分布から作った推定です。東京タワーや観覧車など一部の名所は形を作り直しました。木、看板、新しい建物、工事中の場所は、実際と異なることがあります。</p>
<h3>データの出典</h3><p>3D都市モデル（Project PLATEAU、国土交通省、CC BY 4.0）横浜市2020・2024年度、東京都23区2020・2023・2024年度を加工。取得には <a href="https://github.com/yukkygtr-blip/plateau-city-glb" target="_blank" rel="noopener">plateau-city-glb</a> と <a href="https://github.com/pixelx-jp/plateau-bridge" target="_blank" rel="noopener">plateau-bridge</a> を利用。横浜の道路の一部は © OpenStreetMap contributors（ODbL）。駅の位置は <a href="https://github.com/Seo-4d696b75/station_database" target="_blank" rel="noopener">station_database</a>（CC BY-SA 4.0）。遠い海岸線は Natural Earth。高速道路の線形と水ぎわは国土地理院「地理院地図」を加工。地面と屋上の色、木の位置は国土地理院<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>「全国最新写真（シームレス）」を夜向けに加工。描画は three.js。</p><p style="margin-top:10px">このサイトは個人の制作で、国土交通省や各施設とは関係ありません。</p><button>閉じる</button>`,
`<h2>About</h2><p>42 night-view spots in Yokohama and Tokyo, ranked by what you are there for, each with a 3D re-creation of the view from that exact place.</p>
<h3>How places are scored</h3><p>Using building data from PLATEAU, Japan’s national 3D city model, we computed the full 360° view from every spot: whether landmarks are blocked, how open the sky is, how many lights are in view and how much reflects in water. Comfort and nearby shops are our own estimates.</p>
<h3>What differs from reality</h3><p>Building positions and heights are real data. Building uses come from PLATEAU in Tokyo and are inferred from zoning and size in Yokohama. Window lights, street-light positions, signs, traffic, trains, sky and water are estimated or simulated, not photographs. Lights beyond the city are estimated from station locations. Some landmarks, such as Tokyo Tower and the Ferris wheel, were remodelled by hand. Trees, signs, new buildings and construction sites may differ.</p>
<h3>Data</h3><p>3D city model: Project PLATEAU, MLIT Japan, CC BY 4.0 (Yokohama FY2020 and FY2024, Tokyo FY2020, FY2023 and FY2024), modified. Obtained via <a href="https://github.com/yukkygtr-blip/plateau-city-glb" target="_blank" rel="noopener">plateau-city-glb</a> and <a href="https://github.com/pixelx-jp/plateau-bridge" target="_blank" rel="noopener">plateau-bridge</a>. Expressway routes and shorelines adapted from GSI Maps. Ground and roof colours and tree positions adapted from <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">GSI Tiles</a> seamless aerial photos (Geospatial Information Authority of Japan). Distant coastline: Natural Earth. Some Yokohama roads © OpenStreetMap contributors (ODbL). Station positions: <a href="https://github.com/Seo-4d696b75/station_database" target="_blank" rel="noopener">station_database</a> (CC BY-SA 4.0). Rendered with three.js.</p><p style="margin-top:10px">An independent project, not affiliated with MLIT or any venue.</p><button>Close</button>`];

/* ───── はじめる ───── */
(async () => {
  try { N = new Night(cv, coarse); } catch (e) { console.error(e); $('l-t').textContent = L ? '3D is not available here' : '3Dを表示できません'; $('l-p').textContent = L ? 'Please open this page in an up-to-date browser with WebGL 2.' : 'WebGL 2 に対応した新しいブラウザで開いてください。'; return; }
  M = new Sky(N, coarse); M.lite = mem.get('open') === '1'; M.onMore = () => { need = 3; }; N.setTime(2); quality(); $('l-t').textContent = t('title'); $('l-p').textContent = t('load0'); compass(); document.title = t('title');
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    contextLost = true;
    cancel();
    clearTimeout(gT);
    mem.set('open', '1');
    fail(new Error('context lost'), () => location.reload());
  });
  const hk = location.hash.slice(1), mc = mem.get('city'), mm = mem.get('mode'); if (W[mm]) S.mode = mm; const sk = /^sky-(yokohama|tokyo)$/.exec(hk); const c = sk ? sk[1] : INFO[hk] ? (CITY.tokyo.includes(hk) ? 'tokyo' : 'yokohama') : CITY[mc] ? mc : 'yokohama';
  const fz = N.facades(() => { need = 3; }).catch(e => console.warn(e)); S.city = c; await fromHash(); window.yakei.fz = fz; measure(); requestAnimationFrame(loop); if (!sk && !INFO[hk] && !calm) setTimeout(() => shown()[0] && !S.spot && prefetch(shown()[0].k), 3000);
  document.fonts?.ready.then(() => { if (M.pts && !S.spot) paint(); measure(); });
})();
window.yakei = { S, F, fly, land, flyStep, get LIST() { return LIST; }, go, leave, setCity, view, draw, get N() { return N; }, get M() { return M; }, parts, total, busy: () => busy, stop() { busy = true; } };
