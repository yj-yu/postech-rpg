const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const handlers={},docHandlers={},btnHandlers={};let modal=false;
const button={dataset:{key:"KeyW"},addEventListener:(t,f)=>btnHandlers[t]=f,setPointerCapture(){}};
const doc={hidden:false,querySelector:()=>modal?{}:null,querySelectorAll:()=>[button],addEventListener:(t,f)=>docHandlers[t]=f};
const ctx={PRPG:{},document:doc,addEventListener:(t,f)=>handlers[t]=f};vm.createContext(ctx);vm.runInContext(fs.readFileSync("player.js","utf8"),ctx);
const k=ctx.PRPG.keys;const ev=(code,match=false)=>({code,target:{matches:()=>match},preventDefault(){}});const touch=id=>({pointerId:id,button:0,preventDefault(){}});
handlers.keydown(ev("KeyW"));handlers.keydown(ev("ArrowUp"));handlers.keyup(ev("KeyW"));assert(k.has("KeyW"));handlers.keyup(ev("ArrowUp"));assert(!k.has("KeyW"));
handlers.keydown(ev("KeyW"));btnHandlers.pointerdown(touch(1));btnHandlers.pointerup(touch(1));assert(k.has("KeyW"));handlers.keyup(ev("KeyW"));assert(!k.has("KeyW"));
btnHandlers.pointerdown(touch(1));btnHandlers.pointerdown(touch(2));btnHandlers.pointercancel(touch(1));assert(k.has("KeyW"));btnHandlers.lostpointercapture(touch(2));assert(!k.has("KeyW"));
handlers.keydown(ev("Space",true));assert(!k.has("Space"));handlers.keydown(ev("KeyW"));doc.hidden=true;docHandlers.visibilitychange();assert.equal(k.size,0);
handlers.keydown(ev("KeyW"));k.clear();handlers.keydown(ev("KeyW"));assert(k.has("KeyW"));handlers.blur();assert.equal(k.size,0);
// Descendant focus and Space activation must not leak into the game.
const nestedEditor={matches:()=>false,closest:s=>s.includes("[contenteditable=true]")?{}:null};
const nestedButton={matches:()=>false,closest:s=>s.includes("button")?{}:null};
handlers.keydown(ev("KeyW"));docHandlers.focusin({target:nestedEditor});assert.equal(k.size,0);
handlers.keydown({...ev("KeyW"),target:nestedEditor});assert.equal(k.size,0);
handlers.keydown({...ev("Space"),target:nestedButton});assert.equal(k.size,0);
// Failed pointer capture does not throw or steal an independent keyboard owner.
handlers.keydown(ev("KeyW"));button.setPointerCapture=()=>{throw Error("inactive pointer")};
assert.doesNotThrow(()=>btnHandlers.pointerdown(touch(9)));assert(k.has("KeyW"));
handlers.keyup(ev("KeyW"));assert.equal(k.size,0);
button.setPointerCapture=()=>{};btnHandlers.pointerdown(touch(10));assert(k.has("KeyW"));
btnHandlers.pointercancel(touch(10));assert.equal(k.size,0);
// Enter mirrors KAIST interaction, without activating the game from UI controls.
let interactions=0;ctx.PRPG.interact=()=>interactions++;
handlers.keydown(ev("Enter"));handlers.keyup(ev("Enter"));assert.equal(interactions,1);
handlers.keydown({...ev("Enter"),target:nestedButton});
handlers.keydown({...ev("Enter"),target:nestedEditor});
handlers.keydown({...ev("Enter"),target:{closest:s=>s.includes("[role=button]")?{}:null}});
handlers.keydown({...ev("Enter"),defaultPrevented:true});
handlers.keydown({...ev("Enter"),isComposing:true});
handlers.keydown({...ev("Enter"),repeat:true});
assert.equal(interactions,1);assert.equal(k.size,0);
modal=true;handlers.keydown(ev("Enter"));assert.equal(interactions,1);handlers.keydown(ev("KeyW"));assert.equal(k.size,0);console.log("Keyboard aliases, touch ownership, nested focus, capture failure, modal and lifecycle checks passed");