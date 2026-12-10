// Verify the pilot ships the actual pinned donor GLBs, not placeholders.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.join(__dirname,"../models/avatar-assets"),m=JSON.parse(fs.readFileSync(path.join(root,"manifest.json"),"utf8"));
const expected={
  "anims-m.glb": "8543ebc69db3da84881288b6ba87d2d022ba6b1d",
  "anims-f.glb": "9a64648a434849c858b66be2d83358902ebb9114",
  "parts/m-casualhoodie-top.glb": "79fd312e7b7af8c364ad30fefd2c53743acb824d",
  "parts/m-casualhoodie-feet.glb": "92bbe02b9941c866e4c5c24bd0bdb6d8da48b7e7",
  "parts/m-casualhoodie-head.glb": "dd580d645dab2614216dc3ab25b47536e264b8af",
  "parts/m-casualhoodie-legs.glb": "919fa2b7cedf599fd2d34ba9468ed492c888dc99",
  "parts/m-casual2-top.glb": "d025e5af8a491541a2eca24fc3d6876b686c79cf",
  "parts/m-casual2-feet.glb": "bb3ded04effb283a8f25460fa5794e3dfed6e7f5",
  "parts/m-casual2-head.glb": "e52ba7379b877d63f4cc53dd9fd5df27e144d98e",
  "parts/m-casual2-legs.glb": "be220d92161b46780360c8392d70d5368a805cc6",
  "parts/f-casual-top.glb": "de135619ac10b3510da3ad24455c79443300ccdf",
  "parts/f-casual-feet.glb": "6f45fec24c70d157b24853e1cad6b2c4c2c1c9de",
  "parts/f-casual-head.glb": "34fd056f6833c750d5eb19e306ae44de3a25f94b",
  "parts/f-casual-legs.glb": "aa40dac1b64e1fbe96f023d602ba2ec73a8ea733",
  "parts/f-formal-head.glb": "85df7064c4dce4b88a29635b685254070a6459cc",
  "parts/f-formal-top.glb": "a9a5a484fd576dc489853bc17ffb49102298ffcd",
  "parts/f-formal-feet.glb": "b52eae5bd1daf09607c58ccc6f51d55b0ac15bd5",
  "parts/f-formal-legs.glb": "fc8c4f7e1baddfc03bed6b07d7a4ae1bb69db1d6",
  "parts/m-suit-top.glb": "03e025b23a3674b9ec8c8352f3e3c2d8e41af86e",
  "parts/m-suit-feet.glb": "3506ae0746386117c1108433af39aa19fc24e1ed",
  "parts/m-suit-head.glb": "6dcab1fdde4b09fd1e0474d1ea07143143a9dd1a",
  "parts/m-suit-legs.glb": "c894fc555286e5980b132abcc7bd8310cc8b35b5",
  "parts/f-suit-top.glb": "48f186c7d912e181663491af82f1b415d4a0b888",
  "parts/f-suit-feet.glb": "66f1967438e11c956990552b7bd71e4e126621c4",
  "parts/f-suit-head.glb": "a381c3c1725efa2fb6a360bca8f3d6dc071d9dc1",
  "parts/f-suit-legs.glb": "0bcabb935e5fd7923f7e98546c778de6a0949222",
  "parts/m-worker-top.glb": "2d3da37ce3f1c6aa547dcd99d1b58b2b9995bb39",
  "parts/m-worker-feet.glb": "8efe21d7071d34f7e7587167dbfdb42d0b23e21d",
  "parts/m-worker-head.glb": "b17051c34f78ebfa6c39d74ac591aef0283f0b7a",
  "parts/m-worker-legs.glb": "400a6853dc27476d63ea3064e1ac82a849baf827",
  "parts/f-worker-top.glb": "86ef0717304798dd50c12f54dfd208c43262b396",
  "parts/f-worker-feet.glb": "0ee0ccd92ab44944c64225169542472f5f3c0b92",
  "parts/f-worker-head.glb": "c1a7742a59fccc85fa0e5b1ad283e35c564af144",
  "parts/f-worker-legs.glb": "6dae0cca63006ff0e68a1660798add470938a30f"
};
assert.equal(m.license,"CC0-1.0");
assert.equal(m.parts.length,32);
const listed=[...Object.values(m.bodies).map(x=>x.anims),...m.parts.map(x=>x.file)];
assert.deepEqual([...new Set(listed)].sort(),Object.keys(expected).sort());
for(const file of listed){
 const b=fs.readFileSync(path.join(root,file));
 assert.equal(b.toString("ascii",0,4),"glTF");
 assert.equal(b.readUInt32LE(4),2);
 assert.equal(b.readUInt32LE(8),b.length);
 assert.equal(crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),expected[file],file);
}
for(const p of m.presets)for(const slot of ["head","top","legs","feet"])assert(m.parts.some(q=>q.id===p[slot]&&q.body===p.body&&q.slot===slot));
for(const body of Object.keys(m.bodies))for(const slot of ["head","top","legs","feet"])assert.equal(m.parts.filter(p=>p.body===body&&p.slot===slot).length,4);
assert(fs.readFileSync(path.join(root,"LICENSE-Quaternius.txt"),"utf8").includes("CC0"));
assert(fs.readFileSync(path.join(root,"LICENSE-THREE.txt"),"utf8").includes("MIT"));
console.log("KAIST donor GLB byte identity, manifest coverage and license passed");


async function verifyRecovery(source,manifest,assert){
 const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);if(i<0||j<0)throw Error("missing production block "+a);return source.slice(i,j)};
 const reg=cut(" function register(def={}){","\n function firstPreset(");
 const open=cut("  function open(first){","\n  if(K.dock?.section)");
 const bootStart=source.includes("  function loadInitialAvatar()")?"  if(classic)return;\n  function loadInitialAvatar()":"  if(classic)return;\n  const school=";
 const boot=cut(bootStart,"\n });\n})();");
 const badUrl={...manifest,parts:[{...manifest.parts[0],id:"qa-invalid-order"},{...manifest.parts[1],file:"http://["}]};
 const incomplete={...manifest,parts:manifest.parts.filter(p=>p.slot==="head")};
 for(const bad of [null,badUrl,incomplete]){
  const run=new Function("assert","manifest","bad", "return (async()=>{"+
   'const parts=new Map(),bodies=new Map(),presets=new Map(),PARTS=["head","top","legs","feet"];let order=[];'+
   'const K={toast(){toasts++}},L=(a,b)=>b,classic=false,KEY="postech.avatar.v1",BLACK_HAIR="#1d1b1a";'+
   'const dialog={open:false},document={querySelector(){return null}},window={},console={warn(){}};'+
   'let camBefore=null,status="loading",error="",pending=null,initialProfile=null,clipNames={},everyday=null,unlocks={},calls=0,toasts=0,wears=0,unblock;'+
   'const url=x=>{if(x==="http://[")throw TypeError("Invalid URL");return x};'+
   'const localStorage={getItem(){return \'{"body":"f","colors":{"hair":"#123456"}}\'}};'+
   'const normalize=p=>p;const wear=async p=>{wears++;assert.equal(p.body,"f");assert.equal(p.colors.hair,"#123456");status="ready";return true};'+
   'const fetch=()=>{calls++;if(calls===1)return Promise.resolve(bad?{ok:true,json:async()=>bad}:{ok:false,status:503});return new Promise(resolve=>{unblock=()=>resolve({ok:true,json:async()=>manifest})})};'+reg+open+boot+
   'assert.equal(await pending,false);assert.equal(status,"failed");assert.equal(parts.size,0);assert.equal(bodies.size,0);assert.equal(presets.size,0);assert.deepEqual(order,[]);assert.deepEqual(clipNames,{});assert.deepEqual(unlocks,{});assert.equal(everyday,null);assert.equal(wears,0);'+
   'open(true);assert.equal(calls,1);open(false);assert.equal(calls,2);assert.equal(status,"loading");const attempt=pending;open(false);assert.equal(calls,2);assert.equal(attempt,pending);assert.equal(toasts,2);assert.equal(dialog.open,false);unblock();assert.equal(await attempt,true);assert.equal(status,"ready");assert.equal(wears,1);assert.equal(initialProfile.body,"f");assert.deepEqual(order,manifest.parts.map(p=>p.id));assert.equal(presets.size,manifest.presets.length);assert.equal(dialog.open,false);})();');
  await run(assert,manifest,bad);
 }
}

function verifyAssetURLs(source,assert){
 const start=source.indexOf(" const url=f=>{"),end=source.indexOf("\n function register",start);
 assert(start>=0&&end>start);
 for(const revision of ["?v=abc123",""]){
  const resolver=new Function("URL","revision",'const SCRIPT_URL=new URL("https://example.test/postech-rpg/campus-avatar.js"+revision),ROOT=new URL("./models/avatar-assets/",SCRIPT_URL),ASSET_VERSION=SCRIPT_URL.searchParams.get("v");'+source.slice(start,end)+";return url;")(URL,revision);
  assert.equal(resolver("manifest.json"),"https://example.test/postech-rpg/models/avatar-assets/manifest.json"+revision);
  assert.equal(resolver("parts/x.glb"),"https://example.test/postech-rpg/models/avatar-assets/parts/x.glb"+revision);
  assert.equal(resolver("parts/x.glb?v=pin"),"https://example.test/postech-rpg/models/avatar-assets/parts/x.glb?v=pin");
  assert.equal(resolver("https://other.test/x.glb"),"https://other.test/x.glb");
  assert.equal(resolver("../other.glb"),"https://example.test/postech-rpg/models/other.glb");
 }
}


async function verifySavedGLBRetry(source,assert){
 const begin=source.indexOf("  function open(first){"),end=source.indexOf("\n  if(K.dock?.section)",begin);
 assert(begin>=0&&end>begin);
 const open=source.slice(begin,end);
 const beginLoad=source.indexOf(" const fetchGltf=u=>"),endLoad=source.indexOf("\n const isSkin=",beginLoad);
 assert(beginLoad>=0&&endLoad>beginLoad);
 // The real rejected-promise eviction permits the same GLB URL to be retried.
 const cacheTest=new Function("assert","return (async()=>{let calls=0;const files=new Map(),loader={loadAsync:async()=>{if(++calls===1)throw Error('temporary GLB failure');return 'loaded'}};"+source.slice(beginLoad,endLoad)+";const p=fetchGltf('saved.glb');assert.equal(fetchGltf('saved.glb'),p);await assert.rejects(p,/temporary GLB failure/);assert.equal(files.size,0);assert.equal(await fetchGltf('saved.glb'),'loaded');assert.equal(await fetchGltf('saved.glb'),'loaded');assert.equal(calls,2);})();");
 await cacheTest(assert);
 const run=new Function("assert","return (async()=>{"+
  'const initialProfile={body:"f",colors:{hair:"#123456"}},parts=new Map([["head",{}]]),classic=false,K={},P={cam:{yaw:1,dist:5},pos:{x:0,z:0},yaw:0,clearInput(){}},L=(a,b)=>b;'+
  'let profile=null,status="failed",camBefore=null,before=null,draft=null,styleBefore=null,firstRun=false,calls=0,opens=0,blocked=false,finish;'+
  'const dialog={open:false,showModal(){this.open=true;opens++},querySelector(){return {}}},document={querySelector(){return blocked?{}:null}};'+
  'const structuredClone=p=>JSON.parse(JSON.stringify(p)),normalize=p=>structuredClone(p),stageOpen=()=>{},render=()=>{};'+
  'const apply=p=>{calls++;assert.deepEqual(p,initialProfile);status="loading";return new Promise(resolve=>{finish=()=>{profile=p;status="ready";resolve(true)}})};'+open+
  'blocked=true;open(false);assert.equal(calls,0);assert.equal(opens,0);blocked=false;'+
  'open(true);assert.equal(calls,0);assert.equal(opens,1);dialog.open=false;camBefore=null;'+
  'open(false);assert.equal(calls,1);assert.equal(opens,2);assert.deepEqual(before,initialProfile);assert.deepEqual(draft,initialProfile);'+
  'open(false);assert.equal(calls,1);assert.equal(opens,2);finish();await Promise.resolve();'+
  'dialog.open=false;camBefore=null;open(false);assert.equal(calls,1);assert.equal(opens,3);assert.equal(status,"ready");})();');
 await run(assert);
}

const avatarSource=fs.readFileSync(path.join(__dirname,"../campus-avatar.js"),"utf8");
verifyAssetURLs(avatarSource,assert);
verifyRecovery(avatarSource,m,assert).then(()=>verifySavedGLBRetry(avatarSource,assert)).then(()=>console.log("KAIST manifest recovery and revision URLs passed"),e=>{console.error(e);process.exitCode=1});
