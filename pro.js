/* 그해, 제주 · 프로 모드 · 별 모드 · 밤 자동 (안드로이드 앱 2.33.0부터)
   웹 화면 카메라는 빛을 1/30초밖에 못 모아요. 셔터를 길게 열거나 여러 장을 겹칠 때는
   앱이 폰 카메라를 직접 잡고 찍은 뒤, 그 사진에 지금 고른 필름 느낌을 입혀요. */
(function(){
const A = window.JejuFilm, X = window.APPN;
const {$, S, vid, startCam, stopCam, wake, develop, flyToThumb, toast, click, haptic, countdown, blinkFx, pickCam, C, camIco, showTag, setMode} = X;
const HAS = !!(A && typeof A.nativeShot === 'function' && typeof A.camInfo === 'function');
const PK = 'filmcam-pro';
const P = Object.assign({iso:0, et:0, ev:0, focus:'af', wb:'auto', raw:false}, (() => { try{ return JSON.parse(localStorage.getItem(PK)) || {}; }catch(e){ return {}; } })());
const savePro = () => { try{ localStorage.setItem(PK, JSON.stringify(P)); }catch(e){} };
const NT = {info:null, busy:false, dark:false, darkN:0, off:false, last:null, st:false, t:0};
const sleep = ms => new Promise(r => setTimeout(r, ms));

function caps(){
  if (!HAS) return null;
  if (NT.info && NT.info.ok) return NT.info;
  try{ NT.info = JSON.parse(A.camInfo()); }catch(e){ NT.info = {ok:false}; }
  return NT.info.ok ? NT.info : null;
}

/* ── 다이얼에 놓을 값들 ── */
const fmtEt = s => s >= 1 ? `${+s.toFixed(s<10?1:0)}"` : `1/${Math.round(1/s)}`;
function lists(){
  const c = caps() || {etMin:1/8000, etMax:1/10, isoMin:100, isoMax:3200, minFocus:10, awb:[1,2,3,5,6,8], raw:false};
  const ets = [8000,4000,2000,1000,500,250,125,60,30,15,8,4,2].map(d => 1/d).concat([1,2,4,8,15,30]).filter(s => s >= c.etMin*0.98 && s <= c.etMax*1.02);
  const isos = [50,100,200,400,800,1600,3200,6400,12800].filter(v => v >= c.isoMin && v <= c.isoMax);
  const foc = [10,3,1,0.5,0.3,0.15].filter(m => c.minFocus > 0 && 1/m <= c.minFocus);
  const wbm = {3000:2, 4000:3, 5500:5, 6500:6, 7500:8};
  const wbs = Object.keys(wbm).filter(k => !c.awb || !c.awb.length || c.awb.includes(wbm[k]));
  return {
    iso: [{v:0, l:'A'}].concat(isos.map(v => ({v, l:String(v)}))),
    et: [{v:0, l:'A'}].concat(ets.map(v => ({v, l:fmtEt(v)}))),
    ev: [-2,-1.5,-1,-.5,0,.5,1,1.5,2].map(v => ({v, l:v>0?`+${v}`:String(v)})),
    focus: [{v:'af', l:'AF'}].concat(c.minFocus > 0 ? [{v:'inf', l:'∞'}] : []).concat(foc.map(m => ({v:String(m), l:m>=1?`${m}m`:`${Math.round(m*100)}cm`}))),
    wb: [{v:'auto', l:'AWB'}].concat(wbs.map(k => ({v:k, l:`${k}K`})))
  };
}
const NAMES = {iso:'ISO', et:'셔터', ev:'보정', focus:'초점', wb:'색온도'};
let dialK = null;

function drawVals(){
  const L = lists(), box = $('proV'); if (!box) return;
  box.innerHTML = ['iso','et','ev','focus','wb'].map(k => { const it = L[k].find(o => String(o.v)===String(P[k])) || L[k][0];
    return `<button data-k="${k}" aria-pressed="${dialK===k}"><small>${NAMES[k]}</small><b>${it.l}</b></button>`; }).join('');
  const c = caps();
  $('proRaw').hidden = !(S.mode==='pro' && c && c.raw); $('proRaw').setAttribute('aria-pressed', !!P.raw);
}
function openDial(k){
  if (dialK===k){ dialK = null; $('proR').hidden = true; drawVals(); return; }
  dialK = k; const L = lists()[k], tr = $('proTrack');
  tr.innerHTML = L.map((o,i) => `<button data-i="${i}">${o.l}</button>`).join('');
  $('proR').hidden = false; drawVals();
  const i = Math.max(0, L.findIndex(o => String(o.v)===String(P[k])));
  requestAnimationFrame(() => { const b = tr.children[i]; if (b) tr.scrollLeft = b.offsetLeft - tr.clientWidth/2 + b.offsetWidth/2; });
  haptic('tick');
}
let rT = 0, lastI = -1;
function onRuler(){
  const tr = $('proTrack'), mid = tr.scrollLeft + tr.clientWidth/2; let best = 0, bd = 1e9;
  [...tr.children].forEach((b,i) => { const d = Math.abs(b.offsetLeft + b.offsetWidth/2 - mid); if (d < bd){ bd = d; best = i; } });
  [...tr.children].forEach((b,i) => b.classList.toggle('on', i===best));
  if (best!==lastI){ lastI = best; haptic('tick'); }
  clearTimeout(rT); rT = setTimeout(() => { const L = lists()[dialK]; if (!L || !L[best]) return; P[dialK] = L[best].v; savePro(); drawVals(); previewPro(); }, 90);
}

/* 미리보기 화면도 고른 값에 가깝게 (웹 카메라가 받아 주는 만큼만) */
async function previewPro(){
  const t = X.stream && X.stream.getVideoTracks()[0]; if (!t || !t.getCapabilities) return;
  const c = t.getCapabilities(), pro = S.mode==='pro', star = starOn();
  const apply = async o => { try{ await t.applyConstraints({advanced:[o]}); }catch(e){} };
  // 노출: 셔터·ISO
  if (pro && (P.et || P.iso) && c.exposureTime && (c.exposureMode||[]).includes('manual')){
    const want = (P.et || 1/30) * (P.iso || 400), et = Math.min(c.exposureTime.max, Math.max(c.exposureTime.min, (P.et||1/30)*10000)), o = {exposureMode:'manual', exposureTime:et};
    if (c.iso) o.iso = Math.round(Math.min(c.iso.max, Math.max(c.iso.min, want / (et/10000))));
    await apply(o);
  } else if ((c.exposureMode||[]).includes('continuous')){
    const o = {exposureMode:'continuous'};
    if (c.exposureCompensation) o.exposureCompensation = Math.max(c.exposureCompensation.min, Math.min(c.exposureCompensation.max, pro ? P.ev : 0));
    await apply(o);
  }
  // 색온도
  if (c.whiteBalanceMode){
    if (pro && P.wb!=='auto' && c.whiteBalanceMode.includes('manual') && c.colorTemperature)
      await apply({whiteBalanceMode:'manual', colorTemperature:Math.min(c.colorTemperature.max, Math.max(c.colorTemperature.min, +P.wb))});
    else if (c.whiteBalanceMode.includes('continuous')) await apply({whiteBalanceMode:'continuous'});
  }
  // 초점: 무한대 또는 거리(m)
  if (c.focusMode){
    const f = star ? 'inf' : pro ? P.focus : 'af';
    if (f!=='af' && c.focusMode.includes('manual') && c.focusDistance){
      const d = f==='inf' ? c.focusDistance.max : Math.min(c.focusDistance.max, Math.max(c.focusDistance.min, +f));
      await apply({focusMode:'manual', focusDistance:d});
    } else if (c.focusMode.includes('continuous')) await apply({focusMode:'continuous'});
  }
}

/* ── 모드 바꾸기 ── */
const starOn = () => HAS && S.mode==='photo' && C().id==='starlight' && !!caps();
function sync(){
  const st = starOn(); if (st!==NT.st){ NT.st = st; previewPro(); }
  $('pro').hidden = S.mode!=='pro'; $('star').hidden = !st;
  document.querySelector('#shoot .zoom').hidden = S.mode==='pro' || st;
  $('shut').classList.toggle('star', st);
  if (st){ const c = caps(), et = Math.min(c.etMax, 8), n = Math.max(6, Math.min(et < .5 ? 96 : 48, Math.ceil(24/et)));
    $('starPlan').textContent = `찍는 데 약 ${Math.round(n*et + n*0.3 + 3)}초 걸려요`; }
  nightChip();
}
function enter(m){
  $('proRaw').hidden = true; dialK = null; $('proR').hidden = true;
  if (m==='pro' && S.facing==='user'){ S.facing = 'environment'; startCam().then(wake); }
  if (m==='pro') drawVals();
  sync();
  previewPro();
}

/* ── 어두우면 밤 촬영으로 ── */
const probe = document.createElement('canvas'); probe.width = probe.height = 24;
function lum(){
  try{ if (!S.live || !vid.videoWidth) return -1; const x = probe.getContext('2d', {willReadFrequently:true}); x.drawImage(vid, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data; let s = 0; for (let i=0; i<d.length; i+=4) s += .2126*d[i] + .7152*d[i+1] + .0722*d[i+2]; return s / (d.length/4); }catch(e){ return -1; }
}
function tickDark(){
  if (HAS && !S.deck) sync();
  if (!HAS || document.hidden || S.deck || NT.busy || S.mode!=='photo' || S.facing==='user'){ nightChip(); return; }
  const v = lum(); if (v < 0) return;
  if (v < 40) NT.darkN = Math.min(3, NT.darkN+1); else if (v > 62) NT.darkN = Math.max(0, NT.darkN-1);
  const d = NT.darkN >= 2 ? true : NT.darkN === 0 ? false : NT.dark;
  if (d!==NT.dark){ NT.dark = d; if (d) haptic('tick'); }
  nightChip();
}
function nightChip(){
  const ch = $('nightChip'); if (!ch) return;
  const on = HAS && S.mode==='photo' && NT.dark && !NT.off && !NT.busy && caps() && C().id!=='starlight';
  ch.hidden = !on && !(NT.last && S.mode==='photo' && NT.lastShow > Date.now());
  if (NT.last && NT.lastShow > Date.now()) ch.querySelector('span').textContent = `방금 ${fmtEt(NT.last.et)} · ISO ${NT.last.iso} · ${NT.last.frames}장 겹침 · 프로에서 고치기 ›`;
  else ch.querySelector('span').textContent = '어두워서 밤 촬영으로 찍어요';
}

/* ── 폰 카메라로 찍기 ── */
function want(){ if (!HAS || S.mode==='video' || S.mode==='cut') return null;
  if (S.mode==='pro') return 'pro';
  if (starOn() && S.facing!=='user') return 'star';
  if (S.mode==='photo' && NT.dark && !NT.off && S.facing!=='user' && caps()) return 'night';
  return null; }
async function shoot(mode){
  if (NT.busy) return; NT.busy = true; nightChip();
  const ov = $('natOv');
  try{ ov.style.backgroundImage = `url(${$('vf').toDataURL('image/jpeg', .5)})`; }catch(e){ ov.style.backgroundImage = ''; }
  $('natK').textContent = ''; $('natMsg').textContent = '폰을 움직이지 마세요'; $('natSub').textContent = mode==='star' ? '바위나 가방 위에 올려 두면 더 또렷해요' : '잠깐만 그대로 들고 있어 주세요';
  ring(0); ov.hidden = false; ov.classList.add('on');
  try{
    if (mode==='star') await countdown(Math.max(2, S.timer)); else if (S.timer) await countdown(S.timer);
    click(); haptic('confirm');
    stopCam(); await sleep(450);
    const q = {mode, et:P.et, iso:P.iso, ev:P.ev, focus:mode==='star' ? 'inf' : P.focus, wb:mode==='star' ? '4000' : P.wb, raw:!!P.raw};
    let deadline = Date.now() + 25000;
    const res = await new Promise(ok => {
      const iv = setInterval(() => { if (Date.now() > deadline){ clearInterval(iv); try{ A.nativeCancel(); }catch(e){} ok({ok:false, err:'timeout'}); } }, 500);
      window.__nat = m => {
        if (m.end){ clearInterval(iv); ok(m); return; }
        if (m.stage==='meter') $('natK').textContent = '밝기 재는 중';
        if (m.stage==='shoot'){ deadline = Date.now() + (m.n - m.k) * (m.et*1000 + 900) + 25000;
          $('natK').innerHTML = m.n > 1 ? `${m.k}<small> / ${m.n}장</small>` : fmtEt(m.et); ring(m.n ? m.k/m.n : 0);
          const left = Math.max(0, Math.round((m.n - m.k) * (m.et + .25))); $('natSub').textContent = m.n > 1 ? `남은 시간 약 ${left}초 · ${fmtEt(m.et)} · ISO ${m.iso}` : `${fmtEt(m.et)} · ISO ${m.iso}`; }
        if (m.stage==='develop'){ $('natMsg').textContent = '사진으로 만드는 중'; $('natSub').textContent = ''; ring(1); }
      };
      let started = false; try{ started = A.nativeShot(JSON.stringify(q)); }catch(e){}
      if (!started){ clearInterval(iv); ok({ok:false, err:'start'}); }
    });
    window.__nat = null;
    if (res.ok){
      const b64 = A.takeShot(res.id); if (!b64) throw new Error('empty');
      const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode();
      blinkFx();
      const r = await develop(img, img.naturalWidth, img.naturalHeight, S.zoom);
      NT.last = {et:res.et, iso:res.iso, frames:res.frames, mode}; NT.lastShow = Date.now() + 8000;
      ov.classList.remove('on'); ov.hidden = true;
      flyToThumb(r.url);
      if (res.raw) toast('RAW 원본은 앨범 from제주에 따로 저장했어요');
      else if (res.frames < res.asked) toast(`${res.asked}장 중 ${res.frames}장을 겹쳤어요`);
    } else {
      toast(res.err==='cancel' ? '찍기를 멈췄어요' : res.err==='busy' ? '카메라를 잡지 못했어요. 다시 눌러 주세요' : '찍지 못했어요. 다시 해 주세요');
    }
  }catch(e){ toast('사진을 만들지 못했어요'); }
  finally{
    window.__nat = null; ov.classList.remove('on'); ov.hidden = true; NT.busy = false;
    if (!S.deck){ await startCam(); wake(); previewPro(); }
    nightChip();
  }
}
function ring(f){ const c = $('natRing'); if (c) c.style.strokeDashoffset = String(415 * (1 - Math.max(0, Math.min(1, f)))); }

/* ── 연결 ── */
function init(){
  if (!HAS){ document.querySelectorAll('#modes [data-m="pro"]').forEach(b => b.remove()); return; }
  document.querySelectorAll('#modes [data-m="pro"]').forEach(b => b.hidden = false);
  $('proV').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) openDial(b.dataset.k); });
  $('proTrack').addEventListener('scroll', onRuler, {passive:true});
  $('proTrack').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const tr = $('proTrack'); tr.scrollTo({left:b.offsetLeft - tr.clientWidth/2 + b.offsetWidth/2, behavior:'smooth'}); });
  $('proAuto').onclick = () => { Object.assign(P, {iso:0, et:0, ev:0, focus:'af', wb:'auto'}); savePro(); dialK = null; $('proR').hidden = true; drawVals(); previewPro(); toast('모두 자동으로 되돌렸어요'); };
  $('proRaw').onclick = () => { P.raw = !P.raw; savePro(); drawVals(); toast(P.raw ? 'RAW 원본도 앨범 from제주에 함께 저장해요' : 'RAW 저장을 껐어요'); };
  $('natStop').onclick = () => { try{ A.nativeCancel(); }catch(e){} };
  $('nightChip').addEventListener('click', e => {
    if (e.target.closest('.x')){ NT.off = true; NT.last = null; nightChip(); toast('밤 촬영 자동을 껐어요. 프로 모드에서 직접 찍을 수 있어요'); return; }
    if (NT.last && NT.lastShow > Date.now()){ Object.assign(P, {et:NT.last.et, iso:NT.last.iso, ev:0}); savePro(); NT.last = null; setMode('pro'); toast('방금 값으로 프로 모드를 열었어요'); return; }
  });
  setInterval(tickDark, 1200);
}
window.NATIVE = {want, shoot, enter, sync, has:() => HAS, caps};
if (document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
