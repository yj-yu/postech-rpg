/* Original POSTECH research puzzles inspired by campus-life game design. */
PRPG.RESEARCH_GAMES=[{"id":"ethics","title":"재현성 수호자","questions":[["실험 결과가 예상과 다르다.",["실패한 결과도 기록한다","결과를 몰래 삭제한다","그래프만 바꾼다"],0],["동료의 그림을 사용하려 한다.",["그냥 붙인다","허락과 출처를 확인한다","색만 바꾼다"],1],["실험이 한 번에 성공했다.",["즉시 최종 결론","조건 기록 없이 반복","조건을 기록하고 재현한다"],2]]},{"id":"paper","title":"논문 8쪽의 기적","questions":[["논문이 한 페이지 초과했다.",["중복 문장을 줄인다","글자를 지나치게 작게 한다","여백 규칙을 무시한다"],0],["그림 설명이 너무 길다.",["그림을 삭제한다","핵심 설명만 남긴다","설명을 읽을 수 없게 한다"],1],["제출 직전이다.",["아무거나 제출","제목만 확인","형식과 참고문헌을 확인한다"],2]]},{"id":"gpu","title":"GPU 예약 전쟁","questions":[["빈 GPU 한 대, 짧은 테스트와 긴 학습이 대기 중이다.",["공유 예약 규칙을 확인한다","남의 작업을 종료한다","모든 GPU를 예약한다"],0],["학습 작업이 메모리 부족으로 종료됐다.",["무한 재시작","배치 크기와 메모리 사용을 점검한다","다른 사용자 작업을 삭제한다"],1],["실험이 끝났다.",["GPU를 계속 점유","예약표를 숨긴다","자원을 반납하고 기록을 남긴다"],2]]},{"id":"review","title":"리뷰어 2의 답장","questions":[["리뷰어가 설명 부족을 지적했다.",["설명을 보완하고 근거를 제시한다","리뷰어를 비난한다","무시한다"],0],["추가 실험 요구가 들어왔다.",["하지 않은 실험을 했다고 한다","가능한 범위와 한계를 정직하게 설명한다","결과를 꾸민다"],1],["오류를 발견했다.",["숨긴다","남 탓을 한다","정정하고 영향을 설명한다"],2]]}];
PRPG.researchScore=function(game,answers){return game.questions.reduce((s,q,i)=>s+(answers[i]===q[2]?1:0),0)};
PRPG.initResearchGames=function(w){
 const key="postech.research.v1",records={};try{const saved=JSON.parse(localStorage.getItem(key)||"{}");for(const g of PRPG.RESEARCH_GAMES)if(Number.isInteger(saved?.[g.id])&&saved[g.id]>=0&&saved[g.id]<=3)records[g.id]=saved[g.id]}catch{}
 const dialog=document.getElementById("research-games"),root=document.getElementById("research-content"),open=document.getElementById("research-open");let game=null,answers=[];
 const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};
 function menu(){game=null;root.replaceChildren();const info=document.createElement("p");info.textContent="연구 성과 도장 "+Object.values(records).filter(s=>s===3).length+"/4";root.append(info);for(const g of PRPG.RESEARCH_GAMES)root.append(button(g.title+" · 최고 "+(records[g.id]||0)+"/3",()=>{game=g;answers=[];render()}))}
 function render(){root.replaceChildren();if(answers.length===game.questions.length){const score=PRPG.researchScore(game,answers);records[game.id]=Math.max(records[game.id]||0,score);try{localStorage.setItem(key,JSON.stringify(records))}catch{}const p=document.createElement("p");p.textContent=score===3?"완벽한 연구! 연구 성과 도장 획득.":"결과 "+score+"/3. 다시 도전해 보세요.";root.append(p,button("다른 연구",menu),button("다시 도전",()=>{answers=[];render()}));return}
 const q=game.questions[answers.length],heading=document.createElement("h3");heading.textContent=game.title+" · "+(answers.length+1)+"/3";const p=document.createElement("p");p.textContent=q[0];root.append(heading,p);q[1].forEach((label,i)=>root.append(button(label,()=>{answers.push(i);render()})))}
 open.onclick=()=>{const p=w.avatar.position,near=w.D.poi.some(q=>["research","library","eng2","eng3","eng4","eng5"].includes(q.id)&&Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17);if(!near||!w.avatar.visible){document.getElementById("message").textContent="연구동, 공학관 또는 학술정보관 근처에서 도보로 참여하세요.";return}PRPG.keys.clear();menu();dialog.showModal()};
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation()}},true);
 dialog.addEventListener("close",()=>{PRPG.keys.clear();open.focus()});
 PRPG.initPage8Game(w);
 PRPG.initGpuGame(w);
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
 try{best=PRPG.page8Best(JSON.parse(localStorage.getItem(key)||"0"),0)}catch{}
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
 const record=score=>{best=PRPG.page8Best(best,score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}};
 function menu(){game=null;++epoch;root.replaceChildren(el("p","최고 "+best+"/300점"+(best>=200?" · 편집 도장":"")),button("투고 준비 시작",start));}
 function start(){if(!dialog.open||game&&!game.state.over)return;game=PRPG.makePage8Game(Math.random,record,best);game.start();render();}
 function render(){
  const token=++epoch,st=game.state,live=()=>dialog.open&&epoch===token;
  if(st.over){
   root.replaceChildren(el("h3","투고 연습 결과 "+st.score+"/300점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=200?" · 편집 도장 획득!":"")),button("다시 도전",start),button("연습 메뉴",menu));return;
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
 function menu(){stop();game=null;syncBest();root.replaceChildren(el("p","최고 "+best+"점"+(best>=40?" · 연구 성과 도장":"")),button("배정 시작",start));}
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
    const dt=last===null?0:Math.min(.05,Math.max(0,(now-last)/1000),40-game.state.clock);last=now;
    if(dt>0)game.step(dt);if(game.state.over){finish();return;}refresh();
   }
   frame=requestAnimationFrame(tick);
  }
  refresh();frame=requestAnimationFrame(tick);activeChoices=choices;
 }
 function finish(){
  const st=game.state;stop();
  syncBest();best=PRPG.gpuRecord(best,st.score);try{localStorage.setItem(key,JSON.stringify(best))}catch{}
  root.replaceChildren(el("h3","배정 결과 "+st.score+"점"),el("p",st.result),el("p","최고 "+best+"점"+(st.score>=40?" · 연구 성과 도장 획득!":"")),button("다시 도전",start),button("연습 메뉴",menu));
 }
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{
  if(!dialog.open)return;PRPG.keys.clear();e.stopImmediatePropagation();
  if(type==="keydown"&&/^[1-4]$/.test(e.key)){e.preventDefault();if(!e.repeat)activeChoices[+e.key-1]?.onclick();}
  if(type==="keydown"&&e.repeat&&(e.key==="Enter"||e.key===" "))e.preventDefault();
 },true);
 document.addEventListener("visibilitychange",()=>{last=null;});
 dialog.addEventListener("close",()=>{if(dialog.open)return;stop();game=null;PRPG.keys.clear();open.focus();});
};
