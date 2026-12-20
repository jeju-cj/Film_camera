// 필름 카메라 앱 본체: 촬영, 드롭, 카메라 고르기, 내 사진
{
const VERSION = '1.0.0';
const $ = i => document.getElementById(i);
const APP = window.JejuFilm || null; // 안드로이드 앱 안에서만 있는 저장 기능
const S = {cam:0,date:true,cap:false,leak:true,border:false,brk:true,flash:false,exp:0,zoom:1,video:false,auto:true,
  facing:'environment',live:false,img:null,left:36,shots:[],busy:false,scr:'shoot',pScene:'day',pImg:null,rec:null};
const C = () => CAMS[S.cam];
const border = () => S.border ? (C().border === 'none' ? 'film' : C().border) : 'none';
$('ver').textContent = 'v' + VERSION;
if (APP) $('autoRow').hidden = false;

/* 설정 기억 */
const PREF = 'filmcam-pref';
function savePref(){ try{ localStorage.setItem(PREF, JSON.stringify({cam:CAMS[S.cam].id,cap:$('capText').value,brk:S.brk,auto:S.auto})) }catch(e){} }
function loadPref(){ try{ return JSON.parse(localStorage.getItem(PREF)||'{}') }catch(e){ return {} } }

/* 내 사진: 폰 안(IndexedDB)에 보관 */
let dbp = null;
function db(){ return dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('filmcam', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('shots', {keyPath:'id'});
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })); }
async function dbPut(it){ try{ const d = await db(); d.transaction('shots','readwrite').objectStore('shots').put({id:it.id,kind:it.kind,blob:it.blob,name:it.name,t:it.t}) }catch(e){} }
async function dbDel(id){ try{ const d = await db(); d.transaction('shots','readwrite').objectStore('shots').delete(id) }catch(e){} }
async function dbAll(){ try{ const d = await db(); return await new Promise(ok => { const q = d.transaction('shots').objectStore('shots').getAll(); q.onsuccess = () => ok(q.result||[]); q.onerror = () => ok([]); }) }catch(e){ return [] } }

/* 사진첩에 저장 */
function blobToDataUrl(b){ return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); }
async function saveToPhone(it, quiet){
  if (APP && APP.saveFile){ try{ APP.saveFile(await blobToDataUrl(it.blob), it.name, it.blob.type || (it.kind==='vid'?'video/webm':'image/jpeg'), !!quiet); return true }catch(e){ if(!quiet) toast('저장하지 못했어요'); return false } }
  const a = document.createElement('a'); a.href = it.url; a.download = it.name; document.body.appendChild(a); a.click(); a.remove(); return true;
}

let toastT;
function toast(t){ const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1100); }
const stamp = c => { const d = new Date(); if (c.ds === 'tape'){ const m = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][d.getMonth()]; let hh = d.getHours(); const ap = hh<12?'AM':'PM'; hh = hh%12||12; return `${ap} ${hh}:${String(d.getMinutes()).padStart(2,'0')}\n${m}.${d.getDate()} ${d.getFullYear()}`; }
  return `'${String(d.getFullYear()).slice(2)} ${String(d.getMonth()+1).padStart(2,' ')} ${String(d.getDate()).padStart(2,' ')}`; };
function useSample(k){ S.img = sample(k); $('sDay').classList.toggle('on', k==='day'); $('sNight').classList.toggle('on', k==='night'); }

/* 촬영 화면 배치 */
let VW = 0, VH = 0;
function fit(){
  const box = $('vbox'); if (!box.clientWidth) return;
  const bw = box.clientWidth, bh = box.clientHeight, c = C(), b = border(), p = BP[b];
  const w = Math.max(80, Math.min(bw/(1+p.l+p.r), bh/(1/c.a+p.t+p.b))), h = w/c.a;
  const fr = $('frame'); fr.className = b === 'none' ? '' : b;
  fr.style.padding = `${p.t*w}px ${p.r*w}px ${p.b*w}px ${p.l*w}px`;
  const vf = $('vf'); vf.style.width = w+'px'; vf.style.height = h+'px';
  const dpr = Math.min(2, devicePixelRatio||1), k = Math.min(dpr, 1400/Math.max(w,h)); VW = Math.round(w*k); VH = Math.round(h*k);
  [['--hw',.05],['--ho',.035],['--h1',.035],['--h2',.085],['--h3',.12]].forEach(([n,f]) => fr.style.setProperty(n, w*f+'px'));
  const brk = fr.querySelector('.brk'); brk.style.inset = `${p.t*w}px ${p.r*w}px ${p.b*w}px ${p.l*w}px`; brk.hidden = !S.brk;
  const st = $('stamp'); st.hidden = !S.date; st.className = c.ds==='tape'?'tp':'or'; st.textContent = stamp(c); st.style.fontSize = w*(c.ds==='tape'?.055:.065)+'px';
  if (c.ds==='tape'){ st.style.right=''; st.style.left=(p.l*w+w*.06)+'px'; st.style.bottom=(p.b*w+h*.06)+'px'; } else { st.style.left=''; st.style.right=(p.r*w+w*.06)+'px'; st.style.bottom=(p.b*w+h*.05)+'px'; }
  const cv = $('capv'); cv.hidden = !S.cap; cv.textContent = $('capText').value;
  if (b==='instant'){ Object.assign(cv.style,{color:'#2a2622',textShadow:'none',fontSize:w*.1+'px',left:'0',right:'0',textAlign:'center',bottom:(p.b*w*.32)+'px'}); }
  else { Object.assign(cv.style,{color:'#fff',textShadow:'0 1px 4px rgba(0,0,0,.8)',fontSize:w*.085+'px',left:(p.l*w+w*.06)+'px',right:'',textAlign:'left',bottom:(p.b*w+h*(c.ds==='tape'&&S.date?.17:.05))+'px'}); }
  const ed = $('edge'); ed.hidden = b!=='film'; ed.textContent = `${c.sp.toUpperCase()}  ▸ ${37-S.left}A`; ed.style.right = (w*.004)+'px'; ed.style.top = (h*.3)+'px';
  const vt = $('tDate').parentElement; vt.style.bottom = (p.b*w+10)+'px'; vt.style.right = (p.r*w+12)+'px';
}
function syncShoot(){
  const set = (id,v) => $(id).setAttribute('aria-pressed', v);
  set('tDate',S.date); set('tCap',S.cap); $('tDate').querySelector('b').textContent = S.date?'ON':'OFF'; $('tCap').querySelector('b').textContent = S.cap?'ON':'OFF';
  set('bFlash',S.flash); set('oLeak',S.leak); set('oBorder',S.border); set('oBrk',S.brk); set('oAuto',S.auto);
  const eb = $('expb'); eb.hidden = !S.exp; eb.textContent = (S.exp>0?'+':'')+S.exp;
  $('zl').textContent = (+S.zoom).toFixed(1).replace('.0','')+'x'; $('mm').textContent = Math.round(26*S.zoom)+'mm';
  $('curcam').innerHTML = camSVG(C().ic);
  fit();
}
function pickCam(i){ const c = CAMS[i]; S.cam = i; S.date = c.date; S.leak = c.leak>0; S.border = c.border!=='none'; S.cap = !!c.cap; savePref(); }

/* 카메라 켜기 */
const vid = $('vid'); let stream = null;
async function startCam(){
  try{
    if (!navigator.mediaDevices?.getUserMedia) throw 0;
    stream?.getTracks().forEach(t => t.stop());
    stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:S.facing,width:{ideal:1920},height:{ideal:1080}},audio:false});
    vid.srcObject = stream; await vid.play(); S.live = true; $('srcs').hidden = true;
  }catch(e){ S.live = false; $('srcs').hidden = false; if (!S.img) useSample('day'); }
}
async function torch(on){ try{ const t = stream?.getVideoTracks()[0]; if (t?.getCapabilities?.().torch) await t.applyConstraints({advanced:[{torch:on}]}); }catch(e){} }
document.addEventListener('visibilitychange', () => { if (document.hidden){ if (S.rec) stopRec(); stream?.getTracks().forEach(t => t.stop()); stream = null; S.live = false; } else if (S.scr==='shoot') startCam(); });

/* 그리기 */
let R1 = null, R2 = null, R3 = null;
try{ R1 = renderer($('vf')) }catch(e){ R1 = null }
try{ R3 = renderer($('pc')) }catch(e){ R3 = null }
function srcOf(){
  if (S.live && vid.readyState>=2 && vid.videoWidth) return {el:vid,w:vid.videoWidth,h:vid.videoHeight,force:true};
  if (S.img) return {el:S.img,w:S.img.width,h:S.img.height,force:false};
  return null;
}
let fc = 0;
function loop(t){
  requestAnimationFrame(loop);
  if (S.scr!=='shoot' || !R1 || !VW) return;
  fc++; if (fc%2 && !S.live && !S.rec) return;
  const s = srcOf(); if (!s) return;
  R1.draw(s.el,s.w,s.h,VW,VH,uni(C(),(t/97)%100,[.06+.04*Math.sin(t/3000),.35+.2*Math.sin(t/5200)],{flash:S.flash,exp:S.exp,leak:S.leak,mirror:S.live&&S.facing==='user'}),s.force,S.zoom);
}
requestAnimationFrame(loop);

/* 사진 만들기 */
function click(){ try{ const A = new (window.AudioContext||window.webkitAudioContext)(), n = A.createBufferSource(), b = A.createBuffer(1,A.sampleRate*.08,A.sampleRate), d = b.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = (Math.random()*2-1)*Math.pow(1-i/d.length,3); n.buffer = b; n.connect(A.destination); n.start(); }catch(e){} }
async function addShot(blob, kind, c){
  const id = Date.now()+'-'+Math.random().toString(36).slice(2,6);
  const it = {id,kind,blob,url:URL.createObjectURL(blob),name:`film_${c.id}_${id.split('-')[0]}.${kind==='vid'?(blob.type.includes('mp4')?'mp4':'webm'):'jpg'}`,t:Date.now()};
  S.shots.unshift(it); dbPut(it); setThumb();
  if (APP && S.auto) saveToPhone(it, true);
  return it;
}
async function develop(el, sw, sh, zoom){
  const c = C(), L = Math.min(2400, Math.max(sw,sh)), w = Math.round(c.a>=1?L:L*c.a), h = Math.round(w/c.a);
  R2 = R2 || renderer(document.createElement('canvas')); if (!R2) throw new Error('no gl');
  const u = uni(c,Math.random()*100,[Math.random()<.5?.04:.96,.2+Math.random()*.6],{flash:S.flash,exp:S.exp,leak:S.leak});
  if (S.leak) u.uLeak *= .7+Math.random()*.6;
  R2.draw(el,sw,sh,w,h,u,true,zoom);
  const b = border(), p = BP[b], W = Math.round(w*(1+p.l+p.r)), H = Math.round(h+w*(p.t+p.b)), o = mk(W,H), x = o.getContext('2d');
  if (b==='film'){ x.fillStyle='#0d0c0b'; x.fillRect(0,0,W,H); x.fillStyle='#cfc9bc'; const hw=w*.05, gap=w*.12;
    for (let y=w*.035; y<H; y+=gap) [w*.035, W-w*.035-hw].forEach(hx => { x.beginPath(); if (x.roundRect) x.roundRect(hx,y,hw,hw,hw*.2); else x.rect(hx,y,hw,hw); x.fill(); });
    x.save(); x.translate(W-w*.012,h*.3); x.rotate(Math.PI/2); x.fillStyle='#e0862e'; x.font=`600 ${Math.round(w*.03)}px "IBM Plex Sans KR",sans-serif`; x.fillText(`${c.sp.toUpperCase()}  ▸ ${37-S.left}A`,0,0); x.restore(); }
  if (b==='instant'||b==='white'){ x.fillStyle='#f3f0e8'; x.fillRect(0,0,W,H); }
  const ox = w*p.l, oy = w*p.t; x.drawImage(R2.cv,ox,oy,w,h);
  if (b==='instant'||b==='white'){ x.strokeStyle='rgba(0,0,0,.12)'; x.lineWidth=2; x.strokeRect(ox,oy,w,h); }
  if (S.date){ const tape = c.ds==='tape', fs = Math.round(w*(tape?.055:.065)); try{ await document.fonts.load(`${fs}px VT323`) }catch(e){}
    x.font=`${fs}px VT323,monospace`; x.fillStyle=tape?'#f4f4f4':'#ff9a3c'; x.shadowColor=tape?'rgba(255,255,255,.6)':'rgba(255,110,20,.9)'; x.shadowBlur=w*.01;
    const lines = stamp(c).split('\n');
    if (tape){ x.textAlign='left'; lines.forEach((ln,i) => x.fillText(ln,ox+w*.06,oy+h*.94-(lines.length-1-i)*fs*1.05)); } else { x.textAlign='right'; x.fillText(lines[0],ox+w*.94,oy+h*.95); }
    x.shadowBlur=0; }
  if (S.cap){ const t = $('capText').value; if (t){ const inB = b==='instant', fs = Math.round(w*(inB?.1:.085)); try{ await document.fonts.load(`${fs}px "Nanum Pen Script"`) }catch(e){}
    x.font=`${fs}px "Nanum Pen Script",cursive`;
    if (inB){ x.fillStyle='#2a2622'; x.textAlign='center'; x.fillText(t,W/2,H-p.b*w*.38); }
    else { x.fillStyle='#fff'; x.shadowColor='rgba(0,0,0,.8)'; x.shadowBlur=w*.01; x.textAlign='left'; x.fillText(t,ox+w*.06,oy+h*(c.ds==='tape'&&S.date?.8:.93)); x.shadowBlur=0; } } }
  const blob = await new Promise(r => o.toBlob(r,'image/jpeg',.92)); if (!blob) throw new Error('no blob');
  S.left = S.left>1 ? S.left-1 : 36;
  const it = await addShot(blob,'img',c);
  return {url:it.url, instant:b==='instant'};
}
async function shoot(){
  if (S.video) return S.rec ? stopRec() : startRec();
  if (S.busy) return; const s = srcOf(); if (!s) return; S.busy = true; click();
  if (S.flash && S.live){ await torch(true); await new Promise(r => setTimeout(r,250)); }
  const fl = $('flashfx'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  let el = s.el, sw = s.w, sh = s.h;
  if (el===vid){ const c = mk(sw,sh), x = c.getContext('2d'); if (S.facing==='user'){ x.translate(sw,0); x.scale(-1,1); } x.drawImage(vid,0,0); el = c; }
  if (S.flash && S.live) torch(false);
  try{ const r = await develop(el,sw,sh,S.zoom); const pr = $('print'); $('pimg').src = r.url; pr.classList.toggle('dev',r.instant); pr.style.display = 'flex';
    setTimeout(() => { pr.style.display='none'; S.busy=false; fit(); }, r.instant?3000:1300);
  }catch(e){ S.busy = false; toast('사진을 만들지 못했어요'); }
}

/* 동영상: 필름 효과가 입혀진 화면을 그대로 녹화 */
function startRec(){
  const cv = $('vf'); if (!cv.captureStream || !window.MediaRecorder){ toast('이 기기에선 동영상을 찍을 수 없어요'); return; }
  const type = ['video/mp4;codecs=avc1','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  let mr; try{ mr = new MediaRecorder(cv.captureStream(30), type?{mimeType:type,videoBitsPerSecond:6e6}:{}) }catch(e){ toast('동영상을 시작하지 못했어요'); return; }
  const parts = [], c = C(), t0 = Date.now();
  mr.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  mr.onstop = async () => { clearInterval(S.recT); $('rec').hidden = true; $('shut').classList.remove('rec');
    const blob = new Blob(parts,{type:(mr.mimeType||'video/webm').split(';')[0]}); if (blob.size) { await addShot(blob,'vid',c); toast('동영상을 담았어요'); } };
  mr.start(500); S.rec = mr; $('shut').classList.add('rec'); $('rec').hidden = false; $('recT').textContent = '0:00';
  S.recT = setInterval(() => { const s = Math.floor((Date.now()-t0)/1000); $('recT').textContent = `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; if (s>=60) stopRec(); }, 250);
}
function stopRec(){ const mr = S.rec; S.rec = null; try{ mr && mr.state!=='inactive' && mr.stop() }catch(e){} }

/* 화면 이동 */
function go(s){
  if (S.rec) stopRec();
  S.scr = s; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id===s));
  $('nav').classList.toggle('on', s!=='shoot');
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.s===s?'page':'false'));
  if (s==='shoot'){ syncShoot(); if (!stream) startCam(); }
  else { stream?.getTracks().forEach(t => t.stop()); stream = null; S.live = false; }
  if (s==='cams') renderCams(); if (s==='my') renderMy();
}
function renderDrop(){
  const by = {}; CAMS.filter(c => c.drop).forEach(c => (by[c.drop] = by[c.drop]||[]).push(c));
  $('dl').innerHTML = Object.keys(by).sort().reverse().map(k => { const [y,m] = k.split('-'); return `<div class="mon">${y}년 ${+m}월</div>`+by[k].map(c => `<button class="dr" data-id="${c.id}">${camSVG(c.ic)}<div><b>${c.n}</b><span>${c.mood}</span><em>자세히 보기 ›</em></div></button>`).join(''); }).join('');
}
let pSeed = Math.random()*100;
function renderPick(){
  const cv = $('pc'), c = C(), src = S.pScene==='mine'&&S.pImg ? S.pImg : sample(S.pScene==='night'?'night':'day');
  cv.style.aspectRatio = `${c.a}`;
  const w = Math.min(900, Math.round((cv.clientWidth||300)*Math.min(2,devicePixelRatio||1))), h = Math.round(w/c.a);
  if (R3) R3.draw(src,src.width,src.height,w,h,uni(c,pSeed,[.05,.35],{leak:c.leak>0}),true,1);
}
function renderCams(){
  const c = C();
  $('pMood').textContent = c.mood; $('pIcon').innerHTML = camSVG(c.ic); $('pName').textContent = c.n; $('pSpec').textContent = c.sp;
  $('cg').innerHTML = CAMS.map((o,i) => `<button data-i="${i}" aria-pressed="${i===S.cam}">${camSVG(o.ic)}<span>${o.n}</span></button>`).join('');
  const th = (id,k) => { const s = sample(k), t = mk(120,160); t.getContext('2d').drawImage(s,0,0,120,160); $(id).style.backgroundImage = `url(${t.toDataURL('image/jpeg',.8)})`; };
  if (!$('pDay').style.backgroundImage){ th('pDay','day'); th('pNight','night'); }
  $('pDay').setAttribute('aria-pressed', S.pScene==='day'); $('pNight').setAttribute('aria-pressed', S.pScene==='night');
  requestAnimationFrame(renderPick);
}
function setThumb(){ const f = S.shots.find(s => s.kind==='img'); $('thumb').style.backgroundImage = f ? `url(${f.url})` : 'none'; }
function renderMy(){
  $('mg').innerHTML = S.shots.length ? S.shots.map((s,i) => s.kind==='vid'
    ? `<button data-i="${i}" aria-label="동영상 ${i+1}" style="background:#111"><video src="${s.url}#t=0.1" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover;border-radius:6px"></video><span class="vd">동영상</span></button>`
    : `<button data-i="${i}" style="background-image:url(${s.url})" aria-label="찍은 사진 ${i+1}"></button>`).join('') : '<p>아직 찍은 사진이 없어요.</p>';
}
const bar = (k,v) => `<span>${k}</span><span class="bar"><i style="width:${Math.round(Math.max(.04,Math.min(1,v))*100)}%"></i></span>`;
let dtIdx = 0;
function openDetail(i){
  dtIdx = i; const c = CAMS[i], f = FILM[c.f];
  $('dtBody').innerHTML = `<h3>${c.n}</h3><div style="color:#aaa;font-family:monospace">${c.sp}</div>${camSVG(c.ic)}<p class="serif">${c.mood}</p>
  <div class="bars">${f.bw?'<span>색</span><span>흑백</span>':bar('따뜻함',(f.bal[0]-f.bal[2]+.2)/.45)+bar('채도',(f.sat*(c.sat||1)-.6)/.9)}${bar('대비',(f.con+.2)/.8)}${bar('입자',f.grain*(c.grain||1)/.14)}${bar('빛번짐',f.hal)}${bar('비네팅',c.vig)}${bar('흐린 가장자리',c.soft/.6)}${bar('빛샘',c.leak/.6)}</div>
  <div class="tags"><span>${c.a===1?'정사각':c.a===3/4?'3:4':'2:3'}</span><span>${{film:'필름 테두리',instant:'흰 테두리',white:'흰 여백',none:'테두리 없음'}[c.border]}</span><span>${c.date?(c.ds==='tape'?'테이프 시간 표시':'주황 날짜 각인'):'각인 없음'}</span>${c.scan?'<span>주사선</span>':''}${c.cap?'<span>사진 문구</span>':''}</div>`;
  $('detail').classList.add('on');
}

/* 크게 보기 */
let gi = 0;
function openView(i){
  gi = i; const s = S.shots[i]; if (!s) return;
  const img = $('gvImg'); let v = $('gvVid');
  if (s.kind==='vid'){ img.hidden = true; if (!v){ v = document.createElement('video'); v.id='gvVid'; v.controls=true; v.playsInline=true; img.after(v); } v.hidden=false; v.src = s.url; }
  else { if (v){ v.pause(); v.hidden = true; } img.hidden = false; img.src = s.url; }
  $('gvHint').textContent = APP ? '' : '저장을 누르면 폰의 다운로드 폴더에 받아져요.';
  $('gv').classList.add('on');
}
function closeView(){ const v = $('gvVid'); if (v) v.pause(); $('gv').classList.remove('on'); }
$('gvSave').addEventListener('click', async e => { e.preventDefault(); const s = S.shots[gi]; if (!s) return; if (await saveToPhone(s,false) && !APP) $('gvHint').textContent = '받았어요.'; });
$('gvClose').onclick = closeView;
$('gvDel').onclick = () => { const s = S.shots.splice(gi,1)[0]; if (s){ dbDel(s.id); URL.revokeObjectURL(s.url); } closeView(); renderMy(); setThumb(); };

function readFile(f, cb){ const im = new Image(); im.onload = () => { const k = Math.min(1, 3000/Math.max(im.width,im.height)), c = mk(Math.round(im.width*k), Math.round(im.height*k)); c.getContext('2d').drawImage(im,0,0,c.width,c.height); URL.revokeObjectURL(im.src); cb(c); }; im.onerror = () => toast('사진을 열지 못했어요'); im.src = URL.createObjectURL(f); }

/* 버튼 */
$('tDate').onclick = () => { S.date = !S.date; syncShoot(); };
$('tCap').onclick = () => { S.cap = !S.cap; syncShoot(); };
$('bFlash').onclick = () => { S.flash = !S.flash; toast(S.flash?'플래시 켬':'플래시 끔'); syncShoot(); };
$('bExp').onclick = () => { const L = [0,.5,1,-1,-.5]; S.exp = L[(L.indexOf(S.exp)+1)%L.length]; toast('노출 '+(S.exp>0?'+':'')+S.exp); syncShoot(); };
$('bFlip').onclick = () => { if (S.live){ S.facing = S.facing==='user'?'environment':'user'; startCam(); } else toast('카메라가 켜져야 바꿀 수 있어요'); };
$('bMore').onclick = () => $('more').classList.add('on');
$('oLeak').onclick = () => { S.leak = !S.leak; syncShoot(); };
$('oBorder').onclick = () => { S.border = !S.border; syncShoot(); };
$('oBrk').onclick = () => { S.brk = !S.brk; savePref(); syncShoot(); };
$('oAuto').onclick = () => { S.auto = !S.auto; savePref(); syncShoot(); };
$('capText').addEventListener('input', () => { fit(); savePref(); });
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target===s || e.target.closest('[data-close]')) s.classList.remove('on'); }));
$('zr').addEventListener('input', e => { S.zoom = +e.target.value; syncShoot(); });
function mode(v){ if (S.rec) stopRec(); S.video = v; $('mPhoto').setAttribute('aria-pressed',!v); $('mVideo').setAttribute('aria-pressed',v); toast(v?'동영상':'사진'); }
$('mPhoto').onclick = () => mode(false); $('mVideo').onclick = () => mode(true);
$('shut').onclick = shoot;
$('thumb').onclick = () => go('my'); $('curcam').onclick = () => go('cams'); $('toShoot').onclick = () => go('shoot');
$('nav').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) go(b.dataset.s); });
$('sDay').onclick = () => useSample('day'); $('sNight').onclick = () => useSample('night');
const toShootFile = e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; readFile(f, c => { S.img = c; $('sDay').classList.remove('on'); $('sNight').classList.remove('on'); toast('옆으로 밀어 카메라를 바꿔 보세요'); }); };
$('fCam').onchange = toShootFile; $('fAlb').onchange = toShootFile;
$('dl').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openDetail(CAMS.findIndex(c => c.id===b.dataset.id)); });
$('cg').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; pickCam(+b.dataset.i); pSeed = Math.random()*100; renderCams(); });
$('pDay').onclick = () => { S.pScene='day'; renderCams(); }; $('pNight').onclick = () => { S.pScene='night'; renderCams(); };
$('pFile').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) readFile(f, c => { S.pImg = c; S.pScene = 'mine'; renderCams(); }); };
$('pMore').onclick = () => openDetail(S.cam);
$('dtGo').onclick = () => { pickCam(dtIdx); $('detail').classList.remove('on'); go('shoot'); };
$('aFile').onchange = e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; readFile(f, async c => { try{ await develop(c,c.width,c.height,1); go('my'); openView(0); }catch(err){ toast('필터를 입히지 못했어요'); } }); };
$('mg').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) openView(+b.dataset.i); });
let sx = null;
$('vbox').addEventListener('pointerdown', e => { sx = e.clientX; });
$('vbox').addEventListener('pointerup', e => { if (sx===null || S.rec) return; const dx = e.clientX-sx; sx = null; if (Math.abs(dx)<50) return; pickCam((S.cam+(dx<0?1:CAMS.length-1))%CAMS.length); toast(C().n); syncShoot(); });
new ResizeObserver(fit).observe($('vbox'));
addEventListener('resize', () => { if (S.scr==='cams') renderPick(); });

/* 안드로이드 뒤로 가기 */
window.__appBack = () => {
  if ($('gv').classList.contains('on')){ closeView(); return true; }
  const open = document.querySelector('.sheet.on'); if (open){ open.classList.remove('on'); return true; }
  if (S.scr!=='shoot'){ go('shoot'); return true; }
  return false;
};

/* 시작 */
(async () => {
  const pf = loadPref(); const ci = CAMS.findIndex(c => c.id===pf.cam);
  if (typeof pf.cap==='string') $('capText').value = pf.cap;
  if (typeof pf.brk==='boolean') S.brk = pf.brk; if (typeof pf.auto==='boolean') S.auto = pf.auto;
  pickCam(ci>=0?ci:0);
  if (!R1){ $('srcs').hidden = false; $('srcNote').textContent = '이 기기에선 필름 효과를 그릴 수 없어요. 크롬 최신 버전으로 열어 주세요.'; }
  useSample('day'); renderDrop(); go('shoot');
  const saved = await dbAll(); saved.sort((a,b) => b.t-a.t).forEach(s => S.shots.push({...s,url:URL.createObjectURL(s.blob)})); setThumb();
})();
if ('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
