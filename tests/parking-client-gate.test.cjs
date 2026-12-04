// The normal client never receives a trusted release identity from the server itself.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync(require('node:path').join(__dirname,'../multiplayer.js'),'utf8');
(async()=>{
 const sandbox={PRPG:{},crypto:webcrypto,URL};
 vm.runInNewContext(source,sandbox);
 const {parkingMapHash,parkingReleaseMatches:matches}=sandbox.PRPG;
 const bytes=Buffer.from('{"real":true}');
 const hash=createHash('sha256').update(bytes).digest('hex');
 assert.equal(await parkingMapHash(bytes),hash);
 const expected={schema:1,mapSha256:hash,build:'a'.repeat(40),count:15};
 assert(matches({...expected},expected,hash));
 for(const remote of [null,{}, {...expected,schema:2},{...expected,mapSha256:'b'.repeat(64)},{...expected,build:'b'.repeat(40)},{...expected,count:14},{...expected,count:'15'},{...expected,count:16}])assert.equal(matches(remote,expected,hash),false);
 assert.equal(matches(expected,null,hash),false);
 assert.equal(matches(expected,expected,null),false);
 assert.equal(matches(expected,expected,await parkingMapHash(Buffer.from('{"real":false}'))),false);
 sandbox.crypto=undefined;
 assert.equal(await parkingMapHash(bytes),null);
 console.log('Exact loaded map and trusted parking release client gate passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
