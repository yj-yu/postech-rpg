"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const P={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../activities.js"),"utf8"),{PRPG:P});

function runTests(P, assert){
 let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++;}, ok=v=>{assert.ok(v);checks++;};
 const g=P.createRecruitGame(()=>.6);g.start();const st=g.state;
 eq(st.want.length,3);eq(new Set(st.want).size,3);
 const take=g.buttons[0][1],pass=g.buttons[1][1];
 st.f={sus:false,tag:st.want[0],t:"test"};take();eq(st.score,15);eq(st.got.length,1);
 st.f={sus:true,t:"test"};pass();eq(st.score,25);
 st.f={sus:true,t:"test"};take();eq(st.score,5);eq(st.sus,1);
 st.f={sus:false,tag:"not wanted",t:"test"};take();eq(st.score,0);eq(st.junk,1);
 st.f={sus:true,t:"test"};take();eq(st.score,0);
 st.score=20;st.f={sus:true,t:"test"};st.ft=.01;g.step(.02);eq(st.score,10);
 st.f={sus:false,tag:st.want[0],t:"test"};pass();eq(st.score,10);
 eq(g.key("ArrowLeft",true,true),false);
 g.step(35);eq(st.over,true);const score=st.score;take();pass();eq(st.score,score);
 const win=P.createRecruitGame(()=>.4);win.start();
 for(const tag of win.state.want){win.state.f={sus:false,tag,t:"test"};win.buttons[0][1]();}
 win.step(35);eq(win.state.badge,true);ok(win.state.result.includes("세 곳"));
 const rates=[.0,.19,.2,.54,.55,.99];
 for(const r of rates){const q=P.createRecruitGame(()=>r);q.start();eq(q.state.f.sus,r<.2);if(r>=.2)eq(q.state.want.includes(q.state.f.tag),r<.55);}
 for(const bad of [-1,NaN,Infinity,"100",null,2201,1.5,{},[]])eq(P.clubRecord(bad,20),20);
 eq(P.clubRecord(90,20),90);eq(P.clubRecord(0,0),0);
 eq(P.scienceWarRecord(3,2),3);eq(P.penaltyRecord(4,3),4);
 return checks;
}

console.log("club recruit checks:",runTests(P,assert));

function runDialogTests(code,assert){
 let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++;},ok=v=>{assert.ok(v);checks++;};
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.open=false;this.textContent="";}
  append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;}
  setAttribute(){}addEventListener(k,fn){this.events[k]=fn;}
  showModal(){this.open=true;}close(){this.open=false;this.events.close?.();}
  focus(){this.focused=true;}
 }
 const body=new E("body"),aside=new E("aside"),msg=new E("p"),events={},docEvents={},frames=new Map();
 const storage=new Map([["postech.activities.v1","[\"pond\"]"],["postech.club.recruit.best.v1","20"]]);let counter=0,now=0;
 const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg,addEventListener:(k,fn)=>docEvents[k]=fn};
 const window={addEventListener:(k,fn)=>events[k]=fn};
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const requestAnimationFrame=fn=>{frames.set(++counter,fn);return counter;},cancelAnimationFrame=id=>frames.delete(id);
 const P={keys:new Set(["w"])};
 new Function("PRPG","document","window","localStorage","requestAnimationFrame","cancelAnimationFrame",code)(P,document,window,localStorage,requestAnimationFrame,cancelAnimationFrame);
 const w={avatar:{visible:false}};P.initClubRecruit(w);
 const open=aside.children[0],dialog=body.children[0],root=dialog.children[5];
 open.onclick();eq(dialog.open,false);ok(msg.textContent.includes("차량"));
 w.avatar.visible=true;open.onclick();eq(dialog.open,true);eq(P.keys.size,0);eq(root.children.length,2);
 const staleStart=root.children[1];staleStart.onclick();eq(frames.size,1);
 const staleTake=root.children[4];
 // Native buttons still receive normal keyboard activation, but a held key
 // cannot auto-accept the next flyer or activate the replay/menu controls.
 function keyEvent(type,key,repeat){const e={key,repeat,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};events[type](e);return e;}
 for(const key of ["Enter"," "]){
  const repeated=keyEvent("keydown",key,true);eq(repeated.prevented,true);eq(repeated.stopped,true);
  eq(keyEvent("keydown",key,false).prevented,false);eq(keyEvent("keyup",key,false).prevented,false);
 }
 const beforeRepeat=root.children[1].textContent;
 eq(keyEvent("keydown","ArrowLeft",true).prevented,true);
 eq(root.children[1].textContent,beforeRepeat);
 const frame=(dt=250)=>{now+=dt;const f=[...frames];frames.clear();for(const [,fn] of f)fn(now);};
 frame();const startClock=root.children[1].textContent;
 document.hidden=true;docEvents.visibilitychange();for(let i=0;i<10;i++)frame();eq(root.children[1].textContent,startClock);
 document.hidden=false;docEvents.visibilitychange();frame();eq(root.children[1].textContent,startClock);
 root.children[4].onclick();const after=root.children[1].textContent;root.children[4].onclick();eq(root.children[1].textContent,after);
 for(let i=0;i<145;i++)frame();
 eq(frames.size,0);ok(root.children[0].textContent.includes("최고"));ok(Number(storage.get("postech.club.recruit.best.v1"))>=20);eq(storage.get("postech.activities.v1"),"[\"pond\"]");
 const retry=root.children[1],menuButton=root.children[2];retry.onclick();eq(frames.size,1);
 const replay=root.children,scoreBefore=root.children[1].textContent;menuButton.onclick();staleTake.onclick();eq(root.children,replay);eq(root.children[1].textContent,scoreBefore);
 dialog.close();eq(frames.size,0);eq(open.focused,true);
 open.onclick();eq(dialog.open,true);eq(root.children.length,2);const newMenu=root.children;staleStart.onclick();retry.onclick();eq(root.children,newMenu);
 // Delayed native close after reopening must not cancel the new RAF loop.
 newMenu[1].onclick();eq(frames.size,1);dialog.events.close();eq(frames.size,1);frame();eq(frames.size,1);dialog.close();eq(frames.size,0);
 return checks;
}

console.log("club recruit dialog checks:",runDialogTests(fs.readFileSync(path.join(__dirname,"../activities.js"),"utf8"),assert));
