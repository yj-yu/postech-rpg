/* Data-driven campus activities, inspired by Gwanak MiniGames.spot. */
PRPG.initActivities=function(w){
 PRPG.initScienceWar(w);
 PRPG.initPenaltyPractice(w);
 const games={festival:["축제 응원","리듬에 맞춰 응원하기"],sports:["단합대회","계주 응원 박수"],marine:["가상 훈련장","체력 훈련 박수"],steel:["가상 물류 지구","안전 점검 확인"],pond:["연못 산책","추억 사진 기록"]};
 const b=document.createElement("button"),out=document.createElement("div");b.textContent="활동 시작";document.querySelector("aside").append(b,out);let count=0,deadline=0,current=null,done=new Set();try{done=new Set(JSON.parse(localStorage.getItem("postech.activities.v1")||"[]"))}catch{}
 function nearest(){const p=w.avatar.position;return w.D.poi.find(q=>games[q.id]&&Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17);}
 b.onclick=()=>{const q=nearest();if(!q||!w.avatar.visible){out.textContent="활동 장소에서 도보로 참여하세요.";return;}if(current!==q.id||performance.now()>deadline){current=q.id;count=0;deadline=performance.now()+7000;}count++;out.textContent=games[q.id][1]+" · "+count+"/5";if(count>=5){done.add(q.id);try{localStorage.setItem("postech.activities.v1",JSON.stringify([...done]))}catch{}out.textContent=games[q.id][0]+" 완료! 활동 도장 "+done.size+"/5";current=null;}};};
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
 try{best=PRPG.scienceWarRecord(JSON.parse(localStorage.getItem(key)||"0"),0)}catch{}
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const button=(label,fn)=>{const e=el("button",label);e.type="button";e.onclick=fn;return e;};
 const dialog=el("dialog");dialog.id="science-war";dialog.setAttribute("aria-labelledby","science-war-title");
 const title=el("h2","포카전 · 과학퀴즈 연습전");title.id="science-war-title";
 const intro=el("p","실제 포카전의 과학퀴즈 종목에서 영감을 받은 창작 연습전입니다. 실제 대회 문제·기록이 아니며, 지도 위치와 관계없이 연습할 수 있습니다.");
 const source=el("a","포스텍 공식 포카전 안내");source.href=PRPG.SCIENCE_WAR_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");root.setAttribute("aria-live","polite");
 const close=button("캠퍼스로 돌아가기",()=>dialog.close());
 dialog.append(title,intro,source,root,close);document.body.append(dialog);
 let round=[],index=0,score=0,answered=false;
 const open=button("포카전 과학퀴즈",()=>{if(!w.avatar.visible){document.getElementById("message").textContent="차량에서 내려 연습전에 참여하세요.";return;}PRPG.keys.clear();menu();dialog.showModal();});
 document.querySelector("aside").append(open);
 function menu(){root.replaceChildren(el("p","최고 기록 "+best+"/5"+(best===5?" · 과학퀴즈 대표 도장":"")),el("p","가상의 양교 대표가 준비한 다섯 문제를 풀고 서로의 풀이를 배워 봅시다."),button("연습 시작",start));}
 function start(){round=PRPG.scienceWarRound();index=0;score=0;render();}
 function render(){
  answered=false;const q=round[index];
  root.replaceChildren(el("h3","문제 "+(index+1)+"/"+round.length+" · 정답 "+score),el("p",q[1]));
  const choices=q[2].map((label,i)=>button(label,()=>{
   if(answered)return;answered=true;const result=PRPG.scienceWarAnswer(round,index,i);
   if(result.correct)score++;for(const b of choices)b.disabled=true;
   root.append(el("p",(result.correct?"정답! ":"아쉽지만 괜찮아요. 정답: "+q[2][q[3]]+". ")+result.explanation),button(index===round.length-1?"결과 보기":"다음 문제",()=>{index++;if(index===round.length)finish();else render();}));
  }));root.append(...choices);
 }
 function finish(){
  best=PRPG.scienceWarRecord(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3","연습전 결과 "+score+"/5"),el("p",score===5?"완벽한 풀이! 과학퀴즈 대표 도장 획득.":"다른 학교 친구와 풀이를 비교하며 다시 도전해 봐요."),el("p","최고 기록 "+best+"/5"),button("다시 도전",start),button("연습 메뉴",menu));
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation();}},true);
 dialog.addEventListener("close",()=>{PRPG.keys.clear();open.focus();});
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
 let best=0,round=[],index=0,score=0,history=[],phase="menu";
 try{best=PRPG.penaltyRecord(JSON.parse(localStorage.getItem(key)||"0"),0)}catch{}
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
 function menu(){phase="menu";root.replaceChildren(el("p","최고 기록 "+best+"/5"+(best===5?" · 축구 대표 도장":"")),el("p","친구들과 대운동장에 모여 다섯 번의 슛을 연습합니다. 골키퍼의 위치를 보고 빈 방향을 노려 보세요. 시간 제한은 없습니다."),button("연습 시작",start));}
 function start(){round=PRPG.penaltyRound();index=0;score=0;history=[];render();}
 function render(){
  phase="aim";const keeper=round[index];
  const goal=el("div");goal.setAttribute("role","group");goal.setAttribute("aria-label","슛 방향");goal.style.cssText="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:12px 0;border:2px solid currentColor;border-bottom:0;padding:8px;background:#5ec2b018";
  root.replaceChildren(el("h3","슛 "+(index+1)+"/5 · 골 "+score),el("p","골키퍼가 "+lanes[keeper]+" 쪽을 지키고 있어요."),goal,el("p","기록: "+(history.join(" · ")||"아직 슛 없음")));
  const choices=lanes.map((label,lane)=>button(label+(keeper===lane?" (골키퍼)":"")+" · "+Math.round(PRPG.penaltyChance(keeper,lane)*100)+"%",()=>{
   if(phase!=="aim")return;
   phase="result";const result=PRPG.penaltyShot(keeper,lane,Math.random());
   if(result.goal)score++;history.push(result.goal?"골":"선방");
   for(const b of choices)b.disabled=true;
   root.append(el("p",(result.goal?"골! 응원석에서 박수가 터집니다.":"선방! 친구가 다음 슛을 응원합니다.")+" · "+lanes[lane]+" 슛"),button(index===4?"결과 보기":"다음 슛",()=>{
    if(phase!=="result")return;
    phase="next";index++;if(index===round.length)finish();else render();
   }));
  }));for(const b of choices)b.style.cssText="min-height:56px;white-space:normal;touch-action:manipulation";goal.append(...choices);
 }
 function finish(){
  phase="finished";best=PRPG.penaltyRecord(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3","연습 결과 "+score+"/5"),el("p",history.join(" · ")),el("p",score===5?"축구 대표 도장 획득! 양교 친구들과 하이파이브.":"친구들과 작전을 다시 의논해 봅시다."),el("p","최고 기록 "+best+"/5"),button("다시 도전",start),button("연습 메뉴",menu));
 }
 dialog.addEventListener("close",()=>{phase="closed";PRPG.keys.clear();open.focus();});
};
