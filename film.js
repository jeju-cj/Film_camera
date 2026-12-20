// WebGL 필름 효과: 색감·입자·빛번짐·비네팅·빛샘·주사선
const VS='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS=`precision highp float;varying vec2 v;
uniform sampler2D uTex;uniform vec4 uCrop;uniform float uMirror,uAspect,uSeed,uExp,uScan,uPix,uBloom,uMix;
uniform vec3 uBal,uSh,uHi,uBWMix,uLeakCol;uniform float uSat,uCon,uLift,uGain,uGrain,uGSize,uHal,uBW,uVig,uFlash,uSoft,uLeak;uniform vec2 uLeakPos;
float h(vec2 p){vec3 p3=fract(vec3(p.xyx+uSeed*17.13)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec3 src(vec2 uv){uv=clamp(uv,0.,1.);if(uPix>0.){vec2 g=vec2(uPix*uAspect,uPix);uv=(floor(uv*g)+.5)/g;}vec2 q=vec2(uMirror>.5?1.-uv.x:uv.x,uv.y);return texture2D(uTex,uCrop.xy+q*uCrop.zw).rgb;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 uv=v;vec3 c=src(uv);vec3 o0=c;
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
 let last=null;
 return {cv,draw(el,sw,sh2,w,h,u,force,zoom){
  if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;gl.viewport(0,0,w,h);
  if(force||el!==last){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,el);last=el}
  const sa=sw/sh2,ta=w/h;let cr=sa>ta?[(1-ta/sa)/2,0,ta/sa,1]:[0,(1-sa/ta)/2,1,sa/ta];
  const z=zoom||1;if(z>1){const nx=cr[2]/z,ny=cr[3]/z;cr=[cr[0]+(cr[2]-nx)/2,cr[1]+(cr[3]-ny)/2,nx,ny]}
  set('uCrop',cr);set('uAspect',ta);for(const k in u)set(k,u[k]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }};
}
function uni(c,seed,leakPos,o){
 const f=FILM[c.f];o=o||{};
 return {uBal:f.bal,uSat:f.sat*(c.sat||1),uCon:f.con,uLift:f.lift+(c.fade||0),uGain:f.gain,uSh:f.sh,uHi:f.hi,uGrain:f.grain*(c.grain||1)*(o.grainK==null?1:o.grainK),uGSize:f.gs,uHal:f.hal,uBW:f.bw?1:0,uBWMix:f.mix||[.3,.59,.11],
  uVig:c.vig,uFlash:c.flash+(o.flash?.35:0),uSoft:c.soft,uLeak:o.leak?(c.leak||.3):0,uLeakPos:leakPos,uLeakCol:[1,.42,.12],uSeed:seed,uMirror:o.mirror?1:0,uExp:Math.pow(2,(o.exp||0)*.6)*(o.flash?1.08:1),uScan:c.scan||0,uPix:c.pix||0,uBloom:c.bloom||0,uMix:o.mix==null?1:o.mix};
}
