const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../multiplayer.js'),'utf8');
function fixture(){
 const nodes=new Map(),storage=new Map(),sockets=[],timers=new Map();let nextTimer=0;
 const make=()=>({textContent:'',value:'',children:[],dataset:{},replaceChildren(){this.children=[]},append(n){this.children.push(n)}});
 const $=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 class WS{static OPEN=1;constructor(url){this.url=url;this.readyState=1;sockets.push(this)}send(s){this.sent=s}close(){this.readyState=3;this.onclose?.()}receive(m){this.onmessage({data:JSON.stringify(m)})}}
 const w={D:{prototype:false},clock:{enterOnline(){},leaveOnline(){}},setMultiplayerVisits(v){this.visits=v}};
 const PRPG={getVisited:()=>new Set(),keys:new Set()};
 const sandbox={PRPG,THREE:{},URL,URLSearchParams,location:{search:''},window:{},document:{getElementById:$,createElement:make},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},WebSocket:WS,setTimeout:(fn,delay)=>{const n=++nextTimer;timers.set(n,{fn,delay});return n},clearTimeout:n=>timers.delete(n)};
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
console.log('multiplayer terminal notices, stale identity, reconnect cap and banned token cleanup passed');
