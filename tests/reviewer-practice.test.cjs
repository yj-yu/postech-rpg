/* Run: node tests/reviewer-practice.test.cjs */
function run(source){
 let checks=0;const check=(ok,label)=>{checks++;if(!ok)throw Error(label);};
 class E{constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.open=false;this.textContent="";}append(...c){this.children.push(...c);}replaceChildren(...c){this.children=c;}setAttribute(){}addEventListener(t,f){this.events[t]=f;}focus(){this.focused=true;}showModal(){this.open=true;}close(){this.open=false;this.events.close?.();}}
 const body=new E("body"),aside=new E("aside"),msg=new E("p"),events={},docEvents={},frames=new Map(),saved=new Map([["postech.research.v1",'{"review":3}'],["postech.research.reviewer.best.v1","4"]]);let serial=0;
 const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg,addEventListener:(t,f)=>{docEvents[t]=f;}};
 const PRPG={keys:new Set()},window={addEventListener:(t,f)=>{(events[t]??=[]).push(f);}},localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 const requestAnimationFrame=f=>{frames.set(++serial,f);return serial;},cancelAnimationFrame=i=>frames.delete(i);
 new Function("PRPG","document","window","localStorage","requestAnimationFrame","cancelAnimationFrame",source)(PRPG,document,window,localStorage,requestAnimationFrame,cancelAnimationFrame);
 for(const value of [2,1,-1]){
  const g=PRPG.createReviewerGame(()=>.99);g.start();const qs=new Set();
  for(let i=0;i<6;i++){qs.add(g.state.q[0]);const index=g.state.opts.findIndex(o=>o[1]===value);g.key(String(index+1),true);g.key(String(index+1),true);check(g.state.k===i+1,"single answer during feedback");g.step(1.2);}
  check(qs.size===6,"unique prompts");check(g.state.over&&g.state.score===Math.max(0,value*6),"final score");check(g.state.log.length===6,"six answers");
 }
 const g=PRPG.createReviewerGame(()=>.01);g.start();for(let i=0;i<6;i++){g.step(10.01);check(g.state.k===i+1&&g.state.log[i]===0,"timeout");g.step(1.3);}check(g.state.over&&g.state.score===0,"timeout finish");
 for(const [a,b,c] of [[12,0,12],[5,10,10],[null,3,3],[99,2,2],[2.5,-1,0]])check(PRPG.reviewerRecord(a,b)===c,"record");
 const w={avatar:{visible:true},activeVehicle:{}};PRPG.initReviewerGame(w);
 const open=aside.children[0],dialog=body.children[0],root=dialog.children[3];open.onclick();check(!dialog.open,"vehicle blocked");w.activeVehicle=null;PRPG.keys.add("w");open.onclick();check(dialog.open&&PRPG.keys.size===0,"open");check(root.children[0].textContent.includes("4/12"),"old best");const staleStart=root.children[1];dialog.close();open.onclick();const freshMenu=root.children;staleStart.onclick();check(root.children===freshMenu&&frames.size===0,"detached start rejected after reopening");root.children[1].onclick();check(frames.size===1,"one frame");
 let now=0;function tick(ms){now+=ms;const a=[...frames];frames.clear();for(const [,f] of a)f(now);}
 tick(0);const before=root.children[0].textContent;document.hidden=true;docEvents.visibilitychange();tick(50000);check(root.children[0].textContent===before,"hidden timer paused");root.children[2].children[0].onclick();check(root.children[0].textContent===before,"hidden input ignored");document.hidden=false;docEvents.visibilitychange();tick(0);tick(5000);check(root.children[0].textContent.startsWith("9초"),"visible stall limited to one second");
 const group=root.children[2],old=group.children[0];old.onclick();check(root.children[0].textContent.includes("답변 1/6"),"button answer");old.onclick();check(root.children[0].textContent.includes("답변 1/6"),"duplicate answer");
 for(let i=0;i<5;i++)tick(250);check(group.children[0]!==old,"next prompt");old.onclick();check(root.children[0].textContent.includes("답변 1/6"),"stale choice rejected");
 function key(k,repeat){const e={key:k,repeat,preventDefault(){},stopImmediatePropagation(){}};for(const f of events.keydown??[])f(e);}
 key("2",true);check(root.children[0].textContent.includes("답변 1/6"),"repeat ignored");key("2",false);check(root.children[0].textContent.includes("답변 2/6"),"numeric input");
 saved.set("postech.research.reviewer.best.v1","12");for(let i=0;i<200&&frames.size;i++)tick(250);
 check(frames.size===0&&root.children[0].textContent.startsWith("답장 결과"),"finish");check(saved.get("postech.research.reviewer.best.v1")==="12","other tab best preserved");check(saved.get("postech.research.v1")==='{"review":3}',"legacy score preserved");
 const staleReplay=root.children[3],staleMenu=root.children[4];check(staleReplay.focused,"replay focused");staleReplay.onclick();check(frames.size===1,"replay");const liveRound=root.children;staleReplay.onclick();staleMenu.onclick();check(root.children===liveRound&&frames.size===1,"detached result actions cannot interrupt replay");dialog.close();check(frames.size===0&&open.focused,"cleanup");
 open.onclick();check(root.children[0].textContent.includes("12/12"),"reopen best");const reopened=root.children;staleReplay.onclick();staleMenu.onclick();check(root.children===reopened&&frames.size===0,"detached result actions rejected after reopening");dialog.close();return checks;
}
console.log("Reviewer practice: "+run(require("node:fs").readFileSync("research-games.js","utf8"))+" checks passed");
