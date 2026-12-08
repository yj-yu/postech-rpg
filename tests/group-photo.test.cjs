"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../activities.js"),"utf8"),P={};vm.runInNewContext(code,{PRPG:P});

function run(P,eq,ok){
 const g=P.createPhotoGame(()=>.1);g.start();const s=g.state;
 eq(s.ppl.length,12);eq(s.ppl.filter(p=>p.shut).length,12);
 const wake=()=>{for(const p of s.ppl)g.tap(p.x,p.y);};
 wake();eq(s.ppl.filter(p=>p.shut).length,0);g.buttons[0][1]();eq(s.score,100);
 g.buttons[0][1]();eq(s.shots,1);
 g.step(.51);wake();g.buttons[0][1]();eq(s.score,200);
 g.step(.51);wake();g.buttons[0][1]();eq(s.score,300);eq(s.over,true);eq(s.badge,true);
 g.buttons[0][1]();eq(s.shots,3);
 const bad=P.createPhotoGame(()=>.1);bad.start();bad.step(30);eq(bad.state.shots,3);eq(bad.state.score,0);eq(bad.state.over,true);
 const partial=P.createPhotoGame(()=>.1);partial.start();for(const p of partial.state.ppl.slice(0,10))partial.tap(p.x,p.y);partial.buttons[0][1]();eq(partial.state.score,50);
 for(const v of [-1,301,NaN,Infinity,null,"300",{},[],1.5])eq(P.photoRecord(v,100),100);
 eq(P.photoRecord(300,0),300);eq(P.photoRecord(90,120),120);eq(P.photoRecord(90,400),90);
 for(let i=0;i<50;i++){const g=P.createPhotoGame();g.start();for(let k=0;k<120&&!g.state.over;k++)g.step(.25);eq(g.state.shots,3);ok(g.state.score>=0&&g.state.score<=300);}
}
function ui(code,eq,ok){
 class E{constructor(t){this.tag=t;this.children=[];this.events={};this.open=false;this.textContent="";}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}setAttribute(){}addEventListener(k,f){this.events[k]=f}showModal(){this.open=true}close(){this.open=false;this.events.close()}focus(){this.focused=true}}
 const body=new E("body"),aside=new E("aside"),msg=new E("p"),frames=new Map(),docEvents={},events={};
 const storage=new Map([["postech.activities.v1",'["pond"]'],["postech.group.photo.best.v1","100"]]);let count=0,now=0;
 const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg,addEventListener:(k,f)=>docEvents[k]=f};
 const window={addEventListener:(k,f)=>events[k]=f};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const P={keys:new Set(["w"])};
 new Function("PRPG","document","window","localStorage","requestAnimationFrame","cancelAnimationFrame",code)(P,document,window,localStorage,f=>{frames.set(++count,f);return count},id=>frames.delete(id));
 const w={avatar:{visible:true},activeVehicle:{}};P.initGroupPhoto(w);
 const open=aside.children[0],d=body.children[0],root=d.children[5];
 open.onclick();eq(d.open,false);ok(msg.textContent.includes("차량"));w.activeVehicle=null;
 open.onclick();eq(d.open,true);eq(P.keys.size,0);
 let prevented=0,stopped=0;events.keydown({key:"Enter",repeat:true,preventDefault(){prevented++},stopImmediatePropagation(){stopped++}});eq(prevented,1);eq(stopped,1);events.keydown({key:"Enter",repeat:false,preventDefault(){prevented++},stopImmediatePropagation(){stopped++}});eq(prevented,1);eq(stopped,2);const firstStart=root.children[1];firstStart.onclick();eq(frames.size,1);eq(root.children[1].children.length,12);
 const frame=()=>{now+=250;const f=[...frames];frames.clear();for(const [,fn] of f)fn(now);};frame();
 const before=root.children[0].textContent;document.hidden=true;docEvents.visibilitychange();for(let i=0;i<10;i++)frame();eq(root.children[0].textContent,before);
 document.hidden=false;docEvents.visibilitychange();frame();eq(root.children[0].textContent,before);
 for(const b of root.children[1].children)b.onclick();root.children[3].onclick();ok(root.children[0].textContent.includes("1/3장"));
 root.children[3].onclick();ok(root.children[0].textContent.includes("1/3장"));
 for(let i=0;i<121;i++)frame();eq(frames.size,0);ok(root.children[0].textContent.includes("최고"));ok(Number(storage.get("postech.group.photo.best.v1"))>=100);eq(storage.get("postech.activities.v1"),'["pond"]');
 const retry=root.children[1],oldMenu=root.children[2];retry.onclick();eq(frames.size,1);const stale=root.children[3];
 const playing=root.children;oldMenu.onclick();eq(root.children,playing);eq(frames.size,1);
 d.close();eq(frames.size,0);eq(open.focused,true);stale.onclick();eq(frames.size,0);
 open.onclick();eq(root.children.length,2);const fresh=root.children;firstStart.onclick();retry.onclick();oldMenu.onclick();eq(root.children,fresh);eq(frames.size,0);
 root.children[1].onclick();eq(frames.size,1);d.close();eq(frames.size,0);
}

run(P,assert.equal,assert.ok);ui(code,assert.equal,assert.ok);console.log("group photo checks passed");
