const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const c={PRPG:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("research-games.js","utf8"),c);for(const g of c.PRPG.RESEARCH_GAMES){assert.equal(g.questions.length,3);assert.equal(c.PRPG.researchScore(g,g.questions.map(q=>q[2])),3);assert.equal(c.PRPG.researchScore(g,g.questions.map(q=>(q[2]+1)%3)),0)}console.log("research game scoring passed");

 // Two independently initialized tabs share storage but not in-memory quiz records.
 function checkSharedQuizRecords(source,load,assert){
 const store=new Map([["postech.research.v1",JSON.stringify({ethics:1,paper:2,gpu:9,review:"3"})]]);
 const key="postech.research.v1";
 function tab(){
  const elements={};
  function el(){return {children:[],textContent:"",open:false,append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},addEventListener(){},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false}}}
  const document={createElement:el,getElementById(id){return elements[id]??=el()}};
  const context={PRPG:{keys:new Set()},document,window:{addEventListener(){}},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}};
  load(source,context);
  for(const fn of ["initPage8Game","initGpuGame","initReviewerGame","initFitGame"])context.PRPG[fn]=()=>{};
  context.PRPG.initResearchGames({avatar:{position:{x:0,z:0},visible:true},D:{poi:[{id:"research",c:[0,0]}]}});
  const root=elements["research-content"];
  return {open(){elements["research-open"].onclick()},close(){elements["research-games"].close()},root,play(index,choices){root.children[index+1].onclick();for(const choice of choices){root.children[choice+2].onclick();root.children[1].onclick()}},menu(){root.children[1].onclick()}};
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
 const answer=guard.root.children[2];answer.onclick();const feedback=guard.root.children;
 assert.match(feedback[0].textContent,/정답!.*검증 가능성/);
 answer.onclick();menuButton.onclick();assert.equal(guard.root.children,feedback);
 const next=feedback[1];next.onclick();const question2=guard.root.children;
 next.onclick();answer.onclick();assert.equal(guard.root.children,question2);
 assert.match(question2[0].textContent,/2\/3/);
 const nextAnswer=question2[3];guard.close();const before=store.get(key);nextAnswer.onclick();
 assert.equal(guard.root.children,question2);assert.equal(store.get(key),before);
 guard.open();guard.root.children[1].onclick();const reopened=guard.root.children;
 nextAnswer.onclick();assert.equal(guard.root.children,reopened);
 reopened[3].onclick();assert.match(guard.root.children[0].textContent,/아쉽! 정답: 실패한 결과도 기록한다/);
 guard.root.children[1].onclick();guard.root.children[3].onclick();guard.root.children[1].onclick();
 guard.root.children[4].onclick();assert.equal(guard.root.children[1].textContent,"결과 보기");
 assert.equal(JSON.parse(store.get(key)).ethics,3,"best remains valid before opening result");
 guard.root.children[1].onclick();
 const oldReplay=guard.root.children[2];oldReplay.onclick();const replay=guard.root.children;
 oldReplay.onclick();assert.equal(guard.root.children,replay);assert.match(replay[0].textContent,/1\/3/);
 // Fresh final answer must persist even when the result button is not clicked.
 store.set(key,"{}");const final=tab();final.open();final.root.children[1].onclick();
 for(const choice of [0,1]){final.root.children[choice+2].onclick();final.root.children[1].onclick()}
 final.root.children[4].onclick();const resultButton=final.root.children[1];assert.equal(JSON.parse(store.get(key)).ethics,3);
 final.close();resultButton.onclick();assert.equal(final.root.children[1],resultButton);
 final.open();assert.equal(final.root.children[0].textContent,"연구 성과 도장 1/4");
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

 // Direct-fit donor rules: four rounds, short drags do not score, last-round outlier retained.
 const fit=c.PRPG;let seed=123;
 const rng=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 const game=fit.createFitGame(rng);game.start();
 game.tap(40,100);game.drag(45,100,true);game.release();assert.equal(game.state.round,0);
 for(let i=0;i<4;i++){
  const st=game.state;assert.equal(st.round,i);assert(st.pts.every(p=>p.every(Number.isFinite)));
  if(i===3)assert.match(st.note,/빼지 말고/);
  const [m,b]=st.best;game.tap(40,m*40+b);game.drag(340,m*340+b,true);game.release();
  assert.equal(st.res.s,100);game.release();assert.equal(st.round,i+1);game.step(1.71);
 }
 assert.equal(game.state.score,400);assert.equal(game.state.over,true);
 assert.equal(fit.fitRecord(400,20),400);assert.equal(fit.fitRecord(20,401),20);assert.equal(fit.fitRecord("400",30),30);
 const degenerate=fit.createFitGame(()=>0.5);degenerate.start();degenerate.tap(40,210);degenerate.drag(340,210,true);degenerate.release();assert(Number.isFinite(degenerate.state.score));
 console.log("fit donor progression and best-record tests passed");

 // Trend-line assignment: existing discoveries, contact and best only.
 const field=c.PRPG.fitFieldProgress;
 assert.equal(field(["pal","library"],["researcher"],300).complete,true);
 assert.equal(field(["pal","library"],["researcher"],400).complete,true);
 assert.equal(field(["pal","library"],["researcher"],299).complete,false);
 assert.equal(field(["pal","pal"],["researcher"],400).counts.words,1);
 assert.equal(field(["pal","library"],["club"],400).complete,false);
 for(const invalid of ["400",401,-1,NaN,Infinity,300.5,null])assert.equal(field(["pal","library"],["researcher"],invalid).counts.fit,0);
 assert.equal(field(null,null,null).complete,false);
 assert.equal(field(Object.freeze(["pal","library"]),Object.freeze(["researcher"]),300).complete,true);
 console.log("fit field assignment existing-record validation passed");
