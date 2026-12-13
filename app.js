/* 경마 인포 — 한국마사회 공공데이터(data.go.kr, B551015) 기반 PWA
 * 의존성 없음(바닐라 JS). 설정/캐시는 localStorage 에 저장됩니다. */
'use strict';

/* ───────────── 상수 ───────────── */
const MEETS = { 1: '서울', 2: '제주', 3: '부산경남', 4: '영천' };
const API_HOST = 'https://apis.data.go.kr';
const API_BASE = '/B551015/';
// 공공데이터포털 한국마사회 API 엔드포인트
const EP = {
  result: 'API44',   // 경마성적정보
  plan: 'API45',     // 경주계획정보
  section: 'API46',  // 경주마 구간별 통과 누적기록
  pedigree: 'API47', // 경주마 선대마(혈통)
  jockeyChg: 'API48' // 경마기수변경정보
};
const LABEL = {
  meetNm: '경마장', rcDate: '경주일', rcNo: '경주', ord: '착순', chulNo: '출주', hrNo: '마번', hrNm: '마명',
  jkNo: '기수번호', jkNm: '기수', wgBudam: '부담중량', diffUnit: '착차', diffTot: '누적착차', rcTime: '기록',
  chaksun: '착순상금', wgHr: '마체중', wgHrDiff: '증감', age: '연령', sex: '성별', wgJk: '기수감량', hrTool: '장구',
  pgDate: '계획일', pgNo: '경주', rcGrade: '등급', rcName: '경주명', budam: '중량조건', rank: '순위조건',
  rcDist: '거리(m)', rcSeries: '시리즈', rcCond: '경주조건', ageCond: '연령조건', sexCond: '성별조건', newHrCond: '신마조건',
  hrName: '마명', hrno: '마번', sexNm: '성별', name: '마명', birthdate: '생년월일', cntry: '산지',
  sireNm: '부마', damNm: '모마', sire: '부마', dam: '모마'
};
for (let i = 1; i <= 10; i++) LABEL['chaksun' + i] = i + '착상금';
for (let i = 1; i <= 3; i++) LABEL['buga' + i] = i + '위부가상금';

/* ───────────── 유틸 ───────────── */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const ymdDash = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
const fromInput = v => v.replace(/-/g, '');
const today = () => ymd(new Date());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
}
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

/* ───────────── 설정 ───────────── */
const defaults = { key: '', proxy: '', meet: 1, demo: false };
let S = { ...defaults, ...lsGet('kra:settings', {}) };
const saveSettings = () => lsSet('kra:settings', S);
const isDemo = () => S.demo || !S.key;

/* ───────────── API ───────────── */
function normalizeKey(k) {
  k = (k || '').trim();
  try { if (/%[0-9A-Fa-f]{2}/.test(k)) k = decodeURIComponent(k); } catch { /* 그대로 사용 */ }
  return k;
}
function pickItems(j) {
  const b = j && j.response && j.response.body;
  if (!b) return [];
  let it = b.items;
  if (!it || it === '') return [];
  if (it.item !== undefined) it = it.item;
  return Array.isArray(it) ? it : [it];
}
async function callApi(endpoint, params = {}) {
  if (isDemo()) return demoApi(endpoint, params);
  const base = (S.proxy || API_HOST).replace(/\/+$/, '');
  const q = new URLSearchParams({ serviceKey: normalizeKey(S.key), pageNo: 1, numOfRows: 1000, _type: 'json', ...params });
  const url = `${base}${API_BASE}${endpoint}?${q}`;
  let res;
  try { res = await fetch(url, { cache: 'no-store' }); }
  catch (e) {
    throw new Error('네트워크/CORS 오류로 호출하지 못했습니다.\n공공데이터 서버는 브라우저 직접 호출(CORS)을 막을 수 있습니다. [더보기 → 설정]에서 프록시 주소(동봉된 Cloudflare Worker)를 입력하세요.');
  }
  const text = await res.text();
  let j;
  try { j = JSON.parse(text); }
  catch {
    const m = text.match(/<(?:returnAuthMsg|resultMsg|errMsg)>([^<]+)</);
    throw new Error(m ? `API 오류: ${m[1]}` : `응답을 해석할 수 없습니다 (HTTP ${res.status}).`);
  }
  const h = j.response && j.response.header;
  if (h && h.resultCode && !['00', '0', '000'].includes(String(h.resultCode)))
    throw new Error(`API 오류 ${h.resultCode}: ${h.resultMsg || ''}`);
  return pickItems(j);
}

/* ───────────── 데모 데이터(가상) ───────────── */
function seeded(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
const D_HORSES = ['새벽질주', '은빛바람', '금강불괴', '청룡출수', '한강의별', '태양의후예', '질풍노도', '백두대간', '푸른초원', '번개발굽', '달빛기사', '천하무적'];
const D_JK = ['김가람', '이도윤', '박서준', '최하늘', '정우진', '강민재', '조현우', '윤시우'];
function demoRaces(meet, date) {
  const r = seeded(`${meet}-${date}`), rows = [];
  const nRaces = 7 + Math.floor(r() * 3);
  for (let n = 1; n <= nRaces; n++) {
    const dist = [1000, 1200, 1400, 1700, 1800, 2000][Math.floor(r() * 6)];
    const field = D_HORSES.map(h => [r(), h]).sort((a, b) => a[0] - b[0]).slice(0, 8 + Math.floor(r() * 3)).map(x => x[1]);
    const base = dist / 16.6;
    field.forEach((h, i) => rows.push({
      meetNm: MEETS[meet], rcDate: date, rcNo: String(n), ord: String(i + 1), chulNo: String(1 + Math.floor(r() * field.length)),
      hrNo: String(30000 + D_HORSES.indexOf(h)), hrNm: h, jkNo: String(80000 + Math.floor(r() * 8)), jkNm: D_JK[Math.floor(r() * D_JK.length)],
      wgBudam: String(52 + Math.floor(r() * 6)), diffUnit: i ? ['1/2', '1', '목', '코', '2', '3/4'][Math.floor(r() * 6)] : '-',
      rcTime: (base + i * 0.25 + r() * 0.3).toFixed(1), chaksun: i < 3 ? String([30, 12, 6][i] * 1000000) : '0',
      wgHr: String(440 + Math.floor(r() * 70)), wgHrDiff: String(Math.floor(r() * 13) - 6), age: String(3 + Math.floor(r() * 5)),
      sex: ['수', '암', '거'][Math.floor(r() * 3)], wgJk: '0', hrTool: '', rcDist: String(dist)
    }));
  }
  return rows;
}
function demoApi(ep, p) {
  const meet = +p.meet || 1;
  if (ep === EP.result) { const d = p.rc_date || today(); let rows = demoRaces(meet, d); if (p.rc_no) rows = rows.filter(x => x.rcNo === String(p.rc_no)); return rows; }
  if (ep === EP.plan) {
    const d = p.pg_date || today(), r = seeded('plan' + d + meet), n = 8;
    return Array.from({ length: n }, (_, i) => ({
      meetNm: MEETS[meet], pgDate: d, pgNo: String(i + 1), rcGrade: ['국6', '국5', '국4', '혼4', '국3'][Math.floor(r() * 5)],
      rcName: i === n - 1 ? '(데모) 특별경주' : '', rcDist: String([1000, 1200, 1400, 1700, 1800][Math.floor(r() * 5)]),
      budam: '핸디캡', ageCond: '3세이상', sexCond: '성별무관', chaksun1: '50000000', chaksun2: '20000000', chaksun3: '12000000'
    }));
  }
  if (ep === EP.pedigree) {
    const q = p.hr_name || '';
    const found = D_HORSES.filter(h => !q || h.includes(q));
    return found.map(h => ({ hrName: h, hrNo: String(30000 + D_HORSES.indexOf(h)), sireNm: '(데모)부마' + h.slice(0, 1), damNm: '(데모)모마' + h.slice(-1), cntry: '한국' }));
  }
  return [];
}

/* ───────────── 결과 캐시 (순위 집계용) ───────────── */
const CK = (meet, date) => `kra:r:${meet}:${date}`;
function cacheResults(meet, date, rows) {
  if (!rows.length) return;
  const compact = rows.map(r => [r.rcNo, r.ord, r.hrNm, r.jkNm, r.hrNo, r.rcTime, r.rcDist || '']);
  lsSet(CK(meet, date), compact);
  const idx = lsGet('kra:index', []);
  const key = `${meet}:${date}`;
  if (!idx.includes(key)) idx.push(key);
  idx.sort((a, b) => a.split(':')[1].localeCompare(b.split(':')[1]));
  while (idx.length > 60) { const old = idx.shift(); const [m, d] = old.split(':'); localStorage.removeItem(CK(m, d)); }
  lsSet('kra:index', idx);
}
function cachedRows(meet, fromDate) {
  const idx = lsGet('kra:index', []);
  const out = [];
  for (const k of idx) {
    const [m, d] = k.split(':');
    if ((meet && +m !== +meet) || d < fromDate) continue;
    for (const r of lsGet(CK(m, d), [])) out.push({ meet: +m, date: d, rcNo: r[0], ord: r[1], hrNm: r[2], jkNm: r[3], hrNo: r[4], rcTime: r[5], rcDist: r[6] });
  }
  return out;
}

/* ───────────── 즐겨찾기 ───────────── */
const favs = () => lsGet('kra:favs', []);
function toggleFav(name) {
  const f = favs(); const i = f.indexOf(name);
  if (i >= 0) f.splice(i, 1); else f.push(name);
  lsSet('kra:favs', f); return i < 0;
}

/* ───────────── 렌더 헬퍼 ───────────── */
function ordBadge(o) {
  const n = parseInt(o, 10);
  if (n >= 90) return `<span class="ord oX">${({ 91: '실격', 92: '중지', 93: '제외', 94: '제외', 95: '취소', 98: '불성립', 99: '취소' })[n] || n}</span>`;
  return `<span class="ord ${n <= 3 ? 'o' + n : ''}">${esc(o)}</span>`;
}
function genericTable(rows) {
  if (!rows.length) return '<div class="empty">데이터가 없습니다.</div>';
  const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
  return `<div class="tablewrap"><table><thead><tr>${cols.map(c => `<th>${esc(LABEL[c] || c)}</th>`).join('')}</tr></thead><tbody>${
    rows.map(r => `<tr>${cols.map(c => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const loading = msg => `<div class="empty"><span class="spin"></span>${esc(msg || '불러오는 중…')}</div>`;
const errBox = e => `<div class="err">${esc(e.message || e)}</div>`;
function meetSelect(id, val) {
  return `<select id="${id}">${Object.entries(MEETS).map(([k, v]) => `<option value="${k}" ${+val === +k ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
}
function groupBy(rows, key) { const m = new Map(); for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; }

/* ───────────── 뷰 ───────────── */
const view = $('#view');
let tab = 'home';
const views = {};

function go(t, arg) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  const b = $('#modeBadge');
  b.textContent = isDemo() ? '데모 데이터' : '실시간 API';
  b.className = 'badge ' + (isDemo() ? 'demo' : 'live');
  window.scrollTo(0, 0);
  (views[t] || views.home)(arg);
}

/* 홈 */
views.home = () => {
  const f = favs();
  view.innerHTML = `
    ${isDemo() ? `<div class="info">현재 <b>데모(가상) 데이터</b>로 표시 중입니다. 실제 경마 데이터를 보려면 <a href="#" data-go="more">더보기 → 설정</a>에서 공공데이터포털 인증키를 입력하세요.</div>` : ''}
    <h2>오늘의 경마</h2>
    <div class="grid2">
      <button class="tile" data-go="results" data-arg="today"><span class="big">🏁</span><b>오늘 경주결과</b><span>${ymdDash(today())} · ${MEETS[S.meet]}</span></button>
      <button class="tile" data-go="plan" data-arg="today"><span class="big">📅</span><b>경주 일정·계획</b><span>등급·거리·상금</span></button>
      <button class="tile" data-go="rank"><span class="big">🏆</span><b>기수·경주마 순위</b><span>수집한 결과 기반 집계</span></button>
      <button class="tile" data-go="horse"><span class="big">🐎</span><b>경주마 검색</b><span>혈통·최근 성적</span></button>
    </div>
    <h2 style="margin-top:18px">관심 경주마</h2>
    <div class="card">${f.length ? f.map(n => `<span class="chip" style="font-size:13px;cursor:pointer;padding:5px 11px" data-horse="${esc(n)}">★ ${esc(n)}</span>`).join(' ') : '<span class="mute">경주마 화면에서 ☆를 눌러 관심마를 추가하세요.</span>'}</div>
    <h2>공식 사이트 바로가기</h2>
    <div class="card">${links().map(l => `<div><a href="${l[1]}" target="_blank" rel="noopener">${l[0]}</a></div>`).join('')}</div>`;
};
const links = () => [
  ['한국마사회 렛츠런파크', 'https://www.kra.co.kr'],
  ['경마정보 (출전표·성적·배당)', 'https://race.kra.co.kr'],
  ['공공데이터포털 — 한국마사회 API', 'https://www.data.go.kr/tcs/dss/selectDataSetList.do?keyword=%ED%95%9C%EA%B5%AD%EB%A7%88%EC%82%AC%ED%9A%8C']
];

/* 경주결과 */
views.results = async (arg) => {
  const st = views.results.st = views.results.st || { date: today(), meet: S.meet, rcNo: '' };
  if (arg === 'today') st.date = today();
  view.innerHTML = `
    <h2>경주결과</h2>
    <div class="card"><div class="row">
      <input type="date" id="d" class="grow" value="${ymdDash(st.date)}">
      ${meetSelect('m', st.meet)}
      <button class="btn" id="go">조회</button></div></div>
    <div id="out"></div>`;
  $('#go').onclick = async () => {
    st.date = fromInput($('#d').value); st.meet = +$('#m').value; S.meet = st.meet; saveSettings();
    const out = $('#out'); out.innerHTML = loading();
    try {
      const rows = await callApi(EP.result, { meet: st.meet, rc_date: st.date });
      if (!rows.length) { out.innerHTML = '<div class="empty">해당 날짜에 경주 결과가 없습니다.<br><span class="mute">경마는 보통 금·토·일에 시행됩니다.</span></div>'; return; }
      if (!isDemo()) cacheResults(st.meet, st.date, rows);
      const g = groupBy(rows, 'rcNo');
      out.innerHTML = [...g.entries()].sort((a, b) => a[0] - b[0]).map(([no, rs]) => {
        rs.sort((a, b) => a.ord - b.ord);
        return `<div class="card"><div class="race-h"><b>제${esc(no)}경주</b><span class="mute">${esc(rs[0].meetNm)} ${rs[0].rcDist ? esc(rs[0].rcDist) + 'm' : ''}</span></div>
        <div class="tablewrap"><table><thead><tr><th>착</th><th>마명</th><th>기수</th><th class="n">기록</th><th>착차</th><th class="n">중량</th><th class="n">마체중</th></tr></thead><tbody>${
          rs.map(r => `<tr class="click" data-horse="${esc(r.hrNm)}"><td>${ordBadge(r.ord)}</td><td><b>${esc(r.hrNm)}</b> <span class="mute">${esc(r.chulNo)}번</span></td><td>${esc(r.jkNm)}</td><td class="n">${esc(r.rcTime)}</td><td>${esc(r.diffUnit)}</td><td class="n">${esc(r.wgBudam)}</td><td class="n">${esc(r.wgHr)}${r.wgHrDiff ? `<span class="mute">(${r.wgHrDiff > 0 ? '+' : ''}${esc(r.wgHrDiff)})</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
      }).join('');
    } catch (e) { out.innerHTML = errBox(e); }
  };
  $('#go').click();
};

/* 일정/경주계획 */
views.plan = async (arg) => {
  const st = views.plan.st = views.plan.st || { date: today(), meet: S.meet };
  if (arg === 'today') st.date = today();
  view.innerHTML = `
    <h2>경주 일정·계획</h2>
    <div class="card"><div class="row">
      <input type="date" id="d" class="grow" value="${ymdDash(st.date)}">
      ${meetSelect('m', st.meet)}
      <button class="btn" id="go">조회</button></div>
      <p class="mute" style="margin:8px 0 0">계획 정보는 실제 시행 내용과 다를 수 있습니다.</p></div>
    <div id="out"></div>`;
  $('#go').onclick = async () => {
    st.date = fromInput($('#d').value); st.meet = +$('#m').value;
    const out = $('#out'); out.innerHTML = loading();
    try {
      const rows = await callApi(EP.plan, { meet: st.meet, pg_date: st.date });
      if (!rows.length) { out.innerHTML = '<div class="empty">해당 날짜의 경주 계획이 없습니다.</div>'; return; }
      rows.sort((a, b) => a.pgNo - b.pgNo);
      out.innerHTML = rows.map(r => `<div class="card">
        <div class="race-h"><b>제${esc(r.pgNo)}경주 ${r.rcName ? '· ' + esc(r.rcName) : ''}</b><span class="mute">${esc(r.rcDist)}m</span></div>
        <div>${[r.rcGrade, r.budam, r.ageCond, r.sexCond, r.rcCond, r.newHrCond].filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>
        <div class="mute" style="margin-top:6px">상금 ${[1, 2, 3].map(i => r['chaksun' + i] ? `${i}착 ${(+r['chaksun' + i] / 10000).toLocaleString()}만원` : '').filter(Boolean).join(' · ')}</div></div>`).join('');
    } catch (e) { out.innerHTML = errBox(e); }
  };
  $('#go').click();
};

/* 순위(수집된 결과 기반 집계) */
views.rank = () => {
  const st = views.rank.st = views.rank.st || { meet: S.meet, days: 30, kind: 'jk', min: 1 };
  view.innerHTML = `
    <h2>순위</h2>
    <div class="card">
      <div class="row">${meetSelect('m', st.meet)}
        <select id="days"><option value="7">최근 7일</option><option value="30">최근 30일</option><option value="90">최근 90일</option></select>
        <div class="seg" id="kind"><button data-k="jk">기수</button><button data-k="hr">경주마</button></div></div>
      <div class="row" style="margin-top:10px">
        <button class="btn sm" id="collect">📥 최근 결과 수집</button>
        <span class="mute" id="cinfo"></span></div>
      <p class="mute" style="margin:8px 0 0">공식 순위 API가 없어, 조회·수집해 둔 경주결과(최대 60개 경마일)를 앱 안에서 집계합니다.</p>
    </div>
    <div id="out"></div>`;
  $('#days').value = String(st.days);
  const draw = () => {
    st.meet = +$('#m').value; st.days = +$('#days').value;
    const from = ymd(new Date(Date.now() - st.days * 864e5));
    const rows = cachedRows(st.meet, from).filter(r => parseInt(r.ord, 10) > 0);
    const dates = new Set(rows.map(r => r.date));
    $('#cinfo').textContent = `${dates.size}개 경마일 · ${rows.length}건 수집됨`;
    document.querySelectorAll('#kind button').forEach(b => b.classList.toggle('on', b.dataset.k === st.kind));
    const key = st.kind === 'jk' ? 'jkNm' : 'hrNm';
    const agg = new Map();
    for (const r of rows) {
      const o = parseInt(r.ord, 10); if (o >= 90 || !r[key]) continue;
      const a = agg.get(r[key]) || { n: r[key], s: 0, w1: 0, w2: 0, w3: 0 };
      a.s++; if (o === 1) a.w1++; else if (o === 2) a.w2++; else if (o === 3) a.w3++;
      agg.set(r[key], a);
    }
    const list = [...agg.values()].sort((a, b) => b.w1 - a.w1 || (b.w1 + b.w2) - (a.w1 + a.w2) || a.s - b.s).slice(0, 50);
    const pc = (x, s) => s ? (x / s * 100).toFixed(1) + '%' : '-';
    $('#out').innerHTML = list.length ? `<div class="card"><div class="tablewrap"><table><thead><tr><th>#</th><th>${st.kind === 'jk' ? '기수' : '경주마'}</th><th class="n">출주</th><th class="n">1착</th><th class="n">2착</th><th class="n">3착</th><th class="n">승률</th><th class="n">연대율</th><th class="n">복승률</th></tr></thead><tbody>${
      list.map((a, i) => `<tr ${st.kind === 'hr' ? `class="click" data-horse="${esc(a.n)}"` : ''}><td>${i + 1}</td><td><b>${esc(a.n)}</b></td><td class="n">${a.s}</td><td class="n">${a.w1}</td><td class="n">${a.w2}</td><td class="n">${a.w3}</td><td class="n">${pc(a.w1, a.s)}</td><td class="n">${pc(a.w1 + a.w2, a.s)}</td><td class="n">${pc(a.w1 + a.w2 + a.w3, a.s)}</td></tr>`).join('')}</tbody></table></div></div>`
      : '<div class="empty">집계할 결과가 없습니다.<br>위의 <b>최근 결과 수집</b>을 눌러 주세요.' + (isDemo() ? '<br><span class="mute">(데모 모드에서는 수집·저장되지 않습니다)</span>' : '') + '</div>';
  };
  $('#kind').onclick = e => { const k = e.target.dataset.k; if (k) { st.kind = k; draw(); } };
  $('#m').onchange = $('#days').onchange = draw;
  $('#collect').onclick = async () => {
    if (isDemo()) { toast('인증키를 설정하면 실제 결과를 수집할 수 있어요'); return; }
    const btn = $('#collect'); btn.disabled = true;
    const m = +$('#m').value, days = +$('#days').value;
    let ok = 0, fail = 0;
    for (let i = 0; i <= days; i++) {
      const d = new Date(Date.now() - i * 864e5), dow = d.getDay();
      if (![0, 5, 6].includes(dow)) continue;          // 금·토·일만 시도
      const ds = ymd(d);
      if (lsGet(CK(m, ds), null) && i > 0) continue;   // 이미 수집한 날 건너뜀
      $('#cinfo').innerHTML = `<span class="spin"></span>${ds} 수집 중…`;
      try { const rows = await callApi(EP.result, { meet: m, rc_date: ds }); if (rows.length) { cacheResults(m, ds, rows); ok++; } }
      catch (e) { fail++; if (fail >= 3) { $('#out').insertAdjacentHTML('afterbegin', errBox(e)); break; } }
      await sleep(250);
    }
    btn.disabled = false; draw(); toast(`수집 완료: ${ok}개 경마일`);
  };
  draw();
};

/* 경주마 */
views.horse = (arg) => {
  const st = views.horse.st = views.horse.st || { q: '' };
  if (typeof arg === 'string') st.q = arg;
  view.innerHTML = `
    <h2>경주마 검색</h2>
    <div class="card"><div class="row">
      <input type="search" id="q" class="grow" placeholder="마명(2글자 이상) 또는 마번" value="${esc(st.q)}">
      <button class="btn" id="go">검색</button></div>
      <p class="mute" style="margin:8px 0 0">혈통(선대마) 정보와, 앱에 수집된 최근 성적을 함께 보여줍니다.</p></div>
    <div id="out"></div>`;
  const run = async () => {
    st.q = $('#q').value.trim(); const out = $('#out');
    if (!st.q) { out.innerHTML = ''; return; }
    const isNo = /^\d{4,}$/.test(st.q);
    if (!isNo && st.q.length < 2) { out.innerHTML = '<div class="empty">마명은 2글자 이상 입력하세요.</div>'; return; }
    out.innerHTML = loading();
    let ped = [], perr = '';
    try { ped = await callApi(EP.pedigree, isNo ? { hr_no: st.q.padStart(7, '0') } : { hr_name: st.q }); }
    catch (e) { perr = errBox(e); }
    const name = (ped[0] && (ped[0].hrName || ped[0].hrNm)) || (isNo ? '' : st.q);
    const hist = cachedRows(0, '00000000').filter(r => (name && r.hrNm === name) || (isNo && r.hrNo && +r.hrNo === +st.q))
      .sort((a, b) => b.date.localeCompare(a.date));
    const fav = favs().includes(name);
    out.innerHTML = `${perr}
      ${ped.length ? ped.slice(0, 20).map(p => `<div class="card"><div class="race-h"><b>${esc(p.hrName || p.hrNm || '')}</b>${(p.hrName || p.hrNm) ? `<button class="star" data-fav="${esc(p.hrName || p.hrNm)}">${favs().includes(p.hrName || p.hrNm) ? '★' : '☆'}</button>` : ''}</div>
        <dl class="kv">${Object.entries(p).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `<dt>${esc(LABEL[k] || k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`).join('')
      : (perr ? '' : '<div class="empty">혈통 정보를 찾지 못했습니다.</div>')}
      <div class="card"><div class="race-h"><h3>수집된 최근 성적${name ? ' · ' + esc(name) : ''}</h3>${name && !ped.length ? `<button class="star" data-fav="${esc(name)}">${fav ? '★' : '☆'}</button>` : ''}</div>
      ${hist.length ? (() => {
        const w = hist.filter(h => h.ord == 1).length, p2 = hist.filter(h => h.ord == 2).length, p3 = hist.filter(h => h.ord == 3).length;
        return `<p class="mute">${hist.length}전 ${w}승 ${p2}회 2착 ${p3}회 3착 (앱에 수집된 범위)</p>
        <div class="tablewrap"><table><thead><tr><th>일자</th><th>경마장</th><th>경주</th><th>착</th><th>기수</th><th class="n">기록</th></tr></thead><tbody>${
          hist.slice(0, 30).map(h => `<tr><td>${ymdDash(h.date)}</td><td>${MEETS[h.meet]}</td><td>${esc(h.rcNo)}R</td><td>${ordBadge(h.ord)}</td><td>${esc(h.jkNm)}</td><td class="n">${esc(h.rcTime)}</td></tr>`).join('')}</tbody></table></div>`;
      })() : '<div class="mute">아직 수집된 성적이 없습니다. [결과]나 [순위]에서 경주결과를 조회하면 자동으로 쌓입니다.</div>'}</div>`;
  };
  $('#go').onclick = run; $('#q').onkeydown = e => { if (e.key === 'Enter') run(); };
  if (st.q) run();
};

/* 더보기: 설정 + API 탐색기 */
views.more = () => {
  view.innerHTML = `
    <h2>설정</h2>
    <div class="card">
      <label>공공데이터포털 인증키 (일반 인증키 Encoding/Decoding 모두 가능)</label>
      <input type="password" id="key" placeholder="발급받은 serviceKey" value="${esc(S.key)}" autocomplete="off">
      <label>CORS 프록시 주소 (선택) — 예: https://horse-proxy.내계정.workers.dev</label>
      <input type="url" id="proxy" placeholder="비워두면 브라우저에서 직접 호출" value="${esc(S.proxy)}">
      <label><input type="checkbox" id="demo" ${S.demo ? 'checked' : ''} style="width:auto"> 데모(가상) 데이터 강제 사용</label>
      <div class="row" style="margin-top:12px"><button class="btn" id="save">저장</button>
        <button class="btn ghost" id="test">연결 테스트</button>
        <button class="btn ghost" id="install" hidden>📲 앱 설치</button></div>
      <div id="tres"></div>
      <p class="mute">인증키는 이 기기의 브라우저에만 저장되며 다른 곳으로 전송되지 않습니다(프록시를 지정하면 해당 프록시를 거쳐 공공데이터포털로 전달됩니다).</p>
    </div>

    <h2>API 탐색기</h2>
    <div class="card">
      <p class="mute" style="margin-top:0">한국마사회의 다른 공공데이터 API(출전표·경주마 성적·레이팅 등)를 직접 호출해 표로 봅니다. 활용신청한 API의 요청주소·변수를 그대로 입력하세요.</p>
      <label>엔드포인트 (<code>/B551015/</code> 뒤의 경로)</label>
      <input type="text" id="ep" placeholder="예: API44  또는  API77/raceHorseRating" value="${esc(lsGet('kra:ep', 'API46'))}">
      <label>파라미터 (JSON — serviceKey 제외)</label>
      <textarea id="pr">${esc(lsGet('kra:pr', '{"meet":"1","rc_date":"' + today() + '","rc_no":"1"}'))}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn" id="run">호출</button></div>
      <div id="eout"></div>
    </div>

    <h2>데이터 관리</h2>
    <div class="card"><div class="row">
      <button class="btn ghost" id="clr">수집한 결과 삭제</button>
      <button class="btn ghost" id="upd">앱 업데이트 확인</button></div>
      <p class="mute">데이터 출처: 한국마사회 (공공데이터포털, 이용허락범위 제한 없음). 본 앱은 비공식 앱이며 도박 권유 목적이 아닙니다. 마권 구매는 만 19세 이상, 법정 한도 내에서 이용하세요.</p></div>`;
  $('#save').onclick = () => {
    S.key = $('#key').value.trim(); S.proxy = $('#proxy').value.trim(); S.demo = $('#demo').checked;
    saveSettings(); toast('저장했습니다'); go('more');
  };
  $('#test').onclick = async () => {
    S.key = $('#key').value.trim(); S.proxy = $('#proxy').value.trim(); S.demo = $('#demo').checked; saveSettings();
    const t = $('#tres'); t.innerHTML = loading('테스트 중…');
    if (isDemo()) { t.innerHTML = '<div class="info">인증키가 없거나 데모 모드입니다.</div>'; return; }
    try {
      let found = 0;
      for (let i = 0; i < 14 && !found; i++) { const d = new Date(Date.now() - i * 864e5); found = (await callApi(EP.result, { meet: 1, rc_date: ymd(d), numOfRows: 1 })).length; }
      t.innerHTML = `<div class="info" style="background:#e8f6ee;color:#14532d;border-color:#b6e2c7">✅ 연결 성공${found ? '' : ' (최근 2주 내 서울 경주 결과는 없음)'}</div>`;
    } catch (e) { t.innerHTML = errBox(e); }
  };
  $('#run').onclick = async () => {
    const o = $('#eout'); let p;
    try { p = JSON.parse($('#pr').value || '{}'); } catch { o.innerHTML = errBox('파라미터 JSON 형식이 올바르지 않습니다.'); return; }
    lsSet('kra:ep', $('#ep').value); lsSet('kra:pr', $('#pr').value);
    if (isDemo()) { o.innerHTML = '<div class="info">API 탐색기는 인증키 설정 후 사용할 수 있습니다.</div>'; return; }
    o.innerHTML = loading();
    try { const rows = await callApi($('#ep').value.trim().replace(/^\/+/, ''), p); o.innerHTML = `<p class="mute">${rows.length}건</p>` + genericTable(rows); }
    catch (e) { o.innerHTML = errBox(e); }
  };
  $('#clr').onclick = () => {
    if (!confirm('수집해 둔 경주결과와 순위 집계 데이터를 삭제할까요?')) return;
    Object.keys(localStorage).filter(k => k.startsWith('kra:r:')).forEach(k => localStorage.removeItem(k));
    localStorage.removeItem('kra:index'); toast('삭제했습니다');
  };
  $('#upd').onclick = async () => {
    if (!('serviceWorker' in navigator)) return toast('지원하지 않는 브라우저입니다');
    const reg = await navigator.serviceWorker.getRegistration(); if (reg) { await reg.update(); toast('최신 버전을 확인했습니다. 새로고침하세요'); }
  };
  if (deferredPrompt) $('#install').hidden = false;
  $('#install').onclick = async () => { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('#install').hidden = true; };
};

/* ───────────── 이벤트 ───────────── */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; const b = $('#install'); if (b) b.hidden = false; });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab],[data-go],[data-horse],[data-fav]');
  if (!t) return;
  if (t.dataset.tab) return go(t.dataset.tab);
  if (t.dataset.go) { e.preventDefault(); return go(t.dataset.go, t.dataset.arg); }
  if (t.dataset.horse) { views.horse.st = { q: t.dataset.horse }; return go('horse'); }
  if (t.dataset.fav) { const on = toggleFav(t.dataset.fav); t.textContent = on ? '★' : '☆'; toast(on ? '관심마에 추가' : '관심마에서 제거'); }
});

/* ───────────── 시작 ───────────── */
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
go('home');
