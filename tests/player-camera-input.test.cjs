const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
function verify(load, assert) {
  for (const hasOrientation of [true,false]) {
    const target=()=>({listeners:new Map(),addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn)},fire(type,event={}){for(const fn of this.listeners.get(type)||[])fn(event)}});
    const window=target(),doc=target(),cv=target(),btn=target(),orientation=target();
    doc.querySelector=()=>null;doc.querySelectorAll=()=>[];doc.getElementById=()=>btn;cv.setPointerCapture=()=>{};
    let now=1000, gaitRun=null, gaitPhase=0, gaitAmount=0;
    const P={humanGait(_student,phase,run,_air,amount){gaitRun=run;gaitPhase=phase;gaitAmount=amount}};
    const globals={PRPG:P,document:doc,addEventListener:window.addEventListener.bind(window),screen:hasOrientation?{orientation}:{},performance:{now:()=>now}};
    load("camera.js",globals);load("player.js",globals);load("collision.js",globals);
    const w={renderer:{domElement:cv},avatar:{position:{x:0,y:1.1,z:0},visible:true},student:{rotation:{y:0}},solids:[],bounds:104,vehicles:[],camera:{position:{set(){}},lookAt(){}}};P.world=w;
    const update=P.initView(w),key=(type,code,repeat=false)=>window.fire(type,{code,repeat,target:{matches:()=>false},preventDefault(){}});
    key("keydown","ShiftLeft");update(.05,false);assert.equal(gaitRun,true);
    key("keyup","ShiftLeft");update(.05,false);assert.equal(gaitRun,false);
    // Actual POSTECH touch-stick.js publishes axes with run=false; donor uses >.95.
    P.setWalkStick(0,-.8,false);update(.05,false);assert.equal(gaitRun,false);
    P.setWalkStick(0,-1,false);update(.05,false);assert.equal(gaitRun,true);
    P.setWalkStick(.6,.8,false);update(.05,false);assert.equal(gaitRun,true);
    P.setWalkStick(0,0,false);update(.05,false);assert.equal(gaitRun,false);
    key("keydown","KeyW");key("keyup","KeyW");now+=150;key("keydown","KeyW");update(.05,false);assert.equal(gaitRun,true);
    key("keyup","KeyW");update(.05,false);assert.equal(gaitRun,false);
    key("keydown","KeyW");assert.equal(P.keys.has("KeyW"),true);window.fire("blur");key("keydown","KeyW",true);assert.equal(P.keys.has("KeyW"),false);
    key("keyup","KeyW");key("keydown","KeyW");assert.equal(P.keys.has("KeyW"),true);
    P.setWalkStick(0,-1,true);cv.fire("pointerdown",{pointerType:"touch",pointerId:3,clientX:0,clientY:0});
    cv.fire("pointermove",{pointerId:3,clientX:20,clientY:0});assert.notEqual(w.view.yaw,0);
    const before=w.view.yaw;
    if(hasOrientation)orientation.fire("change");else window.fire("orientationchange");
    assert.equal(P.keys.size,0);assert.equal(P.isFootRunning(),false);
    cv.fire("pointermove",{pointerId:3,clientX:40,clientY:0});assert.equal(w.view.yaw,before);
    key("keydown","KeyW",true);assert.equal(P.keys.size,0);
    key("keyup","KeyW");key("keydown","ShiftLeft");w.activeVehicle={heading:0,speed:0};update(.05,true);assert.equal(gaitRun,false);
    window.fire("pagehide");assert.equal(P.keys.size,0);
    // Root relocation during driving and dismount must not count as footsteps.
    w.avatar.position.x=40;update(.05,true);w.activeVehicle=null;w.avatar.position.x=43;update(.05,false);
    assert.equal(gaitPhase,0);assert.equal(gaitAmount,0);
    // Real movement, including a complete tap between frames, drives donor phase.
    P.move(w,.05,now);key("keydown","KeyW");now+=25;key("keyup","KeyW");now+=25;
    P.move(w,.05,now);const travel=w.footTravel;assert.ok(travel>.19&&travel<.21);
    update(.05,false);assert.ok(Math.abs(gaitPhase-travel*1.6)<1e-9);assert.ok(gaitAmount>0);
    const phase=gaitPhase;update(.05,false);assert.equal(gaitPhase,phase);
    w.avatar.position.x+=10;update(.05,false);assert.equal(gaitPhase,phase);
    // Against the map edge, held movement cannot advance the gait.
    w.view.yaw=0;w.avatar.position.x=104;w.avatar.position.z=0;key("keydown","KeyD");now+=50;P.move(w,.05,now);update(.05,false);assert.ok(Math.abs(gaitPhase-phase)<1e-8);key("keyup","KeyD");
  }
}

verify((path,globals)=>vm.runInNewContext(fs.readFileSync(path,"utf8"),globals),assert);
console.log("Player/camera input: keyboard, stick and double-tap sprint gait; repeat suppression; both rotation paths; vehicle and pagehide passed");
