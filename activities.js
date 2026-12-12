/* Data-driven campus activities, inspired by Gwanak MiniGames.spot. */
// Same read-before-write protection as research-games.js; preserve each game's
// original comparator (relay is lower-is-better) and existing local save key.
// This guards stale tabs, not simultaneous atomic writes.
PRPG.activityBestFromStorage=function(key,best,record){
 try{return record(best,JSON.parse(localStorage.getItem(key)||"null"))}catch{return best}
};
PRPG.initActivities=function(w){
 PRPG.initClubRecruit(w);
 PRPG.initGroupPhoto(w);
 PRPG.initUmbrellaPractice(w);
 PRPG.initScienceWar(w);
 PRPG.initPenaltyPractice(w);
 PRPG.initFestivalSnack(w);
 PRPG.initRelayPractice(w);
 PRPG.initTugPractice(w);
 PRPG.initSpectatorPractice(w);
 PRPG.initHoopPractice(w);
 const games={festival:["축제 응원","응원 박수"],sports:["단합대회","계주 응원 박수"],marine:["가상 훈련장","체력 훈련 박수"],steel:["가상 물류 지구","안전 점검 확인"],pond:["연못 산책","추억 사진 기록"]};
 const key="postech.activities.v1";
 const b=document.createElement("button"),out=document.createElement("div");
 b.textContent="활동 시작";b.type="button";out.setAttribute("role","status");document.querySelector("aside").append(b,out);
 let count=0,deadline=0,current=null,done=new Set();
 const sync=()=>{try{const ids=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(ids))for(const id of ids)if(typeof id==="string")done.add(id);}catch{}};
 sync();
 // On the real map the synthetic festival marker is absent. The official
 // festival guide locates the central stage at Jigok; this is fictional
 // cheering practice, not an actual event or venue visit.
 // https://www.postech.ac.kr/kor/college-life/festival.do
 function nearest(requested){
  const p=w.avatar.position,hasFestival=w.D.poi.some(q=>q.id==="festival");
  return w.D.poi.map(q=>({q,id:!hasFestival&&q.id==="jigok"?"festival":q.id,d:Math.hypot(q.c[0]-p.x,q.c[1]-p.z)}))
   .filter(x=>Object.hasOwn(games,x.id)&&(!requested||x.id===requested)&&x.d<17).sort((a,b)=>a.d-b.d)[0];
 }
 const reset=()=>{current=null;count=0;deadline=0;};
 // Share the same activity state and save with targeted life cards.
 function advance(requested){
  const hit=nearest(requested);
  if(!hit||!w.avatar.visible||w.activeVehicle){reset();out.textContent="활동 장소에서 도보로 참여하세요. 축제 응원은 축제 장소 또는 지도에 연결된 지곡회관에서 연습할 수 있어요.";if(requested==="pond")out.textContent="지곡연못 가까이에서 도보로 참여하세요.";return {completed:false,text:out.textContent};}
  const {id}=hit,now=performance.now();
  if(current!==id||now>deadline){current=id;count=0;deadline=now+7000;}
  count++;out.textContent=games[id][1]+" · "+count+"/5";
  const completed=count>=5;
  if(completed){sync();done.add(id);try{localStorage.setItem(key,JSON.stringify([...done]))}catch{}
   out.textContent=games[id][0]+" 완료! 활동 도장 "+Object.keys(games).filter(k=>done.has(k)).length+"/5";reset();}
  return {completed,text:out.textContent};
 }
 b.onclick=()=>advance();
 PRPG.advanceCampusActivity=(world,id)=>world===w&&Object.hasOwn(games,id)?advance(id):null;
};

/* Direct core port: Gwanak campushappen.js recruitGame @ 7b7544ff41358e95502694bce69e1754aaf8ef1c.
 * Original flyer probability, take/pass/expiry scoring, duration, interest collection
 * and outcome logic retained. Same-owner requested reuse; no external assets.
 * POSTECH interests from official club directory; all flyer names and pitches fictional.
 * Native dialog adapter; no upstream XP, network, contact or account data.
 * Next: check merged relay integration, then browser/mobile smoke and friend module. */
(function(){
"use strict";
PRPG.CLUB_SOURCE="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";
PRPG.CLUB_WIKI="https://librewiki.net/wiki/%ED%8F%AC%ED%95%AD%EA%B3%BC%ED%95%99%EA%B5%90";
PRPG.createRecruitGame=function(rng=Math.random){
 const rr=()=>rng(),pk=a=>a[Math.floor(rr()*a.length)],shuf=a=>a.slice().sort(()=>rr()-.5);
 const say=(st,t,s)=>{st.say=t;st.sayT=s||1.5;};
 const MG={snd(){},tip(){},sub(){}},rec=()=>({best:0});
 function done(st,id,score,result,o){st.over=true;st.result=result;st.badge=o.titles.some(([condition])=>condition);}
const TAGS=["클라이밍","노래","코딩","수학","보드게임","사진","춤","봉사","천체 관측","밴드","배드민턴","글쓰기"];
const SUS=["가입 전에 연락처를 모두 적어 주세요","비밀번호를 알려 주면 가입 완료","지금 송금해야 가입할 수 있어요","신분증 사진을 먼저 보내 주세요","설명을 듣기 전에 계약부터 하세요","다른 친구 연락처도 적어 주세요"];
function recruitGame(){const W=360,H=430,DUR=35;let st;
  const nextFly=()=>{const r=rr();if(r<.2)st.f={sus:true,t:pk(SUS)};else{const tag=r<.55?pk(st.want):pk(TAGS.filter(t=>!st.want.includes(t)));st.f={sus:false,tag,t:`${tag} 동아리 '${pk(["지곡","해맞이","별빛","연못","느티","새벽","산마루","도담"])}${pk(["회","반","단","클럽","모임"])}'`};}st.ft=2.4-Math.min(1,st.clock*.03);};
  const take=()=>{if(!st||st.over||!st.f)return;const f=st.f;if(f.sus){st.score=Math.max(0,st.score-20);st.sus++;say(st,"개인정보 요구를 수락했다 (−20)",1.3);MG.snd("click");}else if(st.want.includes(f.tag)){st.score+=15;st.got.push(f.tag);say(st,"딱 내 취향! 단톡방 초대받음",.9);MG.snd("good");}else{st.score=Math.max(0,st.score-5);st.junk++;say(st,"가방이 전단으로 꽉 찼다 (−5)",.9);MG.snd("click");}nextFly();};
  const pass=()=>{if(!st||st.over||!st.f)return;const f=st.f;if(f.sus){st.score+=10;say(st,"정중하게 거절! 갈 길 간다 (+10)",.9);MG.snd("good");}else if(st.want.includes(f.tag)){say(st,"앗, 내 취향이었는데…",.8);}nextFly();};
  const g={id:"recruit",title:"📣 동아리 리크루팅",w:W,h:H,buttons:[["받기",take,true,true],["괜찮아요",pass,false,true],["다시",()=>g.start()]],
   start(){st={clock:0,want:shuf(TAGS).slice(0,3),f:null,ft:0,score:0,sus:0,junk:0,got:[],over:false,say:"",sayT:0};nextFly();MG.tip("내 관심사에 맞는 동아리 전단만 '받기'(←), 나머지와 수상한 권유는 '괜찮아요'(→).");MG.sub(`최고 ${rec("recruit").best}점`);},
   key(k,d,rep){if(!d||rep)return false;if(k==="ArrowLeft"){take();return true;}if(k==="ArrowRight"){pass();return true;}return false;},tap(x){x<W/2?take():pass();},
   step(dt){st.clock+=dt;st.sayT-=dt;if(st.over)return;st.ft-=dt;if(st.ft<=0){if(st.f&&st.f.sus){st.score=Math.max(0,st.score-10);say(st,"거절 기회를 놓쳤다 (−10)",1);}nextFly();}
     if(st.clock>=DUR){const s=st.score,u=[...new Set(st.got)].length;done(st,"recruit",s,st.sus>0?"가입 권유의 내용을 더 살펴보자":u>=3?"관심사 동아리 세 곳 모두 찾았다! 새 학기가 기대된다":"전단은 많은데 갈 곳은 한두 곳",{name:"리크루팅",xp:35,div:3,good:s>=90,titles:[[st.sus===0&&u>=3,"동아리 고수"]]});}},

   get state(){return st;}};return g;}
 return recruitGame();
};
PRPG.clubRecord=function(previous,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=2200;
 return Math.max(valid(previous)?previous:0,valid(score)?score:0);
};
PRPG.initClubRecruit=function(w){
 const key="postech.club.recruit.best.v1";let best=0;
 const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.clubRecord);};
  syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
 const dialog=el("dialog");dialog.id="club-recruit";dialog.setAttribute("aria-labelledby","club-recruit-title");
 const title=el("h2","동아리 리크루팅 · 새 학기");title.id="club-recruit-title";
 const intro=el("p","가상의 동아리 전단을 골라 보는 35초 연습입니다. 실제 동아리의 모집 일정·명칭·권유 방식이 아니며, 개인정보를 입력하거나 전송하지 않습니다.");
 const source=el("a","포스텍 공식 동아리 안내");source.href=PRPG.CLUB_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const wiki=el("a","공개 위키(비공식 참고)");wiki.href=PRPG.CLUB_WIKI;wiki.target="_blank";wiki.rel="noopener noreferrer";
 const root=el("section"),close=btn("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,el("span"," · "),wiki,root,close);document.body.append(dialog);
 let game=null,raf=0,last=null,lastInput=-1,phase="closed",generation=0,shown=null,shownSay="",clockEl,flyer,feedback,take,pass;
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=null;generation++;}
 // Reuse Science War / Gwanak lifeCardGuard ownership for this native dialog.
 const owned=(token,action)=>()=>{if(dialog.open&&generation===token)action();};
 const open=btn("동아리 리크루팅",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="club-recruit-open";document.querySelector("aside").append(open);
 function menu(){syncBest();stop();phase="menu";game=null;root.replaceChildren(el("p","최고 "+best+"점 · 관심사에 맞는 전단만 받기, 개인정보·금전 요구는 거절하기. 화면을 벗어나면 시간이 멈춥니다."),btn("연습 시작",owned(generation,start)));}
 function start(){
  if(!dialog.open||!["menu","finished"].includes(phase))return;
  stop();phase="playing";game=PRPG.createRecruitGame();game.start();lastInput=-1;shown=null;shownSay="";
  clockEl=el("p");flyer=el("p");flyer.setAttribute("aria-live","polite");feedback=el("p");feedback.setAttribute("role","status");
  take=btn("받기 (←)",owned(generation,()=>choose(0)));pass=btn("괜찮아요 (→)",owned(generation,()=>choose(1)));
  root.replaceChildren(el("p","내 관심사: "+game.state.want.join(" · ")),clockEl,flyer,feedback,take,pass);
  render();const token=generation;raf=requestAnimationFrame(t=>frame(t,token));
 }
 function choose(i){
  if(!dialog.open||phase!=="playing"||document.hidden||!game||game.state.over)return;
  const now=game.state.clock;if(lastInput>=0&&now-lastInput<.25)return;lastInput=now;
  game.buttons[i][1]();render();
 }
 function render(){
  const st=game.state;clockEl.textContent=Math.max(0,Math.ceil(35-st.clock))+"초 · "+st.score+"점";
  if(st.f!==shown){shown=st.f;flyer.textContent=st.f.t;}
  const message=(st.sayT>0?st.say+" · ":"")+"찾은 관심사: "+([...new Set(st.got)].join(", ")||"없음");
  if(shownSay!==message){shownSay=message;feedback.textContent=message;}
 }
 function frame(t,token){
  if(token!==generation||phase!=="playing"||!dialog.open)return;
  raf=0;if(document.hidden){last=null;}else{
   if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;
   if(game.state.over){finish();return;}render();
  }
  raf=requestAnimationFrame(next=>frame(next,token));
 }
 function finish(){
  const st=game.state;stop();phase="finished";syncBest();best=PRPG.clubRecord(best,st.score);
  try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("p",st.result+" · "+st.score+"점 / 최고 "+best+"점"+(st.badge?" · 동아리 고수 도장":"")),btn("다시 도전",owned(generation,start)),btn("처음으로",owned(generation,menu)));
 }
 document.addEventListener("visibilitychange",()=>{last=null;});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{
  if(!dialog.open)return;PRPG.keys.clear();e.stopImmediatePropagation();
  // Match the spectator practice native-button guard: holding a key must not accept successive flyers.
  if(type==="keydown"&&e.repeat&&(e.key==="Enter"||e.key===" "))e.preventDefault();
  if(type==="keydown"&&phase==="playing"&&["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();if(!e.repeat)choose(e.key==="ArrowLeft"?0:1);}
 },true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";game=null;PRPG.keys.clear();open.focus();});
};
})();

/* Fictional Science War practice: original questions, no real match scores or official questions. */
PRPG.SCIENCE_WAR_SOURCE="https://www.postech.ac.kr/kor/college-life/festival.do";
PRPG.SCIENCE_WAR_QUESTIONS=[
 ["orbit","마찰을 무시한 원운동에서 속력은 일정하다. 가속도 방향은?",["접선 방향","원의 중심 방향","원의 바깥 방향"],1,"속도의 방향이 변하므로 구심가속도가 생긴다."],
 ["binary","2진수 10110을 10진수로 바꾸면?",["22","18","26"],0,"16 + 4 + 2 = 22."],
 ["battery","같은 전압에서 저항이 두 배가 되면 전류는?",["두 배","그대로","절반"],2,"옴의 법칙 I = V/R."],
 ["sample","공정한 동전을 두 번 던질 때 앞면이 정확히 한 번 나올 확률은?",["1/4","1/2","3/4"],1,"앞뒤와 뒤앞, 네 가지 중 두 가지다."],
 ["sort","정렬된 배열에서 이진 탐색으로 원소를 찾는 최악 시간 복잡도는?",["O(log n)","O(n²)","O(n!)"],0,"매 단계에서 후보 범위를 절반으로 줄인다."],
 ["wave","매질과 파동 속력이 같을 때 진동수가 두 배가 되면 파장은?",["두 배","네 배","절반"],2,"파동 속력 = 진동수 × 파장."],
 ["reaction","밀폐된 용기에서 일반적인 화학 반응 전후의 전체 질량은?",["보존된다","반드시 늘어난다","반드시 줄어든다"],0,"외부로 물질이 출입하지 않으면 화학 반응에서 질량은 보존된다고 근사한다."],
 ["statistics","자료 2, 3, 4, 100의 중앙값은?",["4","3.5","27.25"],1,"가운데 두 값 3과 4의 평균이다."],
 ["algorithm","그래프에서 모든 간선 비용이 같을 때 최소 간선 수 경로를 찾기 좋은 탐색은?",["무작위 탐색","깊이 우선 탐색만 사용","너비 우선 탐색"],2,"너비 우선 탐색은 시작점에서 거리별로 방문한다."],
 ["optics","진공에서 빨간빛과 파란빛의 속력은?",["같다","빨간빛이 빠르다","파란빛이 빠르다"],0,"진공에서 빛의 속력은 파장과 무관하다."]
];
PRPG.scienceWarRound=function(rng=Math.random){
 const bank=PRPG.SCIENCE_WAR_QUESTIONS.slice();
 for(let i=bank.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(rng()*(i+1))));[bank[i],bank[j]]=[bank[j],bank[i]];}
 return bank.slice(0,5);
};
PRPG.scienceWarAnswer=function(round,index,choice){
 const q=round[index];if(!q||!Number.isInteger(choice)||choice<0||choice>=q[2].length)return null;
 return {correct:choice===q[3],explanation:q[4]};
};
PRPG.scienceWarRecord=function(previous,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=5;
 return Math.max(valid(previous)?previous:0,valid(score)?score:0);
};
PRPG.initScienceWar=function(w){
 const key="postech.sciencewar.best.v1";let best=0;
 const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.scienceWarRecord);};
  syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const button=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
 const dialog=el("dialog");dialog.id="science-war";dialog.setAttribute("aria-labelledby","science-war-title");
 const title=el("h2","포카전 · 과학퀴즈 연습전");title.id="science-war-title";
 const intro=el("p","실제 포카전의 과학퀴즈 종목에서 영감을 받은 창작 연습전입니다. 실제 대회 문제·기록이 아니며, 지도 위치와 관계없이 연습할 수 있습니다.");
 const source=el("a","포스텍 공식 포카전 안내");source.href=PRPG.SCIENCE_WAR_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");root.setAttribute("aria-live","polite");
 const close=button("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,root,close);document.body.append(dialog);
 // Gwanak rpg-life.js quizCard: one answer and one advance per current card.
 // A generation token adapts lifeCardGuard to this native dialog.
 let round=[],index=0,score=0,generation=0;
 const owned=(token,action)=>()=>{if(dialog.open&&generation===token)action();};
 const open=button("포카전 과학퀴즈",()=>{if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연습전에 참여하세요.";return;}if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();});
 open.id="science-war-open";document.querySelector("aside").append(open);
 function menu(){const owner=++generation;syncBest();root.replaceChildren(el("p","최고 기록 "+best+"/5"+(best===5?" · 과학퀴즈 대표 도장":"")),el("p","가상의 양교 대표가 준비한 다섯 문제를 풀고 서로의 풀이를 배워 봅시다."),button("연습 시작",owned(owner,start)));}
 function start(){round=PRPG.scienceWarRound();index=0;score=0;render();}
 function render(){
  const owner=++generation,current=()=>dialog.open&&generation===owner;
  let answered=false,advanced=false;const q=round[index];
  root.replaceChildren(el("h3","문제 "+(index+1)+"/"+round.length+" · 정답 "+score),el("p",q[1]));
  const choices=q[2].map((label,i)=>button(label,()=>{
   if(answered||!current())return;answered=true;const result=PRPG.scienceWarAnswer(round,index,i);
   if(result.correct)score++;for(const b of choices)b.disabled=true;
   root.append(el("p",(result.correct?"정답! ":"아쉽지만 괜찮아요. 정답: "+q[2][q[3]]+". ")+result.explanation),button(index===round.length-1?"결과 보기":"다음 문제",()=>{if(advanced||!current())return;advanced=true;index++;if(index===round.length)finish();else render();}));
  }));root.append(...choices);
 }
 function finish(){
  const owner=++generation;syncBest();best=PRPG.scienceWarRecord(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3","연습전 결과 "+score+"/5"),el("p",score===5?"완벽한 풀이! 과학퀴즈 대표 도장 획득.":"다른 학교 친구와 풀이를 비교하며 다시 도전해 봐요."),el("p","최고 기록 "+best+"/5"),button("다시 도전",owned(owner,start)),button("연습 메뉴",owned(owner,menu)));
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation();}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;generation++;PRPG.keys.clear();open.focus();});
};

/* Original Science War football practice. Actual 2026 schedule lists football at
 * the main stadium; all keeper behaviour, probabilities, scores and dialogue here
 * are invented. This is a local, untimed practice game, not a real match result. */
PRPG.PENALTY_SOURCE="https://pokawar.postech.ac.kr/pokawar/index.do";
PRPG.PENALTY_LANES=["왼쪽","가운데","오른쪽"];
PRPG.penaltyChance=function(keeper,lane){
 if(!Number.isInteger(keeper)||keeper<0||keeper>2||!Number.isInteger(lane)||lane<0||lane>2)return null;
 return keeper===lane?.20:Math.abs(keeper-lane)===2?.90:keeper===1?.85:.60;
};
PRPG.penaltyRound=function(rng=Math.random){
 const guards=[0,1,2,Math.floor(rng()*3),Math.floor(rng()*3)];
 for(let i=guards.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[guards[i],guards[j]]=[guards[j],guards[i]]}
 return guards;
};
PRPG.penaltyShot=function(keeper,lane,roll){
 const chance=PRPG.penaltyChance(keeper,lane);
 if(chance===null||!Number.isFinite(roll)||roll<0||roll>=1)return null;
 return {goal:roll<chance,chance};
};
PRPG.penaltyRecord=function(previous,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=5;
 return Math.max(valid(previous)?previous:0,valid(score)?score:0);
};
PRPG.initPenaltyPractice=function(w){
 const key="postech.penalty.best.v1",lanes=PRPG.PENALTY_LANES;
 let best=0,round=[],index=0,score=0,history=[],phase="menu",generation=0;
 // Same native-dialog adapter of Gwanak rpg-life.js lifeCardGuard as science quiz.
 const owned=(token,action)=>()=>{if(dialog.open&&generation===token)action();};
 const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.penaltyRecord);};
  syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const button=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
 const dialog=el("dialog");dialog.id="penalty-practice";dialog.setAttribute("aria-labelledby","penalty-title");
 const title=el("h2","포카전 · 승부차기 연습");title.id="penalty-title";
 const intro=el("p","2026 학생대제전의 축구 종목에서 영감을 받은 창작 연습입니다. 실제 경기 기록이나 실제 선수는 등장하지 않습니다. 방향별 확률은 게임 규칙이며 실제 성공률이 아닙니다.");
 const source=el("a","2026 학생대제전 공식 안내");source.href=PRPG.PENALTY_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");root.setAttribute("aria-live","polite");
 const close=button("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,root,close);document.body.append(dialog);
 const open=button("포카전 승부차기",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연습에 참여하세요.";return;}
  if(dialog.open)return;
  PRPG.keys.clear();menu();dialog.showModal();
 });open.id="penalty-open";document.querySelector("aside").append(open);
 function menu(){const owner=++generation;syncBest();phase="menu";root.replaceChildren(el("p","최고 기록 "+best+"/5"+(best===5?" · 축구 대표 도장":"")),el("p","친구들과 대운동장에 모여 다섯 번의 슛을 연습합니다. 골키퍼의 위치를 보고 빈 방향을 노려 보세요. 시간 제한은 없습니다."),button("연습 시작",owned(owner,start)));}
 function start(){round=PRPG.penaltyRound();index=0;score=0;history=[];render();}
 function render(){
  const owner=++generation;phase="aim";const keeper=round[index];
  const goal=el("div");goal.setAttribute("role","group");goal.setAttribute("aria-label","슛 방향");goal.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0;border:2px solid currentColor;border-bottom:0;padding:8px;background:#5ec2b018";
  root.replaceChildren(el("h3","슛 "+(index+1)+"/5 · 골 "+score),el("p","골키퍼가 "+lanes[keeper]+" 쪽을 지키고 있어요."),goal,el("p","기록: "+(history.join(" · ")||"아직 슛 없음")));
  const choices=lanes.map((label,lane)=>button(label+(keeper===lane?" (골키퍼)":"")+" · "+Math.round(PRPG.penaltyChance(keeper,lane)*100)+"%",()=>{
   if(!dialog.open||generation!==owner||phase!=="aim")return;
   phase="result";const result=PRPG.penaltyShot(keeper,lane,Math.random());
   if(result.goal)score++;history.push(result.goal?"골":"선방");
   for(const b of choices)b.disabled=true;
   root.append(el("p",(result.goal?"골! 응원석에서 박수가 터집니다.":"선방! 친구가 다음 슛을 응원합니다.")+" · "+lanes[lane]+" 슛"),button(index===4?"결과 보기":"다음 슛",()=>{
    if(!dialog.open||generation!==owner||phase!=="result")return;
    phase="next";index++;if(index===round.length)finish();else render();
   }));
  }));for(const b of choices)b.style.cssText="min-height:56px;white-space:normal;touch-action:manipulation";goal.append(...choices);
 }
 function finish(){
  const owner=++generation;phase="finished";syncBest();best=PRPG.penaltyRecord(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3","연습 결과 "+score+"/5"),el("p",history.join(" · ")),el("p",score===5?"축구 대표 도장 획득! 양교 친구들과 하이파이브.":"친구들과 작전을 다시 의논해 봅시다."),el("p","최고 기록 "+best+"/5"),button("다시 도전",owned(owner,start)),button("연습 메뉴",owned(owner,menu)));
 }
 dialog.addEventListener("close",()=>{if(dialog.open)return;generation++;phase="closed";PRPG.keys.clear();open.focus();});
};

/* Direct reuse: Gwanak researchgames.js @ bad7c252b41d4e4b9cb1c34152a1918d2faf9c8e, snackGame catalogue,
 * preference matching, subset feasibility and scoring. Same-owner requested port.
 * POSTECH adapter: fictional spring festival booth, local record, native dialog.
 * No real menu, prices, people, dietary/allergy guidance or competition records. */
(function(){
 const BUD=10000;
 const SNK=[["🍫","초코바",1500,["단것","초코"]],["🥜","견과 믹스",3000,["짭짤","견과"]],["🍪","쿠키",2500,["단것","밀가루"]],["🍙","삼각김밥",1300,["든든"]],["🍊","귤 한 봉지",4000,["과일"]],["🥨","프레첼",2000,["짭짤","밀가루"]],
 ["🍵","녹차",1200,["음료"]],["🧃","사과 주스",1500,["음료","과일"]],["🍠","군고구마",3000,["든든"]],["🍬","민트 사탕",1000,["단것","민트"]],["🥛","두유",1300,["음료","콩"]],["🍘","쌀과자",1800,["짭짤"]]];
const LIKE=["단것","짭짤","든든","과일","음료"],CANT=["견과","밀가루","민트","콩","초코"];

 const happy=(m,set)=>set.some(i=>SNK[i][3].includes(m.like)&&!(m.cant&&SNK[i][3].includes(m.cant)));
 const solvable=ms=>{for(let mask=1;mask<1<<SNK.length;mask++){let cost=0;const set=[];for(let i=0;i<SNK.length;i++)if(mask>>i&1){cost+=SNK[i][2];set.push(i);}if(cost<=BUD&&ms.every(m=>happy(m,set)))return true;}return false;};
 const WHO=["공연 준비 친구","부스 당번 친구","응원하러 온 친구","정리 담당 친구"];
 const fallback=()=>WHO.map((n,i)=>({n,like:["단것","짭짤","든든","음료"][i],cant:null}));
 PRPG.FESTIVAL_SNACKS=SNK;
 PRPG.FESTIVAL_SOURCE="https://sunrise.postech.ac.kr/sunrise/index.do";
 PRPG.festivalSnackRound=function(rng=Math.random){
  const pk=a=>a[Math.min(a.length-1,Math.max(0,Math.floor(rng()*a.length)))];
  for(let attempt=0;attempt<12;attempt++){
   const ms=WHO.map(n=>({n,like:pk(LIKE),cant:rng()<.6?pk(CANT):null}));
   if(solvable(ms))return ms;
  }
  return fallback();
 };
 PRPG.festivalSnackScore=function(ms,ids){
  if(!Array.isArray(ids)||ids.some(i=>!Number.isInteger(i)||i<0||i>=SNK.length)||new Set(ids).size!==ids.length)return null;
  const cost=ids.reduce((a,i)=>a+SNK[i][2],0),over=cost>BUD;
  const h=over?0:ms.filter(m=>happy(m,ids)).length;
  return {cost,happy:h,over,score:over?0:h*25+Math.floor((BUD-cost)/500)};
 };
 PRPG.festivalSnackRecord=function(previous,score){
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=360;
  return Math.max(valid(previous)?previous:0,valid(score)?score:0);
 };
 PRPG.initFestivalSnack=function(w){
  const key="postech.festival.snack.best.v1";
  let best=0,round=0,score=0,satisfied=0,ms=[],sel=new Set(),phase="menu",generation=0;
  const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.festivalSnackRecord);};
  syncBest();
  const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
  const btn=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b;};
  const owned=(token,action)=>()=>{if(dialog.open&&generation===token)action();};
  const dialog=el("dialog");dialog.id="festival-snack";dialog.setAttribute("aria-labelledby","festival-snack-title");
  const title=el("h2","해맞이한마당 · 친구들의 간식 부스");title.id="festival-snack-title";
  const intro=el("p","포스텍의 봄 축제에서 영감을 받은 창작 부스입니다. 실제 판매 품목·가격·친구가 아니며, 간식 태그는 게임 규칙일 뿐 실제 식품 성분이나 알레르기 안전 정보가 아닙니다.");
  const link=el("a","2026 해맞이한마당 공식 안내");link.href=PRPG.FESTIVAL_SOURCE;link.target="_blank";link.rel="noopener noreferrer";
  const root=el("section"),close=btn("캠퍼스로 돌아가기",()=>dialog.close());
  dialog.append(title,intro,link,root,close);document.body.append(dialog);
  const open=btn("해맞이한마당 간식 부스",()=>{
   if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 축제에 참여하세요.";return;}
   if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
  });open.id="festival-snack-open";document.querySelector("aside").append(open);
  function menu(){syncBest();generation++;phase="menu";root.replaceChildren(el("p","최고 기록 "+best+"점"+(best>=250?" · 축제 부스 도장":"")),el("p","지곡회관 앞 축제를 상상하며 네 친구의 메모를 읽고 1만 원 안에서 간식을 골라요. 세 번의 장보기, 시간 제한 없음. 기록은 이 기기에만 저장됩니다."),btn("부스 준비 시작",owned(generation,start)));}
  function start(){if(phase!=="menu"&&phase!=="finished")return;round=0;score=0;satisfied=0;next();}
  function next(){round++;ms=PRPG.festivalSnackRound();sel=new Set();phase="select";render();}
  function render(){
   const g=++generation,live=()=>dialog.open&&phase==="select"&&generation===g;
   root.replaceChildren(el("h3","장보기 "+round+"/3 · 누적 "+score+"점"));
   const notes=el("ul");for(const m of ms)notes.append(el("li",m.n+": "+m.like+" 좋아함"+(m.cant?", "+m.cant+" 제외":"")+(happy(m,[...sel])?" ✓":"")));root.append(notes);
   const cost=PRPG.festivalSnackScore(ms,[...sel]);const status=el("p","장바구니 "+cost.cost.toLocaleString()+"원 / 10,000원 · "+(cost.over?"예산 초과":cost.happy+"/4명 만족"));status.setAttribute("role","status");root.append(status);
   const grid=el("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px";
   SNK.forEach((it,i)=>{const b=btn(it[0]+" "+it[1]+" · "+it[2].toLocaleString()+"원 · "+it[3].join(", "),()=>{if(!live())return;sel.has(i)?sel.delete(i):sel.add(i);render();root.children[3]?.children[i]?.focus();});b.setAttribute("aria-pressed",String(sel.has(i)));b.style.cssText="min-height:48px;white-space:normal";grid.append(b);});
   root.append(grid,btn("계산하기",()=>{if(!live())return;phase="result";const result=PRPG.festivalSnackScore(ms,[...sel]);score+=result.score;satisfied+=result.happy;
    root.replaceChildren(el("h3",round+"번째 장보기 · "+result.score+"점"),el("p",result.over?"예산 초과로 0점.":result.happy+"/4명 만족 · 남은 예산 "+(BUD-result.cost).toLocaleString()+"원"),btn(round===3?"최종 결과":"다음 장보기",()=>{if(phase!=="result"||generation!==g||!dialog.open)return;if(round===3)finish();else next();}));}));
  }
  function finish(){phase="finished";generation++;syncBest();best=PRPG.festivalSnackRecord(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
   root.replaceChildren(el("h3","부스 준비 완료 · "+score+"점"),el("p",satisfied+"/12명 만족"+(score>=250?" · 축제 부스 도장 획득!":" · 다음에는 친구 메모를 더 꼼꼼히.")),el("p","최고 기록 "+best+"점"),btn("다시 도전",owned(generation,start)),btn("부스 메뉴",owned(generation,menu)));}
  dialog.addEventListener("close",()=>{if(dialog.open)return;phase="closed";generation++;PRPG.keys.clear();open.focus();});
 };
})();


/* Direct port of Gwanak sportsday.js relay(), 3bc39714238b8ca868ef352a2087073461239d87.
 * Same-owner requested reuse: original base times, 72–84 target, timing
 * penalty calculation, missed-pass penalty and runner speed progression.
 * POSTECH adapter: native dialog, local-only record, no external RPG/PlayKit.
 * The relay is fictional team practice, not an official Science War event.
 * No third-party assets or real people; no change to existing save keys. */
(function(){
 const s={fit:0};const base=[12.4,12.1,12.2,11.9].map(v=>v-s.fit*0.02);
 const L=(ko,en)=>ko;
 PRPG.RELAY_SOURCE="https://www.postech.ac.kr/kor/college-life/stadium.do";
 PRPG.relayPass=function(leg,pos){
  if(!Number.isInteger(leg)||leg<0||leg>=base.length||!Number.isFinite(pos)||pos<0||pos>100)return null;
  if(pos>=100)return {time:base[leg]+1.6,add:1.6,message:"바통을 놓쳤다! (+1.6초)"};
  const M={textContent:""};
  const c=78,d=Math.abs(pos-c);let add;if(d<=2.5){add=-0.35;M.textContent=L("완벽한 바통!","Perfect handoff!");}else if(d<=6){add=0;M.textContent=L("무난한 바통","Clean handoff");}else{add=pos<c?0.9:0.6+(pos-c)*0.02;M.textContent=pos<c?L("너무 일찍!","Too early!"):L("늦었다!","Late!");}
  return {time:base[leg]+add,add,message:M.textContent};
 };
 PRPG.relaySpeed=function(leg){return 38+leg*7;};
 PRPG.relayRecord=function(previous,time){
  const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=47.2&&n<=55;
  return valid(previous)?(valid(time)?Math.min(previous,time):previous):(valid(time)?time:null);
 };
 PRPG.initRelayPractice=function(w){
  const key="postech.relay.best.v1";let best=null;
  const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.relayRecord);};
  syncBest();
  const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
  const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
  const dialog=el("dialog");dialog.id="relay-practice";dialog.setAttribute("aria-labelledby","relay-practice-title");
  const title=el("h2","친구들과 단합대회 · 계주 연습");title.id="relay-practice-title";
  const intro=el("p","포스텍 대운동장을 배경으로 상상한 네 친구의 창작 계주입니다. 실제 포카전 종목이나 대회 기록이 아닙니다. 실제 운동 기록이 아닌 게임 내 점수입니다.");
  const link=el("a","포스텍 공식 대운동장 안내");link.href=PRPG.RELAY_SOURCE;link.target="_blank";link.rel="noopener noreferrer";
  const root=el("section");let leg=0,total=0,pos=0,last=0,raf=0,generation=0,phase="closed",history=[];
  function stop(){generation++;if(raf)cancelAnimationFrame(raf);raf=0;}
  // Same native-dialog ownership adapter as Gwanak lifeCardGuard in Science War / recruit.
  const owned=(token,action)=>()=>{if(dialog.open&&generation===token)action();};
  const close=btn("캠퍼스로 돌아가기",()=>{stop();phase="closed";dialog.close();});
  dialog.append(title,intro,link,root,close);document.body.append(dialog);
  const open=btn("단합대회 계주",()=>{
   if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연습하세요.";return;}
   if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
  });open.id="relay-practice-open";document.querySelector("aside").append(open);
  const bestText=()=>best===null?"최고 기록 없음":"최고 기록 "+best.toFixed(2)+"초"+(best<=48?" · 단합대회 도장":"");
  function menu(){syncBest();stop();phase="menu";root.replaceChildren(el("p",bestText()),el("p","흰 구간(72~84%)에서 바통을 넘겨요. 네 번의 전달을 연습합니다. 각 주자는 준비 버튼을 누르면 달리기 시작해요."),btn("계주 시작",owned(generation,start)));}
  function start(){if(!dialog.open||!["menu","finished"].includes(phase))return;leg=0;total=0;history=[];prepare();}
  function prepare(){
   stop();phase="ready";pos=0;const g=generation;
   root.replaceChildren(el("h3",(leg+1)+"번 주자 / 4"),el("p",history.join(" · ")||"친구가 출발을 기다립니다."),btn("주자 출발",()=>{if(!dialog.open||phase!=="ready"||generation!==g)return;run();}));
  }
  function run(){
   phase="running";pos=0;const g=++generation;
   const track=el("div");track.style.cssText="position:relative;height:36px;border:1px solid #777;border-radius:12px;overflow:hidden;background:#b4533d;margin:12px 0";
   track.setAttribute("aria-hidden","true");
   const zone=el("div");zone.style.cssText="position:absolute;top:0;bottom:0;left:72%;width:12%;background:#fff9";
   const runner=el("span","🏃");runner.style.cssText="position:absolute;top:5px;left:0%;transform:translateX(-50%);font-size:22px";track.append(zone,runner);
   const status=el("p","출발! 흰 구간에서 바통을 넘기세요.");
   const pass=btn("바통 넘기기",()=>{if(live()&&!document.hidden)settle(pos);});pass.style.cssText="min-height:48px;width:100%";
   root.replaceChildren(el("h3",(leg+1)+"번 주자 / 4"),track,status,pass);
   pass.focus();
   function live(){return dialog.open&&phase==="running"&&generation===g;}
   function settle(at){
    if(!live())return;stop();phase="result";
    const result=PRPG.relayPass(leg,at);total+=result.time;history.push((leg+1)+"번: "+result.message);leg++;
    const done=leg===base.length,token=generation;
    root.replaceChildren(el("h3",result.message),el("p","구간 기록 "+result.time.toFixed(2)+"초"),btn(done?"최종 결과":"다음 주자",()=>{if(!dialog.open||phase!=="result"||token!==generation)return;if(done)finish();else prepare();}));
   }
   last=performance.now();
   function loop(now){
    if(!live())return;
    if(document.hidden){last=null;}else{
     const dt=last===null?0:Math.min(0.05,Math.max(0,(now-last)/1000));last=now;
     pos+=dt*PRPG.relaySpeed(leg);runner.style.left=Math.min(100,pos)+"%";if(pos>=100){settle(100);return;}
    }
    raf=requestAnimationFrame(loop);
   }
   raf=requestAnimationFrame(loop);
  }
  function finish(){
   stop();phase="finished";const time=+total.toFixed(2);syncBest();best=PRPG.relayRecord(best,time);
   try{localStorage.setItem(key,JSON.stringify(best))}catch{}
   root.replaceChildren(el("h3","계주 완주 · "+time.toFixed(2)+"초"),el("p",history.join(" · ")),el("p",bestText()),btn("다시 도전",owned(generation,start)),btn("연습 메뉴",owned(generation,menu)));
  }
  dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";PRPG.keys.clear();open.focus();});
  document.addEventListener("visibilitychange",()=>{last=null;});
  dialog.addEventListener("cancel",()=>{stop();phase="closed";});
 };
})();

/* Direct core port: Gwanak campushappen.js photoGame @ b1a540a2794f5ffdd9135e023a293a3d38afc928.
 * Same-owner requested reuse. Canvas/XP/save hooks adapted; no external assets.
 * Graduation photography inspiration: POSTECH department report 2026-02-20.
 * Fictional activity; no camera, real student photos, or personal data. */
(function(){
"use strict";
PRPG.photoRecord=function(old,score){const valid=n=>Number.isInteger(n)&&n>=0&&n<=300;return Math.max(valid(old)?old:0,valid(score)?score:0);};
PRPG.createPhotoGame=function(rng=Math.random){
 const rr=()=>rng(),pk=a=>a[Math.floor(rr()*a.length)],say=(st,t,s)=>{st.say=t;st.sayT=s||1.5;};
 const MG={snd(){},tip(){},sub(){}},rec=()=>({best:0});
 const done=(st,id,score,result,o)=>{st.over=true;st.result=result;st.badge=o.titles.some(([condition])=>condition);};
function photoGame(){const W=360,H=400,N=12,SHOTS=3,DUR=30;let st;
  const shoot=()=>{if(!st||st.over||st.flash>0)return;const open=st.ppl.filter(p=>!p.shut).length;const s=open===N?100:Math.max(0,open*7-20);st.score+=s;st.shots++;st.flash=.5;st.last=open;
    say(st,open===N?"찰칵! 모두 눈을 떴다. 액자에 걸 사진":`찰칵… ${N-open}명이 눈을 감았다`,1.4);MG.snd(open===N?"good":"click");if(st.shots>=SHOTS)fin();};
  const fin=()=>{const s=st.score;done(st,"photo",s,s>=300?"전원 눈 뜬 사진 세 장! 사진관 전설":s>=200?"그중 한 장은 쓸 만하다":"모두가 한 명씩 눈을 감은 사진만 남았다",{name:"단체 사진",xp:40,div:7,good:s>=200,titles:[[s>=300,"단체 사진의 신"]]});};
  const g={id:"photo",title:"📸 단체 사진",w:W,h:H,buttons:[["찰칵!",shoot,true,true],["다시",()=>g.start()]],
   start(){st={clock:0,ppl:[],score:0,shots:0,flash:0,over:false,say:"",sayT:0,last:-1};for(let i=0;i<N;i++)st.ppl.push({x:50+(i%6)*52,y:i<6?170:240,shut:rr()<.3,t:1+rr()*3,f:pk(["🧑‍🎓","👩‍🎓","👨‍🎓"])});
     say(st,"기사님: 자, 하나 둘 셋에 눈 크게 뜨세요~",2);MG.tip("눈 감은 사람(😑)을 눌러 깨운다. 모두 눈을 뜬 순간 '찰칵!' 세 장.");MG.sub(`최고 ${rec("photo").best}점`);},
   key(k,d,rep){if(d&&!rep&&(k===" "||k==="Enter")){shoot();return true;}return false;},
   tap(x,y){if(!st||st.over)return;let b=null,bd=30;for(const p of st.ppl){const d=Math.hypot(x-p.x,y-p.y);if(d<bd){bd=d;b=p;}}if(b&&b.shut){b.shut=false;b.t=1.2+rr()*2.4;MG.snd("click");}},
   step(dt){st.clock+=dt;st.sayT-=dt;st.flash-=dt;if(st.over)return;const sp=1+st.shots*.35;for(const p of st.ppl){p.t-=dt*sp;if(p.t<=0){if(!p.shut){p.shut=true;p.t=9;}else p.t=9;}}
     if(st.clock>=DUR&&!st.over){while(st.shots<SHOTS&&!st.over){st.flash=0;shoot();}}},
   get state(){return st;}};return g;}
 return photoGame();
};
PRPG.initGroupPhoto=function(w){
 const key="postech.group.photo.best.v1";let best=0;
 const syncBest=()=>{best=PRPG.activityBestFromStorage(key,best,PRPG.photoRecord);};
  syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const btn=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b;};
 const dialog=el("dialog");dialog.id="group-photo";dialog.setAttribute("aria-labelledby","group-photo-title");
 const title=el("h2","졸업 기념 · 친구들과 단체 사진");title.id="group-photo-title";
 const intro=el("p","가상의 친구 12명과 30초 동안 기념 사진 세 장을 찍어요. 실제 졸업생, 사진, 촬영 장소나 공식 행사 규칙이 아닙니다. 카메라 권한이나 개인정보가 필요하지 않아요.");
 const source=el("a","포스텍 학위수여식 소식");source.href="https://semi.postech.ac.kr/semi/communication/news.do?articleNo=44523&mode=view";source.target="_blank";source.rel="noopener noreferrer";
 const wiki=el("a","공개 위키(학교 배경 참고)");wiki.href="https://en.wikipedia.org/wiki/Pohang_University_of_Science_and_Technology";wiki.target="_blank";wiki.rel="noopener noreferrer";
 const root=el("section"),close=btn("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,el("span"," · "),wiki,root,close);document.body.append(dialog);
 let game=null,raf=0,last=null,epoch=0,phase="closed",clock,feedback,faces,shoot;
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=null;++epoch;}
 // Native-dialog equivalent of Gwanak lifeCardGuard: only the current card owns actions.
 const owned=(token,action)=>()=>{if(dialog.open&&epoch===token)action();};
 const open=btn("친구들과 단체 사진",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="group-photo-open";document.querySelector("aside").append(open);
 function menu(){syncBest();stop();phase="menu";game=null;root.replaceChildren(el("p","최고 "+best+"/300점"+(best===300?" · 추억 사진 도장":"")+" · 눈 감은 친구를 눌러 깨우고 세 장을 찍으세요. 시간이 끝나면 남은 사진은 자동 촬영됩니다."),btn("사진 준비",owned(epoch,start)));}
 function start(){
  if(!dialog.open||!["menu","finished"].includes(phase))return;
  stop();phase="playing";game=PRPG.createPhotoGame();game.start();
  const token=epoch;clock=el("p");feedback=el("p");feedback.setAttribute("role","status");
  const group=el("div");group.setAttribute("role","group");group.setAttribute("aria-label","가상의 친구 12명");
  group.setAttribute("style","display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px");
  faces=game.state.ppl.map((p,i)=>btn("친구 "+(i+1),()=>{if(!live(token))return;game.tap(p.x,p.y);render(token);}));
  faces.forEach(b=>b.setAttribute("style","min-height:44px;white-space:normal;overflow-wrap:anywhere"));
  group.append(...faces);
  shoot=btn("찰칵!",()=>{if(!live(token))return;game.buttons[0][1]();render(token);});
  root.replaceChildren(clock,group,feedback,shoot);render(token);raf=requestAnimationFrame(t=>frame(t,token));
 }
 function live(token){return token===epoch&&phase==="playing"&&dialog.open&&!document.hidden&&game&&!game.state.over;}
 function render(token){
  if(token!==epoch||!game)return;
  const st=game.state;if(st.over){finish();return;}
  clock.textContent=Math.max(0,Math.ceil(30-st.clock))+"초 · "+st.shots+"/3장 · "+st.score+"점";
  faces.forEach((b,i)=>{const p=st.ppl[i],label="친구 "+(i+1)+(p.shut?" · 눈 감음":" · 눈 뜸");if(b.textContent!==label)b.textContent=label;});
  const count=st.ppl.filter(p=>p.shut).length;
  const msg=(st.sayT>0?st.say+" · ":"")+(count?"눈 감은 친구 "+count+"명":"모두 눈을 떴어요!");
  if(feedback.textContent!==msg)feedback.textContent=msg;
  shoot.disabled=st.flash>0;
 }
 function frame(t,token){
  if(token!==epoch||phase!=="playing"||!dialog.open)return;raf=0;
  if(document.hidden)last=null;else{
   if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;
   render(token);if(token!==epoch)return;
  }
  raf=requestAnimationFrame(next=>frame(next,token));
 }
 function finish(){
  const st=game.state;stop();phase="finished";syncBest();best=PRPG.photoRecord(best,st.score);
  try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("p",st.result+" · "+st.score+"/300점 · 최고 "+best+"점"+(st.badge?" · 추억 사진 도장":"")),btn("다시 도전",owned(epoch,start)),btn("처음으로",owned(epoch,menu)));
 }
 document.addEventListener("visibilitychange",()=>{last=null;});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();if(type==="keydown"&&e.repeat&&(e.key===" "||e.key==="Enter"))e.preventDefault();e.stopImmediatePropagation();}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";game=null;PRPG.keys.clear();open.focus();});
};
})();

/* Direct core reuse: Gwanak campushappen.js @ 508148e95e010fa36327b0ed1cd8001e073ad68b, umbrellaGame.
 * Same-owner requested port. Original catalogue, distinct candidate generation,
 * layout hit testing, timing, scoring and round outcomes; native accessible
 * buttons replace canvas drawing, original upstream XP/title/network hooks omitted.
 * POSTECH setting: fictional rainy evening near Tae-Joon Park Digital Library.
 * Official: https://www.postech.ac.kr/kor/college-life/digital_library.do
 * No claim about actual umbrella racks, weather, people or library policies.
 */
(function(){
"use strict";
const UCOL=["#e03131","#1c7ed6","#2f9e44","#f59f00","#212529","#ae3ec9","#868e96","#f783ac"],UPAT=["민무늬","물방울","줄무늬","체크"],UHAN=["J자 손잡이","곧은 손잡이"];

const COLOR=["빨강","파랑","초록","주황","검정","보라","회색","분홍"];
PRPG.createUmbrellaGame=function(rng=Math.random){
 const rr=()=>rng(),pk=a=>a[Math.floor(rr()*a.length)],shuf=a=>a.slice().sort(()=>rr()-.5);
 const say=(st,t,s)=>{st.say=t;st.sayT=s||1.5;};
 const MG={tip(){},sub(){},snd(){}},rec=()=>({best:0});
 function done(st,id,score,result,o){st.over=true;st.result=result;st.badge=o.titles.some(([c])=>c);}
 function umbrellaGame(){const W=360,H=420,ROUNDS=4;let st;
  const mk=()=>({c:Math.floor(rr()*UCOL.length),p:Math.floor(rr()*UPAT.length),h:Math.floor(rr()*2)});const same=(a,b)=>a.c===b.c&&a.p===b.p&&a.h===b.h;
  const newRound=()=>{const me=mk();const n=8+st.round*3;const list=[me];while(list.length<n){const u=mk();if(st.round>=2&&rr()<.5){u.c=me.c;}if(st.round>=3&&rr()<.5){u.p=me.p;}if(!list.some(x=>same(x,u)))list.push(u);}
    st.me=me;st.list=shuf(list);st.ph="show";st.pt=st.round>=2?1.6:2.2;st.rt=10;};
  const pos=i=>{const n=st.list.length,cols=Math.min(6,n);const row=Math.floor(i/cols),col=i%cols;return [30+col*(W-60)/(cols-1||1),130+row*95];};
  const g={id:"umbrella",title:"☂️ 내 우산 찾기",w:W,h:H,buttons:[["다시",()=>g.start(),true]],
   start(){st={round:0,score:0,over:false,clock:0,say:"",sayT:0,wrong:0};newRound();MG.tip("처음 보여 주는 내 우산의 색, 무늬, 손잡이를 기억했다가 우산꽂이에서 눌러 찾는다.");MG.sub(`최고 ${rec("umbrella").best}점`);},
   tap(x,y){if(!st||st.over||st.ph!=="find"||st.rt<=0)return;let b=-1,bd=34;st.list.forEach((u,i)=>{const [px,py]=pos(i);const d=Math.hypot(x-px,y-(py+8));if(d<bd){bd=d;b=i;}});if(b<0)return;
     if(same(st.list[b],st.me)){const s=Math.round(40+st.rt*6);st.score+=s;say(st,`내 우산이다! (+${s})`,1);MG.snd("good");st.ph="res";st.pt=1;}else{st.rt=Math.max(0,st.rt-2);st.wrong++;say(st,pk(["남의 우산이다. 우산 도둑 될 뻔","비슷한데 아니다","주인 있는 우산이에요!"]),1);MG.snd("click");}},
   step(dt){st.clock+=dt;st.sayT-=dt;if(st.over)return;if(st.ph==="show"){st.pt-=dt;if(st.pt<=0)st.ph="find";}else if(st.ph==="find"){st.rt-=dt;if(st.rt<=0){say(st,"못 찾았다… 편의점 우산을 샀다",1.2);st.ph="res";st.pt=1.2;}}
     else if(st.ph==="res"){st.pt-=dt;if(st.pt<=0){st.round++;if(st.round>=ROUNDS){const s=st.score;done(st,"umbrella",s,s>=360?"우산꽂이의 셜록":s>=220?"비 맞지 않고 집에 갔다":"오늘도 편의점 우산이 늘었다",{name:"우산 찾기",xp:35,div:9,good:s>=220,titles:[[s>=380,"우산을 잃어버리지 않는 사람"]]});}else newRound();}}},
   get state(){return st;}};return g;}

 const g=umbrellaGame();
 g.choose=i=>{
  if(!Number.isInteger(i)||!g.state||i<0||i>=g.state.list.length)return;
  const cols=Math.min(6,g.state.list.length);
  g.tap(30+(i%cols)*(g.w-60)/(cols-1||1),138+Math.floor(i/cols)*95);
 };
 return g;
};
PRPG.umbrellaRecord=function(a,b){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=400;
 return Math.max(valid(a)?a:0,valid(b)?b:0);
};
PRPG.initUmbrellaPractice=function(w){
 const key="postech.umbrella.best.v1";
 const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"0")}catch{return 0}};
 let best=PRPG.umbrellaRecord(read(),0);
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;e.style.minHeight="44px";return e;};
 const dialog=el("dialog");dialog.id="umbrella-practice";dialog.setAttribute("aria-labelledby","umbrella-title");
 const title=el("h2","비 오는 도서관 · 내 우산 찾기");title.id="umbrella-title";
 const intro=el("p","박태준학술정보관에서 공부하고 나온 가상의 저녁입니다. 실제 우산꽂이 배치나 날씨가 아닌 창작 기억력 게임입니다.");
 const source=el("a","포스텍 공식 도서관 안내");source.href="https://www.postech.ac.kr/kor/college-life/digital_library.do";source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section"),close=btn("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,root,close);document.body.append(dialog);
 let game=null,raf=0,last=null,phase="closed",generation=0,signature="",status,feedback;
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=null;generation++;}
 // Adapt Gwanak rpg-life.js lifeCardGuard: a detached button no longer owns this card.
 const owned=(label,action)=>{const token=generation,e=btn(label,()=>{if(dialog.open&&generation===token&&root.contains(e))action();});return e;};
 const open=btn("도서관 우산 찾기",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="umbrella-open";document.querySelector("aside").append(open);
 function menu(){stop();game=null;phase="menu";best=PRPG.umbrellaRecord(best,read());root.replaceChildren(el("p","최고 "+best+"점 · 4라운드. 색, 무늬, 손잡이를 기억하세요. 오답은 2초 감소. 화면을 벗어나면 시간이 멈춥니다."),owned("연습 시작",start));}
 function start(){
  if(!dialog.open||!["menu","finished"].includes(phase))return;
  stop();game=PRPG.createUmbrellaGame();game.start();phase="playing";signature="";
  render();const token=generation;raf=requestAnimationFrame(t=>frame(t,token));
 }
 const describe=u=>COLOR[u.c]+" · "+UPAT[u.p]+" · "+UHAN[u.h];
 function choose(i){if(!dialog.open||phase!=="playing"||document.hidden||!game||game.state.ph!=="find")return;game.choose(i);render();}
 function render(){
  const st=game.state,sig=st.round+":"+st.ph;
  if(sig!==signature){
   signature=sig;status=el("p");feedback=el("p");feedback.setAttribute("role","status");
   const heading=el("h3","라운드 "+(st.round+1)+"/4");
   if(st.ph==="show"){
    const sample=el("p","기억할 우산: "+describe(st.me));sample.style.borderLeft="8px solid "+UCOL[st.me.c];
    root.replaceChildren(heading,status,sample,feedback);
   }else if(st.ph==="find"){
    const grid=el("div");grid.setAttribute("role","group");grid.setAttribute("aria-label","우산 선택");
    grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px";
    for(let i=0;i<st.list.length;i++){const u=st.list[i],b=owned(describe(u),()=>choose(i));b.style.borderLeft="8px solid "+UCOL[u.c];grid.append(b);}
    root.replaceChildren(heading,status,grid,feedback);
   }else root.replaceChildren(heading,status,feedback);
  }
  status.textContent=st.score+"점 · "+(st.ph==="show"?"기억 "+Math.max(0,Math.ceil(st.pt))+"초":st.ph==="find"?"찾기 "+Math.max(0,Math.ceil(st.rt))+"초":"결과");
  const msg=st.sayT>0?st.say:"";if(feedback.textContent!==msg)feedback.textContent=msg;
 }
 function frame(t,token){
  if(token!==generation||phase!=="playing"||!dialog.open)return;
  raf=0;
  if(document.hidden)last=null;
  else {if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;if(game.state.over){finish();return;}render();}
  raf=requestAnimationFrame(n=>frame(n,token));
 }
 function finish(){
  const st=game.state;stop();phase="finished";best=PRPG.umbrellaRecord(PRPG.umbrellaRecord(best,read()),st.score);
  try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3",st.result),el("p",st.score+"점 / 최고 "+best+"점"+(st.badge?" · 우산 명탐정 도장":"")),owned("다시 도전",start),owned("처음으로",menu));
 }
 document.addEventListener("visibilitychange",()=>{last=null;});
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";game=null;PRPG.keys.clear();open.focus();});
};
})();

/* Direct core port: Gwanak minigames.js seatGame @ 9ba2234341645460b20cbdad3ea8d79a92912742.
 * Source: https://github.com/yj-yu/gwanak-rpg/blob/9ba2234341645460b20cbdad3ea8d79a92912742/minigames.js
 * Same-owner requested reuse; original grid, spawn intervals, seat lifetimes,
 * hit testing, timing and penalties retained. No external assets or upstream save.
 * Fictional spectator guidance inspired by the official Science War basketball event;
 * this is not the actual gym seating plan, reservation system or student data.
 */
(function(){
"use strict";
PRPG.createSpectatorGame=function(rng=Math.random){
 const rr=()=>rng(),pk=a=>a[Math.floor(rr()*a.length)],tip=()=>{},sub=()=>{},snd=()=>{},D={seat:{best:0}};
 function seatGame(){const W=360,H=400,C=6,RW=5,DUR=30;let st=null;
  const pos=i=>({x:16+(i%C)*55,y:84+Math.floor(i/C)*60});
  const say=(t,s)=>{st.msg=t;st.msgT=s||1.8;};
  const BAG=["이미 주인이 있는 자리예요","예약된 자리는 비워 두세요","다른 관중의 자리를 존중해요"];
  function end(){st.over=true;const n=st.score;st.result=n>=12?"응원석 안내 완료!":n>=8?"친구들이 자리를 찾았어요":"다음 경기에는 더 잘 안내해 봐요";st.badge=n>=8&&st.bad===0;}
  const g={id:"spectator",title:"포카전 관중 안내",w:W,h:H,buttons:[["다시",()=>g.start(),true]],
   start(){st={clock:0,score:0,miss:0,bad:0,freeze:0,next:0.5,seats:Array.from({length:C*RW},()=>({s:"p",t:0,c:pk(["#5b7aa6","#a65b5b","#5ba67a","#8a6aa6","#a68a5b","#4d8f99"])})),over:false,msg:"",msgT:0,hard:false};
     tip("빈자리를 눌러 친구를 안내한다. 예약석은 건드리지 않는다.");sub(`최고 ${D.seat.best}자리`);say("경기 전 관중을 안내해요",2);},
   step(dt){st.clock+=dt;st.msgT-=dt;if(st.over)return;st.freeze-=dt;
     if(st.clock>=DUR){end();return;}
     if(!st.hard&&st.clock>=15){st.hard=true;say("경기 직전! 빈자리가 빨리 찬다",2.2);}
     st.next-=dt;if(st.next<=0){st.next=(st.hard?0.4:0.7)*(0.7+rr()*0.6);const ps=[];st.seats.forEach((s,i)=>{if(s.s==="p")ps.push(i);});
       if(ps.length){const s=st.seats[pk(ps)];if(rr()<0.32){s.s="b";s.t=st.hard?1.5:1.9;}else{s.s="e";s.t=st.hard?0.8:1.25;}}}
     for(const s of st.seats)if(s.s!=="p"){s.t-=dt;if(s.t<=0){if(s.s==="e")st.miss++;s.s="p";s.c=pk(["#5b7aa6","#a65b5b","#5ba67a","#8a6aa6","#a68a5b","#4d8f99"]);}}},
   tap(x,y){if(!st||st.over||st.freeze>0)return;for(let i=0;i<st.seats.length;i++){const p=pos(i);if(x<p.x||x>p.x+50||y<p.y||y>p.y+52)continue;const s=st.seats[i];
       if(s.s==="e"){s.s="me";s.t=0.7;st.score++;snd("good");if(st.score===5)say("좋아, 감 잡았다");if(st.score===10)say("친구 열 명을 안내했어요");if(st.score===15)say("안내 솜씨가 좋아요");}
       else if(s.s==="b"){st.bad++;st.freeze=0.8;say(pk(BAG),1.6);snd("click");}return;}},
   get state(){return st;}};return g;}

 const g=seatGame();g.choose=i=>{if(Number.isInteger(i)&&i>=0&&i<30)g.tap(16+(i%6)*55+25,84+Math.floor(i/6)*60+26);};return g;
};
// Preserve elapsed visible time even on slow WebGL frames; bound each donor simulation step.
PRPG.advanceSpectatorClock=function(game,elapsed){
 if(!Number.isFinite(elapsed)||elapsed<=0)return;
 let remaining=Math.min(30,elapsed);
 while(remaining>0&&!game.state.over){const dt=Math.min(.25,remaining);game.step(dt);remaining-=dt;}
};
PRPG.spectatorRecord=function(a,b){const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;return Math.max(valid(a)?a:0,valid(b)?b:0);};
// Keep the numeric best record; a clean round is a separate monotonic local achievement.
PRPG.spectatorCleanRound=function(st){return st?.over===true&&st.badge===true&&st.bad===0&&Number.isInteger(st.score)&&st.score>=8&&st.score<=100;};
PRPG.initSpectatorPractice=function(w){
 const key="postech.spectator.best.v1",read=()=>{try{return JSON.parse(localStorage.getItem(key)||"0")}catch{return 0}};
 let best=PRPG.spectatorRecord(read(),0),game=null,raf=0,last=null,epoch=0,phase="closed",status,grid,cells;
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;e.style.minHeight="44px";return e;};
 const dialog=el("dialog");dialog.id="spectator-practice";dialog.setAttribute("aria-labelledby","spectator-title");
 const title=el("h2","포카전 · 관중 안내");title.id="spectator-title";
 const intro=el("p","포카전 농구 경기에서 영감을 받은 창작 안내 게임입니다. 실제 체육관 좌석이나 예약 정보가 아닙니다.");
 const source=el("a","포카전 공식 행사 안내");source.href="https://www.postech.ac.kr/kor/college-life/festival.do";source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");dialog.append(title,intro,source,root,btn("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=null;epoch++;}
 const owned=(label,fn)=>{const token=epoch;return btn(label,()=>{if(dialog.open&&token===epoch)fn();});};
 const open=btn("포카전 관중 안내",()=>{if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 참여하세요.";return;}if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();});
 open.id="spectator-open";document.querySelector("aside").append(open);
 function menu(){stop();game=null;phase="menu";best=PRPG.spectatorRecord(best,read());root.replaceChildren(el("p","최고 "+best+"명 · 30초 동안 빈자리에 친구를 안내하세요. 예약석을 누르면 잠시 안내할 수 없습니다. 화면을 벗어나면 시간이 멈춥니다."),owned("안내 시작",start));}
 function start(){if(!dialog.open||!["menu","finished"].includes(phase))return;stop();game=PRPG.createSpectatorGame();game.start();phase="playing";const token=epoch;
  // Keep target positions stable when the status message or seat label changes.
  status=el("p");status.style.cssText="min-height:4.8em;line-height:1.2";grid=el("div");grid.setAttribute("role","group");grid.setAttribute("aria-label","가상 관중석");grid.style.cssText="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px";
  cells=Array.from({length:30},(_,i)=>{const cell=owned("자리 "+(i+1),()=>{if(phase!=="playing"||document.hidden||game.state.over)return;game.choose(i);render();});cell.style.cssText="height:56px;min-height:44px;min-width:0;padding:2px;white-space:normal;overflow-wrap:anywhere;line-height:1.2";return cell;});grid.append(...cells);root.replaceChildren(status,grid);render();raf=requestAnimationFrame(t=>frame(t,token));
 }
 function render(){const st=game.state;status.textContent=Math.max(0,Math.ceil(30-st.clock))+"초 · 안내 "+st.score+"명 · 예약석 실수 "+st.bad+"회"+(st.msgT>0?" · "+st.msg:"");
  const labels={p:"착석 중",b:"예약석",e:"빈자리",me:"안내 완료"};st.seats.forEach((s,i)=>{const label=(i+1)+" "+labels[s.s];if(cells[i].textContent!==label)cells[i].textContent=label;cells[i].style.borderColor=s.s==="e"?"#4aa66b":s.s==="b"?"#c89b58":"";});}
 function frame(t,token){if(token!==epoch||phase!=="playing"||!dialog.open)return;raf=0;if(document.hidden)last=null;else{if(last!==null)PRPG.advanceSpectatorClock(game,(t-last)/1000);last=t;if(game.state.over){finish();return;}render();}raf=requestAnimationFrame(n=>frame(n,token));}
 function finish(){const st=game.state;stop();phase="finished";best=PRPG.spectatorRecord(PRPG.spectatorRecord(best,read()),st.score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
   if(PRPG.spectatorCleanRound(st)){try{localStorage.setItem("postech.spectator.clean.v1","true")}catch{}}
  root.replaceChildren(el("h3",st.result),el("p","안내 "+st.score+"명 · 최고 "+best+"명"+(st.badge?" · 배려하는 응원단 도장":"")),owned("다시 도전",start),owned("처음으로",menu));}
 document.addEventListener("visibilitychange",()=>{last=null;});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();if(type==="keydown"&&e.repeat&&(e.key===" "||e.key==="Enter"))e.preventDefault();e.stopImmediatePropagation();}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";game=null;PRPG.keys.clear();open.focus();});
};
})();


/* Direct timing core from read-only Gwanak sports.js blob 7f877a5d7071338268df3e6f72ded83605e116da.
 * setZone / shoot / mgTick: distance, phase, hit window and near-miss probability
 * unchanged. Native POSTECH practice adapter; simulated distances, five shots,
 * local completed-round record only. No upstream world, XP, meshes or save keys.
 * Same-owner requested code reuse, no third-party assets.
 * Official: https://pokawar.postech.ac.kr/pokawar/index.do
 * Facility: https://www.postech.ac.kr/kor/college-life/gym.do
 * Unofficial context: https://m.namu.moe/w/포카전
 */
(function(){
"use strict";
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distances=[2,3.5,5,6,7];
PRPG.createHoopPractice=function(rng=Math.random){
 const MG={ph:0,shots:0,made:0,over:false,dist:distances[0],zc:0,zw:0,spd:0};
 function setZone(){const dist=distances[MG.shots];MG.dist=dist;MG.zc=0.62;MG.zw=clamp(0.15-dist*0.011,0.05,0.14);MG.spd=0.9+dist*0.08;}
 setZone();
 return {
  state:MG,
  marker(){const m=(Math.sin(MG.ph)+1)/2;return m;},
  step(dt){if(!MG.over&&Number.isFinite(dt)&&dt>0){MG.ph+=dt*MG.spd*3.2;MG.ph%=2*Math.PI;}},
  shoot(){
   if(MG.over)return null;
   const m=(Math.sin(MG.ph)+1)/2;const off=Math.abs(m-MG.zc);
   const made=off<MG.zw||(off<MG.zw*1.6&&rng()<0.4);
   const result={made,dist:MG.dist,marker:m};
   MG.shots++;if(made)MG.made++;
   MG.over=MG.shots===distances.length;
   if(!MG.over){MG.ph=0;setZone();}
   return result;
  }
 };
};
PRPG.hoopRecord=function(a,b){const valid=n=>Number.isInteger(n)&&n>=0&&n<=5;return Math.max(valid(a)?a:0,valid(b)?b:0);};
PRPG.initHoopPractice=function(w){
 const key="postech.hoop.best.v1",record=PRPG.hoopRecord;
 let best=0,game=null,raf=0,last=null,epoch=0,phase="closed";
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;e.style.minHeight="44px";return e;};
 const dialog=el("dialog");dialog.id="hoop-practice";dialog.setAttribute("aria-labelledby","hoop-title");
 const title=el("h2","포카전 · 농구 슛 연습");title.id="hoop-title";
 const intro=el("p","실제 포카전 농구 종목에서 착안한 창작 연습입니다. 거리와 점수는 게임용이며 실제 경기 기록이나 체육관 이용 허가가 아닙니다.");
 const source=el("a","포카전 공식 안내");source.href="https://pokawar.postech.ac.kr/pokawar/index.do";source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");dialog.append(title,intro,source,root,btn("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 const sync=()=>{best=PRPG.activityBestFromStorage(key,best,record);};
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=null;epoch++;}
 const owned=(label,fn)=>{const token=epoch;return btn(label,()=>{if(dialog.open&&token===epoch)fn();});};
 const open=btn("포카전 농구 슛",()=>{if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 참여하세요.";return;}if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();});open.id="hoop-open";document.querySelector("aside").append(open);
 function menu(){stop();sync();game=null;phase="menu";root.replaceChildren(el("p","최고 "+best+"/5"+(best===5?" · 농구 슈터 도장":"")),el("p","다섯 거리에서 슛을 연습하세요. 움직이는 막대가 초록 구간에 들어오면 슛! 화면을 벗어나면 시간이 멈춥니다."),owned("연습 시작",()=>{game=PRPG.createHoopPractice();prepare();}));}
 function prepare(){
  stop();phase="aiming";const token=epoch,st=game.state;
  const status=el("p",(st.shots+1)+"/5 · 거리 "+st.dist+"m · 성공 "+st.made+"회");
  const bar=el("div");bar.setAttribute("aria-hidden","true");bar.style.cssText="position:relative;height:20px;background:#3a4150;border-radius:8px;overflow:hidden";
  const zone=el("div");zone.style.cssText="position:absolute;top:0;bottom:0;background:#3fbf6a;left:"+((st.zc-st.zw)*100)+"%;width:"+(st.zw*200)+"%";
  const marker=el("div");marker.style.cssText="position:absolute;top:0;bottom:0;width:4px;background:#ffd54a";bar.append(zone,marker);
  const cue=el("p","");cue.style.minHeight="1.5em";
  function render(){const m=game.marker();marker.style.left="calc("+m*100+"% - 2px)";const text=Math.abs(m-st.zc)<st.zw?"슛 타이밍!":"타이밍 기다리기";if(cue.textContent!==text)cue.textContent=text;}
  function frame(t){if(token!==epoch||phase!=="aiming"||!dialog.open)return;raf=0;if(document.hidden)last=null;else{if(last!==null)game.step((t-last)/1000);last=t;render();}raf=requestAnimationFrame(frame);}
  root.replaceChildren(status,bar,cue,owned("슛!",()=>{
   if(phase!=="aiming"||document.hidden)return;
   const result=game.shoot();stop();phase="result";
   if(game.state.over){sync();best=record(best,game.state.made);try{localStorage.setItem(key,JSON.stringify(best))}catch{}}
   root.replaceChildren(el("h3",result.made?"슛 성공!":"아쉬운 슛"),el("p","성공 "+game.state.made+"/"+game.state.shots+(game.state.over?" · 최고 "+best+"/5"+(game.state.made===5?" · 농구 슈터 도장":""):"")),game.state.over?owned("다시 도전",()=>{game=PRPG.createHoopPractice();prepare();}):owned("다음 슛",prepare),owned("처음으로",menu));
  }));render();raf=requestAnimationFrame(frame);
 }
 document.addEventListener("visibilitychange",()=>{last=null;});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();if(type==="keydown"&&e.repeat&&(e.key===" "||e.key==="Enter"))e.preventDefault();e.stopImmediatePropagation();}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();phase="closed";game=null;PRPG.keys.clear();open.focus();});
};
})();

/* Direct Gwanak sportsday.js tug() core, blob 18fe108c58a8f43735dd6ec1b09016e76c332385.
 * Same-owner requested reuse; original timing thresholds, rope forces, streak
 * and cursor travel copied below. Native dialog and isolated record adapter.
 * Fictional practice, not an official POKAWAR event or real result.
 * Historical inspiration: https://ai.postech.ac.kr/gallery/view/page/1/id/331
 * Venue: https://www.postech.ac.kr/kor/college-life/stadium.do */
(function(){
 const L=(ko,en,n)=>n===undefined?ko:ko.replace("{#}",n);
 PRPG.createTugPractice=function(){
  const pow=1,foe=1.05,M={textContent:""};let rope=0,pos=0,dir=1,streak=0,used=false;
  const state=()=>({rope,pos,dir,streak,used,message:M.textContent,over:rope<=-100||rope>=100,win:rope<=-100});
  return {state,pull(){
   if(used||state().over)return state();used=true;
   const d=Math.abs(pos-50);if(d<=4){rope-=7*pow;streak++;M.textContent=L("완벽한 영차! 연속 {#}","Perfect heave! Streak {#}",streak);}else if(d<=10){rope-=4*pow;streak=0;M.textContent=L("영차!","Heave!");}else{rope+=3;streak=0;M.textContent=L("헛힘!","Wasted effort!");}if(streak>=3)rope-=2;
   return state();
  },tick(dt){
   if(!Number.isFinite(dt)||dt<0||state().over)return state();
   dt=Math.min(.05,dt);const prior=dir;
   pos+=dir*dt*95;if(pos>100){pos=100;dir=-1;}if(pos<0){pos=0;dir=1;}
    rope+=dt*foe*5.2;
   if(prior!==dir)used=false;return state();
  }};
 };
 PRPG.tugRecord=(a,b)=>a===1||b===1?1:0;
 PRPG.initTugPractice=function(w){
  const key="postech.tug.best.v1";
  let best=0,game=null,raf=0,generation=0,last=null;
  const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
  const btn=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
  const dialog=el("dialog");dialog.id="tug-practice";
  const title=el("h2","친구들과 단합대회 · 줄다리기");title.id="tug-practice-title";dialog.setAttribute("aria-labelledby",title.id);
  const intro=el("p","창작 팀워크 연습 · 2023년 CSE/AI 명랑운동회에서 줄다리기가 열린 기록은 있지만 이 게임은 실제 경기·포카전 종목·기록이 아닙니다.");
  const source=el("a","학교 2023년 명랑운동회 기록");source.href="https://ai.postech.ac.kr/gallery/view/page/1/id/331";source.target="_blank";source.rel="noopener noreferrer";
  const root=el("section");
  function stop(){generation++;if(raf)cancelAnimationFrame(raf);raf=0;last=null;game=null;}
  function sync(){best=PRPG.activityBestFromStorage(key,best,PRPG.tugRecord);}
  const owned=(token,fn)=>()=>{if(dialog.open&&generation===token)fn();};
  const close=btn("캠퍼스로 돌아가기",()=>{stop();dialog.close();});
  dialog.append(title,intro,source,root,close);document.body.append(dialog);
  const open=btn("단합대회 줄다리기",()=>{
   if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연습하세요.";return;}
   if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
  });open.id="tug-practice-open";document.querySelector("aside").append(open);
  function menu(){stop();sync();root.replaceChildren(el("p",best?"줄다리기 승리 도장 획득":"아직 승리 기록 없음"),el("p","초록 구간(40~60%)에 들어올 때 영차! 한 방향에 한 번만 당길 수 있어요."),btn("줄다리기 시작",owned(generation,start)));}
  function start(){
   stop();game=PRPG.createTugPractice();const token=generation;
   const track=el("div"),zone=el("div"),cursor=el("span","💪");
   track.style.cssText="position:relative;height:32px;background:#232830;border-radius:12px;overflow:hidden;margin:12px 0";
   zone.style.cssText="position:absolute;top:0;bottom:0;left:40%;width:20%;background:#7ed95755";
   cursor.style.cssText="position:absolute;top:3px;left:0%;transform:translateX(-50%);font-size:20px";track.append(zone,cursor);
   const status=el("p","리본 중앙");status.setAttribute("role","status");
   const feedback=el("p","초록 구간에 맞춰 당기세요.");
   const pull=btn("영차!",owned(token,()=>{if(game&&!document.hidden){const st=game.pull();feedback.textContent=st.message;render(st);}}));
   pull.style.cssText="min-height:48px;width:100%";root.replaceChildren(status,track,feedback,pull);pull.focus();
   function render(st){
    cursor.style.left=st.pos+"%";status.textContent="리본 "+Math.round(st.rope)+" · "+(st.rope<0?"우리 팀":st.rope>0?"상대 팀":"중앙");
    if(st.over){stop();sync();if(st.win){best=1;try{localStorage.setItem(key,JSON.stringify(best));}catch{}}
     root.replaceChildren(el("h3",st.win?"승리! 줄다리기 도장":"상대 팀 승리"),btn("다시 도전",owned(generation,start)),btn("연습 메뉴",owned(generation,menu)));
    }
   }
   last=performance.now();
   function loop(now){
    if(!dialog.open||generation!==token||!game)return;
    if(document.hidden)last=null;else{const dt=last===null?0:Math.max(0,(now-last)/1000);last=now;render(game.tick(dt));}
    if(game&&generation===token)raf=requestAnimationFrame(loop);
   }
   raf=requestAnimationFrame(loop);
  }
  dialog.addEventListener("cancel",stop);
  dialog.addEventListener("close",()=>{if(dialog.open)return;stop();PRPG.keys.clear();open.focus();});
  document.addEventListener("visibilitychange",()=>{last=null;});
 };
})();
