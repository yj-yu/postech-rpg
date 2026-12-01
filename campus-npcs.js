/* Fictional campus characters; no real student identities. */
PRPG.CAMPUS_CAST=[["senior","계단 마스터 선배","stairs",10963539,["78계단을 오르면 강의실 도착 전에 이미 오늘의 운동 완료.","오늘은 78계단이 나보다 출석률이 높네."]],["researcher","재현성 수호자","research",5601674,["실험이 잘 되면 기쁘고, 왜 잘 됐는지 모르면 무섭다.","커피가 아니라 실험 조건을 추가하는 중입니다."]],["club","동아리 홍보왕","student",13802312,["동아리 가입하면 친구가 생겨요. 회의도 생겨요.","딱 5분만 설명할게요. 발표 자료는 32장입니다."]],["runner","포카전 응원단원","festival",10302279,["응원은 에너지 보존 법칙의 예외입니다.","포카전 준비 운동: 목소리부터 풀기!"]],["friend","통집 약속 친구","cabin",6916443,["오늘 메뉴 투표는 이미 세 번째 결선입니다.","연못 한 바퀴 돌고 가자. 오늘은 하늘이 좋네."]],["reader","도서관 탐험가","library",7103637,["책을 빌리러 왔다가 책상에 정착했습니다.","공부 계획표를 만드는 데 공부 시간을 다 썼어."]],["fresh","새내기","eng2",4426650,["강의실은 찾았는데 강의 내용은 아직 탐험 중.","내 시간표는 왜 최적화 문제가 되었을까?"]],["walker","지곡 산책 친구","pond",10059598,["오늘의 가장 중요한 일정: 연못 구경.","바람이 불어서 머리 스타일이 자동 업데이트됐어."]]];
PRPG.npcPosition=function(t,anchor,phase){const a=t*.24+phase;return [anchor[0]+Math.cos(a)*5,anchor[1]+Math.sin(a)*5]};
PRPG.initCampusNPCs=function(w){
 const T=THREE,people=[],seen=new Set();let elapsed=0;
 try{const saved=JSON.parse(localStorage.getItem("postech.npc.talk.v1")||"[]");if(Array.isArray(saved))for(const id of saved)seen.add(id)}catch{}
 const names=new Map(w.D.poi.map(p=>[p.id,p]));
 for(const [id,name,place,color,lines] of PRPG.CAMPUS_CAST){
 const poi=names.get(place);if(!poi)continue;const anchor=[poi.c[0]+9,poi.c[1]+7],g=new T.Group();
 const body=new T.Mesh(new T.CylinderGeometry(.36,.42,1,8),new T.MeshStandardMaterial({color}));body.position.y=.95;g.add(body);
 const head=new T.Mesh(new T.SphereGeometry(.31,10,8),new T.MeshStandardMaterial({color:0xd7b395}));head.position.y=1.75;g.add(head);
 const legs=[];for(const side of [-1,1]){const leg=new T.Mesh(new T.BoxGeometry(.22,.65,.25),new T.MeshStandardMaterial({color:0x34434c}));leg.position.set(side*.17,.35,0);g.add(leg);legs.push(leg)}
 w.scene.add(g);people.push({id,name,lines,anchor,g,legs,phase:people.length*1.7,next:0});}
 const b=document.createElement("button"),out=document.createElement("p");b.type="button";b.textContent="학생과 대화";out.setAttribute("role","status");document.querySelector("aside").append(b,out);
 function closest(){if(!w.avatar.visible)return null;const p=w.avatar.position;let best=null,d=6;for(const n of people){if(!n.g.visible)continue;const r=Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z);if(r<d){best=n;d=r}}return best}
 b.onclick=()=>{const n=closest();if(!n){out.textContent="학생 NPC 가까이에서 도보로 대화하세요.";return}const line=n.lines[n.next++%n.lines.length];seen.add(n.id);try{localStorage.setItem("postech.npc.talk.v1",JSON.stringify([...seen]))}catch{}out.textContent=n.name+" : "+line+" · 만난 친구 "+people.filter(p=>seen.has(p.id)).length+"/"+people.length;};
 return dt=>{elapsed+=dt;for(const n of people){const [x,z]=PRPG.npcPosition(elapsed,n.anchor,n.phase);if(w.bounds&&!PRPG.canStand(x,z,.4,w.solids,w.bounds)){n.g.visible=false;continue;}n.g.visible=true;n.g.position.set(x,(w.ground?.(x,z)||0)+.1,z);n.g.rotation.y=Math.PI/2-elapsed*.24-n.phase;n.legs[0].rotation.x=Math.sin(elapsed*5+n.phase)*.35;n.legs[1].rotation.x=-n.legs[0].rotation.x;}const n=closest(),label=n?n.name+"와 대화":"학생과 대화";if(b.textContent!==label)b.textContent=label;};
};