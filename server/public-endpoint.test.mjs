import assert from "node:assert/strict";
import test from "node:test";
import { checkEndpoint, loadNormalizer } from "./check-public-endpoint.mjs";
const normalize=await loadNormalizer();
function fixture(data={ok:true,v:4,build:"postech-v4-test"}){
 const calls=[];
 return {calls,normalize,fetchHealth:async(url,opts)=>{calls.push(["health",url,opts.redirect]);return {ok:true,json:async()=>data}},upgrade:async url=>calls.push(["upgrade",url])};
}
test("unset endpoint makes no requests",async()=>{
 const f=fixture();assert.equal(await checkEndpoint("",f),"not-configured");assert.deepEqual(f.calls,[]);
});
test("root and /ws use the real client normalization",async()=>{
 for(const raw of ["https://example.org/","wss://example.org/ws"]){
  const f=fixture();assert.equal(await checkEndpoint(raw,f),"verified");
  assert.deepEqual(f.calls,[["health","https://example.org/health","error"],["upgrade","wss://example.org/ws"]]);
 }
});
test("invalid URLs and foreign worlds cannot reach the upgrade",async()=>{
 for(const raw of ["http://example.org","wss://a:b@example.org","wss://example.org/x","wss://example.org/?token=x","wss://example.org/#fragment"]){
  const f=fixture();await assert.rejects(checkEndpoint(raw,f));assert.deepEqual(f.calls,[]);
 }
 for(const data of [{ok:true,v:4,build:"snu-v4-test"},{ok:true,v:3,build:"postech-v4-test"},{ok:true,v:4}]){
  const f=fixture(data);await assert.rejects(checkEndpoint("wss://example.org/ws",f));assert.equal(f.calls.length,1);
 }
});
test("HTTP and WebSocket errors fail the preflight",async()=>{
 const f=fixture();await assert.rejects(checkEndpoint("wss://example.org/ws",{...f,fetchHealth:async()=>({ok:false})}));
 assert.deepEqual(f.calls,[]);
 await assert.rejects(checkEndpoint("wss://example.org/ws",{...f,upgrade:async()=>{throw Error("fixture refused")}}));
});

const reviewed={schema:1,mapSha256:"a".repeat(64),build:"b".repeat(40),count:15};
const parkingFixture=parkingCatalog=>fixture({ok:true,v:4,build:"postech-v4-test",parkingCatalog});
test("ordinary endpoint remains usable without parking release",async()=>{
 for(const catalog of [null,undefined]){
  const f=parkingFixture(catalog);
  assert.equal(await checkEndpoint("https://example.org",{...f,expectedParking:reviewed}),"verified");
  const strict=parkingFixture(catalog);
  await assert.rejects(checkEndpoint("https://example.org",{...strict,expectedParking:reviewed,requireParking:true}));
  assert.equal(strict.calls.length,1);
 }
 const f=fixture();
 await assert.rejects(checkEndpoint("",{...f,requireParking:true}));
 assert.deepEqual(f.calls,[]);
});
test("strict parking verification requires exact identity; ordinary v4 remains independent",async()=>{
 const f=parkingFixture({...reviewed});
 assert.equal(await checkEndpoint("https://example.org",{...f,expectedParking:reviewed,requireParking:true}),"verified");
 assert.equal(f.calls.length,2);
 for(const remote of [{...reviewed,mapSha256:"c".repeat(64)},{...reviewed,build:"d".repeat(40)},
  {...reviewed,count:14},{...reviewed,count:"15"},{...reviewed,schema:2},false,{}]){
  const bad=parkingFixture(remote);
  assert.equal(await checkEndpoint("https://example.org",{...bad,expectedParking:reviewed}),"verified-parking-mismatch");
  assert.equal(bad.calls.length,2);
  const strict=parkingFixture(remote);
  await assert.rejects(checkEndpoint("https://example.org",{...strict,expectedParking:reviewed,requireParking:true}));
  assert.equal(strict.calls.length,1);
 }
 const unknown=parkingFixture(reviewed);
 assert.equal(await checkEndpoint("https://example.org",unknown),"verified-parking-mismatch");
 assert.equal(unknown.calls.length,2);
 const strict=parkingFixture(reviewed);
 await assert.rejects(checkEndpoint("https://example.org",{...strict,requireParking:true}));
 assert.equal(strict.calls.length,1);
});
test("a parking mismatch cannot hide an unsuccessful ordinary upgrade",async()=>{
 const f=parkingFixture({...reviewed,build:"d".repeat(40)});
 await assert.rejects(checkEndpoint("https://example.org",{...f,expectedParking:reviewed,upgrade:async()=>{throw Error("fixture refused")}}),/fixture refused/);
 assert.equal(f.calls.length,1);
});
