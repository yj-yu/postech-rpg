// KAIST timestamp adapter: busy render frames must not collapse a queued tap.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('player.js','utf8');
function setup(){
 let now=1000;
 const handlers={},buttonHandlers={},button={dataset:{key:'KeyW'},setPointerCapture(){},addEventListener(n,f){buttonHandlers[n]=f}};
 const document={querySelector:()=>null,addEventListener(){},querySelectorAll:()=>[button]};
 const PRPG={cameraMove:(x,z)=>[x,z],slideMove:(x,z,dx,dz)=>({x:x+dx,z:z+dz})};
 const w={avatar:{position:{x:0,y:1.1,z:0},visible:true},solids:[],ground:()=>0};
 PRPG.world=w;
 vm.runInNewContext(src,{PRPG,document,performance:{now:()=>now},addEventListener:(n,f)=>handlers[n]=f});
 PRPG.move(w,.02,1000);now=1060;
 const fire=(n,ts,extra={})=>handlers[n]({code:'KeyW',timeStamp:ts,target:{},preventDefault(){},...extra});
 const pointer=(n,ts)=>buttonHandlers[n]({pointerId:1,button:0,timeStamp:ts,preventDefault(){}});
 return {PRPG,w,fire,pointer,setNow:t=>now=t,step:()=>PRPG.move(w,.05,now)};
}
for(const kind of ['keyboard','pointer']){
 const h=setup();
 if(kind==='keyboard'){h.fire('keydown',1010);h.fire('keyup',1050);}
 else{h.pointer('pointerdown',1010);h.pointer('pointerup',1050);}
 h.step();
 assert(Math.abs(h.w.footTravel-8*.05*40/60)<1e-9,kind+' queued tap lost');
 assert.equal(h.PRPG.keys.size,0);
 h.setNow(1080);h.PRPG.move(h.w,.02,1080);assert.equal(h.w.footTravel,0);
}
{
 const h=setup();
 // A bad clock domain must fall back to dispatch time, not schedule a future key.
 h.fire('keydown',Date.now());h.step();assert.equal(h.w.footTravel,0);
 h.setNow(1080);h.PRPG.move(h.w,.02,1080);assert(Math.abs(h.w.footTravel-.16)<1e-9);
 h.fire('keyup',undefined);h.setNow(1100);h.PRPG.move(h.w,.02,1100);assert.equal(h.w.footTravel,0);
}
{
 const h=setup();
 // Out-of-order timestamps cannot rewind the ordered input queue.
 h.fire('keydown',1040);h.fire('keyup',1020);h.step();
 assert.equal(h.w.footTravel,0);assert.equal(h.PRPG.keys.size,0);
}
console.log('Queued keyboard/pointer timestamps, invalid clock and release passed');
