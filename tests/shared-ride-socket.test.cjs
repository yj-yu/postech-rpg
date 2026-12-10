const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","multiplayer.js"),"utf8");
function scenario(source,assert,load,URL,URLSearchParams,config="",search=""){
 const PRPG={getVisited:()=>[],keys:new Set()},nodes=new Map(),sockets=[],events=[],timers=new Map();let timerId=0,failConstructor=false;
 const element=()=>({textContent:"",value:"1",children:[],dataset:{},dispatchEvent(e){assert.equal(typeof e.type,"string");return true},replaceChildren(){this.children=[]},append(c){this.children.push(c)}});
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},createElement:element,hidden:false};
 class WS{
   static OPEN=1;
   constructor(){if(failConstructor)throw Error("fixture");this.readyState=0;this.sent=[];sockets.push(this)}
   open(){this.readyState=1;this.onopen()}
   send(s){this.sent.push(JSON.parse(s))}
   receive(m){this.onmessage({data:JSON.stringify(m)})}
   close(){this.readyState=3;this.onclose?.()}
 }
 const ctx={PRPG,document,THREE:{},URL,URLSearchParams,Event:class Event{constructor(type){this.type=type}},location:{search},window:{POSTECH_SERVER:config},WebSocket:WS,localStorage:{getItem(){return null},setItem(){},removeItem(){}},clearTimeout(id){timers.delete(id)},setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id}};
 load(source,ctx);
 const w={D:{},avatar:{position:{x:0,z:0}},setMultiplayerVisits(){},clock:{enterOnline(){},leaveOnline(){}}};
 const identity={schema:1,mapSha256:"a".repeat(64),build:"b".repeat(40),count:15};
 let sendRide,allow=true;
 const bridge={connect(cap,id,ch){events.push(["connect",cap,id,ch]);if(!allow)return false;assert.equal(sendRide({t:"car",op:"sync"}),true);return true},receive(m){events.push(["receive",m.op])},reset(){events.push(["reset"]);assert.equal(sendRide({t:"car",op:"sync"}),false)},seatOf(){return null}};
 PRPG.initMultiplayer(w,{mapSha256:identity.mapSha256,expectedParking:identity,createRides({send}){sendRide=send;return bridge}});
 assert.equal(nodes.get("mp-server").value,search==="?server=off"?"":config);
 assert.equal(nodes.get("mp-status").textContent,config&&search!=="?server=off"?"혼자 하기 · 연결 버튼으로 접속":"혼자 하기 · 서버 주소를 입력한 후 연결하세요.");
 assert.equal(sockets.length,0);
 assert.equal(nodes.get("mp-create").disabled,true);
 assert.equal(nodes.get("mp-login").disabled,true);
 if(!config||search==="?server=off"){nodes.get("mp-connect").onclick();assert.equal(sockets.length,0);assert.match(nodes.get("mp-status").textContent,/서버 주소/);}
 const net=w.multiplayer,open=()=>{net.connect("ws://localhost:8788",1);const s=sockets.at(-1);s.open();return s};
 const you={id:"fictional-test",sid:"test",name:"fixture",blocks:[]};
 const welcome=(s,cars,auth=true,ch=1,parkingCatalog=identity)=>s.receive({t:"welcome",cars,ch,parkingCatalog,...(auth?{you}:{})});
 const car=s=>s.receive({t:"car",op:"sync",cars:[]});
 let a=open();assert.equal(a.sent[0].t,"hello");assert.equal(sendRide({t:"car",op:"sync"}),false);
 car(a);welcome(a,1,false);car(a);assert.equal(events.length,0);
 welcome(a,"1");car(a);assert.equal(events.length,0);
 a.receive({t:"created",cars:1,ch:1,you});car(a);assert.equal(events.length,0);assert.equal(net.you.id,you.id);
 a.receive({t:"created",cars:1,ch:1,you,parkingCatalog:identity});assert.deepEqual(events,[["connect",true,you.id,1]]);assert.equal(a.sent.at(-1).op,"sync");
 car(a);assert.equal(events.at(-1)[0],"receive");
 welcome(a,1,true,1,{...identity,mapSha256:"c".repeat(64)});assert.equal(events.at(-1)[0],"reset");const n=events.length;car(a);assert.equal(events.length,n);
 welcome(a,1);const b=open();assert.equal(events.at(-1)[0],"reset");const n2=events.length;car(a);a.onclose?.();assert.equal(events.length,n2);
 welcome(b,1,true,2,{...identity,build:"c".repeat(40)});car(b);assert.equal(events.length,n2);assert.equal(net.you.id,you.id);assert.equal(sendRide({t:"car",op:"sync"}),false);
 welcome(b,1,true,2);assert.deepEqual(events.at(-1),["connect",true,you.id,2]);car(b);assert.equal(events.at(-1)[0],"receive");
 welcome(b,0,true,2);assert.equal(events.at(-1)[0],"reset");welcome(b,1,true,2);
 b.receive({t:"kicked"});assert.equal(events.at(-1)[0],"reset");assert.equal(net.you,null);
 const c=open();allow=false;welcome(c,1);assert.deepEqual(events.slice(-2),[["connect",true,you.id,1],["reset"]]);const n3=events.length;car(c);assert.equal(events.length,n3);
 allow=true;welcome(c,1);c.close();assert.equal(events.at(-1)[0],"reset");assert.equal(net.you,null);
 const e=open();welcome(e,1);net.disconnect();assert.equal(events.at(-1)[0],"reset");assert.equal(net.you,null);assert.equal(sendRide({t:"car",op:"sync"}),false);
 assert.equal(nodes.get("mp-status").textContent,config&&search!=="?server=off"?"혼자 하기 · 연결 버튼으로 접속":"혼자 하기 · 서버 주소를 입력한 후 연결하세요.");
 PRPG.initMultiplayer(w);w.multiplayer.connect("ws://localhost:8788",1);const f=sockets.at(-1);f.open();welcome(f,1);car(f);assert.equal(f.sent.length,1);assert.equal(w.multiplayer.rides,undefined);
 assert.equal(timers.size,0);
 const nnet=w.multiplayer;
 function deadline(){const entry=[...timers.values()].find(t=>t.ms===10000);assert.ok(entry);return entry.fn}
 nnet.connect("ws://localhost:8788",1);const stalled=sockets.at(-1);const stale=deadline();
 stale();assert.equal(stalled.readyState,3);assert.equal(timers.size,0);assert.match(nodes.get("mp-status").textContent,/서버에 연결할 수 없습니다/);
 nnet.connect("ws://localhost:8788",1);const noWelcome=sockets.at(-1);noWelcome.open();deadline()();assert.equal(noWelcome.readyState,3);
 nnet.connect("ws://localhost:8788",1);const prior=deadline();nnet.connect("ws://localhost:8788",2);const current=sockets.at(-1);prior();assert.equal(current.readyState,0);assert.equal(timers.size,1);
 current.open();welcome(current,0,false,2);assert.equal(timers.size,0);assert.equal(nodes.get("mp-create").disabled,false);
 nnet.disconnect();nnet.connect("ws://localhost:8788",1);const cancelled=deadline();const closing=sockets.at(-1);nnet.disconnect();cancelled();assert.equal(closing.readyState,3);assert.equal(timers.size,0);
 failConstructor=true;nnet.connect("ws://localhost:8788",1);assert.equal(nodes.get("mp-status").textContent,"서버 연결 실패");assert.equal(timers.size,0);

}
scenario(source,assert,(s,c)=>vm.runInNewContext(s,c,{filename:"multiplayer.js"}),URL,URLSearchParams);
scenario(source,assert,(s,c)=>vm.runInNewContext(s,c,{filename:"multiplayer.js"}),URL,URLSearchParams,"wss://example.invalid/ws");
scenario(source,assert,(s,c)=>vm.runInNewContext(s,c,{filename:"multiplayer.js"}),URL,URLSearchParams,"wss://example.invalid/ws","?server=off");
console.log("Staged multiplayer socket ride capability, auth, stale socket and cleanup contract passed");
