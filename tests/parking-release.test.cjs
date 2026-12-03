const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
(async () => {
  const {validateParkingRelease} = await import("../server/parking-catalog.mjs");
  const {prepareParkingRelease} = await import("../tools/prepare_parking_release.mjs");
  const {parkingRelease} = await import("../server/parking-release.mjs");
  assert.equal(parkingRelease, null, "Checkout must not contain an active deployment catalog");
  assert.deepEqual(validateParkingRelease(null), {parkedOrigins: [], info: null});
  const x=10, z=10, model=FleetSpawn.parkedModel(x,z);
  const origin={id:"p:10.0:10.0",source:"parked",model,kind:FleetSpecs[model].kind,x,z,yaw:0,hp:100,radius:3};
  const bytes=Buffer.from('{"test":"map"}'), build="a".repeat(40);
  const candidate={schema:1,mapSha256:createHash("sha256").update(bytes).digest("hex"),build,parkedOrigins:[origin]};
  const release=prepareParkingRelease(candidate,bytes,build);
  assert.equal(release.parkedOrigins[0].radius,undefined);
  const checked=validateParkingRelease(release);
  assert.deepEqual(checked.info,{schema:1,mapSha256:candidate.mapSha256,build,count:1});
  assert(Object.isFrozen(checked.parkedOrigins) && Object.isFrozen(checked.parkedOrigins[0]));
  origin.x=11;
  assert.equal(checked.parkedOrigins[0].x,10);
  assert.throws(()=>prepareParkingRelease(release,Buffer.from("changed"),build));
  assert.throws(()=>prepareParkingRelease(release,bytes,"b".repeat(40)));
  for(const invalid of [
    null, {...release,schema:2}, {...release,mapSha256:"invalid"}, {...release,build:"invalid"},
    {...release,parkedOrigins:[]},
    {...release,parkedOrigins:[release.parkedOrigins[0],release.parkedOrigins[0]]},
    ...[{x:10.04},{hp:50},{roof:true},{source:"owned"},{yaw:Infinity}].map(p=>({...release,parkedOrigins:[{...release.parkedOrigins[0],...p}]}))
  ]) assert.throws(()=>prepareParkingRelease(invalid,bytes,build));
  console.log("Parking release exact-map/build binding and donor admission passed");
})().catch(e=>{console.error(e);process.exitCode=1});
