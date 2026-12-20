// 필름 색감(FILM)과 카메라 프리셋(CAMS), 카메라 그림(camSVG)
const FILM={
 warm:{bal:[1.06,1,.92],sat:.9,con:.14,lift:.04,gain:.97,sh:[0,.01,.02],hi:[.035,.012,-.02],grain:.05,gs:700,hal:.08},
 slide:{bal:[1,1,1.04],sat:1.42,con:.55,lift:0,gain:1,sh:[-.02,0,.04],hi:[.02,.01,0],grain:.03,gs:900,hal:0},
 gold:{bal:[1.08,1.02,.86],sat:1.15,con:.3,lift:.03,gain:.98,sh:[.02,0,-.02],hi:[.04,.02,-.03],grain:.07,gs:550,hal:.05},
 green:{bal:[.97,1.03,1],sat:1.05,con:.25,lift:.03,gain:.97,sh:[-.02,.03,.02],hi:[.01,0,-.01],grain:.07,gs:550,hal:.03},
 cine:{bal:[.92,1,1.1],sat:1.05,con:.35,lift:.02,gain:1,sh:[-.02,.01,.04],hi:[.03,0,-.02],grain:.06,gs:600,hal:.9},
 mono:{bw:1,mix:[.3,.6,.1],bal:[1,1,1],sat:1,con:.45,lift:.02,gain:1,sh:[0,0,0],hi:[0,0,0],grain:.11,gs:450,hal:0},
 sepia:{bw:1,mix:[.35,.55,.1],bal:[1,1,1],sat:1,con:.1,lift:.08,gain:.94,sh:[.03,.01,-.01],hi:[.04,.02,-.02],grain:.06,gs:650,hal:0},
 expired:{bal:[1.05,.95,1.03],sat:.75,con:-.1,lift:.12,gain:.92,sh:[.05,-.02,.06],hi:[.02,.05,-.03],grain:.13,gs:380,hal:.1},
 cool:{bal:[.95,1,1.07],sat:.92,con:.22,lift:.03,gain:1,sh:[-.01,0,.03],hi:[0,.01,.02],grain:.05,gs:650,hal:.05},
 pure:{bal:[1,1,1],sat:1,con:0,lift:0,gain:1,sh:[0,0,0],hi:[0,0,0],grain:0,gs:600,hal:0}
};
const CAMS=[
 {id:'tangerine',n:'귤빛 롤',sp:'warm 35mm',drop:'2026-12',mood:'늦은 오후 햇빛이 귤껍질처럼 번진다.',ic:['range','#c4673a','#dcd8d1'],f:'warm',a:2/3,vig:.3,flash:0,soft:.08,leak:.15,date:true,border:'none'},
 {id:'snow',n:'첫눈 똑딱이',sp:'cool point & shoot',drop:'2026-12',mood:'숨이 하얗게 보이는 아침의 색.',ic:['comp','#e9ecef','#b9c3cc'],f:'cool',a:2/3,vig:.3,flash:.25,soft:.12,leak:.1,date:true,border:'none'},
 {id:'neon',n:'네온 테이프',sp:'night tape 4:3',drop:'2026-12',mood:'되감기 하면 그 밤의 불빛이 다시 켜진다.',ic:['camc','#c9c9c6','#8f8f8c'],f:'cine',a:3/4,vig:.3,flash:0,soft:.2,leak:0,date:true,ds:'tape',border:'none',scan:1,grain:1.2},
 {id:'drawer',n:'서랍 속 필름',sp:'expired 35mm',drop:'2026-12',mood:'몇 해 묵은 필름이 제멋대로 색을 고른다.',ic:['slr','#6b4b3a','#c9c5be'],f:'expired',a:2/3,vig:.35,flash:0,soft:.1,leak:.3,date:false,border:'film'},
 {id:'instant',n:'즉석 사진관',sp:'instant square',drop:'2026-12',mood:'흰 테두리 아래 한 줄 적고 싶은 날.',ic:['inst','#f1ede4','#9cc7b4'],f:'warm',a:1,vig:.3,flash:.2,soft:.2,leak:0,date:false,border:'instant',fade:.05,sat:.9,cap:true},
 {id:'alley',n:'초록 골목',sp:'green 400',drop:'2026-12',mood:'90년대 골목 사진첩에서 꺼낸 색.',ic:['comp','#8f9290','#5b6b56'],f:'green',a:2/3,vig:.35,flash:.25,soft:.12,leak:.1,date:true,border:'none'},
 {id:'summer',n:'한여름 일회용',sp:'single-use 27 exp',drop:'2026-12',mood:'셔터를 누를 때마다 필름 감는 소리가 났다.',ic:['disp','#f2c21b','#2f5fa8'],f:'gold',a:2/3,vig:.55,flash:.35,soft:.38,leak:.45,date:true,border:'none',grain:1.3},
 {id:'sea',n:'바다 슬라이드',sp:'slide 50',drop:'2026-12',mood:'파란색이 제일 파랬던 날의 기억.',ic:['slr','#1f1f22','#d6d3cd'],f:'slide',a:2/3,vig:.2,flash:0,soft:.04,leak:0,date:false,border:'film'},
 {id:'toy',n:'장난감 상자',sp:'plastic lens 6x6',drop:'2026-12',mood:'어디가 찍힐지 모르는 게 재미다.',ic:['toy','#d2402f','#232323'],f:'expired',a:1,vig:.9,flash:.1,soft:.6,leak:.6,date:false,border:'none',grain:1.2},
 {id:'basalt',n:'돌담 흑백',sp:'mono 400',drop:'2026-12',mood:'현무암 구멍 사이로 바람이 지나간다.',ic:['range','#222224','#2e2e30'],f:'mono',a:2/3,vig:.35,flash:0,soft:.1,leak:0,date:false,border:'film'},
 {id:'grandma',n:'할머니 앨범',sp:'sepia box 6x6',drop:'2026-12',mood:'서랍 속 사진처럼 따뜻하게 바랜다.',ic:['box','#5a3e2b','#b8955a'],f:'sepia',a:1,vig:.5,flash:0,soft:.3,leak:0,date:false,border:'white'},
 {id:'pure',n:'맨눈',sp:'no filter',drop:'',mood:'필터 없이, 있는 그대로.',ic:['phone','#222','#444'],f:'pure',a:3/4,vig:0,flash:0,soft:0,leak:0,date:false,border:'none'}
];
const BP={film:{l:.12,r:.12,t:.05,b:.05},instant:{l:.06,r:.06,t:.06,b:.26},white:{l:.05,r:.05,t:.05,b:.05},none:{l:0,r:0,t:0,b:0}};

function lens(x,y,r){return `<circle cx="${x}" cy="${y}" r="${r+4}" fill="url(#gm)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#0e0e10"/><circle cx="${x}" cy="${y}" r="${r*.64}" fill="url(#gl)"/><circle cx="${x}" cy="${y}" r="${r*.64}" fill="none" stroke="#333" stroke-width="1"/><circle cx="${x-r*.28}" cy="${y-r*.3}" r="${r*.17}" fill="#fff" opacity=".6"/>`}
const DEFS=`<defs><linearGradient id="gm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f2ee"/><stop offset="1" stop-color="#7f7c77"/></linearGradient><radialGradient id="gl" cx=".4" cy=".35"><stop offset="0" stop-color="#6b7da3"/><stop offset=".55" stop-color="#1b2234"/><stop offset="1" stop-color="#04050a"/></radialGradient><linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient><pattern id="lt" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#000" opacity=".18"/><circle cx="3" cy="3" r=".7" fill="#fff" opacity=".08"/></pattern></defs>`;
function camSVG(ic){
 const t=ic[0],B=ic[1],T=ic[2];
 const sh=(x,y,w,h,r)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#gs)"/>`;
 const P={
  range:`<rect x="18" y="9" width="16" height="9" rx="2" fill="${T}"/><rect x="8" y="16" width="104" height="22" rx="6" fill="${T}"/><rect x="8" y="30" width="104" height="42" rx="5" fill="${B}"/><rect x="8" y="30" width="104" height="42" rx="5" fill="url(#lt)"/>${sh(8,16,104,56,6)}<rect x="74" y="20" width="12" height="8" rx="1.5" fill="#1c1c1c"/><rect x="92" y="20" width="12" height="8" rx="1.5" fill="#ece5c9"/>${lens(48,51,15)}`,
  slr:`<path d="M44 26 50 8h20l6 18z" fill="${T}"/><rect x="8" y="22" width="104" height="16" rx="5" fill="${T}"/><rect x="8" y="32" width="104" height="40" rx="5" fill="${B}"/><rect x="8" y="32" width="104" height="40" rx="5" fill="url(#lt)"/>${sh(8,22,104,50,5)}<rect x="16" y="15" width="14" height="8" rx="2" fill="${T}"/>${lens(60,52,17)}`,
  disp:`<rect x="6" y="18" width="108" height="54" rx="8" fill="${B}"/><rect x="6" y="18" width="108" height="13" rx="6" fill="${T}"/><rect x="6" y="56" width="34" height="16" rx="6" fill="#d8392b"/>${sh(6,18,108,54,8)}<rect x="84" y="36" width="22" height="12" rx="2" fill="#f4f4f4"/><rect x="66" y="38" width="10" height="8" rx="1" fill="#1c1c1c"/>${lens(40,50,11)}`,
  comp:`<rect x="6" y="22" width="108" height="48" rx="15" fill="${B}"/><rect x="6" y="22" width="40" height="48" rx="15" fill="${T}"/>${sh(6,22,108,48,15)}<rect x="56" y="30" width="16" height="8" rx="2" fill="#f4f4f4"/><rect x="18" y="31" width="10" height="7" rx="1" fill="#1c1c1c"/>${lens(84,47,13)}`,
  inst:`<rect x="22" y="6" width="76" height="72" rx="11" fill="${B}"/><rect x="22" y="6" width="76" height="22" rx="11" fill="${T}"/>${sh(22,6,76,72,11)}<rect x="74" y="12" width="17" height="9" rx="2" fill="#f7f7f7"/><rect x="30" y="12" width="10" height="8" rx="1" fill="#1c1c1c"/><rect x="34" y="70" width="52" height="3" rx="1.5" fill="#1c1c1c"/>${lens(60,46,16)}`,
  toy:`<rect x="16" y="12" width="88" height="64" rx="8" fill="${B}"/>${sh(16,12,88,64,8)}<rect x="22" y="16" width="14" height="10" rx="1" fill="#1c1c1c"/><circle cx="60" cy="46" r="26" fill="${T}"/>${lens(60,46,18)}`,
  camc:`<rect x="30" y="12" width="46" height="10" rx="4" fill="${T}"/><rect x="28" y="20" width="72" height="50" rx="7" fill="${B}"/>${sh(28,20,72,50,7)}<rect x="54" y="27" width="42" height="32" rx="3" fill="#1b1d22" stroke="${T}" stroke-width="3"/><rect x="58" y="31" width="34" height="24" rx="1" fill="#2c3340"/><rect x="2" y="32" width="32" height="28" rx="5" fill="${T}"/>${lens(16,46,11)}`,
  box:`<path d="M44 16q16-14 32 0" stroke="#2a1d12" stroke-width="5" fill="none"/><rect x="18" y="16" width="84" height="60" rx="3" fill="${B}"/><rect x="18" y="16" width="84" height="60" rx="3" fill="url(#lt)"/>${sh(18,16,84,60,3)}<rect x="43" y="31" width="34" height="34" rx="3" fill="${T}"/><rect x="24" y="22" width="10" height="8" fill="#1c1c1c"/>${lens(60,48,9)}`,
  phone:`<rect x="36" y="4" width="48" height="76" rx="10" fill="${B}"/>${sh(36,4,48,76,10)}<rect x="41" y="9" width="28" height="28" rx="8" fill="${T}"/><circle cx="49" cy="17" r="5" fill="#0e0e10" stroke="#666"/><circle cx="61" cy="17" r="5" fill="#0e0e10" stroke="#666"/><circle cx="55" cy="29" r="5" fill="#0e0e10" stroke="#666"/>`
 };
 return `<svg viewBox="0 0 120 84" aria-hidden="true">${DEFS}${P[t]}</svg>`;
}

