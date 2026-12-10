// Unpublished graduate apartment PBR candidates. Reuse the current facade
// profile/bay layout and Blender residence exporter; no source photo pixels.
// Four independent OSM outlines; official group-level veranda reference only.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const ids=[136243064,136243065,136243081,136243098];
const VERSION="graduate-veranda-grade-candidate-v4";
function runtime(){
 const ctx=vm.createContext({PRPG:{}});
 for(const f of ["real-world.js","facade-models.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),ctx);
 return ctx.PRPG;
}
function plan(b,P,ground,baseY){
 const hasGrade=typeof ground==="function"&&Number.isFinite(baseY);
 assert((ground===undefined&&baseY===undefined)||hasGrade,"Invalid DEM grade inputs");
 const gradeStats={raisedBays:0,omittedBays:0};
 assert(b&&ids.includes(b.osm)&&P.graduateApartmentReference(b),"Unmatched graduate apartment");
 const ring=b.p,center=b.c,height=Math.max(2,Math.min(80,Number(b.h)||8));
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 assert(Array.isArray(ring)&&ring.length>=3&&ring.length<=100&&ring.every(point)&&point(center),"Invalid outline");
 const profile=P.facadeProfile(b),floors=profile.floors,story=height/floors;
 assert(Number.isInteger(floors)&&floors>=1&&floors<=20&&story>=2.1,"Invalid floor profile");
 const area=ring.reduce((s,a,i)=>{const q=ring[(i+1)%ring.length];return s+a[0]*q[1]-q[0]*a[1]},0);
 assert(Math.abs(area)>.01,"Degenerate outline");
 const sign=Math.sign(area),panels=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.15)continue;
  const ux=dx/len,uz=dz/len,nx=sign*uz,nz=-sign*ux;
  const bays=Math.max(1,Math.round(len/profile.bay)),bay=len/bays;
  if(bay<1.2)continue;
  function panel(x1,x2,y1,y2,back,depth,colour,role){
   assert([x1,x2,y1,y2,back,depth].every(Number.isFinite)&&x1>=0&&x2<=len+1e-8&&x2>x1&&y1>=0&&y2<=height+1e-8&&y2>y1&&depth>back&&back>=0,"Panel bounds");
   panels.push({a:a.slice(),ux,uz,nx,nz,x1,x2,y1,y2,back,depth,colour,role});
   assert(panels.length<=6000,"Candidate panel budget");
  }
  for(let j=0;j<floors;j++){
   const y=j*story,top=(j+1)*story;
   // The same window-centre and width/height fractions as the runtime atlas.
   const bottom=y+(1-profile.windowHeight)*story/2,head=top-(1-profile.windowHeight)*story/2;
   // Shallow band, not a surveyed slab or roof. Keep corners clear.
   panel(.04,len-.04,top-.18,top-.04,.008,.045,"#d6d3cf","wall");
   for(let k=0;k<bays;k++){
    const x=(k+.5)*bay,half=bay*profile.windowWidth/2;
    const left=x-half,right=x+half,frame=Math.min(.055,half/5);
    // NINT/LG Research DEM convention: sample the complete bay and
    // protrusion depths; this is game grade, not surveyed floor levels.
    const overhang=Math.min(.08,(bay/2-half)*.75);
    let grade=-Infinity;
    if(hasGrade){
     const l=left-overhang,r=right+overhang,n=Math.max(1,Math.ceil((r-l)/.25));
     for(let k=0;k<=n;k++)for(const d of [.008,.05,.075,.10,.135,.15,.19]){
      const u=l+(r-l)*k/n,g=ground(a[0]+ux*u+nx*d,a[1]+uz*u+nz*d)-baseY;
      assert(Number.isFinite(g),"Invalid DEM sample");grade=Math.max(grade,g);
     }
    }
    const sill=Math.max(bottom,grade+.20);
    // Omit the entire frame/glass/sill group if usable height is lost.
    // Opaque wall covers the schematic underlying window texture.
    if(head-sill<.45+2*frame){
     panel(left,right,bottom-.065,head,.008,.15,"#d6d3cf","wall");
     gradeStats.omittedBays++;continue;
    }
    if(sill>bottom+1e-8){
     panel(left,right,bottom-.065,sill-.065,.008,.15,"#d6d3cf","wall");
     gradeStats.raisedBays++;
    }
    panel(left,right,sill,head,.008,.075,"#454c51","metal");
    // Reuse the runtime graduate-veranda atlas quarter divisions. The
    // lighter glass tint is a rendering estimate, not an observed material.
    panel(left+frame,right-frame,sill+frame,head-frame,.075,.10,"#526976","glass");
    for(const f of [.25,.5,.75]){
     const u=left+(right-left)*f;
     panel(u-.025,u+.025,sill+frame,head-frame,.10,.135,"#454c51","metal");
    }
    // Restore the horizontal division seen in the earlier in-game reference.
    // It is an enclosed-veranda glazing rail, not an observed exterior railing.
    // Use the existing straight metal solids and keep the projection inside
    // the DEM sampling envelope. The position follows the usable pane height.
    const railY=sill+frame+(head-sill-2*frame)*.28;
    panel(left+frame,right-frame,railY-.022,railY+.022,.135,.145,"#454c51","metal");
    panel(left-overhang,right+overhang,sill-.065,sill,.008,.10,"#adb4b1","ledge");
   }
  }
 }
 assert(panels.length>0&&new Set(panels.map(p=>p.role)).size===4,"Empty or incomplete candidate");
 return {id:b.osm,name:b.n||b.en,center:center.slice(),ring:ring.map(p=>p.slice()),height,floors,panels,
  planVersion:VERSION,scope:"graduate-candidate-not-runtime",reference:P.graduateApartmentReference(b).source,page:null,
  individualPhotoMatched:false,estimated:true,heightSource:b.hs||"unknown",grade:hasGrade?{baseY,source:"game-dem-not-survey",...gradeStats}:null};
}
function selfTest(P){
 for(const [i,id] of ids.entries()){
  const ring=[[0,0],[20+i,0],[20+i,10],[0,10]],b={osm:id,n:"대학원아파트 "+(i+1)+"동",p:ring,c:[10,5],h:56.5,fl:15,k:"lecture"};
  const a=plan(b,P),reverse=plan({...b,p:ring.slice().reverse()},P);
  assert.equal(a.floors,15);assert.equal(a.height,56.5);assert.equal(a.panels.length,reverse.panels.length);
  assert.equal(a.panels.filter(p=>p.role==="metal"&&p.depth===.135).length,
   3*a.panels.filter(p=>p.role==="glass").length,"Atlas quarter mullions");
  const glass=a.panels.filter(p=>p.role==="glass"),rails=a.panels.filter(p=>p.role==="metal"&&p.depth===.145);
  assert.equal(rails.length,glass.length,"One horizontal rail per surviving pane");
  for(let k=0;k<glass.length;k++){
   const g=glass[k],r=rails[k];
   assert.equal(r.x1,g.x1);assert.equal(r.x2,g.x2);
   assert(r.y1>g.y1&&r.y2<g.y2&&r.back>=g.depth);
   assert(Math.abs((r.y1+r.y2)/2-(g.y1+(g.y2-g.y1)*.28))<1e-8);
  }
  assert(glass.every(p=>p.colour==="#526976"));
  assert.equal(a.individualPhotoMatched,false);assert.equal(a.scope,"graduate-candidate-not-runtime");
  assert.equal(JSON.stringify(a.ring),JSON.stringify(ring));
  for(const p of a.panels){
   assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-8);
   const mid=[p.a[0]+p.ux*(p.x1+p.x2)/2,p.a[1]+p.uz*(p.x1+p.x2)/2];
   assert((mid[0]-10)*p.nx+(mid[1]-5)*p.nz>=0,"Outward normal");
  }
  const flat=plan(b,P,()=>0,0),slope=x=>1.4+Math.max(0,x)*.20,sloped=plan(b,P,slope,0);
  assert.equal(flat.panels.length,a.panels.length);
  assert.equal(flat.grade.raisedBays+flat.grade.omittedBays,0);
  assert(sloped.grade.omittedBays>0&&sloped.grade.raisedBays>0,"Slope exercises both clipping and omission");
  assert.equal(sloped.panels.filter(p=>p.role==="metal"&&p.depth===.145).length,sloped.panels.filter(p=>p.role==="glass").length,"No orphan rail on omitted bay");
  for(const p of sloped.panels.filter(p=>p.role!=="wall")){
   for(let i=0;i<=12;i++)for(const d of [p.back,p.depth]){
    const x=p.x1+(p.x2-p.x1)*i/12,worldX=p.a[0]+p.ux*x+p.nx*d;
    assert(p.y1-slope(worldX)>=.1,"Grade-contact fixture");
   }
  }
  assert.throws(()=>plan(b,P,()=>NaN,0),/Invalid DEM sample/);
  assert.throws(()=>plan(b,P,()=>0),/Invalid DEM grade inputs/);
  assert.throws(()=>plan({...b,n:"Other"},P));assert.throws(()=>plan({...b,p:[[0,0],[1,0],[2,0]]},P));
  assert.throws(()=>plan({...b,fl:30},P));assert.throws(()=>plan({...b,c:[NaN,0]},P));
 }
}
module.exports={plan,selfTest,ids,VERSION};
if(require.main===module){
 const P=runtime();selfTest(P);
 if(process.argv[2]==="--self-test"){console.log("Graduate candidate synthetic plan tests passed");}
 else {
  const [input,output]=process.argv.slice(2);
  assert(input&&output,"Usage: node tools/export_graduate_apartment_plans.cjs campus-real.json smoke-output/graduate-candidate-plans.json");
  const D=JSON.parse(fs.readFileSync(input,"utf8"));assert(P.validRealMap(D),"Expected real generated map");
  const ground=P.heightSampler(D);
  const out=ids.map(id=>{
   const b=D.b.find(b=>b.osm===id);assert(b,"Missing graduate building "+id);
   const h=Math.max(2,Math.min(80,Number(b.h)||8)),base=Math.min(...b.p.map(p=>ground(...p)));
   const floor=P.buildingPlinthPlan(b,b.p,ground,h,base)?.baseY??base;
   return plan(b,P,ground,floor);
  });
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(out));
  console.log("Graduate candidate plans (not runtime)",out.map(p=>[p.id,p.panels.length,p.floors]));
 }
}
