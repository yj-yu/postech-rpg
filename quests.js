/* Exploration quests: derive progress from existing visit IDs; never rewrite visit saves. */
PRPG.QUESTS=[
  {
    "id": "firstday",
    "name": "새내기의 첫날",
    "places": [
      "admin",
      "student",
      "library"
    ],
    "reward": 30,
    "story": "캠퍼스의 세 거점을 알아보자."
  },
  {
    "id": "romance",
    "name": "포항의 오후",
    "places": [
      "pond",
      "cabin",
      "clock",
      "fountain"
    ],
    "reward": 40,
    "story": "친구와 다시 걷고 싶은 장소를 찾아보자."
  },
  {
    "id": "engineering",
    "name": "공학도의 하루",
    "places": [
      "eng2",
      "eng3",
      "eng4",
      "eng5",
      "research"
    ],
    "reward": 50,
    "story": "공학관과 연구동을 둘러보자."
  },
  {
    "id": "sports",
    "name": "우리 학과 파이팅",
    "places": [
      "sports",
      "gym",
      "tennis",
      "festival"
    ],
    "reward": 40,
    "story": "체육대회와 축제의 무대를 찾아보자."
  },
  {
    "id": "home",
    "name": "기숙사로 돌아가는 길",
    "places": [
      "rc",
      "dorm",
      "jigok"
    ],
    "reward": 30,
    "story": "학생생활에 필요한 장소를 익히자."
  },
  {
    "id": "landmarks",
    "name": "캠퍼스 추억 수첩",
    "places": [
      "stairs",
      "nobel",
      "international"
    ],
    "reward": 30,
    "story": "캠퍼스 명소를 방문해 보자."
  }
];
PRPG.questProgress=function(visited,quests=PRPG.QUESTS){return quests.map(q=>{const count=q.places.filter(id=>visited.has(id)).length;return {...q,count,complete:count===q.places.length}})};
// Real-map routes use only named landmarks already matched by the map builder.
// Do not modify original quest IDs, saved visit IDs, or award a legacy quest
// merely because a missing destination was removed from the map.
PRPG.REAL_MAP_QUESTS=[
 {id:"jigok-evening",name:"지곡의 저녁",places:["pond","cabin","jigok"],reward:30,story:"연못에서 통집을 지나 지곡회관까지 산책하자."},
 {id:"rc-homecoming",name:"새내기의 귀갓길",places:["stairs","jigok","rc"],reward:30,story:"78계단과 지곡회관을 거쳐 기숙대학으로 돌아가자."},
 {id:"campus-exchange",name:"캠퍼스 교류 산책",places:["student","library","international"],reward:30,story:"학생회관, 학술정보관, 국제관을 둘러보자."},
 // Official 2026 Science War schedule: football at the stadium, basketball at the gym, hacking at the library.
 // Fictional spectator walk using existing mapped POI IDs; not the actual event route or an entry permit.
 {id:"science-war-venues",name:"포카전 응원길",places:["sports","gym","library"],reward:30,story:"창작 탐방 · 2026 포카전의 축구, 농구, 해킹 개최 시설을 모티브로 한 세 장소를 발견하자. 실제 행사 참가나 시설 출입 기록은 아니다.",source:"https://pokawar.postech.ac.kr/pokawar/index.do",wiki:"https://d.namu.moe/w/포카전"}
];
PRPG.questPlaceNames={festival:"해맞이한마당",sports:"체육대회",dorm:"생활관",clock:"시계탑",gym:"체육관",tennis:"테니스장",fountain:"중앙분수대",pond:"지곡연못",cabin:"통나무집",student:"학생회관",library:"박태준학술정보관",jigok:"지곡회관",rc:"생활관 21동 (RC)",stairs:"78계단",international:"포스코국제관",admin:"대학본부",nobel:"노벨동산",eng2:"제2공학관",eng3:"제3공학관",eng4:"제4공학관",eng5:"제5공학관",research:"지곡연구동"};
PRPG.worldQuestProgress=function(w,visited){
 const D=w.D,available=new Set((D.poi||[]).filter(p=>typeof p.id==="string"&&Array.isArray(p.c)&&p.c.length===2&&p.c.every(Number.isFinite)).map(p=>p.id));
 const catalog=D.prototype?PRPG.QUESTS:[...PRPG.QUESTS,...PRPG.REAL_MAP_QUESTS];
 return PRPG.questProgress(visited,catalog).map(q=>{
  const missing=q.places.filter(id=>!available.has(id)&&!visited.has(id));
  return {...q,missing,blocked:missing.length>0};
 });
};
PRPG.initQuestBook=function(w,getVisited){
 const root=document.getElementById("quest-list"),summary=document.getElementById("quest-summary"),button=document.getElementById("quest-open"),dialog=document.getElementById("quest-book"),names=new Map(w.D.poi.map(p=>[p.id,p.n]));
 const firstWalk=document.createElement("p");
 firstWalk.textContent="첫 산책 · 탐험 수첩에 첫 장소를 남겨 보세요. 미니맵의 금빛 장소 표지를 찾아가세요. 금빛 표지 가까이에서 ‘E 상호작용’을 누르세요.";
 summary.after(firstWalk);
 let last="";
 function update(){const visited=getVisited(),rows=PRPG.worldQuestProgress(w,visited),signature=rows.map(q=>q.id+":"+q.count+":"+q.missing.join("/")).join(",")+":"+[...visited].sort().join(",");
 if(signature===last)return;last=signature;
 firstWalk.hidden=visited.size>0;
 const active=rows.filter(q=>!q.blocked),blocked=rows.length-active.length;
 summary.textContent="탐험 퀘스트 "+active.filter(q=>q.complete).length+"/"+active.length+(blocked?" · 준비 중 "+blocked:"");
 root.replaceChildren();for(const q of [...active,...rows.filter(q=>q.blocked)]){const section=document.createElement("section"),title=document.createElement("h3"),text=document.createElement("p"),list=document.createElement("ul");title.textContent=(q.complete?"✓ ":"")+q.name+" ("+q.count+"/"+q.places.length+")";text.textContent=q.story+(q.blocked?" · 일부 장소 지도 연결 준비 중":" · 완료 보너스 "+q.reward+" XP");for(const id of q.places){const li=document.createElement("li");li.textContent=(visited.has(id)?"✓ ":q.missing.includes(id)?"— ":"○ ")+(names.get(id)||PRPG.questPlaceNames[id]||id)+(q.missing.includes(id)?" (지도 연결 준비 중)":"");list.append(li)}section.append(title,text,list);if(q.source){const a=document.createElement("a");a.href=q.source;a.textContent="2026 포카전 공식 일정";a.target="_blank";a.rel="noopener noreferrer";section.append(a)}root.append(section)}}
 button.addEventListener("click",()=>{PRPG.keys.clear();update();dialog.showModal()});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation()}},true);
 dialog.addEventListener("close",()=>{PRPG.keys.clear();button.focus()});update();return update;
};
