/* Run from repository root: node tests/gpu-queue.test.cjs */
const fs=require("node:fs"),vm=require("node:vm");
let checks=0;
function check(ok,label){checks++;if(!ok)throw Error(label);}
class E{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.open=false;this.textContent="";}
 append(...c){this.children.push(...c);}
 replaceChildren(...c){this.children=c;}
 setAttribute(){}
 addEventListener(t,f){this.events[t]=f;}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
}
const body=new E("body"),aside=new E("aside"),msg=new E("p"),events={},docEvents={},frames=new Map();
const saved=new Map([["postech.research.v1",'{"gpu":3}'],["postech.research.page8.best.v1","220"],["postech.research.gpu.queue.best.v1","45"]]);
let serial=0;
const document={body,hidden:false,createElement:t=>new E(t),querySelector:()=>aside,getElementById:()=>msg,addEventListener:(t,f)=>{docEvents[t]=f;}};
const PRPG={keys:new Set()};
const env={PRPG,document,window:{addEventListener:(t,f)=>{(events[t]??=[]).push(f);}},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},requestAnimationFrame:f=>{frames.set(++serial,f);return serial;},cancelAnimationFrame:i=>frames.delete(i)};
vm.runInNewContext(fs.readFileSync("research-games.js","utf8"),env);
let g=PRPG.createGpuGame(()=>.1);g.start();
check(g.state.job.k===2&&g.state.job.u===1,"urgent upstream job");
g.key("1",true);check(g.state.cols[0].length===1,"place");
g.step(1.2);check(g.state.score===2&&g.state.done===1,"urgent double score");
g.step(2.3);check(g.state.lost===1,"expired job");
g=PRPG.createGpuGame(()=>.99);g.start();
check(g.state.job.u===5&&g.state.job.k===1,"ordinary job");
for(let i=0;i<3;i++)g.key("1",true);
check(g.state.cols[0].length===2&&g.state.lost===1,"capacity rejection");
for(let i=0;i<800;i++)g.step(.05);
if(!g.state.over)g.step(.001);
check(g.state.over,"40-second finish");
const done=g.state.done;g.key("2",true);check(g.state.done===done&&g.state.cols[1].length===0,"no assignment after finish");
for(const [a,b,c] of [[50,40,50],[40,60,60],[null,20,20],[999,2,2],[5,-1,5],[1.2,3,3]])check(PRPG.gpuRecord(a,b)===c,"record");
for(const quiz of PRPG.RESEARCH_GAMES)check(PRPG.researchScore(quiz,quiz.questions.map(q=>q[2]))===3,"old quiz");
const w={avatar:{visible:true},activeVehicle:{}};
PRPG.initGpuGame(w);
const open=aside.children[0],dialog=body.children[0],root=dialog.children[3];
open.onclick();check(!dialog.open,"vehicle blocked");
w.activeVehicle=null;PRPG.keys.add("w");open.onclick();check(dialog.open&&PRPG.keys.size===0,"open clears input");
check(root.children[0].textContent.includes("45"),"restored record");
const staleStart=root.children[1];dialog.close();open.onclick();const freshMenu=root.children;
staleStart.onclick();check(root.children===freshMenu&&frames.size===0,"detached start cannot start reopened menu");
root.children[1].onclick();check(frames.size===1,"one frame scheduled");
const grid=root.children[2];check(grid.children.length===4,"four controls");
let now=0;function tick(ms){now+=ms;const a=[...frames];frames.clear();for(const [,f] of a)f(now);}
tick(0);const before=root.children[0].textContent;
document.hidden=true;docEvents.visibilitychange();tick(50000);check(root.children[0].textContent===before,"hidden time frozen");
document.hidden=false;docEvents.visibilitychange();tick(0);check(root.children[0].textContent===before,"resume no catchup");
grid.children[0].onclick();check(grid.children[0].textContent.includes("1개"),"native assign");
function key(k,repeat){const e={key:k,repeat,preventDefault(){},stopImmediatePropagation(){}};for(const f of events.keydown??[])f(e);}
key("2",false);check(grid.children[1].textContent.includes("1개"),"numeric key");
key("2",true);check(grid.children[1].textContent.includes("1개"),"repeat ignored");
saved.set("postech.research.gpu.queue.best.v1","80"); // Another tab completed while this game was running.
tick(5000);check(root.children[0].textContent.startsWith("39초"),"visible stall limited to one second");
for(let i=0;i<157;i++)tick(250); // 4 FPS: elapsed time, not frame count, drives the round.
check(frames.size===0,"finish stops frame");
check(root.children[0].textContent.startsWith("배정 결과"),"finish renders");
check(saved.get("postech.research.gpu.queue.best.v1")==="80","other-tab best must survive");
check(root.children[2].textContent.includes("80"),"result displays shared best");
const staleReplay=root.children[3],staleMenu=root.children[4];
check(staleReplay.focused,"result focuses replay");
staleReplay.onclick();check(frames.size===1,"replay");
const liveRound=root.children;staleMenu.onclick();staleReplay.onclick();check(root.children===liveRound&&frames.size===1,"detached result buttons cannot interrupt replay");
dialog.close();check(frames.size===0&&open.focused,"close cleans up");
saved.set("postech.research.gpu.queue.best.v1","95");
open.onclick();check(root.children[0].textContent.includes("95"),"menu refreshes shared best");
const reopenedMenu=root.children;staleReplay.onclick();staleMenu.onclick();check(root.children===reopenedMenu&&frames.size===0,"detached result buttons cannot act on reopened menu");
dialog.close();saved.set("postech.research.gpu.queue.best.v1","{invalid");
open.onclick();check(root.children[0].textContent.includes("95"),"invalid storage keeps in-memory best");
dialog.close();
check(saved.get("postech.research.v1")==='{"gpu":3}'&&saved.get("postech.research.page8.best.v1")==="220","old saves intact");
console.log("GPU queue: "+checks+" checks passed");
