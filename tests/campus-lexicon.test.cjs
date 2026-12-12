const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class El{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.attrs={};this.textContent='';this.open=false;this.disabled=false;}
 append(...nodes){this.children.push(...nodes)} replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attrs[k]=v} addEventListener(k,fn){this.events[k]=fn}
 showModal(){this.open=true} close(){this.open=false;this.events.close?.()} focus(){this.focused=true}
 click(){if(!this.disabled)this.onclick?.()}
}
const code=fs.readFileSync(path.join(__dirname,'../memes.js'),'utf8');
const poi=[{id:'stairs',n:'78계단',c:[0,0]},{id:'pond',n:'지곡연못',c:[100,0]},{id:'student',n:'학생회관',c:[200,0]},{id:'gym',n:'체육관',c:[300,0]}];
const key='postech.lexicon.v1',oldKey='postech.memes.v1';
// The expanded wiki catalogue deliberately unlocks additional words at existing POIs.
const studentWords=['storm','pokajun','saejun','chukjun','gpos','marcus','poscat','plus','cheero','atlas','starlovers','pbs','bluepeanuts','pohang-station','pohang-intercity','exhibit-art','exhibit-photo','exhibit-letter','sport-tachyons','sport-pobba','sport-passing','academic-poweron','academic-poapper','academic-mssa','hobby-bgm','hobby-mania'];
function setup(values={},visited=[],withRecruit=false,mapPoi=poi,cast=[],withActivities=false){const data=new Map(Object.entries(values)),aside=new El('aside'),body=new El('body'),message=new El('p');let clears=0;
 const w={avatar:{visible:true,position:{x:999,z:999}},D:{poi:mapPoi}};
 const PRPG={keys:{clear(){clears++}},getVisited:()=>new Set(visited),CAMPUS_CAST:cast};
 const recruit=new El('button');recruit.id='club-recruit-open';let launches=0;recruit.onclick=()=>{assert.equal(dialog.open,false);launches++;};
 const science=new El('button'),penalty=new El('button');science.id='science-war-open';penalty.id='penalty-open';
 const warLaunches=[];for(const b of [science,penalty])b.onclick=()=>{assert.equal(dialog.open,false);warLaunches.push(b.id);};
 const page8=new El('button'),reviewer=new El('button');page8.id='page8-open';reviewer.id='reviewer-open';
 const researchLaunches=[];for(const b of [page8,reviewer])b.onclick=()=>{assert.equal(dialog.open,false);researchLaunches.push(b.id);};
 const snack=new El('button');snack.id='festival-snack-open';let snackLaunches=0;snack.onclick=()=>{assert.equal(dialog.open,false);snackLaunches++;};
 const relay=new El('button');relay.id='relay-practice-open';let relayLaunches=0;relay.onclick=()=>{assert.equal(dialog.open,false);relayLaunches++;};
 const photo=new El('button');photo.id='group-photo-open';let photoLaunches=0;photo.onclick=()=>{assert.equal(dialog.open,false);photoLaunches++;};
 const umbrella=new El('button');umbrella.id='umbrella-open';let umbrellaLaunches=0;umbrella.onclick=()=>{assert.equal(dialog.open,false);umbrellaLaunches++;};
 const gpu=new El('button');gpu.id='gpu-queue-open';let gpuLaunches=0;gpu.onclick=()=>{assert.equal(dialog.open,false);gpuLaunches++;};
 const fit=new El('button');fit.id='fit-open';let fitLaunches=0;fit.onclick=()=>{assert.equal(dialog.open,false);fitLaunches++;};
 const hoop=new El('button');hoop.id='hoop-open';hoop.onclick=()=>{assert.equal(dialog.open,false);warLaunches.push(hoop.id);};
 const frames=[],documentEvents={};
 const document={hidden:false,addEventListener:(name,fn)=>{documentEvents[name]=fn;},createElement:t=>new El(t),querySelector:()=>aside,body,getElementById:id=>id===hoop.id?(withRecruit?hoop:null):id===fit.id?(withRecruit?fit:null):id===gpu.id?(withRecruit?gpu:null):id===umbrella.id?(withRecruit?umbrella:null):id===photo.id?(withRecruit?photo:null):id===relay.id?(withRecruit?relay:null):id===snack.id?(withRecruit?snack:null):id===page8.id?(withRecruit?page8:null):id===reviewer.id?(withRecruit?reviewer:null):id==='club-recruit-open'?(withRecruit?recruit:null):id===science.id?(withRecruit?science:null):id===penalty.id?(withRecruit?penalty:null):message};
 vm.runInNewContext(code,{PRPG,document,requestAnimationFrame:fn=>frames.push(fn),localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
 if(withActivities){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../activities.js'),'utf8'),{PRPG,document,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},performance:{now:()=>0}});
  for(const name of ['ClubRecruit','GroupPhoto','UmbrellaPractice','ScienceWar','PenaltyPractice','FestivalSnack','RelayPractice','SpectatorPractice','HoopPractice'])PRPG['init'+name]=()=>{};
  PRPG.initActivities(w);
 }
 PRPG.initMemes(w);
 const open=aside.children.find(e=>e.textContent==='포스텍 생활 사전'),dialog=body.children.find(e=>e.id==='campus-lexicon'),root=dialog.children[1];
 const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(root).find(e=>e.textContent===t);
 return {w,data,open,dialog,root,find,message,aside,recruit,science,penalty,warLaunches,page8,reviewer,researchLaunches,snack,relay,photo,umbrella,gpu,PRPG,frames,setHidden(hidden){document.hidden=hidden;documentEvents.visibilitychange?.();},get fitLaunches(){return fitLaunches},get gpuLaunches(){return gpuLaunches},get umbrellaLaunches(){return umbrellaLaunches},get photoLaunches(){return photoLaunches},get relayLaunches(){return relayLaunches},get snackLaunches(){return snackLaunches},get launches(){return launches},get clears(){return clears}};
}
const a=setup({[oldKey]:'["m1"]'});assert.ok(a.aside.children.some(e=>e.textContent==='캠퍼스 소문 듣기'));a.open.click();assert.equal(a.dialog.open,true);assert.match(a.root.children[0].textContent,/0\/48/);assert.ok(a.find(' · 현재 지도에 해당 장소가 표시되지 않음'));const locked=a.root.children.filter(r=>r.tag==='p'&&r.children[0]?.tag==='button');assert.equal(locked.length,48);assert.ok(locked.every(r=>r.children[0].disabled));assert.equal(a.find('취재 복습 (3문제)').disabled,true);assert.ok(a.find('낱말 3개 이상을 발견하면 복습할 수 있어요.'));a.dialog.close();assert.equal(a.open.focused,true);assert.equal(a.clears,2);
a.w.avatar.position.x=0;a.w.avatar.position.z=0;a.open.click();assert.match(a.root.children[0].textContent,/4\/48/);assert.deepEqual(JSON.parse(a.data.get(key)).w,['stairs','notice','storm','teletubby']);assert.equal(a.find('취재 복습 (3문제)').disabled,false);a.find('78공고').click();assert.ok(a.find('공개 위키 참고 (비공식)'));assert.ok(a.root.children.some(e=>e.textContent.startsWith('창작 한마디')));a.find('사전으로').click();a.dialog.close();a.open.click();assert.deepEqual(JSON.parse(a.data.get(key)).w,['stairs','notice','storm','teletubby']);assert.equal(a.data.get(oldKey),'["m1"]');a.dialog.close();a.w.avatar.visible=false;a.open.click();assert.equal(a.dialog.open,false);assert.match(a.message.textContent,/차량/);
const b=setup({[key]:'{"w":["stairs","stairs","invalid",3]}'},['pond','student','gym']);b.open.click();assert.match(b.root.children[0].textContent,/34\/48/);assert.deepEqual(JSON.parse(b.data.get(key)).w,['stairs','pond','spring','pokawar','bobyak','gwajam',...studentWords,'stadium-life','gym-life']);b.find('포카전').click();const link=b.find('학교 공식 자료');assert.match(link.href,/festival\.do$/);assert.equal(link.rel,'noopener noreferrer');b.dialog.close();
const c=setup({[key]:'malformed'},['library','cabin','nobel','stairs','pond','student','sports','research','gym','rc','admin']);c.open.click();assert.match(c.root.children[0].textContent,/48\/48/);assert.equal(new Set(JSON.parse(c.data.get(key)).w).size,48);assert.match(c.root.children[0].textContent,/✓ 캠퍼스 문화 취재 3\/3 · ✓ 연구와 귀향 취재 2\/2/);c.find('포항가속기연구소').click();assert.match(c.find('학교 공식 자료').href,/research_infrastructure\.do$/);c.dialog.close();c.w.activeVehicle={};c.open.click();assert.equal(c.dialog.open,false);
// A second tab discovers words after this adapter was initialized. Opening away
// from landmarks must still show them, and the next local discovery must not erase them.
const d=setup({[key]:'{"w":["stairs"]}',[oldKey]:'["m1"]'});
d.data.set(key,'{"w":["stairs","pond","spring","pond","invalid",3]}');
d.open.click();assert.match(d.root.children[0].textContent,/3\/48/);assert.ok(d.find('지곡연못'));d.dialog.close();
d.w.avatar.position.x=200;d.w.avatar.position.z=0;d.open.click();
assert.match(d.root.children[0].textContent,/32\/48/);
assert.deepEqual(JSON.parse(d.data.get(key)).w,['stairs','pond','spring','bobyak','gwajam',...studentWords,'stadium-life']);
d.find('밥약').click();d.data.set(key,'{"w":["stairs","pond","spring","bobyak","gwajam","pokawar"]}');
d.find('사전으로').click();assert.match(d.root.children[0].textContent,/33\/48/);assert.ok(d.find('포카전'));d.dialog.close();
d.data.set(key,'malformed');d.w.avatar.position.x=0;d.open.click();
assert.match(d.root.children[0].textContent,/35\/48/);
assert.deepEqual(JSON.parse(d.data.get(key)).w,['stairs','pond','spring','bobyak','gwajam',...studentWords,'stadium-life','pokawar','notice','teletubby']);
assert.equal(d.data.get(oldKey),'["m1"]');d.dialog.close();
console.log('Campus lexicon: discovery, record validation, sources, dialog, old storage and driving guard passed');

// Rumor discoveries must retain earlier and sequential external writes, even after corrupt storage.
const e=setup({[oldKey]:'["m1","legacy-id"]'}),rumor=e.aside.children.find(n=>n.textContent==='캠퍼스 소문 듣기');
e.w.avatar.position={x:200,z:0};e.data.set(oldKey,'["m1","m8","legacy-id"]');rumor.click();
assert.deepEqual(JSON.parse(e.data.get(oldKey)),['m1','legacy-id','m8','gpos-debug']);
e.data.set(oldKey,'{broken');e.w.avatar.position={x:0,z:0};rumor.click();assert.deepEqual(JSON.parse(e.data.get(oldKey)),['m1','legacy-id','m8','gpos-debug','m2']);
e.w.activeVehicle={};rumor.click();assert.deepEqual(JSON.parse(e.data.get(oldKey)),['m1','legacy-id','m8','gpos-debug','m2']);

 // Existing discovered words, NPC conversation and recruit score jointly unlock the fictional field assignment.
 const f=setup({[key]:JSON.stringify({w:['gpos','poscat','cheero']}),['postech.npc.talk.v1']:'["club"]',['postech.club.recruit.best.v1']:'89'});
 f.open.click();f.find('동아리 취재 의뢰').click();
 assert.ok(f.find('진행 중 · 기존 발견·대화·연습 기록이 자동 반영됩니다.'));
 assert.ok(f.find('학생회관 생활 사전: G-POS, POSCAT, CHEERO 3/3'));
 const oldValues=[...f.data.entries()];
 f.data.set('postech.club.recruit.best.v1','90');f.find('사전으로').click();f.find('동아리 취재 의뢰 ✓').click();
 assert.ok(f.find('✓ 동아리 취재 완료 · 캠퍼스 취재 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...f.data.entries()],oldValues.map(([k,v])=>[k,k==='postech.club.recruit.best.v1'?'90':v]));
 f.data.set('postech.npc.talk.v1','{bad');f.find('사전으로').click();f.find('동아리 취재 의뢰').click();
 assert.ok(f.find('진행 중 · 기존 발견·대화·연습 기록이 자동 반영됩니다.'));
 f.dialog.close();

// Native-dialog handoff uses the real existing activity opener, never a new game or score.
const g=setup({},[],true);g.open.click();g.find('동아리 취재 의뢰').click();
const staleRecruit=g.find('리크루팅 연습 열기');assert.ok(staleRecruit);
g.find('사전으로').click();staleRecruit.click();assert.equal(g.launches,0);assert.equal(g.dialog.open,true);
g.find('동아리 취재 의뢰').click();const launch=g.find('리크루팅 연습 열기');launch.click();
assert.equal(g.dialog.open,false);assert.equal(g.launches,1);assert.equal(g.recruit.focused,true);
launch.click();assert.equal(g.launches,1);assert.equal(g.data.size,0);
g.open.click();g.find('동아리 취재 의뢰').click();g.recruit.disabled=true;g.find('리크루팅 연습 열기').click();
assert.equal(g.launches,1);assert.equal(g.open.focused,true);
assert.equal(f.find('리크루팅 연습 열기'),undefined);
console.log('Club field assignment native-dialog handoff, stale action, absent/disabled opener and unchanged storage passed');

// Science War field assignment consumes no records, counts existing badges, and hands off to real openers.
const h=setup({[key]:JSON.stringify({w:['pokawar','pokajun','cheero']}),['postech.sciencewar.best.v1']:'5',['postech.penalty.best.v1']:'4'},[],true);
h.open.click();h.find('포카전 취재 의뢰').click();
assert.ok(h.find('생활 사전: 포카전, 포준위, CHEERO 3/3'));assert.ok(h.find('과학퀴즈 최고 5/5'));assert.ok(h.find('승부차기 최고 4/5'));
const oldWar=h.find('과학퀴즈 연습 열기');h.find('사전으로').click();oldWar.click();assert.deepEqual(h.warLaunches,[]);
h.find('포카전 취재 의뢰').click();h.find('승부차기 연습 열기').click();assert.deepEqual(h.warLaunches,['penalty-open']);assert.equal(h.dialog.open,false);
h.data.set('postech.penalty.best.v1','5');const beforeWar=[...h.data.entries()];
h.open.click();h.find('포카전 취재 의뢰 ✓').click();assert.ok(h.find('✓ 포카전 취재 완료 · 과학과 체육 취재 배지 (기존 기록으로 판정)'));
h.find('과학퀴즈 연습 열기').click();assert.deepEqual(h.warLaunches,['penalty-open','science-war-open']);assert.deepEqual([...h.data.entries()],beforeWar);
h.data.set('postech.sciencewar.best.v1','6');h.open.click();h.find('포카전 취재 의뢰').click();assert.ok(h.find('과학퀴즈 최고 0/5'));
h.science.disabled=true;h.find('과학퀴즈 연습 열기').click();assert.deepEqual(h.warLaunches,['penalty-open','science-war-open']);
console.log('Science War assignment: original records, native handoff, stale action, invalid score and disabled opener passed');

 // Real-map regression: neither synthetic sports nor gym markers exist.
 // A fresh save can discover all three event words at the Student Union.
 const realPoi=[{id:'student',n:'학생회관',c:[200,0]},{id:'jigok',n:'지곡회관',c:[400,0]},{id:'library',n:'박태준학술정보관',c:[500,0]}];
 const i=setup({},[],true,realPoi);
 i.open.click();
 assert.ok(i.find(' · 학생회관 / 박태준학술정보관'));
 assert.equal(i.find('포카전'),undefined);
 i.dialog.close();
 i.w.avatar.position={x:200,z:0};i.open.click();
 i.find('포카전 취재 의뢰').click();
 assert.ok(i.find('생활 사전: 포카전, 포준위, CHEERO 3/3'));
 assert.ok(i.find('과학퀴즈 연습 열기'));
 i.dialog.close();
 i.w.avatar.position={x:400,z:0};i.open.click();
 assert.ok(i.find('해맞이한마당'));assert.ok(JSON.parse(i.data.get(key)).w.includes('spring'));
 i.dialog.close();
 const j=setup({},['library'],false,realPoi);j.open.click();assert.ok(j.find('포카전'));
 const k=setup({},['student']);k.open.click();assert.equal(k.find('포카전'),undefined);
 console.log('Real map festival and Science War discovery fallback, old map behavior, and fresh-save reachability passed');

// Research field assignment: direct handoff to the original games; no score or save writes.
const researchMap=[{id:'research',n:'연구동',c:[100,0]},{id:'library',n:'박태준학술정보관',c:[200,0]}];
const p8='postech.research.page8.best.v1',rv='postech.research.reviewer.best.v1';
const l=setup({[p8]:'199',[rv]:'10'},['research','library'],true,researchMap);
l.open.click();l.find('연구 생활 취재 의뢰').click();
assert.ok(l.find('생활 사전: 포항가속기연구소, 박태준학술정보관 2/2'));
assert.ok(l.find('8쪽 맞추기 최고 199/200점'));
assert.ok(l.find('진행 중 · 기존 발견·연습 기록이 자동 반영됩니다.'));
const stale=l.find('8쪽 맞추기 연습 열기');l.find('사전으로').click();stale.click();assert.deepEqual(l.researchLaunches,[]);
l.find('연구 생활 취재 의뢰').click();l.find('8쪽 맞추기 연습 열기').click();assert.deepEqual(l.researchLaunches,['page8-open']);
l.data.set(p8,'200');const savedResearch=[...l.data.entries()];l.open.click();l.find('연구 생활 취재 의뢰 ✓').click();
assert.ok(l.find('✓ 연구 생활 취재 완료 · 연구 소통 배지 (기존 기록으로 판정)'));
l.find('리뷰어 답장 연습 열기').click();assert.deepEqual(l.researchLaunches,['page8-open','reviewer-open']);assert.deepEqual([...l.data.entries()],savedResearch);
l.data.set(rv,'13');l.open.click();l.find('연구 생활 취재 의뢰').click();assert.ok(l.find('리뷰어 답장 최고 0/10점'));
l.reviewer.disabled=true;l.find('리뷰어 답장 연습 열기').click();assert.deepEqual(l.researchLaunches,['page8-open','reviewer-open']);
console.log('Research field assignment: existing discoveries and score thresholds, stale/disabled controls, and unchanged storage passed');

// Festival field assignment: use mapped discovery hints and the existing snack opener/save.
const snackKey='postech.festival.snack.best.v1',festivalMap=[{id:'student',n:'학생회관',c:[100,0]},{id:'jigok',n:'지곡회관',c:[200,0]}];
const festival=setup({[snackKey]:'249'},[],true,festivalMap);
festival.w.avatar.position={x:100,z:0};festival.open.click();festival.find('해맞이한마당 부스 취재 의뢰').click();
assert.ok(festival.find('생활 사전: 해맞이한마당, 축준위, BLUE PEANUTS 2/3'));
festival.dialog.close();festival.w.avatar.position={x:200,z:0};festival.open.click();festival.find('해맞이한마당 부스 취재 의뢰').click();
assert.ok(festival.find('생활 사전: 해맞이한마당, 축준위, BLUE PEANUTS 3/3'));
assert.ok(festival.find('간식 부스 최고 249/250점'));
const staleSnack=festival.find('간식 부스 연습 열기');festival.find('사전으로').click();staleSnack.click();assert.equal(festival.snackLaunches,0);
festival.find('해맞이한마당 부스 취재 의뢰').click();festival.find('간식 부스 연습 열기').click();assert.equal(festival.snackLaunches,1);
festival.data.set(snackKey,'250');const festivalSaved=[...festival.data.entries()];
festival.open.click();festival.find('해맞이한마당 부스 취재 의뢰 ✓').click();
assert.ok(festival.find('✓ 봄 축제 취재 완료 · 축제 취재 배지 (기존 기록으로 판정)'));
assert.deepEqual([...festival.data.entries()],festivalSaved);
festival.dialog.close();festival.data.set(snackKey,'361');festival.open.click();festival.find('해맞이한마당 부스 취재 의뢰').click();
assert.ok(festival.find('간식 부스 최고 0/250점'));festival.snack.disabled=true;festival.find('간식 부스 연습 열기').click();assert.equal(festival.snackLaunches,1);
const oldFestival=setup({[key]:'{"w":["spring","chukjun","bluepeanuts"]}',[snackKey]:'345'},[],false,[]);
oldFestival.open.click();oldFestival.find('해맞이한마당 부스 취재 의뢰 ✓').click();assert.ok(oldFestival.find('✓ 봄 축제 취재 완료 · 축제 취재 배지 (기존 기록으로 판정)'));assert.equal(oldFestival.find('간식 부스 연습 열기'),undefined);
console.log('Festival assignment: map discovery, score boundary, existing saves, stale and disabled opener passed');

// Team assignment: lower-is-better relay, two mapped discoveries, native handoff and old saves.
const relayKey='postech.relay.best.v1',teamMap=[{id:'sports',n:'대운동장',c:[100,0]},{id:'gym',n:'대학체육관',c:[200,0]}];
const team=setup({[relayKey]:'48.01'},[],true,teamMap);
team.w.avatar.position={x:100,z:0};team.open.click();team.find('친구들과 단합대회 취재 의뢰').click();
assert.ok(team.find('생활 사전: 대운동장, 대학체육관 1/2'));
team.dialog.close();team.w.avatar.position={x:200,z:0};team.open.click();team.find('친구들과 단합대회 취재 의뢰').click();
assert.ok(team.find('생활 사전: 대운동장, 대학체육관 2/2'));
assert.ok(team.find('계주 최고 48.01초 · 목표 48초 이내'));
const staleRelay=team.find('계주 연습 열기');team.find('사전으로').click();staleRelay.click();assert.equal(team.relayLaunches,0);
team.find('친구들과 단합대회 취재 의뢰').click();team.find('계주 연습 열기').click();assert.equal(team.relayLaunches,1);
team.data.set(relayKey,'48');const teamSaved=[...team.data.entries()];team.open.click();team.find('친구들과 단합대회 취재 의뢰 ✓').click();
assert.ok(team.find('✓ 단합대회 취재 완료 · 팀워크 취재 배지 (기존 기록으로 판정)'));assert.deepEqual([...team.data.entries()],teamSaved);
for(const bad of ['0','47.19','55.01','"48"','null','{}']){team.dialog.close();team.data.set(relayKey,bad);team.open.click();team.find('친구들과 단합대회 취재 의뢰').click();assert.ok(team.find('계주 최고 기록 없음 · 목표 48초 이내'));}
team.relay.disabled=true;team.find('계주 연습 열기').click();assert.equal(team.relayLaunches,1);
const teamFallback=setup({[relayKey]:'47.2'},['student'],false,[{id:'student',n:'학생회관',c:[100,0]}]);teamFallback.open.click();teamFallback.find('친구들과 단합대회 취재 의뢰 ✓').click();assert.ok(teamFallback.find('✓ 단합대회 취재 완료 · 팀워크 취재 배지 (기존 기록으로 판정)'));assert.equal(teamFallback.find('계주 연습 열기'),undefined);
console.log('Team assignment: discovery, lower-is-better record, stale and disabled opener, fallback and existing storage passed');

// Anniversary assignment reuses existing discoveries and photo score without changing saves.
const photoKey='postech.group.photo.best.v1',memoryMap=[{id:'stairs',n:'78계단',c:[100,0]},{id:'pond',n:'지곡연못',c:[200,0]},{id:'nobel',n:'노벨동산',c:[300,0]}];
const memory=setup({[photoKey]:'299'},[],true,memoryMap);
for(const [i,x] of [100,200,300].entries()){
 memory.w.avatar.position={x,z:0};memory.open.click();memory.find('개교 40주년 추억 취재 의뢰').click();
 assert.ok(memory.find('생활 사전: 78계단, 지곡연못, 노벨동산 '+(i+1)+'/3'));
 if(i<2)memory.dialog.close();
}
assert.ok(memory.find('단체 사진 최고 299/300점 · 가상 친구들과 눈 뜬 사진 세 장'));
const stalePhoto=memory.find('단체 사진 연습 열기');memory.find('사전으로').click();stalePhoto.click();assert.equal(memory.photoLaunches,0);
memory.find('개교 40주년 추억 취재 의뢰').click();memory.find('단체 사진 연습 열기').click();assert.equal(memory.photoLaunches,1);
memory.data.set(photoKey,'300');const memorySaved=[...memory.data.entries()];memory.open.click();memory.find('개교 40주년 추억 취재 의뢰 ✓').click();
assert.ok(memory.find('✓ 40주년 추억 취재 완료 · 캠퍼스 추억 배지 (기존 기록으로 판정)'));assert.deepEqual([...memory.data.entries()],memorySaved);
for(const bad of ['301','-1','299.5','"300"','null','{}']){memory.dialog.close();memory.data.set(photoKey,bad);memory.open.click();memory.find('개교 40주년 추억 취재 의뢰').click();assert.ok(memory.find('단체 사진 최고 0/300점 · 가상 친구들과 눈 뜬 사진 세 장'));}
memory.photo.disabled=true;memory.find('단체 사진 연습 열기').click();assert.equal(memory.photoLaunches,1);
const oldMemory=setup({[key]:'{"w":["stairs","pond","nobel"]}',[photoKey]:'300'},[],false,[]);
oldMemory.open.click();oldMemory.find('개교 40주년 추억 취재 의뢰 ✓').click();assert.ok(oldMemory.find('✓ 40주년 추억 취재 완료 · 캠퍼스 추억 배지 (기존 기록으로 판정)'));assert.equal(oldMemory.find('단체 사진 연습 열기'),undefined);
console.log('Anniversary assignment: discovery, exact photo score, stale/disabled opener, old saves and no new keys passed');

// Rainy library assignment reuses the existing four-round umbrella game and local score.
const umbrellaKey='postech.umbrella.best.v1',rainMap=[{id:'stairs',n:'78계단',c:[100,0]},{id:'library',n:'박태준학술정보관',c:[200,0]}];
const rain=setup({[umbrellaKey]:'219'},[],true,rainMap);
rain.w.avatar.position={x:100,z:0};rain.open.click();rain.find('비 오는 날 도서관 취재 의뢰').click();
assert.ok(rain.find('생활 사전: 폭풍의 언덕, 138계단, 박태준학술정보관 1/3'));
rain.dialog.close();rain.w.avatar.position={x:200,z:0};rain.open.click();rain.find('비 오는 날 도서관 취재 의뢰').click();
assert.ok(rain.find('생활 사전: 폭풍의 언덕, 138계단, 박태준학술정보관 3/3'));
assert.ok(rain.find('우산 찾기 최고 219/220점'));
const staleUmbrella=rain.find('우산 찾기 연습 열기');rain.find('사전으로').click();staleUmbrella.click();assert.equal(rain.umbrellaLaunches,0);
rain.find('비 오는 날 도서관 취재 의뢰').click();rain.find('우산 찾기 연습 열기').click();assert.equal(rain.umbrellaLaunches,1);
rain.data.set(umbrellaKey,'220');const rainSaved=[...rain.data.entries()];rain.open.click();rain.find('비 오는 날 도서관 취재 의뢰 ✓').click();
assert.ok(rain.find('✓ 비 오는 날 취재 완료 · 우산 탐정 배지 (기존 기록으로 판정)'));assert.deepEqual([...rain.data.entries()],rainSaved);
for(const bad of ['401','-1','219.5','"220"','null','{}']){rain.dialog.close();rain.data.set(umbrellaKey,bad);rain.open.click();rain.find('비 오는 날 도서관 취재 의뢰').click();assert.ok(rain.find('우산 찾기 최고 0/220점'));}
rain.umbrella.disabled=true;rain.find('우산 찾기 연습 열기').click();assert.equal(rain.umbrellaLaunches,1);
const oldRain=setup({[key]:'{"w":["storm","steps138","library"]}',[umbrellaKey]:'400'},[],false,[]);
oldRain.open.click();oldRain.find('비 오는 날 도서관 취재 의뢰 ✓').click();assert.ok(oldRain.find('✓ 비 오는 날 취재 완료 · 우산 탐정 배지 (기존 기록으로 판정)'));assert.equal(oldRain.find('우산 찾기 연습 열기'),undefined);
console.log('Rainy library assignment: discovery, thresholds, existing scores, stale/disabled controls and unchanged storage passed');

 // Optional computing assignment: existing GPU records, discovery and modal handoff.
 const gpuKey='postech.research.gpu.queue.best.v1',computeMap=[{id:'student',n:'학생회관',c:[100,0]},{id:'research',n:'연구동',c:[200,0]}];
 const compute=setup({[gpuKey]:'39'},[],true,computeMap);
 compute.w.avatar.position={x:100,z:0};compute.open.click();compute.find('연구 컴퓨팅 취재 의뢰').click();
 assert.ok(compute.find('생활 사전: POSCAT, 포항가속기연구소 1/2'));
 compute.dialog.close();compute.w.avatar.position={x:200,z:0};compute.open.click();compute.find('연구 컴퓨팅 취재 의뢰').click();
 assert.ok(compute.find('생활 사전: POSCAT, 포항가속기연구소 2/2'));
 assert.ok(compute.find('GPU 줄서기 최고 39/40점'));
 const staleGpu=compute.find('GPU 줄서기 연습 열기');compute.find('사전으로').click();staleGpu.click();assert.equal(compute.gpuLaunches,0);
 compute.find('연구 컴퓨팅 취재 의뢰').click();compute.find('GPU 줄서기 연습 열기').click();assert.equal(compute.gpuLaunches,1);
 compute.data.set(gpuKey,'40');const computeSaved=[...compute.data.entries()];compute.open.click();compute.find('연구 컴퓨팅 취재 의뢰 ✓').click();
 assert.ok(compute.find('✓ 연구 컴퓨팅 취재 완료 · GPU 스케줄링 배지 (기존 기록으로 판정)'));assert.deepEqual([...compute.data.entries()],computeSaved);
 for(const bad of ['289','-1','40.5','"40"','null','{}']){compute.dialog.close();compute.data.set(gpuKey,bad);compute.open.click();compute.find('연구 컴퓨팅 취재 의뢰').click();assert.ok(compute.find('GPU 줄서기 최고 0/40점'));}
 compute.gpu.disabled=true;compute.find('GPU 줄서기 연습 열기').click();assert.equal(compute.gpuLaunches,1);
 const oldCompute=setup({[key]:'{"w":["poscat","pal"]}',[gpuKey]:'288'},[],false,[]);
 oldCompute.open.click();oldCompute.find('연구 컴퓨팅 취재 의뢰 ✓').click();assert.ok(oldCompute.find('✓ 연구 컴퓨팅 취재 완료 · GPU 스케줄링 배지 (기존 기록으로 판정)'));assert.equal(oldCompute.find('GPU 줄서기 연습 열기'),undefined);
 console.log('Computing assignment: discoveries, GPU bounds, stale/disabled controls and unchanged saves passed');

 // Campus newsroom: actual targeted review, completion only on final result, monotonic local record.
 const broadcastKey='postech.lexicon.broadcast.best.v1',broadcastMap=[{id:'student',n:'학생회관',c:[100,0]},{id:'jigok',n:'지곡회관',c:[200,0]}];
 const news=setup({[oldKey]:'["m1"]'},[],false,broadcastMap);
 news.w.avatar.position={x:100,z:0};news.open.click();news.find('캠퍼스 방송 취재 의뢰').click();
 assert.ok(news.find('생활 사전: PBS, BLUE PEANUTS, 백일홍 2/3'));assert.equal(news.find('방송 사실 확인 시작').disabled,true);
 news.dialog.close();news.w.avatar.position={x:200,z:0};news.open.click();news.find('캠퍼스 방송 취재 의뢰').click();
 assert.ok(news.find('생활 사전: PBS, BLUE PEANUTS, 백일홍 3/3'));
 const staleNews=news.find('방송 사실 확인 시작');news.find('사전으로').click();staleNews.click();assert.equal(news.find('취재 복습 1/3'),undefined);
 news.find('캠퍼스 방송 취재 의뢰').click();news.find('방송 사실 확인 시작').click();
 const answers=q=>q.includes('방송을 담당')?'PBS':q.includes('재즈')?'BLUE PEANUTS':q.includes('교화')?'백일홍':null;
 const playNews=(correct=true)=>{for(let i=0;i<3;i++){
  const answer=answers(news.root.children[1].textContent);assert.ok(answer);
  const option=correct?news.find(answer):news.root.children.find(e=>e.tag==='button'&&e.textContent!==answer&&e.textContent!=='의뢰로');
  assert.ok(option);option.click();option.click();
  if(i===2&&correct)assert.equal(news.data.has(broadcastKey),false);
  news.find(i===2?'결과 보기':'다음 문제').click();
 }};
 news.find('의뢰로').click();assert.equal(news.data.has(broadcastKey),false);
 news.find('방송 사실 확인 시작').click();playNews();assert.equal(news.data.get(broadcastKey),'3');
 news.find('의뢰로').click();assert.ok(news.find('✓ 방송 취재 완료 · 캠퍼스 방송 배지'));
 news.find('방송 사실 확인 시작').click();playNews(false);assert.equal(news.data.get(broadcastKey),'3');
 news.dialog.close();news.open.click();assert.ok(news.find('캠퍼스 방송 취재 의뢰 ✓'));assert.equal(news.data.get(oldKey),'["m1"]');
 const invalidBroadcast=setup({[key]:'{"w":["pbs","bluepeanuts","zinnia"]}',[broadcastKey]:'"3"'},[],false,[]);
 invalidBroadcast.open.click();invalidBroadcast.find('캠퍼스 방송 취재 의뢰').click();assert.ok(invalidBroadcast.find('방송 사실 확인 최고 0/3'));
 console.log('Campus broadcast: targeted quiz, discovery gate, abandoned/stale/double actions, monotonic score and old saves passed');

 // Orientation tour: actual discoveries plus either fictional campus conversation,
 // no record writes, no new keys, and old saves count retroactively.
 {
  const words=['saejun','stairs','library'],npcKey='postech.npc.talk.v1';
  const u=setup({[key]:JSON.stringify({w:words}),[npcKey]:'["club","club"]'});
  u.open.click();u.find('새내기 미션투어 취재 의뢰').click();
  assert.ok(u.find('생활 사전: 새준위, 78계단, 박태준학술정보관 3/3'));
  assert.ok(u.find('계단 마스터 선배 또는 도서관 탐험가와 대화 0/1'));
  assert.match(u.find('무은재학부 공식 새내기새로배움터 안내').href,/freshman\.postech\.ac\.kr/);
  u.data.set(npcKey,'["club","reader","reader"]');
  const before=[...u.data.entries()];
  u.find('사전으로').click();u.find('새내기 미션투어 취재 의뢰 ✓').click();
  assert.ok(u.find('✓ 미션투어 취재 완료 · 새내기 길잡이 배지 (기존 기록으로 판정)'));
  assert.deepEqual([...u.data.entries()],before);
  u.dialog.close();
  const v=setup({[key]:JSON.stringify({w:words.slice(0,2)}),[npcKey]:'["senior"]'});
  v.open.click();v.find('새내기 미션투어 취재 의뢰').click();
  assert.ok(v.find('생활 사전: 새준위, 78계단, 박태준학술정보관 2/3'));
  assert.ok(v.find('계단 마스터 선배 또는 도서관 탐험가와 대화 1/1'));
  v.dialog.close();
  const z=setup({[key]:JSON.stringify({w:words}),[npcKey]:'{broken'});
  z.open.click();z.find('새내기 미션투어 취재 의뢰').click();
  assert.ok(z.find('계단 마스터 선배 또는 도서관 탐험가와 대화 0/1'));
  z.dialog.close();
  console.log('Orientation tour: existing records, both NPC routes, missing words, corrupt record, no writes passed');
 }

// RC culture: use the actual location-based rumor interaction and lexicon discovery.
{
 const rcPoi={id:'rc',n:'RC',c:[400,0]};
 const u=setup({[oldKey]:'["m1"]'},[],false,[...poi,rcPoi]);
 u.open.click();u.find('RC 공동생활 취재 의뢰').click();
 assert.ok(u.find('생활 사전: RC(생활관 21동), 소셜키친 0/2'));
 const stale=u.find('RC 세탁 이야기 듣기');stale.click();
 assert.ok(u.find('RC 장소 가까이에서 세탁 이야기를 들을 수 있어요.'));
 assert.equal(u.data.get(oldKey),'["m1"]');
 u.dialog.close();u.w.avatar.position={x:400,z:0};u.open.click();stale.click();
 assert.equal(u.data.get(oldKey),'["m1"]');
 u.find('RC 공동생활 취재 의뢰').click();
 assert.ok(u.find('생활 사전: RC(생활관 21동), 소셜키친 2/2'));
 assert.match(u.find('무은재학부 공식 RC 안내').href,/freshman\.postech\.ac\.kr/);
 const inline=u.find('RC 세탁 이야기 듣기');u.w.activeVehicle={};inline.click();
 assert.ok(u.find('차에서 내려 소문을 들어보세요.'));
 assert.equal(u.data.get(oldKey),'["m1"]');u.w.activeVehicle=null;
 inline.click();assert.equal(u.dialog.open,true);
 assert.ok(u.find('✓ RC 공동생활 취재 완료 · 공동생활 취재 배지 (기존 기록으로 판정)'));
 assert.ok(u.root.children.some(e=>e.textContent.includes('RC 세탁 실험 · 룸메이트:')));
 assert.deepEqual(JSON.parse(u.data.get(oldKey)),['m1','rc-laundry']);
 inline.click();u.dialog.close();u.aside.children.find(e=>e.textContent==='캠퍼스 소문 듣기').click();
 assert.deepEqual(JSON.parse(u.data.get(oldKey)),['m1','rc-laundry']);
 const before=[...u.data.entries()];u.open.click();u.find('RC 공동생활 취재 의뢰 ✓').click();
 assert.ok(u.find('✓ RC 공동생활 취재 완료 · 공동생활 취재 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...u.data.entries()],before);u.dialog.close();
 const old=setup({[key]:'{"w":["rc-life","rc-kitchen"]}',[oldKey]:'["rc-laundry","rc-laundry"]'});
 old.open.click();old.find('RC 공동생활 취재 의뢰 ✓').click();
 old.data.set(oldKey,'{bad');old.find('사전으로').click();old.find('RC 공동생활 취재 의뢰').click();
 assert.ok(old.find('진행 중 · 발견과 창작 소문 기록이 자동 반영됩니다.'));
 console.log('RC community assignment: real discovery and rumor callback, retroactive completion, corrupt record and no extra writes passed');
}

// Gwanak fair-tour checklist: actual visit API, known distinct NPC IDs and existing
// recruitment record. Historical saves count, repeated or unknown IDs do not.
{
 const cast=[['club','동아리 홍보왕','student'],['senior','선배','stairs'],['walker','산책 친구','pond'],['fresh','새내기','student']];
 const visited=['student'],talkKey='postech.npc.talk.v1',scoreKey='postech.club.recruit.best.v1';
 const map=[...poi,{id:'jigok',n:'지곡회관',c:[400,0]}];
 const game=setup({[talkKey]:JSON.stringify(['club','club','unknown','senior','walker']),[scoreKey]:'89'},visited,true,map,cast);
 game.open.click();game.find('동아리 박람회 순례').click();
 assert.ok(game.find('✓ 학생회관 발견'));assert.ok(game.find('○ 지곡회관 발견'));
 assert.ok(game.find('○ 서로 다른 친구 네 명과 대화 (3/4)'));
 assert.ok(game.find('○ 동아리 리크루팅 연습 (89/90점)'));
 assert.ok(game.find('진행 중 · 2/5 단계'));assert.ok(game.find('새내기 · 학생회관'));
 game.find('리크루팅 연습 열기').click();assert.equal(game.launches,1);
 visited.push('jigok');game.data.set(talkKey,JSON.stringify(['club','senior','walker','fresh','unknown','club']));game.data.set(scoreKey,'90');
 game.open.click();const before=JSON.stringify([...game.data]);game.find('동아리 박람회 순례 ✓').click();
 assert.ok(game.find('✓ 박람회 순례 완료 · 박람회 순례자 배지 (기존 기록으로 판정)'));
 assert.equal(JSON.stringify([...game.data]),before);
 game.dialog.close();game.data.set(scoreKey,'99999');game.open.click();game.find('동아리 박람회 순례').click();
 assert.ok(game.find('○ 동아리 리크루팅 연습 (0/90점)'));assert.ok(game.find('진행 중 · 4/5 단계'));
 console.log('Club fair: actual visit API, distinct cast, score bounds, native handoff and no save mutations passed');
}

// Pohang travel assignment: actual discovery loop, existing conversation records,
// no new save key or badge mutations; historic collections remain intact.
{
 const visited=['student'],talkKey='postech.npc.talk.v1';
 const map=[{id:'student',n:'학생회관',c:[100,0]},{id:'admin',n:'대학본부',c:[200,0]}];
 const travel=setup({[oldKey]:'["m1"]'},visited,false,map);
 travel.open.click();travel.find('포항 귀향 길잡이').click();
 assert.ok(travel.find('생활 사전: 포항역, 포항시외버스터미널, 포항시청 간이승강장 2/3'));
 assert.ok(travel.find('캠퍼스 장소 발견 1/2 · 학생회관 / 대학본부'));
 assert.ok(travel.find('계단 마스터 선배와 대화 0/1'));
 travel.dialog.close();visited.push('admin');travel.open.click();travel.find('포항 귀향 길잡이').click();
 assert.ok(travel.find('생활 사전: 포항역, 포항시외버스터미널, 포항시청 간이승강장 3/3'));
 assert.ok(travel.find('캠퍼스 장소 발견 2/2 · 학생회관 / 대학본부'));
 assert.match(travel.find('학교 공식 오시는 길').href,/direction\.do$/);
 travel.data.set(talkKey,'["senior","senior"]');const before=[...travel.data.entries()];
 travel.find('사전으로').click();travel.find('포항 귀향 길잡이 ✓').click();
 assert.ok(travel.find('✓ 귀향 취재 완료 · 포항 길잡이 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...travel.data.entries()],before);
 travel.data.set(talkKey,'{bad');travel.find('사전으로').click();travel.find('포항 귀향 길잡이').click();
 assert.ok(travel.find('계단 마스터 선배와 대화 0/1'));
 console.log('Pohang travel: actual discovery adapter, dialogue gate, corrupt record and no extra writes passed');
}

 // Rumor dex: actual collector, historic records, locked titles, unmapped POIs,
 // stale actions, driving guard, and no new save key.
 {
  const g=setup({[oldKey]:'["m1","m1","unknown"]'});
  g.open.click();g.find('캠퍼스 소문 수첩').click();
  assert.ok(g.find('수집 1/16 · 현재 지도에서 남은 수집 6개'));
  assert.ok(g.find('78계단 최종 보스'));assert.equal(g.find('78공고의 추억'),undefined);
  assert.ok(g.find('미수집 · 현재 지도에 해당 장소 없음'));
  const stale=g.find('근처 소문 듣기');stale.click();
  assert.ok(g.find('캠퍼스 장소 가까이에서 소문을 들을 수 있어요.'));
  assert.equal(g.data.get(oldKey),'["m1","m1","unknown"]');
  g.find('사전으로').click();g.w.avatar.position={x:0,z:0};stale.click();
  assert.equal(g.data.get(oldKey),'["m1","m1","unknown"]');
  g.find('캠퍼스 소문 수첩').click();const act=g.find('근처 소문 듣기');
  g.w.activeVehicle={};act.click();assert.ok(g.find('차에서 내려 소문을 들어보세요.'));
  g.w.activeVehicle=null;act.click();
  assert.ok(g.find('78공고의 추억'));assert.ok(g.find('수집 2/16 · 현재 지도에서 남은 수집 5개'));
  assert.deepEqual(JSON.parse(g.data.get(oldKey)),['m1','unknown','m2']);
  act.click();assert.deepEqual(JSON.parse(g.data.get(oldKey)),['m1','unknown','m2']);
  g.find('근처 소문 듣기').click();assert.ok(g.find('폭풍의 언덕'));
  assert.deepEqual(JSON.parse(g.data.get(oldKey)),['m1','unknown','m2','storm-wind']);
  assert.deepEqual([...g.data.keys()],[oldKey]);
  g.dialog.close();g.open.click();g.find('캠퍼스 소문 수첩').click();
  assert.ok(g.find('수집 3/16 · 현재 지도에서 남은 수집 4개'));
  assert.ok(g.find('폭풍의 언덕'));
  console.log('Rumor dex: historic saves, real collection, stale guards and unmapped hints passed');
 }

// Collection-only mode must never retell or write when the nearby pool is exhausted.
// The legacy life action still permits retelling. Unmapped entries aren't auto-granted.
{
 const g=setup({[oldKey]:'["m1","m2","storm-wind","unknown"]'},[],false,[poi[0]]);
 g.open.click();g.find('캠퍼스 소문 수첩').click();
 assert.ok(g.find('✓ 현재 지도에서 수집 가능한 소문 완료 · 다른 지도 기록은 보존됩니다.'));
 g.w.avatar.position={x:0,z:0};
 const before=g.data.get(oldKey);g.find('근처 소문 듣기').click();
 assert.ok(g.find('이 근처의 소문은 모두 수집했어요. 다른 장소로 가 보세요.'));
 assert.equal(g.data.get(oldKey),before);
 g.dialog.close();g.aside.children.find(e=>e.textContent==='캠퍼스 소문 듣기').click();
 assert.deepEqual(JSON.parse(g.data.get(oldKey)),JSON.parse(before));
 assert.ok(g.aside.children.some(e=>e.textContent.includes('78계단 최종 보스')));
 const complete=setup({[oldKey]:JSON.stringify(['m1','m2','storm-wind'])},[],false,[]);
 complete.open.click();complete.find('캠퍼스 소문 수첩').click();
 assert.equal(complete.find('✓ 캠퍼스 소문 수집 완료'),undefined);
 console.log('Rumor exhaustion: no repeat in dex, legacy retell preserved, unmapped entries not granted');
}

// Stage rehearsal: existing discovery + NPC + targeted rumor + direct-port photo game.
// The targeted action checks distance, vehicle and stale card, and never grants new keys.
{
 const visits=['student'],talkKey='postech.npc.talk.v1',photoKey='postech.group.photo.best.v1';
 const map=[{id:'student',n:'학생회관',c:[100,0]},{id:'jigok',n:'지곡회관',c:[200,0]}];
 const g=setup({[oldKey]:'["m1"]'},visits,true,map);
 g.open.click();g.find('해맞이한마당 무대 리허설').click();
 assert.ok(g.find('생활 사전: 축준위, CHEERO, BLUE PEANUTS 3/3'));
 assert.ok(g.find('장소 발견 1/2 · 학생회관 / 지곡회관'));
 const stale=g.find('무대 이야기 듣기');stale.click();
 assert.ok(g.find('지곡회관 가까이에서 무대 이야기를 들을 수 있어요.'));
 assert.equal(g.data.get(oldKey),'["m1"]');
 g.find('사전으로').click();g.w.avatar.position={x:200,z:0};stale.click();
 assert.equal(g.data.get(oldKey),'["m1"]');
 g.find('해맞이한마당 무대 리허설').click();
 g.w.activeVehicle={};g.find('무대 이야기 듣기').click();
 assert.ok(g.find('차에서 내려 소문을 들어보세요.'));
 g.w.activeVehicle=null;g.find('무대 이야기 듣기').click();
 assert.deepEqual(JSON.parse(g.data.get(oldKey)),['m1','festival-stage']);
 assert.equal(g.find('무대 이야기 듣기').disabled,true);
 g.find('단체 사진 연습 열기').click();assert.equal(g.photoLaunches,1);
 visits.push('jigok');g.data.set(talkKey,'["club","club"]');g.data.set(photoKey,'300');
 g.open.click();const before=[...g.data.entries()];g.find('해맞이한마당 무대 리허설 ✓').click();
 assert.ok(g.find('✓ 무대 리허설 완료 · 공연 준비 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...g.data.entries()],before);
 g.data.set(photoKey,'301');g.find('사전으로').click();g.find('해맞이한마당 무대 리허설').click();
 assert.ok(g.find('단체 사진 최고 0/300점'));
 assert.ok(g.find('학교 공식 축제 안내').href.endsWith('festival.do'));
 console.log('Stage rehearsal: discovered facts, targeted rumor, stale guard, photo handoff, historical records and no new save keys passed');
}

// Encore uses the existing festival stamp and the same real-map fallback as activities.js.
// Old rehearsal completion is independent of the optional bonus; no new storage key.
{
 const visits=['student','jigok'],talk='postech.npc.talk.v1',photo='postech.group.photo.best.v1',act='postech.activities.v1';
 const map=[{id:'student',n:'학생회관',c:[100,0]},{id:'jigok',n:'지곡회관',c:[200,0]}];
 const g=setup({[oldKey]:'["festival-stage","legacy-id"]',[talk]:'["club"]',[photo]:'300'},visits,true,map);
 g.open.click();g.find('해맞이한마당 무대 리허설 ✓').click();
 assert.ok(g.find('✓ 무대 리허설 완료 · 공연 준비 배지 (기존 기록으로 판정)'));
 assert.ok(g.find('응원 활동 도장 0/1 · 응원 소문 0/1'));
 assert.equal(g.find('✓ 앵콜 완료 · 응원단 친구 배지 (기존 기록으로 판정)'),undefined);
 const stale=g.find('응원 소문 듣기');stale.click();assert.equal(g.data.get(oldKey),'["festival-stage","legacy-id"]');
 g.find('사전으로').click();g.w.avatar.position={x:200,z:0};stale.click();
 assert.equal(g.data.get(oldKey),'["festival-stage","legacy-id"]');
 g.find('해맞이한마당 무대 리허설 ✓').click();g.w.activeVehicle={};g.find('응원 소문 듣기').click();
 assert.equal(g.data.get(oldKey),'["festival-stage","legacy-id"]');
 g.w.activeVehicle=null;g.find('응원 소문 듣기').click();
 assert.deepEqual(JSON.parse(g.data.get(oldKey)),['festival-stage','legacy-id','m3']);
 assert.equal(g.find('응원 소문 듣기').disabled,true);
 g.data.set(act,'["sports","festival","legacy"]');
 g.find('사전으로').click();const before=[...g.data.entries()];g.find('해맞이한마당 무대 리허설 ✓').click();
 assert.ok(g.find('✓ 앵콜 완료 · 응원단 친구 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...g.data.entries()],before);
 g.data.set(act,'{"festival":true}');g.find('사전으로').click();g.find('해맞이한마당 무대 리허설 ✓').click();
 assert.ok(g.find('응원 활동 도장 0/1 · 응원 소문 1/1'));
 assert.ok(g.find('✓ 무대 리허설 완료 · 공연 준비 배지 (기존 기록으로 판정)'));
 const h=setup({[oldKey]:'["festival-stage"]'},[],false,[map[1]]);
 h.open.click();h.find('캠퍼스 소문 수첩').click();
 assert.ok(h.find('수집 1/16 · 현재 지도에서 남은 수집 1개'));assert.ok(h.find('미수집 · 지곡회관'));
 h.w.avatar.position={x:200,z:0};h.find('근처 소문 듣기').click();assert.ok(h.find('포뽕 충전'));
 const legacy=setup({[oldKey]:'["festival-stage"]'},[],false,[map[1],{id:'festival',n:'축제 장소',c:[400,0]}]);
 legacy.w.avatar.position={x:200,z:0};legacy.aside.children.find(e=>e.textContent==='캠퍼스 소문 듣기').click();
 assert.equal(legacy.data.get(oldKey),'["festival-stage"]');
 legacy.w.avatar.position={x:400,z:0};legacy.aside.children.find(e=>e.textContent==='캠퍼스 소문 듣기').click();
 assert.deepEqual(JSON.parse(legacy.data.get(oldKey)),['festival-stage','m3']);
 console.log('Festival encore: legacy badge, mapped rumor, proximity, stale card, existing activity stamp, no additional keys passed');
}


// Pond postcard reuses the actual rumor collector and existing activity/dialogue saves.
{
 const talk='postech.npc.talk.v1',act='postech.activities.v1',map=[{id:'pond',n:'지곡연못',c:[100,0]}];
 const p=setup({[oldKey]:'["legacy"]',[talk]:'["walker","walker"]'},['pond'],false,map);
 p.open.click();p.find('지곡연못에서 보내는 엽서').click();
 assert.ok(p.find('첫 장면: 지곡연못 생활 사전 1/1'));
 assert.ok(p.find('두 번째 장면: 지곡 산책 친구와 대화 1/1'));
 const stale=p.find('포항 바람 이야기 듣기');stale.click();assert.equal(p.data.get(oldKey),'["legacy"]');
 p.find('사전으로').click();p.w.avatar.position={x:100,z:0};stale.click();assert.equal(p.data.get(oldKey),'["legacy"]');
 p.find('지곡연못에서 보내는 엽서').click();p.w.activeVehicle={};p.find('포항 바람 이야기 듣기').click();assert.equal(p.data.get(oldKey),'["legacy"]');
 p.w.activeVehicle=null;p.find('포항 바람 이야기 듣기').click();
 assert.deepEqual(JSON.parse(p.data.get(oldKey)),['legacy','m5']);assert.equal(p.find('포항 바람 이야기 듣기').disabled,true);
 assert.equal(p.find('✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)'),undefined);
 p.data.set(act,'["pond","legacy"]');p.find('사전으로').click();const before=[...p.data.entries()];
 p.find('지곡연못에서 보내는 엽서 ✓').click();assert.ok(p.find('✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...p.data.entries()],before);
 const restored=setup(Object.fromEntries(before),[],false,[]);restored.open.click();restored.find('지곡연못에서 보내는 엽서 ✓').click();
 assert.ok(restored.find('✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)'));
 assert.equal(restored.find('포항 바람 이야기 듣기').disabled,true);
 restored.data.set(talk,'{"walker":true}');restored.find('사전으로').click();restored.find('지곡연못에서 보내는 엽서').click();
 assert.ok(restored.find('두 번째 장면: 지곡 산책 친구와 대화 0/1'));
 console.log('Pond postcard: proximity, stale action, driving guard, legacy activity, restored records and no new save keys passed');
}

{
 const act='postech.activities.v1',talk='postech.npc.talk.v1',map=[{id:'pond',n:'지곡연못',c:[100,0]}];
 const p=setup({[oldKey]:'["m5"]',[talk]:'["walker"]',[act]:'["legacy"]'},['pond'],false,map,[],true);
 p.open.click();p.find('지곡연못에서 보내는 엽서').click();
 const walk=p.find('연못 산책 기록 남기기');assert.ok(walk);
 walk.click();assert.equal(p.data.get(act),'["legacy"]');
 p.find('사전으로').click();p.w.avatar.position={x:100,z:0};walk.click();
 assert.equal(p.data.get(act),'["legacy"]');
 p.find('지곡연못에서 보내는 엽서').click();
 const current=p.find('연못 산책 기록 남기기');
 p.w.activeVehicle={};current.click();p.w.activeVehicle=null;
 for(let i=0;i<4;i++)current.click();
 assert.equal(p.data.get(act),'["legacy"]');
 p.data.set(act,'["legacy","sports"]');current.click();
 assert.deepEqual(JSON.parse(p.data.get(act)),['legacy','sports','pond']);
 assert.ok(p.find('✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)'));
 assert.equal(p.find('연못 산책 기록 남기기').disabled,true);
 current.click();assert.deepEqual(JSON.parse(p.data.get(act)),['legacy','sports','pond']);
 p.dialog.close();p.open.click();p.find('지곡연못에서 보내는 엽서 ✓').click();
 assert.ok(p.find('✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)'));
 console.log('Postcard: actual activity, stale card, proximity, vehicle, save merge, badge refresh passed');
}

 // Exhibition quest uses real discovery, saved NPC dialogue and existing photo opener.
 {
 const talk='postech.npc.talk.v1',photo='postech.group.photo.best.v1';
 const g=setup({[talk]:'["club"]',[photo]:'239'},['student'],true);
 g.open.click();g.find('전시분과 추억 액자').click();
 assert.ok(g.find('학생회관 생활 사전: 연합전시, 게르브와, 빛노을, 참글 4/4'));
 assert.ok(g.find('동아리 홍보왕과 대화 1/1 · 학생회관 주변'));
 assert.ok(g.find('단체 사진 연습 최고 239/240점 · 가상 친구들의 사진을 완성해요.'));
 const stale=g.find('단체 사진 연습 열기');g.find('사전으로').click();stale.click();assert.equal(g.photoLaunches,0);
 g.find('전시분과 추억 액자').click();g.find('단체 사진 연습 열기').click();assert.equal(g.photoLaunches,1);
 g.data.set(photo,'240');g.open.click();const before=[...g.data.entries()];
 g.find('전시분과 추억 액자 ✓').click();assert.ok(g.find('✓ 전시 준비 완료 · 추억 액자 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...g.data.entries()],before);
 const restored=setup(Object.fromEntries(before),[],false,[]);
 restored.open.click();restored.find('전시분과 추억 액자 ✓').click();
 assert.ok(restored.find('✓ 전시 준비 완료 · 추억 액자 배지 (기존 기록으로 판정)'));
 restored.data.set(photo,'301');restored.find('사전으로').click();restored.find('전시분과 추억 액자').click();
 assert.ok(restored.find('단체 사진 연습 최고 0/240점 · 가상 친구들의 사진을 완성해요.'));
 restored.data.set(photo,'300');restored.data.set(talk,'{"club":true}');restored.find('사전으로').click();restored.find('전시분과 추억 액자').click();
 assert.ok(restored.find('동아리 홍보왕과 대화 0/1 · 학생회관 주변'));
 console.log('Exhibition: new discoveries, NPC save, real opener handoff, stale card, thresholds, restored records, no new keys passed');
 }

 // Sports exchange: fresh student-only discovery, existing activity openers and legacy save restoration.
 {
 const talk='postech.npc.talk.v1',recruit='postech.club.recruit.best.v1',relay='postech.relay.best.v1';
 const map=[{id:'student',n:'학생회관',c:[100,0]}];
 const g=setup({[talk]:'["club"]',[recruit]:'90',[relay]:'48.01'},[],true,map);
 g.w.avatar.position={x:100,z:0};g.open.click();g.find('체육 동아리 교류 취재').click();
 assert.ok(g.find('생활 사전: TACHYONS, POBBA, PASSING 3/3 · 학생회관 또는 각 체육시설에서 발견'));
 assert.ok(g.find('가상 동아리 홍보왕과 대화 1/1'));
 assert.ok(g.find('계주 48초 이내 기록 0/1'));
 const staleHoop=g.find('농구 교류 추가 취재');staleHoop.click();
 assert.ok(g.find('농구 슛 최고 0/5 · 목표 3골'));
 assert.ok(g.find('함께하는 포카전 배지 0/1 · POBBA 생활 사전 1/1'));
 g.find('체육 동아리 취재로').click();g.find('사전으로').click();staleHoop.click();
 assert.ok(g.find('체육 동아리 교류 취재'));assert.equal(g.find('농구 슛 연습 열기'),undefined);
 g.find('체육 동아리 교류 취재').click();
 const stale=g.find('리크루팅 연습 열기');g.find('사전으로').click();stale.click();assert.equal(g.launches,0);
 g.find('체육 동아리 교류 취재').click();g.find('리크루팅 연습 열기').click();assert.equal(g.launches,1);assert.equal(g.dialog.open,false);
 g.open.click();g.find('체육 동아리 교류 취재').click();g.find('계주 연습 열기').click();assert.equal(g.relayLaunches,1);assert.equal(g.dialog.open,false);
 g.data.set(relay,'48');g.open.click();const saved=[...g.data.entries()];g.find('체육 동아리 교류 취재 ✓').click();
 assert.ok(g.find('✓ 체육 동아리 교류 완료 · 스포츠 교류 배지'));assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find('체육 동아리 교류 취재 ✓').click();
 assert.ok(restored.find('✓ 체육 동아리 교류 완료 · 스포츠 교류 배지'));
 assert.equal(restored.find('계주 연습 열기'),undefined);assert.deepEqual([...restored.data.entries()],saved);
 console.log('Sports exchange: student-only discovery, native openers, stale controls, legacy badge and no save mutation passed');
 }

 // Academic showcase: new discovery, GPU handoff, stale controls, restored legacy records.
 {
 const talk='postech.npc.talk.v1',gpu='postech.research.gpu.queue.best.v1';
 const map=[{id:'student',n:'학생회관',c:[100,0]}];
 const g=setup({[talk]:'["club"]',[gpu]:'39'},[],true,map);
 g.w.avatar.position={x:100,z:0};g.open.click();g.find('학술 동아리 아이디어 발표회').click();
 assert.ok(g.find('생활 사전: POWER-ON, PoApper, MSSA 3/3 · 학생회관에서 발견'));
 assert.ok(g.find('가상 동아리 홍보왕과 대화 1/1'));
 assert.ok(g.find('GPU 줄서기 최고 39/40점'));
 const stale=g.find('GPU 줄서기 연습 열기');g.find('사전으로').click();stale.click();assert.equal(g.gpuLaunches,0);
 g.find('학술 동아리 아이디어 발표회').click();g.find('GPU 줄서기 연습 열기').click();assert.equal(g.gpuLaunches,1);assert.equal(g.dialog.open,false);
 g.data.set(gpu,'40');g.open.click();const saved=[...g.data.entries()];g.find('학술 동아리 아이디어 발표회 ✓').click();
 assert.ok(g.find('✓ 발표 준비 완료 · 학술 교류 배지 (기존 기록으로 판정)'));assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find('학술 동아리 아이디어 발표회 ✓').click();
 assert.ok(restored.find('✓ 발표 준비 완료 · 학술 교류 배지 (기존 기록으로 판정)'));
 assert.equal(restored.find('GPU 줄서기 연습 열기'),undefined);
 restored.data.set(gpu,'289');restored.find('사전으로').click();restored.find('학술 동아리 아이디어 발표회').click();
 assert.ok(restored.find('GPU 줄서기 최고 0/40점'));
 restored.data.set(gpu,'40');restored.data.set(talk,'{"club":true}');restored.find('사전으로').click();restored.find('학술 동아리 아이디어 발표회').click();
 assert.ok(restored.find('가상 동아리 홍보왕과 대화 0/1'));
 console.log('Academic showcase discovery, legacy scores, stale action and native dialog handoff passed');
 }

 // Institute tour: discovery, existing score handoffs, no new saves.
 {
 const talk='postech.npc.talk.v1',gpu='postech.research.gpu.queue.best.v1',fit='postech.research.fit.best.v1';
 const map=[{id:'library',n:'학술정보관',c:[100,0]}];
 const g=setup({[talk]:'["researcher"]',[gpu]:'40',[fit]:'299'},[],true,map);
 g.w.avatar.position={x:100,z:0};g.open.click();g.find('융합 연구기관 탐방').click();
 assert.ok(g.find('생활 사전: 나노융합기술원, 인공지능연구원 2/2 · 연구동 또는 학술정보관에서 발견'));
 assert.ok(g.find('가상 연구원과 대화 1/1'));assert.ok(g.find('추세선 긋기 최고 299/300점'));
 const stale=g.find('추세선 긋기 연습 열기');g.find('사전으로').click();stale.click();assert.equal(g.fitLaunches,0);
 g.find('융합 연구기관 탐방').click();g.find('추세선 긋기 연습 열기').click();assert.equal(g.fitLaunches,1);assert.equal(g.dialog.open,false);
 g.open.click();g.find('융합 연구기관 탐방').click();g.find('GPU 줄서기 연습 열기').click();assert.equal(g.gpuLaunches,1);
 g.data.set(fit,'300');g.open.click();const saved=[...g.data.entries()];
 g.find('융합 연구기관 탐방 ✓').click();assert.ok(g.find('✓ 융합 연구 탐방 완료 · 융합 연구 배지 (기존 기록으로 판정)'));
 assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find('융합 연구기관 탐방 ✓').click();
 assert.ok(restored.find('✓ 융합 연구 탐방 완료 · 융합 연구 배지 (기존 기록으로 판정)'));assert.deepEqual([...restored.data.entries()],saved);
 for(const [k,bad] of [[fit,'401'],[gpu,'289'],[talk,'{"researcher":true}']]){
  restored.data.set(k,bad);restored.find('사전으로').click();assert.ok(restored.find('융합 연구기관 탐방'));restored.data.set(k,g.data.get(k));restored.dialog.close();restored.open.click();restored.find('융합 연구기관 탐방 ✓').click();
 }
 console.log('Institute tour: discoveries, both native openers, stale control, bounded scores, NPC record and save restoration passed');
 }

// Direct Gwanak matching port: unique targets even with repeated RNG values,
// correct and incorrect selections, penalty freeze, clock completion and score bounds.
{
 const g=setup(),P={};vm.runInNewContext(code,{PRPG:P});
 for(const rng of [()=>0,()=>.5,()=>.999999,Math.random]){
  const game=P.createHobbyMatchGame(rng);game.start();
  for(let round=0;round<20;round++){
   const s=game.state;
   assert.equal(s.boxes.length,20);
   assert.equal(s.boxes.filter(p=>p.room===s.task.room&&p.code===s.task.code).length,1);
   const wrong=(s.ti+1)%20;
   game.tap(12+(wrong%4+.5)*84,112+(Math.floor(wrong/4)+.5)*58);
   assert.equal(s.wrong,round+1);assert.equal(s.n,round);
   game.tap(12+(s.ti%4+.5)*84,112+(Math.floor(s.ti/4)+.5)*58);assert.equal(s.n,round);
   game.step(.61);
   game.tap(12+(s.ti%4+.5)*84,112+(Math.floor(s.ti/4)+.5)*58);assert.equal(s.n,round+1);
  }
  game.step(40);assert.equal(game.state.over,true);
  const n=game.state.n;game.tap(20,130);assert.equal(game.state.n,n);
 }
 assert.equal(P.hobbyMatchRecord(12,3),12);assert.equal(P.hobbyMatchRecord(12,161),12);
 assert.equal(P.hobbyMatchRecord("90",5),5);
 const locked=setup();locked.open.click();locked.find("취미분과 취재").click();
 assert.equal(locked.find("보드게임 조각 맞추기").disabled,true);
 const ready=setup({[key]:'{"w":["hobby-bgm","hobby-mania","starlovers"]}',"postech.npc.talk.v1":'["club"]',"postech.lexicon.hobby.best.v1":"3","postech.lexicon.hobby.match.best.v1":"12"});
 ready.open.click();ready.find("취미분과 취재 ✓").click();
 assert.ok(ready.find("후속 창작 활동 · 조각 맞추기 최고 12개"));
 const launch=ready.find("보드게임 조각 맞추기");assert.equal(launch.disabled,false);
 ready.find("사전으로").click();launch.click();assert.equal(ready.find("40초 도전 시작"),undefined);
 ready.find("취미분과 취재 ✓").click();ready.find("보드게임 조각 맞추기").click();assert.ok(ready.find("40초 도전 시작"));
 ready.find("취향 지도로").click();assert.ok(ready.find("✓ 취미분과 취재 완료 · 취향 지도 배지"));
 assert.equal(ready.data.get("postech.lexicon.hobby.match.best.v1"),"12");
 console.log("Hobby match: donor mechanics, unique targets, freeze, bounds, unlock and stale control passed");
}

 // Hidden tabs can suspend RAF entirely: the first visible frame must not charge elapsed hidden time.
 {
  const ready=setup({[key]:'{"w":["hobby-bgm","hobby-mania","starlovers"]}',"postech.npc.talk.v1":'["club"]',"postech.lexicon.hobby.best.v1":"3"});
  const factory=ready.PRPG.createHobbyMatchGame;let game;
  ready.PRPG.createHobbyMatchGame=()=>game=factory(()=>.5);
  ready.open.click();ready.find("취미분과 취재 ✓").click();ready.find("보드게임 조각 맞추기").click();ready.find("40초 도전 시작").click();
  const tick=t=>{assert.equal(ready.frames.length,1);ready.frames.shift()(t);};
  tick(0);tick(100);assert.equal(game.state.clock,.1);
  ready.setHidden(true);ready.setHidden(false); // deliberately no RAF during the hidden interval
  tick(10000);assert.equal(game.state.clock,.1);
  tick(10100);assert.equal(game.state.clock,.2);
  ready.setHidden(true);tick(12000);assert.equal(game.state.clock,.2);
  ready.setHidden(false);tick(20000);assert.equal(game.state.clock,.2);
  ready.find("취향 지도로").click();tick(20100);assert.equal(ready.frames.length,0);
  assert.equal(ready.data.has("postech.lexicon.hobby.match.best.v1"),false);
  console.log("Hobby match: visibility transitions and stale RAF ownership passed");
 }

 // Star observation adapter: use original umbrella core without altering its records.
 {
  const starKey="postech.lexicon.hobby.star.best.v1",umbrellaKey="postech.umbrella.best.v1";
  const values={[key]:'{"w":["hobby-bgm","hobby-mania","starlovers"]}',"postech.npc.talk.v1":'["club"]',"postech.lexicon.hobby.best.v1":"3",[umbrellaKey]:"390"};
  const locked=setup({},[],false,poi,[],true);
  locked.open.click();locked.find("취미분과 취재").click();assert.equal(locked.find("별사랑 관측 카드").disabled,true);
  const ready=setup(values,[],false,poi,[],true);
  let seed=42,game,now=0;
  const factory=ready.PRPG.createUmbrellaGame;
  ready.PRPG.createUmbrellaGame=()=>game=factory(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  const tick=(dt=250)=>{now+=dt;assert.equal(ready.frames.length,1);ready.frames.shift()(now);};
  const until=pred=>{for(let i=0;i<300&&!pred();i++)tick();assert.ok(pred());};
  ready.open.click();ready.find("취미분과 취재 ✓").click();ready.find("별사랑 관측 카드").click();ready.find("관측 연습 시작").click();
  until(()=>game.state.ph==="find");
  const rt=game.state.rt;ready.setHidden(true);ready.setHidden(false);tick(10000);assert.equal(game.state.rt,rt);
  const grid=()=>ready.root.children.find(e=>e.attrs["aria-label"]==="가상 관측 카드 선택");
  const right=()=>game.state.list.findIndex(u=>u.c===game.state.me.c&&u.p===game.state.me.p&&u.h===game.state.me.h);
  const stale=grid().children[(right()+1)%game.state.list.length];
  grid().children[right()].click();until(()=>game.state.round===1&&game.state.ph==="find");
  const before=game.state.rt;stale.click();assert.equal(game.state.rt,before);
  for(let i=1;i<4;i++){until(()=>game.state.ph==="find");grid().children[right()].click();until(()=>game.state.over||game.state.ph==="show");}
  assert.equal(game.state.over,true);assert.equal(ready.frames.length,0);assert.ok(Number(ready.data.get(starKey))>=380);
  assert.equal(ready.data.get(umbrellaKey),"390");ready.find("취향 지도로").click();
  assert.ok(ready.find("별사랑 관측 카드 최고 "+ready.data.get(starKey)+"/400점 · 별빛 기록 도장"));
  const restored=setup(Object.fromEntries(ready.data),[],false,poi,[],true);restored.open.click();restored.find("취미분과 취재 ✓").click();
  assert.ok(restored.find("별사랑 관측 카드 최고 "+ready.data.get(starKey)+"/400점 · 별빛 기록 도장"));
  const saved=ready.data.get(starKey);ready.find("별사랑 관측 카드").click();ready.find("관측 연습 시작").click();ready.find("취향 지도로").click();tick();assert.equal(ready.frames.length,0);assert.equal(ready.data.get(starKey),saved);
  console.log("Star observation: donor rounds, unlock, hidden gap, stale controls, score and save isolation passed");
 }


 // MANIA storyboard: donor rules, completed-only saves, stale controls and visibility.
 {
  const P={};vm.runInNewContext(code,{PRPG:P});
  for(const rng of [()=>0,()=>.5,()=>.999999,Math.random]){
   const game=P.createHobbyStoryboardGame(rng);game.start();
   assert.equal(game.state.ans.length,12);assert.ok(game.state.ans.includes(-1));
   for(let row=0;row<12;row++){
    const k=game.state.ans[row];
    if(k<0)game.key("0",true);else game.tap(200+(k+.5)*28,86+(row+.5)*27);
   }
   assert.equal(game.state.over,true);assert.equal(game.state.score,12);
   game.start();const expected=game.state.ans.filter(k=>k<0).length;game.step(40);
   assert.equal(game.state.score,expected);assert.equal(game.state.over,true);
  }
  assert.equal(P.hobbyStoryboardRecord(12,13),12);assert.equal(P.hobbyStoryboardRecord("12",4),4);
  const mania="postech.lexicon.hobby.storyboard.best.v1",star="postech.lexicon.hobby.star.best.v1",match="postech.lexicon.hobby.match.best.v1";
  const locked=setup();locked.open.click();locked.find("취미분과 취재").click();assert.equal(locked.find("MANIA 콘티 편집").disabled,true);
  const g=setup({[key]:'{"w":["hobby-bgm","hobby-mania","starlovers"]}',"postech.npc.talk.v1":'["club"]',"postech.lexicon.hobby.best.v1":"3",[star]:"390",[match]:"12"});
  let game;const factory=g.PRPG.createHobbyStoryboardGame;
  g.PRPG.createHobbyStoryboardGame=()=>game=factory(()=>.5);
  g.open.click();g.find("취미분과 취재 ✓").click();const launch=g.find("MANIA 콘티 편집");assert.equal(launch.disabled,false);
  g.find("사전으로").click();launch.click();assert.equal(g.find("40초 콘티 편집 시작"),undefined);
  g.find("취미분과 취재 ✓").click();g.find("MANIA 콘티 편집").click();g.find("40초 콘티 편집 시작").click();
  const tick=t=>{assert.equal(g.frames.length,1);g.frames.shift()(t);};
  tick(0);tick(100);assert.equal(game.state.clock,.1);
  g.setHidden(true);g.setHidden(false);tick(10000);assert.equal(game.state.clock,.1);
  const labels=["전경","인물","표정","동작","효과"];
  const first=g.find(labels[game.state.ans[0]]);first.click();first.click();assert.equal(game.state.row,1);
  while(!game.state.over){const k=game.state.ans[game.state.row];g.find(k<0?"건너뛰기":labels[k]).click();}
  assert.equal(g.data.get(mania),"12");assert.equal(g.data.get(star),"390");assert.equal(g.data.get(match),"12");
  tick(10100);assert.equal(g.frames.length,0);
  g.find("취향 지도로").click();assert.ok(g.find("MANIA 콘티 편집 최고 12/12컷 · 콘티 완성 도장"));
  const restored=setup(Object.fromEntries(g.data));restored.open.click();restored.find("취미분과 취재 ✓").click();assert.ok(restored.find("MANIA 콘티 편집 최고 12/12컷 · 콘티 완성 도장"));
  restored.find("MANIA 콘티 편집").click();restored.find("40초 콘티 편집 시작").click();restored.find("취향 지도로").click();restored.frames.shift()(0);assert.equal(restored.frames.length,0);assert.equal(restored.data.get(mania),"12");
  console.log("MANIA storyboard: donor rules, unlock, stale row, visibility, completion and independent records passed");
 }

 // Combined festival/hobby assignment: existing records only, no invented membership or rewards.
 {
  const P={};vm.runInNewContext(code,{PRPG:P});
  const progress=P.festivalHobbyTourProgress;
  assert.equal(progress(true,true,5,380,12).complete,true);
  for(const args of [[false,true,5,380,12],[true,false,5,380,12],[true,true,4,380,12],[true,true,5,379,12],[true,true,5,380,11],[true,true,161,380,12],[true,true,5,401,12],[true,true,5,380,13],[true,true,"5",380,12],[1,true,5,380,12]])assert.equal(progress(...args).complete,false);
  const match="postech.lexicon.hobby.match.best.v1",star="postech.lexicon.hobby.star.best.v1",story="postech.lexicon.hobby.storyboard.best.v1",snack="postech.festival.snack.best.v1";
  const values={[key]:JSON.stringify({w:["hobby-bgm","hobby-mania","starlovers","spring","chukjun","bluepeanuts"]}),"postech.npc.talk.v1":'["club"]',"postech.lexicon.hobby.best.v1":"3",[match]:"5",[star]:"380",[story]:"12",[snack]:"249"};
  const g=setup(values,[],true,[],[],true);
  g.open.click();g.find("해맞이 취미 체험 순례").click();
  assert.ok(g.find("취향 지도 배지 1/1 · 봄 축제 취재 배지 0/1"));
  assert.ok(g.find("BGM 조각 5/5개 · 별사랑 관측 380/380점 · MANIA 콘티 12/12컷"));
  const stale=g.find("봄 축제 취재 열기");g.find("취향 지도 열기").click();stale.click();
  assert.ok(g.find("취미분과 취재 · 취향 지도"));g.find("사전으로").click();
  g.find("해맞이 취미 체험 순례").click();g.find("봄 축제 취재 열기").click();
  assert.ok(g.find("해맞이한마당 부스 취재 의뢰"));g.find("간식 부스 연습 열기").click();assert.equal(g.snackLaunches,1);
  g.data.set(snack,"250");g.open.click();const saved=[...g.data.entries()];
  g.find("해맞이 취미 체험 순례 ✓").click();assert.ok(g.find("✓ 취미 체험 순례 완료 · 축제 탐험가 배지 (기존 기록으로 판정)"));
  assert.deepEqual([...g.data.entries()],saved);
  const restored=setup(Object.fromEntries(saved),[],false,[],[],true);restored.open.click();
  restored.find("해맞이 취미 체험 순례 ✓").click();assert.deepEqual([...restored.data.entries()],saved);
  restored.data.set(star,"401");restored.find("사전으로").click();restored.find("해맞이 취미 체험 순례").click();
  assert.ok(restored.find("BGM 조각 5/5개 · 별사랑 관측 0/380점 · MANIA 콘티 12/12컷"));
  console.log("Festival hobby tour: existing badges, five thresholds, native activity handoff, stale control and no new save passed");
 }

// Combined Science War field tour: no new keys; clean spectator evidence cannot be inferred from best score.
{
 const P={};vm.runInNewContext(code,{PRPG:P});
 const words=['pokawar','pokajun','cheero'],talks=['runner'],progress=P.scienceWarExchangeProgress;
 assert.equal(progress(words,talks,5,5,8,true).complete,true);
 for(const args of [[words.slice(1),talks,5,5,8,true],[words,[],5,5,8,true],[words,talks,4,5,8,true],[words,talks,5,4,8,true],[words,talks,5,5,7,true],[words,talks,5,5,8,false],[words,talks,5,5,8,'true'],[words,talks,6,5,8,true],[words,talks,5,5,101,true]])assert.equal(progress(...args).complete,false);
 const clean='postech.spectator.clean.v1',values={[key]:JSON.stringify({w:words}),'postech.npc.talk.v1':JSON.stringify(talks),'postech.sciencewar.best.v1':'5','postech.penalty.best.v1':'5','postech.spectator.best.v1':'8',[clean]:'false'};
 const g=setup(values,[],true,[]);g.open.click();g.find('포카전 교류 취재 순례').click();
 assert.ok(g.find('과학과 체육 취재 배지 1/1 · 배려하는 응원단 배지 0/1'));
 const stale=g.find('응원석 취재 열기');g.find('과학과 체육 취재 열기').click();stale.click();assert.ok(g.find('과학퀴즈 최고 5/5'));
 g.find('사전으로').click();g.find('포카전 교류 취재 순례').click();g.find('응원석 취재 열기').click();assert.ok(g.find('예약석 실수 없는 완료 도장 0/1 · 기존 최고 점수만으로는 도장을 판정할 수 없습니다.'));
 g.data.set(clean,'true');g.find('사전으로').click();const saved=[...g.data.entries()];g.find('포카전 교류 취재 순례 ✓').click();assert.ok(g.find('✓ 교류 취재 순례 완료 · 함께하는 포카전 배지 (기존 기록으로 판정)'));assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find('포카전 교류 취재 순례 ✓').click();assert.deepEqual([...restored.data.entries()],saved);
 console.log('Science War exchange tour: existing records, strict clean badge, stale controls and reload passed');
}

 // Optional hoop extension preserves the original exchange award and opens the existing activity.
 {
 const P={};vm.runInNewContext(code,{PRPG:P});
 const p=P.hoopExchangeProgress,words=['pokawar','pokajun','cheero','sport-pobba'];
 assert.equal(p(true,words,3).complete,true);
 for(const score of [null,0,2,2.5,6,'5',true,NaN,Infinity])assert.equal(p(true,words,score).complete,false);
 assert.equal(p(false,words,5).complete,false);assert.equal(p('true',words,5).complete,false);
 assert.equal(p(true,words.slice(0,3),5).complete,false);
 const hoopKey='postech.hoop.best.v1',values={[key]:JSON.stringify({w:words}),'postech.npc.talk.v1':'["runner"]','postech.sciencewar.best.v1':'5','postech.penalty.best.v1':'5','postech.spectator.best.v1':'8','postech.spectator.clean.v1':'true'};
 const g=setup(values,[],true,[]);g.open.click();g.find('포카전 교류 취재 순례 ✓').click();
 assert.ok(g.find('✓ 교류 취재 순례 완료 · 함께하는 포카전 배지 (기존 기록으로 판정)'));
 g.find('농구 교류 추가 취재').click();assert.ok(g.find('농구 슛 최고 0/5 · 목표 3골'));
 const stale=g.find('농구 슛 연습 열기');g.find('교류 순례로').click();stale.click();assert.equal(g.dialog.open,true);assert.equal(g.warLaunches.length,0);
 g.find('농구 교류 추가 취재').click();g.find('농구 슛 연습 열기').click();
 assert.equal(g.dialog.open,false);assert.deepEqual(g.warLaunches,['hoop-open']);
 g.data.set(hoopKey,'3');g.open.click();const saved=[...g.data.entries()];
 g.find('포카전 교류 취재 순례 ✓').click();g.find('농구 교류 추가 취재 ✓').click();
 assert.ok(g.find('✓ 농구 교류 추가 취재 완료 · 코트 교류 배지 (기존 기록으로 판정)'));assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find('포카전 교류 취재 순례 ✓').click();restored.find('농구 교류 추가 취재 ✓').click();assert.equal(restored.find('농구 슛 연습 열기'),undefined);assert.deepEqual([...restored.data.entries()],saved);
 restored.data.set(hoopKey,'malformed');restored.find('교류 순례로').click();restored.find('농구 교류 추가 취재').click();assert.ok(restored.find('농구 슛 최고 0/5 · 목표 3골'));
 console.log('Optional hoop exchange: old award, handoff, stale opener, reload and no new saves passed');
 }

 // Fictional lostball story: reuse actual location rumor and sports activity; no new save key.
 {
 const map=[{id:"sports",n:"대운동장",c:[0,0]},{id:"student",n:"학생회관",c:[100,0]}];
 const talk="postech.npc.talk.v1",act="postech.activities.v1",rumor="tachyons-old-ball";
 const g=setup({[oldKey]:'["legacy"]',[act]:'["legacy"]'},[],false,map,[],true);
 g.open.click();g.find("타키온스의 낡은 야구공").click();
 g.find("낡은 야구공 단서 듣기").click();assert.equal(g.data.get(oldKey),'["legacy"]');
 const stale=g.find("낡은 야구공 단서 듣기");g.find("사전으로").click();
 g.w.avatar.position={x:0,z:0};stale.click();assert.equal(g.data.get(oldKey),'["legacy"]');
 g.dialog.close();g.open.click();g.find("타키온스의 낡은 야구공").click();
 assert.ok(g.find("첫 장면: TACHYONS 생활 사전 1/1"));
 g.w.activeVehicle={};g.find("낡은 야구공 단서 듣기").click();assert.equal(g.data.get(oldKey),'["legacy"]');
 g.w.activeVehicle=null;g.find("낡은 야구공 단서 듣기").click();assert.deepEqual(JSON.parse(g.data.get(oldKey)),["legacy",rumor]);
 assert.equal(g.find("낡은 야구공 단서 듣기").disabled,true);
 g.w.avatar.position={x:100,z:0};g.find("단합대회 응원 박수").click();assert.equal(g.data.get(act),'["legacy"]');
 g.w.avatar.position={x:0,z:0};for(let i=0;i<5;i++)g.find("단합대회 응원 박수").click();
 assert.deepEqual(JSON.parse(g.data.get(act)),["legacy","sports"]);
 assert.equal(g.find("✓ 야구공 이야기 완료 · 추억의 야구공 배지 (기존 기록으로 판정)"),undefined);
 g.data.set(talk,'["club"]');g.find("사전으로").click();const saved=[...g.data.entries()];
 g.find("타키온스의 낡은 야구공 ✓").click();
 assert.ok(g.find("✓ 야구공 이야기 완료 · 추억의 야구공 배지 (기존 기록으로 판정)"));assert.deepEqual([...g.data.entries()],saved);
 const restored=setup(Object.fromEntries(saved),[],false,[]);restored.open.click();restored.find("타키온스의 낡은 야구공 ✓").click();
 assert.ok(restored.find("✓ 야구공 이야기 완료 · 추억의 야구공 배지 (기존 기록으로 판정)"));
 assert.equal(restored.find("낡은 야구공 단서 듣기").disabled,true);
 assert.deepEqual([...restored.data.entries()],saved);
 const p=g.PRPG.baseballStoryProgress;
 for(let mask=0;mask<16;mask++)assert.equal(p(mask&1?["sport-tachyons"]:[],mask&2?["club"]:[],mask&4?[rumor]:[],mask&8?["sports"]:[]).complete,mask===15);
 assert.equal(p("sport-tachyons",["club"],[rumor],["sports"]).complete,false);
 console.log("Baseball story: actual rumor/activity, proximity, stale and vehicle guards, historical reload, no extra save keys passed");
 }
