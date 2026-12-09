/* Original POSTECH research puzzles inspired by campus-life game design. */
PRPG.RESEARCH_GAMES=[{"id":"ethics","title":"재현성 수호자","questions":[["실험 결과가 예상과 다르다.",["실패한 결과도 기록한다","결과를 몰래 삭제한다","그래프만 바꾼다"],0],["동료의 그림을 사용하려 한다.",["그냥 붙인다","허락과 출처를 확인한다","색만 바꾼다"],1],["실험이 한 번에 성공했다.",["즉시 최종 결론","조건 기록 없이 반복","조건을 기록하고 재현한다"],2]]},{"id":"paper","title":"논문 8쪽의 기적","questions":[["논문이 한 페이지 초과했다.",["중복 문장을 줄인다","글자를 지나치게 작게 한다","여백 규칙을 무시한다"],0],["그림 설명이 너무 길다.",["그림을 삭제한다","핵심 설명만 남긴다","설명을 읽을 수 없게 한다"],1],["제출 직전이다.",["아무거나 제출","제목만 확인","형식과 참고문헌을 확인한다"],2]]},{"id":"gpu","title":"GPU 예약 전쟁","questions":[["빈 GPU 한 대, 짧은 테스트와 긴 학습이 대기 중이다.",["공유 예약 규칙을 확인한다","남의 작업을 종료한다","모든 GPU를 예약한다"],0],["학습 작업이 메모리 부족으로 종료됐다.",["무한 재시작","배치 크기와 메모리 사용을 점검한다","다른 사용자 작업을 삭제한다"],1],["실험이 끝났다.",["GPU를 계속 점유","예약표를 숨긴다","자원을 반납하고 기록을 남긴다"],2]]},{"id":"review","title":"리뷰어 2의 답장","questions":[["리뷰어가 설명 부족을 지적했다.",["설명을 보완하고 근거를 제시한다","리뷰어를 비난한다","무시한다"],0],["추가 실험 요구가 들어왔다.",["하지 않은 실험을 했다고 한다","가능한 범위와 한계를 정직하게 설명한다","결과를 꾸민다"],1],["오류를 발견했다.",["숨긴다","남 탓을 한다","정정하고 영향을 설명한다"],2]]}];
// Fictional scenarios, not official test questions or local GPU/conference rules.
// Research integrity background: https://postech.ac.kr/kor/usage-guide/research_ethics.do
const RESEARCH_FEEDBACK={
 ethics:["예상과 다른 결과도 남겨야 연구의 검증 가능성이 유지됩니다.","타인의 자료를 사용할 때는 이용 조건과 출처를 확인해야 합니다.","실험 조건을 기록하고 반복하면 결과를 검증하기 쉬워집니다."],
 paper:["중복을 줄이면 핵심 근거를 보존하면서 분량을 줄일 수 있습니다.","그림 설명에는 그림을 이해하는 데 필요한 정보가 남아야 합니다.","제출 전에 해당 학회의 형식과 인용을 확인하는 것이 좋습니다."],
 gpu:["공유 자원은 합의된 이용 규칙에 따라 배정하는 것이 공정합니다.","메모리 사용량을 점검하면 원인을 좁히고 적절한 배치 크기를 찾을 수 있습니다.","사용하지 않는 자원을 반납하면 동료의 작업도 진행할 수 있습니다."],
 review:["근거를 들어 설명을 보완하면 독자가 결과를 평가하기 쉬워집니다.","수행하지 않은 실험을 주장하지 말고 가능한 범위와 한계를 밝힙니다.","발견한 오류를 정정하고 결과에 미친 영향을 설명해야 합니다."]
};
PRPG.researchScore=function(game,answers){return game.questions.reduce((s,q,i)=>s+(answers[i]===q[2]?1:0),0)};
PRPG.initResearchGames=function(w){
 const key="postech.research.v1",records={};
 // Reuse the page8/GPU refresh-before-write pattern for the original four quizzes.
 // Merge per quiz rather than replacing the entire stale map from another tab.
 function syncRecords(){try{const saved=JSON.parse(localStorage.getItem(key)||"{}");for(const g of PRPG.RESEARCH_GAMES)if(Number.isInteger(saved?.[g.id])&&saved[g.id]>=0&&saved[g.id]<=3)records[g.id]=Math.max(records[g.id]||0,saved[g.id])}catch{}}
 syncRecords();
 const dialog=document.getElementById("research-games"),root=document.getElementById("research-content"),open=document.getElementById("research-open");let game=null,answers=[],generation=0;
 const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};
 // Reuse the existing POSTECH Science War adapter of Gwanak rpg-life.js lifeCardGuard.
 function menu(){generation++;game=null;syncRecords();root.replaceChildren();const info=document.createElement("p");info.textContent="연구 성과 도장 "+Object.values(records).filter(s=>s===3).length+"/4";root.append(info);const owner=generation;for(const g of PRPG.RESEARCH_GAMES)root.append(button(g.title+" · 최고 "+(records[g.id]||0)+"/3",()=>{if(!dialog.open||generation!==owner)return;game=g;answers=[];render()}));
 const note=document.createElement("p");note.textContent="창작 연구실 상황 퀴즈 · 실제 시험이나 GPU 예약·학회 규정이 아닙니다.";
 const source=document.createElement("a");source.textContent="포스텍 공식 연구윤리 안내";source.href="https://postech.ac.kr/kor/usage-guide/research_ethics.do";source.target="_blank";source.rel="noopener noreferrer";root.append(note,source);}
 function record(){const score=PRPG.researchScore(game,answers);syncRecords();records[game.id]=Math.max(records[game.id]||0,score);try{localStorage.setItem(key,JSON.stringify(records))}catch{}return score;}
 function render(){const owner=++generation,current=()=>dialog.open&&generation===owner;root.replaceChildren();if(answers.length===game.questions.length){const score=PRPG.researchScore(game,answers);const p=document.createElement("p");p.textContent=score===3?"완벽한 연구! 연구 성과 도장 획득.":"결과 "+score+"/3. 다시 도전해 보세요.";root.append(p,button("다른 연구",()=>{if(current())menu()}),button("다시 도전",()=>{if(!current())return;answers=[];render()}));return}
 const q=game.questions[answers.length],heading=document.createElement("h3");heading.textContent=game.title+" · "+(answers.length+1)+"/3";const p=document.createElement("p");p.textContent=q[0];root.append(heading,p);// Direct quizCard answered/advanced guard flow from Gwanak rpg-life.js
 // blob 1521838f1bad307b7c680991db20589503336c47; native generation replaces lifeCardGuard.
 let answered=false;
 q[1].forEach((label,i)=>root.append(button(label,()=>{
  if(answered||!current())return;answered=true;const index=answers.length,right=i===q[2];answers.push(i);
  const finished=answers.length===game.questions.length;
  // Preserve existing persistence point: a final answer saves even if feedback is closed.
  if(finished)record();
  const feedbackOwner=++generation,feedback=()=>dialog.open&&generation===feedbackOwner;
  const result=document.createElement("p");result.setAttribute("role","status");
  result.textContent=(right?"정답! ":"아쉽! 정답: "+q[1][q[2]]+" · ")+RESEARCH_FEEDBACK[game.id][index];
  let advanced=false;
  const next=button(finished?"결과 보기":"다음 문제",()=>{if(advanced||!feedback())return;advanced=true;render()});
  root.replaceChildren(result,next);next.focus();
 })))}
 open.onclick=()=>{const p=w.avatar.position,near=w.D.poi.some(q=>["research","library","eng2","eng3","eng4","eng5"].includes(q.id)&&Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17);if(!near||!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="연구동, 공학관 또는 학술정보관 근처에서 도보로 참여하세요.";return}if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal()};
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation()}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;generation++;game=null;PRPG.keys.clear();open.focus()});
 PRPG.initPage8Game(w);
 PRPG.initGpuGame(w);
 PRPG.initReviewerGame(w);
 PRPG.initFitGame(w);
};

/* Direct port: yj-yu/gwanak-rpg researchgames.js @ 37063cd67ece23a19c0705f2f87fcad272d9181a.
 * Same-owner requested reuse of CUTS, CHEAT and page8Game rules; not a third-party license grant.
 * Native dialog replaces the upstream canvas draw and timed input; explicit untimed next round.
 * Fictional 8-page conference, not a POSTECH thesis requirement or actual editorial decision.
 */
PRPG.PAGE8_SOURCE="https://postech.ac.kr/kor/usage-guide/research_ethics.do";
PRPG.page8Best=function(old,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=300;
 return Math.max(valid(old)?old:0,valid(score)?score:0);
};
PRPG.makePage8Game=function(rng=Math.random,onFinish=()=>{},best=0){
 const rr=rng,shuf=a=>a.slice().sort(()=>rr()-.5);
 const GOAL={page8:200},rec=()=>({best});
 // Native controls provide feedback instead of the Gwanak canvas/audio/XP APIs.
 const MG={tip(){},sub(){},snd(){}};
 const done=(st,id,score,result)=>{st.over=true;st.result=result;onFinish(score);};
const CUTS=[["그림 하나를 한 단 크기로",.35,8],["관련 연구 문단 압축",.4,10],["겹치는 문장 지우기",.2,2],["표 하나를 부록으로",.5,12],["감사의 글 한 줄로",.1,1],["긴 수식 유도를 부록으로",.45,9],["예시 문단 줄이기",.25,5],["결론의 되풀이 지우기",.15,2],["그림 설명 다듬기",.15,3],["외톨이 줄 없애기",.05,0]];
const CHEAT=[["글자를 9pt로",1.1],["여백을 1cm로",.9],["줄 간격을 0.9로",.7],["참고문헌 글자를 7pt로",.6]];
function page8Game(){const W=360,H=430,ROUNDS=3,RT=25,RY=96,RH=40;let st;
  const newRound=()=>{const L=shuf(CUTS).slice(0,5),C=shuf(CHEAT).slice(0,2);const sol=shuf(L).slice(0,2+Math.floor(rr()*2));const need=sol.reduce((a,x)=>a+x[1],0)-.03;
    st.opts=shuf([...L.map(x=>({t:x[0],p:x[1],cost:x[2],cheat:false})),...C.map(x=>({t:x[0],p:x[1],cost:0,cheat:true}))]);st.start=8+need;st.sel=new Set();st.rt=0;st.msg="";st.msgT=0;};
  const pages=()=>{let p=st.start;for(const i of st.sel)p-=st.opts[i].p;return p;};
  const submit=()=>{if(!st||st.over||st.msgT>0)return;const p=pages(),ch=[...st.sel].some(i=>st.opts[i].cheat);let s=0;
    if(ch){st.msg="데스크 리젝: 형식 검사에서 걸렸다 (0점)";MG.snd("click");}else if(p>8.0001){st.msg=`${p.toFixed(2)}쪽, 8쪽 초과로 반려 (0점)`;MG.snd("click");}
    else{const cost=[...st.sel].reduce((a,i)=>a+st.opts[i].cost,0);s=Math.max(0,Math.round(100-cost*1.5-(8-p)*40));st.msg=s>=85?`딱 ${p.toFixed(2)}쪽! 내용도 거의 그대로 (${s}점)`:`${p.toFixed(2)}쪽, 제출 완료 (${s}점)`;MG.snd(s>=85?"good":"click");}
    st.score+=s;st.round++;st.msgT=1.8;};
  const g={id:"page8",title:"📄 8쪽 맞추기",w:W,h:H,buttons:[["제출!",submit,true,true],["다시",()=>g.start()]],
   start(){st={round:0,score:0,over:false,clock:0};newRound();MG.tip("줄일 방법을 눌러 고르고 제출. 내용은 덜 잃을수록, 8쪽에 딱 맞을수록 좋다. 형식을 건드리면 반려!");MG.sub(`최고 ${rec("page8").best}점, 성과 기준 ${GOAL.page8}점`);},
   key(k,d){if(!d)return false;if(/^[1-7]$/.test(k)){g.tap(W/2,RY+(+k-1)*RH+RH/2);return true;}if(k==="Enter"){submit();return true;}return false;},
   tap(x,y){if(!st||st.over||st.msgT>0)return;const i=Math.floor((y-RY)/RH);if(i<0||i>=st.opts.length)return;st.sel.has(i)?st.sel.delete(i):st.sel.add(i);MG.snd("click");},
   step(dt){st.clock+=dt;if(st.over)return;if(st.msgT>0){st.msgT-=dt;if(st.msgT<=0){if(st.round>=ROUNDS){const s=st.score;done(st,"page8",s,s>=260?"편집장이 형식 모범 사례로 돌려 봤다":s>=180?"형식 검사를 한 번에 통과":"다음 학회를 노리자",{name:"8쪽 맞추기",xp:40,div:7,good:s>=GOAL.page8,titles:[[s>=270,"8쪽의 장인"]]});}else newRound();}return;}
     st.rt+=dt;if(st.rt>=RT)submit();},
   get state(){return st;}};return g;}

 return page8Game();
};
PRPG.initPage8Game=function(w){
 const key="postech.research.page8.best.v1";
 let best=0,game=null,epoch=0;
 const syncBest=()=>{try{best=PRPG.page8Best(best,JSON.parse(localStorage.getItem(key)||"0"))}catch{}};
 syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b;};
 const dialog=el("dialog");dialog.id="page8-practice";dialog.setAttribute("aria-labelledby","page8-title");
 const title=el("h2","연구실 · 8쪽 맞추기");title.id="page8-title";
 const intro=el("p","가상의 학회 논문을 8쪽 안에 맞추는 놀이입니다. 포스텍의 실제 논문 규정이나 심사 결과가 아닙니다. 내용과 형식을 지키며 세 편을 제출하세요. 시간 제한은 없습니다.");
 const source=el("a","포스텍 공식 연구윤리 안내");source.href=PRPG.PAGE8_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");
 dialog.append(title,intro,source,root,button("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 const open=button("연구실 8쪽 맞추기",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연구실 놀이에 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="page8-open";document.querySelector("aside").append(open);
 const record=score=>{syncBest();best=PRPG.page8Best(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}};
 function menu(){game=null;const owner=++epoch;syncBest();root.replaceChildren(el("p","최고 "+best+"/300점"+(best>=200?" · 편집 도장":"")),button("투고 준비 시작",()=>{if(dialog.open&&epoch===owner)start()}));}
 function start(){if(!dialog.open||game&&!game.state.over)return;game=PRPG.makePage8Game(Math.random,record,best);game.start();render();}
 function render(){
  const token=++epoch,st=game.state,live=()=>dialog.open&&epoch===token;
  if(st.over){
   const retry=button("다시 도전",()=>{if(live())start()});
   root.replaceChildren(el("h3","투고 연습 결과 "+st.score+"/300점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=200?" · 편집 도장 획득!":"")),retry,button("연습 메뉴",()=>{if(live())menu()}));retry.focus();return;
  }
  const status=el("p");status.setAttribute("role","status");
  const group=el("div");group.setAttribute("role","group");group.setAttribute("aria-label","편집할 항목");
  group.style.cssText="display:grid;gap:6px";
  root.replaceChildren(el("h3","논문 "+(st.round+1)+"/3 · 누적 "+st.score+"점"),status,group);
  const choices=st.opts.map((o,i)=>{
   const b=button(o.t+" · −"+o.p.toFixed(2)+"쪽"+(o.cost?", 내용 손실 "+o.cost:""),()=>{
    if(!live()||st.msgT>0)return;game.key(String(i+1),true);refresh();
   });b.style.cssText="min-height:44px;white-space:normal;text-align:left";group.append(b);return b;
  });
  function refresh(){
   const pages=[...st.sel].reduce((p,i)=>p-st.opts[i].p,st.start);
   status.textContent=pages.toFixed(2)+" / 8쪽 · "+(pages<=8.0001?"분량 충족":"분량 초과");
   choices.forEach((b,i)=>b.setAttribute("aria-pressed",String(st.sel.has(i))));
  }
  refresh();
  root.append(button("제출!",()=>{
   if(!live()||st.msgT>0)return;game.buttons[0][1]();const resultToken=++epoch;
   const next=button(st.round===3?"최종 결과":"다음 논문",()=>{
    if(!dialog.open||epoch!==resultToken)return;game.step(1.81);render();
   });
   root.replaceChildren(el("h3",st.round+"번째 논문 · 누적 "+st.score+"점"),el("p",st.msg),next);next.focus();
  }));
 }
 dialog.addEventListener("close",()=>{if(dialog.open)return;++epoch;game=null;PRPG.keys.clear();open.focus();});
};

/* Direct reuse: yj-yu/gwanak-rpg researchgames.js @ 20cf932e2ba8febacd61e09e6de9612e09857958, JOBK and gpuGame rules.
 * Same-owner requested reuse; no external assets. Only canvas/XP/audio hooks replaced.
 * Official background: https://www.psal.postech.ac.kr/research
 * Public technical background: https://en.wikipedia.org/wiki/Job_scheduler
 * Capacities, jobs, timings and outcomes fictional, not POSTECH reservation policy.
 */
PRPG.GPU_SOURCE="https://www.psal.postech.ac.kr/research";
PRPG.gpuRecord=function(old,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=288;
 return Math.max(valid(old)?old:0,valid(score)?score:0);
};
PRPG.createGpuGame=function(rng=Math.random){
 const rr=rng,GOAL={gpu:40},rec=()=>({best:0}),MG={tip(){},sub(){},snd(){}};
 const say=(st,t,s)=>{st.say=t;st.sayT=s||1.5;};
 const done=(st,id,score,result)=>{st.over=true;st.result=result;};
const JOBK=[["내 실험","#4dabf7",1,3.6],["선배 실험","#b197fc",1,3.6],["데모 데이 준비 (급함)","#ff8787",2,2.2]];
function gpuGame(){const W=360,H=430,DUR=40,CAP=12,UH=22,TOP=110,CW=70,GX=[22,104,186,268];let st;
  const load=q=>q.reduce((a,j)=>a+j.rem,0);
  const newJob=()=>{const k=rr()<.18?2:rr()<.5?0:1;st.job={u:1+Math.floor(rr()*(k===2?3:5)),k,w:JOBK[k][3]};};
  const place=i=>{if(!st||st.over||!st.job)return;const q=st.cols[i];if(load(q)+st.job.u>CAP){say(st,`GPU ${i+1}번은 꽉 찼다`,.9);st.lost++;MG.snd("click");}else{q.push({u:st.job.u,rem:st.job.u,k:st.job.k});MG.snd("click");}newJob();};
  const g={id:"gpu",title:"🖥️ GPU 줄서기",w:W,h:H,buttons:[["1",()=>place(0),false,true],["2",()=>place(1),false,true],["3",()=>place(2),false,true],["4",()=>place(3),false,true],["다시",()=>g.start()]],
   start(){st={clock:0,cols:[[],[],[],[]],score:0,lost:0,done:0,over:false,say:"",sayT:0};newJob();MG.tip("위에 뜬 작업을 GPU 칸을 눌러 넣는다(1~4 키). 넘치면 실패, 오래 두면 누가 가로챈다. 급한 데모는 점수 두 배.");MG.sub(`최고 ${rec("gpu").best}점, 성과 기준 ${GOAL.gpu}점`);},
   key(k,d){if(d&&/^[1-4]$/.test(k)){place(+k-1);return true;}return false;},tap(x,y){if(y<TOP-10)return;const i=GX.findIndex(gx=>x>=gx-6&&x<=gx+CW+6);if(i>=0)place(i);},
   step(dt){st.clock+=dt;st.sayT-=dt;if(st.over)return;
     for(const q of st.cols){if(!q.length)continue;q[0].rem-=dt*.9;if(q[0].rem<=0){const j=q.shift();st.score+=j.u*JOBK[j.k][2];st.done++;}}
     if(st.job){st.job.w-=dt;if(st.job.w<=0){st.lost++;say(st,st.job.k===2?"데모 준비 작업을 놓쳤다. 다음엔 먼저 넣자":"옆 연구실이 먼저 GPU를 잡았다",1.2);newJob();}}
     if(st.clock>=DUR){const s=st.score;done(st,"gpu",s,s>=55?"GPU 사용률 98%. 연구실 서버 관리자 등극":s>=35?"실험이 술술 잘 돌았다":"다음 날 보니 절반이 대기 중이었다",{name:"GPU 줄서기",xp:40,div:1.2,good:s>=GOAL.gpu,titles:[[s>=55,"GPU 스케줄러"]]});}},
   get state(){return st;}};return g;}
 const game=gpuGame();game.jobKinds=JOBK.map(j=>j[0]);return game;
};
PRPG.initGpuGame=function(w){
 const key="postech.research.gpu.queue.best.v1";
 let best=0,game=null,frame=null,last=null,epoch=0,activeChoices=[];
 // Refresh the local-only best at menu entry and before saving: another tab may have improved it.
 const syncBest=()=>{try{best=PRPG.gpuRecord(best,JSON.parse(localStorage.getItem(key)||"0"))}catch{}};
 syncBest();
 const el=(tag,label)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;b.style.minHeight="44px";return b;};
 const dialog=el("dialog");dialog.id="gpu-queue-practice";dialog.setAttribute("aria-labelledby","gpu-queue-title");
 const title=el("h2","연구실 · GPU 줄서기");title.id="gpu-queue-title";
 const intro=el("p","가상 연구실의 GPU 네 대에 작업을 배정하세요. 40초 동안 완료한 작업만 득점하며 급한 데모는 두 배입니다. 실제 GPU 수량·예약 규정·사용률이 아닙니다.");
 const source=el("a","포스텍 GPU 컴퓨팅 연구 소개");source.href=PRPG.GPU_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");dialog.append(title,intro,source,root,button("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 const open=button("연구실 GPU 줄서기",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연구실 놀이에 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="gpu-queue-open";document.querySelector("aside").append(open);
 function stop(){++epoch;if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;activeChoices=[];}
 function menu(){stop();game=null;syncBest();const owner=epoch;root.replaceChildren(el("p","최고 "+best+"점"+(best>=40?" · 연구 성과 도장":"")),button("배정 시작",()=>{if(dialog.open&&epoch===owner)start()}));}
 function start(){
  if(!dialog.open||game&&!game.state.over)return;
  stop();const token=epoch;game=PRPG.createGpuGame();game.start();
  const status=el("p"),job=el("p"),feedback=el("p");feedback.setAttribute("role","status");
  const grid=el("div");grid.style.cssText="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px";
  const live=()=>dialog.open&&epoch===token&&game&&!game.state.over;
  const choices=Array.from({length:4},(_,i)=>button("GPU "+(i+1),()=>{if(!live()||document.hidden)return;game.key(String(i+1),true);refresh();}));
  grid.append(...choices);root.replaceChildren(status,job,grid,feedback);
  function refresh(){
   const st=game.state;
   status.textContent=Math.max(0,Math.ceil(40-st.clock))+"초 · "+st.score+"점 · 완료 "+st.done+" / 놓침 "+st.lost;
   job.textContent=game.jobKinds[st.job.k]+" · "+st.job.u+"시간 · 대기 "+Math.max(0,st.job.w).toFixed(1)+"초";
   choices.forEach((b,i)=>{const q=st.cols[i],load=q.reduce((a,j)=>a+j.rem,0);
    b.textContent="GPU "+(i+1)+" · "+load.toFixed(1)+"/12 · "+q.length+"개"+(load+st.job.u>12?" (용량 초과)":"");
   });
   feedback.textContent=st.sayT>0?st.say:"";
  }
  function tick(now){
   frame=null;if(!live())return;
   if(document.hidden){last=null;}else{
    // Keep donor simulation steps small without tying the 40-second round to GPU FPS.
    // A visible long stall consumes at most one second; hidden time never catches up.
    const dt=last===null?0:Math.min(1,Math.max(0,(now-last)/1000),40-game.state.clock);last=now;
    const steps=Math.ceil(dt/.05);
    for(let i=0;i<steps&&!game.state.over;i++)game.step(Math.min(dt/steps,40-game.state.clock));
    if(game.state.over){finish();return;}refresh();
   }
   frame=requestAnimationFrame(tick);
  }
  refresh();frame=requestAnimationFrame(tick);activeChoices=choices;
 }
 function finish(){
  const st=game.state;stop();
  syncBest();best=PRPG.gpuRecord(best,st.score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  // Guard detached result actions using the same ownership token as the live GPU controls.
  const owner=epoch,live=()=>dialog.open&&epoch===owner;
  const replay=button("다시 도전",()=>{if(live())start()});
  root.replaceChildren(el("h3","배정 결과 "+st.score+"점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=40?" · 연구 성과 도장 획득!":"")),replay,button("연습 메뉴",()=>{if(live())menu()}));replay.focus();
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{
  if(!dialog.open)return;PRPG.keys.clear();e.stopImmediatePropagation();
  if(type==="keydown"&&/^[1-4]$/.test(e.key)){e.preventDefault();if(!e.repeat)activeChoices[+e.key-1]?.onclick();}
  if(type==="keydown"&&e.repeat&&(e.key==="Enter"||e.key===" "))e.preventDefault();
 },true);
 document.addEventListener("visibilitychange",()=>{last=null;});
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();game=null;PRPG.keys.clear();open.focus();});
};

/* Direct reuse: yj-yu/gwanak-rpg researchgames.js @ 474cec6bf2ba263a7f415f3ec35d6e37c0e66c10, REV and reviewerGame.
 * Same-owner requested reuse; canvas rendering and Gwanak XP/save/audio hooks adapted.
 * Official background: https://www.postech.ac.kr/kor/usage-guide/research_ethics.do
 * Public background: https://en.wikipedia.org/wiki/Peer_review
 * All questions, experiments, and editorial outcomes are fictional; never claim experiments
 * or share data without actually doing the work and obtaining required permissions.
 */
PRPG.REVIEWER_SOURCE="https://www.postech.ac.kr/kor/usage-guide/research_ethics.do";
PRPG.reviewerRecord=function(old,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=12;
 return Math.max(valid(old)?old:0,valid(score)?score:0);
};
PRPG.createReviewerGame=function(rng=Math.random){
 const rr=rng,shuf=a=>a.slice().sort(()=>rr()-.5);
 const GOAL={reviewer:10},rec=()=>({best:0}),MG={tip(){},sub(){},snd(){}};
 const done=(st,id,score,result)=>{st.over=true;st.score=score;st.result=result;};
const REV=[["실험이 데이터셋 하나뿐입니다.","좋은 지적입니다. 데이터셋 두 개를 더해 실험을 늘렸습니다 (표 3).","충분하다고 생각합니다.","향후 연구로 남기겠습니다."],
 ["관련 연구 [17]을 인용하지 않았습니다.","놓쳤습니다. 2장에 [17]과의 차이를 덧붙였습니다.","[17]은 저희와 상관없습니다.","참고하겠습니다."],
 ["그림 4에 축 이름이 없습니다.","축 이름과 단위를 넣었습니다.","보면 아실 겁니다.","다음 판에서 고치겠습니다."],
 ["통계적 유의성이 보고되지 않았습니다.","다섯 번 반복한 평균, 표준편차, 검정 결과를 넣었습니다.","차이가 커서 필요 없습니다.","지면 관계상 생략했습니다."],
 ["문장을 좀 더 다듬어 주세요.","전체 문장을 교정받아 다듬었습니다.","제 문장이 더 좋습니다.","노력하겠습니다."],
 ["이 방법은 너무 단순해 보입니다.","단순한 덕분에 열 배 빠르다는 것을 실행 시간 비교로 보였습니다 (그림 6).","리뷰어께서 이해를 못 하신 듯합니다.","동의하기 어렵습니다."],
 ["재현할 수 있게 코드를 공개해 주세요.","코드와 데이터를 공개 저장소에 올렸습니다.","공개할 이유가 없습니다.","나중에 공개하겠습니다."],
 ["한계점 논의가 없습니다.","6장에 한계점과 실패 사례를 따로 적었습니다.","한계는 없습니다.","다음 논문에서 다루겠습니다."],
 ["리뷰어 2: 제 예전 논문도 인용하면 좋겠습니다.","관련 있는 부분이라 4장에 인용하고 비교했습니다.","왜요?","검토해 보겠습니다."]];
function reviewerGame(){const W=360,H=430,N=6,T=10,OY=210,OH=62;let st;
  const next=()=>{const q=st.pool.pop();st.q=q;st.opts=shuf([[q[1],2],[q[2],-1],[q[3],1]]);st.t=T;};
  const pick=i=>{if(!st||st.over||st.msgT>0)return;const o=st.opts[i];if(!o)return;st.pts+=o[1];st.k++;st.msg=o[1]===2?"리뷰어: 성실한 답변 감사합니다":o[1]===1?"리뷰어: …일단 넘어가죠":"리뷰어 2의 눈썹이 올라갔다";st.msgT=1.1;st.log.push(o[1]);MG.snd(o[1]===2?"good":"click");};
  const g={id:"reviewer",title:"✉️ 리뷰어 2의 답장",w:W,h:H,buttons:[["다시",()=>g.start(),true]],
   start(){st={pool:shuf(REV).slice(0,N),k:0,pts:0,msg:"",msgT:0,over:false,clock:0,log:[]};next();MG.tip("심사평마다 답변을 고른다(1~3 키). 고쳐서 보여 주는 답이 최고, 따지면 감점, 미루면 반쯤.");MG.sub(`최고 ${rec("reviewer").best}점, 성과 기준 ${GOAL.reviewer}점`);},
   key(k,d){if(d&&/^[123]$/.test(k)){pick(+k-1);return true;}return false;},tap(x,y){if(y>=OY)pick(Math.floor((y-OY)/OH));},
   step(dt){st.clock+=dt;if(st.over)return;if(st.msgT>0){st.msgT-=dt;if(st.msgT<=0){if(st.k>=N){const p=st.pts,dec=p>=11?"게재 승인 (Accept)":p>=8?"소폭 수정 후 게재 (Minor)":p>=4?"대폭 수정 (Major)":"게재 불가 (Reject)";
         done(st,"reviewer",Math.max(0,p),`${dec}`,{name:"리뷰어 답장",xp:40,div:.3,good:p>=GOAL.reviewer,titles:[[p>=12,"리뷰어 2를 감동시킨 사람"]]});}else next();}return;}
     st.t-=dt;if(st.t<=0){st.k++;st.log.push(0);st.msg="답장을 못 정했다. 이 지적은 그냥 넘어갔다";st.msgT=1.2;}},
   get state(){return st;}};return g;}
 return reviewerGame();
};
PRPG.initReviewerGame=function(w){
 const key="postech.research.reviewer.best.v1";
 let best=0,game=null,frame=null,last=null,epoch=0,choices=[];
 const syncBest=()=>{try{best=PRPG.reviewerRecord(best,JSON.parse(localStorage.getItem(key)||"0"))}catch{}};
 const el=(tag,label)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;b.style.cssText="min-height:44px;white-space:normal;text-align:left";return b;};
 const dialog=el("dialog");dialog.id="reviewer-practice";dialog.setAttribute("aria-labelledby","reviewer-title");
 const title=el("h2","연구실 · 리뷰어 2의 답장");title.id="reviewer-title";
 const intro=el("p","가상의 논문 심사평 여섯 개에 각각 10초 안에 답하세요. 실제 연구·심사 결과가 아닙니다. 하지 않은 실험을 했다고 답하거나 권한 없이 자료를 공개해서는 안 됩니다. 다른 탭에서는 시간이 멈춥니다.");
 const source=el("a","포스텍 공식 연구윤리 안내");source.href=PRPG.REVIEWER_SOURCE;source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");dialog.append(title,intro,source,root,button("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 const open=button("연구실 리뷰어 2 답장 연습",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연구실 놀이에 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="reviewer-open";document.querySelector("aside").append(open);
 function stop(){++epoch;if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;choices=[];}
 function menu(){stop();game=null;syncBest();const owner=epoch;root.replaceChildren(el("p","최고 "+best+"/12점"+(best>=10?" · 연구 성과 도장":"")),button("답장 시작",()=>{if(dialog.open&&epoch===owner)start()}));}
 function start(){
  if(!dialog.open||game&&!game.state.over)return;
  stop();const token=epoch;game=PRPG.createReviewerGame();game.start();
  const status=el("p"),question=el("h3"),feedback=el("p");feedback.setAttribute("role","status");
  const group=el("div");group.setAttribute("role","group");group.setAttribute("aria-label","심사평에 대한 답변");group.style.cssText="display:grid;gap:6px";
  const live=()=>dialog.open&&epoch===token&&game&&!game.state.over;
  let shown=null;
  function refresh(){
   const st=game.state;
   if(shown!==st.q){
    shown=st.q;question.textContent="심사평 "+(st.k+1)+"/6 · "+st.q[0];
    const q=st.q;
    choices=st.opts.map((o,i)=>button((i+1)+". "+o[0],()=>{
     if(!live()||document.hidden||game.state.q!==q||game.state.msgT>0)return;
     game.key(String(i+1),true);refresh();
    }));
    group.replaceChildren(...choices);
   }
   status.textContent=Math.max(0,Math.ceil(st.t))+"초 · "+st.pts+"점 · 답변 "+st.k+"/6";
   for(const b of choices)b.disabled=st.msgT>0;
   const message=st.msgT>0?st.msg:"";if(feedback.textContent!==message)feedback.textContent=message;
  }
  function tick(now){
   frame=null;if(!live())return;
   if(document.hidden){last=null;}else{
    // Same visible elapsed-time adapter as GPU practice; keep donor steps small.
    const dt=last===null?0:Math.min(1,Math.max(0,(now-last)/1000));last=now;
    const steps=Math.ceil(dt/.05);
    for(let i=0;i<steps&&!game.state.over;i++)game.step(dt/steps);
    if(game.state.over){finish();return;}refresh();
   }
   frame=requestAnimationFrame(tick);
  }
  root.replaceChildren(status,question,group,feedback);refresh();frame=requestAnimationFrame(tick);
 }
 function finish(){
  const st=game.state;stop();syncBest();best=PRPG.reviewerRecord(best,st.score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  // Reuse the GPU dialog ownership guard for detached reviewer actions.
  const owner=epoch,live=()=>dialog.open&&epoch===owner;
  const next=button("다시 도전",()=>{if(live())start()});
  root.replaceChildren(el("h3","답장 결과 "+st.score+"/12점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=10?" · 연구 성과 도장 획득!":"")),next,button("연습 메뉴",()=>{if(live())menu()}));next.focus();
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{
  if(!dialog.open)return;PRPG.keys.clear();e.stopImmediatePropagation();
  if(type==="keydown"&&/^[1-3]$/.test(e.key)){e.preventDefault();if(!e.repeat)choices[+e.key-1]?.onclick();}
  if(type==="keydown"&&e.repeat&&(e.key==="Enter"||e.key===" "))e.preventDefault();
 },true);
 document.addEventListener("visibilitychange",()=>{last=null;});
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();game=null;PRPG.keys.clear();open.focus();});
};

/* Direct reuse: yj-yu/gwanak-rpg researchgames.js, blob d545e9dd4a67b08538caca1818bb4eb208b56593, fitGame.
 * Same-owner requested reuse of the original four-round data generation, least-squares
 * computation and score/round progression. Native range controls replace drag input.
 * Official context: https://postech.ac.kr/kor/education/department.do
 * Mathematical background: https://en.wikipedia.org/wiki/Least_squares
 * All data are synthetic; not actual research results, course marks or campus policy.
 */
PRPG.fitRecord=function(old,score){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=400;
 return Math.max(valid(old)?old:0,valid(score)?score:0);
};
PRPG.createFitGame=function(rng=Math.random){
 const rr=rng,GOAL={fit:300},rec=()=>({best:0}),MG={tip(){},sub(){},snd(){}};
 const done=(st,id,score,result)=>{st.over=true;st.result=result;};
function fitGame(){const W=360,H=420,ROUNDS=4,PX0=40,PX1=340,PY0=60,PY1=360;let st;
  const newRound=()=>{const n=12+Math.floor(rr()*5),m=(rr()-.5)*1.4,b0=PY0+60+rr()*(PY1-PY0-120),noise=12+st.round*6;st.pts=[];
    for(let i=0;i<n;i++){const x=PX0+15+rr()*(PX1-PX0-30);const y=b0+m*(x-(PX0+PX1)/2)+(rr()+rr()+rr()-1.5)*noise*1.4;st.pts.push([x,Math.max(PY0+5,Math.min(PY1-5,y))]);}
    if(st.round===ROUNDS-1){st.pts.push([PX0+40+rr()*(PX1-PX0-80),rr()<.5?PY0+8:PY1-8]);st.note="이상한 점이 하나 있다. 빼지 말고 그대로 두자";}else st.note="";
    const N=st.pts.length,mx=st.pts.reduce((a,p)=>a+p[0],0)/N,my=st.pts.reduce((a,p)=>a+p[1],0)/N;let sxy=0,sxx=0;for(const [x,y] of st.pts){sxy+=(x-mx)*(y-my);sxx+=(x-mx)*(x-mx);}
    const bm=sxx>0?sxy/sxx:0;st.best=[bm,my-bm*mx];st.line=null;st.drawing=false;st.res=null;st.resT=0;};
  const sse=(m,b)=>st.pts.reduce((a,[x,y])=>a+(y-(m*x+b))**2,0);
  const g={id:"fit",title:"📉 추세선 긋기",w:W,h:H,buttons:[["다시",()=>g.start(),true]],
   start(){st={round:0,score:0,over:false,clock:0};newRound();MG.tip("점들 사이로 눌러서 끌면 직선이 그어진다. 손을 떼면 채점, 최소제곱 직선과 비교한다.");MG.sub(`최고 ${rec("fit").best}점, 성과 기준 ${GOAL.fit}점`);},
   tap(x,y){if(st.over||st.resT>0)return;st.drawing=true;st.line=[x,y,x,y];},drag(x,y,down){if(st.drawing&&down){st.line[2]=x;st.line[3]=y;}},
   release(){if(!st.drawing)return;st.drawing=false;const [x1,y1,x2,y2]=st.line;if(Math.abs(x2-x1)<30){st.line=null;st.note="옆으로 더 길게 그어 보자";return;}
     const m=(y2-y1)/(x2-x1),b=y1-m*x1;const best=sse(...st.best),mine=sse(m,b);const s=Math.round(100*(mine===0?1:Math.min(1,best/mine)));st.score+=s;st.round++;
     st.res={s,m:s>=95?"최소제곱법이 울고 갔다":s>=80?"리뷰어가 고개를 끄덕일 추세선":s>=55?"대략 맞는 방향":"이건 상관관계가 아니라 희망 사항"};st.resT=1.7;MG.snd(s>=80?"good":"click");},
   step(dt){st.clock+=dt;if(st.over)return;if(st.resT>0){st.resT-=dt;if(st.resT<=0){if(st.round>=ROUNDS){const s=st.score;done(st,"fit",s,s>=360?"눈대중 회귀분석의 달인":s>=280?"통계 수업 A":"엑셀 추세선 기능을 쓰자",{name:"추세선",xp:40,div:9,good:s>=GOAL.fit,titles:[[s>=370,"눈대중 회귀분석"]]});}else newRound();}}},
   get state(){return st;}};return g;}
 return fitGame();
};
PRPG.initFitGame=function(w){
 const key="postech.research.fit.best.v1";
 let best=0,game=null,epoch=0;
 const sync=()=>{try{best=PRPG.fitRecord(best,JSON.parse(localStorage.getItem(key)||"0"))}catch{}};
 const el=(tag,label)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;};
 const btn=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b;};
 const dialog=el("dialog");dialog.id="fit-practice";dialog.setAttribute("aria-labelledby","fit-title");
 const title=el("h2","연구실 · 추세선 긋기");title.id="fit-title";
 const note=el("p","가상의 실험 데이터에 직선을 맞춰 보세요. 네 라운드, 시간 제한 없음. 마지막 라운드의 이상치도 포함합니다. 실제 연구 결과나 성적이 아닙니다.");
 const source=el("a","포스텍 공식 학과 및 연구실 안내");source.href="https://postech.ac.kr/kor/education/department.do";source.target="_blank";source.rel="noopener noreferrer";
 const root=el("section");dialog.append(title,note,source,root,btn("캠퍼스로 돌아가기",()=>dialog.close()));document.body.append(dialog);
 const open=btn("연구실 추세선 긋기",()=>{
  if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 연구실 놀이에 참여하세요.";return;}
  if(dialog.open)return;PRPG.keys.clear();menu();dialog.showModal();
 });open.id="fit-open";document.querySelector("aside").append(open);
 function menu(){game=null;sync();const token=++epoch;root.replaceChildren(el("p","최고 "+best+"/400점"+(best>=300?" · 연구 성과 도장":"")),btn("분석 시작",()=>{if(dialog.open&&epoch===token)start()}));}
 function start(){game=PRPG.createFitGame();game.start();render();}
 function render(){
  const token=++epoch,st=game.state,live=()=>dialog.open&&epoch===token;
  if(st.over){const replay=btn("다시 도전",()=>{if(live())start()});root.replaceChildren(el("h3","분석 결과 "+st.score+"/400점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=300?" · 연구 성과 도장 획득!":"")),replay,btn("연습 메뉴",()=>{if(live())menu()}));replay.focus();return;}
  const canvas=el("canvas");canvas.width=360;canvas.height=420;canvas.style.cssText="width:100%;max-width:360px;height:auto;background:#fff";canvas.setAttribute("aria-label","가상 실험 산점도, 아래 데이터 목록으로도 확인 가능");
  const c=canvas.getContext("2d");
  const values=[150,150],controls=values.map((v,i)=>{
   const label=el("label"),out=el("span"),input=el("input");input.type="range";input.min="0";input.max="300";input.step="1";input.value=String(v);
   label.style.cssText="display:grid;gap:4px";input.style.width="100%";
   const name=i===0?"왼쪽 끝 (x=0)":"오른쪽 끝 (x=300)";
   const refresh=()=>{out.textContent=name+" · y="+values[i];};
   refresh();label.append(out,input);input.oninput=()=>{if(!live()||st.resT>0)return;values[i]=Number(input.value);refresh();draw(false)};
   return {label,input};
  });
  function draw(result){
   if(!c)return;c.fillStyle="#fff";c.fillRect(0,0,360,420);c.strokeStyle="#adb5bd";c.lineWidth=1;c.strokeRect(40,60,300,300);
   c.font="12px sans-serif";c.fillStyle="#343a40";c.textAlign="center";
   for(let i=0;i<=3;i++){const x=40+i*100,y=360-i*100;c.fillText(String(i*100),x,378);c.fillText(String(i*100),20,y+4);if(i>0&&i<3){c.beginPath();c.moveTo(40,y);c.lineTo(340,y);c.stroke();}}
   c.fillText("가상 입력값 x",190,401);c.fillText("가상 측정값 y",190,40);
   c.fillStyle="#5f3dc4";for(const [x,y] of st.pts){c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill();}
   const line=(y1,y2,color)=>{c.save();c.beginPath();c.rect(40,60,300,300);c.clip();c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.moveTo(40,y1);c.lineTo(340,y2);c.stroke();c.restore();};
   line(360-values[0],360-values[1],"#d9480f");
   if(result)line(st.best[0]*40+st.best[1],st.best[0]*340+st.best[1],"#2b8a3e");
  }
  const data=el("details"),summary=el("summary","데이터 좌표 보기 (x, y)"),list=el("p",st.pts.map(([x,y])=>"("+Math.round(x-40)+", "+Math.round(360-y)+")").join(" · "));data.append(summary,list);
  const submit=btn("추세선 채점",()=>{
   if(!live()||st.resT>0)return;
   game.tap(40,360-values[0]);game.drag(340,360-values[1],true);game.release();
   // Persist a completed fourth answer even if the player closes the feedback.
   if(st.round===4){sync();best=PRPG.fitRecord(best,st.score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}}
   const owner=++epoch;for(const v of controls)v.input.disabled=true;submit.disabled=true;draw(true);
   const result=el("p",st.res.s+"점 · "+st.res.m+" · 주황: 내 직선 / 초록: 최소제곱 직선");result.setAttribute("role","status");
   const next=btn(st.round===4?"최종 결과":"다음 데이터",()=>{if(dialog.open&&epoch===owner){game.step(1.71);render()}});root.append(result,next);next.focus();
  });
  root.replaceChildren(el("h3","데이터 "+(st.round+1)+"/4 · 누적 "+st.score+"점"),el("p",st.note||"두 끝점의 y 값을 조절하세요."),canvas,data,...controls.map(v=>v.label),submit);draw(false);
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation()}},true);
 dialog.addEventListener("close",()=>{if(dialog.open)return;++epoch;game=null;PRPG.keys.clear();open.focus()});
};
