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
 digi:{bal:[1.06,1,1.03],sat:1.22,con:.32,lift:.02,gain:1.12,sh:[-.03,.02,.05],hi:[.05,.02,-.02],grain:.06,gs:480,hal:.12},
 flashn:{bal:[1.05,1,.97],sat:1.15,con:.45,lift:0,gain:1.15,sh:[-.02,0,.04],hi:[.05,.02,-.01],grain:.07,gs:480,hal:.15},
 insta16:{bal:[1.05,.97,1],sat:.9,con:-.06,lift:.07,gain:.97,sh:[.03,-.01,.04],hi:[.05,0,.02],grain:.03,gs:800,hal:.05},
 summerjp:{bal:[.95,1.02,1.02],sat:.85,con:-.08,lift:.08,gain:1.08,sh:[-.03,.04,.05],hi:[.02,.03,0],grain:.05,gs:600,hal:.1},
 mv:{bal:[1.04,1,1.03],sat:1.35,con:.3,lift:.02,gain:1.03,sh:[-.03,.02,.06],hi:[.05,.02,-.04],grain:.03,gs:800,hal:.05},
 dream:{bal:[1.03,.99,1.02],sat:.85,con:-.15,lift:.08,gain:1,sh:[.02,0,.05],hi:[.04,.02,.03],grain:.03,gs:700,hal:.2},
 vhs:{bal:[1.02,1,.96],sat:1.1,con:.2,lift:.06,gain:.95,sh:[0,.02,.04],hi:[.04,.02,0],grain:.08,gs:300,hal:.1},
 studio:{bw:1,mix:[.4,.5,.1],bal:[1,1,1],sat:1,con:.25,lift:.05,gain:1.08,sh:[0,0,0],hi:[0,0,0],grain:.04,gs:750,hal:0},
 blue:{bal:[.93,1,1.1],sat:.9,con:.18,lift:.05,gain:1,sh:[-.03,.01,.06],hi:[0,.02,.04],grain:.05,gs:600,hal:.05},
 wedding:{bal:[1.06,.98,.98],sat:.85,con:-.05,lift:.08,gain:.98,sh:[.04,0,.03],hi:[.05,.02,0],grain:.06,gs:520,hal:.15},
 classic:{bal:[1.02,1,.98],sat:1,con:.2,lift:.03,gain:1,sh:[0,.005,.01],hi:[.01,.005,0],grain:.06,gs:650,hal:.03},
 sepian:{bw:1,mix:[.35,.55,.1],bal:[1,1,1],sat:1,con:.38,lift:.03,gain:.95,sh:[.02,0,-.02],hi:[.08,.04,-.02],grain:.09,gs:480,hal:0},
 sunny:{bal:[1.07,1.03,.9],sat:1.15,con:.2,lift:.04,gain:1.08,sh:[.01,.01,-.01],hi:[.05,.03,-.04],grain:.05,gs:600,hal:.1},
 pure:{bal:[1,1,1],sat:1,con:0,lift:0,gain:1,sh:[0,0,0],hi:[0,0,0],grain:0,gs:600,hal:0}
};
const THEMES=['Y2K 디카','필름 감성','무드','흑백·세피아','기본'];
const CAMS=[
 {id:'print',tag:'photo print',theme:'필름 감성',n:'햇살 인화',sp:'컬러 필름 · 사진관 인화지',mood:'사진관에서 막 찾아온 인화지 한 장.',
  desc:'필름을 인화지에 뽑은 과정을 그대로 계산했어요. 색이 따뜻하고 진하게 차오르고, 피부는 자연스럽게 발그레해요. 그림자는 깊고 하이라이트는 부드럽게 눌려요.',best:'인물 · 일상 · 노을',
  ic:['range','#8a5a3c','#dcd8d1'],f:'warm',a:2/3,vig:.2,flash:0,soft:.06,leak:0,date:true,border:'none',
  look:{row:5,hal:[.85,.2,.003],vig:.12,grain:[.028,900,.1]},bars:{warm:.65,sat:.6,con:.6,grain:.45,glow:.2,vig:.2,flash:0}},
 {id:'pastel',tag:'airy scan',theme:'필름 감성',n:'맑은 파스텔',sp:'밝게 찍은 필름 · 스캔',mood:'한 칸 밝게 찍어 연하게 뽑은 오후.',
  desc:'필름을 밝게 찍고 스캐너로 읽은 느낌이에요. 검은 곳이 살짝 뜨고 색은 연하고 산뜻하게, 초록은 맑게 남아요. 차이는 은은해서 매일 쓰기 좋아요.',best:'산책 · 카페 · 여행',
  ic:['disp','#eef3f1','#a9c9e0'],f:'summerjp',a:2/3,vig:.05,flash:0,soft:.06,leak:0,date:true,border:'none',
  look:{row:6,glow:[.75,.08,.01],vig:.05,grain:[.022,1000,.05]},bars:{warm:.4,sat:.3,con:.2,grain:.35,glow:.3,vig:.05,flash:0}},
 {id:'cine',tag:'cinema night',night:1,theme:'무드',n:'영화관 밤',sp:'영화용 필름 · 붉은 빛 번짐',mood:'불빛마다 붉은 테두리가 번지는 영화 속 밤.',
  desc:'영화 촬영용 필름을 극장용 필름에 뽑은 과정을 계산했어요. 가로등과 간판 주변이 붉게 번지고, 밝은 곳에는 민트빛이 돌아요. 밤거리와 따뜻한 실내에서 가장 예뻐요.',best:'야경 · 실내 · 비 오는 밤',
  ic:['slr','#1f1f22','#c9443a'],f:'cine',a:2/3,vig:.3,flash:0,soft:.08,leak:0,date:false,border:'none',
  look:{row:7,hal:[.8,.35,.003],vig:.15,grain:[.03,800,.1]},bars:{warm:.5,sat:.5,con:.6,grain:.5,glow:.7,vig:.3,flash:0}},
 {id:'slide',tag:'vivid slide',theme:'필름 감성',n:'선명 슬라이드',sp:'슬라이드 필름 · 진한 색',mood:'영사기 불빛에 비춘 제주 바다.',
  desc:'인화 없이 필름 자체를 빛에 비춰 보는 슬라이드 필름이에요. 검정이 깊고 바다와 하늘, 꽃 색이 진하게 살아나요. 밝은 날 풍경에서 특히 좋아요.',best:'바다 · 하늘 · 풍경',
  ic:['slr','#e9e6df','#3b6ea5'],f:'slide',a:2/3,vig:.3,flash:0,soft:.04,leak:0,date:false,border:'none',
  look:{row:8,vig:.18,grain:[.015,1200,0]},bars:{warm:.35,sat:.85,con:.85,grain:.2,glow:0,vig:.35,flash:0}},
 {id:'digi03',tag:'ccd flash',night:1,theme:'Y2K 디카',n:'디카 2003',sp:'CCD 디카 · 바삭한 화질',mood:'엄마 디카 몰래 들고 간 수학여행 날.',
  desc:'밝고 살짝 차가운 색에 흰 부분은 시원하게 날아가고, 하늘과 초록은 진하게 나와요. 살짝 바삭한 화질과 어두운 곳의 자글자글함, 주황 날짜까지 그 시절 디카 그대로예요.',best:'친구 · 셀카 · 밤 모임',
  ic:['comp','#c9ccd1','#8d939b'],f:'digi',a:3/4,vig:.25,flash:.45,soft:.12,leak:0,date:true,border:'none',pix:520,lcd:'digi',
  look:{row:1,low:1,sharp:[1.2,1.2],vig:.06,grain:[.01,625,.25],cn:[.035,420]},bars:{warm:.25,sat:.75,con:.7,grain:.2,glow:0,vig:.1,flash:0}},
 {id:'flash',tag:'night flash',night:1,theme:'Y2K 디카',n:'밤 플래시',sp:'직광 플래시 · 진한 대비',mood:'어두운 데서 팡! 얼굴은 환하게, 배경은 까맣게.',
  desc:'플래시가 정면으로 터진 것처럼 사람은 밝게 뜨고 뒤는 어둡게 떨어져요. 식당, 파티, 밤 산책에서 찍으면 제일 잘 살아요.',best:'밤 · 파티 · 식당',
  ic:['comp','#1d1d20','#3a3a40'],f:'flashn',a:3/4,vig:.75,flash:.85,soft:.08,leak:0,date:true,border:'none',
  look:{row:2,flash:{amb:.42,pw:.75,tint:[.96,1,1.06]},hal:[.85,.3,.0025],vig:.25,sharp:[.25,1],grain:[.022,833,.1]},bars:{warm:.45,sat:.6,con:.85,grain:.35,glow:.35,vig:.45,flash:.9}},
 {id:'home',tag:'home tape',night:1,theme:'Y2K 디카',n:'홈비디오',sp:'캠코더 · REC 화면',mood:'가족 여행 비디오테이프를 다시 튼 느낌.',
  desc:'뭉개진 화질, 번지는 색, 가로줄 주사선에 REC 표시까지. 사진도 동영상도 캠코더 화면처럼 남아요.',best:'여행 · 일상 · 동영상',
  ic:['camc','#c9c9c6','#8f8f8c'],f:'vhs',a:3/4,vig:.3,flash:0,soft:.25,leak:0,date:true,ds:'tape',border:'none',scan:1,pix:300,grain:1.1,lcd:'rec'},
 {id:'feed16',tag:'pink feed',theme:'Y2K 디카',n:'2016 피드',sp:'정사각 · 핑크 톤',mood:'핑크빛 살짝, 대비는 순하게. 그 시절 피드 그대로.',
  desc:'검은 부분이 살짝 떠 있고 전체에 분홍빛이 돌아요. 정사각 사진이라 그때 SNS 피드처럼 보여요.',best:'카페 · 음식 · 셀카',
  ic:['phone','#f0e6e4','#d9b8b3'],f:'insta16',a:1,vig:.15,flash:0,soft:.05,leak:0,date:false,border:'none'},
 {id:'tangerine',tag:'warm portrait',theme:'필름 감성',n:'귤빛 필름',sp:'따뜻한 인물 필름 · 35mm',mood:'피부는 따뜻하게, 빛은 부드럽게.',
  desc:'햇빛이 귤빛으로 따뜻해지고 피부는 밝고 발그레하게 나와요. 검은 곳은 살짝 떠 있고 밝은 곳은 부드럽게 눌려서, 어디서 찍어도 실패가 적은 기본 필름이에요.',best:'인물 · 여행 · 노을',
  ic:['range','#c4673a','#dcd8d1'],f:'warm',a:2/3,vig:.3,flash:0,soft:.08,leak:.15,date:true,border:'none',
  look:{row:0,vig:.16,hal:[.82,.22,.003],grain:[.03,952,.08]},bars:{warm:.7,sat:.5,con:.35,grain:.45,glow:.25,vig:.25,flash:0}},
 {id:'summer',tag:'summer break',theme:'필름 감성',n:'여름방학',sp:'청량 필름 · 밝은 노출',mood:'하늘은 민트, 햇빛은 하얗게 날린 영화 속 여름.',
  desc:'밝게 찍혀 공기가 가볍고, 그늘은 민트빛으로 시원해요. 초록은 청록 쪽으로 차분해지고 바다는 맑게 남아요. 바다, 하늘, 초록이 많은 곳에서 특히 예뻐요.',best:'바다 · 하늘 · 여행',
  ic:['disp','#e7f2ee','#79c2b0'],f:'summerjp',a:2/3,vig:.1,flash:0,soft:.1,leak:.25,date:true,border:'none',
  look:{row:3,hal:[.8,.18,.003],glow:[.7,.12,.012],vig:.05,grain:[.026,1000,.08]},bars:{warm:.3,sat:.35,con:.15,grain:.4,glow:.4,vig:.05,flash:0}},
 {id:'once',tag:'single use',theme:'필름 감성',n:'일회용 27컷',sp:'일회용 카메라 · 빛샘',mood:'빛샘에 주황 날짜, 뭐가 찍혔을지 모르는 설렘.',
  desc:'가장자리가 흐리고 어둡고, 찍을 때마다 빛샘이 다르게 들어가요. 노란 햇살 톤에 입자가 굵게 보여요.',best:'여행 · 축제 · 친구',
  ic:['disp','#f2c21b','#2f5fa8'],f:'gold',a:2/3,vig:.55,flash:.35,soft:.38,leak:.45,date:true,border:'none',grain:1.3},
 {id:'instant',tag:'instant print',theme:'필름 감성',n:'즉석 인화',sp:'정사각 · 흰 테두리',mood:'흰 테두리 아래 손글씨 한 줄.',
  desc:'살짝 바랜 색의 정사각 사진에 흰 테두리가 붙어요. 찍으면 사진이 천천히 나타나고, 아래 여백에 한 줄을 적을 수 있어요.',best:'선물 · 기념일 · 다이어리',
  ic:['inst','#f1ede4','#9cc7b4'],f:'warm',a:1,vig:.3,flash:.2,soft:.2,leak:0,date:false,border:'instant',fade:.05,sat:.9,cap:true},
 {id:'mv',tag:'summer mv',theme:'무드',n:'뮤비 썸머',sp:'쨍한 색 · 청량 하늘',mood:'쨍한 하늘색과 오렌지, 아이돌 여름 뮤비 한 장면.',
  desc:'하늘은 더 파랗게, 피부와 노을은 오렌지로 살아나요. 색이 진해서 한 장만으로도 화면이 꽉 차요.',best:'여름 · 바다 · 야외',
  ic:['comp','#a9d4f2','#f2a65a'],f:'mv',a:3/4,vig:.2,flash:0,soft:.05,leak:.1,date:false,border:'none'},
 {id:'dream',tag:'soft glow',theme:'무드',n:'몽글몽글',sp:'빛 번짐 · 파스텔',mood:'빛이 몽글하게 번지고 색이 파스텔로 녹아요.',
  desc:'밝은 곳 주변으로 빛이 부드럽게 퍼지고, 가장자리가 흐려 꿈속처럼 보여요. 역광이나 창가 빛에서 잘 어울려요.',best:'역광 · 창가 · 꽃',
  ic:['toy','#f3c9d6','#ffffff'],f:'dream',a:3/4,vig:.2,flash:0,soft:.35,leak:.1,date:false,border:'none',bloom:.45},
 {id:'neon',tag:'neon cinema',night:1,theme:'무드',n:'네온 시네마',sp:'야경 필름 · 붉은 번짐',mood:'불빛 주위가 붉게 번지는 밤 영화의 한 장면.',
  desc:'푸르고 차가운 밤 톤에 간판과 가로등 주변만 붉게 번져요. 도시 야경, 네온사인 앞에서 찍어 보세요.',best:'야경 · 네온 · 도시',
  ic:['slr','#1f1f22','#d6d3cd'],f:'cine',a:2/3,vig:.3,flash:0,soft:.15,leak:0,date:false,border:'none'},
 {id:'studio',tag:'photo studio',theme:'흑백·세피아',n:'흑백 사진관',sp:'밝은 흑백 · 사진관 조명',mood:'사진관 조명 아래 선 것처럼, 밝고 부드러운 흑백.',
  desc:'밝은 쪽을 깨끗하게 띄운 흑백이라 얼굴이 맑게 나와요. 4컷 모드와 함께 쓰면 사진관에서 찍은 것 같아요.',best:'인물 · 4컷 · 커플',
  ic:['box','#2a2a2c','#b8b8b8'],f:'studio',a:3/4,vig:.25,flash:.2,soft:.1,leak:0,date:false,border:'white',
  look:{row:4,glow:[.72,.1,.01],vig:.12,grain:[.02,769,0]},bars:{bw:1,con:.55,grain:.3,glow:.25,vig:.2,flash:0}},
 {id:'classic',tag:'day classic',theme:'필름 감성',n:'산책 필름',sp:'자연스러운 35mm',mood:'특별할 것 없는 오후가 제일 오래 남는다.',
  desc:'색을 과하게 바꾸지 않고 필름 입자와 부드러운 대비만 더해요. 동네 산책, 카페, 출근길처럼 평범한 낮에 제일 잘 어울려요.',best:'산책 · 일상 · 낮',
  ic:['range','#2b2b2d','#d4d1cb'],f:'classic',a:2/3,vig:.2,flash:0,soft:.05,leak:.05,date:false,border:'none'},
 {id:'wedding',tag:"'95 album",theme:'필름 감성',n:'1995 웨딩앨범',sp:'부드러운 초점 · 바랜 색',mood:'앨범 비닐 너머로 보던 엄마 아빠의 그날.',
  desc:'가장자리가 뽀얗게 흐려지고 색이 살짝 바래요. 밝은 곳은 은은하게 번져서 오래된 결혼 앨범 사진처럼 보여요. 꽃, 드레스, 가족 모임에서 찍어 보세요.',best:'가족 · 꽃 · 기념일',
  ic:['range','#e8e3da','#bfb8ad'],f:'wedding',a:2/3,vig:.3,flash:.1,soft:.45,leak:0,date:true,border:'white',bloom:.35},
 {id:'blue',tag:'cool blue',theme:'무드',n:'새벽 블루',sp:'푸른 톤 · 맑은 공기',mood:'해 뜨기 전, 모든 게 파랗게 가라앉은 시간.',
  desc:'흰색은 더 하얗게, 그림자는 푸르게 내려앉아요. 이른 아침 바다, 흐린 날 도시, 겨울 산책길에서 찍어 보세요.',best:'겨울 · 흐린 날 · 새벽 바다',
  ic:['comp','#6b84a8','#c9cdd2'],f:'blue',a:3/4,vig:.2,flash:0,soft:.08,leak:0,date:false,border:'none'},
 {id:'sunny',tag:'sunny day',theme:'무드',n:'한낮 햇살',sp:'따뜻한 햇빛 · 밝은 노출',mood:'그림자까지 따뜻했던 한여름 오후.',
  desc:'햇빛이 노랗게 번지고 하늘은 하늘색으로 맑게 남아요. 밝은 낮 야외, 공원, 바닷가에서 찍으면 사진이 한층 환해져요.',best:'공원 · 바다 · 소풍',
  ic:['comp','#f4e3b5','#e0a84a'],f:'sunny',a:2/3,vig:.15,flash:0,soft:.06,leak:.2,date:true,border:'none'},
 {id:'sepian',tag:'sepia lamp',night:1,theme:'흑백·세피아',n:'세피아 밤',sp:'깊은 그림자 · 갈색 톤',mood:'스탠드 불빛 하나만 남기고 나머지는 어둠에 맡긴 밤.',
  desc:'어두운 곳은 깊게, 불빛 닿은 곳은 따뜻한 갈색으로 남는 세피아예요. 조명이 낮은 카페, 늦은 저녁 식탁, 스탠드를 켠 방에서 찍어 보세요.',best:'밤 · 실내 조명 · 인물',
  ic:['slr','#5b3e2c','#3a3a3c'],f:'sepian',a:3/4,vig:.55,flash:0,soft:.15,leak:0,date:false,border:'none',grain:1.1},
 {id:'pure',tag:'no filter',theme:'기본',n:'맨눈',sp:'필터 없음',mood:'필터 없이, 있는 그대로.',
  desc:'아무 효과 없이 찍어요. 나중에 필터 입히기로 다른 느낌을 골라도 돼요.',best:'기록 · 메모',
  ic:['phone','#222','#444'],f:'pure',a:3/4,vig:0,flash:0,soft:0,leak:0,date:false,border:'none'}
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

// 2.3: 새 색표로 다시 만든 5종만 보여 줘요. 나머지 카메라는 다시 만들 때까지 목록에서만 빼 둬요(설정값은 그대로 남김).
const ACTIVE=['print','pastel','cine','slide','digi03','flash','tangerine','summer','studio'];
for(let i=CAMS.length-1;i>=0;i--) if(!ACTIVE.includes(CAMS[i].id)) CAMS.splice(i,1);
CAMS.sort((a,b)=>ACTIVE.indexOf(a.id)-ACTIVE.indexOf(b.id));
