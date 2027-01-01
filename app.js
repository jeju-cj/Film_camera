// 그해, 제주 앱 본체: 촬영, 4컷, 동영상, 카메라 고르기, 스튜디오
{
const VERSION = '2.33.1';
const $ = i => document.getElementById(i);
const APP = window.JejuFilm || null; // 안드로이드 앱 안에서만 있는 기능(사진첩 저장, 진동)
const S = {capPos:null,capFont:'pen',capColor:'auto',capShadow:'soft',cam:0,date:true,cap:false,leak:true,border:false,lcd:false,brk:true,snd:true,geo:true,auto:true,flash:false,exp:0,zoom:1,
  mode:'photo',timer:0,mix:.7,mixSet:false,grainK:1,year:'now',facing:'environment',live:false,img:null,left:36,shots:[],busy:false,
  deck:false,tab:'cams',pScene:'day',pImg:null,hold:false,rec:null};
const C = () => CAMS[S.cam];
const SEL = {on:false, ids:new Set(), copy:null};
const aspect = () => S.mode==='cut' ? 4/3 : C().a;
const border = () => S.mode==='cut' ? 'none' : S.border ? (C().border==='none' ? 'film' : C().border) : 'none';
$('ver').textContent = 'v' + VERSION;
/* 찍으면 바로 사진첩 저장은 없앴어요: 스튜디오에서 저장을 누른 사진만 from제주 앨범에 들어가요 */
let DL = null; try{ window.claude?.use?.('downloads').then(d => { DL = d; }).catch(() => {}); }catch(e){}

/* 진동: 앱에선 폰 진동, 브라우저에선 짧은 진동 */
function haptic(k){ try{ if (APP && APP.haptic) return APP.haptic(k); if (navigator.vibrate) navigator.vibrate(k==='confirm'?[6,50,10]:k==='tick'?4:7); }catch(e){} }
document.addEventListener('pointerdown', e => { const b = e.target.closest('button,label'); if (b && !b.classList.contains('sw')) haptic('light'); }, true);

/* 설정 기억 */
const PREF = 'filmcam-pref';
function savePref(){ try{ localStorage.setItem(PREF, JSON.stringify({cam:C().id,cap:$('capText').value,capFont:S.capFont,capColor:S.capColor,capShadow:S.capShadow,mixV:2,mixSet:S.mixSet,brk:S.brk,auto:S.auto,snd:S.snd,geo:S.geo,geoV:2,mix:S.mix,grainK:S.grainK,year:S.year})) }catch(e){} }
function loadPref(){ try{ return JSON.parse(localStorage.getItem(PREF)||'{}') }catch(e){ return {} } }

/* 스튜디오: 폰 안(IndexedDB)에 보관. 사진은 필터 입힌 결과와 원본(src), 찍을 때 설정(cfg)을 함께 둬서 나중에 필터를 바꿔도 겹치지 않아요 */
let dbp = null;
function db(){ return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('filmcam', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('shots', {keyPath:'id'});
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function dbPut(it){ try{ const d = await db(); d.transaction('shots','readwrite').objectStore('shots').put({id:it.id,kind:it.kind,blob:it.blob,name:it.name,t:it.t,src:it.src||null,cfg:it.cfg||null,strip:!!it.strip}) }catch(e){} }
async function dbDel(id){ try{ const d = await db(); d.transaction('shots','readwrite').objectStore('shots').delete(id) }catch(e){} }
async function dbAll(){ try{ const d = await db(); return await new Promise(ok => { const q = d.transaction('shots').objectStore('shots').getAll(); q.onsuccess = () => ok(q.result||[]); q.onerror = () => ok([]); }) }catch(e){ return [] } }

/* 사진첩에 저장 */
function blobToDataUrl(b){ return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); }
const galName = it => { const d = new Date(it.t || Date.now()), p = n => String(n).padStart(2,'0');
  return `from제주_${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}_${String(it.id||Date.now()).slice(-4)}.${it.kind==='vid'?(it.blob.type.includes('mp4')?'mp4':'webm'):'jpg'}`; };
async function saveToPhone(it, quiet){
  if (APP && APP.saveFile){ try{ APP.saveFile(await blobToDataUrl(it.blob), galName(it), it.blob.type || (it.kind==='vid'?'video/webm':'image/jpeg'), !!quiet); return true }catch(e){ if (!quiet) toast('저장하지 못했어요'); return false } }
  if (DL){ try{ await DL.save({filename:galName(it),data:it.blob}); return true }catch(e){ return false } }
  const a = document.createElement('a'); a.href = it.url; a.download = galName(it); document.body.appendChild(a); a.click(); a.remove(); return true;
}

let toastT;
function toast(t){ const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1100); }
const today = () => { const d = S.when ? new Date(S.when) : new Date(); if (S.year!=='now') d.setFullYear(+S.year); return d; };
const stamp = c => { const d = today(); if (c.ds==='tape'){ const m = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][d.getMonth()]; let hh = d.getHours(); const ap = hh<12?'AM':'PM'; hh = hh%12||12; return `${ap} ${hh}:${String(d.getMinutes()).padStart(2,'0')}\n${m}.${d.getDate()} ${d.getFullYear()}`; }
  return `'${String(d.getFullYear()).slice(2)} ${String(d.getMonth()+1).padStart(2,' ')} ${String(d.getDate()).padStart(2,' ')}`; };
const t0 = Date.now();
const lcdText = c => { if (c.lcd==='rec'){ const s = Math.floor((Date.now()-t0)/1000); return {tl:'● REC',tr:'SP',bl:`0:${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`,red:true}; }
  return {tl:'P   AUTO',tr:'3M  FINE',bl:`F2.8  1/${S.flash?60:125}`}; };
/* 카메라별 예시 사진 */
const PH = {};
function photo(id){ const src = (window.PHOTO_SRC||{})[id]; if (!src) return null; let p = PH[id];
  if (!p){ p = PH[id] = new Image(); p.decoding = 'async'; p.onload = () => { if (S.deck && S.tab==='cams') renderPick(); if (!S.userImg) refreshSample(); }; p.src = src; }
  return p.complete && p.naturalWidth ? p : null; }
function refreshSample(){ if (S.userImg) return; S.img = photo(C().id) || sample(C().night ? 'night' : 'day'); $('sDay').classList.add('on'); }
function useSample(){ S.userImg = false; refreshSample(); }

/* 촬영 화면 배치 */
let VW = 0, VH = 0;
function fit(){
  const box = $('vbox'); if (!box.clientWidth) return;
  const bw = box.clientWidth, bh = box.clientHeight, c = C(), a = aspect(), b = border(), p = BP[b];
  const w = Math.max(80, Math.min(bw/(1+p.l+p.r), bh/(1/a+p.t+p.b))), h = w/a;
  const fr = $('frame'); fr.className = b==='none' ? '' : b;
  fr.style.padding = `${p.t*w}px ${p.r*w}px ${p.b*w}px ${p.l*w}px`;
  const vf = $('vf'), ra = Math.round(a*1000);
  /* 비율이 바뀔 땐 크기를 늘이며 움직이지 않고(그림이 눌려 보임) 살짝 사라졌다 나타나요 */
  if (vf.dataset.a && +vf.dataset.a !== ra && vf.animate && !matchMedia('(prefers-reduced-motion:reduce)').matches) vf.animate([{opacity:.15},{opacity:1}],{duration:320,easing:'ease-out'});
  vf.dataset.a = ra; vf.style.width = w+'px'; vf.style.height = h+'px';
  const dpr = Math.min(2, devicePixelRatio||1), k = Math.min(dpr, 1100/Math.max(w,h)); VW = Math.round(w*k); VH = Math.round(h*k);
  [['--hw',.05],['--ho',.035],['--h1',.035],['--h2',.085],['--h3',.12]].forEach(([n,f]) => fr.style.setProperty(n, w*f+'px'));
  const inset = `${p.t*w}px ${p.r*w}px ${p.b*w}px ${p.l*w}px`;
  const brk = fr.querySelector('.brk'); brk.style.inset = inset; brk.classList.toggle('off', !S.brk);
  const showDate = S.date && S.mode!=='cut';
  const st = $('stamp'); st.hidden = !showDate; st.className = c.ds==='tape'?'tp':'or'; st.textContent = stamp(c); st.style.fontSize = w*(c.ds==='tape'?.055:.065)+'px';
  if (c.ds==='tape'){ st.style.right=''; st.style.left=(p.l*w+w*.06)+'px'; st.style.bottom=(p.b*w+h*.06)+'px'; } else { st.style.left=''; st.style.right=(p.r*w+w*.06)+'px'; st.style.bottom=(p.b*w+h*.05)+'px'; }
  const lcd = $('lcd'); lcd.hidden = !(S.lcd && c.lcd); lcd.style.inset = inset; lcd.style.fontSize = w*.055+'px';
  if (!lcd.hidden){ const L = lcdText(c), m = w*.05;
    lcd.innerHTML = `<span style="left:${m}px;top:${m}px" class="${L.red?'r':''}"></span><span style="right:${m}px;top:${m}px"></span><span style="left:${m}px;top:${h-m-w*.055}px"></span>`;
    const sp = lcd.children; sp[0].textContent = L.tl; sp[1].textContent = L.tr; sp[2].textContent = L.bl;
    if (showDate && c.ds!=='tape') sp[2].style.top = (h-m-w*.055)+'px'; if (showDate && c.ds==='tape') sp[2].hidden = true; }
  const cv = $('capv'), cF = FNT(S.capFont); cv.hidden = !S.cap || S.mode==='cut'; cv.textContent = $('capText').value; cv.style.fontFamily = `"${cF.fam}",cursive`; cv.style.fontWeight = cF.w||400;
  const vCol = capCol(S.capColor, b==='instant'), vSh = capShd(b==='instant' && S.capShadow==='soft' && S.capColor==='auto' ? 'none' : S.capShadow, vCol, w),
    vTs = vSh ? `${vSh.o}px ${vSh.o}px ${vSh.b}px ${vSh.c}` + (vSh.o ? `,0 0 ${vSh.b}px ${vSh.c}` : '') : 'none';
  if (b==='instant') Object.assign(cv.style,{color:vCol,textShadow:vTs,fontSize:w*.1*cF.k+'px',left:'0',right:'0',textAlign:'center',bottom:(p.b*w*.32)+'px'});
  else Object.assign(cv.style,{color:vCol,textShadow:vTs,fontSize:w*.085*cF.k+'px',left:(p.l*w+w*.06)+'px',right:'',textAlign:'left',bottom:(p.b*w+h*(c.ds==='tape'&&showDate?.17:.05))+'px'});
  const ed = $('edge'); ed.hidden = b!=='film'; ed.textContent = `${c.sp.toUpperCase()}  ▸ ${37-S.left}A`; ed.style.right = (w*.004)+'px'; ed.style.top = (h*.3)+'px';
  const vt = fr.querySelector('.vtog'); vt.style.bottom = (p.b*w+10)+'px'; vt.style.left = (p.l*w+10)+'px';
}
function syncShoot(){
  const set = (id,v) => $(id).setAttribute('aria-pressed', v);
  set('tDate',S.date); set('tCap',S.cap); $('tDate').querySelector('b').textContent = S.date?'ON':'OFF'; $('tCap').querySelector('b').textContent = S.cap?'ON':'OFF';
  set('bFlash',S.flash); set('oLeak',S.leak); set('oBorder',S.border); set('oBrk',S.brk); set('oAuto',S.auto); set('oLcd',S.lcd); set('oSnd',S.snd); set('oGeo',S.geo); set('bTimer',!!S.timer);
  $('oLcd').closest('.row').hidden = !C().lcd;
  const eb = $('expb'); eb.hidden = !S.exp; eb.textContent = (S.exp>0?'+':'')+S.exp;
  const tb = $('timb'); tb.hidden = !S.timer; tb.textContent = S.timer;
  $('zl').textContent = (+S.zoom).toFixed(1).replace('.0','')+'x'; $('mm').textContent = Math.round(26*S.zoom)+'mm';
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m===S.mode));
  const sh = $('shut'); sh.classList.toggle('vid', S.mode==='video'); sh.classList.toggle('cut', S.mode==='cut'); sh.classList.toggle('star', S.mode==='star');
  document.querySelectorAll('#yearSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.y===S.year));
  $('rMix').value = Math.round(effMix()*100); $('rGrain').value = Math.round(S.grainK*100);
  fit();
}
function pickCam(i, quiet){ const c = CAMS[i]; S.cam = i; snowMode(c.id==='snownight', quiet); S.date = c.date; S.leak = c.leak>0; S.border = c.border!=='none'; S.cap = !!c.cap; S.lcd = !!c.lcd; savePref(); refreshSample(); }
let tagT;
function showTag(){ const t = $('camtag'); t.innerHTML = nameH(C()); t.classList.remove('hide'); clearTimeout(tagT); tagT = setTimeout(() => t.classList.add('hide'), 1400); }
/* 카메라 바꿀 때 이전 화면이 녹아 사라지게 */
function swapCam(i){
  if (i===S.cam) return;
  const vf = $('vf'), g = $('ghost'), box = $('vbox').getBoundingClientRect(), r = vf.getBoundingClientRect();
  try{ g.src = vf.toDataURL('image/jpeg',.7); Object.assign(g.style,{left:(r.left-box.left)+'px',top:(r.top-box.top)+'px',width:r.width+'px',height:r.height+'px'}); g.classList.remove('fade'); g.style.opacity = 1; g.style.filter = 'none'; }catch(e){}
  pickCam(i); syncShoot(); showTag(); haptic('tick');
  const cc = $('curcam'); cc.classList.remove('swap'); void cc.offsetWidth; cc.classList.add('swap'); cc.innerHTML = camIco(C());
  requestAnimationFrame(() => requestAnimationFrame(() => { g.classList.add('fade'); g.style.opacity = 0; g.style.filter = 'blur(10px)'; }));
}

/* 눈 오는 밤: 고르면 눈 촬영 세팅(2배 줌·노출 -1·플래시·셔터 1/60초)이 들어가고, 다른 카메라로 바꾸면 원래대로 */
const SNOWG = 'filmcam-snowguide-off';
function snowMode(on, quiet){
  if (on && !S.snowPrev){ S.snowPrev = {zoom:S.zoom, exp:S.exp, flash:S.flash}; S.zoom = 2; S.exp = -1; S.flash = true; $('zr').value = 2; }
  else if (!on && S.snowPrev){ Object.assign(S, S.snowPrev); S.snowPrev = null; $('zr').value = S.zoom; }
  hwShutter(on);
  if (on && !quiet && !localStorage.getItem(SNOWG)) setTimeout(() => $('snowG').classList.add('on'), 250);
}
/* 셔터 1/60초: 폰 카메라가 수동 노출을 받아 주면 넣고, 밝기는 감도(ISO)로 맞춤 */
async function hwShutter(on){
  try{ const t = stream?.getVideoTracks()[0]; if (!t || !t.getCapabilities) return;
    const c = t.getCapabilities(), st = t.getSettings ? t.getSettings() : {};
    if (on){
      if (!c.exposureTime || !(c.exposureMode||[]).includes('manual')){ S.hwShut = false; return; }
      const et = Math.min(c.exposureTime.max, Math.max(c.exposureTime.min, 10000/60)), adv = {exposureMode:'manual', exposureTime:et};
      if (c.iso){ let iso = st.iso && st.exposureTime ? st.iso*(st.exposureTime/et) : 800; adv.iso = Math.round(Math.min(c.iso.max, Math.max(c.iso.min, iso))); }
      await t.applyConstraints({advanced:[adv]}); S.hwShut = true;
    } else if (S.hwShut){ S.hwShut = false; await t.applyConstraints({advanced:[{exposureMode:'continuous'}]}); }
  }catch(e){ S.hwShut = false; }
}

/* 카메라 켜기 */
const vid = $('vid'); let stream = null;
async function startCam(){
  if (S.geo) geoFix();
  try{
    if (!navigator.mediaDevices?.getUserMedia) throw 0;
    stream?.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:S.facing,width:{ideal:1920},height:{ideal:1080}},audio:false});
    vid.srcObject = stream; await vid.play(); S.live = true; $('srcs').hidden = true; S.hwShut = false; if (C().id==='snownight') hwShutter(true);
  }catch(e){ S.live = false; $('srcs').hidden = false; if (!S.img) useSample('day'); }
}
function stopCam(){ stream?.getTracks().forEach(t => t.stop()); stream = null; S.live = false; }
async function torch(on){ try{ const t = stream?.getVideoTracks()[0]; if (t?.getCapabilities?.().torch) await t.applyConstraints({advanced:[{torch:on}]}); }catch(e){} }
function wake(){ const vf = $('vf'); vf.classList.add('sleep'); setTimeout(() => vf.classList.remove('sleep'), 120); }
document.addEventListener('visibilitychange', () => { if (document.hidden){ if (S.rec) stopRec(); stopCam(); } else if (!S.deck){ startCam().then(wake); } });

/* 그리기 */
let R1 = null, R2 = null, R3 = null;
try{ R1 = renderer($('vf')) }catch(e){ R1 = null }
try{ R3 = renderer($('pc')) }catch(e){ R3 = null }
function srcOf(){
  if (S.live && vid.readyState>=2 && vid.videoWidth) return {el:vid,w:vid.videoWidth,h:vid.videoHeight,force:true};
  if (S.img) return {el:S.img,w:S.img.width,h:S.img.height,force:false};
  return null;
}
/* 필터 강도 기본 70%. 흑백 필터는 덜 섞으면 색이 반쯤 남아 탁해져서, 사용자가 막대를 직접 옮기기 전까진 100% */
const isBW = c => !!c && c.theme==='흑백·세피아';
const DEF_MIX = .7, defMix = id => isBW(CAMS.find(o => o.id===id)) ? 1 : DEF_MIX;
const effMix = () => isBW(C()) && !S.mixSet ? 1 : S.mix;
const opts = extra => Object.assign({flash:S.flash,exp:S.exp,leak:S.leak,mix:effMix(),grainK:S.grainK}, extra||{});
let fc = 0, lcdT = 0;
function loop(t){
  requestAnimationFrame(loop);
  if (S.deck || !R1 || !VW) return;
  fc++; if (fc%2 && !S.live && !S.rec) return;
  const s = srcOf(); if (!s) return;
  R1.draw(s.el,s.w,s.h,VW,VH,uni(C(),(t/97)%100,[.06+.04*Math.sin(t/3000),.35+.2*Math.sin(t/5200)],opts({mirror:S.live&&S.facing==='user'})),s.force,S.zoom);
  if (C().lcd==='rec' && S.lcd && t-lcdT>1000){ lcdT = t; const sp = $('lcd').children[2]; if (sp) sp.textContent = lcdText(C()).bl; }
}
requestAnimationFrame(loop);

let AC = null;
/* 셔터 소리: 앱(APK)에서는 폰 기본 카메라의 '찰칵'을 그대로 써요. 웹이나 예전 앱에서는 짧은 대신 소리 */
let SHB = null, SHL = null;
function audio(){ try{ AC = AC || new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} return AC; }
const nativeShutter = () => !!(window.JejuFilm && typeof JejuFilm.shutter === 'function');
function loadShutter(){ if (SHL || nativeShutter()) return SHL; if (!audio()) return null;
  SHL = fetch('sounds/shutter.wav?v=3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(b => { SHB = b; }).catch(() => {}); return SHL; }
['pointerdown','touchstart'].forEach(ev => document.addEventListener(ev, () => { if (!nativeShutter() && audio() && AC.state==='suspended') AC.resume(); }, {capture:true, passive:true}));
function click(){ if (!S.snd) return; try{ if (window.JejuFilm && typeof JejuFilm.silent==='function' && JejuFilm.silent()) return; }catch(e){}
  if (nativeShutter()){ try{ if (JejuFilm.shutter()) return; }catch(e){} }
  try{ if (!audio()) return; if (AC.state==='suspended') AC.resume();
  if (SHB){ const n = AC.createBufferSource(); n.buffer = SHB; n.connect(AC.destination); n.start(); return; }
  loadShutter();
  const sr = AC.sampleRate;
  [0,.07].forEach((at,j) => { const b = AC.createBuffer(1,sr*.05,sr), d = b.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/d.length,4)*(j?.6:1);
    const n = AC.createBufferSource(), f = AC.createBiquadFilter(); f.type='bandpass'; f.frequency.value = j?1800:3200; n.buffer = b; n.connect(f); f.connect(AC.destination); n.start(AC.currentTime+at); }); }catch(e){} }
function beep(){ if (!S.snd) return; try{ if (window.JejuFilm && typeof JejuFilm.silent==='function' && JejuFilm.silent()) return; }catch(e){} try{ AC = AC || new (window.AudioContext||window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = 1320; g.gain.setValueAtTime(.06,AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.12); o.connect(g); g.connect(AC.destination); o.start(); o.stop(AC.currentTime+.13); }catch(e){} }

/* 사진 만들기 */
async function addShot(blob, kind, c, extra){
  const id = Date.now()+'-'+Math.random().toString(36).slice(2,6);
  const it = {id,kind,blob,url:URL.createObjectURL(blob),name:`film_${c.id}_${id.split('-')[0]}.${kind==='vid'?(blob.type.includes('mp4')?'mp4':'webm'):'jpg'}`,t:Date.now(),...(extra||{})};
  S.shots.unshift(it); dbPut(it);
  return it;
}
function renderRaw(el, sw, sh, zoom, a, L){
  const c = C(), w = Math.round(a>=1?L:L*a), h = Math.round(w/a);
  R2 = R2 || renderer(document.createElement('canvas')); if (!R2) throw new Error('no gl');
  const u = uni(c,Math.random()*100,[Math.random()<.5?.04:.96,.2+Math.random()*.6],opts());
  if (S.leak) u.uLeak *= .7+Math.random()*.6;
  R2.draw(el,sw,sh,w,h,u,true,zoom);
  const out = mk(w,h); out.getContext('2d').drawImage(R2.cv,0,0); return out;
}
async function font(f){ try{ await document.fonts.load(f) }catch(e){} }
/* 찍을 때 설정을 남겨 두고, 다시 그릴 때 잠깐 그 설정으로 바꿔 그려요 */
const CFG_KEYS = ['date','cap','leak','border','lcd','exp','mix','grainK','year','flash','capFont','capColor','capShadow','capPos'];
/* 문구 글꼴: 모두 무료 공개 글꼴(SIL OFL). k = 같은 칸에 비슷한 크기로 보이게 맞춘 배율 */
const FONTS = [
  {id:'pen',   n:'손글씨', fam:'Nanum Pen Script', k:1},
  {id:'brush', n:'붓펜',   fam:'Nanum Brush Script', k:.95},
  {id:'gaegu', n:'몽글',   fam:'Gaegu', k:.78, w:700},
  {id:'jua',   n:'동글',   fam:'Jua', k:.7},
  {id:'yeon',  n:'간판',   fam:'Yeon Sung', k:.76},
  {id:'myung', n:'명조',   fam:'Gowun Batang', k:.66, w:700},
  {id:'gothic',n:'고딕',   fam:'Gowun Dodum', k:.66}];
const FNT = id => FONTS.find(f => f.id===id) || FONTS[0];
/* 문구 색: auto = 사진 위엔 흰색, 폴라로이드 아래 여백엔 진한 먹색 */
const CCOL = [{id:'auto',n:'기본',c:''},{id:'white',n:'흰색',c:'#ffffff'},{id:'cream',n:'크림',c:'#f6e5c3'},{id:'yellow',n:'노랑',c:'#ffd84a'},
  {id:'tang',n:'귤색',c:'#ff9a3c'},{id:'red',n:'빨강',c:'#e8453c'},{id:'pink',n:'분홍',c:'#ffb3c7'},{id:'sky',n:'하늘',c:'#9fd3ff'},{id:'ink',n:'먹색',c:'#2a2622'}];
const CSHD = [{id:'none',n:'없음'},{id:'soft',n:'은은하게'},{id:'strong',n:'진하게'}];
const capCol = (id, onPaper) => { const o = CCOL.find(x => x.id===id); return o && o.c ? o.c : (onPaper ? '#2a2622' : '#ffffff'); };
/* 그림자: 글자가 밝으면 검은 그림자, 어두우면 흰 빛으로 */
function capShd(id, col, w){ if (id==='none') return null; const dk = /^#(2a|00|1)/.test(col), base = dk ? '255,255,255' : '0,0,0';
  return id==='strong' ? {c:`rgba(${base},.95)`, b:w*.024, o:w*.004} : {c:`rgba(${base},${dk?.55:.8})`, b:w*.01, o:0}; }
const fntCss = (f, px) => `${f.w||400} ${Math.round(px*f.k)}px "${f.fam}"`;
function snapCfg(zoom){ const o = {cam:C().id,zoom,capText:$('capText').value,when:Date.now()}; CFG_KEYS.forEach(k => o[k] = S[k]); o.mix = effMix(); if (S.geo && GEO.fix && Date.now()-GEO.fix.t < 10*60*1000) o.geo = {lat:GEO.fix.lat, lng:GEO.fix.lng}; if (S.geo) geoFix(); return o; }
/* 찍을 때 위치 남기기(설정에서 켤 때만): 마이로그에서 장소를 자동으로 채워요 */
const GEO = {fix:null, busy:false};
function geoFix(cb){ if (!navigator.geolocation || GEO.busy) return; GEO.busy = true;
  navigator.geolocation.getCurrentPosition(p => { GEO.busy = false; GEO.fix = {lat:p.coords.latitude, lng:p.coords.longitude, t:Date.now()}; cb && cb(true); }, () => { GEO.busy = false; cb && cb(false); }, {enableHighAccuracy:true, timeout:20000, maximumAge:120000}); }
let cfgLock = Promise.resolve();
function withCfg(cfg, fn){ const run = cfgLock.then(() => withCfg1(cfg, fn)); cfgLock = run.catch(() => {}); return run; }
async function withCfg1(cfg, fn){
  const keep = {cam:S.cam,mode:S.mode,when:S.when,capText:$('capText').value,fixA:S.fixA,mixSet:S.mixSet}; S.mixSet = true; /* 다시 그릴 땐 사진에 저장된 강도 그대로 */ CFG_KEYS.forEach(k => keep[k] = S[k]);
  try{ const i = CAMS.findIndex(o => o.id===cfg.cam); if (i>=0) S.cam = i; S.mode = 'photo'; S.when = cfg.when; S.fixA = cfg.a || null;
    CFG_KEYS.forEach(k => { if (k in cfg) S[k] = cfg[k]; }); S.capFont = cfg.capFont || 'pen'; S.capColor = cfg.capColor || 'auto'; S.capShadow = cfg.capShadow || 'soft'; S.capPos = cfg.capPos || null; $('capText').value = cfg.capText||'';
    return await fn(); }
  finally{ S.cam = keep.cam; S.mode = keep.mode; S.when = keep.when; S.fixA = keep.fixA; S.mixSet = keep.mixSet; $('capText').value = keep.capText; CFG_KEYS.forEach(k => S[k] = keep[k]); }
}
async function srcBlob(el, sw, sh){ const k = Math.min(1, 2400/Math.max(sw,sh)), c = mk(Math.round(sw*k), Math.round(sh*k)); c.getContext('2d').drawImage(el,0,0,c.width,c.height); return {blob:await new Promise(r => c.toBlob(r,'image/jpeg',.93)), k}; }
async function develop(el, sw, sh, zoom, re, fa){
  try{ await LUT_READY }catch(e){}
  fa = fa || S.fixA; const A = fa==='src' ? sw/sh : (+fa || C().a);
  const c = C(), L = Math.min(2400, Math.max(sw,sh)), raw = renderRaw(el,sw,sh,zoom,A,L), w = raw.width, h = raw.height;
  const b = border(), p = BP[b], W = Math.round(w*(1+p.l+p.r)), H = Math.round(h+w*(p.t+p.b)), o = mk(W,H), x = o.getContext('2d');
  if (b==='film'){ x.fillStyle='#0d0c0b'; x.fillRect(0,0,W,H); x.fillStyle='#cfc9bc'; const hw=w*.05, gap=w*.12;
    for (let y=w*.035; y<H; y+=gap) [w*.035, W-w*.035-hw].forEach(hx => { x.beginPath(); if (x.roundRect) x.roundRect(hx,y,hw,hw,hw*.2); else x.rect(hx,y,hw,hw); x.fill(); });
    x.save(); x.translate(W-w*.012,h*.3); x.rotate(Math.PI/2); x.fillStyle='#e0862e'; x.font=`600 ${Math.round(w*.03)}px Pretendard,sans-serif`; x.fillText(`${c.sp.toUpperCase()}  ▸ ${37-S.left}A`,0,0); x.restore(); }
  if (b==='instant'||b==='white'){ x.fillStyle='#f3f0e8'; x.fillRect(0,0,W,H); }
  const ox = w*p.l, oy = w*p.t; x.drawImage(raw,ox,oy,w,h);
  if (b==='instant'||b==='white'){ x.strokeStyle='rgba(0,0,0,.12)'; x.lineWidth=2; x.strokeRect(ox,oy,w,h); }
  if (S.lcd && c.lcd){ const fs = Math.round(w*.055), m = w*.05, Lt = lcdText(c); await font(`${fs}px VT323`);
    x.font=`${fs}px VT323,monospace`; x.textBaseline='top'; x.shadowColor='rgba(0,0,0,.7)'; x.shadowOffsetX=x.shadowOffsetY=Math.max(1,w*.002);
    x.fillStyle = Lt.red ? '#ff3b30' : '#fff'; x.textAlign='left'; x.fillText(Lt.tl,ox+m,oy+m); x.fillStyle='#fff'; x.textAlign='right'; x.fillText(Lt.tr,ox+w-m,oy+m);
    if (!(S.date && c.ds==='tape')){ x.textAlign='left'; x.fillText(Lt.bl,ox+m,oy+h-m-fs); }
    x.shadowColor='transparent'; x.shadowOffsetX=x.shadowOffsetY=0; x.textBaseline='alphabetic'; }
  if (S.date){ const tape = c.ds==='tape', fs = Math.round(w*(tape?.055:.065)); await font(`${fs}px VT323`);
    x.font=`${fs}px VT323,monospace`; x.fillStyle=tape?'#f4f4f4':'#ff9a3c'; x.shadowColor=tape?'rgba(255,255,255,.6)':'rgba(255,110,20,.9)'; x.shadowBlur=w*.01;
    const lines = stamp(c).split('\n');
    if (tape){ x.textAlign='left'; lines.forEach((ln,i) => x.fillText(ln,ox+w*.06,oy+h*.94-(lines.length-1-i)*fs*1.05)); } else { x.textAlign='right'; x.fillText(lines[0],ox+w*.94,oy+h*.95); }
    x.shadowBlur=0; }
  if (S.cap){ const t = $('capText').value; if (t){ const inB = b==='instant', fs = Math.round(w*(inB?.1:.085)), F = FNT(S.capFont); await font(fntCss(F,fs));
    x.font=fntCss(F,fs)+',cursive';
    const P = S.capPos, onP = inB && (!P || P.y*H > oy+h), col = capCol(S.capColor, onP), sh = capShd(onP && S.capShadow==='soft' && S.capColor==='auto' ? 'none' : S.capShadow, col, w);
    x.save(); x.fillStyle = col; if (sh){ x.shadowColor = sh.c; x.shadowBlur = sh.b; x.shadowOffsetX = x.shadowOffsetY = sh.o; }
    let tx, ty;
    if (P){ /* 손으로 옮기고 키운 자리: 가운데 기준, 크기는 사진 폭 대비, 각도까지 */
      const pf = Math.max(6, P.s*W); await font(fntCss(F,pf)); x.font = fntCss(F,pf)+',cursive';
      x.translate(P.x*W, P.y*H); x.rotate(P.a||0); x.textAlign = 'center'; x.textBaseline = 'middle'; tx = 0; ty = 0; }
    else { tx = inB ? W/2 : ox+w*.06; ty = inB ? H-p.b*w*.38 : oy+h*(c.ds==='tape'&&S.date?.8:.93); x.textAlign = inB ? 'center' : 'left'; }
    x.fillText(t,tx,ty); if (sh && sh.o) x.fillText(t,tx,ty); x.restore();
    x.shadowBlur = 0; x.shadowOffsetX = x.shadowOffsetY = 0; x.shadowColor = 'transparent'; } }
  const blob = await new Promise(r => o.toBlob(r,'image/jpeg',.92)); if (!blob) throw new Error('no blob');
  if (re) return blob;
  let extra = {};
  try{ const sb = await srcBlob(el,sw,sh); if (sb.blob) extra = {src:sb.blob, cfg:{...snapCfg(zoom), a:fa==='src'?'src':A}}; }catch(e){}
  S.left = S.left>1 ? S.left-1 : 36;
  const it = await addShot(blob,'img',c,extra);
  return {url:it.url, instant:b==='instant'};
}
/* 4컷 한 장으로 붙이기 */
async function composeStrip(frames){
  const c = C(), dark = !!FILM[c.f].bw, W = 1000, fw = 900, fh = Math.round(fw*3/4), gap = 24, top = 50, bot = 190;
  const H = top + fh*4 + gap*3 + bot, o = mk(W,H), x = o.getContext('2d');
  x.fillStyle = dark ? '#111' : '#f6f3ec'; x.fillRect(0,0,W,H);
  frames.forEach((f,i) => x.drawImage(f,(W-fw)/2,top+i*(fh+gap),fw,fh));
  const d = today(), ink = dark ? '#eee' : '#2a2622', y0 = H-bot;
  await font('600 30px Pretendard'); await font('44px "Nanum Pen Script"');
  x.fillStyle = ink; x.textAlign = 'center';
  if (S.cap && $('capText').value){ const F = FNT(S.capFont); await font(fntCss(F,48)); x.font=fntCss(F,48)+',cursive'; x.fillText($('capText').value,W/2,y0+80); }
  else { x.font='700 30px Pretendard,sans-serif'; x.fillText(c.n,W/2,y0+76); }
  x.globalAlpha = .55; x.font='600 22px Pretendard,sans-serif';
  x.fillText(`${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}  ·  FILM CAMERA`,W/2,y0+126); x.globalAlpha = 1;
  const blob = await new Promise(r => o.toBlob(r,'image/jpeg',.92)); if (!blob) throw new Error('no blob');
  return addShot(blob,'img',c,{strip:true});
}
function grabFrame(){
  const s = srcOf(); if (!s) return null;
  let el = s.el;
  if (el===vid){ const c = mk(s.w,s.h), x = c.getContext('2d'); if (S.facing==='user'){ x.translate(s.w,0); x.scale(-1,1); } x.drawImage(vid,0,0); el = c; }
  return {el,w:s.w,h:s.h};
}
function blinkFx(){ const b = $('blink'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  if (S.flash){ const f = $('flashfx'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); } }
function countdown(n){ return new Promise(ok => { const cd = $('cd'); let k = n;
  const step = () => { if (k<=0){ cd.innerHTML=''; ok(); return; } cd.innerHTML = `<span>${k}</span>`; beep(); haptic('tick'); k--; setTimeout(step, 1000); }; step(); }); }
/* 찍은 사진이 썸네일로 날아가게 */
function flyToThumb(url){
  const from = $('vf').getBoundingClientRect(), to = $('thumb').getBoundingClientRect();
  const im = document.createElement('img'); im.id = 'fly'; im.src = url;
  Object.assign(im.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px',objectFit:'cover'});
  document.body.appendChild(im);
  const done = () => { im.remove(); const th = $('thumb'); th.style.backgroundImage = `url(${url})`; th.classList.remove('pop'); void th.offsetWidth; th.classList.add('pop'); };
  if (!im.animate || matchMedia('(prefers-reduced-motion:reduce)').matches){ done(); return; }
  const dx = to.left+to.width/2-(from.left+from.width/2), dy = to.top+to.height/2-(from.top+from.height/2), sc = to.width/from.width;
  im.animate([{transform:'none',borderRadius:'12px',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(${sc})`,borderRadius:`${10/sc}px`,opacity:.9}],{duration:620,easing:'cubic-bezier(.32,.72,0,1)'}).onfinish = done;
}
async function capture(){
  const f = grabFrame(); if (!f) return;
  click(); haptic('confirm'); blinkFx();
  try{ const r = await develop(f.el,f.w,f.h,S.zoom);
    if (r.instant){ const pr = $('print'); $('pimg').src = r.url; pr.classList.add('dev'); pr.style.display = 'flex';
      await new Promise(ok => setTimeout(ok, 2800)); pr.style.display = 'none'; }
    flyToThumb(r.url);
  }catch(e){ toast('사진을 만들지 못했어요'); }
}
async function runCut(){
  const dots = $('dots'); dots.hidden = false; const ds = [...dots.children]; ds.forEach(d => d.classList.remove('on'));
  const frames = [];
  for (let i=0; i<4; i++){
    await countdown(i===0 ? Math.max(3,S.timer) : 3);
    const f = grabFrame(); if (!f) break;
    click(); haptic('confirm'); blinkFx();
    if (S.flash && S.live) await torch(true);
    frames.push(renderRaw(f.el,f.w,f.h,S.zoom,4/3,1400));
    if (S.flash && S.live) torch(false);
    ds[i].classList.add('on');
  }
  dots.hidden = true;
  if (frames.length===4){ try{ const it = await composeStrip(frames); const pr = $('print'); $('pimg').src = it.url; pr.classList.remove('dev'); pr.style.display = 'flex';
    await new Promise(ok => setTimeout(ok, 1600)); pr.style.display = 'none'; flyToThumb(it.url); }catch(e){ toast('4컷을 만들지 못했어요'); } }
}
async function shoot(){
  if (S.mode==='video') return S.rec ? stopRec() : startRec();
  const nm = window.NATIVE && window.NATIVE.want(); if (nm) return window.NATIVE.shoot(nm);
  if (S.busy) return; S.busy = true;
  try{
    if (S.mode==='cut'){ await runCut(); return; }
    if (S.timer) await countdown(S.timer);
    if (S.flash && S.live){ await torch(true); await new Promise(r => setTimeout(r,220)); }
    const p = capture(); if (S.flash && S.live) setTimeout(() => torch(false), 120); await p;
  } finally { S.busy = false; }
}

/* 동영상: 필름 효과가 입혀진 화면을 그대로 녹화 */
function startRec(){
  const cv = $('vf'); if (!cv.captureStream || !window.MediaRecorder){ toast('이 기기에선 동영상을 찍을 수 없어요'); return; }
  const type = ['video/mp4;codecs=avc1','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  let mr; try{ mr = new MediaRecorder(cv.captureStream(30), type?{mimeType:type,videoBitsPerSecond:6e6}:{}) }catch(e){ toast('동영상을 시작하지 못했어요'); return; }
  const parts = [], c = C(), t1 = Date.now();
  mr.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  mr.onstop = async () => { clearInterval(S.recT); $('rec').hidden = true; $('shut').classList.remove('rec');
    const blob = new Blob(parts,{type:(mr.mimeType||'video/webm').split(';')[0]}); if (blob.size){ await addShot(blob,'vid',c); toast('동영상을 담았어요'); } };
  mr.start(500); S.rec = mr; haptic('confirm'); $('shut').classList.add('rec'); $('rec').hidden = false; $('recT').textContent = '0:00';
  S.recT = setInterval(() => { const s = Math.floor((Date.now()-t1)/1000); $('recT').textContent = `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; if (s>=60) stopRec(); }, 250);
}
function stopRec(){ const mr = S.rec; S.rec = null; haptic('confirm'); try{ mr && mr.state!=='inactive' && mr.stop() }catch(e){} }
function setMode(m){ if (m===S.mode) return; if (S.rec) stopRec(); S.mode = m; haptic('tick'); syncShoot(); if (window.NATIVE) window.NATIVE.enter(m); }

/* 아래에서 올라오는 화면 */
function openDeck(tab){
  if (S.rec) stopRec();
  S.deck = true; $('deck').classList.add('on'); $('deck').setAttribute('aria-hidden','false'); $('shoot').classList.add('back');
  setTab(tab || S.tab); setTimeout(() => { if (S.deck) stopCam(); }, 560);
}
function closeDeck(){
  S.deck = false; const d = $('deck'); d.style.transform = ''; d.classList.remove('on','drag'); d.setAttribute('aria-hidden','true'); $('shoot').classList.remove('back');
  $('curcam').innerHTML = camIco(C()); syncShoot(); showTag(); if (!stream) startCam().then(wake);
}
function setTab(t){
  S.tab = t; document.querySelectorAll('#deck .scr').forEach(e => e.classList.toggle('on', e.id===t));
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.s===t?'page':'false'));
  if (SEL.on && t!=='my') selEnd(); if (t==='cams') renderCams(true); if (t==='my') renderMy(); if (t==='drop') renderDrop(); if (t==='log' && window.LOG) window.LOG.render();
}
(() => { const g = $('grab'), d = $('deck'); let y0 = null, dy = 0;
  g.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; d.classList.add('drag'); g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y0===null) return; dy = Math.max(0, e.clientY-y0); d.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0===null) return; y0 = null; d.classList.remove('drag'); if (dy>110) closeDeck(); else { d.style.transform = ''; if (dy<6) closeDeck(); } };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end); })();

function renderDrop(){
  let k = 0;
  $('dl').innerHTML = THEMES.filter(th => CAMS.some(c => c.theme===th)).map(th => `<div class="mon">${th}</div>` + CAMS.filter(c => c.theme===th).map(c =>
    `<button class="dr in" style="animation-delay:${(k++)*35}ms" data-id="${c.id}">${camIco(c)}<div><b>${c.n}</b><span>${c.mood}</span><em>${c.sp}</em></div></button>`).join('')).join('');
}
let pSeed = Math.random()*100;
function renderPick(){
  const cv = $('pc'), c = C(), src = S.pScene==='mine'&&S.pImg ? S.pImg : (photo(c.id) || sample(c.night?'night':'day'));
  cv.style.aspectRatio = `${c.a}`;
  const w = Math.min(900, Math.round((cv.clientWidth||300)*Math.min(2,devicePixelRatio||1))), h = Math.round(w/c.a);
  if (R3) R3.draw(src,src.width,src.height,w,h,uni(c,pSeed,[.05,.35],{leak:c.leak>0,mix:S.hold?0:1}),true,1);
}
function heroFade(){ try{ const old = document.querySelector('.hero img.gh'); if (old) old.remove();
  const im = document.createElement('img'); im.className = 'gh'; im.alt = ''; im.src = $('pc').toDataURL('image/jpeg',.7); $('hero').insertBefore(im,$('hero').children[1]);
  requestAnimationFrame(() => requestAnimationFrame(() => { im.style.opacity = 0; setTimeout(() => im.remove(), 450); })); }catch(e){} }
function renderCams(enter){
  const c = C();
  $('pName').innerHTML = nameH(c); $('pSpec').textContent = c.sp; $('pDesc').textContent = c.desc; $('pBest').textContent = '어울리는 곳 · ' + c.best;
  $('cg').innerHTML = CAMS.map((o,i) => `<button data-i="${i}" aria-pressed="${i===S.cam}" class="${enter?'in':''}" style="animation-delay:${i*25}ms">${camIco(o)}<span>${o.n}</span></button>`).join('');
  $('pDay').setAttribute('aria-pressed', S.pScene==='day'); $('pNight').setAttribute('aria-pressed', S.pScene==='night');
  requestAnimationFrame(renderPick);
}
function camOf(s){ if (s.cfg && s.cfg.cam==='raw') return null; const id = (s.cfg && s.cfg.cam) || ((s.name||'').match(/^film_(.+)_\d+\.\w+$/)||[])[1]; return CAMS.find(o => o.id===id) || null; }
function renderMy(){
  $('myCount').textContent = SEL.on ? selHint() : S.shots.length ? `${S.shots.length}장` : '';
  $('mg').innerHTML = S.shots.length ? S.shots.map((s,i) => s.kind==='vid'
    ? `<button data-i="${i}" data-id="${s.id}" class="in${SEL.ids.has(s.id)?' sel':''}" style="animation-delay:${Math.min(i,20)*20}ms" aria-label="동영상 ${i+1}"><video src="${s.url}#t=0.1" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover"></video><span class="vd">동영상</span><b class="ck"></b>${camOf(s)?`<span class="fn">${nameH(camOf(s))}</span>`:''}</button>`
    : `<button data-i="${i}" data-id="${s.id}" class="in${SEL.ids.has(s.id)?' sel':''}" style="animation-delay:${Math.min(i,20)*20}ms;background-image:url(${s.url})" aria-label="찍은 사진 ${i+1}"><b class="ck"></b>${camOf(s)?`<span class="fn">${nameH(camOf(s))}</span>`:(s.cfg&&s.cfg.cam==='raw'?'<span class="fn">필터 없음</span>':'')}</button>`).join('') : '<p>아직 사진이 없어요.<br>찍거나 오른쪽 아래 + 로 사진을 가져와 보세요.</p>';
}
const bar = (k,v) => `<span>${k}</span><span class="bar"><i style="width:${Math.round(Math.max(.04,Math.min(1,v))*100)}%"></i></span>`;
let dtIdx = 0;
/* 카메라 상세 화면 */
let R4 = null;
function camImage(c, src, w, seed){
  R4 = R4 || renderer(document.createElement('canvas')); if (!R4) return '';
  const h = Math.round(w/c.a); R4.draw(src,src.width,src.height,w,h,uni(c,seed,[.05,.35],{leak:c.leak>0}),true,1);
  return R4.cv.toDataURL('image/jpeg',.85);
}
const sceneFor = c => photo(c.id) || sample(c.night ? 'night' : 'day');
function openDetail(i){
  dtIdx = i; const c = CAMS[i], f = FILM[c.f];
  $('dTag').textContent = c.tag; $('dName').textContent = c.n; $('dLine').textContent = c.mood; $('dStory').textContent = c.desc;
  $('dSp').textContent = c.sp; $('dIcon').innerHTML = camIco(c);
  const tg = [c.a===1?'정사각':c.a===3/4?'3:4':'2:3', {film:'필름 테두리',instant:'흰 테두리',white:'흰 여백',none:'테두리 없음'}[c.border], c.date?(c.ds==='tape'?'테이프 시간 표시':'주황 날짜 각인'):'각인 없음'];
  if (c.lcd) tg.push('디카 화면 표시'); if (c.cap) tg.push('손글씨 문구'); tg.push('어울리는 곳 · '+c.best);
  $('dTags').innerHTML = tg.map(t => `<span></span>`).join(''); [...$('dTags').children].forEach((e,k) => e.textContent = tg[k]);
  const B = c.bars;
  $('dBars').innerHTML = B ? `${B.bw?'<span>색</span><span>흑백</span>':bar('따뜻함',B.warm)+bar('채도',B.sat)}${bar('대비',B.con)}${bar('입자',B.grain)}${bar('빛번짐',B.glow)}${bar('비네팅',B.vig)}${bar('플래시',B.flash)}${bar('빛샘',c.leak/.6)}`
    : `${f.bw?'<span>색</span><span>흑백</span>':bar('따뜻함',(f.bal[0]-f.bal[2]+.2)/.45)+bar('채도',(f.sat*(c.sat||1)-.6)/.9)}${bar('대비',(f.con+.2)/.8)}${bar('입자',f.grain*(c.grain||1)/.14)}${bar('빛번짐',Math.max(f.hal,c.bloom||0))}${bar('비네팅',c.vig)}${bar('플래시',c.flash/.85)}${bar('빛샘',c.leak/.6)}`;
  const hero = $('dImg'); hero.src = camImage(c, sceneFor(c), 900, 3.1); hero.style.transform = '';
  const mine = S.shots.filter(s => s.kind==='img' && s.name.includes(`_${c.id}_`)).slice(0,6);
  const pool = CAMS.filter(o => o.id!==c.id && !!o.night===!!c.night).map(o => photo(o.id)).filter(Boolean);
  const others = pool.length ? [pool[(i*3)%pool.length], pool[(i*3+1)%pool.length]].filter((v,k,a) => a.indexOf(v)===k) : [sample(c.night ? 'day' : 'night')];
  $('dGal').innerHTML = '';
  [...others.map((o,k) => camImage(c, o, 900, 7.7+k)), ...mine.map(s => s.url)].forEach(u => { const im = document.createElement('img'); im.src = u; im.alt = c.n+'로 담은 사진'; im.className = 'in'; $('dGal').appendChild(im); });
  if (!mine.length){ const p = document.createElement('p'); p.textContent = '이 카메라로 찍으면 여기에 모여요.'; $('dGal').appendChild(p); }
  $('dscroll').scrollTop = 0;
  const d = $('det'); d.style.transform = ''; d.classList.add('on'); d.setAttribute('aria-hidden','false'); haptic('light');
}
function closeDetail(){ const d = $('det'); d.style.transform = ''; d.classList.remove('on','drag'); d.setAttribute('aria-hidden','true'); }
$('dscroll').addEventListener('scroll', e => { const y = e.target.scrollTop; if (y < 800) $('dImg').style.transform = `translateY(${y*.35}px) scale(${1+y/2400})`; }, {passive:true});
$('detBack').onclick = closeDetail;
(() => { const d = $('det'); let x0 = null, dx = 0;
  d.addEventListener('pointerdown', e => { if (e.clientX - d.getBoundingClientRect().left < 28){ x0 = e.clientX; dx = 0; d.classList.add('drag'); } });
  d.addEventListener('pointermove', e => { if (x0===null) return; dx = Math.max(0, e.clientX-x0); d.style.transform = `translateX(${dx}px)`; });
  const end = () => { if (x0===null) return; x0 = null; d.classList.remove('drag'); if (dx>90) closeDetail(); else d.style.transform = ''; };
  d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end); })();
const closeSheets = () => document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on'));

/* 크게 보기 + 편집: 오른쪽 아래 편집 버튼 → 아래 필터 줄에서 고르기, 고른 필터를 한 번 더 누르면 강도 조절 */
let thumbTk = 0, gi = 0, gvJob = 0, gvFull = null, gvPv = null, gvRaw = null;
const ED = {on:false, cam:null, mix:1, blob:null, url:null, dirty:false, t:0, group:null, date:false, text:'', font:'pen', color:'auto', shadow:'soft', pos:null, placing:false};
const MX = {on:false, job:0, u0:null, u1:null}; // 강도 막대 실시간 겹치기 상태
const shotCam = s => s.cfg && s.cfg.cam==='raw' ? 'raw' : (camOf(s) ? camOf(s).id : null);
const camName = id => id==='raw' ? '필터 없음' : ((CAMS.find(o => o.id===id)||{}).n || '');
function editable(s){ return !!(s && s.kind==='img' && s.src && s.cfg && !s.strip); }
function edited(s){ return editable(s) && (shotCam(s)!=='raw' || !!s.cfg.date || !!s.cfg.cap); }
function cfgFor(s, id, mix, date, text, st){ st = st || {}; const nc = CAMS.find(o => o.id===id); if (!nc) return null;
  const base = id===shotCam(s) ? {...s.cfg} : {...s.cfg, cam:id, date:nc.date, leak:nc.leak>0, border:nc.border!=='none', cap:!!nc.cap, lcd:!!nc.lcd};
  base.mix = mix; base.date = date; base.cap = !!text; base.capText = text; base.capFont = st.font || 'pen'; base.capColor = st.color || 'auto'; base.capShadow = st.shadow || 'soft'; base.capPos = st.pos || null; return base; }
async function renderCfg(s, cfg, c){ c = c || await srcCanvas(s); return withCfg(cfg, () => develop(c, c.width, c.height, s.cfg.zoom||1, true)); }
const gvGroup = () => ED.group && ED.group.length > 1 ? ED.group.map(id => S.shots.find(x => x.id===id)).filter(Boolean) : [S.shots[gi]].filter(Boolean);
function gvTitle(){ const s = S.shots[gi]; if (!s) return;
  const n = ED.group && ED.group.length > 1 ? `${ED.group.length}장 · ` : '';
  if (ED.on){ $('gvCam').textContent = n + camName(ED.cam) + (ED.cam!=='raw' && ED.mix<.995 ? ` · ${Math.round(ED.mix*100)}` : ''); return; }
  const id = shotCam(s); $('gvCam').textContent = id ? (id==='raw' ? '필터 없음' : `${camName(id)}${s.cfg && s.cfg.mix!=null && s.cfg.mix<.995 ? ` · ${Math.round(s.cfg.mix*100)}` : ''}`) : '';
}
function gvSync(){ $('gvOk').disabled = false; gvTitle(); }
/* 사진을 열면 바로 필터 결과 화면: 아래 필터 줄, 오른쪽 위 삭제·저장·다운로드 */
async function openView(i, group){
  gi = i; const s = S.shots[i]; if (!s) return; zoomReset(false);
  const img = $('gvImg'); let v = $('gvVid');
  if (s.kind==='vid'){ img.hidden = true; if (!v){ v = document.createElement('video'); v.id='gvVid'; v.controls=true; v.playsInline=true; img.after(v); } v.hidden=false; v.src = s.url; }
  else { if (v){ v.pause(); v.hidden = true; } img.hidden = false; img.src = s.url; }
  gvJob++; thumbTk = 0; gvFull = gvPv = gvRaw = null; edReset(); ED.group = group && group.length > 1 ? group : null;
  const can = editable(s);
  $('gvAsk').hidden = true; $('gvOk').hidden = !can; $('gvOk').disabled = false;
  $('gvHint').textContent = can ? '' : s.kind==='vid' ? '동영상은 필터를 바꿀 수 없어요.' : s.strip ? '4컷 사진은 필터를 바꿀 수 없어요.' : '이 사진은 원본이 따로 없어서 필터를 바꿀 수 없어요.';
  $('gv').classList.toggle('edit', can); $('gv').classList.add('on');
  if (!can){ gvSync(); return; }
  Object.assign(ED,{on:true, cam:(shotCam(s)==='pure' ? 'raw' : shotCam(s))||'raw', mix:s.cfg.mix==null?1:s.cfg.mix, dirty:false, date:!!s.cfg.date, text:s.cfg.cap ? (s.cfg.capText||'') : '', font:s.cfg.capFont||'pen', color:s.cfg.capColor||'auto', shadow:s.cfg.capShadow||'soft', pos:s.cfg.capPos||null, placing:false});
  const one = `<button data-c="raw"><i></i><span>원본</span></button>` + CAMS.filter(o => o.id!=='pure').map(o => `<button data-c="${o.id}"><i></i><span>${nameH(o)}</span></button>`).join('');
  $('gvFx').innerHTML = [0,1,2].map(k => one.replace(/<button /g, `<button data-k="${k}" `)).join('');
  edMark(); gvSync();
  const cur = $('gvFx').querySelector('[data-k="1"][aria-pressed="true"]'); if (cur) requestAnimationFrame(() => { cur.scrollIntoView({inline:'center',block:'nearest',behavior:'auto'}); fxLast = cur; [...$('gvFx').children].forEach(x => x.classList.toggle('ctr', x===cur)); });
  const job = gvJob;
  try{ await gvSources(s); }catch(e){ if (job===gvJob){ toast('원본을 열지 못했어요'); $('gv').classList.remove('edit'); ED.on = false; } return; }
  if (job===gvJob) edThumbs(s, thumbTk = job);
}
function edReset(){ if (ED.url) URL.revokeObjectURL(ED.url); Object.assign(ED,{on:false,cam:null,mix:1,blob:null,url:null,dirty:false,group:null,date:false,text:'',font:'pen',color:'auto',shadow:'soft',pos:null,placing:false}); if ($('capOv')) $('capOv').hidden = true; MX.job++; mixDrop(); $('gv').classList.remove('cap'); $('edStr').hidden = true; $('edTxt').hidden = true; $('gvFx').hidden = false; $('edOpt').hidden = false; $('gvFx').innerHTML = ''; }
function closeView(){ zoomReset(false); const v = $('gvVid'); if (v) v.pause(); $('gv').classList.remove('on','edit'); $('gvAsk').hidden = true; gvJob++; edReset(); }
function scaled(src, L){ const k = Math.min(1, L/Math.max(src.width,src.height)), c = mk(Math.round(src.width*k), Math.round(src.height*k)); c.getContext('2d').drawImage(src,0,0,c.width,c.height); return c; }
async function srcCanvas(s){ const u = URL.createObjectURL(s.src);
  try{ const im = new Image(); await new Promise((ok,no) => { im.onload = ok; im.onerror = no; im.src = u; }); const c = mk(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im,0,0); return c; }
  finally{ URL.revokeObjectURL(u); } }
async function gvSources(s){ if (gvFull) return; const c = await srcCanvas(s); gvFull = c; gvPv = scaled(c, 1100); gvRaw = scaled(c, 220); }
function edCfg(s, id, mix){ const nc = CAMS.find(o => o.id===id); if (!nc) return null;
  const base = id===shotCam(s) ? {...s.cfg} : {...s.cfg, cam:id, date:nc.date, leak:nc.leak>0, border:nc.border!=='none', cap:!!nc.cap, lcd:!!nc.lcd};
  base.mix = mix; if (ED.on){ base.date = ED.date; base.cap = !!ED.text; base.capText = ED.text; base.capFont = ED.font; base.capColor = ED.color; base.capShadow = ED.shadow; base.capPos = ED.pos; if (ED.placing) base.cap = false; } return base; }
/* 원본도 찍을 때와 같은 비율·줌으로 잘라 보여 줘요(필터를 바꿔도 구도가 그대로) */
function rawCrop(c, s){ const a = +(s.cfg && s.cfg.a); if (!a) return c;
  const z = Math.max(1, s.cfg.zoom||1), sa = c.width/c.height; let w = c.width, h = c.height; if (sa > a) w = h*a; else h = w/a; w /= z; h /= z;
  const o = mk(Math.round(w), Math.round(h)); o.getContext('2d').drawImage(c, (c.width-w)/2, (c.height-h)/2, w, h, 0, 0, o.width, o.height); return o; }
const toJpg = c => new Promise(r => c.toBlob(r,'image/jpeg',.92));
/* 고른 필터로 사진 한 장을 원본 크기로 다시 뽑기 */
async function renderFull(s, cam, mix, c){
  if (cam==='raw'){ if (!+(s.cfg && s.cfg.a)) return s.src; return toJpg(rawCrop(c || await srcCanvas(s), s)); }
  c = c || await srcCanvas(s);
  return withCfg(edCfg(s, cam, mix), () => develop(c, c.width, c.height, s.cfg.zoom||1, true));
}
async function edRender(m){ if (m==null) m = ED.mix;
  const s = S.shots[gi]; if (!s) return null;
  if (ED.cam==='raw') return await new Promise(r => rawCrop(gvPv, s).toBlob(r,'image/jpeg',.9));
  return withCfg(edCfg(s, ED.cam, m), () => develop(gvPv, gvPv.width, gvPv.height, s.cfg.zoom||1, true));
}
async function edPreview(){
  const job = ++gvJob; $('gvImg').classList.add('busy');
  try{ const blob = await edRender(); if (job!==gvJob || !blob) return;
    if (ED.url) URL.revokeObjectURL(ED.url); ED.url = URL.createObjectURL(blob); $('gvImg').src = ED.url; }
  catch(e){ if (job===gvJob) toast('이 필터를 입히지 못했어요'); }
  finally{ if (job===gvJob) $('gvImg').classList.remove('busy'); }
}
function edMark(){ [...$('gvFx').children].forEach(b => { const on = b.dataset.c===ED.cam; b.setAttribute('aria-pressed', on); b.classList.toggle('more', on && ED.cam!=='raw'); }); optMark(); gvTitle(); }
function optMark(){ const raw = ED.cam==='raw'; $('edOpt').classList.toggle('off', raw); $('edDate').setAttribute('aria-pressed', !raw && ED.date); $('edCap').setAttribute('aria-pressed', !raw && !!ED.text); $('edCap').querySelector('span').textContent = ED.text && !raw ? ED.text : '문구'; }
async function edThumbs(s, job){
  try{ await LUT_READY }catch(e){}
  const all = id => $('gvFx').querySelectorAll(`[data-c="${id}"] i`), put = (id, u) => all(id).forEach(x => x.style.backgroundImage = `url(${u})`);
  const order = [...$('gvFx').querySelectorAll('[data-k="1"]')], c0 = order.findIndex(b => b.dataset.c===ED.cam);
  if (c0 > 0) order.unshift(...order.splice(Math.max(0, c0-2)));  /* 가운데 근처부터 먼저 그림 */
  for (const b of order){ if (!ED.on || job!==thumbTk) return; const id = b.dataset.c;
    try{ if (id==='raw'){ put(id, gvRaw.toDataURL('image/jpeg',.8)); continue; }
      const cfg = edCfg(s, id, 1); cfg.date = false; cfg.cap = false;
      const cv = await withCfg(cfg, async () => renderRaw(gvRaw, gvRaw.width, gvRaw.height, s.cfg.zoom||1, 1, 220));
      put(id, cv.toDataURL('image/jpeg',.8)); }catch(e){}
    await new Promise(r => setTimeout(r, 0)); }
}
/* 결과 사진: 두 손가락으로 확대·축소, 확대한 채로 끌어서 이동, 두 번 톡 치면 확대/원래대로.
   확대하지 않았을 때만 좌우로 밀어 옆 필터로 */
const ZM = {s:1, x:0, y:0};
function zoomApply(anim){ const im = $('gvImg'), z = ZM.s > 1.001 || ZM.x || ZM.y; im.style.transition = anim ? 'transform .28s cubic-bezier(.32,.72,0,1),opacity .25s,filter .25s' : (z ? 'none' : '');
  if (anim && !z) setTimeout(() => { if (!(ZM.s > 1.001)) im.style.transition = ''; }, 320);
  im.style.transform = ZM.s > 1.001 || ZM.x || ZM.y ? `translate(${ZM.x}px,${ZM.y}px) scale(${ZM.s})` : ''; $('gv').classList.toggle('zoomed', ZM.s > 1.001); }
function zoomReset(anim){ ZM.s = 1; ZM.x = 0; ZM.y = 0; zoomApply(anim); }
(() => { const im = $('gvImg'), P = new Map(); im.draggable = false; let g = null, x0 = null, y0 = 0, multi = false, lastTap = 0, lastXY = [0,0];
  const box = () => { const r = im.getBoundingClientRect(); /* 확대 전 자리와 크기 */
    const w = r.width/ZM.s, h = r.height/ZM.s; return {cx: r.left + r.width/2 - ZM.x, cy: r.top + r.height/2 - ZM.y, w, h}; };
  const clampT = b => { const mx = Math.max(0,(ZM.s-1)*b.w/2), my = Math.max(0,(ZM.s-1)*b.h/2); ZM.x = Math.min(mx, Math.max(-mx, ZM.x)); ZM.y = Math.min(my, Math.max(-my, ZM.y)); };
  const mid = () => { const v = [...P.values()]; return [(v[0][0]+v[1][0])/2, (v[0][1]+v[1][1])/2, Math.hypot(v[0][0]-v[1][0], v[0][1]-v[1][1])]; };
  im.addEventListener('pointerdown', e => { if (im.hidden) return; im.setPointerCapture && im.setPointerCapture(e.pointerId); P.set(e.pointerId,[e.clientX,e.clientY]);
    if (P.size === 1){ x0 = e.clientX; y0 = e.clientY; multi = false; g = {mode:'pan', p:[e.clientX,e.clientY], t:[ZM.x,ZM.y]}; }
    else if (P.size === 2){ multi = true; const [mx,my,d] = mid(), b = box(); g = {mode:'pinch', d0:d||1, s0:ZM.s, b, u:[(mx-b.cx-ZM.x)/ZM.s, (my-b.cy-ZM.y)/ZM.s]}; } });
  im.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId,[e.clientX,e.clientY]); if (!g) return;
    if (g.mode==='pinch' && P.size >= 2){ const [mx,my,d] = mid(); ZM.s = Math.min(5, Math.max(1, g.s0*d/g.d0));
      ZM.x = mx - g.b.cx - ZM.s*g.u[0]; ZM.y = my - g.b.cy - ZM.s*g.u[1]; clampT(g.b); zoomApply(false); }
    else if (g.mode==='pan' && P.size === 1 && ZM.s > 1.001){ ZM.x = g.t[0] + e.clientX - g.p[0]; ZM.y = g.t[1] + e.clientY - g.p[1]; clampT(box()); zoomApply(false); } });
  const end = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (P.size === 1){ const [p] = [...P.values()]; g = {mode:'pan', p, t:[ZM.x,ZM.y]}; return; }
    if (P.size) return; g = null; if (ZM.s < 1.04) zoomReset(true);
    if (e.type !== 'pointerup' || x0 === null) return;
    const dx = e.clientX-x0, dy = e.clientY-y0; x0 = null;
    if (!multi && Math.abs(dx) < 10 && Math.abs(dy) < 10){ const now = Date.now();
      if (now - lastTap < 300 && Math.hypot(e.clientX-lastXY[0], e.clientY-lastXY[1]) < 40){ lastTap = 0;
        if (ZM.s > 1.001) zoomReset(true); else { const b = box(); ZM.s = 2.5; ZM.x = -(e.clientX-b.cx)*(ZM.s-1); ZM.y = -(e.clientY-b.cy)*(ZM.s-1); clampT(b); zoomApply(true); }
        return; }
      lastTap = now; lastXY = [e.clientX, e.clientY]; return; }
    if (multi || ZM.s > 1.001 || !ED.on || !gvPv || !$('edStr').hidden) return;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return;
    const bs = [...$('gvFx').children], i = bs.indexOf(fxCenter()), j = i + (dx<0 ? 1 : -1);
    if (j>=0 && j<bs.length) bs[j].click(); };
  im.addEventListener('pointerup', end); im.addEventListener('pointercancel', end);
})();
/* 필터 줄 = 가운데 고정 다이얼: 손가락으로 밀어 가운데 칸에 온 필터를 바로 입힘, 눌러도 가운데로 와서 입힘 */
function fxCenter(){ const g = $('gvFx'), r = g.getBoundingClientRect(), cx = r.left + r.width/2; let best = null, d = 1e9;
  for (const b of g.children){ const q = b.getBoundingClientRect(), k = Math.abs(q.left + q.width/2 - cx); if (k < d){ d = k; best = b; } } return best; }
function fxPick(id){ if (!ED.on || !gvPv || id===ED.cam) return; const s = S.shots[gi];
  ED.cam = id; ED.mix = id===shotCam(s) && s.cfg.mix!=null ? s.cfg.mix : defMix(id); ED.dirty = true; edMark(); gvSync(); edPreview(); }
/* 강도 막대 실시간: 막대를 열 때 0%와 100% 결과를 한 번씩 미리 그려 두고, 움직이는 동안은 두 장을 겹쳐 비율만 바꿔요(필터는 원본과 결과를 그 비율로 섞는 방식이라 결과가 같아요) */
function mixPlace(){ const t = $('gvMixTop'); if (!MX.on) return; const r = $('gvImg').getBoundingClientRect();
  Object.assign(t.style, {left:r.left+'px', top:r.top+'px', width:r.width+'px', height:r.height+'px', opacity:ED.mix}); }
async function mixPrep(){ if (ED.cam==='raw' || !S.shots[gi]) return; zoomReset(false); const job = ++MX.job;
  try{ const b0 = await edRender(0), b1 = await edRender(1); if (job!==MX.job || !b0 || !b1 || $('edStr').hidden) return;
    mixDrop(); MX.u0 = URL.createObjectURL(b0); MX.u1 = URL.createObjectURL(b1); const t = $('gvMixTop');
    await new Promise(ok => { t.onload = ok; t.onerror = ok; t.src = MX.u1; });
    if (job!==MX.job || $('edStr').hidden) return; gvJob++; $('gvImg').src = MX.u0; MX.on = true; t.hidden = false; mixPlace(); }catch(e){} }
function mixDrop(){ MX.on = false; const t = $('gvMixTop'); t.hidden = true; t.removeAttribute('src'); if (MX.u0) URL.revokeObjectURL(MX.u0); if (MX.u1) URL.revokeObjectURL(MX.u1); MX.u0 = MX.u1 = null; }
async function mixEnd(){ MX.job++; if (!MX.on){ mixDrop(); return; } await edPreview(); mixDrop(); }
window.addEventListener('resize', () => requestAnimationFrame(mixPlace));
function fxStrength(){ if (ED.cam==='raw') return; mixPrep(); $('edRange').value = Math.round(ED.mix*100); $('edVal').textContent = Math.round(ED.mix*100); $('gvFx').hidden = true; $('edOpt').hidden = true; $('edStr').hidden = false; haptic('light'); }
let fxLast = null, fxT = 0;
$('gvFx').addEventListener('scroll', () => { if (!ED.on || !gvPv || $('gvFx').hidden) return; const b = fxCenter(); if (!b) return;
  if (b!==fxLast){ if (!fxLast || fxLast.dataset.c!==b.dataset.c) haptic('tick'); fxLast = b; [...$('gvFx').children].forEach(x => x.classList.toggle('ctr', x===b)); }
  clearTimeout(fxT); fxT = setTimeout(() => { fxLoop(); fxPick(b.dataset.c); }, 140); }, {passive:true});
/* 끝과 처음이 이어지게: 가운데 칸이 앞·뒤 묶음에 가면 같은 필터의 가운데 묶음으로 몰래 옮김 */
function fxLoop(){ const g = $('gvFx'), b = fxCenter(); if (!b || b.dataset.k==='1') return;
  const t = g.querySelector(`[data-k="1"][data-c="${b.dataset.c}"]`); if (!t) return;
  const sn = g.style.scrollSnapType; g.style.scrollSnapType = 'none'; g.scrollLeft += t.offsetLeft - b.offsetLeft; g.style.scrollSnapType = sn;
  fxLast = t; [...g.children].forEach(x => x.classList.toggle('ctr', x===t)); }
$('gvFx').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b || !ED.on || !gvPv) return;
  if (fxCenter()===b){ if (b.dataset.c===ED.cam) fxStrength(); else fxPick(b.dataset.c); return; }
  b.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
});
let edT = 0;
$('edRange').addEventListener('input', e => { ED.mix = e.target.value/100; ED.dirty = true; $('edVal').textContent = e.target.value; gvSync();
  if (MX.on){ $('gvMixTop').style.opacity = ED.mix; return; } clearTimeout(edT); edT = setTimeout(edPreview, 90); });
$('edStrOk').onclick = () => { $('edStr').hidden = true; $('gvFx').hidden = false; $('edOpt').hidden = false; mixEnd(); };
/* 날짜·문구: 필터와 따로 켜고 끔 */
const rawNote = () => { if (ED.cam!=='raw') return false; toast('원본에는 넣을 수 없어요. 필터를 먼저 골라 주세요'); return true; };
$('edDate').onclick = () => { if (!ED.on || !gvPv || rawNote()) return; ED.date = !ED.date; ED.dirty = true; optMark(); gvSync(); haptic('tick'); edPreview(); };
$('edCap').onclick = () => { if (!ED.on || !gvPv || rawNote()) return; $('edTxtIn').value = ED.text; fntRows(); capOpen(); $('gvFx').hidden = true; $('edOpt').hidden = true; $('edTxt').hidden = false; haptic('light'); setTimeout(() => $('edTxtIn').focus(), 60); };
function txtDone(v){ $('edTxtIn').blur(); $('edTxt').hidden = true; $('gvFx').hidden = false; $('edOpt').hidden = false; v = v.trim();
  const was = ED.placing; ED.placing = false; $('capOv').hidden = true; $('gv').classList.remove('cap'); if (was && !ED.posMoved) ED.pos = ED.pos0 || null;
  if (v!==ED.text || (v && was && ED.posMoved)){ ED.text = v; ED.dirty = true; optMark(); gvSync(); }
  ED.posMoved = false; if (was || v!==ED.text) edPreview(); }
$('edTxtOk').onclick = () => txtDone($('edTxtIn').value);
/* 문구 글꼴 고르기: 편집 화면(문구 칸 아래)과 촬영 설정 두 곳 */
function fntRows(){
  const rows = [['edFnt','font',ED.font],['edCol','color',ED.color],['edShd','shadow',ED.shadow],['oFnt','font',S.capFont],['oCol','color',S.capColor],['oShd','shadow',S.capShadow]];
  rows.forEach(([id, kind, cur]) => { const box = $(id); if (!box) return;
    if (!box.children.length) box.innerHTML = kind==='font'
      ? FONTS.map(f => `<button type="button" data-v="${f.id}" style="font-family:'${f.fam}',cursive;font-weight:${f.w||400};font-size:${Math.round(22*f.k)}px">${f.n}</button>`).join('')
      : kind==='color'
      ? CCOL.map(o => `<button type="button" class="sw8" data-v="${o.id}" aria-label="${o.n}" title="${o.n}"><i style="background:${o.c || 'linear-gradient(135deg,#fff 50%,#2a2622 50%)'}"></i></button>`).join('')
      : CSHD.map(o => `<button type="button" data-v="${o.id}">${o.n}</button>`).join('');
    [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v===cur)); });
  const look = (el, f, col, shd) => { const c = capCol(col, false), sh = capShd(shd, c, 400);
    Object.assign(el.style, {fontFamily:`"${f.fam}",cursive`, fontWeight:f.w||400, fontSize:Math.round(24*f.k)+'px', color:c,
      textShadow: sh ? `${sh.o}px ${sh.o}px ${sh.b}px ${sh.c}` : 'none', background:/^#(2a|00)/.test(c) ? 'rgba(255,255,255,.75)' : ''}); };
  look($('edTxtIn'), FNT(ED.font), ED.color, ED.shadow); look($('capText'), FNT(S.capFont), S.capColor, S.capShadow); }
function styleRow(box, onEd){ box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  const kind = box.id.slice(-3), key = {Fnt:'font',Col:'color',Shd:'shadow'}[kind], v = b.dataset.v; haptic('tick');
  if (onEd){ if (ED[key]===v) return; ED[key] = v; ED.posMoved = true; fntRows(); capPlace(); }
  else { S[{font:'capFont',color:'capColor',shadow:'capShadow'}[key]] = v; fntRows(); savePref(); fit(); } }); }
['edFnt','edCol','edShd'].forEach(id => styleRow($(id), true));
/* 문구 자리 정하기 (컬러링 앱 스탬프와 같은 방식): 문구 칸이 열려 있는 동안 사진 위 점선 상자를
   끌어서 옮기고, 오른쪽 아래 동그라미로 크기, 위 동그라미로 각도. 두 손가락으로도 크기·각도. 완료하면 사진에 들어가요 */
/* 처음 상자 자리 = 원래 문구가 들어가던 자리(왼쪽 아래, 폴라로이드는 아래 여백 가운데) */
function capDef(){ const r = $('gvImg').getBoundingClientRect(), s0 = S.shots[gi], cf = s0 && edCfg(s0, ED.cam, ED.mix), nc = CAMS.find(o => o.id===ED.cam);
  if (nc && nc.border==='instant' && cf && cf.border) return {x:.5, y:.93, s:.1*.85, a:0};
  const F = FNT(ED.font), fs = .085*(r.width||300), x = mk(1,1).getContext('2d'); x.font = fntCss(F, fs);
  const tw = x.measureText($('edTxtIn').value.trim() || ED.text || '문구를 써 주세요').width/(r.width||300), hh = fs*F.k/(r.height||400);
  return {x:Math.min(.9, .06+tw/2), y:.93-hh*.32, s:.085, a:0}; }
function capOpen(){ zoomReset(false); $('gv').classList.add('cap'); ED.placing = true; ED.posMoved = false; ED.pos0 = ED.pos; if (!ED.pos) ED.pos = capDef();
  $('capOv').hidden = false; capPlace(); requestAnimationFrame(capPlace); setTimeout(capPlace, 360); if (ED.text) edPreview(); }
function capPlace(){ const ov = $('capOv'); if (ov.hidden || !ED.pos) return;
  const r = $('gvImg').getBoundingClientRect(); if (!r.width) return;
  Object.assign(ov.style, {left:r.left+'px', top:r.top+'px', width:r.width+'px', height:r.height+'px'});
  const P = ED.pos, F = FNT(ED.font), s = S.shots[gi], cf = s && edCfg(s, ED.cam, ED.mix), nc = CAMS.find(o => o.id===ED.cam);
  const onP = !!(nc && nc.border==='instant' && cf && cf.border) && P.y > .8, col = capCol(ED.color, onP);
  const sh = capShd(onP && ED.shadow==='soft' && ED.color==='auto' ? 'none' : ED.shadow, col, r.width);
  const t = $('edTxtIn').value.trim() || '문구를 써 주세요', bx = ov.querySelector('.cbx'), tx = bx.querySelector('.ctx');
  tx.textContent = t; Object.assign(tx.style, {fontFamily:`"${F.fam}",cursive`, fontWeight:F.w||400, fontSize:(P.s*r.width*F.k)+'px', color:col,
    textShadow: sh ? `${sh.o}px ${sh.o}px ${sh.b}px ${sh.c}` + (sh.o ? `,0 0 ${sh.b}px ${sh.c}` : '') : 'none', opacity: $('edTxtIn').value.trim() ? 1 : .55});
  const c = Math.abs(Math.cos(P.a||0)), sn = Math.abs(Math.sin(P.a||0)), hw = (bx.offsetWidth*c + bx.offsetHeight*sn)/2/r.width, hh = (bx.offsetWidth*sn + bx.offsetHeight*c)/2/r.height;
  P.x = hw < .5 ? Math.min(1-hw, Math.max(hw, P.x)) : .5; P.y = hh < .5 ? Math.min(1-hh, Math.max(hh, P.y)) : .5; /* 상자가 사진 밖으로 나가지 않게 */
  Object.assign(bx.style, {left:P.x*100+'%', top:P.y*100+'%', transform:`translate(-50%,-50%) rotate(${P.a||0}rad)`}); }
$('edTxtIn').addEventListener('input', capPlace); window.addEventListener('resize', () => requestAnimationFrame(capPlace));
(() => { const ov = $('capOv'), P = new Map(); let g = null;
  const rel = (cx, cy) => { const r = ov.getBoundingClientRect(); return [(cx-r.left)/r.width, (cy-r.top)/r.height, r]; };
  const snap = a => { const st = Math.PI/2, k = Math.round(a/st); return Math.abs(a-k*st) < .09 ? k*st : a; };
  const two = () => { const [a, b] = [...P.values()]; return {d:Math.hypot(a[0]-b[0], a[1]-b[1]), t:Math.atan2(b[1]-a[1], b[0]-a[0])}; };
  ov.addEventListener('pointerdown', e => { if (!ED.placing) return; e.preventDefault(); ov.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
    const Q = ED.pos; if (P.size === 2){ const t = two(); g = {k:'pinch', d:t.d||1, t:t.t, s:Q.s, a:Q.a||0}; return; } if (P.size > 2) return;
    const [x, y, r] = rel(e.clientX, e.clientY), hit = e.target.closest && e.target.closest('i');
    if (hit && hit.classList.contains('rot')) g = {k:'rot'};
    else if (hit && hit.classList.contains('hd')) g = {k:'size', s:Q.s, d0:Math.max(4, Math.hypot((x-Q.x)*r.width, (y-Q.y)*r.height))};
    else if (e.target.closest && e.target.closest('.cbx')) g = {k:'move', dx:Q.x-x, dy:Q.y-y};
    else { Q.x = x; Q.y = y; g = {k:'move', dx:0, dy:0}; capPlace(); }
    ED.posMoved = true; haptic('light'); });
  ov.addEventListener('pointermove', e => { if (!P.has(e.pointerId) || !g) return; P.set(e.pointerId, [e.clientX, e.clientY]); const Q = ED.pos;
    if (g.k==='pinch' && P.size >= 2){ const t = two(); Q.s = Math.min(.5, Math.max(.025, g.s*t.d/g.d)); Q.a = snap(g.a + t.t - g.t); capPlace(); return; }
    const [x, y, r] = rel(e.clientX, e.clientY);
    if (g.k==='move'){ Q.x = Math.min(1, Math.max(0, x+g.dx)); Q.y = Math.min(1, Math.max(0, y+g.dy)); }
    if (g.k==='rot') Q.a = snap(Math.atan2((y-Q.y)*r.height, (x-Q.x)*r.width) + Math.PI/2);
    if (g.k==='size') Q.s = Math.min(.5, Math.max(.025, g.s*Math.hypot((x-Q.x)*r.width, (y-Q.y)*r.height)/g.d0));
    capPlace(); });
  const end = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); if (P.size === 1 && g && g.k==='pinch'){ const [p] = [...P.values()], [x, y] = rel(p[0], p[1]); g = {k:'move', dx:ED.pos.x-x, dy:ED.pos.y-y}; } if (!P.size) g = null; };
  ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);
})(); ['oFnt','oCol','oShd'].forEach(id => styleRow($(id), false));
$('edTxtDel').onclick = () => txtDone('');
$('edTxtIn').addEventListener('keydown', e => { if (e.key==='Enter'){ e.preventDefault(); txtDone(e.target.value); } });
let gvBusy = false;
/* 저장·다운로드 진행 표시: 화면 한가운데(사진 보기 위에도) '…하는 중' → '완료' */
let progT;
function prog(t, state){ const e = $('prog'); clearTimeout(progT); e.className = 'on ' + (state||'run'); e.querySelector('span').textContent = t; e.hidden = false;
  if (state){ haptic(state==='ok' ? 'confirm' : 'light'); progT = setTimeout(() => { e.classList.remove('on'); setTimeout(() => { if (!e.classList.contains('on')) e.hidden = true; }, 260); }, state==='ok' ? 1600 : 2200); } }
/* 저장 = 다른 이름으로 저장: 지금 보이는 필터·효과를 스튜디오에 새 사진으로 하나 더 담아요(원래 사진은 그대로) */
$('gvOk').onclick = async () => {
  if (gvBusy) return; const list = gvGroup().filter(editable); if (!list.length) return;
  const dirty = ED.on && ED.dirty, cam = ED.cam, mix = ED.mix, many = list.length > 1;
  gvBusy = true; $('gvImg').classList.add('busy'); $('gvCam').textContent = '저장하는 중…'; prog(many ? `스튜디오에 저장하는 중… 0/${list.length}` : '스튜디오에 저장하는 중…');
  let n = 0; const made = [];
  for (const s of list){ if (many) prog(`스튜디오에 저장하는 중… ${n+1}/${list.length}`);
    try{ const blob = dirty ? await renderFull(s, cam, mix, s===S.shots[gi] ? gvFull : null) : s.blob; if (!blob) continue;
      const cfg = dirty ? (cam==='raw' ? {...s.cfg, cam:'raw'} : edCfg(s, cam, mix)) : {...s.cfg};
      const id = Date.now()+'-'+Math.random().toString(36).slice(2,6), c = cfg.cam || shotCam(s) || 'raw';
      const it = {id, kind:'img', blob, src:s.src, cfg, url:URL.createObjectURL(blob), name:`film_${c}_${id.split('-')[0]}.jpg`, t:Date.now()};
      S.shots.unshift(it); dbPut(it); made.push(it); n++;
    }catch(e){}
  }
  gvBusy = false; $('gvImg').classList.remove('busy');
  if (!n){ prog('저장하지 못했어요', 'err'); gvSync(); return; }
  renderMy(); setThumb();
  if (many){ closeView(); if (SEL.on) selEnd(); prog(`${n}장을 스튜디오에 저장했어요`, 'ok'); }
  else { openView(S.shots.indexOf(made[0])); prog('스튜디오에 저장했어요', 'ok'); }
};
/* 다운로드: 지금 보이는 결과를 폰 사진첩 from제주 앨범에 저장(폰 앨범으로 가는 건 이것뿐) */
$('gvDown').onclick = async () => {
  if (gvBusy) return; const s0 = S.shots[gi]; if (!s0) return;
  const list = ED.on ? gvGroup().filter(editable) : [s0]; gvBusy = true; let n = 0, k = 0; const many = list.length > 1;
  prog(many ? `폰 앨범에 저장하는 중… 0/${list.length}` : '폰 앨범에 저장하는 중…');
  if (ED.dirty) $('gvImg').classList.add('busy');
  for (const s of list){ k++; if (many) prog(`폰 앨범에 저장하는 중… ${k}/${list.length}`);
    try{
      if (!ED.on || !ED.dirty){ if (await saveToPhone(s, true)) n++; continue; }
      const blob = await renderFull(s, ED.cam, ED.mix, s===s0 ? gvFull : null); if (!blob) continue;
      const it = {kind:'img', blob, url:URL.createObjectURL(blob), name:`film_${ED.cam}_${Date.now()}.jpg`};
      if (await saveToPhone(it, true)) n++; setTimeout(() => URL.revokeObjectURL(it.url), 4000);
    }catch(e){}
  }
  gvBusy = false; $('gvImg').classList.remove('busy');
  if (n) prog(APP ? `${n>1?`${n}장을 `:''}폰 앨범 from제주에 저장했어요` : `${n>1?`${n}장을 `:''}내려받았어요`, 'ok');
  else prog('저장하지 못했어요', 'err');
};
$('gvClose').onclick = closeView;
$('gvDel').onclick = () => { const n = ED.group && ED.group.length > 1 ? ED.group.length : 1;
  $('gvAskT').textContent = n > 1 ? `사진 ${n}장을 스튜디오에서 지울까요?` : '스튜디오에서 이 사진을 지울까요?'; $('gvAsk').hidden = false; haptic('light'); };
$('gvNo').onclick = () => { $('gvAsk').hidden = true; };
$('gvYes').onclick = () => { const ids = ED.group && ED.group.length > 1 ? ED.group : [S.shots[gi] && S.shots[gi].id]; let n = 0;
  for (let i = S.shots.length-1; i >= 0; i--){ const s = S.shots[i]; if (ids.includes(s.id)){ S.shots.splice(i,1); dbDel(s.id); URL.revokeObjectURL(s.url); n++; } }
  closeView(); if (SEL.on) selEnd(); else renderMy(); setThumb(); haptic('confirm'); toast(n > 1 ? `${n}장을 지웠어요` : '스튜디오에서 지웠어요'); };
function setThumb(){ const f = S.shots.find(s => s.kind==='img'); $('thumb').style.backgroundImage = f ? `url(${f.url})` : 'none'; }

function readFile(f, cb){ const im = new Image(); im.onload = () => { const k = Math.min(1, 3000/Math.max(im.width,im.height)), c = mk(Math.round(im.width*k), Math.round(im.height*k)); c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(im.src); cb(c); }; im.onerror = () => toast('사진을 열지 못했어요'); im.src = URL.createObjectURL(f); }

/* 버튼 */
$('tDate').onclick = () => { S.date = !S.date; syncShoot(); };
$('tCap').onclick = () => { S.cap = !S.cap; syncShoot(); };
$('bFlash').onclick = () => { S.flash = !S.flash; toast(S.flash?'플래시 켬':'플래시 끔'); syncShoot(); };
$('bExp').onclick = () => { const L = [0,.5,1,-1,-.5]; S.exp = L[(L.indexOf(S.exp)+1)%L.length]; toast('노출 '+(S.exp>0?'+':'')+S.exp); syncShoot(); };
$('bTimer').onclick = () => { const L = [0,3,10]; S.timer = L[(L.indexOf(S.timer)+1)%L.length]; toast(S.timer?`타이머 ${S.timer}초`:'타이머 끔'); syncShoot(); };
$('bFlip').onclick = () => { if (S.live){ S.facing = S.facing==='user'?'environment':'user'; const vf = $('vf'); vf.classList.add('sleep'); startCam().then(() => setTimeout(() => vf.classList.remove('sleep'), 150)); } else toast('카메라가 켜져야 바꿀 수 있어요'); };
$('bMore').onclick = () => $('more').classList.add('on');
const sw = (id, k, cb) => { $(id).onclick = () => { S[k] = !S[k]; haptic('tick'); savePref(); syncShoot(); cb && cb(); }; };
sw('oLeak','leak'); sw('oBorder','border'); sw('oBrk','brk'); sw('oAuto','auto'); sw('oLcd','lcd'); sw('oSnd','snd'); sw('oGeo','geo', () => { if (S.geo) geoFix(ok => { if (!ok){ toast('위치 권한을 허용해야 위치가 남아요'); } }); });
$('rMix').addEventListener('input', e => { S.mix = e.target.value/100; S.mixSet = true; savePref(); });
$('rGrain').addEventListener('input', e => { S.grainK = e.target.value/100; savePref(); });
$('yearSeg').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; S.year = b.dataset.y; savePref(); syncShoot(); });
$('capText').addEventListener('input', () => { fit(); savePref(); });
$('snowOk').onclick = () => $('snowG').classList.remove('on');
$('snowNo').onclick = () => { localStorage.setItem(SNOWG, '1'); $('snowG').classList.remove('on'); toast('다음부터 가이드를 띄우지 않아요'); };
document.querySelectorAll('.sheet').forEach(s => { s.addEventListener('click', e => { if (e.target===s) s.classList.remove('on'); });
  const gb = s.querySelector('.gb'); let y0 = null; gb.addEventListener('pointerdown', e => { y0 = e.clientY; gb.setPointerCapture(e.pointerId); });
  gb.addEventListener('pointerup', e => { if (y0!==null && e.clientY-y0>40 || Math.abs(e.clientY-(y0||0))<6) s.classList.remove('on'); y0 = null; }); });
let lastZ = 1;
$('zr').addEventListener('input', e => { S.zoom = +e.target.value; const step = Math.round(S.zoom*2)/2; if (step!==lastZ){ lastZ = step; haptic('tick'); } syncShoot(); });
$('modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); });
$('shut').onclick = shoot;
$('thumb').onclick = () => openDeck('my'); $('curcam').onclick = () => openDeck('cams'); $('toShoot').onclick = closeDeck;
$('nav').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; haptic('tick'); if (b.dataset.s==='shoot'){ closeDeck(); return; } if (b.dataset.s!==S.tab) setTab(b.dataset.s); });
/* 큰 제목이 스크롤하면 위 작은 제목으로 접힘 */
document.addEventListener('scroll', e => { const pg = e.target; if (!pg.classList || !pg.classList.contains('page')) return; const sc = pg.closest('.scr'); if (!sc) return;
  const y = pg.scrollTop, dy = y - (pg._y || 0); pg._y = y;
  if (y < 60 || dy < -6) sc.classList.remove('fabHide'); else if (dy > 8 && !SEL.on) sc.classList.add('fabHide');
  const on = y > 38; if (on && !sc.dataset.title){ const h = sc.querySelector('h2.t'); sc.dataset.title = h ? h.textContent.trim() : ''; }
  if (on !== sc.classList.contains('cl')){ if (on){ const h = sc.querySelector('h2.t'); if (h) sc.dataset.title = h.textContent.trim(); } sc.classList.toggle('cl', on); } }, true);
$('sDay').onclick = () => useSample('day'); $('sNight').onclick = () => useSample('night');
const toShootFile = e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; readFile(f, c => { S.userImg = true; S.img = c; $('sDay').classList.remove('on'); toast('옆으로 밀어 카메라를 바꿔 보세요'); }); };
$('fCam').onchange = toShootFile; $('fAlb').onchange = toShootFile;
$('dl').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openDetail(CAMS.findIndex(c => c.id===b.dataset.id)); });
$('cg').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; if (i===S.cam) return;
  heroFade(); pickCam(i); haptic('tick'); pSeed = Math.random()*100;
  document.querySelectorAll('#cg button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.i===i)); const c = C();
  $('pName').innerHTML = nameH(c); $('pSpec').textContent = c.sp; $('pDesc').textContent = c.desc; $('pBest').textContent = '어울리는 곳 · ' + c.best; renderPick(); });
$('pDay').onclick = () => { if (S.pScene==='day') return; heroFade(); S.pScene='day'; renderCams(); };
$('pNight').onclick = () => { if (S.pScene==='night') return; heroFade(); S.pScene='night'; renderCams(); };
$('pFile').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f, c => { heroFade(); S.pImg = c; S.pScene = 'mine'; renderCams(); }); };
const hold = v => () => { if (S.hold===v) return; S.hold = v; renderPick(); };
// 사진을 누르고 있는 동안 원본을 보여 줘요(손을 떼면 필터로 돌아가요).
const pc = $('pc');
pc.addEventListener('pointerdown', e => { if (e.button > 0) return; hold(true)(); });
['pointerup','pointerleave','pointercancel'].forEach(t => pc.addEventListener(t, hold(false)));
pc.addEventListener('contextmenu', e => e.preventDefault());
$('pMore').onclick = () => openDetail(S.cam);
$('dtGo').onclick = () => { pickCam(dtIdx); closeDetail(); closeDeck(); };
$('aFile').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; readFile(f, async c => { try{ await develop(c,c.width,c.height,1,false,'src'); haptic('confirm'); setTab('my'); openView(0); }catch(err){ toast('필터를 입히지 못했어요'); } }); };
/* 스튜디오 선택: 꾹 누르면 선택 모드, 손가락으로 쓸면 여러 장, 바로 지우기 */
function selSync(){
  const pick = SEL.on && SEL.ids.size > 0, cp = SEL.on && !!SEL.copy;
  $('my').classList.toggle('selecting', SEL.on); $('selTools').hidden = !SEL.on; $('selAct').hidden = !SEL.on || cp;
  $('addFab').hidden = pick || cp; $('fxFab').hidden = !pick || cp; $('pasteFab').hidden = !cp;
  const one = SEL.ids.size===1 ? S.shots.find(s => SEL.ids.has(s.id)) : null; $('copyFab').hidden = cp || !(one && edited(one));
  if (cp){ $('pasteFab').disabled = !SEL.ids.size; $('pasteFab').querySelector('span').textContent = SEL.ids.size ? `${SEL.ids.size}장에 편집 붙여넣기` : '편집 붙여넣기'; }
  $('myTitle').textContent = cp ? '붙여넣기' : SEL.on ? '선택' : '스튜디오';
  $('selAll').textContent = SEL.ids.size && SEL.ids.size===S.shots.length ? '전체 해제' : '전체 선택';
  $('selDel').disabled = !SEL.ids.size; $('selDel').querySelector('span').textContent = SEL.ids.size ? `${SEL.ids.size}장 지우기` : '지우기';
  $('selDown').disabled = !SEL.ids.size; $('selDown').querySelector('span').textContent = SEL.ids.size ? `${SEL.ids.size}장 폰 앨범에` : '폰 앨범에';
  $('myCount').textContent = selHint();
  document.querySelectorAll('#mg [data-id]').forEach(b => b.classList.toggle('sel', SEL.ids.has(b.dataset.id)));
}
function selHint(){ if (SEL.copy) return SEL.ids.size ? `${SEL.ids.size}장 선택 · ${SEL.copy.label}` : `${SEL.copy.label} 편집을 붙일 사진을 고르세요.`;
  return SEL.ids.size ? `${SEL.ids.size}장 선택` : '사진을 고르세요. 손가락으로 쓸면 여러 장이 골라져요.'; }
function selStart(){ SEL.on = true; SEL.ids.clear(); selSync(); }
function selEnd(){ SEL.on = false; SEL.ids.clear(); SEL.copy = null; $('selAsk').hidden = true; selSync(); renderMy(); }
function selSet(id, on){ if (!id) return; const had = SEL.ids.has(id); if (on && !had){ SEL.ids.add(id); haptic('tick'); } else if (!on && had){ SEL.ids.delete(id); haptic('tick'); } }
(() => { const g = $('mg'); let lp = 0, x0 = 0, y0 = 0, drag = null, moved = false, eatClick = false;
  const tileAt = (x,y) => { const el = document.elementFromPoint(x,y); return el && el.closest ? el.closest('#mg [data-id]') : null; };
  const begin = (t) => { drag = {mode: !SEL.ids.has(t.dataset.id), last: t.dataset.id}; selSet(t.dataset.id, drag.mode); selSync(); };
  g.addEventListener('pointerdown', e => { const t = e.target.closest('[data-id]'); if (!t) return; x0 = e.clientX; y0 = e.clientY; moved = false; eatClick = false; clearTimeout(lp);
    if (SEL.on){ begin(t); eatClick = true; return; }
    lp = setTimeout(() => { if (moved) return; selStart(); haptic('confirm'); begin(t); eatClick = true; }, 420); });
  g.addEventListener('pointermove', e => { if (Math.hypot(e.clientX-x0, e.clientY-y0) > 10) moved = true;
    if (!drag){ if (moved) clearTimeout(lp); return; }
    const t = tileAt(e.clientX, e.clientY); if (t && t.dataset.id!==drag.last){ drag.last = t.dataset.id; selSet(t.dataset.id, drag.mode); selSync(); }
    const pg = g.closest('.page'), r = pg.getBoundingClientRect(); if (e.clientY > r.bottom-70) pg.scrollTop += 14; else if (e.clientY < r.top+60) pg.scrollTop -= 14; });
  const end = () => { clearTimeout(lp); drag = null; };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  g.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, {passive:false});
  g.addEventListener('contextmenu', e => e.preventDefault());
  g.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; if (eatClick || SEL.on){ eatClick = false; return; } openView(+b.dataset.i); });
})();
$('selCancel').onclick = selEnd;
/* 사진을 고르면 + 자리에 필터 조정 버튼: 고른 사진을 필터 결과 화면으로 열기 */
/* 편집 복사: 편집한 사진 1장의 필터·강도·날짜·문구를 다른 사진에 붙여넣기(각 사진 원본에서 다시 뽑아서 겹치지 않음) */
$('copyFab').onclick = () => { const s = S.shots.find(x => SEL.ids.has(x.id)); if (!s || !edited(s)) return;
  const cam = shotCam(s), mix = s.cfg.mix==null ? 1 : s.cfg.mix, date = !!s.cfg.date, text = s.cfg.cap ? (s.cfg.capText||'') : '';
  SEL.copy = {cam, mix, date, text, st:{font:s.cfg.capFont||'pen', color:s.cfg.capColor||'auto', shadow:s.cfg.capShadow||'soft', pos:s.cfg.capPos||null}, from:s.id, label: camName(cam) + (cam!=='raw' && mix<.995 ? ` ${Math.round(mix*100)}` : '')};
  SEL.ids.clear(); haptic('confirm'); selSync(); toast('편집을 복사했어요. 붙일 사진을 고르세요'); };
$('pasteFab').onclick = async () => { const c = SEL.copy; if (!c || !SEL.ids.size || $('pasteFab').dataset.busy) return;
  const list = S.shots.filter(s => SEL.ids.has(s.id) && editable(s)), skip = SEL.ids.size - list.length;
  if (!list.length){ toast('고른 사진은 편집을 붙일 수 없어요'); return; }
  $('pasteFab').dataset.busy = 1; $('pasteFab').querySelector('span').textContent = '붙여넣는 중…'; let n = 0;
  for (const s of list){
    try{ const cfg = cfgFor(s, c.cam, c.mix, c.date, c.text, c.st), blob = c.cam==='raw' ? await renderFull(s, 'raw') : await renderCfg(s, cfg); if (!blob) continue;
      URL.revokeObjectURL(s.url); s.blob = blob; s.url = URL.createObjectURL(blob); s.cfg = c.cam==='raw' ? {...s.cfg, cam:'raw'} : cfg;
      s.name = `film_${c.cam}_${String(s.id).split('-')[0]}.jpg`; dbPut(s); n++;
    }catch(e){}
  }
  delete $('pasteFab').dataset.busy; haptic('confirm'); selEnd(); setThumb();
  toast(n ? `${n}장에 ${c.label} 편집을 붙였어요${skip?` (동영상·4컷 등 ${skip}장 빼고)`:''}` : '붙이지 못했어요'); };
$('fxFab').onclick = () => { const ids = S.shots.filter(s => SEL.ids.has(s.id) && editable(s)).map(s => s.id);
  if (!ids.length){ toast('고른 사진은 필터를 바꿀 수 없어요'); return; }
  if (ids.length < SEL.ids.size) toast(`동영상·4컷 등 ${SEL.ids.size-ids.length}장은 빼고 열어요`);
  haptic('light'); openView(S.shots.findIndex(s => s.id===ids[0]), ids); };
/* 스튜디오 + : 폰 사진첩에서 사진을 가져와 필터 없는 원본으로 담기(나중에 편집에서 필터·강도 입힘) */
function loadImg(f){ return new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u; }); }
async function importPhoto(f, i){
  const im = await loadImg(f), w = im.naturalWidth, h = im.naturalHeight, sb = await srcBlob(im, w, h); if (!sb.blob) throw 0;
  const ex = window.LOG_EXIF ? await window.LOG_EXIF(f) : {};
  const pg = window.__pickGeo && window.__pickGeo[i]; if (!ex.geo && pg) ex.geo = {lat:pg[0], lng:pg[1]}; /* 안드로이드가 파일에서 지운 위치를 앱이 원본에서 읽어 줘요 */
  const when = ex.when || f.lastModified || Date.now();
  const cfg = {cam:'raw', a:'src', zoom:1, capText:'', when, ...(ex.geo ? {geo:ex.geo} : {}), date:false, cap:false, leak:false, border:false, lcd:false, exp:0, mix:1, grainK:1, year:'now', flash:false};
  const id = Date.now()+'-'+Math.random().toString(36).slice(2,6);
  const it = {id, kind:'img', blob:sb.blob, src:sb.blob, cfg, url:URL.createObjectURL(sb.blob), name:`film_raw_${id.split('-')[0]}.jpg`, t:Date.now()};
  S.shots.unshift(it); dbPut(it); return it;
}
$('addFile').onchange = async e => {
  const fs = [...(e.target.files||[])].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)); e.target.value = ''; if (!fs.length) return;
  if (SEL.on) selEnd(); toast(fs.length>1 ? `${fs.length}장을 가져오는 중…` : '가져오는 중…');
  let n = 0, i = 0; for (const f of fs){ try{ await importPhoto(f, i); n++; }catch(err){} i++; } window.__pickGeo = null;
  renderMy(); setThumb(); haptic('confirm');
  if (!n){ toast('사진을 가져오지 못했어요'); return; }
  if (n===1) openView(0);
  else toast(`${n}장을 가져왔어요. 사진을 눌러 편집해 보세요.`);
};
$('gvLog').onclick = () => { const s = S.shots[gi]; if (!s || s.kind!=='img'){ toast('사진만 마이로그에 올릴 수 있어요'); return; }
  if (ED.on && ED.dirty){ toast('바꾼 필터는 저장 버튼으로 먼저 저장해 주세요'); return; }
  if (window.LOG) window.LOG.openWrite(s.id); };
$('selAll').onclick = () => { if (SEL.ids.size===S.shots.length) SEL.ids.clear(); else S.shots.forEach(s => SEL.ids.add(s.id)); selSync(); };
/* 고른 사진·동영상을 한 번에 폰 앨범(from제주)으로 */
$('selDown').onclick = async () => { const list = S.shots.filter(s => SEL.ids.has(s.id)); if (!list.length) return;
  $('selDown').disabled = true; let n = 0, k = 0; prog(`폰 앨범에 저장하는 중… 0/${list.length}`);
  for (const s of list){ k++; prog(`폰 앨범에 저장하는 중… ${k}/${list.length}`); try{ if (await saveToPhone(s, true)) n++; }catch(e){} await new Promise(r => setTimeout(r, 120)); }
  haptic('confirm'); prog(n===list.length ? `${n}장을 폰 앨범 from제주에 저장했어요` : `${list.length}장 중 ${n}장을 저장했어요`, n ? 'ok' : 'err'); selEnd(); };
$('selDel').onclick = () => { if (!SEL.ids.size) return; $('selAskT').textContent = `사진 ${SEL.ids.size}장을 스튜디오에서 지울까요?`; $('selAsk').hidden = false; haptic('light'); };
$('selNo').onclick = () => { $('selAsk').hidden = true; };
$('selYes').onclick = () => { const n = SEL.ids.size;
  for (let i = S.shots.length-1; i >= 0; i--){ const s = S.shots[i]; if (SEL.ids.has(s.id)){ S.shots.splice(i,1); dbDel(s.id); URL.revokeObjectURL(s.url); } }
  haptic('confirm'); selEnd(); setThumb(); toast(`${n}장을 지웠어요`); };
let sx = null;
$('vbox').addEventListener('pointerdown', e => { sx = e.clientX; });
$('vbox').addEventListener('pointerup', e => { if (sx===null || S.rec || S.busy) return; const dx = e.clientX-sx; sx = null; if (Math.abs(dx)<50) return; swapCam((S.cam+(dx<0?1:CAMS.length-1))%CAMS.length); });
new ResizeObserver(fit).observe($('vbox'));
addEventListener('resize', () => { if (S.deck && S.tab==='cams') renderPick(); });

/* 안드로이드 뒤로 가기 */
window.__appBack = () => {
  if ($('gv').classList.contains('on')){ if (!$('gvAsk').hidden) $('gvAsk').hidden = true; else if (!$('edStr').hidden) $('edStrOk').onclick(); else if (!$('edTxt').hidden) txtDone(ED.text); else closeView(); return true; }
  if ($('det').classList.contains('on')){ closeDetail(); return true; }
  if (document.querySelector('.sheet.on')){ closeSheets(); return true; }
  if (S.deck){ closeDeck(); return true; }
  return false;
};

/* 시작: 카메라 사진이 천천히 떠오른 뒤, 시작 화면이 녹아들며 뷰파인더가 흐림에서 또렷해짐 */
(async () => {
  const tS = Date.now();
  const pf = loadPref(); const ci = CAMS.findIndex(c => c.id===pf.cam);
  if (typeof pf.cap==='string') $('capText').value = pf.cap; if (FONTS.some(f => f.id===pf.capFont)) S.capFont = pf.capFont; if (CCOL.some(f => f.id===pf.capColor)) S.capColor = pf.capColor; if (CSHD.some(f => f.id===pf.capShadow)) S.capShadow = pf.capShadow; loadShutter(); fntRows();
  ['brk','auto','snd','geo'].forEach(k => { if (typeof pf[k]==='boolean') S[k] = pf[k]; });
  if (pf.geoV !== 2) S.geo = true; /* 2.26: 찍을 때 위치 담기를 기본으로 켜요 */
  if (pf.mixV===2){ if (typeof pf.mix==='number') S.mix = pf.mix; S.mixSet = !!pf.mixSet; } /* 예전 저장값(100%)은 한 번만 새 기본 70%로 */ if (typeof pf.grainK==='number') S.grainK = pf.grainK; if (['now','2003','1999'].includes(pf.year)) S.year = pf.year;
  pickCam(ci>=0?ci:0, true);
  $('curcam').innerHTML = camIco(C());
  if (!R1){ $('srcs').hidden = false; $('srcNote').textContent = '이 기기에선 필름 효과를 그릴 수 없어요. 크롬 최신 버전으로 열어 주세요.'; }
  refreshSample(); syncShoot();
  await Promise.race([startCam(), new Promise(r => setTimeout(r, 2800))]);
  await new Promise(r => setTimeout(r, Math.max(0, 1700-(Date.now()-tS))));
  const vf = $('vf'); vf.classList.add('wake'); $('splash').classList.add('out');
  setTimeout(() => vf.classList.remove('sleep'), 100); setTimeout(() => { vf.classList.remove('wake'); showTag(); }, 1500);
  Object.keys(window.PHOTO_SRC||{}).forEach(photo);
  const saved = await dbAll(); saved.sort((a,b) => b.t-a.t).forEach(s => { if (s.cfg && !s.cfg.a){ const oc = CAMS.find(o => o.id===s.cfg.cam); s.cfg.a = /^film_raw_/.test(s.name||'') || s.cfg.cam==='raw' ? 'src' : (oc ? oc.a : 'src'); } S.shots.push({...s,url:URL.createObjectURL(s.blob)}); }); setThumb();
})();
if ('serviceWorker' in navigator && location.protocol==='https:' && !location.hostname.includes('claude')) navigator.serviceWorker.register('sw.js').catch(() => {});
// 새 버전이 올라오면 앱을 다시 열거나 돌아왔을 때 저절로 새로 불러와요(촬영·녹화 중에는 건너뜀).
async function checkUpdate(){
  if (location.protocol!=='https:' || S.rec) return;
  try { const r = await fetch('version.json?t='+Date.now(), {cache:'no-store'}); if (!r.ok) return; const j = await r.json();
    if (j.v && j.v !== VERSION && sessionStorage.getItem('upd') !== j.v){ sessionStorage.setItem('upd', j.v); location.reload(); } } catch(e) {}
}
checkUpdate(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
/* 마이로그(log.js)에서 쓰는 것들 */
window.APPX = {$, S, APP, toast, haptic, prog, camName, shotCam, openDeck, setTab, dbPut, renderMy, setThumb, closeSheets};
/* 프로·별 모드(pro.js)에서 쓰는 것들 */
window.APPN = {$, S, vid, get stream(){ return stream; }, startCam, stopCam, wake, develop, flyToThumb, toast, click, haptic, countdown, blinkFx, pickCam, C, camIco, showTag, setMode};
}
