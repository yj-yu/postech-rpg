/* Original fictional campus jokes; sources mark inspiration, not authentic quotes. */
PRPG.MEMES=[
  {
    "id": "m1",
    "place": "stairs",
    "title": "78계단 최종 보스",
    "line": "선배: 엘리베이터 대신 중력을 극복하는 중입니다.",
    "source": null
  },
  {
    "id": "m2",
    "place": "stairs",
    "title": "78공고의 추억",
    "line": "선배: 오늘의 과제는 계단에 붙일 홍보 문구 한 줄!",
    "source": "https://times.postech.ac.kr/news/articleView.html?idxno=4856"
  },
  {
    "id": "m3",
    "place": "festival",
    "title": "포뽕 충전",
    "line": "응원단원: 오늘은 실험 대신 목소리의 출력 측정이다!",
    "source": null
  },
  {
    "id": "m4",
    "place": "cabin",
    "title": "통집 원정대",
    "line": "친구: 출발은 다섯 명인데 메뉴 결정은 오십 분째.",
    "source": null
  },
  {
    "id": "m5",
    "place": "pond",
    "title": "포항 바람",
    "line": "산책객: 우산이 먼저 졸업했습니다.",
    "source": null
  },
  {
    "id": "m6",
    "place": "research",
    "title": "실험 성공의 기적",
    "line": "연구원: 한 번에 됐다고? 일단 재현부터 해보자.",
    "source": null
  },
  {
    "id": "m7",
    "place": "eng2",
    "title": "공학도의 연애",
    "line": "새내기: 내 마음은 수렴하는데 상대방의 응답은 발산하네.",
    "source": null
  },
  {
    "id": "m8",
    "place": "student",
    "title": "조별과제 레이드",
    "line": "팀장: 최종 보스는 발표가 아니라 단톡방의 읽지 않음 숫자야.",
    "source": null
  },
  {
    "id": "m9",
    "place": "steel",
    "title": "철강의 연금술사",
    "line": "가상 물류 직원: 오늘도 철은 단단하게, 일정은 유연하게.",
    "source": null
  },
  {
    "id": "m10",
    "place": "library",
    "title": "불사조의 귀환",
    "line": "친구: 시험 끝났어. 이제 인간 모드로 복귀한다.",
    "source": "https://times.postech.ac.kr/news/articleView.html?idxno=4304"
  },
  {
    "id": "rc-laundry",
    "place": "rc",
    "title": "RC 세탁 실험",
    "line": "룸메이트: 흰 양말에 빨간 포카전 티를 한 장 넣었더니 분홍 양말이 여섯 켤레 생겼어.",
    "source": null
  }
];
PRPG.initMemes=function(w){const button=document.createElement("button"),out=document.createElement("p");button.textContent="캠퍼스 소문 듣기";button.type="button";out.setAttribute("role","status");document.querySelector("aside").append(button,out);let seen=new Set();try{const v=JSON.parse(localStorage.getItem("postech.memes.v1")||"[]");if(Array.isArray(v))seen=new Set(v)}catch{}button.onclick=()=>{if(!w.avatar.visible){out.textContent="차에서 내려 소문을 들어보세요.";return}const p=w.avatar.position;const nearby=new Set(w.D.poi.filter(q=>Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17).map(q=>q.id));const pool=PRPG.MEMES.filter(m=>nearby.has(m.place));if(!pool.length){out.textContent="캠퍼스 장소 가까이에서 소문을 들을 수 있어요.";return}const m=pool.find(x=>!seen.has(x.id))||pool[0];seen.add(m.id);try{localStorage.setItem("postech.memes.v1",JSON.stringify([...seen]))}catch{}out.textContent=m.title+" · "+m.line+" (창작 대사) · 수집 "+seen.size+"/"+PRPG.MEMES.length;};};