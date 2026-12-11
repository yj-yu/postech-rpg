const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../multiplayer.js'),'utf8');
function fixture(){
 const nodes=new Map(),storage=new Map(),sockets=[],timers=new Map();let nextTimer=0;
 // Minimal DOM double: textContent aggregates descendants, append accepts multiple nodes.
 const make=(tag='div')=>({tagName:tag.toUpperCase(),className:'',_text:'',value:'',children:[],dataset:{},events:[],
  get textContent(){return this._text+this.children.map(n=>n.textContent).join('')},
  set textContent(v){this._text=String(v);this.children=[]},
  dispatchEvent(e){this.events.push(e.type);return true},replaceChildren(){this.textContent=''},
  append(...nodes){this.children.push(...nodes)},get firstElementChild(){const n=this.children[0];return n&&{remove:()=>this.children.shift()}}
 });
 const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 class WS{static OPEN=1;constructor(url){this.url=url;this.readyState=1;sockets.push(this)}send(s){this.sent=s}close(){this.readyState=3;this.onclose?.()}receive(m){this.onmessage({data:JSON.stringify(m)})}}
 const w={D:{prototype:false},clock:{enterOnline(){},leaveOnline(){}},setMultiplayerVisits(v){this.visits=v}};
 const PRPG={getVisited:()=>new Set(),keys:new Set()};
 const sandbox={PRPG,THREE:{},URL,URLSearchParams,Event,location:{search:''},window:{},document:{getElementById:$,createElement:make,createTextNode:text=>({textContent:String(text)})},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},WebSocket:WS,setTimeout:(fn,delay)=>{const n=++nextTimer;timers.set(n,{fn,delay});return n},clearTimeout:n=>timers.delete(n)};
 vm.runInNewContext(source,sandbox);PRPG.initMultiplayer(w);
 const url='ws://localhost:8787',key='postech.net.v1:'+url+'/ws';
 function connect(){w.multiplayer.connect(url);return sockets.at(-1)}
 function authenticate(ws){ws.receive({t:'welcome',ch:1,clock:{ms:10000},now:Date.now(),you:{id:'test',sid:'synthetic',name:'Test',saveAt:0},tok:'synthetic-test-token',chars:[]})}
 return {w,$,timers,storage,sockets,key,connect,authenticate};
}
for(const [event,notice] of [['kicked','다른 기기에서 같은 캐릭터로 접속'],['conflict','저장 충돌 · 서버 기록을 다시 불러오세요']]){
 const f=fixture(),ws=f.connect();f.authenticate(ws);
 assert(f.$('mp-id').textContent.includes('Test'));
 ws.receive({t:event});
 assert.equal(f.$('mp-status').textContent,notice);
 assert.equal(f.$('mp-id').textContent,'');
 assert.equal(f.w.multiplayer.you,null);
 assert.equal(f.w.visits,null);
 assert.equal(f.$('mp-save').disabled,true);
 assert.equal(f.timers.size,0);
 const again=f.connect();f.authenticate(again);
 assert.match(f.$('mp-status').textContent,/접속 · 채널/);
}
{
 const f=fixture(),ws=f.connect();f.authenticate(ws);
 ws.close();assert.equal(f.$('mp-id').textContent,'');assert.equal(f.timers.size,1);
 for(let i=0;i<5;i++){const [n,t]=[...f.timers.entries()][0];assert.equal(t.delay,1000*2**i);f.timers.delete(n);t.fn();f.sockets.at(-1).close()}
 assert.equal(f.timers.size,0);
 const manual=f.connect();manual.close();assert.equal([...f.timers.values()][0].delay,1000);
}
{
 const f=fixture(),ws=f.connect();f.authenticate(ws);ws.receive({t:'err',code:'banned'});assert.equal(f.storage.has(f.key),false);
}
// The actual socket receive path must signal only fresh, remote, unblocked live chat.
{
 const f=fixture(),ws=f.connect(),log=f.$('mp-chat-log');
 ws.receive({t:'welcome',ch:1,you:{id:'test',sid:'synthetic',name:'Test',blocks:['blocked']},chars:[],chat:[{id:'other',m:'history'}]});
 assert.equal(log.events.at(-1),'postech-chat-reset');
 assert.equal(log.events.filter(e=>e==='postech-chat-incoming').length,0);
 assert.equal(log.children.length,1);
 for(const m of [
  {id:'test',m:'self'}, {id:'other',m:'system',sys:true},
  {id:'other',m:'quiet',quiet:true}, {id:'other',m:'stale',at:Date.now()-30000},
  {id:'blocked',m:'blocked'}, {m:'anonymous'}
 ])ws.receive({t:'chat',...m});
 assert.equal(log.events.filter(e=>e==='postech-chat-incoming').length,0);
 assert.equal(log.children.some(n=>n.textContent.includes('blocked')),false);
 ws.receive({t:'chat',id:'other',m:'fresh',at:Date.now()});
 assert.equal(log.events.filter(e=>e==='postech-chat-incoming').length,1);
 assert.equal(log.events.at(-1),'postech-chat-incoming');
 const literal='<img src=x onerror=alert(1)>';
 ws.receive({t:'chat',id:'other',name:literal,m:literal,scope:'near'});
 const near=log.children.at(-1);
 assert.equal(near.className,'near');
 assert.equal(near.children[0].tagName,'B');
 assert.equal(near.children[0].textContent,literal);
 assert.equal(near.textContent,literal+': '+literal);
 ws.receive({t:'chat',id:'other',m:'system only',sys:true});
 const system=log.children.at(-1);
 assert.equal(system.className,'sys');
 assert.equal(system.children.length,0);
 assert.equal(system.textContent,'system only');
 f.w.multiplayer.disconnect();
 assert.equal(log.events.at(-1),'postech-chat-reset');
}
console.log('multiplayer recovery and live chat event filtering/reset checks passed');
