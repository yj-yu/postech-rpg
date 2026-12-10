const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("facade-models.js","utf8"),c);const P=c.PRPG;assert.equal(P.facadeProfile({mat:"brick",fl:4}).material,"brick");assert.equal(P.facadeProfile({fl:4}).floors,4);assert.equal(P.facadeProfile({osm:123},{review:"unreviewed",profile:{wall:"#123456"}}).wall,"#c4c2ba");assert.equal(P.facadeProfile({osm:123},{review:"approved",sources:[{id:"1",creator:"test",license:"CC BY-SA",url:"https://www.mapillary.com/app/?pKey=1"}],profile:{wall:"#123456",bay:999}}).wall,"#123456");
const assertPlan=(plan,count)=>assert.equal(plan.length,count);
function attrib(rows){return {count:rows.length,getX:i=>rows[i][0],getY:i=>rows[i][1],getZ:i=>rows[i][2]};}
const shell={groups:[{}, {start:0,count:6}],index:{array:[0,1,3,1,2,3]},getAttribute(name){
 return ({position:attrib([[0,0,0],[6,0,0],[6,8,0],[0,8,0]]),
 normal:attrib([[0,0,1],[0,0,1],[0,0,1],[0,0,1]]),uv:attrib([[0,0],[2,0],[2,2],[0,2]])})[name];
}};
const prof={floors:2,windowWidth:.6,windowHeight:.5};
let plan=P.dormSillPlan(shell,prof);
assertPlan(plan,4);assert.equal(plan[0].x,1.5);assert.equal(plan[0].y,1);
assert(Math.abs(plan[0].width-1.8)<1e-9);assert.equal(plan[1].y,5);
assert.equal(plan[2].x,4.5);assert.equal(plan[0].nz,1);
assertPlan(P.dormSillPlan(shell,{...prof,floors:6}),0);
assertPlan(P.dormSillPlan(shell,{...prof,floors:4}),0);
assertPlan(P.dormSillPlan(shell,{...prof,windowHeight:NaN}),0);
assertPlan(P.dormSillPlan(shell,{...prof,windowWidth:1.2}),0);
assertPlan(P.dormSillPlan(shell,{...prof,windowHeight:0}),0);
assertPlan(P.dormSillPlan({...shell,groups:[{}, {start:1,count:6}]},prof),0);
assertPlan(P.dormSillPlan({...shell,groups:[{}, {start:0,count:3}]},prof),0);
assertPlan(P.dormSillPlan({...shell,index:{array:[0,1,3,1,4,3]}},prof),0);
assertPlan(P.dormSillPlan({...shell,index:{array:[0,1,3,1,1,3]}},prof),0);
assertPlan(P.dormSillPlan({...shell,groups:[]},prof),0);
console.log("Dorm schematic sill plan tests passed");

const gym=P.facadeProfile({osm:136961863,fl:3,k:"lecture"});
assert.equal(gym.material,"metal");assert.equal(gym.frontage,"gym-panels");assert.equal(gym.floors,3);
assert.equal(P.facadeProfile({osm:136961863,fl:4,col:"#111111"}).floors,4);
assert.equal(P.facadeProfile({osm:136961863,col:"#111111",rcol:"#222222"}).wall,"#111111");
assert.equal(P.facadeProfile({osm:136961863,rcol:"#222222"}).roof,"#222222");
assert.equal(P.facadeProfile({osm:136961864}).material,"concrete");
assert.equal(P.facadeProfile({osm:136961863},{review:"approved",sources:[],profile:{wall:"#111111"}}).wall,gym.wall);
assert.equal(P.facadeProfile({osm:136961863},{review:"approved",sources:[{id:"1",creator:"test",license:"CC BY-SA",url:"https://www.mapillary.com/app/?pKey=1"}],profile:{wall:"#111111"}}).wall,"#111111");
console.log("Gym documented material and OSM/review precedence passed");

const atrium=P.studentUnionAtriumPlan(12.1);
assert.equal(atrium.schematic,true);
assert.equal(atrium.faces.length,2);assert.equal(atrium.bars.length,25);
assert(atrium.faces.flat().every(p=>p.every(Number.isFinite)));
assert.equal(atrium.faces[0][3][1],atrium.faces[1][0][1]);
assert.equal(atrium.faces[0][3][2],atrium.faces[1][0][2]);
assert(atrium.faces[1][3][1]>atrium.faces[1][0][1]);
assert(atrium.faces[1][3][2]<atrium.faces[1][0][2]);
assert(atrium.bars.every(({a,b})=>Math.hypot(...a.map((x,i)=>x-b[i]))>0));
assert.equal(P.studentUnionAtriumPlan(NaN),null);
assert.equal(P.studentUnionAtriumPlan(8),null);
console.log("Student union schematic sloped atrium plan passed");

// Lower entry has its own framing, separated from upper glazing.
assert.equal(atrium.entryBars.length,6);
assert(atrium.entryBars.every(({a,b})=>a.concat(b).every(Number.isFinite)));
assert(atrium.entryBars.every(({a,b})=>a[1]<atrium.faces[0][0][1]&&b[1]<atrium.faces[0][0][1]));
assert(atrium.entryBars.every(({a,b})=>a[2]>atrium.faces[0][0][2]&&b[2]>atrium.faces[0][0][2]));
assert.equal(atrium.entryBars.filter(({a,b})=>a[0]===b[0]).length,5);
assert.equal(atrium.entryBars.filter(({a,b})=>a[1]===b[1]).length,1);
console.log("Student union lower entry framing passed");


// Synthetic slopes exercise staged approach fit, rejection and winding.
const unionRing=[[-201,240],[-191,240],[-191,230],[-201,230]];
const unionGround=(x,z)=>.6-(z-240-2.38)*.2;
const arrival=P.studentUnionArrivalPlan(unionRing,13,0,unionGround);
assert(arrival&&arrival.schematic&&arrival.buriedM>0);
assert.equal(arrival.scope,"visual-candidate-only");
assert.equal(arrival.status,"candidate");
assert(arrival.proposal.treads.length>0);
assert(arrival.proposal.treads.every(t=>t.top>t.bottom&&t.depth>=.25&&t.depth<=.95));
assert.equal(arrival.proposal.rampFit,false);
assert.equal(arrival.proposal.ramp,null);
const reverseArrival=P.studentUnionArrivalPlan([...unionRing].reverse(),13,0,unionGround);
assert(Math.abs(arrival.lift-reverseArrival.lift)<1e-8);
assert(Math.abs(arrival.rise-reverseArrival.rise)<1e-8);
assert(arrival.proposal.treads.every((t,i)=>Math.hypot(t.center[0]-reverseArrival.proposal.treads[i].center[0],t.center[1]-reverseArrival.proposal.treads[i].center[1])<1e-8));
const highArrival=P.studentUnionArrivalPlan(unionRing,8.5,0,()=>4);
assert.equal(highArrival.status,"blocked");assert.equal(highArrival.reason,"roof-or-lift-limit");
assert.equal(highArrival.proposal,null);
assert.equal(P.studentUnionArrivalPlan(unionRing,13,0,()=>NaN),null);
assert.equal(P.studentUnionArrivalPlan([],13,0,()=>0),null);
console.log("Student union staged DEM arrival fit and rejection tests passed");

 // Upper-grade candidate keeps lower entry dimensions and existing roof limit.
 const gradeNode={osm:1494285192,k:"entrance",c:[-196,245]};
 const grade=P.studentUnionUpperGradePlan(unionRing,12.1,0,()=>5.4,gradeNode);
 assert(grade&&grade.scope==="upper-grade-preview-only"&&grade.schematic);
 assert(grade.lift>5&&grade.upperScale>=.60&&grade.upperScale<1);
 assert(grade.topWorld<=12.1-.19);
 assert.deepEqual(grade.plan.entryBars,P.studentUnionAtriumPlan(12.1).entryBars);
 const flipped=P.studentUnionUpperGradePlan([...unionRing].reverse(),12.1,0,()=>5.4,gradeNode);
 assert(flipped&&Math.abs(flipped.lift-grade.lift)<1e-8);
 assert.equal(P.studentUnionUpperGradePlan(unionRing,12.1,0,()=>5.4,{...gradeNode,c:[-196,235]}),null);
 assert.equal(P.studentUnionUpperGradePlan(unionRing,12.1,0,()=>5.4,{...gradeNode,osm:1}),null);
 assert.equal(P.studentUnionUpperGradePlan(unionRing,12.1,0,()=>20,gradeNode),null);
 assert.equal(P.studentUnionUpperGradePlan(unionRing,12.1,0,()=>NaN,gradeNode),null);
 console.log("Student union staged upper-grade entrance and rejection tests passed");

 // Candidate approach is deliberately rejected if terrain conflicts, even
 // when the upper-grade facade itself fits.
 const upperArrival=P.studentUnionUpperArrivalPlan(unionRing,12.1,0,()=>5.4,gradeNode);
 assert.equal(upperArrival.status,"candidate");
 assert.equal(upperArrival.parts.length,1);
 assert(upperArrival.finalStepM<=.17&&upperArrival.finalStepM>0);
 assert(upperArrival.parts[0].top>upperArrival.parts[0].bottom);
 const reversedUpperArrival=P.studentUnionUpperArrivalPlan([...unionRing].reverse(),12.1,0,()=>5.4,gradeNode);
 assert.equal(reversedUpperArrival.status,"candidate");
 assert(Math.hypot(...upperArrival.parts[0].center.map((x,i)=>x-reversedUpperArrival.parts[0].center[i]))<1e-8);
 const raisedEnd=(x,z)=>z>244.5?6:5.4;
 const blockedUpperArrival=P.studentUnionUpperArrivalPlan(unionRing,12.1,0,raisedEnd,gradeNode);
 assert.equal(blockedUpperArrival.status,"blocked");
 assert.equal(blockedUpperArrival.parts.length,0);
 assert.equal(P.studentUnionUpperArrivalPlan(unionRing,12.1,0,()=>5.4,{...gradeNode,osm:1}),null);
 console.log("Student union upper arrival landing and rejection tests passed");

 // Mapped path connector keeps its seam on an actual surface-way vertex.
 const road={osm:123,t:"footway",p:[[-206,245],[-196,245],[-186,245]]};
 const connector=P.studentUnionPathLandingPlan(unionRing,12.1,0,()=>5.4,gradeNode,[road]);
 assert.equal(connector.status,"candidate");
 assert(connector.vertices.length>0&&connector.vertices.length%9===0);
 assert(connector.vertices.every(Number.isFinite));
 assert(connector.skirtVertices.length>0&&connector.skirtVertices.length%18===0);
 assert(connector.skirtVertices.every(Number.isFinite));
 const topKeys=new Set(Array.from({length:connector.vertices.length/3},(_,i)=>connector.vertices.slice(i*3,i*3+3).join(",")));
 for(let j=0;j<connector.skirtVertices.length;j+=18){
  const points=Array.from({length:6},(_,i)=>connector.skirtVertices.slice(j+i*3,j+i*3+3));
  assert.equal(new Set(points.filter(p=>topKeys.has(p.join(","))).map(p=>p.join(","))).size,2);
  assert.equal(new Set(points.filter(p=>p[1]<5.4).map(p=>p.join(","))).size,2);
  assert(points.every(p=>topKeys.has(p.join(","))||Math.abs(p[1]-5.36)<1e-9));
 }
 assert.equal(connector.skirtVertices.length/9,4*Math.ceil(connector.lengthM/.20));
 assert(connector.maxFillM<=.8&&connector.maxVisualGrade<=.35);
 assert.equal(connector.roadIds.join(","),"123");
 const revConnector=P.studentUnionPathLandingPlan([...unionRing].reverse(),12.1,0,()=>5.4,gradeNode,[road]);
 assert.equal(revConnector.status,"candidate");
 assert(Math.abs(connector.maxFillM-revConnector.maxFillM)<1e-9);
 assert.equal(revConnector.skirtVertices.length,connector.skirtVertices.length);
 for(const bad of [[],[{...road,tu:1}],[{...road,t:"steps"}],[{...road,p:[[-206,245],[-186,245]]}]]){
  const rejected=P.studentUnionPathLandingPlan(unionRing,12.1,0,()=>5.4,gradeNode,bad);
  assert.equal(rejected.reason,"no-mapped-surface-path");assert.equal(rejected.vertices.length,0);assert.equal(rejected.skirtVertices.length,0);
 }
 console.log("Student union mapped path landing and disconnected-way regression passed");

 // Top triangle normals point upward regardless of footprint winding.
 for(const candidate of [connector,revConnector]){
  assert(candidate.triangleSamples>candidate.vertices.length/9);
  assert(candidate.minTriangleClearanceM>=.02);
  for(let i=0;i<candidate.vertices.length;i+=9){
   const [ax,ay,az,bx,by,bz,cx,cy,cz]=candidate.vertices.slice(i,i+9);
   assert((bz-az)*(cx-ax)-(bx-ax)*(cz-az)>0);
  }
 }
 // Place a synthetic DEM spike away from vertices and the centroid.
 let spike=null;
 for(let i=0;i<connector.vertices.length;i+=9){
  const [u,v,w]=[0,3,6].map(k=>connector.vertices.slice(i+k,i+k+3));
  if(Math.min(u[2],v[2],w[2])<=243.65||Math.max(u[2],v[2],w[2])>=244.7)continue;
  const n=Math.ceil(Math.max(...[[u,v],[v,w],[w,u]].map(([p,q])=>Math.hypot(p[0]-q[0],p[2]-q[2])))/.05);
  spike=u.map((x,k)=>x+(v[k]-x)/n+2*(w[k]-x)/n);break;
 }
 assert(spike);
 const ridge=(x,z)=>Math.hypot(x-spike[0],z-spike[2])<.005?5.8:5.4;
 const conflict=P.studentUnionPathLandingPlan(unionRing,12.1,0,ridge,gradeNode,[road]);
 assert.equal(conflict.reason,"triangle-terrain-conflict");
 assert.equal(conflict.vertices.length,0);
 assert.equal(conflict.skirtVertices.length,0);
 assert(Math.abs(upperArrival.approachRiseM-.14)<1e-8);
 assert.equal(upperArrival.approachCrossfallM,0);
 assert(blockedUpperArrival.approachRiseM<0);
 console.log("Student union dense terrain clearance and upward winding passed");


const grad={osm:136243064,n:"대학원생 아파트 1동",en:"Graduate student's apartment 1",k:"lecture",fl:15,h:56.5};
for(const [id,number] of [[136243064,1],[136243065,2],[136243081,3],[136243098,4]]){
 const b={...grad,osm:id,n:`대학원생 아파트 ${number}동`,en:`Graduate student's apartment ${number}`};
 const profile=P.facadeProfile(b);
 assert.equal(profile.frontage,"graduate-veranda");
 assert.equal(profile.floors,15);
 assert.equal(P.graduateApartmentReference(b).individualPhotoMatched,false);
 assert.equal(P.graduateApartmentReference(b).estimated,true);
 assert.equal(P.facadeProfile({...b,col:"#123456",rcol:"#654321"}).wall,"#123456");
 assert.equal(P.facadeProfile({...b,col:"#123456",rcol:"#654321"}).roof,"#654321");
}
assert.equal(P.graduateApartmentReference({...grad,osm:1}),null);
assert.equal(P.graduateApartmentReference({...grad,n:"교수 아파트 1동"}),null);
assert(P.graduateApartmentReference({...grad,n:"",en:"Graduate Student Apartment 1"}));
assert.equal(P.graduateApartmentReference({...grad,n:"대학원생 아파트 2동"}),null);
assert.equal(P.graduateApartmentReference({...grad,en:"Graduate Student Apartment 2"}),null);
assert.equal(P.graduateApartmentReference({...grad,n:"",en:""}),null);
const tallShell={...shell,getAttribute(name){
 if(name==="position")return attrib([[0,0,0],[6,0,0],[6,45,0],[0,45,0]]);
 if(name==="uv")return attrib([[0,0],[2,0],[2,15],[0,15]]);
 return shell.getAttribute(name);
}};
const gp=P.facadeProfile(grad);
assertPlan(P.dormSillPlan(tallShell,gp),0);
assertPlan(P.dormSillPlan(tallShell,gp,20),30);
assertPlan(P.dormSillPlan(tallShell,{...gp,floors:21},20),0);
assert(P.dormSillPlan(tallShell,gp,20).every(q=>q.y>0&&q.y<45));
console.log("Graduate apartment group reference and bounded donor sill geometry passed");

 // The wide footprint envelope, quality and 12m hysteresis mirror the
 // existing Blender residence policy. A far sill never hides its shell.
 const lodEntry={x0:0,x1:40,z0:0,z1:20,near:false,detail:{visible:true}};
 const lodOther={x0:400,x1:440,z0:0,z1:20,near:false,detail:{visible:true}};
 const move=(x,z,quality)=>P.updateGraduateVerandaLOD([lodEntry,lodOther],{x,z},quality);
 move(100,10,"low");assert.equal(lodEntry.detail.visible,false);
 move(99,10,"low");assert.equal(lodEntry.detail.visible,true);
 move(111,10,"low");assert.equal(lodEntry.detail.visible,true);
 move(112,10,"low");assert.equal(lodEntry.detail.visible,false);
 move(100,10,"low");assert.equal(lodEntry.detail.visible,false);
 move(100,10,"high");assert.equal(lodEntry.detail.visible,true);
 move(167,10,"high");assert.equal(lodEntry.detail.visible,false);
 move(20,10,"low");assert.equal(lodEntry.detail.visible,true);
 move(400,10,"low");assert.equal(lodEntry.detail.visible,false);assert.equal(lodOther.detail.visible,true);
 move(NaN,10,"low");assert.equal(lodOther.detail.visible,true);
 console.log("Graduate veranda footprint LOD and hysteresis passed");
