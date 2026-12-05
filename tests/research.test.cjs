const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("research-games.js","utf8"),c);for(const g of c.PRPG.RESEARCH_GAMES){assert.equal(g.questions.length,3);assert.equal(c.PRPG.researchScore(g,g.questions.map(q=>q[2])),3);assert.equal(c.PRPG.researchScore(g,g.questions.map(q=>(q[2]+1)%3)),0)}console.log("research game scoring passed");

 // Two independently initialized tabs share storage but not in-memory quiz records.
 function checkSharedQuizRecords(source,load,assert){
 const store=new Map([["postech.research.v1",JSON.stringify({ethics:1,paper:2,gpu:9,review:"3"})]]);
 const key="postech.research.v1";
 function tab(){
  const elements={};
  function el(){return {children:[],textContent:"",open:false,append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},addEventListener(){},focus(){},showModal(){this.open=true},close(){this.open=false}}}
  const document={createElement:el,getElementById(id){return elements[id]??=el()}};
  const context={PRPG:{keys:new Set()},document,window:{addEventListener(){}},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}};
  load(source,context);
  for(const fn of ["initPage8Game","initGpuGame","initReviewerGame"])context.PRPG[fn]=()=>{};
  context.PRPG.initResearchGames({avatar:{position:{x:0,z:0},visible:true},D:{poi:[{id:"research",c:[0,0]}]}});
  const root=elements["research-content"];
  return {open(){elements["research-open"].onclick()},close(){elements["research-games"].close()},root,play(index,choices){root.children[index+1].onclick();for(const choice of choices)root.children[choice+2].onclick()},menu(){root.children[1].onclick()}};
 }
 const a=tab(),b=tab();
 a.open();b.open();
 a.play(0,[0,1,2]);
 b.play(1,[1,2,0]);
 assert.equal(JSON.parse(store.get(key)).ethics,3);
 assert.equal(JSON.parse(store.get(key)).paper,2);
 assert.equal(JSON.parse(store.get(key)).gpu,undefined);
 assert.equal(JSON.parse(store.get(key)).review,undefined);
 b.menu();
 assert.equal(b.root.children[0].textContent,"연구 성과 도장 1/4");
 a.menu();a.play(3,[0,1,2]);
 b.play(0,[1,2,0]);
 assert.equal(JSON.parse(store.get(key)).ethics,3);
 assert.equal(JSON.parse(store.get(key)).review,3);
 b.menu();assert.equal(b.root.children[0].textContent,"연구 성과 도장 2/4");
 store.set(key,"invalid");
 b.play(2,[0,1,2]);
 assert.equal(JSON.parse(store.get(key)).ethics,3);
 assert.equal(JSON.parse(store.get(key)).gpu,3);
 assert.equal(JSON.parse(store.get(key)).review,3);
 // Detached buttons must never answer a new card or write after close.
 const guard=tab();guard.open();const menuButton=guard.root.children[1];menuButton.onclick();
 const answer=guard.root.children[2];answer.onclick();const question2=guard.root.children;
 answer.onclick();menuButton.onclick();assert.equal(guard.root.children,question2);
 assert.match(question2[0].textContent,/2\/3/);
 const nextAnswer=question2[3];guard.close();const before=store.get(key);nextAnswer.onclick();
 assert.equal(guard.root.children,question2);assert.equal(store.get(key),before);
 guard.open();guard.root.children[1].onclick();const reopened=guard.root.children;
 nextAnswer.onclick();assert.equal(guard.root.children,reopened);
 reopened[2].onclick();guard.root.children[3].onclick();guard.root.children[4].onclick();
 const oldReplay=guard.root.children[2];oldReplay.onclick();const replay=guard.root.children;
 oldReplay.onclick();assert.equal(guard.root.children,replay);assert.match(replay[0].textContent,/1\/3/);
 }

checkSharedQuizRecords(fs.readFileSync("research-games.js","utf8"),(source,context)=>{vm.createContext(context);vm.runInContext(source,context)},assert);
console.log("research quiz shared record regression passed");

 // Read-only derived badge: legacy quiz records count; invalid records and duplicates cannot complete it.
 vm.runInContext(fs.readFileSync("memes.js","utf8"),c);
 const basics=c.PRPG.researchBasicsProgress, words=["pal","library"], perfect={ethics:3,paper:3,gpu:3,review:3};
 assert.equal(basics(words,perfect).complete,true);
 assert.equal(basics(["pal","pal"],perfect).counts.words,1);
 assert.equal(basics(["pal","pal"],perfect).complete,false);
 assert.equal(basics(words,{...perfect,review:2}).counts.quizzes,3);
 assert.equal(basics(words,{...perfect,review:2}).complete,false);
 assert.equal(basics(words,{ethics:3,paper:"3",gpu:4,review:-1,unknown:3}).counts.quizzes,1);
 assert.equal(basics(null,null).complete,false);
 assert.equal(basics(words,[]).counts.quizzes,0);
 assert.equal(basics(words,perfect).quizzes.length,4);
 const immutable=Object.freeze({...perfect});
 assert.equal(basics(Object.freeze(words),immutable).complete,true);
 console.log("research basics derived badge and legacy record regression passed");
