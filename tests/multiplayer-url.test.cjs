const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const c={PRPG:{},URL};vm.createContext(c);vm.runInContext(fs.readFileSync("multiplayer.js","utf8"),c);assert.equal(c.PRPG.netURL("https://example.org"),"wss://example.org/ws");assert.equal(c.PRPG.netURL("http://example.org"),"");assert.equal(c.PRPG.netURL("ws://localhost:8787"),"ws://localhost:8787/ws");assert.equal(c.PRPG.netURL("wss://u:p@example.org/ws"),"");
assert.equal(c.PRPG.netURL("https://example.org/"),"wss://example.org/ws");
assert.equal(c.PRPG.netURL("wss://example.org/ws/"),"wss://example.org/ws");
assert.equal(c.PRPG.netURL("https://example.org/game///"),"wss://example.org/game/ws");
assert.equal(c.PRPG.netURL("http://[::1]:8787/"),"ws://[::1]:8787/ws");
assert.equal(c.PRPG.netURL("wss://example.org/ws?token=secret"),"");
assert.equal(c.PRPG.netURL("wss://example.org/#fragment"),"");
console.log("POSTECH endpoint normalization passed");
