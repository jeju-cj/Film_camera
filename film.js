// WebGL 필름 효과: 색감·입자·빛번짐·비네팅·빛샘·주사선
// 2.3부터: 카메라마다 미리 구운 색표(LUT)로 색을 입히고, 플래시·번짐·입자는 실제 빛의 세기(선형) 기준으로 계산
const VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 v;
uniform sampler2D uTex;uniform vec4 uCrop;uniform float uMirror,uAspect,uSeed,uExp,uScan,uPix,uBloom,uMix;
uniform vec3 uBal,uSh,uHi,uBWMix,uLeakCol;
uniform float uNew,uLutRow,uLutRows,uVig2,uLow,uFlOn,uSoft2,uToe;uniform vec3 uBlk;uniform sampler2D uLut;uniform vec2 uRes,uSharp,uCN;uniform vec3 uHalN,uGlow,uFl,uFlT,uGr;uniform float uSat,uCon,uLift,uGain,uGrain,uGSize,uHal,uBW,uVig,uFlash,uSoft,uLeak;uniform vec2 uLeakPos;
float h(vec2 p){vec3 p3=fract(vec3(p.xyx+uSeed*17.13)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec3 src(vec2 uv){uv=clamp(uv,0.,1.);if(uPix>0.){vec2 g=vec2(uPix*uAspect,uPix);uv=(floor(uv*g)+.5)/g;}vec2 q=vec2(uMirror>.5?1.-uv.x:uv.x,uv.y);return texture2D(uTex,uCrop.xy+q*uCrop.zw).rgb;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 s2l(vec3 c){c=clamp(c,0.,1.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 l2s(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 lut(vec3 c){c=clamp(c,0.,1.);float b=c.b*32.;float b0=floor(b);float b1=min(b0+1.,32.);vec2 rg=c.rg*32.+.5;
 float y=(uLutRow*33.+rg.y)/(33.*uLutRows);
 return mix(texture2D(uLut,vec2((b0*33.+rg.x)/1089.,y)).rgb,texture2D(uLut,vec2((b1*33.+rg.x)/1089.,y)).rgb,b-b0);}
vec3 th(vec3 x){vec3 e=exp(2.*clamp(x,-10.,10.));return (e-1.)/(e+1.);}
float gf(vec2 p){return (vn(p)+.5*vn(p*2.1+7.)-.75)/.24;}
vec3 look(vec2 uv){
 vec2 px=1./uRes;float L=max(uRes.x,uRes.y);vec3 c;
 if(uLow>0.){vec2 o=px*.75*L/1200.;c=.25*(src(uv+o)+src(uv-o)+src(uv+vec2(o.x,-o.y))+src(uv+vec2(-o.x,o.y)));}else c=src(uv);
 if(uSharp.x>0.){vec3 w=c;vec2 r=px*uSharp.y*L/1000.*1.3;for(int i=0;i<8;i++){float a=float(i)*.7854;w+=src(uv+vec2(cos(a),sin(a))*r);}w/=9.;c=clamp(c+uSharp.x*(c-w),0.,1.);}
 vec3 lin=s2l(c)*uExp;
 vec2 q=vec2((uv.x-.5)*uAspect,.5-uv.y);float d=length(q)/length(vec2(uAspect*.5,.5));
 if(uFlOn>.5){float ax=q.x/.62,ay=(q.y+.08)/.55;float r2=ax*ax+ay*ay;lin*=uFl.x+uFl.y*exp(-r2*1.6)*uFlT;}
 if(uSoft2>0.){vec2 r=px*uSoft2*L;vec3 b=vec3(0.);
  for(int i=0;i<8;i++){float a=float(i)*.7854+.2;vec2 dv=vec2(cos(a),sin(a))*r;b+=s2l(src(uv+dv))+s2l(src(uv+dv*2.2));}
  lin=mix(lin,b/16.*uExp,clamp(d*d*1.2,0.,1.));}
 lin*=1.-uVig2*smoothstep(.35,1.1,d);
 if(uHalN.y>0.){vec2 r=px*uHalN.z*L;float e0=smoothstep(uHalN.x,1.,max(lin.r,max(lin.g,lin.b)));float g1=e0,g2=e0;
  for(int i=0;i<8;i++){float a=float(i)*.7854+.39;vec2 dv=vec2(cos(a),sin(a))*r;vec3 s1=s2l(src(uv+dv)),s2=s2l(src(uv+dv*2.5));
   g1+=smoothstep(uHalN.x,1.,max(s1.r,max(s1.g,s1.b)));g2+=smoothstep(uHalN.x,1.,max(s2.r,max(s2.g,s2.b)));}
  float sp=.6*g1/9.+.4*g2/9.;lin+=uHalN.y*(1.-exp(-4.*sp))*vec3(1.,.32,.06)*(1.-.8*e0);}
 if(uGlow.y>0.){vec2 r=px*uGlow.z*L;vec3 g=vec3(0.);
  for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 dv=vec2(cos(a),sin(a))*r;vec3 s1=s2l(src(uv+dv)),s2=s2l(src(uv+dv*3.));
   g+=s1*smoothstep(uGlow.x,1.,dot(s1,vec3(.2126,.7152,.0722)))+s2*smoothstep(uGlow.x,1.,dot(s2,vec3(.2126,.7152,.0722)));}
  lin=1.-(1.-clamp(lin,0.,1.))*(1.-uGlow.y*g/16.);}
 if(uToe>0.)lin=lin/(lin+uToe)*(1.+uToe);
 lin=mix(lin,.92+.08*th((lin-.92)/.08),step(.92,lin));
 vec3 y=lut(l2s(lin));
 y=uBlk+y*(1.-uBlk);
 float Y=clamp(dot(y,vec3(.2126,.7152,.0722)),0.,1.);
 float ld=length((uv-uLeakPos)*vec2(uAspect,1.));float lx=(uv.x-uLeakPos.x)*5.;
 y+=uLeakCol*uLeak*(exp(-ld*ld*6.)+.45*exp(-lx*lx));
 if(uGr.x>0.){vec2 gp=uv*uRes*uGr.y/L;float n=gf(gp);
  if(uGr.z>0.)n=n*(1.-uGr.z)+uGr.z*(gf(gp+vec2(13.1,7.7))+gf(gp+vec2(-5.3,21.9))+gf(gp+vec2(31.7,-11.3)))/3.;
  float yd=(Y-.42)/.3;float w=(.25+.75*exp(-yd*yd))*(1.-.7*smoothstep(.8,1.,Y));y+=uGr.x*uGrain*n*w;}
 if(uCN.x>0.){vec2 gp=uv*uRes*uCN.y/L;vec3 nc=vec3(gf(gp+vec2(3.1,1.7)),gf(gp+vec2(-9.3,4.1)),gf(gp+vec2(6.6,-8.8)));nc-=(nc.r+nc.g+nc.b)/3.;
  y+=uCN.x*nc*(1.-smoothstep(0.,.55,Y)+.15);}
 return clamp(y,0.,1.);
}
void main(){
 vec2 uv=v;vec3 c=src(uv);vec3 o0=c;
 if(uNew>.5){gl_FragColor=vec4(mix(o0,look(uv),uMix),1.);return;}
 if(uScan>0.){float o=.004*uScan;c.r=src(uv+vec2(o,0.)).r;c.b=src(uv-vec2(o,0.)).b;}
 vec3 b=vec3(0.);vec3 hv=vec3(0.);
 for(int i=0;i<12;i++){float a=float(i)*.5236+.26;float r=mod(float(i),2.)<.5?.014:.03;vec3 s=src(uv+vec2(cos(a),sin(a)*uAspect)*r);b+=s;hv+=max(s-.72,0.);}
 b/=12.;hv/=12.;
 vec2 q=(uv-.5)*vec2(uAspect,1.);float d=length(q)/length(vec2(uAspect,1.)*.5);
 c=mix(c,b,clamp(uSoft*d*d*1.6,0.,1.));
 c*=uExp;
 c*=uBal;float l=lum(c);c=mix(vec3(l),c,uSat);
 if(uBW>.5)c=vec3(dot(c,uBWMix));
 c=clamp(c,0.,1.);c=c+uCon*(c*c*(3.-2.*c)-c);
 l=lum(c);c+=uSh*(1.-l)*(1.-l)+uHi*l*l;
 c=uLift+c*(uGain-uLift);
 c+=lum(hv)*uHal*vec3(1.6,.55,.25);
 c=1.-(1.-clamp(c,0.,1.))*(1.-b*uBloom);
 c*=1.+uFlash*(.5-d);
 c*=1.-uVig*smoothstep(.3,1.05,d);
 float ld=length((uv-uLeakPos)*vec2(uAspect,1.));float lx=(uv.x-uLeakPos.x)*5.;
 c+=uLeakCol*uLeak*(exp(-ld*ld*6.)+.45*exp(-lx*lx));
 if(uBW>.5)c=vec3(lum(c))+uSh*.5+uHi*.5;
 if(uScan>0.)c*=1.-uScan*.1*(.5+.5*sin(uv.y*1500.));
 l=lum(clamp(c,0.,1.));
 vec2 gp=uv*vec2(uAspect,1.)*uGSize;float n=(vn(gp)+.5*vn(gp*2.3+7.1))/1.5-.5;
 c+=n*uGrain*2.*(.4+2.4*l*(1.-l));
 gl_FragColor=vec4(mix(o0,clamp(c,0.,1.),uMix),1.);
}`;
// 카메라별 색표(LUT) 묶음: 33x33x33 색표 14줄 (cams.js의 look.row 순서)
const LUT_IMG=new Image();const LUT_READY=new Promise(r=>{LUT_IMG.onload=r;LUT_IMG.onerror=r;});LUT_IMG.src=(window.LUT_SRC||'luts.png?v=29');
function renderer(cv){
 const gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
 if(!gl)return null;
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);gl.useProgram(p);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const at=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 const U={};const cnt=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
 for(let i=0;i<cnt;i++){const u=gl.getActiveUniform(p,i);U[u.name]=gl.getUniformLocation(p,u.name)}
 const set=(k,val)=>{const L=U[k];if(!L)return;if(typeof val==='number')gl.uniform1f(L,val);else if(val.length===2)gl.uniform2fv(L,val);else if(val.length===3)gl.uniform3fv(L,val);else gl.uniform4fv(L,val)};
 let last=null,lutTex=null;
 const loadLut=()=>{if(lutTex||!LUT_IMG.complete||!LUT_IMG.naturalWidth)return !!lutTex;lutTex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,lutTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,LUT_IMG);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(k=>gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);if(U.uLut)gl.uniform1i(U.uLut,1);if(U.uTex)gl.uniform1i(U.uTex,0);return true};
 return {cv,draw(el,sw,sh2,w,h,u,force,zoom){
  if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;gl.viewport(0,0,w,h);
  if(force||el!==last){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,el);last=el}
  const sa=sw/sh2,ta=w/h;let cr=sa>ta?[(1-ta/sa)/2,0,ta/sa,1]:[0,(1-sa/ta)/2,1,sa/ta];
  const z=zoom||1;if(z>1){const nx=cr[2]/z,ny=cr[3]/z;cr=[cr[0]+(cr[2]-nx)/2,cr[1]+(cr[3]-ny)/2,nx,ny]}
  set('uCrop',cr);set('uAspect',ta);set('uRes',[w,h]);
  if(u.uNew&&!loadLut())u=Object.assign({},u,{uMix:0});
  for(const k in u)set(k,u[k]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }};
}
/* 12-24 순하게(B안): 입자 45%·2.2배 곱게·색 입자 30%, 가장자리 어둠 60%, 붉은 번짐 60%, 뽀얀 빛 70%. 색 세기 75%는 luts.png(v29)에 구워 넣음 */
const SOFT={g:.45,c:2.2,ch:.3,v:.6,h:.6,gl:.7};
function uni(c,seed,leakPos,o){
 o=o||{};
 if(c.look){const k=c.look,fl=k.flash||(o.flash?{amb:.6,pw:.55,tint:[.96,1,1.06]}:null);
  return {uNew:1,uLutRow:k.row,uLutRows:19,uLow:k.low||0,uSoft2:k.soft||0,uToe:k.toe||0,uBlk:k.blk||[0,0,0],uSharp:k.sharp||[0,0],uVig2:(k.vig||0)*SOFT.v,uFlOn:fl?1:0,uFl:fl?[fl.amb,fl.pw+(o.flash&&k.flash?.15:0),0]:[1,0,0],uFlT:fl?fl.tint:[1,1,1],
   uHalN:k.hal?[k.hal[0],k.hal[1]*SOFT.h,k.hal[2]]:[1,0,0],uGlow:k.glow?[k.glow[0],k.glow[1]*SOFT.gl,k.glow[2]]:[1,0,0],uGr:k.grain?[k.grain[0]*SOFT.g,k.grain[1]*SOFT.c,k.grain[2]*SOFT.ch]:[0,1000,0],uCN:k.cn||[0,400],uGrain:o.grainK==null?1:o.grainK,
   uLeak:o.leak?(c.leak||.3):0,uLeakPos:leakPos,uLeakCol:[1,.42,.12],uSeed:seed,uMirror:o.mirror?1:0,uExp:Math.pow(2,(o.exp||0)*.6),uPix:0,uScan:0,uMix:o.mix==null?1:o.mix};}
 const f=FILM[c.f];
 return {uNew:0,uBal:f.bal,uSat:f.sat*(c.sat||1),uCon:f.con,uLift:f.lift+(c.fade||0),uGain:f.gain,uSh:f.sh,uHi:f.hi,uGrain:f.grain*(c.grain||1)*(o.grainK==null?1:o.grainK),uGSize:f.gs,uHal:f.hal,uBW:f.bw?1:0,uBWMix:f.mix||[.3,.59,.11],
  uVig:c.vig,uFlash:c.flash+(o.flash?.35:0),uSoft:c.soft,uLeak:o.leak?(c.leak||.3):0,uLeakPos:leakPos,uLeakCol:[1,.42,.12],uSeed:seed,uMirror:o.mirror?1:0,uExp:Math.pow(2,(o.exp||0)*.6)*(o.flash?1.08:1),uScan:c.scan||0,uPix:c.pix||0,uBloom:c.bloom||0,uMix:o.mix==null?1:o.mix};
}
