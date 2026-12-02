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
/* Gwanak lexicon.js @ 418e57ccef41361ed286e80d52676f80660093a0:
 * direct word tuple, has/learn/save and conditional discovery loop port.
 * POSTECH adapter: existing POI/visit API, local storage and native dialog.
 * No XP/currency or upstream engine/DOM dependencies. No real-person data.
 * Facts are independently summarized; jokes are fictional, not quotations.
 */
PRPG.initCampusLexicon=function(w){
 const KEY="postech.lexicon.v1";
 const MAP="https://www.postech.ac.kr/kor/university-introduction/campus_map.do";
 const FEST="https://www.postech.ac.kr/kor/college-life/festival.do";
 const CABIN="https://www.postech.ac.kr/kor/newscenter/university-news.do?article.offset=0&articleLimit=10&articleNo=5356&mode=view";
 const WIKI="https://m.namu.moe/w/%ED%8F%AC%ED%95%AD%EA%B3%BC%ED%95%99%EA%B5%90/%EC%BA%A0%ED%8D%BC%EC%8A%A4";
 // [id, word, definition, fictional aside, unlock condition, hint, source]
 let places=new Set();
 const W=[
  ["stairs","78계단","학교 공식 지도에 등재된 캠퍼스 명소.","친구: 오늘의 유산소 과제 제출 완료!",()=>places.has("stairs"),["stairs"],MAP],
  ["notice","78공고","78계단의 계단 면을 활용한 홍보 문화로 알려져 있다.","친구: 픽셀 해상도는 계단 수에 맞춰 주세요.",()=>places.has("stairs"),["stairs"],WIKI],
  ["pond","지곡연못","학교 공식 지도에 소개된 연못.","친구: 버그는 잠깐 잊고 물결부터 보자.",()=>places.has("pond"),["pond"],MAP],
  ["cabin","통집","통나무집을 줄여 부르는 별칭으로 알려져 있다.","친구: 메뉴 선택 알고리즘이 아직 종료되지 않았어.",()=>places.has("cabin"),["cabin"],CABIN],
  ["spring","해맞이한마당","봄에 열리는 학교 축제로, 학생 공연과 부스가 마련된다.","친구: 오늘만큼은 공연이 전공이다.",()=>places.has("festival")||places.has("pond"),["festival","pond"],FEST],
  ["pokawar","포카전","포스텍과 카이스트가 과학기술, 체육 등으로 교류하는 학생대제전.","친구: 경기 후에는 풀이도 응원도 함께 복기하자.",()=>places.has("sports")||places.has("gym"),["sports","gym"],FEST],
  ["library","박태준학술정보관","공식 캠퍼스 지도에 등재된 학술정보관.","친구: 책갈피를 꽂았으니 오늘도 한 걸음 전진!",()=>places.has("library"),["library"],MAP],
  ["nobel","노벨동산","학교가 캠퍼스 명소로 소개하는 공간.","친구: 산책 중 떠오른 아이디어는 잊기 전에 기록하자.",()=>places.has("nobel"),["nobel"],MAP],
  ["bobyak","밥약","밥 약속. 주로 선배가 후배에게 밥을 사 주는 자리.","새내기의 3월 달력은 밥약으로 꽉 찬다.",()=>places.has("student")||places.has("jigok"),["student","jigok"],null],
  ["gwajam","과잠","학과 이름이 등에 크게 적힌 야구 점퍼.","입고 지하철을 타려면 용기가 조금 필요하다.",()=>places.has("student"),["student"],null]
 ];
 const S={w:[]};
 // Merge discoveries from another tab before rendering or saving; keep the upstream
 // learn/save loop and the original {w: [...]} format. This is not an atomic cross-tab lock.
 function syncWords(){
  try{const old=JSON.parse(localStorage.getItem(KEY)||"{}");if(Array.isArray(old?.w))S.w=[...new Set([...S.w,...old.w.filter(id=>W.some(row=>row[0]===id))])];}catch(_){}
 }
 syncWords();
 const save=()=>{syncWords();try{localStorage.setItem(KEY,JSON.stringify(S));}catch(_){}};
 const has=id=>S.w.includes(id);
 function learn(w){S.w.push(w[0]);save();}
 function discover(){
  syncWords();
  places=new Set(PRPG.getVisited?.()||[]);
  const p=w.avatar.position;
  for(const q of w.D.poi)if(Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17)places.add(q.id);
  // Original lexicon frame discovery loop; scan on opening instead of per frame.
  for(const w of W){if(has(w[0]))continue;let ok=false;try{ok=!!w[4]();}catch(_){}if(ok){learn(w);}}
 }
 const el=(tag,label)=>{const e=document.createElement(tag);if(label)e.textContent=label;return e;};
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b;};
 const dialog=el("dialog");dialog.id="campus-lexicon";dialog.setAttribute("aria-labelledby","campus-lexicon-title");
 const title=el("h2","포스텍 생활 사전");title.id="campus-lexicon-title";
 const root=el("section");const close=button("닫기",()=>dialog.close());
 const open=button("포스텍 생활 사전",()=>{if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 생활 사전을 열어 보세요.";return;}if(dialog.open)return;PRPG.keys.clear();discover();book();dialog.showModal();});
 function wordCard(i){const word=W[i];if(!has(word[0]))return;
  root.replaceChildren(el("h3",word[1]),el("p",(word[6]?"뜻 · ":"일반 대학 생활어 · ")+word[2]),el("p","창작 한마디 · "+word[3]));
  if(word[6]){const a=el("a",word[6]===WIKI?"공개 위키 참고 (비공식)":"학교 공식 자료");a.href=word[6];a.target="_blank";a.rel="noopener noreferrer";root.append(a);}
  root.append(button("사전으로",book));
 }
 function book(){
  syncWords();
  root.replaceChildren(el("p",`${S.w.length}/${W.length} 낱말 · 장소를 방문하거나 가까이에서 사전을 열면 실립니다. 학교 사실과 창작 농담은 구분합니다.`));
  const names=new Map(w.D.poi.map(q=>[q.id,q.n]));
  W.forEach((word,i)=>{const b=button(has(word[0])?word[1]:"아직 못 들은 말",()=>wordCard(i));b.disabled=!has(word[0]);
   const row=el("p");row.append(b);if(b.disabled){const hints=word[5].filter(id=>names.has(id)).map(id=>names.get(id));row.append(el("small",hints.length?" · "+hints.join(" / "):" · 현재 지도에 해당 장소가 표시되지 않음"));}root.append(row);});
 }
 dialog.append(title,root,close);document.body.append(dialog);document.querySelector("aside").append(open);
 dialog.addEventListener("close",()=>{PRPG.keys.clear();open.focus();});
};

// Keep existing rumor collection intact; register alongside it in the same life panel.
{const initMemes=PRPG.initMemes;PRPG.initMemes=function(w){initMemes(w);PRPG.initCampusLexicon(w);};}
