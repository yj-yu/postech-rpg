const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx={PRPG:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('real-world.js','utf8'),ctx);
const url=ctx.PRPG.blenderResidenceAssetURL;
const row={osm:639992759,file:'639992759.glb',sha256:'a'.repeat(64)};
assert.equal(url(row),'models/blender-buildings/639992759.glb?v='+row.sha256);
assert.notEqual(url(row),url({...row,sha256:'b'.repeat(64)}));
for(const bad of [null,{}, {...row,sha256:undefined},{...row,sha256:'a'.repeat(63)},{...row,sha256:'A'.repeat(64)},{...row,sha256:'g'.repeat(64)},{...row,file:'../639992759.glb'},{...row,osm:'639992759'},{...row,osm:-1}])assert.equal(url(bad),null);
console.log('Blender asset URL content version and malformed manifest rejection passed');
