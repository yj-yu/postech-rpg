const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../game-clock.js'),'utf8');
function client(now,solo){
 const nodes=new Map(),store=new Map([['postech.clock.v1',JSON.stringify({tmin:solo})]]),w={},keys=[];
 const state={now,modal:false};
 class FakeDate extends Date{static now(){return state.now}}
 const context={PRPG:{},Date:FakeDate,document:{getElementById(id){if(!nodes.has(id))nodes.set(id,{classList:{toggle(){}}});return nodes.get(id)},querySelector(){return state.modal?{}:null}},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},addEventListener:(event,fn)=>keys.push(fn)};
 vm.runInNewContext(src,context);const tick=context.PRPG.initGameClock(w);return {state,nodes,store,w,tick,keys};
}
const now=Date.UTC(2026,11,2),a=client(now-5000,500),b=client(now+6000,3900);
a.w.clock.setSpeed(8);b.w.clock.setSpeed(0);
const soloA=a.w.clock.epoch(),soloB=b.w.clock.epoch();
a.w.clock.enterOnline(now);b.w.clock.enterOnline(now);
assert.equal(a.w.clock.epoch(),b.w.clock.epoch());assert.equal(a.w.clock.speed,1);assert.equal(b.w.clock.speed,1);assert(a.w.clock.synced);
for(const id of ['sp0','spDn','spv','spUp'])assert.equal(a.nodes.get(id).disabled,true);
a.w.clock.setSpeed(32);a.nodes.get('sp0').onclick();assert.equal(a.w.clock.speed,1);
const online=a.w.clock.epoch();a.w.uiPaused=true;a.state.modal=true;a.state.now+=10000;b.state.now+=10000;a.tick(20);b.tick(0);
assert.equal(a.w.clock.epoch(),online+60000);assert.equal(a.w.clock.epoch(),b.w.clock.epoch());assert.equal(JSON.parse(a.store.get('postech.clock.v1')).tmin,500);
a.w.clock.leaveOnline();b.w.clock.leaveOnline();assert.equal(a.w.clock.epoch(),soloA);assert.equal(b.w.clock.epoch(),soloB);assert.equal(a.w.clock.speed,8);assert.equal(b.w.clock.speed,0);assert.equal(a.nodes.get('sp0').disabled,false);
a.w.clock.enterOnline(null);assert.equal(a.w.clock.speed,1);assert.equal(a.w.clock.synced,false);assert.match(a.nodes.get('spNote').textContent,/미확인/);a.w.clock.leaveOnline();
console.log('POSTECH shared clock: different device clocks, fixed 1x, modal time, solo isolation and fallback passed');
