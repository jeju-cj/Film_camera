/* 백업과 계정: 스튜디오 사진(원본 + 필터 설정)을 클라우드에 백업하고,
   이메일 코드로 로그인해서 앱을 새로 깔아도 스튜디오와 마이로그 권한을 되찾아요. */
(() => {
const {$, S, toast, haptic, prog, dbPut, renderMy, setThumb} = window.APPX;
const X = window.LOGX;
if (!X || !X.hasCloud) return;
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const baseType = b => ((b && b.type) || 'image/jpeg').split(';')[0];
const ext = t => t==='video/mp4' ? 'mp4' : t==='video/webm' ? 'webm' : t==='image/png' ? 'png' : t==='image/webp' ? 'webp' : 'jpg';
const BK = {user:null, remote:null, busy:false};

async function me(){ const sb = await X.cloud(); const { data } = await sb.auth.getUser(); BK.user = data && data.user; return sb; }
const linked = () => !!(BK.user && BK.user.email);
async function remoteIds(sb){ const { data, error } = await sb.from('studio_backup').select('id'); if (error) throw error; BK.remote = new Set((data||[]).map(r => r.id)); return BK.remote; }

/* ── 화면 ── */
function build(){
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.id = 'bk';
  sh.innerHTML = `<div><div class="gb"><i></i></div><h3>백업과 계정</h3><div id="bkBody"><p class="lshNote">불러오는 중…</p></div></div>`;
  document.body.appendChild(sh);
  const b = document.createElement('button'); b.id = 'bkBtn'; b.className = 'lgJoin'; b.textContent = '백업';
  const head = document.querySelector('#my .myHead'); head.insertBefore(b, $('selTools'));
  const row = document.createElement('div'); row.className = 'grp';
  row.innerHTML = '<div class="row" id="bkRow" style="cursor:pointer"><span>백업과 계정<small style="display:block;color:var(--mute);font-size:12px;font-weight:400">스튜디오 사진과 마이로그를 지켜요</small></span><span style="color:var(--mute)">›</span></div>';
  const ver = document.querySelector('#more .ver'); ver.parentNode.insertBefore(row, ver);
}
async function open(){
  $('bk').classList.add('on'); haptic('light'); $('bkBody').innerHTML = '<p class="lshNote">불러오는 중…</p>';
  try{ const sb = await me(); await remoteIds(sb).catch(() => { BK.remote = null; }); draw(); }
  catch(e){ console.warn(e); $('bkBody').innerHTML = '<p class="lshNote">클라우드에 연결하지 못했어요. 인터넷을 확인하고 다시 열어 주세요.</p>'; }
}
function draw(){
  const shots = S.shots || [], n = shots.length, r = BK.remote;
  const done = r ? shots.filter(s => r.has(s.id)).length : 0, todo = n - done, onlyCloud = r ? [...r].filter(id => !shots.some(s => s.id===id)).length : 0;
  const acct = linked()
    ? `<div class="bkCard ok"><b>이메일 연결됨</b><span>${esc(BK.user.email)}</span><small>앱을 지우고 새로 깔아도 이 이메일로 돌아오면 스튜디오 백업과 마이로그 권한이 그대로예요. 비밀번호를 정해 두면 메일 없이 바로 돌아와요.</small><button class="bkLinkBtn" id="bkPw">비밀번호 정하기</button></div>`
    : `<div class="bkCard"><b>이메일이 아직 연결 안 됐어요</b><small>지금은 이 폰의 앱으로만 알아봐요. 앱을 지우면 마이로그 권한을 잃고 백업도 못 찾아요.</small><button class="lshBig" id="bkLink">이메일 연결하기</button></div>`;
  const back = `<button class="bkLinkBtn" id="bkLogin">새로 깐 앱이라면: 이메일로 돌아오기</button>`;
  const backup = `<div class="lshL">스튜디오 백업</div><div class="bkCard"><div class="bkNums"><div><b>${n}</b><small>이 폰의 스튜디오</small></div><div><b>${r ? done : '–'}</b><small>백업됨</small></div><div><b>${r ? onlyCloud : '–'}</b><small>백업에만 있음</small></div></div>
    <div class="lshRow"><button id="bkUp"${!linked()||!todo?' disabled':''}>${todo && r ? `${todo}장 백업하기` : '모두 백업됨'}</button><button id="bkDown"${!linked()||!onlyCloud?' disabled':''}>${onlyCloud?`${onlyCloud}장 불러오기`:'불러올 사진 없음'}</button></div>
    <small class="bkFoot">${linked() ? '원본과 필터 설정까지 백업해서, 불러온 뒤에도 필터를 다시 바꿀 수 있어요. 백업은 귤님 Supabase의 비공개 보관함에 있고 본인만 볼 수 있어요.' : '이메일을 먼저 연결하면 백업할 수 있어요.'}</small></div>`;
  $('bkBody').innerHTML = `<div class="lshL">계정</div>${acct}${linked()?'':back}${backup}`;
}

/* 메일 링크를 누르면 돌아올 곳: 안드로이드 앱이면 앱으로, 브라우저면 이 페이지로 */
const backTo = () => window.JejuFilm ? 'jejufilm://auth' : location.origin + location.pathname;
const waitNote = '메일의 "Confirm new email address"를 누른 뒤 앱으로 돌아와 확인을 눌러 주세요.';

/* ── 이메일 연결(익명 → 이메일 계정, 같은 사람 그대로) ── */
async function linkEmail(){
  const v = await X.ask('이메일 연결하기', [{k:'e', label:'이메일', ph:'링크를 받을 이메일', max:80}], '메일 받기'); if (!v || !v.e) return;
  const email = v.e.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast('이메일 주소를 확인해 주세요'); return; }
  try{ const sb = await me(); prog('메일을 보내는 중…'); const r = await sb.auth.updateUser({email}, {emailRedirectTo: location.origin + location.pathname}); if (r.error) throw r.error; prog('메일을 보냈어요', 'ok');
    for (let i=0;i<6;i++){
      const c = await X.ask('메일을 확인해 주세요', [{k:'c', label:waitNote, ph:'코드 (없으면 비워 두기)', max:10}], '확인'); if (!c) return;
      const code = (c.c||'').trim();
      if (code){ const vr = await sb.auth.verifyOtp({email, token:code, type:'email_change'}); if (vr.error){ toast('코드가 맞지 않아요'); continue; } }
      await sb.auth.refreshSession().catch(() => {}); await me();
      if (BK.user && BK.user.email === email){ haptic('confirm'); prog('이메일을 연결했어요', 'ok'); await open(); return; }
      toast('아직 확인되지 않았어요. 메일의 링크를 먼저 눌러 주세요');
    }
  }catch(e){ console.warn(e); prog(errText(e, '이메일을 연결하지 못했어요'), 'err'); }
}
/* ── 새로 깐 앱에서 돌아오기: 비밀번호를 정해 뒀으면 바로, 아니면 메일 링크로 ── */
async function login(){
  const v = await X.ask('이메일로 돌아오기', [{k:'e', label:'예전에 연결한 이메일', ph:'이메일', max:80}, {k:'p', label:'비밀번호 (정해 뒀다면, 없으면 비워 두면 메일이 가요)', ph:'비밀번호', max:72, pw:true}], '돌아오기'); if (!v || !v.e) return;
  const email = v.e.trim().toLowerCase();
  try{ const sb = await me();
    if (v.p){ prog('연결하는 중…'); const r = await sb.auth.signInWithPassword({email, password:v.p}); if (r.error) throw r.error;
      haptic('confirm'); prog('다시 연결했어요', 'ok'); X.refresh(); await open(); return; }
    prog('메일을 보내는 중…'); const r = await sb.auth.signInWithOtp({email, options:{shouldCreateUser:false, emailRedirectTo: backTo()}}); if (r.error) throw r.error; prog('메일을 보냈어요', 'ok');
    const c = await X.ask('메일을 확인해 주세요', [{k:'c', label:'메일의 Sign in을 누르면 앱으로 돌아와 바로 연결돼요. 숫자 코드가 왔다면 여기에 넣어요.', ph:'코드 (없으면 닫기)', max:10}], '확인');
    const code = c && (c.c||'').trim(); if (!code) return;
    const vr = await sb.auth.verifyOtp({email, token:code, type:'email'});
    if (!vr.error){ haptic('confirm'); prog('다시 연결했어요', 'ok'); X.refresh(); await open(); return; }
    toast('코드가 맞지 않아요');
  }catch(e){ console.warn(e); prog(/invalid login|credentials/i.test(e && e.message || '') ? '이메일이나 비밀번호가 맞지 않아요' : errText(e, '돌아오지 못했어요'), 'err'); }
}
/* ── 비밀번호 정하기: 다음에 앱을 새로 깔 때 메일 없이 돌아올 수 있어요 ── */
async function setPw(){
  const v = await X.ask('비밀번호 정하기', [{k:'p', label:'8자 이상, 다음에 앱을 새로 깔 때 이메일과 같이 넣어요', ph:'새 비밀번호', max:72, pw:true}, {k:'q', label:'한 번 더', ph:'새 비밀번호 확인', max:72, pw:true}], '정하기'); if (!v || !v.p) return;
  if (v.p.length < 8){ toast('8자 이상으로 정해 주세요'); return; } if (v.p !== v.q){ toast('두 번 넣은 비밀번호가 달라요'); return; }
  try{ const sb = await me(); const r = await sb.auth.updateUser({password:v.p}); if (r.error) throw r.error; haptic('confirm'); prog('비밀번호를 정했어요', 'ok'); }
  catch(e){ console.warn(e); prog(/weak|short|least/i.test(e && e.message || '') ? '더 길거나 어려운 비밀번호로 해 주세요' : '비밀번호를 정하지 못했어요', 'err'); }
}
/* 메일 링크로 돌아왔을 때 (주소 뒤에 로그인 정보가 붙어 와요) */
async function fromLink(){
  const h = location.hash.slice(1); if (!/access_token=|error_description=/.test(h)) return;
  const q = new URLSearchParams(h); history.replaceState(null, '', location.pathname + location.search);
  if (!$('lgAsk').hidden && $('lgAskNo').onclick) $('lgAskNo').click(); /* 기다리던 메일 확인 창은 닫기 */
  if (q.get('error_description')){ prog('링크가 만료됐거나 이미 쓴 링크예요. 다시 받아 주세요', 'err'); return; }
  try{ const sb = await X.cloud(); const r = await sb.auth.setSession({access_token:q.get('access_token'), refresh_token:q.get('refresh_token')}); if (r.error) throw r.error;
    await me(); haptic('confirm'); prog(BK.user && BK.user.email ? '이메일로 연결했어요' : '다시 연결했어요', 'ok'); X.refresh();
    setTimeout(() => { window.APPX.openDeck('my'); setTimeout(open, 500); }, 1600);
  }catch(e){ console.warn(e); prog('연결하지 못했어요. 다시 해 주세요', 'err'); }
}
function errText(e, fb){ const m = String((e && (e.message || e.msg)) || '');
  if (/rate|seconds|too many/i.test(m)) return '잠시 뒤에 다시 해 주세요 (메일은 자주 못 보내요)';
  if (/signups not allowed|not found|Invalid login/i.test(m)) return '그 이메일로 연결된 계정이 없어요';
  if (/already|registered|exists/i.test(m)) return '이미 다른 계정에 연결된 이메일이에요. 돌아오기로 들어가 주세요';
  return fb; }

/* ── 백업 ── */
async function up(){
  if (BK.busy) return; BK.busy = true;
  try{ const sb = await me(); const uid = BK.user.id; const r = await remoteIds(sb);
    const list = (S.shots||[]).filter(s => !r.has(s.id)); let k = 0, ok = 0;
    for (const s of list){ k++; prog(`백업하는 중… ${k}/${list.length}`);
      try{ const t = baseType(s.blob), bp = `${uid}/${s.id}-r.${ext(t)}`;
        await put(sb, bp, s.blob, t);
        let sp = null; if (s.src && s.src !== s.blob){ const st = baseType(s.src); sp = `${uid}/${s.id}-s.${ext(st)}`; await put(sb, sp, s.src, st); } else if (s.src) sp = bp;
        const q = await sb.from('studio_backup').insert({id:s.id, kind:s.kind==='vid'?'vid':'img', name:s.name||'', t:s.t||Date.now(), cfg:s.cfg||null, strip:!!s.strip, blob_path:bp, src_path:sp, mime:t});
        if (q.error && !/duplicate/i.test(q.error.message||'')) throw q.error; ok++; r.add(s.id);
      }catch(e){ console.warn(e); }
    }
    haptic('confirm'); prog(ok===list.length ? `${ok}장을 백업했어요` : `${list.length}장 중 ${ok}장을 백업했어요`, ok ? 'ok' : 'err');
  }catch(e){ console.warn(e); prog('백업하지 못했어요', 'err'); }
  BK.busy = false; draw();
}
async function put(sb, path, blob, type){ const r = await sb.storage.from('studio').upload(path, blob, {contentType:type, upsert:false});
  if (r.error && !/exists|duplicate/i.test(r.error.message||'')) throw r.error; }
/* ── 불러오기 ── */
async function down(){
  if (BK.busy) return; BK.busy = true;
  try{ const sb = await me(); const { data, error } = await sb.from('studio_backup').select('*'); if (error) throw error;
    const have = new Set((S.shots||[]).map(s => s.id)); const list = (data||[]).filter(r => !have.has(r.id)); let k = 0, ok = 0;
    for (const r of list){ k++; prog(`불러오는 중… ${k}/${list.length}`);
      try{ const b = await get(sb, r.blob_path); if (!b) continue;
        const src = r.src_path ? (r.src_path===r.blob_path ? b : await get(sb, r.src_path)) : null;
        const it = {id:r.id, kind:r.kind, blob:b, src:src||null, cfg:r.cfg||null, strip:!!r.strip, name:r.name||`film_raw_${r.id}.jpg`, t:Number(r.t)||Date.now(), url:URL.createObjectURL(b)};
        S.shots.push(it); dbPut(it); ok++;
      }catch(e){ console.warn(e); }
    }
    S.shots.sort((a,b) => (b.t||0)-(a.t||0)); renderMy(); setThumb(); haptic('confirm');
    prog(ok===list.length ? `${ok}장을 스튜디오로 불러왔어요` : `${list.length}장 중 ${ok}장을 불러왔어요`, ok ? 'ok' : 'err');
  }catch(e){ console.warn(e); prog('불러오지 못했어요', 'err'); }
  BK.busy = false; await remoteIds(await X.cloud()).catch(() => {}); draw();
}
async function get(sb, path){ if (!path) return null; const r = await sb.storage.from('studio').download(path); if (r.error) throw r.error; return r.data; }

build();
$('bkBtn').onclick = open; $('bkRow').onclick = () => { document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')); open(); };
$('bk').addEventListener('click', e => {
  if (e.target === $('bk')){ $('bk').classList.remove('on'); return; }
  const id = e.target.closest('button') && e.target.closest('button').id;
  if (id==='bkLink') linkEmail(); else if (id==='bkLogin') login(); else if (id==='bkPw') setPw(); else if (id==='bkUp') up(); else if (id==='bkDown') down();
});
const prevBack = window.__appBack;
fromLink();
window.addEventListener('hashchange', fromLink); /* 앱이 켜진 채로 링크가 오면 주소 뒤(#)만 바뀌어요 */
window.__appBack = () => { if ($('bk').classList.contains('on') && $('lgAsk').hidden){ $('bk').classList.remove('on'); return true; } return prevBack ? prevBack() : false; };
})();
