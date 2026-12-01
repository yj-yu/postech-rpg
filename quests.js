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
PRPG.initQuestBook=function(w,getVisited){
 const root=document.getElementById("quest-list"),summary=document.getElementById("quest-summary"),button=document.getElementById("quest-open"),dialog=document.getElementById("quest-book"),names=new Map(w.D.poi.map(p=>[p.id,p.n]));
 const firstWalk=document.createElement("p");
 firstWalk.textContent="첫 산책 · 탐험 수첩에 첫 장소를 남겨 보세요. 미니맵의 금빛 장소 표지를 찾아가세요. 금빛 표지 가까이에서 ‘E 상호작용’을 누르세요.";
 summary.after(firstWalk);
 let last="";
 function update(){const visited=getVisited(),rows=PRPG.questProgress(visited),signature=rows.map(q=>q.count).join(",")+":"+[...visited].sort().join(",");
 if(signature===last)return;last=signature;
 firstWalk.hidden=visited.size>0;
 summary.textContent="탐험 퀘스트 "+rows.filter(q=>q.complete).length+"/"+rows.length;
 root.replaceChildren();for(const q of rows){const section=document.createElement("section"),title=document.createElement("h3"),text=document.createElement("p"),list=document.createElement("ul");title.textContent=(q.complete?"✓ ":"")+q.name+" ("+q.count+"/"+q.places.length+")";text.textContent=q.story+" · 완료 보너스 "+q.reward+" XP";for(const id of q.places){const li=document.createElement("li");li.textContent=(visited.has(id)?"✓ ":"○ ")+(names.get(id)||id);list.append(li)}section.append(title,text,list);root.append(section)}}
 button.addEventListener("click",()=>{PRPG.keys.clear();update();dialog.showModal()});
 for(const type of ["keydown","keyup"])window.addEventListener(type,e=>{if(dialog.open){PRPG.keys.clear();e.stopImmediatePropagation()}},true);
 dialog.addEventListener("close",()=>{PRPG.keys.clear();button.focus()});update();return update;
};
