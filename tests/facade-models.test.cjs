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
