// ====== Hoa Viên Online — bản hoàn chỉnh (thời tiết + code giới hạn lượt + AI) ======
import { CFG } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, updateDoc, onSnapshot, collection, addDoc, deleteDoc, query, where, orderBy, limit, getDocs, serverTimestamp, enableIndexedDbPersistence, runTransaction } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp(CFG), auth = getAuth(app), db = getFirestore(app);
enableIndexedDbPersistence(db).catch(() => {});

const $ = s => document.querySelector(s);
const on = (sel, ev, fn) => { const e = $(sel); if (e) e[ev] = fn; return e; };
let tt;
function toast(m) { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
const UOK = n => /^[a-z0-9_]{3,15}$/i.test(n);
const emailOf = n => n.toLowerCase() + '@hoavien.app';
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NO_ACC = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();

/* ---------- Cây trồng (10 loại) ---------- */
const sv = (b, s) => `<svg viewBox="0 0 64 64" width="${s}" height="${s}">${b}</svg>`;
const RAW = [
  { id: 'ca', n: 'Cà rốt', p: 20, s: 30, l: 1, q: 2, c: '#ff8a2b', d: 'Nhanh, dễ trồng. Phù hợp người mới.',
    a: '<path d="M32 60V44" stroke="#3fae4a" stroke-width="4" stroke-linecap="round"/><ellipse cx="25" cy="44" rx="8" ry="4.5" fill="#5fd068" transform="rotate(-25 25 44)"/><ellipse cx="39" cy="44" rx="8" ry="4.5" fill="#5fd068" transform="rotate(25 39 44)"/><path d="M22 24Q32 16 42 24Q38 46 32 56Q26 46 22 24Z" fill="#ff8a2b"/><path d="M26 30L32 40M38 30L32 40" stroke="#c96a10" stroke-width="1.5"/>' },
  { id: 'lu', n: 'Lúa mì', p: 60, s: 60, l: 2, q: 3, c: '#e8b830', d: 'Chín vàng óng, bán rất chạy.',
    a: '<path d="M32 60V34" stroke="#3fae4a" stroke-width="4" stroke-linecap="round"/><g fill="#f2c94c"><ellipse cx="20" cy="30" rx="5" ry="9"/><ellipse cx="32" cy="20" rx="5" ry="9"/><ellipse cx="44" cy="30" rx="5" ry="9"/><ellipse cx="26" cy="38" rx="4" ry="7"/><ellipse cx="38" cy="38" rx="4" ry="7"/></g>' },
  { id: 'ct', n: 'Cà chua', p: 150, s: 90, l: 3, q: 2, c: '#e8372c', d: 'Đỏ mọng, năng suất ổn định.',
    a: '<path d="M32 60V36" stroke="#3fae4a" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="36" r="18" fill="#e8372c"/><circle cx="25" cy="29" r="5" fill="#ff6b5e"/><path d="M32 18L38 24M32 18L26 24" stroke="#3fae4a" stroke-width="3"/>' },
  { id: 'dau', n: 'Dâu tây', p: 350, s: 120, l: 4, q: 3, c: '#ef3b5a', d: 'Ngọt thơm, giá trị cao.',
    a: '<path d="M32 60V44" stroke="#3fae4a" stroke-width="4" stroke-linecap="round"/><ellipse cx="24" cy="46" rx="9" ry="5" fill="#5fd068" transform="rotate(-25 24 46)"/><ellipse cx="40" cy="46" rx="9" ry="5" fill="#5fd068" transform="rotate(25 40 46)"/><path d="M14 26Q32 14 50 26Q46 50 32 58Q18 50 14 26Z" fill="#ef3b5a"/><g fill="#ffd54a"><circle cx="22" cy="34" r="1.8"/><circle cx="32" cy="38" r="1.8"/><circle cx="42" cy="34" r="1.8"/><circle cx="28" cy="46" r="1.8"/><circle cx="36" cy="46" r="1.8"/></g>' },
  { id: 'bi', n: 'Bí ngô', p: 800, s: 180, l: 5, q: 1, c: '#ff8a1f', d: 'To lớn, bán được rất nhiều xu.',
    a: '<ellipse cx="32" cy="44" rx="22" ry="16" fill="#ff8a1f"/><path d="M32 28V44" stroke="#c96a10" stroke-width="2.5"/><path d="M18 44Q32 32 46 44" stroke="#c96a10" stroke-width="2" fill="none"/><path d="M32 28L38 22" stroke="#3fae4a" stroke-width="3" stroke-linecap="round"/>' },
  { id: 'hd', n: 'Hướng dương', p: 1800, s: 240, l: 6, q: 2, c: '#ffd21f', d: 'Hoa mặt trời rực rỡ.',
    a: '<path d="M32 60V26" stroke="#3fae4a" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="26" r="9" fill="#6b3f1d"/><g fill="#ffd21f"><ellipse cx="32" cy="11" rx="4.5" ry="8"/><ellipse cx="32" cy="41" rx="4.5" ry="8"/><ellipse cx="17" cy="26" rx="8" ry="4.5"/><ellipse cx="47" cy="26" rx="8" ry="4.5"/><ellipse cx="21" cy="15" rx="4.5" ry="8" transform="rotate(45 21 15)"/><ellipse cx="43" cy="15" rx="4.5" ry="8" transform="rotate(-45 43 15)"/><ellipse cx="21" cy="37" rx="4.5" ry="8" transform="rotate(-45 21 37)"/><ellipse cx="43" cy="37" rx="4.5" ry="8" transform="rotate(45 43 37)"/></g>' },
  { id: 'nh', n: 'Nho', p: 3000, s: 300, l: 8, q: 4, c: '#8b3a9e', r: 1, d: 'Hiếm · sai quả · lợi nhuận cao.',
    a: '<path d="M32 60V28" stroke="#5a8a35" stroke-width="3.5" stroke-linecap="round"/><path d="M32 28Q22 22 20 14" stroke="#5a8a35" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#8b3a9e"><circle cx="32" cy="36" r="5"/><circle cx="26" cy="40" r="5"/><circle cx="38" cy="40" r="5"/><circle cx="32" cy="46" r="5"/><circle cx="26" cy="50" r="4.5"/><circle cx="38" cy="50" r="4.5"/><circle cx="32" cy="54" r="4"/></g>' },
  { id: 'dh', n: 'Dưa hấu', p: 5000, s: 360, l: 10, q: 1, c: '#3a8a35', r: 1, d: 'Hiếm · siêu lợi nhuận.',
    a: '<ellipse cx="32" cy="42" rx="22" ry="17" fill="#3a8a35"/><path d="M13 42Q32 27 51 42" stroke="#2a6a25" stroke-width="2.5" fill="none"/><path d="M17 50Q32 38 47 50" stroke="#2a6a25" stroke-width="2.5" fill="none"/><path d="M32 25L38 19" stroke="#3fae4a" stroke-width="3" stroke-linecap="round"/>' },
  { id: 'hh', n: 'Hoa hồng', p: 8000, s: 420, l: 12, q: 3, c: '#d13058', r: 1, d: 'Hiếm · quý phái · thu nhập cao.',
    a: '<path d="M32 60V26" stroke="#3fae4a" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="24" cy="42" rx="8" ry="4" fill="#5fd068" transform="rotate(-25 24 42)"/><ellipse cx="40" cy="42" rx="8" ry="4" fill="#5fd068" transform="rotate(25 40 42)"/><circle cx="32" cy="20" r="13" fill="#d13058"/><circle cx="32" cy="20" r="9" fill="#e84a72"/><circle cx="32" cy="20" r="5" fill="#f47a98"/>' },
  { id: 'sen', n: 'Sen', p: 15000, s: 600, l: 15, q: 1, c: '#f59ac0', r: 1, d: 'Huyền thoại · cực phẩm.',
    a: '<ellipse cx="32" cy="54" rx="18" ry="4.5" fill="#4a9a5f"/><path d="M32 46Q23 36 27 30Q32 32 32 42Z" fill="#f59ac0"/><path d="M32 46Q41 36 37 30Q32 32 32 42Z" fill="#f59ac0"/><path d="M32 46Q32 30 32 24Q36 32 32 46Z" fill="#ffb8d4"/><circle cx="32" cy="34" r="3" fill="#ffd54a"/>' },
];
const CR = RAW.map(c => ({ ...c, v: Math.round(c.p * 1.5), sv: Math.round(c.p * 1.5 / c.q), x: Math.ceil(c.p / 4) }));
const by = id => CR.find(c => c.id === id);

const NEWPL = n => Array.from({ length: n }, () => null);
const lvl = xp => Math.floor(Math.sqrt(Math.max(0, +xp || 0) / 40)) + 1;
const dur = p => { const c = p && by(p.k); return c ? c.s * 1000 * (p.w ? .75 : 1) : 0; };
const left = p => { const d = dur(p); return (d && p && Number.isFinite(+p.t)) ? (+p.t + d - Date.now()) : 0; };
const fmt = ms => { const s = Math.ceil(Math.max(0, ms) / 1000); return s >= 3600 ? Math.floor(s / 3600) + 'g ' + Math.floor(s % 3600 / 60) + 'p' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- Thời tiết & đột biến ---------- */
const WSLOT = 120000;
const WEATHER = [
  { id: 'wet', n: 'Mưa rào', ic: '🌧️', w: 30, mul: 2, ch: 0.40, dur: 70, d: 'Mưa mát tưới cây, cơ hội thành Ướt' },
  { id: 'wind', n: 'Gió mát', ic: '🍃', w: 24, mul: 1.5, ch: 0.32, dur: 70, d: 'Gió thổi nhẹ, cơ hội thành Xanh tươi' },
  { id: 'heat', n: 'Nắng gắt', ic: '🔥', w: 16, mul: 3, ch: 0.16, dur: 55, d: 'Nắng nóng, cơ hội thành Chín nắng' },
  { id: 'snow', n: 'Tuyết rơi', ic: '❄️', w: 10, mul: 4, ch: 0.09, dur: 55, d: 'Tuyết phủ, cơ hội thành Đóng băng' },
  { id: 'storm', n: 'Sấm sét', ic: '⚡', w: 6, mul: 8, ch: 0.035, dur: 40, d: 'Sét đánh, cơ hội thành Nhiễm điện' },
  { id: 'rainbow', n: 'Cầu vồng', ic: '🌈', w: 3, mul: 10, ch: 0.02, dur: 45, d: 'Cầu vồng hiếm, cơ hội thành Bảy sắc' },
  { id: 'blood', n: 'Trăng máu', ic: '🌕', w: 1.5, mul: 15, ch: 0.012, dur: 40, d: 'Trăng máu huyền bí, cơ hội thành Huyết nguyệt' },
  { id: 'aurora', n: 'Cực quang', ic: '🌌', w: 0.8, mul: 20, ch: 0.008, dur: 40, d: 'Cực quang cực hiếm, cơ hội thành Cực quang' },
];
const WX = id => WEATHER.find(w => w.id === id);
const WMUL = ids => (ids || []).reduce((m, id) => m * (WX(id) ? WX(id).mul : 1), 1);
const WLBL = ids => (ids || []).map(id => WX(id) ? WX(id).ic + ' ' + WX(id).n : '').join(' + ');
function srng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function weatherOfSlot(slot) {
  const R = srng(slot + 1), tot = WEATHER.reduce((a, w) => a + w.w, 0);
  let r = R() * tot, pick = WEATHER[0];
  for (const w of WEATHER) { r -= w.w; if (r <= 0) { pick = w; break; } }
  const startAt = slot * WSLOT;
  return { w: pick, slot, startAt, endAt: startAt + pick.dur * 1000 };
}
function currentWeather() {
  const now = Date.now(), s = Math.floor(now / WSLOT), ev = weatherOfSlot(s);
  return now < ev.endAt ? ev : null;
}

/* ---------- Trạng thái ---------- */
let me = null, G = null, unsubMe = null, unsubFriends = {}, friendsDocs = {}, lastLv = 0;
let unsubReq = null, unsubAcc = null, unsubInbox = null, unsubChat = null;
let modalUnsubs = [], reqDocs = [];
let wxCls = '', wxKey = '';

const DEF = () => ({
  username: '', c: 50, xp: 0, n: 6, sel: 'ca', seeds: { ca: 5 }, pl: NEWPL(6),
  harv: 0, mus: 1, friends: [], tut: 0, inv: {}, fert: 0, mis: null, ach: {},
  lastDay: '', items: { can: 0 }, totals: { harv: 0, earn: 0, plant: 0, sold: 0, water: 0 }, redeemed: []
});
const newGarden = () => ({ ...DEF(), lastActive: serverTimestamp(), createdAt: serverTimestamp() });

/* ---------- Nhiệm vụ hằng ngày ---------- */
const MIS_DAILY = [
  { id: 'dh', n: 'Thu hoạch', t: 'harvest', lo: 5, hi: 15 },
  { id: 'dp', n: 'Trồng cây', t: 'plant', lo: 5, hi: 15 },
  { id: 'dw', n: 'Tưới nước', t: 'water', lo: 3, hi: 10 },
  { id: 'ds', n: 'Bán nông sản', t: 'sold', lo: 5, hi: 15 },
  { id: 'db', n: 'Mua hạt giống', t: 'bought', lo: 3, hi: 10 },
];
function makeDaily() {
  const pool = [...MIS_DAILY].sort(() => Math.random() - .5).slice(0, 3);
  return {
    date: todayStr(),
    list: pool.map(m => {
      const c = m.lo + Math.floor(Math.random() * (m.hi - m.lo + 1));
      return { id: m.id, type: m.t, tg: c, pg: 0, done: 0, claimed: 0, rc: c * 12, rx: c * 3, label: m.n + ' ' + c + ' lần' };
    })
  };
}
function normalizeGarden(raw, user) {
  const base = DEF();
  const src = (raw && typeof raw === 'object') ? raw : {};
  const g = { ...base, ...src };
  g.username = (typeof g.username === 'string' && g.username.trim()) ? g.username.trim() : (user && user.email ? user.email.split('@')[0] : 'NongDan');
  g.c = Number.isFinite(+g.c) ? Math.max(0, Math.floor(+g.c)) : 50;
  g.xp = Number.isFinite(+g.xp) ? Math.max(0, Math.floor(+g.xp)) : 0;
  g.n = Number.isFinite(+g.n) ? Math.max(6, Math.min(12, Math.floor(+g.n))) : 6;
  if (!by(g.sel)) g.sel = 'ca';
  g.seeds = (g.seeds && typeof g.seeds === 'object') ? { ...g.seeds } : { ca: 5 };
  if (typeof g.seeds.ca !== 'number') g.seeds.ca = 0;
  g.inv = (g.inv && typeof g.inv === 'object') ? { ...g.inv } : {};
  g.fert = Number.isFinite(+g.fert) ? Math.max(0, Math.floor(+g.fert)) : 0;
  g.harv = Number.isFinite(+g.harv) ? Math.max(0, Math.floor(+g.harv)) : 0;
  g.mus = g.mus ? 1 : 0;
  g.friends = Array.isArray(g.friends) ? [...new Set(g.friends.filter(x => typeof x === 'string'))] : [];
  g.ach = (g.ach && typeof g.ach === 'object') ? { ...g.ach } : {};
  g.items = (g.items && typeof g.items === 'object') ? { can: 0, ...g.items } : { can: 0 };
  g.totals = { harv: 0, earn: 0, plant: 0, sold: 0, water: 0, ...(g.totals || {}) };
  g.redeemed = Array.isArray(g.redeemed) ? [...new Set(g.redeemed.map(x => String(x).toUpperCase()))] : [];
  g.lastDay = typeof g.lastDay === 'string' ? g.lastDay : '';
  g.tut = Number.isFinite(+g.tut) ? +g.tut : 0;

  let pl = Array.isArray(g.pl) ? g.pl.slice(0, g.n) : [];
  while (pl.length < g.n) pl.push(null);
  pl = pl.map(p => {
    if (!p || typeof p !== 'object') return null;
    const c = by(p.k);
    if (!c) return null;
    const t = Number.isFinite(+p.t) ? +p.t : Date.now();
    return {
      k: c.id,
      t,
      w: p.w ? 1 : 0,
      m: Array.isArray(p.m) ? p.m.filter(id => WX(id)).slice(0, 3) : [],
      ec: Number.isFinite(+p.ec) ? +p.ec : undefined
    };
  });
  g.pl = pl;

  if (!g.mis || g.mis.date !== todayStr() || !Array.isArray(g.mis.list)) {
    g.mis = makeDaily();
    g.lastDay = todayStr();
  }
  return g;
}

let saveTimer = null;
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!me || !G) return;
    const patch = { c: G.c, xp: G.xp, n: G.n, sel: G.sel, seeds: G.seeds, pl: G.pl, harv: G.harv, mus: G.mus, inv: G.inv, fert: G.fert, mis: G.mis, ach: G.ach, lastDay: G.lastDay, items: G.items, totals: G.totals, redeemed: G.redeemed, lastActive: serverTimestamp() };
    updateDoc(doc(db, 'users', me.uid), patch).catch(() => {});
  }, 900);
}
function addCoins(n) {
  if (!G) return;
  G.c += n;
  if (!G.totals) G.totals = {};
  G.totals.earn = (G.totals.earn || 0) + n;
}

/* ---------- Âm thanh ---------- */
let AC = null, mg = null, started = false;
const fq = m => 440 * 2 ** ((m - 69) / 12);
function tn(ty, m, t, d, v, dst) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = ty; o.frequency.value = fq(m);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + .015);
  g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(dst || AC.destination);
  o.start(t); o.stop(t + d + .05);
}
function ting() {
  if (!AC || AC.state !== 'running' || !G || !G.mus) return;
  const T = AC.currentTime;
  tn('sine', 96, T, .16, .32);
  tn('sine', 103, T + .07, .42, .26);
}
function sfx(k) {
  if (!AC || AC.state !== 'running' || !G || !G.mus) return;
  const T = AC.currentTime;
  const q = {
    plant: [[52, 0, .14]],
    water: [[84, 0, .09], [88, .08, .09]],
    coin: [[84, 0, .1], [91, .09, .1], [96, .18, .18]],
    err: [[45, 0, .18]],
    buy: [[76, 0, .08], [83, .07, .12]],
    sell: [[88, 0, .08], [95, .08, .15]],
    levelup: [[72, 0, .15], [76, .12, .15], [79, .24, .15], [84, .36, .3]],
    mis: [[88, 0, .1], [92, .1, .12], [96, .2, .2]],
    wx: [[60, 0, .22], [64, .15, .22], [67, .3, .4]],
  }[k] || [];
  q.forEach(a => tn('triangle', a[0], T + a[1], a[2] + .1, .28));
}
function ico() {
  const b = $('#mu');
  if (b) b.textContent = G && G.mus && AC && AC.state === 'running' ? '🔊' : '🔇';
}
function buildMusic() {
  if (started || !AC) return;
  started = true;
  const bpm = 96 + (Math.random() * 10 | 0), b = 60 / bpm, T = AC.currentTime;
  const CH = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
        BS = [48, 55, 57, 53], SC = [0, 2, 4, 7, 9];
  mg = AC.createGain();
  mg.gain.setValueAtTime(0, T);
  mg.gain.linearRampToValueAtTime(.38, T + 1.5);
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 20;
  comp.ratio.value = 4;
  comp.attack.value = .005;
  comp.release.value = .25;
  const lp = AC.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 4200;
  mg.connect(comp); comp.connect(lp); lp.connect(AC.destination);
  let k = 2, n = 0, next = T + .3;
  function bar(t, i) {
    tn('sine', BS[i], t, 1.3 * b, .22, mg);
    tn('sine', BS[i], t + 2 * b, 1.3 * b, .16, mg);
    for (let j = 0; j < 8; j++) {
      if (Math.random() < .5) {
        k = Math.max(0, Math.min(4, k + [-2, -1, 0, 1, 2][Math.random() * 5 | 0]));
        tn('triangle', 72 + SC[k], t + j * b / 2, .5 * b, .13, mg);
      }
    }
  }
  setInterval(() => {
    while (next < AC.currentTime + 2) {
      bar(next, n % 4); next += 4 * b; n++;
    }
  }, 250);
}
function music() {
  if (!G || !G.mus) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); }
  catch (e) { return; }
  AC.resume().then(() => {
    if (AC.state === 'running' && !started) buildMusic();
    ico();
  }).catch(() => {});
}
on('#mu', 'onclick', () => {
  if (!G) return;
  G.mus = G.mus ? 0 : 1; queueSave();
  if (G.mus) music(); else if (AC) AC.suspend().then(ico);
  ico();
});
['pointerdown', 'touchend'].forEach(e => addEventListener(e, () => {
  if (G && G.mus && (!AC || AC.state !== 'running')) music();
}, { passive: true }));

/* ---------- Môi trường ---------- */
function updateSky() {
  const orb = $('#orb'), sky = $('#sky'), wtt = $('#wtt');
  if (!sky) return;
  const hh = new Date().getHours();
  let bg, o, ic;
  if (hh >= 5 && hh < 8) { bg = 'linear-gradient(#f4a460,#ffd5b0)'; o = '🌅'; ic = '🌅 Bình minh'; }
  else if (hh >= 8 && hh < 17) { bg = 'linear-gradient(#7ec8e3,#c4ecff)'; o = '☀️'; ic = '☀️ Nắng'; }
  else if (hh >= 17 && hh < 19) { bg = 'linear-gradient(#e8a060,#ffd0a0)'; o = '🌇'; ic = '🌇 Hoàng hôn'; }
  else { bg = 'linear-gradient(#1a2340,#2a3a5c)'; o = '🌙'; ic = '🌙 Đêm'; }
  sky.style.background = bg;
  if (orb) orb.textContent = o;
  if (wtt) wtt.textContent = ic;
  const dayP = hh >= 6 && hh < 18 ? (hh - 6) / 12 : ((hh + 6) % 24) / 12;
  if (orb) {
    orb.style.left = (8 + dayP * 78) + '%';
    orb.style.top = (8 + Math.sin(dayP * Math.PI) * 18) + '%';
  }
}

/* ---------- Cây: giai đoạn SVG ---------- */
function stageSVG(c, prog) {
  if (prog >= 1) return c.a;
  if (prog < 0.2) return `<ellipse cx="32" cy="56" rx="4" ry="2.5" fill="${c.c}" opacity=".6"/><ellipse cx="32" cy="55" rx="2" ry="1.5" fill="#6b4423"/>`;
  const hh = prog < 0.5 ? 10 : prog < 0.8 ? 18 : 24;
  const y0 = 60, y1 = 60 - hh;
  let s = `<path d="M32 ${y0}V${y1}" stroke="#3fae4a" stroke-width="3.5" stroke-linecap="round"/>`;
  const lr = 3 + hh * 0.12;
  if (prog >= 0.3) s += `<ellipse cx="${32 - hh * 0.35}" cy="${y1 + hh * 0.4}" rx="${lr}" ry="${lr * 0.6}" fill="#5fd068" transform="rotate(-25 32 ${y1 + hh * 0.4})"/>`;
  if (prog >= 0.3) s += `<ellipse cx="${32 + hh * 0.35}" cy="${y1 + hh * 0.4}" rx="${lr}" ry="${lr * 0.6}" fill="#5fd068" transform="rotate(25 32 ${y1 + hh * 0.4})"/>`;
  if (prog >= 0.6) s += `<ellipse cx="${32 - hh * 0.3}" cy="${y1 + hh * 0.7}" rx="${lr}" ry="${lr * 0.6}" fill="#4cc455" transform="rotate(-20 32 ${y1 + hh * 0.7})"/>`;
  if (prog >= 0.6) s += `<ellipse cx="${32 + hh * 0.3}" cy="${y1 + hh * 0.7}" rx="${lr}" ry="${lr * 0.6}" fill="#4cc455" transform="rotate(20 32 ${y1 + hh * 0.7})"/>`;
  if (prog >= 0.85) s += `<circle cx="32" cy="${y1}" r="5" fill="${c.c}" opacity=".85"/>`;
  return s;
}

/* ---------- Đột biến ---------- */
function processPlant(p, i, silent) {
  if (!p) return false;
  const c = by(p.k);
  if (!c) return false;
  const ge = p.t + dur(p);
  const s0 = p.ec != null ? p.ec : Math.floor(p.t / WSLOT);
  const sEnd = Math.floor(Math.min(Date.now(), ge) / WSLOT);
  if (s0 > sEnd) return false;
  if (!Array.isArray(p.m)) p.m = [];
  let hit = false;
  for (let s = s0; s <= sEnd; s++) {
    const ev = weatherOfSlot(s);
    if (ev.endAt <= p.t || ev.startAt >= ge) continue;
    const ch = ev.w.ch * (c.r ? 0.6 : 1);
    if (p.m.length < 3 && !p.m.includes(ev.w.id) && Math.random() < ch) {
      p.m.push(ev.w.id);
      hit = true;
      if (!silent) { ting(); toast(`✨ ${c.n} nhận ${ev.w.ic} ${ev.w.n} ×${ev.w.mul}!`); }
    }
  }
  p.ec = sEnd + 1;
  return hit;
}
function fxPlot(i) {
  const g = $('#grid');
  if (!g) return;
  const d = g.children[i];
  if (!d) return;
  d.classList.add('hit');
  setTimeout(() => d.classList.remove('hit'), 700);
}

/* ---------- Nhiệm vụ & Thành tựu ---------- */
function ensureMis() {
  if (!G) return;
  const td = todayStr();
  if (!G.mis || G.mis.date !== td) { G.mis = makeDaily(); G.lastDay = td; queueSave(); }
}
const TK = { harvest: 'harv', plant: 'plant', water: 'water', sold: 'sold', bought: 'bought' };
function prog(type, n = 1) {
  if (!G) return;
  ensureMis();
  G.mis.list.forEach(m => {
    if (m.type === type && !m.done) {
      m.pg = Math.min(m.tg, m.pg + n);
      if (m.pg >= m.tg) { m.done = 1; sfx('mis'); toast('✅ Hoàn thành: ' + m.label); }
    }
  });
  if (G.totals && TK[type]) G.totals[TK[type]] = (G.totals[TK[type]] || 0) + n;
  queueSave();
}
const ACH = [
  { id: 'a1', n: 'Thu hoạch đầu tiên', d: 'Thu hoạch 1 cây', type: 'harv', tg: 1, rc: 50, rx: 10 },
  { id: 'a2', n: 'Nông dân tập sự', d: 'Thu hoạch 20 cây', type: 'harv', tg: 20, rc: 200, rx: 50 },
  { id: 'a3', n: 'Nông dân chuyên nghiệp', d: 'Thu hoạch 100 cây', type: 'harv', tg: 100, rc: 1000, rx: 200 },
  { id: 'a4', n: 'Triệu phú', d: 'Kiếm 10.000 xu', type: 'earn', tg: 10000, rc: 500, rx: 100 },
  { id: 'a5', n: 'Thương nhân', d: 'Bán 50 nông sản', type: 'sold', tg: 50, rc: 300, rx: 60 },
  { id: 'a6', n: 'Level 5', d: 'Đạt Level 5', type: 'level', tg: 5, rc: 200, rx: 0 },
  { id: 'a7', n: 'Level 10', d: 'Đạt Level 10', type: 'level', tg: 10, rc: 500, rx: 0 },
];
function achProg(a) {
  if (!G) return 0;
  return a.type === 'level' ? lvl(G.xp) : ((G.totals && G.totals[a.type]) || 0);
}

/* ---------- Xác nhận 2 bước ---------- */
let confirmTimer = null, confirmBtn = null;
function askConfirm(btn, fn) {
  if (confirmBtn === btn && btn.dataset.cf === '1') {
    clearTimeout(confirmTimer); confirmBtn = null;
    btn.dataset.cf = ''; btn.textContent = btn.dataset.orig || btn.textContent;
    fn(); return;
  }
  if (confirmBtn) {
    confirmBtn.dataset.cf = '';
    confirmBtn.textContent = confirmBtn.dataset.orig || confirmBtn.textContent;
  }
  confirmBtn = btn; btn.dataset.cf = '1'; btn.dataset.orig = btn.textContent;
  btn.textContent = '✓ ?';
  confirmTimer = setTimeout(() => {
    if (btn.dataset.cf === '1') {
      btn.dataset.cf = ''; btn.textContent = btn.dataset.orig;
    }
  }, 2500);
}

/* ---------- Chạm ô đất ---------- */
function tap(i) {
  if (!G) return;
  if (!Array.isArray(G.pl)) G.pl = NEWPL(G.n || 6);
  const p = G.pl[i];
  if (p === null || p === undefined) {
    const c = by(G.sel);
    if (!c) return;
    if (lvl(G.xp) < c.l) { sfx('err'); return toast('Cần Level ' + c.l); }
    if (!(G.seeds[c.id] > 0)) { sfx('err'); return toast('Hết hạt ' + c.n + ' → Cửa hàng'); }
    G.seeds[c.id]--;
    G.pl[i] = { k: c.id, t: Date.now(), w: 0, m: [] };
    processPlant(G.pl[i], i, false);
    sfx('plant'); prog('plant', 1); moveChar(i);
  } else if (left(p) <= 0) {
    const c = by(p.k);
    if (!c) { G.pl[i] = null; return draw(); }
    processPlant(p, i, true);
    const muts = p.m || [], mul = WMUL(muts);
    const key = c.id + (muts.length ? '|' + muts.join('+') : '');
    G.inv[key] = (G.inv[key] || 0) + c.q;
    const xp = Math.round(c.x * (muts.length ? 1.5 : 1));
    G.xp += xp; G.harv = (G.harv || 0) + 1;
    G.pl[i] = null; sfx('coin');
    if (muts.length) {
      ting();
      toast(`✨ Thu hoạch ${c.n} ${WLBL(muts)} ×${mul} → +${c.q} quả (giá ×${mul}) · +${xp} XP`);
    } else toast(`+${c.q} ${c.n} · +${xp} XP`);
    prog('harvest', 1); moveChar(i);
  } else if (!p.w) {
    p.w = 1; sfx('water'); toast('Đã tưới nước 💧'); prog('water', 1); moveChar(i);
  } else if (G.fert > 0) {
    G.fert--; p.t -= Math.max(2000, left(p) * 0.35);
    sfx('buy'); toast('Đã bón phân 🧪 (nhanh hơn)'); moveChar(i);
  } else toast('Còn ' + fmt(left(p)) + ' nữa');
  queueSave(); draw();
}
function moveChar(i) {
  const grid = $('#grid'), ch = $('#char');
  const plot = grid && grid.children[i];
  if (!plot || !ch) return;
  const pr = plot.getBoundingClientRect(), gr = grid.parentElement.getBoundingClientRect();
  ch.style.left = (pr.left - gr.left + pr.width / 2 - 15) + 'px';
}

/* ---------- Vẽ giao diện ---------- */
function draw() {
  if (!G) return;
  if (!Array.isArray(G.pl)) G.pl = NEWPL(G.n || 6);
  while (G.pl.length < G.n) G.pl.push(null);
  ensureMis();
  const L = lvl(G.xp), a = 40 * (L - 1) * (L - 1), b = 40 * L * L;
  const elC = $('#c'), elLv = $('#lv'), elXp = $('#xp'), elFc = $('#fc'), elIc = $('#ic'), elBuy = $('#buy'), elWho = $('#who');
  if (elC) elC.textContent = G.c.toLocaleString('vi-VN');
  if (elLv) elLv.textContent = L;
  if (elXp) elXp.style.width = Math.min(100, Math.max(0, (G.xp - a) / (b - a) * 100)) + '%';
  if (elFc) elFc.textContent = G.fert;
  if (elIc) elIc.textContent = Object.values(G.inv || {}).reduce((s, v) => s + v, 0);
  const g = $('#grid');
  if (g) {
    g.replaceChildren();
    G.pl.forEach((p, i) => {
      const d = document.createElement('button');
      d.className = 'plot';
      if (!p) d.innerHTML = '<span class="pl">＋</span>';
      else {
        const c = by(p.k);
        if (!c) { d.innerHTML = '<span class="pl">＋</span>'; }
        else {
          const r = left(p), fr = Math.max(0, Math.min(1, 1 - r / Math.max(1, dur(p))));
          const muts = Array.isArray(p.m) ? p.m : [], mul = WMUL(muts);
          const badge = muts.length ? `<span class="muts">${muts.map(id => `<em>${WX(id) ? WX(id).ic : '✨'}</em>`).join('')}</span>` : '';
          d.innerHTML = badge + sv(stageSVG(c, fr), 56) + `<i><b style="width:${fr * 100}%"></b></i><small>${r <= 0 ? 'Thu hoạch' + (muts.length ? ' ×' + mul : '!') : fmt(r)}</small>`;
          if (r <= 0) d.classList.add('rdy');
          if (muts.length) d.classList.add('mut');
        }
      }
      d.onclick = () => tap(i);
      g.append(d);
    });
  }
  const s = $('#seeds');
  if (s) {
    s.replaceChildren();
    CR.forEach(c => {
      const lock = L < c.l;
      const e = document.createElement('button');
      e.className = 'seed' + (G.sel === c.id ? ' on' : '') + (lock ? ' lk' : '');
      e.innerHTML = `<div class="pk" style="--c:${c.c}">${sv(c.a, 34)}</div><small>${lock ? '🔒 Lv' + c.l : '×' + (G.seeds[c.id] || 0)}</small>`;
      e.onclick = () => { G.sel = c.id; queueSave(); draw(); };
      s.append(e);
    });
  }
  const cost = 300 * Math.pow(2, G.n - 6);
  if (elBuy) elBuy.textContent = G.n >= 12 ? 'Đã mở hết ô đất' : '＋ Ô đất · ' + cost + ' xu';
  if (elWho) elWho.textContent = G.username || 'Nông dân';
}
function updateTimers() {
  if (!G) return;
  const g = $('#grid');
  if (!g) return;
  G.pl.forEach((p, i) => {
    const d = g.children[i];
    if (!d || !p) return;
    const r = left(p);
    if (r <= 0) {
      if (!d.classList.contains('rdy')) draw();
      return;
    }
    const total = Math.max(1, dur(p));
    const fr = Math.max(0, Math.min(1, 1 - r / total));
    const bar = d.querySelector('i b');
    if (bar) bar.style.width = (fr * 100) + '%';
    const sm = d.querySelector('small');
    if (sm) sm.textContent = fmt(r);
  });
}

/* ---------- Mua ô đất ---------- */
on('#buy', 'onclick', () => {
  if (!G) return;
  if (G.n >= 12) return toast('Đã mở hết ô đất');
  const cost = 300 * Math.pow(2, G.n - 6), reqLv = G.n - 3;
  if (lvl(G.xp) < reqLv) { sfx('err'); return toast('Cần Level ' + reqLv + ' để mở ô này'); }
  if (G.c < cost) { sfx('err'); return toast('Không đủ xu'); }
  G.c -= cost; G.n++; G.pl.push(null); sfx('coin'); queueSave(); draw(); toast('Đã mở ô đất mới!');
});

/* ---------- Modal ---------- */
function closeM() {
  modalUnsubs.forEach(u => u && u());
  modalUnsubs = [];
  const m = $('#m'); if (m) m.hidden = true;
}
function openM(html, unsub) {
  modalUnsubs.forEach(u => u && u());
  modalUnsubs = unsub ? [unsub] : [];
  const m = $('#m'); if (!m) return;
  m.innerHTML = '<div class="box">' + html + '</div>';
  m.hidden = false;
}
const mEl = $('#m');
if (mEl) mEl.addEventListener('click', e => {
  if (e.target.id === 'm' || e.target.dataset.x !== undefined) closeM();
});

/* ---------- Thời tiết UI ---------- */
function setFx(cls) {
  const fx = $('#wxfx');
  if (!fx) return;
  fx.innerHTML = '';
  if (!cls) return;
  const id = cls.replace('wx-', '');
  const n = (id === 'wet' || id === 'snow' || id === 'storm') ? 20 : 12;
  const durMap = { wet: [.6, 1.2], wind: [1, 2.2], heat: [1.6, 2.8], snow: [3, 6], storm: [.35, .7], rainbow: [1.2, 2.4], blood: [2, 4], aurora: [1.5, 3] };
  const dd = durMap[id] || [1, 2];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.className = 'p';
    s.style.left = (Math.random() * 100) + '%';
    if (id === 'wind') s.style.top = (5 + Math.random() * 80) + '%';
    else if (id === 'heat' || id === 'blood') { s.style.top = 'auto'; s.style.bottom = (Math.random() * 60) + '%'; }
    else if (id === 'rainbow' || id === 'aurora') s.style.top = (Math.random() * 90) + '%';
    else s.style.top = (-10 + Math.random() * 30) + '%';
    s.style.animationDuration = (dd[0] + Math.random() * (dd[1] - dd[0])).toFixed(2) + 's';
    s.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
    fx.appendChild(s);
  }
}
function applyWeatherUI(ev) {
  const sc = $('#scene');
  if (!sc) return;
  WEATHER.forEach(w => sc.classList.remove('wx-' + w.id));
  const cls = ev ? 'wx-' + ev.w.id : '';
  if (cls) sc.classList.add(cls);
  if (cls !== wxCls) { wxCls = cls; setFx(cls); }
  const info = $('#wxinfo');
  if (info) info.hidden = !ev;
}
function updateWxInfo(ev) {
  const info = $('#wxinfo');
  if (!info) return;
  if (!ev) { info.hidden = true; return; }
  const l = Math.max(0, Math.ceil((ev.endAt - Date.now()) / 1000));
  info.hidden = false;
  info.textContent = `${ev.w.ic} ${ev.w.n} ×${ev.w.mul} · ${l}s`;
}
function tickWeather(force) {
  if (!G) return;
  const ev = currentWeather();
  const key = ev ? ev.w.id + ':' + ev.slot : '';
  if (key !== wxKey || force) {
    wxKey = key;
    applyWeatherUI(ev);
    if (ev && !force) {
      sfx('wx');
      toast(`${ev.w.ic} ${ev.w.n} xuất hiện! Cây đang trồng có thể nhận ×${ev.w.mul}`);
    }
  }
  updateWxInfo(ev);
  let dirty = false;
  if (ev && ev.w.id === 'wet') {
    let cnt = 0;
    G.pl.forEach(p => { if (p && left(p) > 0 && !p.w) { p.w = 1; cnt++; } });
    if (cnt) { prog('water', cnt); dirty = true; toast('🌧️ Mưa đã tưới nước cho cây!'); }
  }
  const hitList = [];
  G.pl.forEach((p, i) => {
    if (p && left(p) > 0) {
      const before = p.ec;
      if (processPlant(p, i, true)) hitList.push(i);
      if (p.ec !== before) dirty = true;
    }
  });
  if (hitList.length) {
    ting();
    toast(`✨ ${hitList.length} cây nhận hiệu ứng thời tiết!`);
    dirty = true;
  }
  if (dirty) {
    queueSave();
    draw();
    hitList.forEach(i => fxPlot(i));
  }
}
function openWxGuide() {
  if (!G) return;
  const rows = WEATHER.map(w => `<div class="it"><div class="ico" style="font-size:22px">${w.ic}</div>
    <div class="inf"><b>${w.n} <span class="tag g">×${w.mul}</span></b>
    <small>Tỉ lệ ${Math.round(w.ch * 1000) / 10}% mỗi cây · ${w.dur}s · ${w.d}</small></div></div>`).join('');
  openM(`<button class="cl" data-x>✕</button><h3>🌦️ Hiệu ứng thời tiết</h3>
    <p style="font-size:13px;opacity:.85">Cứ mỗi <b>2 phút</b> một hiện tượng thiên nhiên xuất hiện (giống nhau cho mọi người chơi). Cây <b>đang trồng</b> có cơ hội nhận hiệu ứng — tối đa 3 hiệu ứng/cây, nhân giá bán khi thu hoạch. Cây <span class="tag r">Hiếm</span> có tỉ lệ trúng ×0.6.</p>
    ${rows}
    <p class="fine">Mưa rào tự tưới nước cho cây đang trồng. Cây chín vẫn giữ hiệu ứng tới khi thu hoạch.</p>`);
}

/* ---------- Cửa hàng ---------- */
let shopTab = 'seed';
function shopHTML() {
  const L = lvl(G.xp);
  let body = '';
  if (shopTab === 'seed') {
    body = CR.map(c => {
      const lock = L < c.l;
      return `<div class="it"><div class="ico">${sv(c.a, 34)}</div>
        <div class="inf"><b>${c.n}${c.r ? '<span class="tag r">Hiếm</span>' : ''}</b>
        <small>Mua ${c.p} · Bán ${c.sv}/quả · ${c.q} quả/lần · ${fmt(c.s * 1000)}${lock ? ' · 🔒 Lv' + c.l : ''}</small>
        <small style="opacity:.6">${c.d}</small></div>
        ${lock ? '' : `<button data-buy="${c.id}:1">×1</button><button data-buy="${c.id}:5">×5</button>`}</div>`;
    }).join('');
  } else {
    body = `<div class="it"><div class="ico">🧪</div><div class="inf"><b>Phân bón</b><small>Bón để tăng 35% tốc độ cây đang lớn · 120 xu</small></div><button data-buyi="fert:1">×1</button><button data-buyi="fert:5">×5</button></div>`;
  }
  return `<button class="cl" data-x>✕</button><h3>🛒 Cửa hàng</h3>
    <div class="tabs"><button class="btn ${shopTab === 'seed' ? '' : 'g'}" data-tab="seed">🌱 Hạt giống</button><button class="btn ${shopTab === 'item' ? '' : 'g'}" data-tab="item">🧪 Vật phẩm</button></div>
    ${body}<p class="fine">Chạm lần 1 chọn, chạm lần 2 xác nhận. Bán nông sản tại Kho 📦.</p>`;
}
function bindShop() {
  const m = $('#m');
  if (!m) return;
  m.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; openShop(); });
  m.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const [id, q] = b.dataset.buy.split(':'), c = by(id), n = +q;
    askConfirm(b, () => {
      if (G.c < c.p * n) { sfx('err'); return toast('Không đủ xu'); }
      G.c -= c.p * n; G.seeds[id] = (G.seeds[id] || 0) + n;
      sfx('buy'); prog('bought', n); queueSave(); draw(); toast('Đã mua ' + n + ' hạt ' + c.n); closeM();
    });
  });
  m.querySelectorAll('[data-buyi]').forEach(b => b.onclick = () => {
    const [id, q] = b.dataset.buyi.split(':'), n = +q, price = 120;
    askConfirm(b, () => {
      if (G.c < price * n) { sfx('err'); return toast('Không đủ xu'); }
      G.c -= price * n; if (id === 'fert') G.fert += n;
      sfx('buy'); queueSave(); draw(); toast('Đã mua ' + n + ' phân bón'); closeM();
    });
  });
}
function openShop() {
  if (!G) return;
  openM(shopHTML());
  bindShop();
}

/* ---------- Kho ---------- */
function openWarehouse() {
  if (!G) return;
  const entries = Object.entries(G.inv || {}).map(([key, q]) => {
    const parts = key.split('|'), id = parts[0], muts = parts.slice(1);
    const c = by(id);
    if (!c || !(q > 0)) return null;
    const mul = WMUL(muts);
    return { key, c, q, muts, mul, unit: Math.round(c.sv * mul) };
  }).filter(Boolean).sort((x, y) => x.c.p - y.c.p);
  const total = entries.reduce((s, e) => s + e.q * e.unit, 0);
  const body = entries.length ? entries.map(e => `
    <div class="it"><div class="ico">${sv(e.c.a, 34)}</div>
      <div class="inf"><b>${e.c.n} × ${e.q}${e.muts.length ? ` <span class="tag g">${WLBL(e.muts)} ×${e.mul}</span>` : ''}</b>
      <small>${e.unit.toLocaleString('vi-VN')} xu/quả · tổng ${(e.q * e.unit).toLocaleString('vi-VN')} xu</small></div>
      <button data-sell="${e.key}:1">Bán 1</button><button data-sell="${e.key}:${e.q}">Bán hết</button></div>`).join('')
    : '<p class="fine" style="text-align:center;padding:20px 0">Kho trống. Hãy thu hoạch cây trồng!</p>';
  openM(`<button class="cl" data-x>✕</button><h3>📦 Kho nông sản</h3>${body}${entries.length ? `<button class="btn" id="sellall" style="width:100%;margin-top:10px">💰 Bán tất cả (${total.toLocaleString('vi-VN')} xu)</button>` : ''}<p class="fine">Nông sản có hiệu ứng thời tiết bán được giá cao hơn (× bội số ghi trên nhãn).</p>`);
  const m = $('#m');
  if (!m) return;
  m.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => {
    const raw = b.dataset.sell, i2 = raw.lastIndexOf(':');
    const key = raw.slice(0, i2), n0 = +raw.slice(i2 + 1);
    const parts = key.split('|'), c = by(parts[0]);
    const n = Math.min(n0, G.inv[key] || 0);
    if (!c || n <= 0) return;
    const unit = Math.round(c.sv * WMUL(parts.slice(1)));
    G.inv[key] -= n;
    if (G.inv[key] <= 0) delete G.inv[key];
    addCoins(n * unit); sfx('sell'); prog('sold', n);
    queueSave(); draw(); openWarehouse();
    toast('Bán ' + n + ' ' + c.n + ' → +' + (n * unit).toLocaleString('vi-VN') + ' xu');
  });
  const sa = $('#sellall');
  if (sa) sa.onclick = () => {
    let sum = 0, cnt = 0;
    entries.forEach(e => { sum += e.q * e.unit; cnt += e.q; G.inv[e.key] = 0; });
    G.inv = {}; addCoins(sum); sfx('sell'); prog('sold', cnt);
    queueSave(); draw(); openWarehouse();
    toast('Bán tất cả → +' + sum.toLocaleString('vi-VN') + ' xu');
  };
}

/* ---------- Nhiệm vụ & Thành tựu UI ---------- */
function openMissions() {
  if (!G) return;
  ensureMis();
  const md = G.mis.list.map(m => {
    const pg = m.done ? m.tg : m.pg, pct = pg / m.tg * 100;
    return `<div class="it"><div class="inf"><b>${m.label}</b><small>Thưởng: ${m.rc} xu · ${m.rx} XP</small>
      <div class="bar"><b style="width:${pct}%"></b></div></div>
      ${m.claimed ? '<span class="pill">Đã nhận</span>' : m.done ? `<button data-mclaim="${m.id}">Nhận</button>` : `<span class="pill">${pg}/${m.tg}</span>`}</div>`;
  }).join('');
  const ad = ACH.map(a => {
    const got = G.ach[a.id], cur = Math.min(a.tg, achProg(a)), done = cur >= a.tg, pct = cur / a.tg * 100;
    return `<div class="it${got ? ' claimed' : ''}"><div class="inf"><b>${a.n}</b><small>${a.d} · Thưởng ${a.rc} xu${a.rx ? ' + ' + a.rx + ' XP' : ''}</small>
      <div class="bar"><b style="width:${pct}%"></b></div></div>
      ${got ? '<span class="pill">✓</span>' : done ? `<button data-aclaim="${a.id}">Nhận</button>` : `<span class="pill">${cur}/${a.tg}</span>`}</div>`;
  }).join('');
  openM(`<button class="cl" data-x>✕</button><h3>📋 Nhiệm vụ hằng ngày</h3>${md}<h3 style="margin-top:16px">🏅 Thành tựu</h3>${ad}`);
  const m = $('#m');
  if (!m) return;
  m.querySelectorAll('[data-mclaim]').forEach(b => b.onclick = () => {
    const x = G.mis.list.find(y => y.id === b.dataset.mclaim);
    if (!x || x.claimed || !x.done) return;
    x.claimed = 1; addCoins(x.rc); G.xp += x.rx;
    sfx('coin'); queueSave(); draw(); openMissions(); toast('Nhận thưởng nhiệm vụ!');
  });
  m.querySelectorAll('[data-aclaim]').forEach(b => b.onclick = () => {
    const a = ACH.find(y => y.id === b.dataset.aclaim);
    if (!a || G.ach[a.id]) return;
    if (achProg(a) < a.tg) return;
    G.ach[a.id] = 1; addCoins(a.rc); G.xp += a.rx;
    sfx('coin'); queueSave(); draw(); openMissions(); toast('Nhận thưởng thành tựu!');
  });
}

/* ---------- Mã quà tặng (có giới hạn lượt) ---------- */
const BUILTIN_CODES = {
  'HOAVIEN': { c: 200, fert: 2, xp: 50, desc: 'Quà chào mừng' },
  'TIKTOK100': { c: 100, xp: 30, seeds: { ca: 5, lu: 2 }, desc: 'Quà TikTok' },
  'DISCORD50': { c: 50, fert: 1, desc: 'Quà cộng đồng Discord' },
  'THOITIET': { c: 150, fert: 3, xp: 100, desc: 'Chào mừng bản thời tiết' },
  'GARDEN2026': { c: 500, fert: 5, xp: 200, desc: 'Mã đặc biệt' },
};
function applyCodeReward(label, rw) {
  const parts = [];
  if (rw.c) { addCoins(rw.c); parts.push('+' + rw.c.toLocaleString('vi-VN') + ' xu'); }
  if (rw.xp) { G.xp += rw.xp; parts.push('+' + rw.xp + ' XP'); }
  if (rw.fert) { G.fert += rw.fert; parts.push('+' + rw.fert + ' phân bón'); }
  if (rw.seeds) {
    if (!G.seeds) G.seeds = {};
    Object.entries(rw.seeds).forEach(([id, q]) => {
      G.seeds[id] = (G.seeds[id] || 0) + q;
      parts.push('+' + q + ' hạt ' + (by(id) ? by(id).n : id));
    });
  }
  sfx('levelup'); queueSave(); draw();
  toast('🎁 Nhập mã ' + label + ' thành công: ' + parts.join(', '));
}
async function redeemFirestoreCode(code) {
  const codeRef = doc(db, 'codes', code);
  const claimRef = doc(db, 'codes', code, 'claims', me.uid);
  try {
    const data = await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (!codeSnap.exists()) throw new Error('Mã không tồn tại');
      const d = codeSnap.data();
      if (d.active === false) throw new Error('Mã đã bị tắt');
      if (d.expiresAt && d.expiresAt.toMillis && d.expiresAt.toMillis() < Date.now()) {
        throw new Error('Mã đã hết hạn');
      }
      const maxUses = typeof d.maxUses === 'number' ? d.maxUses : 0;
      const used = typeof d.used === 'number' ? d.used : 0;
      if (maxUses > 0 && used >= maxUses) throw new Error('Mã đã hết lượt sử dụng');
      const claimSnap = await tx.get(claimRef);
      if (claimSnap.exists()) throw new Error('Bạn đã nhập mã này rồi');
      tx.set(claimRef, { ts: serverTimestamp(), username: G.username });
      tx.update(codeRef, { used: used + 1 });
      return d;
    });
    return { ok: true, data };
  } catch (err) {
    return { ok: false, msg: (err && err.message) ? err.message : 'Không thể nhập mã' };
  }
}
function openCodeModal() {
  if (!G) return;
  const list = (G.redeemed || []).length
    ? (G.redeemed || []).map(x => `<span class="stat g" style="margin:2px">${esc(x)}</span>`).join('')
    : '<span class="fine">Chưa nhập mã nào.</span>';
  openM(`<button class="cl" data-x>✕</button><h3>🎟️ Nhập mã quà tặng</h3>
    <p style="font-size:13px;opacity:.85">Nhập mã từ TikTok hoặc Discord của Hoa Viên Online. Mỗi mã chỉ dùng được 1 lần cho mỗi tài khoản. Một số mã có giới hạn số lượt — hết lượt sẽ báo không khả dụng.</p>
    <input id="codeIn" placeholder="Ví dụ: HOAVIEN" maxlength="24" autocomplete="off" style="text-transform:uppercase">
    <button class="btn" id="codeGo" style="width:100%">🎁 Nhập mã</button>
    <p class="fine" id="codeMsg"></p>
    <p style="font-size:12px;opacity:.75;margin-top:8px"><b>Đã nhập:</b> ${list}</p>
    <p class="fine">Chưa có mã? Theo dõi TikTok <b>@hoavientieutamofficial</b> hoặc vào Discord để nhận mã mới.</p>`);
  on('#codeGo', 'onclick', async () => {
    const inp = $('#codeIn'), msg = $('#codeMsg');
    const code = (inp ? inp.value : '').trim().toUpperCase();
    msg.textContent = '';
    if (!code) { sfx('err'); msg.textContent = 'Vui lòng nhập mã.'; return; }
    if ((G.redeemed || []).includes(code)) { sfx('err'); msg.textContent = 'Bạn đã nhập mã này rồi!'; return; }

    let reward = null;
    try {
      const snap = await getDoc(doc(db, 'codes', code));
      if (snap.exists()) {
        const result = await redeemFirestoreCode(code);
        if (!result.ok) { sfx('err'); msg.textContent = result.msg; return; }
        reward = result.data;
      }
    } catch (e) {}

    if (!reward && BUILTIN_CODES[code]) reward = BUILTIN_CODES[code];

    if (!reward) { sfx('err'); msg.textContent = 'Mã không hợp lệ hoặc đã hết hạn.'; return; }

    G.redeemed = [...(G.redeemed || []), code];
    applyCodeReward(code, reward);
    clearTimeout(saveTimer);
    const patch = { c: G.c, xp: G.xp, inv: G.inv, fert: G.fert, seeds: G.seeds, redeemed: G.redeemed, lastActive: serverTimestamp() };
    updateDoc(doc(db, 'users', me.uid), patch).catch(() => {});
    openCodeModal();
  });
}

/* ---------- Bot AI & Góp ý ---------- */
function aiAnswer(raw) {
  const t = NO_ACC(raw);
  if (/thoi tiet|mua rao|troi mua|tuyet|sam set|cau vong|dot bien|ty le/.test(t)) {
    const rows = WEATHER.map(w => `${w.ic} ${w.n}: ×${w.mul} (${Math.round(w.ch * 1000) / 10}%/cây, ${w.dur}s)`).join(' · ');
    return 'Thời tiết đổi mỗi 2 phút. Cây đang trồng có tỉ lệ nhận hiệu ứng, tối đa 3 hiệu ứng/cây, cây Hiếm ×0.6 tỉ lệ. Danh sách: ' + rows;
  }
  if (/ban be|ket ban|chat|tang qua|online/.test(t)) {
    return 'Vào 👥 Bạn bè → nhập tên tài khoản bạn muốn kết bạn → gửi lời mời. Khi được đồng ý, bấm Xem để ghé vườn trực tiếp, tặng 50 xu. Chat toàn cục nằm ở nút 💬 Chat.';
  }
  if (/code|ma qua|gift/.test(t)) {
    return 'Vào ⚙️ Cài đặt → 🎟️ Nhập mã code. Mã không phân biệt hoa thường, mỗi mã chỉ dùng 1 lần cho mỗi tài khoản. Một số mã có giới hạn lượt, hết lượt sẽ báo không khả dụng.';
  }
  if (/level|xp|mo dat|o dat/.test(t)) {
    const L = lvl(G ? G.xp : 0);
    return `Bạn đang Lv ${L}. Mở ô đất ở nút “+ Ô đất”, giá tăng dần 300 × 2^(số ô - 6), tối đa 12 ô và cần level tương ứng. Lên cấp nhận thưởng xu.`;
  }
  if (/cay nao|lai nhat|kinh te|gia ban|ban gi/.test(t)) {
    const top = [...CR].sort((a, b) => (b.sv * b.q - b.p) - (a.sv * a.q - a.p)).slice(0, 3).map(c => `${c.n} (Lv${c.l}, mua ${c.p}, bán ${c.sv}/quả ×${c.q})`).join('; ');
    return 'Lãi cao nhất hiện tại: ' + top + '. Mẹo: trồng cây lâu chín (Nho, Dưa hấu, Sen) để có nhiều cơ hội ăn thời tiết ×10–×20.';
  }
  if (/trong cay|gieo hat|tuoi nuoc|bon phan|thu hoach|ban nong san|mo kho/.test(t)) {
    return 'Cách chơi: chọn hạt ở thanh dưới → chạm ô đất trống để gieo → chạm cây đang lớn để tưới (nhanh hơn 25%) → chạm lần nữa nếu có phân bón → chạm cây chín để thu vào Kho 📦 → mở Kho để bán lấy xu.';
  }
  if (/loi|bug|ket|khong vao|mat do|lag|dang xuat/.test(t)) {
    return 'Bạn hãy thử: 1) Tải lại trang, 2) Kiểm tra mạng, 3) Xóa cache Safari nếu dùng iPhone. Nếu vẫn lỗi, bấm nút “📩 Gửi góp ý lên Admin” bên dưới hoặc vào Discord tạo ticket.';
  }
  if (/gop y|de xuat|tinh nang|mong muon|cai tien|them tinh nang/.test(t)) {
    return 'Cảm ơn góp ý của bạn! Bạn có thể bấm “📩 Gửi góp ý lên Admin” để gửi trực tiếp vào hệ thống, hoặc vào Discord tạo ticket để thảo luận chi tiết hơn.';
  }
  return 'Mình là Trợ lý Hoa Viên. Bạn có thể hỏi: cách trồng cây, tỉ lệ thời tiết, cây nào lãi nhất, cách kết bạn, cách nhập code, hoặc báo lỗi/góp ý.';
}
async function sendFeedbackToAdmin(text, type) {
  if (!me) return toast('Chưa đăng nhập');
  const msg = String(text || '').trim();
  if (!msg) return toast('Nhập nội dung góp ý trước nhé');
  try {
    await addDoc(collection(db, 'feedbacks'), { uid: me.uid, username: G ? G.username : '', msg, type: type || 'gopy', level: G ? lvl(G.xp) : 1, ts: serverTimestamp() });
    toast('📩 Đã gửi góp ý lên Admin! Cảm ơn bạn.');
  } catch (e) {
    toast('Chưa gửi được (cần cập nhật Firestore Rules) — hãy copy và gửi qua Discord');
  }
}
function openAiBot() {
  if (!G) return;
  openM(`<button class="cl" data-x>✕</button><h3>🤖 Trợ lý AI Hoa Viên</h3>
    <p style="font-size:12px;opacity:.85">Hỏi cách chơi, xem tỉ lệ thời tiết hoặc gửi góp ý/báo lỗi trực tiếp cho Admin.</p>
    <div id="aiLog" class="chatBox" style="height:230px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-top:8px"></div>
    <div class="emoji-row" style="margin-top:6px">
      <button data-aiq="Cách chơi">❓ Cách chơi</button>
      <button data-aiq="Tỉ lệ thời tiết">🌦️ Thời tiết</button>
      <button data-aiq="Cây nào lãi nhất">💰 Cây lãi nhất</button>
      <button data-aiq="Cách kết bạn">👥 Kết bạn</button>
      <button data-aiq="Cách nhập code">🎟️ Nhập code</button>
    </div>
    <div class="chatrow">
      <input id="aiIn" maxlength="300" placeholder="Hỏi hoặc gõ góp ý/báo lỗi..." autocomplete="off">
      <button class="btn" id="aiSend">Gửi</button>
    </div>
    <div class="row" style="margin-top:8px">
      <button class="btn g" id="aiFb">📩 Gửi góp ý lên Admin</button>
      <button class="btn" id="aiDisc">💬 Discord ticket</button>
    </div>`);
  const log = $('#aiLog');
  const push = (who, text) => {
    if (!log) return;
    const d = document.createElement('div');
    d.style.cssText = 'padding:6px 9px;border-radius:10px;font-size:12px;line-height:1.4;white-space:pre-wrap;' + (who === 'bot' ? 'background:#ffffff12;border:1px solid #ffffff1c;align-self:flex-start;max-width:92%' : 'background:#2f7d3d55;border:1px solid #6ee36e44;align-self:flex-end;max-width:92%');
    d.innerHTML = (who === 'bot' ? '🤖 ' : '👤 ') + esc(text);
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  };
  push('bot', 'Xin chào ' + (G ? G.username : 'bạn') + '! Mình có thể giúp gì cho bạn?');
  let lastUserMsg = '';
  const ask = (txt) => {
    const v = String(txt || '').trim();
    if (!v) return;
    lastUserMsg = v;
    push('me', v);
    const ans = aiAnswer(v);
    setTimeout(() => push('bot', ans), 180);
  };
  on('#aiSend', 'onclick', () => { const i = $('#aiIn'); ask(i ? i.value : ''); if (i) i.value = ''; });
  on('#aiIn', 'onkeydown', e => { if (e.key === 'Enter') { const i = $('#aiIn'); ask(i ? i.value : ''); if (i) i.value = ''; } });
  document.querySelectorAll('[data-aiq]').forEach(b => b.onclick = () => ask(b.dataset.aiq));
  on('#aiFb', 'onclick', () => {
    const i = $('#aiIn');
    const msg = (i && i.value.trim()) || lastUserMsg;
    if (!msg) return toast('Hãy nhập nội dung góp ý vào ô chat trước');
    sendFeedbackToAdmin(msg, 'gopy').then(() => { if (i) i.value = ''; });
  });
  on('#aiDisc', 'onclick', () => window.open('https://discord.gg/jhAwvwkEz', '_blank'));
}

/* ---------- Cài đặt ---------- */
function openSettings() {
  if (!G) return;
  openM(`<button class="cl" data-x>✕</button><h3>⚙️ Tài khoản & Cài đặt</h3>
    <p>👤 <b>${esc(G.username)}</b></p>
    <p>Lv ${lvl(G.xp)} · ${G.c.toLocaleString('vi-VN')} xu · Đã thu hoạch ${G.harv || 0}</p>
    <p style="font-size:12px;opacity:.75">🏅 Thành tựu: ${Object.keys(G.ach || {}).length}/${ACH.length} · 📦 Kho: ${Object.values(G.inv || {}).reduce((s, v) => s + v, 0)} · 🧪 Phân bón: ${G.fert}</p>
    <div class="row" style="margin-top:10px">
      <button class="btn" id="btnCode">🎟️ Nhập mã code</button>
      <button class="btn g" id="btnAi">🤖 Trợ lý AI & Góp ý</button>
    </div>
    <div class="row">
      <button class="btn g" id="btnDisc" style="width:100%">💬 Discord tạo ticket</button>
    </div>
    <div class="row" style="margin-top:10px">
      <button class="btn g" id="lo">Đăng xuất</button>
      <button class="btn g" id="rst">🔄 Tải lại</button>
    </div>
    <p class="fine">Muốn góp ý hãy vào server Discord tạo ticket hoặc dùng Trợ lý AI để gửi trực tiếp lên Admin.</p>`);
  on('#lo', 'onclick', () => signOut(auth));
  on('#rst', 'onclick', () => location.reload());
  on('#btnCode', 'onclick', openCodeModal);
  on('#btnAi', 'onclick', openAiBot);
  on('#btnDisc', 'onclick', () => window.open('https://discord.gg/jhAwvwkEz', '_blank'));
}

/* ---------- Bạn bè ---------- */
on('#addf', 'onclick', () => openFriends());
function watchFriend(uid) {
  if (unsubFriends[uid]) return;
  unsubFriends[uid] = onSnapshot(doc(db, 'users', uid), s => {
    friendsDocs[uid] = s.exists() ? s.data() : null;
    renderFriendList();
  });
}
function stopFriend(uid) {
  if (unsubFriends[uid]) {
    unsubFriends[uid]();
    delete unsubFriends[uid];
    delete friendsDocs[uid];
  }
}
function renderFriendList() {
  const box = $('#flist');
  if (!box || !G) return;
  const list = G.friends || [];
  if (!list.length) {
    box.innerHTML = '<p class="fine" style="text-align:center;padding:10px 0">Chưa có bạn bè. Thêm bằng tên tài khoản bên dưới.</p>';
    return;
  }
  box.innerHTML = list.map(uid => {
    watchFriend(uid);
    const f = friendsDocs[uid];
    if (f === undefined) return `<div class="it"><div class="inf"><b>Đang tải...</b></div></div>`;
    if (f === null) return `<div class="it"><div class="inf"><b>Không tìm thấy người chơi</b></div></div>`;
    const onl = f.lastActive && Date.now() - f.lastActive.toMillis() < 120000;
    return `<div class="it"><span style="width:9px;height:9px;border-radius:50%;background:${onl ? '#4caf50' : '#666'};flex:none;box-shadow:${onl ? '0 0 6px #4caf50' : 'none'}"></span>
      <div class="inf"><b>${esc(f.username || '?')}</b><small>Lv ${lvl(f.xp || 0)} · ${(f.c || 0).toLocaleString('vi-VN')} xu</small></div>
      <button data-visit="${uid}">Xem</button></div>`;
  }).join('');
  box.querySelectorAll('[data-visit]').forEach(b => b.onclick = () => {
    const uid = b.dataset.visit, f = friendsDocs[uid];
    if (!f) return toast('Chưa tải xong thông tin bạn bè');
    viewFriend(uid, f);
  });
}
function openFriends() {
  if (!G) return;
  const reqHtml = (reqDocs || []).length ? `<h3 style="margin-top:14px">📨 Lời mời kết bạn</h3>` + reqDocs.map(d => `<div class="it"><div class="inf"><b>${esc(d.fromUsername || '?')}</b><small>Muốn kết bạn với bạn</small></div><button data-acc="${d.id}">Đồng ý</button></div>`).join('') : '';
  openM(`<button class="cl" data-x>✕</button><h3>👥 Bạn bè</h3>
    <p style="font-size:13px;opacity:.8">Tên tài khoản của bạn: <b>${esc(G.username)}</b></p>
    <div id="flist"></div>
    ${reqHtml}
    <h3 style="margin-top:14px">➕ Thêm bạn</h3>
    <input id="fn" placeholder="Tên tài khoản bạn bè" maxlength="15">
    <button class="btn" id="fg2" style="width:100%">Gửi lời mời</button>
    <p class="fine" id="fe"></p>`);
  renderFriendList();
  on('#fg2', 'onclick', async () => {
    const n = $('#fn').value.trim(), e = $('#fe');
    e.textContent = '';
    if (!UOK(n)) return e.textContent = 'Tên 3–15 ký tự: chữ, số, dấu _.';
    if (n.toLowerCase() === G.username.toLowerCase()) return e.textContent = 'Không thể kết bạn với chính mình.';
    try {
      const u = await findUser(n);
      if (!u) return e.textContent = 'Không tìm thấy người chơi này.';
      if ((G.friends || []).includes(u.uid)) return e.textContent = 'Hai bạn đã là bạn bè.';
      await setDoc(doc(db, 'users', u.uid, 'requests', me.uid), { fromUsername: G.username, ts: serverTimestamp() });
      toast('Đã gửi lời mời kết bạn');
      $('#fe').textContent = '✔ Đã gửi!';
      $('#fn').value = '';
    } catch (err) {
      e.textContent = 'Không gửi được lời mời (kiểm tra quyền/mạng).';
    }
  });
  const m = $('#m');
  if (m) m.querySelectorAll('[data-acc]').forEach(b => b.onclick = async () => {
    const id = b.dataset.acc;
    await acceptRequest(id);
    openFriends();
  });
}
async function findUser(name) {
  const q = query(collection(db, 'users'), where('username', '==', name), limit(1));
  const r = await getDocs(q);
  return r.empty ? null : { uid: r.docs[0].id, ...r.docs[0].data() };
}
function viewFriend(uid, f) {
  if (!G) return;
  const unsub = onSnapshot(doc(db, 'users', uid), s => {
    const d = s.data();
    if (!d) return;
    const g = $('#fg');
    if (!g) return;
    const pl = Array.isArray(d.pl) ? d.pl : [];
    g.replaceChildren(...pl.map(p => {
      const c = document.createElement('div');
      c.className = 'fplot';
      if (!p) c.innerHTML = '🟫';
      else {
        const cr = by(p.k);
        if (!cr) c.innerHTML = '❓';
        else {
          const r = left(p), fr = Math.max(0, Math.min(1, 1 - r / Math.max(1, dur(p))));
          c.innerHTML = sv(stageSVG(cr, fr), 44);
        }
      }
      return c;
    }));
  });
  openM(`<button class="cl" data-x>✕</button><h3>🌱 Vườn của ${esc(f.username || '?')}</h3>
    <p style="font-size:13px">Lv ${lvl(f.xp || 0)} · ${(f.c || 0).toLocaleString('vi-VN')} xu · Đã thu hoạch ${f.harv || 0}</p>
    <div id="fg" class="fgrid"></div>
    <button class="btn" id="gift" style="width:100%;margin-top:10px">🎁 Tặng 50 xu</button>
    <p class="fine">Cập nhật trực tiếp, không cần tải lại.</p>`, unsub);
  on('#gift', 'onclick', async () => {
    if (G.c < 50) { sfx('err'); return toast('Không đủ xu'); }
    try {
      await addDoc(collection(db, 'users', uid, 'inbox'), { type: 'gift', amount: 50, from: G.username, ts: serverTimestamp() });
      G.c -= 50; queueSave(); draw(); sfx('coin');
      toast('Đã tặng 50 xu cho ' + esc(f.username || '?'));
    } catch (e) {
      toast('Không gửi được quà (kiểm tra quyền)');
    }
  });
}
function watchRequests() {
  return onSnapshot(collection(db, 'users', me.uid, 'requests'), snap => {
    reqDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const n = snap.size;
    const rq = $('#req');
    if (rq) { rq.hidden = n === 0; rq.textContent = n; }
  });
}
async function acceptRequest(id) {
  if (!me || !G) return;
  try {
    G.friends = [...new Set([...(G.friends || []), id])];
    await updateDoc(doc(db, 'users', me.uid), { friends: G.friends });
    await setDoc(doc(db, 'users', id, 'accepted', me.uid), { username: G.username, ts: serverTimestamp() });
    await deleteDoc(doc(db, 'users', me.uid, 'requests', id));
    toast('Đã trở thành bạn bè');
    draw();
  } catch (e) {
    toast('Không thể chấp nhận lời mời (kiểm tra quyền)');
  }
}
function watchAccepted() {
  return onSnapshot(collection(db, 'users', me.uid, 'accepted'), snap => {
    snap.docChanges().forEach(async ch => {
      if (ch.type === 'added') {
        const id = ch.doc.id;
        try {
          G.friends = [...new Set([...(G.friends || []), id])];
          await updateDoc(doc(db, 'users', me.uid), { friends: G.friends });
          await deleteDoc(ch.doc.ref);
          draw();
          toast('🤝 ' + (ch.doc.data().username || 'Bạn') + ' đã chấp nhận kết bạn');
        } catch (e) {}
      }
    });
  });
}
function watchInbox() {
  return onSnapshot(collection(db, 'users', me.uid, 'inbox'), snap => {
    snap.docChanges().forEach(async ch => {
      if (ch.type === 'added') {
        const d = ch.doc.data();
        try {
          if (d.type === 'gift') {
            addCoins(d.amount);
            queueSave(); draw();
            toast('🎁 ' + (d.from || 'Ai đó') + ' đã tặng bạn ' + d.amount + ' xu');
          }
          await deleteDoc(ch.doc.ref);
        } catch (e) {}
      }
    });
  });
}

/* ---------- Bảng xếp hạng ---------- */
async function openRank() {
  if (!me) return;
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy('xp', 'desc'), limit(20)));
    openM(`<button class="cl" data-x>✕</button><h3>🏆 Bảng xếp hạng</h3>` +
      snap.docs.map((d, i) => {
        const u = d.data();
        return `<div class="it"><b style="width:26px;text-align:center">${i + 1}</b><div class="inf"><b>${esc(u.username || '?')}</b><small>Lv ${lvl(u.xp || 0)} · ${(u.c || 0).toLocaleString('vi-VN')} xu</small></div></div>`;
      }).join(''));
  } catch (e) {
    toast('Không tải được bảng xếp hạng (kiểm tra quyền)');
  }
}
on('#rank', 'onclick', openRank);

/* ---------- Chat toàn cục ---------- */
on('#chatb', 'onclick', () => openChat());
function openChat() {
  if (!G || !me) return;
  openM(`<button class="cl" data-x>✕</button><h3>💬 Chat toàn cục</h3>
    <div id="chatlog"></div>
    <div class="chatrow"><input id="cmsg" maxlength="180" placeholder="Nhập tin nhắn..." autocomplete="off"><button class="btn" id="csend">Gửi</button></div>
    <div class="emoji-row"><button>👋</button><button>😀</button><button>🌱</button><button>🌻</button><button>🎁</button><button>🔥</button><button>❤️</button><button>😂</button></div>
    <p class="fine">Chat chung mọi người chơi. Hãy giữ lịch sự nhé!</p>`);
  const log = $('#chatlog');
  if (!log) return;
  const q = query(collection(db, 'chat'), orderBy('ts', 'desc'), limit(60));
  unsubChat = onSnapshot(q, snap => {
    const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
    log.innerHTML = msgs.length ? msgs.map(m => {
      const isMe = m.uid === me.uid;
      const t = m.ts && m.ts.toDate ? m.ts.toDate().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '...';
      return `<div class="chatline${isMe ? ' me' : ''}"><b>${esc(m.username || '?')}</b> <small>${t}</small><br>${esc(m.msg || '')}</div>`;
    }).join('') : '<p class="fine" style="text-align:center;padding:10px 0">Chưa có tin nhắn nào. Hãy là người đầu tiên!</p>';
    log.scrollTop = log.scrollHeight;
  });
  modalUnsubs.push(() => { if (unsubChat) { unsubChat(); unsubChat = null; } });
  let lastSend = 0;
  const send = async () => {
    const inp = $('#cmsg'), txt = inp ? inp.value.trim() : '';
    if (!txt) return;
    if (Date.now() - lastSend < 1500) { toast('Chờ chút rồi gửi tiếp nhé'); return; }
    lastSend = Date.now();
    if (inp) inp.value = '';
    try {
      await addDoc(collection(db, 'chat'), { uid: me.uid, username: G.username, msg: txt, ts: serverTimestamp() });
    } catch (e) {
      toast('Không gửi được tin nhắn (kiểm tra quyền)');
    }
  };
  on('#csend', 'onclick', send);
  on('#cmsg', 'onkeydown', e => { if (e.key === 'Enter') send(); });
  document.querySelectorAll('.emoji-row button').forEach(b => b.onclick = () => {
    const inp = $('#cmsg');
    if (inp) inp.value += b.textContent;
  });
}

/* ---------- Hướng dẫn ---------- */
const TUT = [
  ['🌻', 'Chào mừng đến Hoa Viên Online!', 'Bạn có 5 hạt cà rốt và 50 xu để bắt đầu.'],
  ['🌱', 'Gieo & chăm sóc', 'Chọn hạt ở dưới, chạm ô đất để gieo. Chạm cây đang lớn để tưới, chạm lần nữa nếu có phân bón, chạm cây chín để thu hoạch.'],
  ['📦', 'Bán nông sản', 'Thu hoạch xong nông sản vào Kho 📦 — mở Kho để bán lấy xu.'],
  ['🌦️', 'Thời tiết & hiệu ứng', 'Cứ mỗi 2 phút lại có mưa, tuyết, sấm sét... Cây đang trồng có thể nhận hiệu ứng (tối đa 3) giúp bán được giá ×2–×20. Bấm 🌦️ để xem tỉ lệ.'],
  ['👥', 'Bạn bè & Chat', 'Dùng 👥 để kết bạn bằng tên tài khoản. Có chat toàn cục 💬 và tặng quà nhau.'],
  ['🏆', 'Mục tiêu', 'Hoàn thành nhiệm vụ hằng ngày, mở khóa cây hiếm, leo bảng xếp hạng!'],
];
function tut(i) {
  if (!G) return;
  const o = $('#tu');
  if (!o) return;
  if (i >= TUT.length) {
    o.hidden = true;
    if (G.tut < 2) { G.tut = 2; queueSave(); }
    return;
  }
  const t = TUT[i];
  o.hidden = false;
  o.innerHTML = `<div class="box tc"><div class="big">${t[0]}</div><h3>${t[1]}</h3><p>${t[2]}</p>
    <div class="row"><button class="btn g" id="sk">Bỏ qua</button><button class="btn" id="nx">${i === TUT.length - 1 ? 'Bắt đầu!' : 'Tiếp'}</button></div></div>`;
  on('#nx', 'onclick', () => tut(i + 1));
  on('#sk', 'onclick', () => tut(99));
}

/* ---------- Đăng nhập / Đăng ký ---------- */
function authScreen(mode) {
  const w = $('#auth');
  if (!w) return;
  w.hidden = false;
  w.innerHTML = `<div class="box tc"><h1>🌻 Hoa Viên Online</h1>
    <div class="tabs"><button class="btn ${mode === 'in' ? '' : 'g'}" id="ti">Đăng nhập</button><button class="btn ${mode === 'up' ? '' : 'g'}" id="tu2">Tạo tài khoản</button></div>
    <input id="un" maxlength="15" placeholder="Tên tài khoản (3–15 ký tự)">
    <input id="pw" type="password" placeholder="Mật khẩu (≥ 6 ký tự)">
    <div class="err" id="ae"></div>
    <button class="btn" id="go" style="width:100%">${mode === 'up' ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
    <p class="fine">Tài khoản dùng được trên mọi thiết bị. Dữ liệu lưu trên Firebase.</p></div>`;
  on('#ti', 'onclick', () => authScreen('in'));
  on('#tu2', 'onclick', () => authScreen('up'));
  on('#go', 'onclick', async () => {
    const e = $('#ae');
    if (e) e.textContent = '';
    const n = $('#un').value.trim(), p = $('#pw').value;
    if (!UOK(n)) return e.textContent = 'Tên 3–15 ký tự: chữ, số, dấu _.';
    if (p.length < 6) return e.textContent = 'Mật khẩu tối thiểu 6 ký tự.';
    $('#go').textContent = 'Đang xử lý…';
    try {
      if (mode === 'up') {
        const cred = await createUserWithEmailAndPassword(auth, emailOf(n), p);
        await setDoc(doc(db, 'users', cred.user.uid), { ...newGarden(), username: n });
      } else await signInWithEmailAndPassword(auth, emailOf(n), p);
    } catch (err) {
      $('#go').textContent = mode === 'up' ? 'Tạo tài khoản' : 'Đăng nhập';
      const m = {
        'auth/email-already-in-use': 'Tên tài khoản đã tồn tại.',
        'auth/invalid-credential': 'Sai tên tài khoản hoặc mật khẩu.',
        'auth/wrong-password': 'Sai mật khẩu.',
        'auth/user-not-found': 'Không tìm thấy tài khoản này.',
        'auth/network-request-failed': 'Không có mạng.',
      }[err.code];
      e.textContent = m || ('Lỗi: ' + (err.code || err.message));
    }
  });
}

/* ---------- Khởi động Firebase ---------- */
onAuthStateChanged(auth, async user => {
  [unsubMe, unsubReq, unsubAcc, unsubInbox].forEach(u => u && u());
  Object.values(unsubFriends).forEach(u => u());
  unsubFriends = {}; friendsDocs = {};
  unsubMe = unsubReq = unsubAcc = unsubInbox = null;
  reqDocs = [];
  if (!user) {
    me = null; G = null; lastLv = 0; wxKey = ''; wxCls = '';
    applyWeatherUI(null);
    closeM();
    const g = $('#game'); if (g) g.hidden = true;
    authScreen('in');
    return;
  }
  me = user;
  const au = $('#auth'); if (au) au.hidden = true;
  const gm = $('#game'); if (gm) gm.hidden = false;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { ...newGarden(), username: user.email ? user.email.split('@')[0] : 'NongDan' });
    }
  } catch (e) {
    toast('Lỗi tải dữ liệu: kiểm tra mạng/quyền Firebase');
  }
  unsubMe = onSnapshot(ref, s => {
    if (!s.exists()) return;
    const raw = s.data();
    const needRepair = !raw || !Array.isArray(raw.pl) || !raw.username || (Array.isArray(raw.pl) && raw.pl.length !== (raw.n || 6));
    G = normalizeGarden(raw, user);
    if (needRepair) queueSave();
    let retro = 0, dirty = false;
    G.pl.forEach((p, i) => {
      if (!p) return;
      const before = p.ec;
      if (processPlant(p, i, true)) retro++;
      if (p.ec !== before) dirty = true;
    });
    if (retro) toast(`✨ ${retro} cây đã nhận hiệu ứng thời tiết khi bạn vắng mặt!`);
    if (dirty) queueSave();
    draw(); updateSky(); tickWeather(false);
    const l = lvl(G.xp);
    if (lastLv && l > lastLv) {
      let bonus = 0;
      for (let k = lastLv + 1; k <= l; k++) bonus += k * 50;
      sfx('levelup');
      toast('🎉 Lên Level ' + l + '! +' + bonus.toLocaleString('vi-VN') + ' xu');
      addCoins(bonus); queueSave();
    }
    lastLv = l;
    if (G.tut === 0) { tut(0); updateDoc(ref, { tut: 1 }).catch(() => {}); }
    music(); ico();
  });
  unsubReq = watchRequests();
  unsubAcc = watchAccepted();
  unsubInbox = watchInbox();
  updateSky();
});

/* ---------- Công trình tương tác ---------- */
document.querySelectorAll('.bld').forEach(b => {
  b.onclick = () => {
    const k = b.dataset.b;
    if (k === 'shop') openShop();
    else if (k === 'wh') openWarehouse();
    else if (k === 'mis') openMissions();
    else if (k === 'fr') openFriends();
  };
});
on('#wxb', 'onclick', openWxGuide);
on('#wxinfo', 'onclick', openWxGuide);
on('#set', 'onclick', openSettings);

/* ---------- Vòng lặp chính ---------- */
setInterval(() => {
  if (!G) return;
  tickWeather(false);
  const m = $('#m'), tu = $('#tu');
  if ((!m || m.hidden) && (!tu || tu.hidden)) updateTimers();
}, 500);
setInterval(updateSky, 60000);

/* ---------- Báo màn hình tải hoàn tất ---------- */
if (window.__hvReady) window.__hvReady();
window.addEventListener('beforeunload', () => clearTimeout(saveTimer));
