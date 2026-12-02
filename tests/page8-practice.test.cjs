const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("research-games.js","utf8"),c);
const P=c.PRPG;let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++},ok=a=>{assert.ok(a);checks++};
eq(P.page8Best(250,190),250);eq(P.page8Best(999,201),201);eq(P.page8Best("220",NaN),0);
for(const g of P.RESEARCH_GAMES)eq(P.researchScore(g,g.questions.map(q=>q[2])),3);
let seed=9283;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function bestSubset(st){
 let best=-1,chosen=[];
 for(let mask=0;mask<1<<st.opts.length;mask++){
  let p=st.start,cost=0,ids=[],valid=true;
  for(let i=0;i<st.opts.length;i++)if(mask>>i&1){const o=st.opts[i];if(o.cheat)valid=false;p-=o.p;cost+=o.cost;ids.push(i)}
  if(valid&&p<=8.0001){const score=Math.max(0,Math.round(100-cost*1.5-(8-p)*40));if(score>best){best=score;chosen=ids}}
 }
 return {score:best,chosen};
}
for(let n=0;n<30;n++){
 let finished=0,final=-1;const game=P.makePage8Game(rng,s=>{finished++;final=s});game.start();let total=0;
 for(let r=0;r<3;r++){
  const st=game.state;eq(st.round,r);eq(st.opts.length,7);eq(st.opts.filter(o=>o.cheat).length,2);
  const plan=bestSubset(st);ok(plan.score>=0);
  for(const i of plan.chosen)ok(game.key(String(i+1),true));
  game.buttons[0][1]();total+=plan.score;eq(st.score,total);eq(st.round,r+1);
  game.buttons[0][1]();eq(st.score,total);eq(st.round,r+1);
  game.step(1.81);
 }
 ok(game.state.over);eq(final,total);eq(finished,1);game.step(2);eq(finished,1);ok(total<=300);
}
const bad=P.makePage8Game(rng);bad.start();bad.key(String(bad.state.opts.findIndex(o=>o.cheat)+1),true);bad.buttons[0][1]();eq(bad.state.score,0);ok(bad.state.msg.includes("형식"));bad.step(1.81);bad.buttons[0][1]();eq(bad.state.score,0);ok(bad.state.msg.includes("초과"));
class E{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.events={};this.open=false;}
 append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attrs[k]=v}addEventListener(k,fn){this.events[k]=fn}
 showModal(){this.open=true}close(){this.open=false;this.events.close?.()}focus(){}
}
const body=new E("body"),aside=new E("aside"),message=new E("p"),storage=new Map([["postech.research.v1",'{"ethics":3}']]);
c.document={body,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>message};
c.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};P.keys=new Set(["KeyW"]);
const world={avatar:{visible:true},activeVehicle:{}};P.initPage8Game(world);
const dialog=body.children[0],open=aside.children[0],root=dialog.children[3];open.onclick();ok(!dialog.open);ok(message.textContent.includes("차량"));
world.activeVehicle=null;open.onclick();ok(dialog.open);eq(P.keys.size,0);root.children[1].onclick();
for(let r=0;r<3;r++){
 const choice=root.children[2].children[0],submit=root.children[3];choice.onclick();eq(choice.attrs["aria-pressed"],"true");choice.onclick();eq(choice.attrs["aria-pressed"],"false");
 submit.onclick();const next=root.children[2];submit.onclick();next.onclick();const heading=root.children[0].textContent;next.onclick();eq(root.children[0].textContent,heading);
}
ok(root.children[0].textContent.includes("결과"));eq(storage.get("postech.research.page8.best.v1"),"0");eq(storage.get("postech.research.v1"),'{"ethics":3}');
root.children[3].onclick();const stale=root.children[3];dialog.close();stale.onclick();ok(!dialog.open);open.onclick();ok(root.children[0].textContent.includes("최고"));
// Regression: separate tabs may update the shared localStorage after initialization.
const pageKey="postech.research.page8.best.v1";
dialog.close();storage.set(pageKey,"250");open.onclick();
ok(root.children[0].textContent.includes("250/300"));
root.children[1].onclick();storage.set(pageKey,"299");
for(let r=0;r<3;r++){root.children[3].onclick();root.children[2].onclick();}
eq(storage.get(pageKey),"299");ok(root.children[2].textContent.includes("최고 299점"));
root.children[4].onclick();ok(root.children[0].textContent.includes("299/300"));
storage.set(pageKey,'{"bad":true}');dialog.close();open.onclick();
ok(root.children[0].textContent.includes("299/300"));
storage.set(pageKey,"{broken");root.children[1].onclick();
for(let r=0;r<3;r++){root.children[3].onclick();root.children[2].onclick();}
eq(storage.get(pageKey),"299");eq(storage.get("postech.research.v1"),'{"ethics":3}');
dialog.close();
console.log("page8 direct port: "+checks+" assertions passed");
