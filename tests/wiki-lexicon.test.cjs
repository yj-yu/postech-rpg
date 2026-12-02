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
