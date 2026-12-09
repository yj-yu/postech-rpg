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
  "parts/f-formal-legs.glb": "fc8c4f7e1baddfc03bed6b07d7a4ae1bb69db1d6"
};
assert.equal(m.license,"CC0-1.0");
assert.equal(m.parts.length,16);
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
for(const body of Object.keys(m.bodies))for(const slot of ["head","top","legs","feet"])assert.equal(m.parts.filter(p=>p.body===body&&p.slot===slot).length,2);
assert(fs.readFileSync(path.join(root,"LICENSE-Quaternius.txt"),"utf8").includes("CC0"));
assert(fs.readFileSync(path.join(root,"LICENSE-THREE.txt"),"utf8").includes("MIT"));
console.log("KAIST donor GLB byte identity, manifest coverage and license passed");
