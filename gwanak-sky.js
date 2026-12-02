/* Original SNU sky shader, solar/lunar formulas and colour table, adapted to Pohang. */
PRPG.initSky=function(w){const T=THREE,lerp=(a,b,t)=>a+(b-a)*t;
function sunAt(d,h){const doy=61+d,dec=23.44*Math.sin(2*Math.PI*(284+doy)/365)*Math.PI/180,B=2*Math.PI*(doy-81)/364,eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B);
  const st=h+(4*(129.323-135)+eot)/60,H=(st-12)*15*Math.PI/180,lat=36.015*Math.PI/180;
  const el=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+Math.PI;
  return {el,az,x:Math.sin(az)*Math.cos(el),y:Math.sin(el),z:-Math.cos(az)*Math.cos(el)};}
// 달: 저정밀 천체력(황경 주항 하나). 위상은 셰이더가 해, 달 방향으로 직접 계산하므로 따로 필요 없다
function moonAt(d,h){const R=Math.PI/180,n=2461101.5+d+(h-9)/24-2451545.0;
  const L=218.316+13.176396*n,M=134.963+13.064993*n,F=93.272+13.22935*n;
  const lam=(L+6.289*Math.sin(M*R))*R,bet=5.128*Math.sin(F*R)*R,eps=23.439*R;
  const dec=Math.asin(Math.sin(bet)*Math.cos(eps)+Math.cos(bet)*Math.sin(eps)*Math.sin(lam));
  const ra=Math.atan2(Math.sin(lam)*Math.cos(eps)-Math.tan(bet)*Math.sin(eps),Math.cos(lam));
  const H=(280.46061837+360.98564736629*n+129.323)*R-ra,lat=36.015*R;
  const el=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H));
  const az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+Math.PI;
  return {el,x:Math.sin(az)*Math.cos(el),y:Math.sin(el),z:-Math.cos(az)*Math.cos(el)};}

const SKY_VS="varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p;}";
const SKY_FS=`uniform vec3 top,hor,sunDir,sunCol,uSunHaze,uMoonDir,uCloudLit,uCloudDark,uMoonCol;
uniform vec4 uCloud;uniform float uScat,uNight,uTime,uOct,uSunSize;
varying vec3 vD;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;mat2 rot=mat2(0.8,-0.6,0.6,0.8);for(int i=0;i<5;i++){if(float(i)>=uOct)break;s+=a*vn(p);p=rot*p*2.04+vec2(1.7,9.2);a*=0.5;}return s;}
void main(){
  vec3 d=normalize(vD);float h=max(d.y,0.0);
  float s=max(dot(d,sunDir),0.0);
  vec3 hz=mix(hor,uSunHaze,uScat*pow(s,4.5));
  vec3 c=mix(hz,top,pow(h,0.46));
  // 낮 지평선 띠: 두꺼운 공기층 산란(실사 하늘 그라데이션)
  c=mix(c,hz*1.06+vec3(0.028),pow(1.0-h,8.0)*(1.0-uNight*0.75)*0.55);
  c+=uSunHaze*uScat*(pow(s,3.0)*0.22+pow(s,14.0)*0.18)*(1.0-h*0.85);
  // 별: 3차원 칸마다 하나, 크기와 색온도(따뜻한 별/푸른 별) 다양화, 지평선 근처와 구름 뒤는 가림
  if(uNight>0.01){vec3 q=d*165.0;vec3 cell=floor(q);float r=h31(cell);
    if(r>0.974){vec3 sp=cell+0.5+(vec3(h31(cell+7.1),h31(cell+3.3),h31(cell+1.7))-0.5)*0.62;float dd=length(q-sp);
      float tw=0.7+0.3*sin(uTime*(1.8+r*2.8)+r*60.0);float mag=pow((r-0.974)/0.026,1.6);
      vec3 scol=mix(vec3(1.0,0.88,0.76),vec3(0.76,0.86,1.0),h31(cell+11.3));
      c+=scol*smoothstep(0.28,0.0,dd)*uNight*tw*(0.35+1.35*mag)*smoothstep(0.04,0.32,d.y);}}
  // 달: 해 방향으로 위상이 저절로 생긴다
  float md=dot(d,uMoonDir);float mR=0.0105;
  if(md>0.999&&uMoonDir.y>-0.05){vec3 up=abs(uMoonDir.y)<0.99?vec3(0,1,0):vec3(1,0,0);vec3 rt=normalize(cross(up,uMoonDir));vec3 u2=cross(uMoonDir,rt);
    vec3 o=d-uMoonDir;vec2 l=vec2(dot(o,rt),dot(o,u2))/mR;float rr=dot(l,l);
    if(rr<1.0){vec3 n=normalize(l.x*rt+l.y*u2-sqrt(1.0-rr)*uMoonDir);float lit=smoothstep(-0.05,0.12,dot(n,sunDir));
      float mare=0.82+0.18*vn(l*3.0+4.0);c=mix(c,c*0.6+uMoonCol*(0.04+lit*mare*1.6),smoothstep(1.0,0.86,rr));}
    c+=uMoonCol*0.12*pow(max(md,0.0),1800.0)*uNight;}
  c+=uMoonCol*0.06*pow(max(md,0.0),55.0)*uNight;
  // 구름: 도메인 워핑한 자연스러운 적운 + 해 쪽 은빛 가장자리(Mie 산란)
  if(uCloud.x>0.01&&d.y>0.0){vec2 uv=d.xz/(d.y+0.15)*2.1+uCloud.yz;
    vec2 warp=vec2(vn(uv*0.8+vec2(2.3,5.1)),vn(uv*0.8+vec2(8.7,1.4)))-0.5;
    float n=fbm(uv+warp*0.65);float cov=uCloud.x;
    float den=smoothstep(1.0-cov-0.14,1.0-cov+0.26,n)*smoothstep(0.0,0.14,d.y);
    float thick=smoothstep(0.38,0.92,n);
    vec3 cc=mix(uCloudLit,uCloudDark,thick*uCloud.w);
    // 해 방향 가장자리 빛무리 + 노을 밑빛
    cc+=sunCol*(0.32*pow(s,6.0)+0.45*pow(s,24.0))*(1.0-thick*0.75);
    cc=mix(cc,mix(cc,uSunHaze*1.12,0.45),uScat*(1.0-thick*0.5)*0.55);
    c=mix(c,cc,den*0.88);}
  // 높은 새털구름(높음만, 낮/노을): 도메인 워핑으로 붓자국 줄무늬 없이 자연스럽게 흩어진 얇은 구름
  if(uOct>3.5&&d.y>0.02&&uNight<0.55){vec2 cu=d.xz/(d.y+0.24)*1.65+uCloud.yz*0.55+vec2(3.1,7.7);
    vec2 cw=vec2(vn(cu*1.2),vn(cu*1.2+vec2(5.2,1.3)))-0.5;
    float ci=fbm(cu*vec2(1.0,1.9)+cw*0.9);
    float cm=smoothstep(0.54,0.82,ci)*smoothstep(0.05,0.34,d.y)*(1.0-uCloud.x*0.65)*(1.0-uNight*1.8);
    vec3 ciCol=mix(uCloudLit*1.04,uSunHaze*1.15,uScat*0.55);
    c=mix(c,ciCol,cm*0.26);}
  // 해
  c+=sunCol*(smoothstep(1.0-uSunSize,1.0-uSunSize*0.6,s)*14.0+pow(s,1400.0)*3.0+pow(s,90.0)*0.35);
  if(d.y<0.0)c=mix(hz,hz*0.85,clamp(-d.y*4.0,0.0,1.0));
  gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SU={uSunHaze:{value:new T.Color()},uMoonDir:{value:new T.Vector3(0,-1,0)},uCloudLit:{value:new T.Color()},uCloudDark:{value:new T.Color()},uMoonCol:{value:new T.Color("#dfe6ff")},
  uCloud:{value:new T.Vector4(0.3,0,0,0.6)},uScat:{value:0.5},uNight:{value:0},uTime:{value:0},uOct:{value:3},uSunSize:{value:0.00008}};


const KEYS=[
  [-18,"#070d1d","#15203b","#18233e","#a8beff",0.0,"#586fa6","#252936",0.84,1.62,0.0],
  [-9, "#0d1a3d","#24325c","#3b3356","#a8beff",0.0,"#667bb5","#2b2e3a",0.88,1.54,0.25],
  [-3.5,"#1f3168","#596090","#de7e5c","#ff8248",0.12,"#8090c4","#433b34",0.92,1.44,0.88],
  [0.5,"#305294","#b598a8","#ff9452","#ff8e47",0.72,"#a6b6e0","#64503c",0.98,1.3,1.0],
  [5,  "#4270b8","#cbbec0","#ffb87a","#ffbc78",1.75,"#c0d0ee","#70634c",0.95,1.15,0.9],
  [14, "#5396dc","#b4cce6","#f4dec2","#ffe6c8",2.6,"#d4e4fa","#7d7e63",0.93,1.04,0.55],
  [32, "#468bd9","#bed9ef","#e2ebf2","#fff4e6",3.05,"#dceaff","#828968",0.96,1.02,0.3],
  [70, "#3d83d5","#b7d6f1","#e4ecf4","#fff9f0",3.2,"#dceaff","#848b6a",0.96,1.02,0.25]];
const KC=KEYS.map(k=>k.map(v=>typeof v==="string"?new T.Color(v):v));

function sample(tab,deg,i,out){let a=tab[0],b=tab[tab.length-1];if(deg<=a[0])a=b=tab[0];else if(deg>=b[0])a=b;else for(let j=1;j<tab.length;j++){if(deg<=tab[j][0]){a=tab[j-1];b=tab[j];break;}}
  const t=a===b?0:(deg-a[0])/(b[0]-a[0]);if(out)return out.copy(a[i]).lerp(b[i],t);return lerp(a[i],b[i],t);}


const C=()=>({value:new T.Color()}),V=()=>({value:new T.Vector3()});const u={top:C(),hor:C(),sunDir:V(),sunCol:C(),...SU};
const dome=new T.Mesh(new T.SphereGeometry(700,32,20),new T.ShaderMaterial({uniforms:u,vertexShader:SKY_VS,fragmentShader:SKY_FS,side:T.BackSide,depthWrite:false,fog:false}));dome.frustumCulled=false;dome.renderOrder=-100;w.scene.add(dome);
const sun=w.scene.children.find(o=>o.isDirectionalLight),hemi=w.scene.children.find(o=>o.isHemisphereLight),fill=new T.AmbientLight(0xb8c9e2,.22);w.scene.add(fill);w.renderer.toneMapping=T.ACESFilmicToneMapping;w.renderer.outputColorSpace=T.SRGBColorSpace;
let last="";return(dt,t)=>{dome.position.copy(w.camera.position);const day=w.clock.dayIdx(),hour=w.clock.hourOf(),kind=w.environment?.kind||"clear",key=day+":"+Math.floor(hour*60)+":"+kind+":"+w.options?.quality;if(key!==last){last=key;const s=sunAt(day,hour),moon=moonAt(day,hour),deg=s.el*180/Math.PI,k=kind==="clear"?0:kind==="cloud"?.55:.85,daylight=Math.max(0,Math.min(1,(deg+5)/16));
sample(KC,deg,1,u.top.value);sample(KC,deg,2,u.hor.value);sample(KC,deg,3,u.uSunHaze.value);sample(KC,deg,4,u.sunCol.value);
u.sunDir.value.set(s.x,s.y,s.z);u.uMoonDir.value.set(moon.x,moon.y,moon.z);u.uNight.value=1-daylight;u.uScat.value=sample(KC,deg,10)*(1-k*.6);u.uCloud.value.x=.28+k*.55;u.uCloud.value.w=.6+k*.3;u.uOct.value=w.options?.quality==="low"?2:3;u.uCloudLit.value.set(daylight>.5?"#eef3ff":"#6679a0");u.uCloudDark.value.set(daylight>.5?"#9baebf":"#33425a");
if(sun){sun.position.set(s.x*120,Math.max(10,s.y*120),s.z*120);sun.color.copy(u.sunCol.value);sun.intensity=sample(KC,deg,5)*(1-k*.55);if(daylight<.1){sun.color.set("#a9c7ff");sun.intensity=.55}}
if(hemi){sample(KC,deg,6,hemi.color);sample(KC,deg,7,hemi.groundColor);hemi.intensity=Math.max(1.25,sample(KC,deg,8)*1.55)}
fill.intensity=.22+.23*daylight+.30*(1-daylight);w.renderer.toneMappingExposure=Math.max(1.18,sample(KC,deg,9)*1.18);
if(w.scene.fog){w.scene.fog.color.copy(u.hor.value);w.scene.fog.near=kind==="clear"?400:160;w.scene.fog.far=kind==="clear"?8500:kind==="cloud"?4000:1800}if(w.scene.background?.isColor)w.scene.background.copy(u.hor.value);
}u.uTime.value=t*.001;u.uCloud.value.y=t*.000008;u.uCloud.value.z=t*.000004;};};