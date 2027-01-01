/* 마이로그: 날짜·장소·메모와 스튜디오 사진을 블로그처럼 모으고, 초대한 사람과 한 로그에 같이 올려요.
   클라우드(log-config.js)가 비어 있으면 이 폰 안(IndexedDB)에만 저장되고, 채워지면 Supabase로 함께 써요. */
(() => {
const {$, S, APP, toast, haptic, prog, camName, shotCam, openDeck, setTab} = window.APPX;
const CLOUD = window.LOG_CLOUD || {};
const HAS_CLOUD = !!(CLOUD.url && CLOUD.key);
const NICK = 'filmcam-nick';
const COLORS = ['#ff9f0a','#64d2ff','#30d158','#ff6482','#bf5af2','#ffd60a'];
const LG = {trips:[], cur:null, posts:[], sb:null, me:null, filter:'all', chan:null, urls:new Map(), sel:[], place:null, level:'area', writeTrip:null};
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2));
const nick = () => localStorage.getItem(NICK) || '';
const pad = n => String(n).padStart(2,'0');
const WD = ['일','월','화','수','목','금','토'];
const fmtDay = t => { const d = new Date(t); return `${d.getMonth()+1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`; };
const fmtShort = t => { const d = new Date(t); return `${d.getMonth()+1}월 ${d.getDate()}일`; };
const fmtTime = t => { const d = new Date(t); let h = d.getHours(); const ap = h<12?'오전':'오후'; h = h%12||12; return `${ap} ${h}:${pad(d.getMinutes())}`; };
const range = ts => { if (!ts.length) return ''; const a = Math.min(...ts), b = Math.max(...ts);
  return fmtShort(a)===fmtShort(b) ? fmtShort(a) : `${fmtShort(a)} ~ ${fmtShort(b)}`; };
const toLocalInput = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const colorOf = (trip, id) => { const m = (trip && trip.members) || []; const k = m.findIndex(x => x.uid===id); return COLORS[(k<0?0:k)%COLORS.length]; };
const initial = n => (n||'?').trim().slice(0,1) || '?';
function openExt(u){ try{ if (APP && APP.openUrl){ APP.openUrl(u); return; } }catch(e){} window.open(u, '_blank', 'noopener'); }
function loadScript(src){ return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function loadCss(href){ if (document.querySelector(`link[href="${href}"]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }

/* ── 폰 안 저장소 ── */
let ldbp = null;
function ldb(){ return ldbp || (ldbp = new Promise((ok, no) => { const r = indexedDB.open('filmcam-log', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('trips', {keyPath:'id'}); const p = d.createObjectStore('posts', {keyPath:'id'}); p.createIndex('trip','trip'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function lget(store, idx, key){ const d = await ldb(); return new Promise(ok => { const os = d.transaction(store).objectStore(store); const q = idx ? os.index(idx).getAll(key) : os.getAll(); q.onsuccess = () => ok(q.result||[]); q.onerror = () => ok([]); }); }
async function lput(store, v){ const d = await ldb(); return new Promise(ok => { const t = d.transaction(store,'readwrite'); t.objectStore(store).put(v); t.oncomplete = ok; t.onerror = ok; }); }
async function ldel(store, id){ const d = await ldb(); return new Promise(ok => { const t = d.transaction(store,'readwrite'); t.objectStore(store).delete(id); t.oncomplete = ok; t.onerror = ok; }); }

/* ── 클라우드 ── */
async function cloud(){
  if (!HAS_CLOUD) return null;
  if (LG.sb && LG.me) return LG.sb;
  if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
  LG.sb = LG.sb || window.supabase.createClient(CLOUD.url, CLOUD.key, {auth:{persistSession:true, autoRefreshToken:true, storageKey:'filmcam-log-auth'}});
  let { data:{ session } } = await LG.sb.auth.getSession();
  if (!session){ const r = await LG.sb.auth.signInAnonymously(); if (r.error) throw r.error; session = r.data.session; }
  LG.me = session.user.id;
  if (!LG.authHooked){ LG.authHooked = true; LG.sb.auth.onAuthStateChange((ev, ss) => { const id = ss && ss.user ? ss.user.id : null;
    if (id && id !== LG.me){ LG.me = id; LG.trips = []; LG.urls.clear(); if (S.deck && S.tab==='log') renderLog(); } }); }
  return LG.sb;
}
const cloudMe = () => LG.me;

/* ── 지도에서 직접 고르기: 지도를 움직여 가운데 핀에 맞추고 '이 위치로' ── */
async function pickOnMap(){
  let el = $('lmp'); if (!el){ el = document.createElement('div'); el.id = 'lmp';
    el.innerHTML = `<div class="lmpTop"><button id="lmpNo">취소</button><b>지도에서 고르기</b><button id="lmpOk">이 위치로</button></div><div id="lmpMap"></div><div class="lmpPin"><svg viewBox="0 0 24 24"><path d="M12 22s-7-6.4-7-12a7 7 0 0 1 14 0c0 5.6-7 12-7 12z"/><circle cx="12" cy="10" r="2.6" fill="#111"/></svg></div><p class="lmpTip">지도를 움직여 핀을 장소에 맞춰요. 두 손가락으로 넓히면 더 자세히 보여요.</p>`;
    document.body.appendChild(el); }
  el.hidden = false; haptic('light');
  loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
  try{ if (!window.L) await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'); }catch(e){ el.hidden = true; toast('지도를 불러오지 못했어요'); return; }
  const L = window.L, c = LG.place || LG.bias || {lat:33.38, lng:126.55}, z = (LG.place || LG.bias) ? 16 : 10;
  if (!LG.pmap){ LG.pmap = L.map('lmpMap', {zoomControl:false, attributionControl:true});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, className:'lgTiles', attribution:'© OpenStreetMap'}).addTo(LG.pmap); }
  LG.pmap.setView([c.lat, c.lng], z); setTimeout(() => LG.pmap.invalidateSize(), 60);
  const close = () => { el.hidden = true; };
  $('lmpNo').onclick = close;
  $('lmpOk').onclick = async () => { const ct = LG.pmap.getCenter(); close(); $('lwrPlace').textContent = '고른 곳의 이름을 찾는 중…'; $('lwrAddr').textContent = '';
    const p = await reverse(+ct.lat.toFixed(6), +ct.lng.toFixed(6)); LG.place = p; LG.placeSrc = '지도에서 고름'; syncPlace(); haptic('tick'); };
}

/* ── 사진 줄이기 ── */
async function shrink(blob, max=1600){
  const bm = await createImageBitmap(blob); const k = Math.min(1, max/Math.max(bm.width, bm.height));
  const c = document.createElement('canvas'); c.width = Math.round(bm.width*k); c.height = Math.round(bm.height*k);
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close();
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
}

/* ── 장소: 사진 위치 → 이름(오픈스트리트맵 Nominatim) ── */
function areaOf(a){ a = a||{}; return a.village || a.quarter || a.suburb || a.neighbourhood || a.hamlet || a.town || a.borough || a.city_district || a.city || ''; }
function addrOf(a){ a = a||{}; return [a.city||a.county, a.town||a.borough||a.city_district, a.village||a.quarter||a.suburb].filter((v,i,arr) => v && arr.indexOf(v)===i).join(' '); }
function placeFrom(r, lat, lng){ const a = r.address || {};
  const name = r.name || [a.road, a.house_number].filter(Boolean).join(' ') || areaOf(a);
  return {name, area:areaOf(a), addr:addrOf(a), lat:+(lat ?? r.lat), lng:+(lng ?? r.lon)}; }
let lastGeo = 0;
async function nominatim(path){ const wait = 1100 - (Date.now()-lastGeo); if (wait > 0) await new Promise(r => setTimeout(r, wait)); lastGeo = Date.now();
  const r = await fetch('https://nominatim.openstreetmap.org/' + path + (path.includes('?')?'&':'?') + 'format=jsonv2&accept-language=ko'); if (!r.ok) throw 0; return r.json(); }
async function reverse(lat, lng){ try{ const r = await nominatim(`reverse?lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`); return placeFrom(r, lat, lng); }
  catch(e){ return {name:'', area:'', addr:'', lat, lng}; } }
/* 검색 위치 기준: 지금 고른 장소 → 사진 위치 → 제주 */
const biasAt = () => LG.place || LG.bias || {lat:33.38, lng:126.55};
async function photon(q){ const b = biasAt(), ac = new AbortController(), to = setTimeout(() => ac.abort(), 7000);
  try{ const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lat=${b.lat}&lon=${b.lng}`, {signal:ac.signal}); if (!r.ok) throw 0;
    const j = await r.json(); return (j.features||[]).filter(f => (f.properties.countrycode||'').toUpperCase()==='KR').map(f => { const a = f.properties, c = f.geometry.coordinates;
      const area = a.locality || a.district || a.city || ''; return {name:a.name || [a.street, a.housenumber].filter(Boolean).join(' ') || area, area, addr:[a.state, a.city||a.county, a.district||a.locality].filter((v,i,arr) => v && arr.indexOf(v)===i).join(' '), lat:+c[1], lng:+c[0]}; }); }
  finally{ clearTimeout(to); } }
async function nomi(q){ const r = await nominatim(`search?q=${encodeURIComponent(q)}&countrycodes=kr&limit=8&addressdetails=1`); return (r||[]).map(x => placeFrom(x)); }
async function search(q){
  let out = []; try{ out = await photon(q); }catch(e){ out = []; }
  if (!out.length){ try{ out = await nomi(q); }catch(e){} }
  /* '함덕해수욕장'처럼 붙여 쓴 이름은 띄어서 한 번 더 */
  if (!out.length){ const sp = q.replace(/(해수욕장|해변|오름|공원|시장|카페|식당|박물관|미술관|폭포|항|포구|해안도로|올레|마을|리|동|읍|면)$/, ' $1').trim(); if (sp !== q){ try{ out = await nomi(sp); }catch(e){} } }
  const seen = new Set(); return out.filter(p => { const k = p.name+'|'+p.lat.toFixed(3)+'|'+p.lng.toFixed(3); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}
function hereNow(){ return new Promise((ok, no) => { if (!navigator.geolocation) return no(new Error('no geo'));
  navigator.geolocation.getCurrentPosition(p => ok({lat:p.coords.latitude, lng:p.coords.longitude}), no, {enableHighAccuracy:true, timeout:15000, maximumAge:60000}); }); }
/* 위치 공개 범위대로 줄여서 저장해요: 정확한 장소 / 동네까지만 / 숨기기 */
function reducePlace(p, level){
  if (!p || level==='hide') return {name:'', area:'', addr:'', lat:null, lng:null};
  if (level==='area') return {name:(p.custom && p.name) || p.area || (p.addr||'').split(' ').pop() || '', area:p.area, addr:p.addr, lat:p.lat==null?null:Math.round(p.lat*100)/100, lng:p.lng==null?null:Math.round(p.lng*100)/100};
  return {...p, name:(p.custom && p.name) || p.area || p.name || ''};
}
/* 기록에 보이는 장소 글자: 동네 + 고른 이름 (예: 협재리 우리집 옥상), 이름이 없으면 동네만 */
function placeText(pl){ if (!pl) return ''; const a = (pl.area||'').trim(), n = (pl.name||'').trim();
  if (a && n && n !== a && !n.includes(a)) return `${a} ${n}`; return n || a; }
const gmap = (p, level) => `https://maps.google.com/maps?q=${p.lat},${p.lng}&z=${level==='area'?13:16}&hl=ko&output=embed`;
const gopen = p => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

/* ── 사진의 촬영 정보(EXIF): 찍은 때와 GPS ── */
async function exifOf(file){
  try{
    const b = new DataView(await file.slice(0, 196608).arrayBuffer()); if (b.getUint16(0) !== 0xFFD8) return {};
    let o = 2; while (o < b.byteLength-4){ const m = b.getUint16(o); const len = b.getUint16(o+2);
      if (m === 0xFFE1 && b.getUint32(o+4) === 0x45786966) return parseTiff(b, o+10); o += 2 + len; }
  }catch(e){} return {};
}
function parseTiff(b, t){
  const le = b.getUint16(t) === 0x4949; const u16 = p => b.getUint16(p, le), u32 = p => b.getUint32(p, le);
  const ifd = p => { const n = u16(p), r = {}; for (let i=0;i<n;i++){ const e = p+2+i*12; r[u16(e)] = {type:u16(e+2), count:u32(e+4), off:e+8}; } return r; };
  const ptr = e => e.count*({2:1,5:8,3:2,4:4}[e.type]||1) > 4 ? t+u32(e.off) : e.off;
  const str = e => { let s = ''; const p = ptr(e); for (let i=0;i<e.count-1;i++) s += String.fromCharCode(b.getUint8(p+i)); return s; };
  const rat3 = e => { const p = ptr(e), v = k => u32(p+k*8)/(u32(p+k*8+4)||1); return v(0) + v(1)/60 + v(2)/3600; };
  const out = {}; const i0 = ifd(t+u32(t+4));
  if (i0[0x8769]){ const ex = ifd(t+u32(i0[0x8769].off)); const d = ex[0x9003] || ex[0x9004];
    if (d){ const m = str(d).match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/); if (m) out.when = new Date(+m[1], m[2]-1, +m[3], +m[4], +m[5], +m[6]).getTime(); } }
  if (i0[0x8825]){ const g = ifd(t+u32(i0[0x8825].off));
    if (g[2] && g[4]){ let lat = rat3(g[2]), lng = rat3(g[4]); if (g[1] && String.fromCharCode(b.getUint8(g[1].off))==='S') lat = -lat; if (g[3] && String.fromCharCode(b.getUint8(g[3].off))==='W') lng = -lng;
      if (lat || lng) out.geo = {lat, lng}; } }
  return out;
}
window.LOG_EXIF = exifOf; // 스튜디오에서 사진을 가져올 때 씀

/* ── 로그 목록 불러오기 ── */
/* 대표 사진: 고른 사진이 아직 있으면 그 사진, 없으면 첫 사진 */
function localCover(t, ps){ const [pid, i] = (t.coverKey||'').split(':'); const q = ps.find(p => p.id===pid);
  if (q && q.photos && q.photos[+i]) return q.photos[+i]; return (ps.slice().sort((a,b) => a.at-b.at).find(p => p.photos && p.photos.length)||{}).photos?.[0] || null; }
const coverKey = (t, p, i) => t.where==='cloud' ? (p.paths||[])[i] : `${p.id}:${i}`;
async function loadTrips(){
  const list = [];
  const lt = await lget('trips'); const lp = await lget('posts');
  for (const t of lt){ const ps = lp.filter(p => p.trip===t.id);
    list.push({...t, where:'local', mine:true, role:'owner', members:[{uid:'me', name:nick()||'나'}], count:ps.length, photos:ps.reduce((n,p) => n+(p.photos||[]).length, 0), times:ps.map(p => p.at), pick:t.coverKey||'', cover:localCover(t, ps)}); }
  if (HAS_CLOUD){ try{ const sb = await cloud();
    let { data:mem, error:me1 } = await sb.from('members').select('trip, role, trips(id,title,owner,invite,invite_role,created_at,cover)').eq('uid', cloudMe());
    if (me1) ({ data:mem } = await sb.from('members').select('trip, role, trips(id,title,owner,invite,invite_role,created_at)').eq('uid', cloudMe()));
    const ids = (mem||[]).map(m => m.trip);
    let ps = [], allm = [];
    if (ids.length){ ps = (await sb.from('posts').select('trip,taken_at,photos').in('trip', ids)).data || []; allm = (await sb.from('members').select('trip,uid,name,role').in('trip', ids)).data || []; }
    for (const m of mem||[]){ const t = m.trips; if (!t) continue; const tp = ps.filter(p => p.trip===t.id);
      const cov = (t.cover && tp.some(p => (p.photos||[]).includes(t.cover))) ? t.cover : (tp.slice().sort((a,b) => new Date(a.taken_at)-new Date(b.taken_at)).find(p => p.photos && p.photos.length)||{}).photos?.[0] || null;
      list.push({id:t.id, where:'cloud', title:t.title, owner:t.owner, invite:t.invite, inviteRole:t.invite_role, created:new Date(t.created_at).getTime(), mine:t.owner===cloudMe(), role:m.role, pick:t.cover||'',
        members:allm.filter(x => x.trip===t.id).sort((a,b) => (a.uid===t.owner?-1:0)-(b.uid===t.owner?-1:0)), count:tp.length, photos:tp.reduce((n,p) => n+(p.photos||[]).length, 0), times:tp.map(p => new Date(p.taken_at).getTime()), coverPath:cov}); }
  }catch(e){ console.warn(e); toast('클라우드에 연결하지 못했어요'); } }
  list.sort((a,b) => (Math.max(b.created||0, ...(b.times||[])) - Math.max(a.created||0, ...(a.times||[]))));
  LG.trips = list; return list;
}
async function signed(paths){
  const need = paths.filter(p => p && !LG.urls.has(p)); if (need.length && LG.sb){
    const { data } = await LG.sb.storage.from('log').createSignedUrls(need, 60*60*6); (data||[]).forEach(d => { if (d.signedUrl) LG.urls.set(d.path, d.signedUrl); }); }
  return paths.map(p => LG.urls.get(p) || '');
}
const blobUrls = new Map();
function burl(b){ if (!(b instanceof Blob)) return ''; let u = blobUrls.get(b); if (!u){ u = URL.createObjectURL(b); blobUrls.set(b, u); } return u; }

/* ── 탭 화면 ── */
async function renderLog(){
  const box = $('lgList'); if (!box) return; meName();
  if (!LG.trips.length) box.innerHTML = '<p class="lgEmpty">불러오는 중…</p>';
  await loadTrips();
  meName(); document.querySelectorAll('#lgSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f===LG.filter));
  const shown = LG.trips.filter(t => LG.filter==='all' || (LG.filter==='mine' ? t.members.length<=1 : t.members.length>1));
  if (!shown.length){ box.innerHTML = `<div class="lgEmpty"><b>${LG.trips.length?'여기엔 아직 로그가 없어요':'첫 마이로그를 만들어 보세요'}</b><p>여행이나 하루를 하나의 로그로 묶고, 스튜디오 사진과 날짜·장소·메모를 올려요.${HAS_CLOUD?' 초대한 사람과 같이 쓸 수도 있어요.':''}</p></div>`; return; }
  const covers = await signed(shown.filter(t => t.where==='cloud').map(t => t.coverPath));
  let k = 0; shown.forEach(t => { if (t.where==='cloud') t.coverUrl = covers[k++]; else t.coverUrl = burl(t.cover); });
  box.innerHTML = shown.map((t,i) => { const many = t.members.length > 1;
    const av = t.members.slice(0,4).map((m,j) => `<span class="lgAv" style="background:${COLORS[j%COLORS.length]}">${esc(initial(m.name))}</span>`).join('');
    const sub = [range(t.times), t.photos?`사진 ${t.photos}`:'', t.count?`기록 ${t.count}`:''].filter(Boolean).join(' · ');
    return `<button class="lgCard${i?'':' big'}" data-id="${esc(t.id)}">
      ${t.coverUrl?`<span class="lgCov" style="background-image:url(&quot;${esc(t.coverUrl)}&quot;)"></span>`:'<span class="lgCov none"></span>'}
      ${many?`<span class="lgTag">함께 쓰는 중 · ${t.members.length}명</span>`:''}
      <span class="lgTx"><b>${esc(t.title)}</b><small>${esc(sub || '아직 기록이 없어요')}</small></span>
      ${many?`<span class="lgAvs">${av}</span>`:''}</button>`; }).join('');
}

/* ── 로그 하나 보기 (블로그형) ── */
async function openTrip(id){
  const t = LG.trips.find(x => x.id===id); if (!t) return; LG.cur = t;
  $('lgv').classList.add('on'); $('lgv').setAttribute('aria-hidden','false'); haptic('light');
  $('lgvTitle').textContent = t.title; $('lgvBody').innerHTML = '<p class="lgEmpty">불러오는 중…</p>';
  await loadPosts(); drawTrip();
  if (t.where==='cloud') listen(t.id);
}
function closeTrip(){ $('lgv').classList.remove('on'); $('lgv').setAttribute('aria-hidden','true'); LG.cur = null; unlisten(); renderLog(); }
async function loadPosts(){
  const t = LG.cur; if (!t) return;
  if (t.where==='local'){ const ps = await lget('posts', 'trip', t.id);
    LG.posts = ps.map(p => ({...p, up:p.created||p.at, mine:true, authorName:nick()||'나', urls:(p.photos||[]).map(burl), comments:[]})); }
  else { const sb = await cloud();
    const [{ data:ps }, { data:cs }, { data:ms }, lk] = await Promise.all([
      sb.from('posts').select('*').eq('trip', t.id), sb.from('comments').select('*').eq('trip', t.id).order('created_at'), sb.from('members').select('uid,name,role').eq('trip', t.id),
      sb.from('reactions').select('post,uid,emoji,created_at').eq('trip', t.id).order('created_at')]);
    LG.likesOn = !lk.error; const ls = lk.data || [];
    if (ms) t.members = ms.sort((a,b) => (a.uid===t.owner?-1:0)-(b.uid===t.owner?-1:0));
    const urls = await signed((ps||[]).flatMap(p => p.photos||[]));
    const nm = u => { const m = (ms||[]).find(x => x.uid===u); return m && m.name; };
    (cs||[]).forEach(c => { c.author_name = nm(c.author) || c.author_name; });
    let k = 0; LG.posts = (ps||[]).map(p => ({id:p.id, trip:p.trip, author:p.author, authorName:nm(p.author) || p.author_name, at:new Date(p.taken_at).getTime(), up:new Date(p.created_at||p.taken_at).getTime(), place:{name:p.place||'', area:p.area||'', addr:p.addr||'', lat:p.lat, lng:p.lng}, level:p.loc_level, memo:p.memo||'', filter:p.filter||'',
      paths:p.photos||[], urls:(p.photos||[]).map(() => urls[k++]), mine:p.author===cloudMe(), comments:(cs||[]).filter(c => c.post===p.id), likes:ls.filter(l => l.post===p.id).map(l => ({uid:l.uid, e:l.emoji}))})); }
  LG.posts.sort((a,b) => (b.up||b.at)-(a.up||a.at));
}
function canWrite(t){ return t.where==='local' || t.role!=='read'; }
function drawTrip(){
  const t = LG.cur; if (!t) return; const ps = LG.posts;
  let cover = (ps.find(p => p.urls.length)||{}).urls?.[0];
  ps.forEach(p => p.urls.forEach((u, i) => { if (t.pick && coverKey(t, p, i)===t.pick) cover = u; }));
  const av = t.members.map(m => `<span class="lgAv" style="background:${colorOf(t,m.uid)}">${esc(initial(m.name))}</span>`).join('');
  const who = t.members.length>1 ? `${t.members.map(m => esc(m.name||'이름 없음')).join(' · ')}가 함께 쓰는 로그` : (t.where==='cloud'?'혼자 쓰는 중 · 공유로 초대할 수 있어요':'이 폰에만 저장된 로그');
  let h = `<div class="lgHero">${cover?`<img src="${esc(cover)}" alt="">`:''}<div class="lgHt"><small>${esc(range(ps.map(p => p.at)) || fmtShort(t.created||Date.now()))}</small><h1>${esc(t.title)}</h1><div class="lgWho">${t.members.length>1?`<span class="lgAvs">${av}</span>`:''}<span>${who}</span></div>${t.where==='cloud'?`<button class="lgMeBtn" data-nick="1">내 이름 · ${esc(((t.members.find(m => m.uid===cloudMe())||{}).name)||nick()||'나')} 바꾸기</button>`:''}</div></div>`;
  const spots = new Set(ps.map(p => placeText(p.place)).filter(Boolean)).size;
  if (ps.length) h += `<p class="lgStat">${spots?`다녀간 곳 ${spots} · `:''}사진 ${ps.reduce((n,p) => n+p.urls.length, 0)} · 기록 ${ps.length}</p>`;
  if (!ps.length) h += `<div class="lgEmpty"><b>아직 기록이 없어요</b><p>${canWrite(t)?'아래 + 버튼으로 스튜디오 사진과 메모를 올려 보세요.':'보기만 할 수 있는 로그예요.'}</p></div>`;
  let day = '';
  ps.forEach(p => { const d = fmtDay(p.at); if (d!==day){ day = d; h += `<div class="lgDay">${d}</div>`; }
    const c = colorOf(t, p.author);
    const ph = p.urls.length===1 ? `<img class="lgPh1" src="${esc(p.urls[0])}" alt="사진 크게 보기" loading="lazy" data-pv="${p.id}" data-i="0">` : p.urls.length ? `<div class="lgPhs">${p.urls.map((u,i) => `<img src="${esc(u)}" alt="사진 크게 보기" loading="lazy" data-pv="${p.id}" data-i="${i}">`).join('')}</div>` : '';
    const map = '';
    const hr = t.where==='cloud' && LG.likesOn ? reactHtml(t, p) : '';
    const cm = t.where==='cloud' ? `<div class="lgCm" data-cm="${p.id}"><div class="lgAct">${hr}<button class="lgCmT" data-cmt="${p.id}">${p.comments.length?`댓글 ${p.comments.length}`:'댓글 달기'}</button></div><div class="lgCmL" hidden>${p.comments.map(x => `<p><b style="color:${colorOf(t,x.author)}">${esc(x.author_name||'')}</b> ${esc(x.body)}</p>`).join('')}<form data-cmf="${p.id}"><input maxlength="300" placeholder="댓글을 남겨요" aria-label="댓글"><button>올리기</button></form></div></div>` : '';
    h += `<article class="lgPost" data-pid="${p.id}"><div class="lgPh"><span class="lgAv" style="background:${c}">${esc(initial(p.authorName))}</span><b>${esc(p.authorName||'')}</b><span>${fmtTime(p.at)}${placeText(p.place)?` · ${esc(placeText(p.place))}`:''}</span>${p.mine || t.mine?`<button class="lgDel" data-del="${p.id}" aria-label="이 기록 지우기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg></button>`:''}</div>
      ${ph}${p.memo?`<p class="lgMemo">${esc(p.memo)}</p>`:''}${map}${p.filter?`<small class="lgMeta">필터 ${esc(p.filter)}</small>`:''}${cm}</article>`; });
  $('lgvBody').innerHTML = h; $('lgvBody').scrollTop = 0;
  $('lgvAdd').hidden = !canWrite(t);

}
/* 다녀간 곳 지도: 오픈스트리트맵 실제 지도에 핀 */
async function drawMap(pins, t){
  try{
    loadCss('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
    if (!window.L) await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
    const el = $('lgMapBox'); if (!el) return;
    const L = window.L; const m = L.map(el, {zoomControl:false, dragging:false, scrollWheelZoom:false, attributionControl:true, tap:false});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, className:'lgTiles', attribution:'© OpenStreetMap'}).addTo(m);
    const ll = pins.map(p => [p.place.lat, p.place.lng]);
    if (ll.length > 1) L.polyline(ll, {color:'#ff9f0a', weight:2, opacity:.7, dashArray:'4 6'}).addTo(m);
    pins.forEach(p => L.circleMarker([p.place.lat, p.place.lng], {radius:7, color:'#000', weight:2, fillColor:colorOf(t, p.author), fillOpacity:1}).addTo(m).bindTooltip(esc(p.place.name||''), {direction:'top'}));
    if (ll.length===1) m.setView(ll[0], pins[0].level==='area'?12:14); else m.fitBounds(ll, {padding:[28,28], maxZoom:14});
  }catch(e){ const b = $('lgMapBox'); if (b) b.parentNode.remove(); }
}
function listen(id){ unlisten(); if (!LG.sb) return;
  LG.chan = LG.sb.channel('log-'+id)
    .on('postgres_changes', {event:'*', schema:'public', table:'posts', filter:`trip=eq.${id}`}, () => refreshSoon())
    .on('postgres_changes', {event:'*', schema:'public', table:'comments', filter:`trip=eq.${id}`}, () => refreshSoon())
    .on('postgres_changes', {event:'*', schema:'public', table:'reactions', filter:`trip=eq.${id}`}, () => refreshSoon())
    .subscribe(); }
function unlisten(){ if (LG.chan && LG.sb){ LG.sb.removeChannel(LG.chan); } LG.chan = null; }
let rT = 0; function refreshSoon(){ clearTimeout(rT); rT = setTimeout(async () => { if (!LG.cur) return; const y = $('lgvBody').scrollTop; await loadPosts(); drawTrip(); $('lgvBody').scrollTop = y; }, 500); }

/* ── 기록 쓰기 ── */
function studioShots(){ return (S.shots||[]).filter(s => s.kind==='img'); }
function openWrite(tripId, preset){
  const t = LG.trips.find(x => x.id===tripId) || LG.cur || LG.trips.find(x => canWrite(x));
  LG.edit = null; $('lwrTitle').textContent = '새 기록'; $('lwrGo').textContent = '올리기'; $('lwrKeepW').hidden = true; $('lwrTripB').hidden = false;
  LG.writeTrip = t || null; LG.sel = preset ? [preset] : []; LG.place = null; LG.level = 'area'; LG.whenAuto = true;
  $('lwrTrip').textContent = t ? t.title : '새 로그를 먼저 만들어요';
  $('lwrMemo').value = ''; $('lwrQ').value = ''; $('lwrRes').innerHTML = ''; $('lwrRes').hidden = true;
  $('lwrWhen').value = toLocalInput(Date.now());
  drawPick(); syncPlace(); syncLevel(); fillFromPhotos();
  $('lwr').classList.add('on'); $('lwr').setAttribute('aria-hidden','false'); haptic('light');
}
/* ── 기록 고치기: 메모·날짜·장소·공개 범위, 올린 사진 빼기, 스튜디오 사진 더하기 ── */
function openEdit(p){
  const t = LG.cur; if (!t || !p) return;
  LG.edit = p; LG.writeTrip = t; LG.sel = []; LG.whenAuto = false; LG.keep = (p.urls||[]).map((u, i) => i);
  LG.place = p.place && (p.place.lat != null || p.place.name) && p.level !== 'hide' ? {...p.place, custom:!!p.place.name && p.place.name !== p.place.area} : null; LG.placeSrc = '예전 장소'; LG.level = p.level==='hide' ? 'area' : (p.level||'area');
  $('lwrTitle').textContent = '기록 고치기'; $('lwrGo').textContent = '저장'; $('lwrTripB').hidden = true; $('lwrKeepW').hidden = !(p.urls||[]).length;
  $('lwrMemo').value = p.memo || ''; $('lwrQ').value = ''; $('lwrRes').innerHTML = ''; $('lwrRes').hidden = true;
  $('lwrWhen').value = toLocalInput(p.at || Date.now());
  drawKeep(); drawPick(); syncPlace(); syncLevel();
  $('lwr').classList.add('on'); $('lwr').setAttribute('aria-hidden','false'); haptic('light');
}
function drawKeep(){ const p = LG.edit; if (!p) return;
  $('lwrKeep').innerHTML = LG.keep.map(i => `<div style="background-image:url(&quot;${p.urls[i]}&quot;)"><button data-kx="${i}" aria-label="이 사진 빼기">×</button></div>`).join('') || '<p class="lgEmpty">올린 사진을 모두 뺐어요.</p>'; }
async function saveEdit(){
  const p = LG.edit, t = LG.cur; if (!p || !t) return; ownName($('lwrQ').value);
  const memo = $('lwrMemo').value.trim(); const shots = LG.sel.map(id => (S.shots||[]).find(s => s.id===id)).filter(Boolean);
  if (LG.keep.length + shots.length > MAXPH){ toast(`사진은 한 기록에 ${MAXPH}장까지예요`); return; }
  if (!memo && !shots.length && !LG.keep.length && !LG.place){ toast('사진, 메모, 장소 중 하나는 남겨 주세요'); return; }
  const at = new Date($('lwrWhen').value).getTime() || p.at || Date.now();
  const place = reducePlace(LG.place, LG.place ? LG.level : 'hide'), level = LG.place ? LG.level : 'hide';
  $('lwrGo').disabled = true; prog('고치는 중…');
  try{
    const blobs = []; for (const sh of shots) blobs.push(await shrink(sh.blob));
    if (t.where==='local'){
      const all = await lget('posts', 'trip', t.id), o = all.find(x => x.id===p.id); if (!o) throw new Error('gone');
      await lput('posts', {...o, at, place, level, memo, photos:LG.keep.map(i => o.photos[i]).concat(blobs)});
    } else {
      const sb = await cloud(), add = [];
      for (let i=0;i<blobs.length;i++){ prog(`사진 올리는 중… ${i+1}/${blobs.length}`); const path = `${t.id}/${uid()}.jpg`;
        const r = await sb.storage.from('log').upload(path, blobs[i], {contentType:'image/jpeg'}); if (r.error) throw r.error; add.push(path); }
      const keep = LG.keep.map(i => p.paths[i]), gone = (p.paths||[]).filter(x => !keep.includes(x));
      const r = await sb.from('posts').update({taken_at:new Date(at).toISOString(), place:place.name, area:place.area, addr:place.addr, lat:place.lat, lng:place.lng, loc_level:level, memo, photos:keep.concat(add)}).eq('id', p.id).select('id');
      if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('not allowed');
      if (gone.length) sb.storage.from('log').remove(gone).catch(() => {});
    }
    prog('기록을 고쳤어요', 'ok'); haptic('confirm'); closeWrite(); LG.edit = null; await loadPosts(); drawTrip();
  }catch(e){ console.warn(e); prog(tooMany(e) ? '사진 20장은 Supabase 설정을 바꾼 뒤에 올라가요. 지금은 10장까지예요' : /not allowed|permission|policy/i.test(e && e.message || '') ? '고칠 수 없어요. Supabase에 새 설정을 넣어야 해요' : '고치지 못했어요', 'err'); }
  $('lwrGo').disabled = false;
}
function closeWrite(){ $('lwr').classList.remove('on'); $('lwr').setAttribute('aria-hidden','true'); }
function drawPick(){
  const ss = studioShots();
  $('lwrCount').textContent = LG.sel.length ? `${LG.sel.length}장 선택` : '사진 없이 메모만 올려도 돼요';
  $('lwrGrid').innerHTML = ss.length ? ss.slice(0, 120).map(s => { const k = LG.sel.indexOf(s.id);
    return `<button data-sid="${s.id}" class="${k>=0?'on':''}" style="background-image:url(&quot;${s.url}&quot;)" aria-label="스튜디오 사진${k>=0?` ${k+1}번째로 고름`:''}">${k>=0?`<b>${k+1}</b>`:''}</button>`; }).join('')
    : '<p class="lgEmpty">스튜디오에 사진이 없어요. 찍거나 스튜디오 + 로 가져오면 여기서 고를 수 있어요.</p>';
}
async function fillFromPhotos(){
  const s = (S.shots||[]).find(x => x.id===LG.sel[0]); if (!s) return;
  const when = (s.cfg && s.cfg.when) || s.t; if (when && LG.whenAuto) $('lwrWhen').value = toLocalInput(when);
  const gs = LG.sel.map(id => (S.shots||[]).find(x => x.id===id)).find(x => x && x.cfg && x.cfg.geo); /* 고른 사진 중 위치가 있는 첫 장 */
  const g = gs && gs.cfg.geo; if (g) LG.bias = g;
  if (g && !LG.place){ $('lwrPlace').textContent = '사진 위치로 장소 찾는 중…'; const p = await reverse(g.lat, g.lng); if (!LG.place){ LG.place = p; LG.placeSrc = '사진 위치로 찾음'; syncPlace(); } }
}
function syncPlace(){
  const p = LG.place;
  $('lwrPlace').textContent = p ? (placeText({...p, name:p.custom ? p.name : ''}) || p.name || '이름 없는 곳') : '장소 없음';
  $('lwrAddr').textContent = p ? [p.addr, LG.placeSrc].filter(Boolean).join(' · ') : '지금 위치나 검색으로 넣어요';
  $('lwrClr').hidden = !p;
}
/* 장소 칸에 직접 적은 이름: 지도 위치가 있으면 그대로 두고 이름만 바꿔요 */
function ownName(q){ q = (q||'').trim().slice(0, 60); if (!q) return;
  const o = LG.place; LG.place = o && o.lat != null ? {...o, name:q, custom:true} : {name:q, area:'', addr:'', lat:null, lng:null, custom:true};
  LG.placeSrc = '직접 적음'; $('lwrQ').value = ''; $('lwrRes').hidden = true; syncPlace(); }
function syncLevel(){ document.querySelectorAll('#lwrLv button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lv===LG.level)); }
async function submitWrite(){
  if (LG.edit) return saveEdit();
  ownName($('lwrQ').value);
  const t = LG.writeTrip; if (!t){ toast('올릴 로그를 먼저 골라 주세요'); $('lwrTripB').click(); return; }
  const memo = $('lwrMemo').value.trim(); const shots = LG.sel.map(id => (S.shots||[]).find(s => s.id===id)).filter(Boolean);
  if (!memo && !shots.length && !LG.place){ toast('사진, 메모, 장소 중 하나는 넣어 주세요'); return; }
  const at = new Date($('lwrWhen').value).getTime() || Date.now();
  const place = reducePlace(LG.place, LG.place ? LG.level : 'hide');
  const filter = shots.length ? (camName(shotCam(shots[0])) || '') : '';
  $('lwrGo').disabled = true; prog(shots.length ? `사진 올리는 중… 0/${shots.length}` : '올리는 중…');
  try{
    const blobs = []; for (let i=0;i<shots.length;i++){ blobs.push(await shrink(shots[i].blob)); }
    if (t.where==='local'){
      await lput('posts', {id:uid(), trip:t.id, at, place, level:LG.place?LG.level:'hide', memo, filter:filter==='필터 없음'?'':filter, photos:blobs, created:Date.now()});
    } else {
      const sb = await cloud(); const paths = [];
      for (let i=0;i<blobs.length;i++){ prog(`사진 올리는 중… ${i+1}/${blobs.length}`); const path = `${t.id}/${uid()}.jpg`;
        const r = await sb.storage.from('log').upload(path, blobs[i], {contentType:'image/jpeg'}); if (r.error) throw r.error; paths.push(path); }
      const r = await sb.from('posts').insert({trip:t.id, author_name:nick()||'나', taken_at:new Date(at).toISOString(), place:place.name, area:place.area, addr:place.addr, lat:place.lat, lng:place.lng, loc_level:LG.place?LG.level:'hide', memo, filter:filter==='필터 없음'?'':filter, photos:paths});
      if (r.error) throw r.error;
    }
    prog('마이로그에 올렸어요', 'ok'); haptic('confirm'); closeWrite();
    if (LG.cur && LG.cur.id===t.id){ await loadPosts(); drawTrip(); } else { await loadTrips(); openTrip(t.id); }
  }catch(e){ console.warn(e); prog(tooMany(e) ? '사진 20장은 Supabase 설정을 바꾼 뒤에 올라가요. 지금은 10장까지예요' : '올리지 못했어요', 'err'); }
  $('lwrGo').disabled = false;
}

/* ── 새 로그 · 참여 · 이름 ── */
function ask(title, fields, okLabel){ return new Promise(ok => {
  $('lgAskT').textContent = title;
  $('lgAskF').innerHTML = fields.map((f,i) => `<label>${esc(f.label)}<input data-k="${f.k}"${f.pw?' type="password" autocomplete="current-password"':''} maxlength="${f.max||40}" value="${esc(f.value||'')}" placeholder="${esc(f.ph||'')}" ${i?'':'autofocus'}></label>${f.note?`<small>${esc(f.note)}</small>`:''}`).join('');
  $('lgAskOk').textContent = okLabel || '확인'; $('lgAsk').hidden = false;
  setTimeout(() => { const i = $('lgAskF').querySelector('input'); i && i.focus(); }, 60);
  const done = v => { $('lgAsk').hidden = true; $('lgAskOk').onclick = $('lgAskNo').onclick = null; ok(v); };
  $('lgAskNo').onclick = () => done(null);
  $('lgAskOk').onclick = () => { const v = {}; $('lgAskF').querySelectorAll('input').forEach(i => v[i.dataset.k] = i.value.trim()); done(v); };
}); }
async function needNick(){ if (nick()) return nick();
  const v = await ask('같이 쓰는 사람에게 보일 이름', [{k:'n', label:'이름', ph:'예: 귤', max:12}], '저장'); if (!v || !v.n) return '';
  localStorage.setItem(NICK, v.n); return v.n; }
async function newTrip(){
  const fs = [{k:'t', label:'로그 이름', ph:'예: 함덕 겨울 바다', max:30}];
  if (HAS_CLOUD && !nick()) fs.push({k:'n', label:'내 이름', ph:'같이 쓰는 사람에게 보여요', max:12});
  const v = await ask('새 마이로그', fs, '만들기'); if (!v || !v.t) return;
  if (v.n) localStorage.setItem(NICK, v.n);
  let id;
  if (HAS_CLOUD){ try{ const sb = await cloud(); const r = await sb.rpc('create_trip', {t:v.t, nick:nick()||'나'}); if (r.error) throw r.error; id = r.data; }
    catch(e){ console.warn(e); toast('클라우드에 만들지 못해서 이 폰에 만들었어요'); } }
  if (!id){ id = uid(); await lput('trips', {id, title:v.t, created:Date.now()}); }
  haptic('confirm'); await loadTrips(); renderLog(); openTrip(id);
}
async function joinTrip(code){
  if (!HAS_CLOUD){ toast('함께 쓰기는 클라우드를 연결한 뒤에 쓸 수 있어요'); return; }
  const fs = [{k:'c', label:'초대 코드', value:code||'', ph:'받은 코드 10자리', max:16}];
  if (!nick()) fs.push({k:'n', label:'내 이름', ph:'같이 쓰는 사람에게 보여요', max:12});
  const v = await ask('초대 코드로 참여', fs, '참여'); if (!v || !v.c) return; if (v.n) localStorage.setItem(NICK, v.n);
  try{ const sb = await cloud(); const r = await sb.rpc('join_trip', {code:v.c.toLowerCase().replace(/\s/g,''), nick:nick()||'친구'}); if (r.error || !r.data) throw r.error || 0;
    haptic('confirm'); toast('로그에 참여했어요'); await loadTrips(); if (!S.deck) openDeck('log'); else setTab('log'); openTrip(r.data); }
  catch(e){ console.warn(e); toast('코드를 찾지 못했어요. 다시 확인해 주세요'); }
}

/* ── 공유 ── */
function inviteText(t){ const link = location.origin + location.pathname + '#join=' + t.invite;
  return `'${t.title}' 마이로그를 같이 써요.\n그해, 제주 앱 → 마이로그 → 초대 코드로 참여에 ${t.invite.toUpperCase()} 를 넣거나 이 링크를 열어 주세요.\n${link}`; }
function shareText(s){ try{ if (APP && APP.share){ APP.share(s); return; } }catch(e){}
  if (navigator.share){ navigator.share({text:s}).catch(() => {}); return; } copy(s); }
function copy(s){ try{ if (APP && APP.copy){ APP.copy(s); toast('복사했어요'); return; } }catch(e){}
  (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast('복사했어요'), () => toast('복사하지 못했어요')); }
function openShare(){
  const t = LG.cur; if (!t) return; const b = $('lshBody');
  if (t.where==='local'){
    b.innerHTML = `<p class="lshNote">${HAS_CLOUD?'이 로그는 아직 이 폰에만 있어요. 함께 쓰기를 켜면 사진과 기록이 클라우드로 옮겨지고, 초대한 사람만 볼 수 있어요.':'함께 쓰기는 클라우드 연결이 끝나면 켜져요. 지금은 이 폰에만 저장돼요.'}</p>
      ${HAS_CLOUD?'<button class="lshBig" id="lshUp">함께 쓰기 켜기</button>':''}
      <div class="lshRow"><button id="lshCov">대표 사진 고르기</button><button id="lshRen">로그 이름 바꾸기</button><button id="lshDelT" class="del">로그 지우기</button></div>`;
  } else {
    const ms = t.members.map(m => `<div class="lshM"><span class="lgAv" style="background:${colorOf(t,m.uid)}">${esc(initial(m.name))}</span><span>${esc(m.name||'이름 없음')}${m.uid===cloudMe()?' (나)':''}</span>${m.uid===cloudMe()?'<button class="lshMe" data-nick="1">이름 바꾸기</button>':''}<small>${m.uid===t.owner?'만든 사람':m.role==='read'?'보기만':'같이 쓰기'}</small>${t.mine && m.uid!==t.owner?`<button data-kick="${m.uid}" aria-label="${esc(m.name)} 내보내기">내보내기</button>`:''}</div>`).join('');
    b.innerHTML = `<div class="lshL">함께 쓰는 사람</div><div class="lshMs">${ms}</div>
      ${t.mine?`<div class="lshL">초대 링크로 들어온 사람은</div><div class="lgSeg2" id="lshRole"><button data-r="write" aria-pressed="${t.inviteRole!=='read'}">같이 쓰기</button><button data-r="read" aria-pressed="${t.inviteRole==='read'}">보기만</button></div>`:''}
      <div class="lshCode"><small>초대 코드</small><b>${esc(t.invite.toUpperCase())}</b></div>
      <div class="lshBtns"><button id="lshKakao"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h16v11H9l-5 4z"/></svg>카톡 등으로 보내기</button><button id="lshCopy"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>초대 글 복사</button></div>
      <p class="lshNote">초대 코드를 받은 사람만 볼 수 있어요. ${t.mine?'코드를 바꾸면 예전 코드로는 더 들어올 수 없어요.':''}</p>
      <div class="lshRow">${t.mine?'<button id="lshCov">대표 사진 고르기</button><button id="lshNew">초대 코드 바꾸기</button><button id="lshRen">로그 이름 바꾸기</button><button id="lshDelT" class="del">로그 지우기</button>':'<button id="lshNick">내 이름 바꾸기</button><button id="lshLeave" class="del">로그에서 나가기</button>'}</div>`;
  }
  $('lsh').classList.add('on'); haptic('light');
}
function closeShare(){ $('lsh').classList.remove('on'); }
async function uploadTrip(){
  const t = LG.cur; if (!t || t.where!=='local') return; if (!(await needNick())) return;
  try{ const sb = await cloud(); prog('함께 쓰기 준비 중…');
    const r = await sb.rpc('create_trip', {t:t.title, nick:nick()}); if (r.error) throw r.error; const nid = r.data;
    const ps = await lget('posts', 'trip', t.id); let n = 0;
    for (const p of ps){ const paths = [];
      for (const b of p.photos||[]){ prog(`옮기는 중… 사진 ${++n}`); const path = `${nid}/${uid()}.jpg`; const u = await sb.storage.from('log').upload(path, b, {contentType:'image/jpeg'}); if (u.error) throw u.error; paths.push(path); }
      const pl = p.place || {}; const q = await sb.from('posts').insert({trip:nid, author_name:nick(), taken_at:new Date(p.at).toISOString(), place:pl.name||'', area:pl.area||'', addr:pl.addr||'', lat:pl.lat, lng:pl.lng, loc_level:p.level||'hide', memo:p.memo||'', filter:p.filter||'', photos:paths}); if (q.error) throw q.error; }
    for (const p of ps) await ldel('posts', p.id); await ldel('trips', t.id);
    prog('함께 쓰기를 켰어요', 'ok'); closeShare(); await loadTrips(); LG.cur = null; openTrip(nid); setTimeout(openShare, 700);
  }catch(e){ console.warn(e); prog('옮기지 못했어요. 이 폰의 로그는 그대로 있어요', 'err'); }
}

/* 내 이름 바꾸기: 혼자 쓰는 로그와 이미 들어간 함께 쓰는 로그 모두 */
const MAXPH = 20;
const tooMany = e => !!e && (e.code==='23514' || /photos_check/.test(e.message||''));
async function renameMe(after){
  const me = LG.cur && LG.cur.members && LG.cur.members.find(m => m.uid===cloudMe());
  const v = await ask('내 이름 바꾸기', [{k:'n', label:'로그에 보일 내 이름', value:(me && me.name) || nick(), max:12}], '저장'); if (!v || !v.n) return;
  localStorage.setItem(NICK, v.n);
  try{
    if (HAS_CLOUD){ const sb = await cloud(); if (cloudMe()){ const r = await sb.from('members').update({name:v.n}).eq('uid', cloudMe()).select('trip'); if (r.error) throw r.error; } }
    if (LG.cur){ await loadPosts(); drawTrip(); } meName(); renderLog(); if (after) after(); toast('이름을 바꿨어요');
  }catch(err){ toast('바꾸지 못했어요. 잠시 뒤 다시 해 주세요'); }
}
/* 좋아요: 누르면 바로 하트가 채워지고, 다시 누르면 취소 */
function nameIn(t, u){ const m = (t.members||[]).find(x => x.uid===u); return u===cloudMe() ? '나' : (m && m.name) || ''; }
const RX = ['❤️','👍','😂','😮','🥹','🔥'];
function reactHtml(t, p){
  const me = cloudMe(), rs = p.likes || [];
  const chips = RX.map(e => { const who = rs.filter(r => r.e===e); if (!who.length) return '';
    const mine = who.some(r => r.uid===me);
    return `<button class="rxC${mine?' on':''}" data-rx="${p.id}|${e}" aria-pressed="${mine}" aria-label="${e} ${who.length}">${e}<span>${who.length}</span></button>`; }).join('');
  const pick = `<div class="rxPick" hidden>${RX.map(e => `<button data-rx="${p.id}|${e}" aria-label="${e} 남기기">${e}</button>`).join('')}</div>`;
  const people = []; rs.forEach(r => { const n = nameIn(t, r.uid); if (!n) return; let o = people.find(x => x.n===n); if (!o) people.push(o = {n, e:''}); o.e += r.e; });
  return `<div class="rxRow">${chips}<button class="rxAdd" data-rxo="${p.id}" aria-label="리액션 남기기"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/></svg><b>+</b></button>${pick}</div>${people.length?`<small class="lgLkW">${people.map(o => `${esc(o.n)} ${o.e}`).join(' · ')}</small>`:''}`;
}
let lkBusy = false;
async function toggleLike(pid, em){
  const p = LG.posts.find(x => x.id===pid); if (!p || lkBusy || !cloudMe() || !RX.includes(em)) return; lkBusy = true;
  const me = cloudMe(), on = p.likes.some(r => r.uid===me && r.e===em), was = p.likes.slice();
  p.likes = on ? p.likes.filter(r => !(r.uid===me && r.e===em)) : p.likes.concat({uid:me, e:em}); haptic(on ? 'light' : 'confirm');
  const y = $('lgvBody').scrollTop; drawTrip(); $('lgvBody').scrollTop = y;
  try{ const sb = await cloud();
    const r = on ? await sb.from('reactions').delete().eq('post', pid).eq('uid', me).eq('emoji', em) : await sb.from('reactions').insert({post:pid, trip:LG.cur.id, emoji:em});
    if (r.error && r.error.code!=='23505') throw r.error;
  }catch(err){ p.likes = was; drawTrip(); $('lgvBody').scrollTop = y; toast('리액션을 남기지 못했어요'); }
  lkBusy = false;
}
function meName(){ const b = $('lgMeName'); if (b) b.textContent = nick() || '아직 없음'; }

/* ── 화면 만들기 ── */
function build(){
  const sec = document.createElement('section'); sec.id = 'log'; sec.className = 'scr';
  sec.innerHTML = `<div class="page"><div class="myHead"><h2 class="t">마이로그</h2><button class="lgJoin" id="lgJoin">${HAS_CLOUD?'초대 코드로 참여':''}</button></div>
    <button class="lgMeRow" id="lgMe" data-nick="1"><span>내 이름</span><b id="lgMeName"></b><i>바꾸기 ›</i></button><div class="lgSeg" id="lgSeg"><button data-f="all">전체</button><button data-f="mine">혼자 쓰는 로그</button><button data-f="shared">함께 쓰는 로그</button></div><div id="lgList"></div></div>
    <button class="addFab" id="lgNew" aria-label="새 마이로그"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>`;
  document.querySelector('#deck .tabs').appendChild(sec);
  const nb = document.createElement('button'); nb.dataset.s = 'log';
  nb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/><path d="M9 9h6M9 13h4"/></svg>마이로그';
  $('nav').appendChild(nb);
  if (!HAS_CLOUD) $('lgJoin').hidden = true;

  const v = document.createElement('div'); v.id = 'lgv'; v.setAttribute('aria-hidden','true');
  v.innerHTML = `<div class="lgBar"><button id="lgvBack" aria-label="뒤로"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><b id="lgvTitle"></b><button id="lgvShare" aria-label="공유와 함께 쓰기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>
    <div class="lgvBody" id="lgvBody"></div>
    <button class="addFab" id="lgvAdd" aria-label="기록 올리기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>
    <div class="selAsk" id="lgPmAsk" hidden><div><p>이 기록</p><div class="rw"><button id="lgPmEdit">고치기</button><button id="lgPmDel" class="del">지우기</button></div><button class="lgPmNo" id="lgPmNo">닫기</button></div></div>
    <div class="selAsk" id="lgCvAsk" hidden><div><p>이 사진</p><div class="rw"><button id="lgCvYes">대표 사진으로 바꾸기</button></div><button class="lgPmNo" id="lgCvNo">닫기</button></div></div>
    <div id="lpv" hidden role="dialog" aria-label="사진 보기"><div class="lpvTop"><span id="lpvN"></span><button id="lpvCov" class="lpvCov" hidden>대표 사진으로</button><button id="lpvX" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="lpvTrack" id="lpvT"></div><button class="lpvAr l" id="lpvL" aria-label="이전 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><button class="lpvAr r" id="lpvR" aria-label="다음 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg></button><div class="lpvCap" id="lpvCap"></div></div>
    <div class="selAsk" id="lgDelAsk" hidden><div><p id="lgDelT"></p><div class="rw"><button id="lgDelNo">취소</button><button id="lgDelYes" class="del">지우기</button></div></div></div>`;
  document.body.appendChild(v);

  const w = document.createElement('div'); w.id = 'lwr'; w.setAttribute('aria-hidden','true');
  w.innerHTML = `<div class="lgBar"><button id="lwrNo" class="txt">취소</button><b id="lwrTitle">새 기록</b><button id="lwrGo" class="go">올리기</button></div>
    <div class="lwrBody">
      <button class="lwrRow" id="lwrTripB"><span class="k">올릴 로그</span><span id="lwrTrip"></span><i>›</i></button>
      <div id="lwrKeepW" hidden><div class="lwrL"><span>올린 사진</span><span>×를 누르면 빠져요</span></div><div class="lwrKeep" id="lwrKeep"></div></div>
      <div class="lwrL"><span>스튜디오에서 고르기</span><span id="lwrCount"></span></div><div class="lwrGrid" id="lwrGrid"></div>
      <label class="lwrRow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><input type="datetime-local" id="lwrWhen" aria-label="날짜와 시간"></label>
      <div class="lwrRow lwrPl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span class="pt"><b id="lwrPlace"></b><small id="lwrAddr"></small></span><button id="lwrClr" aria-label="장소 빼기">×</button><button id="lwrHere">지금 위치</button></div>
      <button class="lwrMapB" id="lwrMapB"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>지도에서 직접 고르기</button>
      <form class="lwrQ" id="lwrQf"><input id="lwrQ" placeholder="장소 찾기 또는 이름 직접 적기 (예: 함덕해수욕장)" aria-label="장소 검색" enterkeyhint="search"><button>찾기</button></form>
      <div class="lwrRes" id="lwrRes" hidden></div>
      <label class="lwrL" for="lwrMemo"><span>메모</span></label><textarea id="lwrMemo" maxlength="2000" placeholder="그날의 이야기를 남겨요"></textarea>
      <div class="lwrL"><span>이 기록의 위치 공개</span></div>
      <div class="lgSeg2" id="lwrLv"><button data-lv="exact">정확한 장소</button><button data-lv="area">동네까지만</button><button data-lv="hide">숨기기</button></div>
      <small class="lwrFoot">장소 이름과 지도는 오픈스트리트맵(© OpenStreetMap)과 Photon으로 찾아요.</small>
    </div>`;
  document.body.appendChild(w);

  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'lsh';
  sh.innerHTML = `<div><div class="gb"><i></i></div><h3>공유와 함께 쓰기</h3><div id="lshBody"></div></div>`;
  document.body.appendChild(sh);
  const ak = document.createElement('div'); ak.className = 'selAsk lgAsk'; ak.id = 'lgAsk'; ak.hidden = true;
  ak.innerHTML = `<div><p id="lgAskT"></p><div id="lgAskF"></div><div class="rw"><button id="lgAskNo">취소</button><button id="lgAskOk"></button></div></div>`;
  document.body.appendChild(ak);
  const tp = document.createElement('div'); tp.className = 'sheet'; tp.id = 'ltp';
  tp.innerHTML = `<div><div class="gb"><i></i></div><h3>어느 로그에 올릴까요</h3><div id="ltpList" class="ltpList"></div><button class="lshBig" id="ltpNew">새 로그 만들기</button></div>`;
  document.body.appendChild(tp);
}

/* ── 이벤트 ── */
function wire(){
  pvWire();
  $('lgMe').onclick = () => renameMe();
  $('lgSeg').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; LG.filter = b.dataset.f; haptic('tick'); renderLog(); };
  $('lgList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) openTrip(b.dataset.id); };
  $('lgNew').onclick = newTrip; $('lgJoin').onclick = () => joinTrip('');
  $('lgvBack').onclick = closeTrip; $('lgvShare').onclick = openShare; $('lgvAdd').onclick = () => openWrite(LG.cur && LG.cur.id);
  /* 사진 꾹 누르기: 대표 사진으로 바꾸기 */
  let lpT = 0, lpAt = null, lpFired = 0;
  const lpCancel = () => { clearTimeout(lpT); lpT = 0; };
  $('lgvBody').addEventListener('pointerdown', e => { const im = e.target.closest('[data-pv]'); if (!im || !LG.cur || !LG.cur.mine) return;
    lpAt = {x:e.clientX, y:e.clientY}; lpCancel();
    lpT = setTimeout(() => { lpT = 0; const p = LG.posts.find(x => x.id===im.dataset.pv); if (!p) return; lpFired = Date.now();
      LG.cvItem = {u:p.urls[+im.dataset.i||0], p, k:+im.dataset.i||0}; $('lgCvAsk').hidden = false; haptic('medium'); }, 480); });
  $('lgvBody').addEventListener('pointermove', e => { if (lpT && lpAt && Math.hypot(e.clientX-lpAt.x, e.clientY-lpAt.y) > 10) lpCancel(); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev => $('lgvBody').addEventListener(ev, lpCancel));
  $('lgvBody').addEventListener('contextmenu', e => { if (e.target.closest('[data-pv]')) e.preventDefault(); });
  $('lgCvNo').onclick = () => { $('lgCvAsk').hidden = true; };
  $('lgCvYes').onclick = () => { $('lgCvAsk').hidden = true; setCover(LG.cvItem); };
  $('lgvBody').addEventListener('click', e => { if (e.target.closest('.lgMeBtn')){ renameMe(); return; }
    const pv = e.target.closest('[data-pv]'); if (pv){ if (Date.now() - lpFired < 700) return; const p = LG.posts.find(x => x.id===pv.dataset.pv); if (p) openPv(p, +pv.dataset.i||0); return; }
    const gm = e.target.closest('[data-gm]'); if (gm){ const p = LG.posts.find(x => x.id===gm.dataset.gm); if (p) openExt(gopen(p.place)); return; }
    const rx = e.target.closest('[data-rx]'); if (rx){ const [pid, em] = rx.dataset.rx.split('|'); const pk = rx.closest('.rxPick'); if (pk) pk.hidden = true; toggleLike(pid, em); return; }
    const ro = e.target.closest('[data-rxo]'); if (ro){ const pk = ro.parentNode.querySelector('.rxPick'); document.querySelectorAll('.rxPick').forEach(x => { if (x!==pk) x.hidden = true; }); pk.hidden = !pk.hidden; haptic('tick'); return; }
    const ct = e.target.closest('[data-cmt]'); if (ct){ const l = ct.closest('.lgCm').querySelector('.lgCmL'); l.hidden = !l.hidden; if (!l.hidden) l.querySelector('input').focus(); return; }
    const d0 = e.target.closest('[data-del]'); if (d0){ const pp = LG.posts.find(x => x.id===d0.dataset.del); LG.delId = d0.dataset.del; if (pp && pp.mine){ $('lgPmAsk').hidden = false; haptic('light'); return; } }
    const d = d0; if (d){ LG.delId = d.dataset.del; LG.delMode = 'post'; $('lgDelYes').textContent = '지우기'; $('lgDelT').textContent = LG.cur && LG.cur.where==='cloud' ? '이 기록을 지울까요? 같이 쓰는 사람 화면에서도 지워져요.' : '이 기록을 지울까요?'; $('lgDelAsk').hidden = false; haptic('light'); }
  });
  $('lgvBody').addEventListener('submit', async e => { const f = e.target.closest('[data-cmf]'); if (!f) return; e.preventDefault();
    const i = f.querySelector('input'), body = i.value.trim(); if (!body) return; if (!(await needNick())) return;
    try{ const sb = await cloud(); const r = await sb.from('comments').insert({post:f.dataset.cmf, trip:LG.cur.id, author_name:nick(), body}); if (r.error) throw r.error; i.value = ''; await loadPosts(); drawTrip();
      const l = document.querySelector(`[data-cm="${f.dataset.cmf}"] .lgCmL`); if (l) l.hidden = false; }catch(err){ toast('댓글을 올리지 못했어요'); } });
  $('lgDelNo').onclick = () => { $('lgDelAsk').hidden = true; };
  $('lgPmNo').onclick = () => { $('lgPmAsk').hidden = true; };
  $('lgPmEdit').onclick = () => { $('lgPmAsk').hidden = true; openEdit(LG.posts.find(x => x.id===LG.delId)); };
  $('lgPmDel').onclick = () => { $('lgPmAsk').hidden = true; LG.delMode = 'post'; $('lgDelYes').textContent = '지우기';
    $('lgDelT').textContent = LG.cur && LG.cur.where==='cloud' ? '이 기록을 지울까요? 같이 쓰는 사람 화면에서도 지워져요.' : '이 기록을 지울까요?'; $('lgDelAsk').hidden = false; };
  $('lwrKeep').onclick = e => { const b = e.target.closest('[data-kx]'); if (!b) return; LG.keep = LG.keep.filter(i => i !== +b.dataset.kx); haptic('tick'); drawKeep(); };
  $('lgDelYes').onclick = doDel;
  $('lwrNo').onclick = closeWrite; $('lwrGo').onclick = submitWrite;
  $('lwrGrid').onclick = e => { const b = e.target.closest('[data-sid]'); if (!b) return; const id = b.dataset.sid, k = LG.sel.indexOf(id);
    if (k>=0) LG.sel.splice(k,1); else if (LG.sel.length < MAXPH) LG.sel.push(id); else { toast(`한 번에 ${MAXPH}장까지 올릴 수 있어요`); return; }
    haptic('tick'); drawPick(); if (k<0 && (LG.sel.length===1 || !LG.place)) fillFromPhotos(); };
  $('lwrWhen').oninput = () => { LG.whenAuto = false; };
  $('lwrHere').onclick = async () => { $('lwrPlace').textContent = '지금 위치를 찾는 중…'; $('lwrAddr').textContent = '';
    try{ const g = await hereNow(); const p = await reverse(g.lat, g.lng); LG.place = p; LG.placeSrc = '지금 위치'; syncPlace(); haptic('tick'); }
    catch(e){ syncPlace(); toast('위치를 찾지 못했어요. 위치 권한을 확인해 주세요'); } };
  $('lwrClr').onclick = () => { LG.place = null; syncPlace(); };
  $('lwrMapB').onclick = pickOnMap;
  $('lwrQf').onsubmit = async e => { e.preventDefault(); const q = $('lwrQ').value.trim(); if (!q) return; const box = $('lwrRes'); box.hidden = false; box.innerHTML = '<p>찾는 중…</p>';
    const own = `<button data-own="1" class="lwrOwn"><b>‘${esc(q)}’ 이름 그대로 쓰기</b><small>${LG.place && LG.place.lat != null ? '고른 위치는 그대로, 이름만 이걸로 저장해요' : '지도 없이 이 이름으로 저장해요'}</small></button>`;
    try{ const rs = await search(q); LG.found = rs;
      box.innerHTML = own + (rs.length ? rs.map((r,i) => `<button data-fi="${i}"><b>${esc(r.name||r.area)}</b><small>${esc(r.addr)}</small></button>`).join('') : '<p>검색 결과는 없어요.</p>'); }
    catch(err){ box.innerHTML = own + '<p>지금은 검색이 안 돼요.</p>'; } };
  $('lwrRes').onclick = e => { if (e.target.closest('[data-own]')){ ownName($('lwrQ').value); haptic('tick'); return; }
    const b = e.target.closest('[data-fi]'); if (!b) return; LG.place = {...LG.found[+b.dataset.fi], custom:true}; LG.placeSrc = '검색'; $('lwrQ').value = ''; $('lwrRes').hidden = true; syncPlace(); haptic('tick'); };
  $('lwrLv').onclick = e => { const b = e.target.closest('[data-lv]'); if (!b) return; LG.level = b.dataset.lv; syncLevel(); haptic('tick'); };
  $('lwrTripB').onclick = async () => { await loadTrips(); const ws = LG.trips.filter(canWrite);
    $('ltpList').innerHTML = ws.length ? ws.map(t => `<button data-tp="${esc(t.id)}"${LG.writeTrip && LG.writeTrip.id===t.id?' aria-pressed="true"':''}><b>${esc(t.title)}</b><small>${t.members.length>1?`함께 쓰는 중 · ${t.members.length}명`:t.where==='local'?'이 폰에만':'혼자 쓰는 중'}</small></button>`).join('') : '<p class="lgEmpty">아직 로그가 없어요.</p>';
    $('ltp').classList.add('on'); };
  $('ltpList').onclick = e => { const b = e.target.closest('[data-tp]'); if (!b) return; LG.writeTrip = LG.trips.find(t => t.id===b.dataset.tp); $('lwrTrip').textContent = LG.writeTrip.title; $('ltp').classList.remove('on'); };
  $('ltpNew').onclick = async () => { $('ltp').classList.remove('on'); const v = await ask('새 마이로그', [{k:'t', label:'로그 이름', ph:'예: 함덕 겨울 바다', max:30}].concat(HAS_CLOUD && !nick() ? [{k:'n', label:'내 이름', ph:'같이 쓰는 사람에게 보여요', max:12}] : []), '만들기'); if (!v || !v.t) return;
    if (v.n) localStorage.setItem(NICK, v.n);
    let id; if (HAS_CLOUD){ try{ const sb = await cloud(); const r = await sb.rpc('create_trip', {t:v.t, nick:nick()||'나'}); if (r.error) throw r.error; id = r.data; }catch(e){} }
    if (!id){ id = uid(); await lput('trips', {id, title:v.t, created:Date.now()}); }
    await loadTrips(); LG.writeTrip = LG.trips.find(t => t.id===id); $('lwrTrip').textContent = LG.writeTrip ? LG.writeTrip.title : v.t; };

  $('lsh').addEventListener('click', async e => {
    if (e.target === $('lsh')){ closeShare(); return; }
    const t = LG.cur; if (!t) return; const id = e.target.closest('button') && e.target.closest('button').id;
    const rb = e.target.closest('#lshRole [data-r]'); if (rb){ try{ const sb = await cloud(); const r = await sb.from('trips').update({invite_role:rb.dataset.r}).eq('id', t.id); if (r.error) throw r.error; t.inviteRole = rb.dataset.r; openShare(); haptic('tick'); }catch(err){ toast('바꾸지 못했어요'); } return; }
    const kb = e.target.closest('[data-kick]'); if (kb){ try{ const sb = await cloud(); const r = await sb.from('members').delete().eq('trip', t.id).eq('uid', kb.dataset.kick); if (r.error) throw r.error; t.members = t.members.filter(m => m.uid!==kb.dataset.kick); openShare(); toast('내보냈어요'); }catch(err){ toast('내보내지 못했어요'); } return; }
    if (id==='lshCov'){ closeShare(); openPvAll(); return; }
    if (id==='lshUp') uploadTrip();
    else if (id==='lshKakao') shareText(inviteText(t));
    else if (id==='lshCopy') copy(inviteText(t));
    else if (id==='lshNew'){ try{ const sb = await cloud(); const r = await sb.rpc('new_invite', {t:t.id}); if (r.error) throw r.error; t.invite = r.data; openShare(); toast('새 초대 코드를 만들었어요'); }catch(err){ toast('바꾸지 못했어요'); } }
    else if (id==='lshRen'){ const v = await ask('로그 이름 바꾸기', [{k:'t', label:'로그 이름', value:t.title, max:30}], '저장'); if (!v || !v.t) return;
      try{ if (t.where==='local') await lput('trips', {id:t.id, title:v.t, created:t.created, coverKey:t.pick||''}); else { const sb = await cloud(); const r = await sb.from('trips').update({title:v.t}).eq('id', t.id); if (r.error) throw r.error; }
        t.title = v.t; $('lgvTitle').textContent = v.t; drawTrip(); openShare(); }catch(err){ toast('바꾸지 못했어요'); } }
    else if (id==='lshNick' || e.target.closest('[data-nick]')){ renameMe(() => openShare()); }
    else if (id==='lshDelT' || id==='lshLeave'){ const leave = id==='lshLeave';
      $('lgDelT').textContent = leave ? `'${t.title}' 로그에서 나갈까요? 다시 들어오려면 초대 코드가 필요해요.` : `'${t.title}' 로그를 통째로 지울까요?${t.where==='cloud'?' 같이 쓰는 사람의 기록과 사진도 모두 지워져요.':''} 스튜디오 사진은 그대로 남아요.`;
      $('lgDelYes').textContent = leave ? '나가기' : '지우기'; LG.delMode = leave ? 'leave' : 'trip'; closeShare(); $('lgDelAsk').hidden = false; }
  });
  $('ltp').addEventListener('click', e => { if (e.target === $('ltp')) $('ltp').classList.remove('on'); });
}
async function doDel(){
  $('lgDelAsk').hidden = true; const t = LG.cur; if (!t) return; const mode = LG.delMode;
  try{
    if (mode==='post'){ const p = LG.posts.find(x => x.id===LG.delId); if (!p) return;
      if (t.where==='local') await ldel('posts', p.id);
      else { const sb = await cloud(); const r = await sb.from('posts').delete().eq('id', p.id); if (r.error) throw r.error; if (p.paths && p.paths.length) await sb.storage.from('log').remove(p.paths); }
      haptic('confirm'); toast('기록을 지웠어요'); await loadPosts(); drawTrip(); return; }
    if (t.where==='local'){ for (const p of await lget('posts','trip',t.id)) await ldel('posts', p.id); await ldel('trips', t.id); }
    else { const sb = await cloud();
      if (mode==='leave'){ const r = await sb.from('members').delete().eq('trip', t.id).eq('uid', cloudMe()); if (r.error) throw r.error; }
      else { const paths = LG.posts.flatMap(p => p.paths||[]); if (paths.length) await sb.storage.from('log').remove(paths); const r = await sb.from('trips').delete().eq('id', t.id); if (r.error) throw r.error; } }
    haptic('confirm'); toast(mode==='leave' ? '로그에서 나왔어요' : '로그를 지웠어요'); closeTrip();
  }catch(e){ console.warn(e); toast('하지 못했어요'); }
}

/* 사진 크게 보기: 옆으로 넘기기, 두 손가락 확대, 두 번 톡 확대, 아래로 내려 닫기 */
const PV = {n:0, i:0, s:1, x:0, y:0, img:null, items:[]};
function openPv(p, i){ openPvList(p.urls.map((u, k) => ({u, p, k})), i); }
function openPvAll(){ const t = LG.cur; if (!t) return; const items = []; let at = 0;
  LG.posts.forEach(p => p.urls.forEach((u, k) => { if (t.pick && coverKey(t, p, k)===t.pick) at = items.length; items.push({u, p, k}); }));
  if (!items.length){ toast('아직 올린 사진이 없어요'); return; } openPvList(items, at); }
function pvCap(){ const it = PV.items[PV.i]; if (!it) return; const p = it.p, t = LG.cur;
  $('lpvCap').textContent = [fmtDay(p.at)+' '+fmtTime(p.at), placeText(p.place)].filter(Boolean).join(' · ');
  const can = t && t.mine, on = can && t.pick && coverKey(t, p, it.k)===t.pick;
  $('lpvCov').hidden = !can; $('lpvCov').textContent = on ? '대표 사진' : '대표 사진으로'; $('lpvCov').classList.toggle('on', !!on); }
function openPvList(items, i){
  const T = $('lpvT'); PV.items = items; PV.n = items.length; PV.i = i; pvReset();
  T.innerHTML = items.map(it => `<div class="lpvS"><img src="${esc(it.u)}" alt="" draggable="false"></div>`).join('');
  pvCap();
  $('lpvL').hidden = $('lpvR').hidden = PV.n < 2;
  const V = $('lpv'); if (V.parentNode !== document.body) document.body.appendChild(V); V.hidden = false; V.style.background = ''; T.style.transform = '';
  requestAnimationFrame(() => { T.style.scrollBehavior = 'auto'; T.scrollLeft = i * T.clientWidth; T.style.scrollBehavior = ''; pvCount(); V.classList.add('on'); });
  haptic('light');
}
function closePv(){ const V = $('lpv'); V.classList.remove('on'); setTimeout(() => { V.hidden = true; $('lpvT').innerHTML = ''; }, 200); }
function pvCount(){ $('lpvN').textContent = PV.n > 1 ? `${PV.i+1} / ${PV.n}` : ''; pvCap(); }
async function setCover(it0){ const it = it0 || PV.items[PV.i], t = LG.cur; if (!it || !t || !t.mine) return; const key = coverKey(t, it.p, it.k); if (!key) return;
  try{ if (t.where==='local') await lput('trips', {id:t.id, title:t.title, created:t.created, coverKey:key});
    else { const sb = await cloud(); const r = await sb.from('trips').update({cover:key}).eq('id', t.id).select('id'); if (r.error || !(r.data||[]).length) throw r.error || new Error('none'); }
    t.pick = key; pvCap(); const y = $('lgvBody').scrollTop; drawTrip(); $('lgvBody').scrollTop = y; haptic('confirm'); toast('대표 사진으로 정했어요');
  }catch(e){ console.warn(e); toast('정하지 못했어요. Supabase에 새 설정을 넣어야 해요'); } }
function pvApply(){ if (PV.img) PV.img.style.transform = PV.s > 1 ? `translate(${PV.x}px,${PV.y}px) scale(${PV.s})` : ''; $('lpvT').classList.toggle('zoom', PV.s > 1); }
function pvReset(){ if (PV.img) PV.img.style.transform = ''; PV.s = 1; PV.x = PV.y = 0; PV.img = null; const T = $('lpvT'); if (T) T.classList.remove('zoom'); }
function pvClamp(){ const im = PV.img; if (!im) return; const mx = im.clientWidth*(PV.s-1)/2, my = im.clientHeight*(PV.s-1)/2; PV.x = Math.max(-mx, Math.min(mx, PV.x)); PV.y = Math.max(-my, Math.min(my, PV.y)); }
function pvGo(d){ const T = $('lpvT'); pvReset(); T.scrollTo({left:(PV.i+d)*T.clientWidth, behavior:'smooth'}); }
function pvWire(){
  const V = $('lpv'), T = $('lpvT'); let st = null, lastTap = 0;
  $('lpvX').onclick = closePv; $('lpvCov').onclick = () => setCover(); $('lpvL').onclick = () => pvGo(-1); $('lpvR').onclick = () => pvGo(1);
  T.addEventListener('scroll', () => { const i = Math.round(T.scrollLeft / Math.max(1, T.clientWidth)); if (i !== PV.i){ PV.i = Math.max(0, Math.min(PV.n-1, i)); if (PV.s > 1) pvReset(); pvCount(); } }, {passive:true});
  const dist = t => Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY);
  T.addEventListener('touchstart', e => {
    const img = T.children[PV.i] && T.children[PV.i].querySelector('img'); if (img !== PV.img){ if (PV.s > 1) pvReset(); PV.img = img; }
    if (e.touches.length === 2){ st = {pinch:true, d0:dist(e.touches), s0:PV.s, x0:PV.x, y0:PV.y}; return; }
    const t = e.touches[0]; st = {x:t.clientX, y:t.clientY, px:PV.x, py:PV.y, t:Date.now(), dir:'', moved:false};
  }, {passive:true});
  T.addEventListener('touchmove', e => { if (!st) return;
    if (st.pinch && e.touches.length === 2){ e.preventDefault(); PV.s = Math.max(1, Math.min(4, st.s0 * dist(e.touches) / st.d0)); pvClamp(); pvApply(); return; }
    if (st.pinch) return;
    const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) st.moved = true;
    if (PV.s > 1){ e.preventDefault(); PV.x = st.px + dx; PV.y = st.py + dy; pvClamp(); pvApply(); return; }
    if (!st.dir && st.moved) st.dir = Math.abs(dy) > Math.abs(dx) ? 'v' : 'h';
    if (st.dir === 'v' && dy > 0){ e.preventDefault(); T.style.transform = `translateY(${dy}px)`; V.style.background = `rgba(0,0,0,${Math.max(.35, 1 - dy/500)})`; }
  }, {passive:false});
  T.addEventListener('touchend', e => { if (!st) return; const s0 = st; if (e.touches.length) { if (s0.pinch) st = null; return; } st = null;
    if (s0.pinch){ if (PV.s < 1.05) pvReset(); return; }
    const dy = (e.changedTouches[0] || {}).clientY - s0.y;
    if (s0.dir === 'v' && PV.s === 1){ if (dy > 110) closePv(); else { T.style.transition = 'transform .2s'; T.style.transform = ''; V.style.background = ''; setTimeout(() => { T.style.transition = ''; }, 220); } return; }
    if (!s0.moved && Date.now() - s0.t < 260){ const now = Date.now();
      if (now - lastTap < 300){ lastTap = 0; const t = e.changedTouches[0];
        if (PV.s > 1) pvReset(); else if (PV.img){ const r = PV.img.getBoundingClientRect(); PV.s = 2.5; PV.x = (r.left + r.width/2 - t.clientX) * 1.5; PV.y = (r.top + r.height/2 - t.clientY) * 1.5; pvClamp(); pvApply(); }
        PV.img && (PV.img.style.transition = 'transform .22s', setTimeout(() => { if (PV.img) PV.img.style.transition = ''; }, 240));
      } else lastTap = now; }
  });
  T.addEventListener('dblclick', e => { const img = e.target.closest('img'); if (!img) return; PV.img = img; if (PV.s > 1) pvReset(); else { PV.img = img; PV.s = 2.5; pvApply(); } });
  document.addEventListener('keydown', e => { if (V.hidden) return; if (e.key === 'Escape') closePv(); else if (e.key === 'ArrowLeft') pvGo(-1); else if (e.key === 'ArrowRight') pvGo(1); });
}

/* 뒤로 가기 버튼: 마이로그 화면부터 닫아요 */
const prevBack = window.__appBack;
window.__appBack = () => {
  if (!$('lgAsk').hidden){ $('lgAskNo').onclick(); return true; }
  if (!$('lgDelAsk').hidden){ $('lgDelAsk').hidden = true; return true; }
  if (!$('lgPmAsk').hidden){ $('lgPmAsk').hidden = true; return true; }
  if (!$('lgCvAsk').hidden){ $('lgCvAsk').hidden = true; return true; }
  if (!$('lpv').hidden){ closePv(); return true; }
  if ($('lmp') && !$('lmp').hidden){ $('lmp').hidden = true; return true; }
  if ($('ltp').classList.contains('on')){ $('ltp').classList.remove('on'); return true; }
  if ($('lsh').classList.contains('on')){ closeShare(); return true; }
  if ($('lwr').classList.contains('on')){ closeWrite(); return true; }
  if ($('lgv').classList.contains('on')){ closeTrip(); return true; }
  return prevBack ? prevBack() : false;
};

/* 다른 화면과 잇기 */
window.LOGX = { cloud, ask, hasCloud:HAS_CLOUD, me:() => LG.me, refresh:() => { LG.trips = []; LG.urls.clear(); if (S.deck && S.tab==='log') renderLog(); } };
window.LOG = { render:renderLog, openWrite:(sid) => { (async () => { await loadTrips(); openWrite(null, sid); })(); } };

build(); wire();
if (/^#join=/.test(location.hash)){ const code = location.hash.slice(6); history.replaceState(null, '', location.pathname); setTimeout(() => joinTrip(code), 1800); }
})();
