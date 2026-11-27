// 캔들데스크 서버 알람: GitHub Actions 에서 약 5분마다 시작해 30초 간격으로 가격을 확인하고 ntfy 로 푸시한다.
// 알람 목록은 페이지가 ntfy 주제 "<주제>-cfg" 에 올려 둔 최신 설정을 읽는다.
import fs from 'node:fs';
const TOPIC = (process.env.NTFY_TOPIC || '').trim();
const RUN_MS = +(process.env.RUN_MS || 270000), STEP_MS = 30000;
const STATE = '.state/state.json';
if (!/^[A-Za-z0-9_-]{6,64}$/.test(TOPIC)) { console.log('NTFY_TOPIC 비밀값이 없어서 건너뜀'); process.exit(0); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
let st = { cfgTime: 0, alerts: [], prev: {}, done: {}, lastBar: {} };
try { st = { ...st, ...JSON.parse(fs.readFileSync(STATE, 'utf8')) }; } catch {}
const save = () => { fs.mkdirSync('.state', { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(st)); };

async function getJSON(url, opt) { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(url + ' ' + r.status); return r; }

async function refreshConfig() {
  try {
    const r = await getJSON(`https://ntfy.sh/${TOPIC}-cfg/json?poll=1&since=all`);
    const lines = (await r.text()).trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(m => m.event === 'message');
    const m = lines.at(-1); if (!m || m.time <= st.cfgTime) return;
    const cfg = JSON.parse(m.message);
    if (Array.isArray(cfg.alerts)) { st.alerts = cfg.alerts; st.cfgTime = m.time; console.log('설정 갱신:', st.alerts.length, '개'); }
  } catch (e) { console.log('설정 읽기 실패', e.message); }
}

const SPOT = ['https://data-api.binance.vision', 'https://api.binance.com'];
async function price(sym) {
  if (sym.startsWith('BF:')) {
    const raw = sym.slice(3);
    try { const j = await (await getJSON(`https://fapi.binance.com/fapi/v1/ticker/price?symbol=${raw}`)).json(); return { p: +j.price, src: '' }; } catch {}
    if (raw === 'XAUUSDT') { const p = await price('PAXGUSDT'); return p && { p: p.p, src: ' (PAXG 기준)' }; }
    return null;
  }
  if (sym.startsWith('TD:')) return null;
  for (const h of SPOT) { try { const j = await (await getJSON(`${h}/api/v3/ticker/price?symbol=${sym}`)).json(); return { p: +j.price, src: '' }; } catch {} }
  return null;
}
const IVS = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
const OPN = { crossUp: '위로 돌파', crossDown: '아래로 이탈', cross: '교차', gt: '보다 큼', lt: '보다 작음' };
const fmt = v => v.toLocaleString('en-US', { maximumFractionDigits: v >= 1 ? 2 : 6 });
function hit(op, p0, p1, v) {
  if (op === 'gt') return p1 > v; if (op === 'lt') return p1 < v; if (p0 == null) return false;
  const up = p0 < v && p1 >= v, dn = p0 > v && p1 <= v; return op === 'crossUp' ? up : op === 'crossDown' ? dn : (up || dn);
}
async function push(title, message) {
  try { await getJSON('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic: TOPIC, title: '🔔 ' + title, message, priority: 5, tags: ['chart_with_upwards_trend'] }) }); console.log('푸시:', title); }
  catch (e) { console.log('푸시 실패', e.message); }
}
async function tick() {
  const active = st.alerts.filter(a => a.on);
  const syms = [...new Set(active.map(a => a.sym))], prices = {};
  await Promise.all(syms.map(async s => { prices[s] = await price(s); }));
  for (const a of active) {
    const q = prices[a.sym]; if (!q || !(q.p > 0)) continue;
    const key = `${a.id}:${a.op}:${a.v}`;
    if (a.freq === 'once' && st.done[key]) { st.prev[a.id] = q.p; continue; }
    const p0 = st.prev[a.id]; st.prev[a.id] = q.p;
    if (!hit(a.op, p0, q.p, a.v)) continue;
    const bar = Math.floor(Date.now() / 1000 / (IVS[a.iv] || 3600));
    if (a.freq !== 'once' && st.lastBar[key] === bar) continue;
    st.lastBar[key] = bar; if (a.freq === 'once') st.done[key] = Date.now();
    await push(a.msg || `${a.label} ${OPN[a.op] || ''} ${fmt(a.v)}`, `${a.label} 현재가 ${fmt(q.p)}${q.src}`);
  }
  save();
}
const end = Date.now() + RUN_MS;
while (true) {
  await refreshConfig();
  await tick();
  if (Date.now() + STEP_MS > end) break;
  await sleep(STEP_MS);
}
save();
