const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("activities.js","utf8");
const c={PRPG:{}};vm.runInNewContext(source,c);const P=c.PRPG;
for(const rng of [()=>0,()=>.999,()=>.42,Math.random]){
 for(let j=0;j<10;j++){
  const m=P.festivalSnackRound(rng);assert.equal(m.length,4);
  let ok=false;for(let mask=1;mask<1<<P.FESTIVAL_SNACKS.length;mask++){const ids=[];for(let i=0;i<P.FESTIVAL_SNACKS.length;i++)if(mask>>i&1)ids.push(i);const v=P.festivalSnackScore(m,ids);if(!v.over&&v.happy===4){ok=true;break;}}assert.ok(ok);
 }
}
const m=Array.from({length:4},()=>({like:"단것",cant:"초코"}));
assert.equal(P.festivalSnackScore(m,[0]).happy,0);
assert.equal(P.festivalSnackScore(m,[2]).happy,4);
assert.equal(P.festivalSnackScore(m,[2]).score,115);
assert.equal(P.festivalSnackScore(m,[0,1,2,3,4]).score,0);
assert.equal(P.festivalSnackScore(m,[2,2]),null);
assert.equal(P.festivalSnackScore(m,[12]),null);
assert.equal(P.festivalSnackRecord(260,100),260);
assert.equal(P.festivalSnackRecord("260",250),250);
assert.equal(P.festivalSnackRecord(361,0),0);
console.log("festival snack solvability, scoring, preference and save passed");

class E{constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};this.events={};this.open=false;this.textContent=""}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,fn){this.events[k]=fn}showModal(){this.open=true}close(){this.open=false;this.events.close?.()}focus(){this.focused=true}}
const aside=new E("aside"),body=new E("body"),message=new E("div"),store=new Map([["postech.activities.v1","[\"pond\"]"],["postech.sciencewar.best.v1","5"]]);
const w={avatar:{visible:true},activeVehicle:null};
c.document={createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>message,body};
c.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};P.keys=new Set();
P.festivalSnackRound=()=>Array.from({length:4},()=>({n:"친구",like:"단것",cant:"초코"}));
P.initFestivalSnack(w);const d=body.children[0],open=aside.children[0],root=d.children[3];
w.activeVehicle={};open.onclick();assert.ok(!d.open&&message.textContent.includes("차량"));w.activeVehicle=null;
open.onclick();assert.ok(d.open);const firstStart=root.children[2];firstStart.onclick();
for(let i=0;i<3;i++){const old=root.children[3].children[2];old.onclick();assert.equal(root.children[3].children[2].attrs["aria-pressed"],"true");old.onclick();assert.equal(root.children[3].children[2].attrs["aria-pressed"],"true");const pay=root.children[4];pay.onclick();pay.onclick();assert.ok(root.children[0].textContent.includes("115점"));const next=root.children[2];next.onclick();next.onclick();}
assert.ok(root.children[0].textContent.includes("345점"));assert.equal(store.get("postech.festival.snack.best.v1"),"345");assert.ok(store.get("postech.activities.v1")==="[\"pond\"]"&&store.get("postech.sciencewar.best.v1")==="5");d.close();assert.ok(open.focused&&!d.open);open.onclick();assert.ok(root.children[0].textContent.includes("345"));
console.log("festival snack dialog and old saves passed");

// Stale detached cards and delayed native close events must not mutate a newer session.
root.children[2].onclick();
for(let i=0;i<3;i++){root.children[3].children[2].onclick();root.children[4].onclick();root.children[2].onclick();}
const retry=root.children[3],oldMenu=root.children[4];retry.onclick();const active=root.children;oldMenu.onclick();assert.equal(root.children,active);
d.close();open.onclick();const freshMenu=root.children;firstStart.onclick();retry.onclick();assert.equal(root.children,freshMenu);
root.children[2].onclick();d.events.close();root.children[3].children[2].onclick();assert.equal(root.children[3].children[2].attrs["aria-pressed"],"true");
d.close();assert.equal(store.get("postech.festival.snack.best.v1"),"345");
console.log("festival snack stale cards and delayed close passed");
