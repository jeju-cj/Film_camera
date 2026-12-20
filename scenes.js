// 카메라를 못 쓸 때 보여 줄 예시 장면(직접 그린 그림)
function mk(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function day(){
 const W=1200,H=1600,c=mk(W,H),x=c.getContext('2d'),R=rng(11);
 let g=x.createLinearGradient(0,0,0,H*.52);g.addColorStop(0,'#4f8fd0');g.addColorStop(.65,'#b9d4ea');g.addColorStop(1,'#f8d7ab');x.fillStyle=g;x.fillRect(0,0,W,H*.52);
 x.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<7;i++){const cx=R()*W,cy=H*(.08+R()*.25);for(let j=0;j<5;j++){x.beginPath();x.ellipse(cx+j*40-80,cy+R()*20,60+R()*50,22+R()*14,0,0,7);x.fill()}}
 const sx=W*.72,sy=H*.43;g=x.createRadialGradient(sx,sy,0,sx,sy,W*.4);g.addColorStop(0,'#fffef6');g.addColorStop(.07,'rgba(255,240,205,.95)');g.addColorStop(.3,'rgba(255,205,150,.35)');g.addColorStop(1,'rgba(255,200,150,0)');x.fillStyle=g;x.fillRect(0,0,W,H*.55);
 x.fillStyle='#7d8ea6';x.beginPath();x.moveTo(0,H*.5);x.quadraticCurveTo(W*.33,H*.35,W*.64,H*.48);x.lineTo(W,H*.505);x.lineTo(W,H*.52);x.lineTo(0,H*.52);x.fill();
 g=x.createLinearGradient(0,H*.5,0,H*.7);g.addColorStop(0,'#3a7eaa');g.addColorStop(1,'#16466e');x.fillStyle=g;x.fillRect(0,H*.505,W,H*.2);
 for(let i=0;i<90;i++){x.fillStyle=`rgba(255,240,210,${R()*.85})`;x.fillRect(sx-W*.18+R()*W*.36,H*.51+R()*H*.13,8+R()*W*.05,2+R()*3)}
 const lx=W*.86;x.fillStyle='#f4f1ea';x.beginPath();x.moveTo(lx-32,H*.64);x.lineTo(lx-20,H*.47);x.lineTo(lx+20,H*.47);x.lineTo(lx+32,H*.64);x.fill();
 x.fillStyle='#c8322b';x.fillRect(lx-26,H*.44,52,H*.035);x.beginPath();x.moveTo(lx-30,H*.44);x.lineTo(lx,H*.415);x.lineTo(lx+30,H*.44);x.fill();
 g=x.createLinearGradient(0,H*.63,0,H);g.addColorStop(0,'#6f9a3c');g.addColorStop(1,'#2f5a22');x.fillStyle=g;x.beginPath();x.moveTo(0,H*.66);x.quadraticCurveTo(W*.5,H*.61,W,H*.64);x.lineTo(W,H);x.lineTo(0,H);x.fill();
 for(let row=0;row<4;row++)for(let i=0;i<14;i++){const px=i*W/13-30+R()*30+row%2*40,py=H*(.76+row*.035)+R()*12;x.fillStyle=`hsl(25,6%,${14+R()*14}%)`;x.beginPath();x.ellipse(px,py,52+R()*20,30+R()*8,R()-.5,0,7);x.fill();x.fillStyle='rgba(0,0,0,.35)';for(let k=0;k<4;k++){x.beginPath();x.arc(px+R()*60-30,py+R()*30-15,3+R()*4,0,7);x.fill()}}
 x.fillStyle='#4a3424';x.fillRect(W*.17,H*.56,28,H*.16);
 for(let i=0;i<26;i++){x.fillStyle=`hsl(${110+R()*25},45%,${16+R()*14}%)`;x.beginPath();x.arc(W*.18+R()*W*.32-W*.16,H*.5+R()*H*.11,60+R()*50,0,7);x.fill()}
 for(let i=0;i<34;i++){const ox=W*.18+R()*W*.3-W*.15,oy=H*.47+R()*H*.15;x.fillStyle=`hsl(${26+R()*8},95%,${50+R()*8}%)`;x.beginPath();x.arc(ox,oy,15+R()*7,0,7);x.fill();x.fillStyle='rgba(255,255,255,.4)';x.beginPath();x.arc(ox-5,oy-5,4,0,7);x.fill()}
 x.fillStyle='#9c6b3a';x.beginPath();x.moveTo(W*.55,H*.86);x.lineTo(W*.95,H*.86);x.lineTo(W*.9,H*.98);x.lineTo(W*.6,H*.98);x.fill();
 for(let i=0;i<22;i++){const ox=W*.6+R()*W*.3,oy=H*.84-R()*H*.05;x.fillStyle=`hsl(${24+R()*10},95%,${48+R()*10}%)`;x.beginPath();x.arc(ox,oy,30+R()*8,0,7);x.fill();x.fillStyle='rgba(255,255,255,.35)';x.beginPath();x.arc(ox-9,oy-9,7,0,7);x.fill()}
 return c;
}
function night(){
 const W=1200,H=1600,c=mk(W,H),x=c.getContext('2d'),R=rng(5);
 let g=x.createLinearGradient(0,0,0,H*.6);g.addColorStop(0,'#070b1d');g.addColorStop(1,'#26285a');x.fillStyle=g;x.fillRect(0,0,W,H);
 [[0,.22,.28],[.26,.3,.2],[.44,.18,.25],[.67,.26,.18],[.83,.2,.3]].forEach(([bx,by,bw])=>{x.fillStyle='#0e0f1c';x.fillRect(bx*W,by*H,bw*W,H*.6);for(let i=0;i<60;i++){if(R()<.45){x.fillStyle=R()<.7?'#ffcf7a':'#c9e6ff';x.fillRect(bx*W+12+Math.floor(R()*bw*W/30)*30,by*H+20+Math.floor(R()*20)*26,14,16)}}});
 const neon=(t,X,Y,col,sz)=>{x.save();x.font=`700 ${sz}px sans-serif`;x.shadowColor=col;x.shadowBlur=40;x.fillStyle=col;x.fillText(t,X,Y);x.shadowBlur=12;x.fillStyle='#fff';x.globalAlpha=.85;x.fillText(t,X,Y);x.restore()};
 neon('OPEN',W*.08,H*.42,'#ff3fa4',110);neon('BAR',W*.62,H*.36,'#29e3ff',120);neon('24',W*.45,H*.5,'#ffd23a',90);
 g=x.createLinearGradient(0,H*.68,0,H);g.addColorStop(0,'#141322');g.addColorStop(1,'#05050a');x.fillStyle=g;x.fillRect(0,H*.68,W,H*.32);
 [[.15,.55,'#ffc36b'],[.5,.6,'#ffd9a0'],[.86,.55,'#ffc36b']].forEach(([lx,ly,col])=>{x.fillStyle='#222';x.fillRect(lx*W-5,ly*H,10,H*.15);const G=x.createRadialGradient(lx*W,ly*H,0,lx*W,ly*H,170);G.addColorStop(0,'#fffaf0');G.addColorStop(.12,col);G.addColorStop(1,'rgba(255,190,100,0)');x.fillStyle=G;x.fillRect(lx*W-170,ly*H-170,340,340);
  const Rf=x.createLinearGradient(0,H*.72,0,H);Rf.addColorStop(0,col);Rf.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=.35;x.fillStyle=Rf;x.fillRect(lx*W-18,H*.72,36,H*.28);x.globalAlpha=1});
 x.fillStyle='#3a0f14';x.fillRect(W*.3,H*.74,W*.4,H*.08);x.fillStyle='#1b1b24';x.fillRect(W*.34,H*.7,W*.3,H*.05);
 [.33,.67].forEach(px=>{x.save();x.shadowColor='#ff2d2d';x.shadowBlur=50;x.fillStyle='#ff2d2d';x.fillRect(px*W-30,H*.765,60,22);x.restore()});
 x.globalAlpha=.3;[['#ff3fa4',.15],['#29e3ff',.7],['#ffd23a',.5]].forEach(([col,px])=>{x.fillStyle=col;x.fillRect(px*W,H*.84,90,H*.16)});x.globalAlpha=1;
 return c;
}
const SAMPLES={};
const sample=k=>SAMPLES[k]||(SAMPLES[k]=k==='day'?day():night());
