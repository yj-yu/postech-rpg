const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const c = {PRPG:{}};
vm.createContext(c);
vm.runInContext(fs.readFileSync("memes.js","utf8"),c);
const P = c.PRPG;
const ids = P.WIKI_LEXICON.map(r => r[0]);
// These IDs are part of persisted discoveries; additions must not invalidate old saves.
// Preserve both bd7e0e3 and #84 entries, rather than freezing the catalogue length.
const required = [
  "storm","teletubby","steps138","posville","pokajun","saejun","chukjun",
  "gpos","marcus","poscat","plus","cheero","atlas","starlovers",
  "zinnia","pbs","bluepeanuts","pal","pohang-station"
];
for (const id of required) assert(ids.includes(id), "missing saved lexicon ID: "+id);
assert.equal(new Set(ids).size,ids.length);
const places = new Set(JSON.parse(fs.readFileSync("campus.json","utf8")).poi.map(p=>p.id));
for (const row of P.WIKI_LEXICON) {
  assert.equal(row.length,6);
  assert(row[4].some(p=>places.has(p)), "no mapped discovery for "+row[0]);
  assert.match(row[5],/^https:\/\//);
}
assert.equal(new Set(P.MEMES.map(m=>m.id)).size,P.MEMES.length);
assert(P.MEMES.some(m=>m.id==="storm-wind"));
console.log("Wiki lexicon saved IDs, source links and location hooks passed");

/* Gwanak quizCard port: discovered-only round, no duplicate prompts or options,
 * no save mutations, stale controls cannot advance or score another round. */
const testWords = P.WIKI_LEXICON.slice(0,5).map(row=>({id:row[0],q:row[2],a:row[1],x:row[2]}));
const known = testWords.slice(0,4).map(f=>f.id);
assert.equal(P.lexiconQuizRound(testWords,known.slice(0,2)).length,0);
for(let seed=1;seed<=30;seed++){
 let x=seed;const rng=()=>((x=x*16807%2147483647)/2147483647);
 const qs=P.lexiconQuizRound(testWords,known,[known[0]],rng);
 assert.equal(qs.length,3);
 assert.equal(new Set(qs.map(f=>f.q)).size,3);
 assert(!qs.some(f=>f.id===known[0]));
 for(const f of qs){assert(known.includes(f.id));assert.equal(new Set(f.opts).size,3);assert(f.opts.includes(f.a));assert(!f.opts.includes(testWords[4].a));}
}
assert.equal(P.lexiconQuizRound([...testWords,{...testWords[0],id:"dup"}],[...known,"dup"],[],()=>0,5).length,4);
const nodes=[];
function element(tag){const e={tag,children:[],textContent:"",open:false,disabled:false,events:{},append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},setAttribute(){},addEventListener(k,f){this.events[k]=f},showModal(){this.open=true},close(){this.open=false;this.events.close?.()},focus(){}};nodes.push(e);return e;}
const aside=element("aside"),body=element("body"),message=element("p");
const saved=JSON.stringify({w:known});let writes=0;
c.document={createElement:element,querySelector:()=>aside,body,getElementById:()=>message};
c.localStorage={getItem:()=>saved,setItem(){writes++}};
P.keys={clear(){}};P.getVisited=()=>[];
const world={D:{poi:[]},avatar:{visible:true,position:{x:0,z:0}},activeVehicle:null};
P.initCampusLexicon(world);
const open=aside.children[0],dialog=body.children[0],root=dialog.children[1];
open.onclick();assert(dialog.open);
function findButton(s){return root.children.find(e=>e.tag==="button"&&e.textContent===s);}
findButton("취재 복습 (3문제)").onclick();
const old=root.children.find(e=>e.tag==="button"&&e.textContent!=="사전으로");old.onclick();
const feedback=root.children[0].textContent;old.onclick();assert.equal(root.children[0].textContent,feedback);
const advance=findButton("다음 문제");advance.onclick();const q2=root.children[0].textContent;advance.onclick();assert.equal(root.children[0].textContent,q2);
root.children.find(e=>e.tag==="button"&&e.textContent!=="사전으로").onclick();findButton("다음 문제").onclick();
root.children.find(e=>e.tag==="button"&&e.textContent!=="사전으로").onclick();findButton("결과 보기").onclick();
assert.equal(root.children[0].textContent,"취재 복습 결과");assert.equal(writes,0);
findButton("다시 복습").onclick();const stale=root.children.find(e=>e.tag==="button"&&e.textContent!=="사전으로");
findButton("사전으로").onclick();const bookText=root.children[0].textContent;stale.onclick();assert.equal(root.children[0].textContent,bookText);
findButton("취재 복습 (3문제)").onclick();const staleClose=root.children.find(e=>e.tag==="button"&&e.textContent!=="사전으로");dialog.close();open.onclick();const reopened=root.children[0].textContent;staleClose.onclick();assert.equal(root.children[0].textContent,reopened);assert.equal(writes,0);
console.log("Lexicon review discovery gate, 30 seeded rounds, dialog guards and no writes passed");
