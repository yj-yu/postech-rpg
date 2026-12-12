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
PRPG.MEMES.push(...[{"id":"storm-wind","place":"stairs","title":"폭풍의 언덕","line":"친구: 언덕은 오르막인데 바람 저항까지 추가됐어.","source":"https://m.namu.moe/w/포항공과대학교/캠퍼스"},{"id":"festival-stage","place":"jigok","title":"축준위의 밤","line":"무대팀: 조명 테스트는 성공, 이제 케이블 이름표만 찾으면 된다.","source":"https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10130&mode=view"},{"id":"gpos-debug","place":"student","title":"게임 개발 동아리","line":"동아리원: 일단 재현 가능한 버그부터 잡자. 이번엔 진짜 마지막 수정!","source":"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"},{"id":"poscat-route","place":"student","title":"최단 경로","line":"동아리원: 최단 거리와 최소 경사, 목적함수를 둘로 나눠야겠다.","source":"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"}]);
// Fictional clue inspired by Gwanak rpg-story.js lostball; no real lost property or people.
PRPG.MEMES.push({id:"tachyons-old-ball",place:"sports",title:"낡은 야구공의 단서",line:"가상 친구: 연습용 공에 별 그림이 있네. 동아리 홍보왕에게 물어보자.",source:"https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10196&mode=view"});
// Match the festival activity's real-map fallback without changing legacy rumor IDs.
PRPG.rumorPlace=function(m,poi){
 return m.place==="festival"&&!poi.some(q=>q.id==="festival")?"jigok":m.place;
};
// Share the existing rumor collection loop with the RC field assignment.
// The optional target only narrows the nearby pool; it cannot bypass proximity,
// vehicle guards, existing save merging or the original rumor IDs.
PRPG.initMemes=function(w){
 const button=document.createElement("button"),out=document.createElement("p");
 button.textContent="캠퍼스 소문 듣기";button.type="button";out.setAttribute("role","status");
 document.querySelector("aside").append(button,out);
 const seen=new Set(),key="postech.memes.v1";
 function syncSeen(){try{const v=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(v))for(const id of v)if(typeof id==="string")seen.add(id);}catch{}}
 syncSeen();
 function hear(target=null,unheardOnly=false){
  if(!w.avatar.visible||w.activeVehicle)return {ok:false,text:"차에서 내려 소문을 들어보세요."};
  const p=w.avatar.position;
  const nearby=new Set(w.D.poi.filter(q=>Math.hypot(q.c[0]-p.x,q.c[1]-p.z)<17).map(q=>q.id));
  const pool=PRPG.MEMES.filter(m=>nearby.has(PRPG.rumorPlace(m,w.D.poi))&&(!target||m.id===target));
  if(!pool.length)return {ok:false,text:target==="rc-laundry"?"RC 장소 가까이에서 세탁 이야기를 들을 수 있어요.":target==="festival-stage"?"지곡회관 가까이에서 무대 이야기를 들을 수 있어요.":"캠퍼스 장소 가까이에서 소문을 들을 수 있어요."};
  syncSeen();const fresh=pool.find(x=>!seen.has(x.id));
  // The collection book is discovery-only; the original life action may retell.
  if(unheardOnly&&!fresh)return {ok:false,text:"이 근처의 소문은 모두 수집했어요. 다른 장소로 가 보세요."};
  const m=fresh||pool[0];seen.add(m.id);syncSeen();
  try{localStorage.setItem(key,JSON.stringify([...seen]));}catch{}
  return {ok:true,text:m.title+" · "+m.line+" (창작 대사) · 수집 "+PRPG.MEMES.filter(row=>seen.has(row.id)).length+"/"+PRPG.MEMES.length};
 }
 button.onclick=()=>{out.textContent=hear().text;};
 return hear;
};
/* Gwanak lexicon.js @ 418e57ccef41361ed286e80d52676f80660093a0:
 * direct word tuple, has/learn/save and conditional discovery loop port.
 * POSTECH adapter: existing POI/visit API, local storage and native dialog.
 * No XP/currency or upstream engine/DOM dependencies. No real-person data.
 * Facts are independently summarized; jokes are fictional, not quotations.
 */
// Public wiki topics, independently worded. The final field is the provenance URL.
PRPG.WIKI_LEXICON=[
 [
  "storm",
  "폭풍의 언덕",
  "78계단에서 학생회관으로 이어지는 바람 센 비탈의 학생 별칭.",
  "바람까지 팀플에 참가할 줄은 몰랐네.",
  [
   "stairs",
   "student"
  ],
  "https://m.namu.moe/w/포항공과대학교/캠퍼스"
 ],
 [
  "teletubby",
  "텔레토비 동산",
  "국제관 맞은편 언덕을 부르는 비공식 별칭.",
  "과제는 잠시 내려놓고 잔디 구경부터.",
  [
   "international",
   "stairs"
  ],
  "https://m.namu.moe/w/포항공과대학교/캠퍼스"
 ],
 [
  "steps138",
  "138계단",
  "학술정보관 옆의 또 다른 계단으로, 위키에는 108계단이라는 별칭도 소개된다.",
  "계단 이름에도 버전 관리가 필요해.",
  [
   "library"
  ],
  "https://m.namu.moe/w/포항공과대학교/캠퍼스"
 ],
 [
  "posville",
  "포스빌",
  "옛 낙원아파트 일부를 연구원 숙소로 바꾼 곳으로 소개된다.",
  "이름을 외웠으니 오늘 길찾기는 성공.",
  [
   "research"
  ],
  "https://m.namu.moe/w/포항공과대학교/캠퍼스"
 ],
 [
  "pokajun",
  "포준위",
  "포카전을 준비하는 학생 준비위원회 약칭.",
  "응원 연습도 일정표에 넣어야지.",
  [
   "student",
   "gym"
  ],
  "https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10130&mode=view"
 ],
 [
  "saejun",
  "새준위",
  "새내기새로배움터 준비위원회의 줄임말.",
  "새내기 첫 퀘스트는 길 잃지 않기.",
  [
   "student",
   "rc"
  ],
  "https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10130&mode=view"
 ],
 [
  "chukjun",
  "축준위",
  "해맞이한마당을 준비하는 학생 조직의 별칭.",
  "무대 조명 테스트가 오늘의 실험이다.",
  [
   "student",
   "jigok"
  ],
  "https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10130&mode=view"
 ],
 [
  "gpos",
  "G-POS",
  "학교 동아리 목록과 공개 위키에 소개된 게임 개발 동아리.",
  "버그 하나를 고치면 숨은 보스가 등장한다.",
  [
   "student"
  ],
  "https://www.namu.moe/w/포항공과대학교/동아리"
 ],
 [
  "marcus",
  "MARCUS",
  "수학을 주제로 활동하는 동아리.",
  "피자도 원으로 근사하면 수학 문제지.",
  [
   "student",
   "eng2"
  ],
  "https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"
 ],
 [
  "poscat",
  "POSCAT",
  "알고리즘 학습 동아리.",
  "최단 경로로 학생회관에 가는 건 어떨까?",
  [
   "student",
   "eng3"
  ],
  "https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"
 ],
 [
  "plus",
  "PLUS",
  "인터넷과 정보보안 분야 동아리.",
  "내 비밀번호는 게임 퀘스트가 아니야.",
  [
   "student",
   "research"
  ],
  "https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"
 ],
 [
  "cheero",
  "CHEERO",
  "포스텍 응원단.",
  "응원은 팀 전체의 버프!",
  [
   "student",
   "gym"
  ],
  "https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"
 ],
 [
  "atlas",
  "전시분과 연합전시",
  "공개 동아리 위키는 학생회관 아틀라스홀에서 열리는 연합 전시를 소개한다.",
  "이번 작품 제목은 마감 직전의 정적.",
  [
   "student"
  ],
  "https://www.namu.moe/w/포항공과대학교/동아리"
 ],
 [
  "starlovers",
  "별사랑",
  "천체 관측 동아리.",
  "별 보러 갔다가 일출까지 보는 건 계획에 없었는데.",
  [
   "student",
   "nobel"
  ],
  "https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"
 ]
];
// 2026-12-03: independent fact summaries; wiki topics cross-checked with official links.
// https://namu.moe/w/포항공과대학교 (symbol), https://www.namu.moe/w/포항공과대학교/총학생회 (PBS),
// https://d.namu.moe/w/포항공과대학교/동아리 (jazz), https://d.namu.moe/w/포항공과대학교/교육·연구 (PAL),
// https://www.namu.moe/w/포항공과대학교/주변지역 (station). Hints are game discovery points, not facility locations.
PRPG.WIKI_LEXICON.push(...[["zinnia","백일홍","포스텍의 교화로, 학교는 학자의 인내와 끈기를 상징한다고 설명한다.","친구: 꽃처럼 꾸준히 연구하자.",["nobel","admin","jigok"],"https://postech.ac.kr/kor/university-introduction/symbol.do"],["pbs","PBS","학생 자치 언론기구 중 방송을 담당하는 조직.","가상 방송부원: 마이크 체크, 오늘도 캠퍼스에서 생중계!",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],["bluepeanuts","BLUE PEANUTS","공식 동아리 목록에 있는 재즈 연주 동아리.","가상 연주자: 실험은 재현하고 연주는 즉흥으로.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],["pal","포항가속기연구소","방사광을 활용한 연구기관으로 PLS-Ⅱ와 PAL-XFEL을 운영한다.","가상 연구원: 오늘의 빛은 실험 데이터로 남긴다.",["research"],"https://www.postech.ac.kr/kor/research-industry-academia/research_infrastructure.do"],["pohang-station","포항역","캠퍼스 밖의 KTX 교통 거점. 학교의 공식 오시는 길에도 안내되어 있다.","친구: 집에 갈 열차 시간부터 확인하자.",["student","admin"],"https://picl.postech.ac.kr/picl/direction.do"]]);
// Official directions and surrounding-area wiki, verified 2026-12-05.
// Off-campus transport facts are discovered at campus hints, not represented as mapped stations.
PRPG.WIKI_LEXICON.push(
 ["pohang-intercity","포항시외버스터미널","학교 공식 오시는 길에서 시외버스 이용 시 안내하는 교통 거점.","가상 친구: 시간표 확인부터 하고 출발하자.",["admin","student"],"https://www.postech.ac.kr/kor/university-introduction/direction.do"],
 ["pohang-cityhall-stop","포항시청 간이승강장","학교 공식 안내에 소개된 고속버스 승하차 지점.","가상 친구: 예매할 때 정류장 이름을 한번 더 확인하자.",["admin"],"https://www.postech.ac.kr/kor/university-introduction/direction.do"]);
// Official club directory and public club wiki (exhibition section), checked 2026-12-07.
// Discovery at the student union is a game hint, not an actual event schedule.
PRPG.WIKI_LEXICON.push(
 ["exhibit-art","게르브와","학교 동아리 목록에 소개된 미술 동아리.","가상 친구: 오늘은 캔버스에 색을 채우는 날.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
 ["exhibit-photo","빛노을","학교 동아리 목록에 소개된 사진 동아리.","가상 친구: 빛이 좋은 순간을 기억해 두자.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
 ["exhibit-letter","참글","학교 동아리 목록에 소개된 서예 동아리.","가상 친구: 한 획씩 천천히 써 보자.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"]);
// Official sports club list cross-checked with the public club wiki, 2026-12-10.
 // Discovery hints are not claims of club rooms, meetings or access.
 PRPG.WIKI_LEXICON.push(
  ["sport-tachyons","TACHYONS","공식 동아리 목록에 등재된 야구 동아리.","가상 친구: 공 하나에도 팀워크가 필요해.",["sports","student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
  ["sport-pobba","POBBA","공식 동아리 목록에 등재된 농구 동아리.","가상 친구: 패스가 이어지면 팀도 가까워져.",["gym","student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
  ["sport-passing","PASSING","공식 동아리 목록에 등재된 테니스 동아리.","가상 친구: 랠리를 길게 이어 가 보자.",["tennis","student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"]);
 // Official academic club directory and public club wiki, checked 2026-12-10.
 // Student union is an in-game discovery hint, not a claim of club room or meeting.
 PRPG.WIKI_LEXICON.push(
  ["academic-poweron","POWER-ON","공식 동아리 안내에서 컴퓨터 프로그래밍 분야로 소개하는 학술 동아리.","가상 친구: 작은 프로그램도 테스트부터 시작하자.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
  ["academic-poapper","PoApper","공식 동아리 안내에 IT 서비스 분야로 등록된 학술 동아리.","가상 친구: 좋은 서비스는 쓰는 사람부터 생각해야 해.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
  ["academic-mssa","MSSA","경영전략을 연구하는 학술 동아리.","가상 친구: 한정된 자원으로 무엇을 먼저 할까?",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"]);
 // Research institutes: official sources and public education/research wiki checked 2026-12-10.
 // Existing public POIs are game discovery hints, not claims about facility location or access.
 PRPG.WIKI_LEXICON.push(
  ["institute-nint","나노융합기술원","반도체 소재와 나노기술 연구개발 및 산업화를 지원하는 연구기관.","가상 연구원: 작은 구조도 크게 확대해서 살펴보자.",["research","library"],"https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do"],
  ["institute-piai","인공지능연구원","기계학습, 데이터 과학과 사물인터넷 등 융합 기술을 연구하는 기관.","가상 연구원: 모델을 훈련하기 전에 데이터부터 확인하자.",["research","library"],"https://piai.postech.ac.kr/projects"]);
 
// Official club directory and public club wiki (hobby section), checked 2026-12-11.
 // The student union is a discovery hint, not an asserted club room or event venue.
 PRPG.WIKI_LEXICON.push(
  ["hobby-bgm","BGM","공식 동아리 안내에 소개된 보드게임 동아리.","가상 친구: 설명서를 읽고 모두 같은 규칙으로 시작하자.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"],
  ["hobby-mania","MANIA","공식 동아리 안내에 소개된 만화 동아리.","가상 친구: 각자 좋아하는 작품의 첫 장면을 이야기해 보자.",["student"],"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do"]);
 // Gwanak rpg-life.js bundleOk pattern: derive completion from existing collected IDs.
// No reward mutations or new storage keys; older collections can count immediately.
const POSTECH_FIELD_NOTES=[["캠퍼스 문화 취재",["pbs","bluepeanuts","zinnia"]],["연구와 귀향 취재",["pal","pohang-station"]]];
/* Gwanak rpg-life.js @ 0f8ea669821b1422319851343edfc4e9ccb29716:
 * direct shuffle and quizCard unseen-first, unique-question and shuffled-option
 * selection. POSTECH adapter uses discovered dictionary cards, not SNU facts.
 * No XP, money, new saves, network requests or external text copies.
 */
PRPG.lexiconQuizRound=function(words,seen,practiced=[],rr=Math.random,n=3){
 const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rr()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 const pool=words.filter(f=>seen.includes(f.id));
 if(new Set(pool.map(f=>f.a)).size<3)return [];
 const un=shuf(pool.filter(f=>!practiced.includes(f.id))),known=shuf(pool.filter(f=>practiced.includes(f.id)));
 const qs=[...un,...known].filter((f,i,a)=>a.findIndex(x=>x.q===f.q)===i).slice(0,n);
 return qs.map(f=>({...f,opts:shuf([f.a,...shuf([...new Set(pool.map(x=>x.a).filter(a=>a!==f.a))]).slice(0,2)])}));
};
/* Direct adaptation of Gwanak rpg-life.js bundleOk @ f08ebf04cb60f4c37ab1936e3b32c70d2452debb.
 * Same-owner requested reuse. Original Object.entries(...).every threshold check;
 * local counts replace inventory and sv(), no consumption or XP/network mutation.
 * The 90-point practice threshold is the existing recruitGame good condition.
 * Existing saves count retroactively; this is a fictional assignment, not actual membership.
 */
PRPG.clubFieldProgress=function(words,talks,score){
 const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["gpos","poscat","cheero"].filter(id=>seen.has(id)).length,
  talk:met.has("club")?1:0,practice:Number.isInteger(score)&&score>=0&&score<=2200?score:0};
 const b={need:{words:3,talk:1,practice:90}};
 const complete=Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n);
 return {counts,complete};
};
// Existing Gwanak rpg-life.js bundleOk adapter + directly ported recruit and relay games.
 // Derived local badge: no new score key, XP, membership or network write.
 PRPG.sportsClubFieldProgress=function(words,talks,recruit,relay){
  const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
  const counts={words:["sport-tachyons","sport-pobba","sport-passing"].filter(id=>seen.has(id)).length,talk:met.has("club")?1:0,
   recruit:PRPG.clubFieldProgress([],[],recruit).counts.practice,relay:PRPG.teamFieldProgress([],relay).counts.relay};
  const b={need:{words:3,talk:1,recruit:90,relay:1}};
  return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
 };
 // Same Gwanak bundleOk threshold check as clubFieldProgress; existing scores are read only.
PRPG.scienceWarFieldProgress=function(words,quiz,penalty){
 const seen=new Set(Array.isArray(words)?words:[]);
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=5?n:0;
 const counts={words:["pokawar","pokajun","cheero"].filter(id=>seen.has(id)).length,quiz:valid(quiz),penalty:valid(penalty)};
 const b={need:{words:3,quiz:5,penalty:5}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Reuse the existing Gwanak rpg-life.js bundleOk threshold adapter.
// https://pokawar.postech.ac.kr/pokawar/index.do ; official club guide linked in card.
// Fictional supporter assignment, not actual membership or seating data.
PRPG.spectatorFieldProgress=function(words,talks,score,clean){
 const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["pokawar","pokajun","cheero"].filter(id=>seen.has(id)).length,
  talk:["runner","club"].some(id=>met.has(id))?1:0,
  best:Number.isInteger(score)&&score>=0&&score<=100?score:0,clean:clean===true?1:0};
 const b={need:{words:3,talk:1,best:8,clean:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js bundleOk (f5e0367e943ad9b365d55ac5fa49f749eb8b82c9):
// reuse existing POSTECH field adapters; no new save.
PRPG.scienceWarExchangeProgress=function(words,talks,quiz,penalty,score,clean){
 const science=PRPG.scienceWarFieldProgress(words,quiz,penalty),spectator=PRPG.spectatorFieldProgress(words,talks,score,clean);
 const counts={science:science.complete?1:0,spectator:spectator.complete?1:0};
 const b={need:{science:1,spectator:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js bundleOk @ 1521838f1bad307b7c680991db20589503336c47.
 // Optional extension: never change the original exchange badge or write scores.
PRPG.hoopExchangeProgress=function(exchangeReady,words,hoop){
 const seen=new Set(Array.isArray(words)?words:[]);
 const counts={exchange:exchangeReady===true?1:0,club:seen.has("sport-pobba")?1:0,
  hoop:Number.isInteger(hoop)&&hoop>=0&&hoop<=5?hoop:0};
 const b={need:{exchange:1,club:1,hoop:3}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Same Gwanak rpg-life.js bundleOk threshold check; only existing discoveries and scores.
PRPG.researchFieldProgress=function(words,page8,reviewer){
 const seen=new Set(Array.isArray(words)?words:[]);
 const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
 const counts={words:["pal","library"].filter(id=>seen.has(id)).length,page8:valid(page8,300),reviewer:valid(reviewer,12)};
 const b={need:{words:2,page8:200,reviewer:10}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Existing Gwanak rpg-life.js bundleOk adapter: count only known perfect quiz records.
// Separate optional badge, not a requirement for any existing research assignment.
PRPG.researchBasicsProgress=function(words,records){
 const seen=new Set(Array.isArray(words)?words:[]);
 const quizzes=["ethics","paper","gpu","review"].map(id=>({id,score:Number.isInteger(records?.[id])&&records[id]>=0&&records[id]<=3?records[id]:0}));
 const counts={words:["pal","library"].filter(id=>seen.has(id)).length,quizzes:quizzes.filter(q=>q.score===3).length};
 const b={need:{words:2,quizzes:4}};
 return {counts,quizzes,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Direct Gwanak rpg-life.js bundleOk threshold pattern, d6d3a5a54e8fc8cbb0406fd35c4ca8f2189d7f10.
// Reuse discovered festival/club words and existing snack-game record; no new keys or rewards.
PRPG.festivalFieldProgress=function(words,snack){
 const seen=new Set(Array.isArray(words)?words:[]);
 const counts={words:["spring","chukjun","bluepeanuts"].filter(id=>seen.has(id)).length,
  snack:Number.isInteger(snack)&&snack>=0&&snack<=360?snack:0};
 const b={need:{words:3,snack:250}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js bundleOk @ d6d3a5a54e8fc8cbb0406fd35c4ca8f2189d7f10.
// Adapt the existing threshold check to a lower-is-better relay record; no new save key.
PRPG.teamFieldProgress=function(words,relay){
 const seen=new Set(Array.isArray(words)?words:[]);
 const time=typeof relay==="number"&&Number.isFinite(relay)&&relay>=47.2&&relay<=55?relay:null;
 const counts={words:["stadium-life","gym-life"].filter(id=>seen.has(id)).length,relay:time!==null&&time<=48?1:0};
 const b={need:{words:2,relay:1}};
 return {counts,time,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Optional fictional sports-day finale. Reuse Gwanak rpg-life.js bundleOk
// threshold adapter and existing relay/tug/NPC records; no new save writes.
// Historical inspiration: https://ai.postech.ac.kr/gallery/view/id/331
PRPG.teamFinaleProgress=function(words,relay,tug,talks){
 const team=PRPG.teamFieldProgress(words,relay);
 const met=new Set(Array.isArray(talks)?talks:[]);
 const counts={...team.counts,tug:tug===1?1:0,talk:met.has("runner")?1:0};
 const b={need:{words:2,relay:1,tug:1,talk:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js bundleOk pattern, reused with existing lexicon and photo record.
// 2026-12-03 was POSTECH's 40th anniversary; the following assignment is fictional.
// https://40th.postech.ac.kr/postech40/index.do
// https://ko.wikipedia.org/wiki/포항공과대학교
PRPG.anniversaryFieldProgress=function(words,photo){
 const seen=new Set(Array.isArray(words)?words:[]);
 const counts={words:["stairs","pond","nobel"].filter(id=>seen.has(id)).length,
  photo:Number.isInteger(photo)&&photo>=0&&photo<=300?photo:0};
 const b={need:{words:3,photo:300}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Reuse the existing Gwanak bundleOk adapter and directly ported umbrella game.
// Campus wiki describes the two informal landmarks; no claim about actual umbrella storage.
PRPG.rainyFieldProgress=function(words,umbrella){
 const seen=new Set(Array.isArray(words)?words:[]);
 const counts={words:["storm","steps138","library"].filter(id=>seen.has(id)).length,
  umbrella:Number.isInteger(umbrella)&&umbrella>=0&&umbrella<=400?umbrella:0};
 const b={need:{words:3,umbrella:220}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Reuse Gwanak rpg-life.js bundleOk and the already directly ported GPU game.
// The 40-point goal and 288-point record bound are from research-games.js.
// Separate optional assignment: never revoke the existing research badge.
PRPG.computingFieldProgress=function(words,gpu){
 const seen=new Set(Array.isArray(words)?words:[]);
 const counts={words:["poscat","pal"].filter(id=>seen.has(id)).length,
  gpu:Number.isInteger(gpu)&&gpu>=0&&gpu<=288?gpu:0};
 const b={need:{words:2,gpu:40}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Existing Gwanak bundleOk and GPU queue score validator; fictional showcase,
// not real cooperation, equipment allocation, club membership or a new save.
PRPG.academicClubFieldProgress=function(words,talks,gpu){
 const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["academic-poweron","academic-poapper","academic-mssa"].filter(id=>seen.has(id)).length,
  talk:met.has("club")?1:0,gpu:PRPG.computingFieldProgress([],gpu).counts.gpu};
 const b={need:{words:3,talk:1,gpu:40}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Existing Gwanak bundleOk adapter and directly ported fit/GPU games; no new save or network writes.
 PRPG.instituteFieldProgress=function(words,talks,fit,gpu){
  const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
  const counts={words:["institute-nint","institute-piai"].filter(id=>seen.has(id)).length,
   talk:met.has("researcher")?1:0,fit:PRPG.fitFieldProgress([],[],fit).counts.fit,gpu:PRPG.computingFieldProgress([],gpu).counts.gpu};
  const b={need:{words:2,talk:1,fit:300,gpu:40}};
  return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
 };
// Reuse Gwanak bundleOk and the directly ported fitGame; existing local records only.
 // https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do
 // https://ko.wikipedia.org/wiki/포항가속기연구소 ; fictional assignment and data.
 PRPG.fitFieldProgress=function(words,talks,score){
  const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
  const counts={words:["pal","library"].filter(id=>seen.has(id)).length,talk:met.has("researcher")?1:0,
   fit:Number.isInteger(score)&&score>=0&&score<=400?score:0};
  const b={need:{words:2,talk:1,fit:300}};
  return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
 };
 // Reuse Gwanak rpg-life.js bundleOk threshold adapter (see clubFieldProgress).
// Freshman mission tour: existing discoveries and fictional NPC dialogue only.
// No new storage, XP, currency, actual student information or network mutations.
PRPG.orientationFieldProgress=function(words,talks){
 const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["saejun","stairs","library"].filter(id=>seen.has(id)).length,
  talk:["senior","reader"].some(id=>met.has(id))?1:0};
 const b={need:{words:3,talk:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js bundleOk threshold adapter, same as clubFieldProgress.
 // RC facts and existing fictional rumor; no new storage, rewards or real resident data.
PRPG.rcFieldProgress=function(words,rumors){
 const seen=new Set(Array.isArray(words)?words:[]),heard=new Set(Array.isArray(rumors)?rumors:[]);
 const counts={words:["rc-life","rc-kitchen"].filter(id=>seen.has(id)).length,rumor:heard.has("rc-laundry")?1:0};
 const b={need:{words:2,rumor:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Gwanak rpg-life.js dexCard("friends") @ 7557e7685b16b7b0d9787c1cfc2889825899dd5f.
// Adapt its NPC filter to POSTECH's existing fictional cast and saved dialogue IDs.
// No invented affinity, birthday, gifts, XP, network writes or new save keys.
// Existing local bundleOk adapter: count prior discoveries and fictional NPC conversations,
// never grant XP or create a separate persistent record. The route is entirely on campus.
PRPG.travelFieldProgress=function(words,visited,talks){
 const seen=new Set(Array.isArray(words)?words:[]),walk=new Set(Array.isArray(visited)?visited:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["pohang-station","pohang-intercity","pohang-cityhall-stop"].filter(id=>seen.has(id)).length,visits:["student","admin"].filter(id=>walk.has(id)).length,talk:met.has("senior")?1:0};
 const b={need:{words:3,visits:2,talk:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
PRPG.friendDexProgress=function(cast,talks,pois){
 const seen=new Set(Array.isArray(talks)?talks:[]);
 const names=new Map((Array.isArray(pois)?pois:[]).map(p=>[p.id,p.n]));
 const people=Array.isArray(cast)?cast:[];
 const met=people.filter(n=>seen.has(n[0])).map(n=>({id:n[0],name:n[1],hint:names.get(n[2])||null}));
 const targets=people.filter(n=>!seen.has(n[0])&&names.has(n[2])).map(n=>({id:n[0],name:n[1],hint:names.get(n[2])}));
 const hints=targets.map(n=>n.hint),clubMet=met.some(n=>n.id==="club");
 return {met,total:people.length,hints:[...new Set(hints)],targets,clubMet,complete:met.length>=3&&clubMet};
};
// Relationship-story adapter: reuse the existing friend dex and already ported
// Gwanak bundle score validators / activity openers. The two scenes are original
// fictional POSTECH dialogue, not copied upstream story text or actual events.
// No new save, relationship currency, daily clock, gift inventory, or multiplayer writes.
PRPG.FRIEND_STORIES={
 club:{title:"전단 뒤의 낙서",key:"postech.club.recruit.best.v1",opener:"club-recruit-open",action:"리크루팅 연습 열기",mid:45,goal:90,
  score:v=>PRPG.clubFieldProgress([],[],v).counts.practice,
  first:"홍보왕: 전단을 잔뜩 모으는 것보다 마음에 맞는 모임 하나를 찾는 게 더 중요해.",
  last:"홍보왕: 오늘은 홍보 대신 우리도 구경하자. 동아리 친구들과 공연도 보러 가면 좋겠다!",
  source:"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do",wiki:"https://m.namu.moe/w/포항공과대학교/동아리"},
 reader:{title:"우산 옆 책갈피",key:"postech.umbrella.best.v1",opener:"umbrella-open",action:"우산 찾기 연습 열기",mid:110,goal:220,
  score:v=>PRPG.rainyFieldProgress([],v).counts.umbrella,
  first:"탐험가: 비가 오니까 읽을 책부터 골라 두자. 우산은 각자 잘 챙기고!",
  last:"탐험가: 다음에는 서로 읽은 책의 첫 문장만 소개하는 모임을 열어 보자.",
  source:"https://www.postech.ac.kr/kor/college-life/digital_library.do",wiki:"https://m.namu.moe/w/포항공과대학교/캠퍼스"},
 // Reuse the existing friend-story adapter and the original penalty practice score.
 // Fictional supporter conversation, not an official match, result or team selection.
 runner:{title:"경기 뒤의 박수",key:"postech.penalty.best.v1",opener:"penalty-open",action:"승부차기 연습 열기",mid:3,goal:5,
  score:v=>PRPG.scienceWarFieldProgress([],null,v).counts.penalty,
  first:"응원단원: 한 번 놓친 공은 잊고 다음 공에 집중해. 양쪽 선수 모두에게 박수를 보내자.",
  last:"응원단원: 다섯 번을 해냈네! 오늘의 연습 기록은 우리끼리의 추억으로 남기자.",
  source:"https://www.postech.ac.kr/kor/college-life/festival.do",wiki:"https://d.namu.moe/w/포카전"},
 // Reuse the Gwanak-derived group-photo game and friend dex; fictional memory, no actual photograph or new save.
 walker:{title:"연못에 남긴 세 장",key:"postech.group.photo.best.v1",opener:"group-photo-open",action:"단체 사진 연습 열기",mid:150,goal:300,
  score:v=>PRPG.exhibitionProgress([],[],v).counts.photo,
  first:"산책 친구: 사진 속 친구들이 모두 눈을 뜨도록 천천히 준비해 보자. 오늘은 바람도 함께 기억하고 싶어.",
  last:"산책 친구: 세 장 모두 완성했네. 지곡연못을 산책하던 오늘을 가상의 추억 앨범에 남겨 두자.",
  source:"https://www.postech.ac.kr/kor/college-life/festival.do",wiki:"https://m.namu.moe/w/포항공과대학교/캠퍼스"},
 // Existing Gwanak-derived friend-dex adapter and local Science War quiz; no new save.
 // Official festival guide lists science quiz; all mentor dialogue and thresholds fictional.
 senior:{title:"계단 끝의 다섯 문제",key:"postech.sciencewar.best.v1",opener:"science-war-open",action:"과학퀴즈 연습 열기",mid:3,goal:5,
  score:v=>PRPG.scienceWarFieldProgress([],v,null).counts.quiz,
  first:"선배: 계단도 문제도 한 칸씩 올라가면 돼. 세 문제를 풀었으니 틀린 풀이도 함께 살펴보자.",
  last:"선배: 다섯 문제 완주! 다음에는 다른 학교 친구와 서로의 풀이를 비교해 보자.",
  source:"https://www.postech.ac.kr/kor/college-life/festival.do",wiki:"https://d.namu.moe/w/포카전"},
 researcher:{title:"마지막 답장",key:"postech.research.reviewer.best.v1",opener:"reviewer-open",action:"리뷰어 답장 연습 열기",mid:5,goal:10,
  score:v=>PRPG.researchFieldProgress([],null,v).counts.reviewer,
  first:"수호자: 답장 초안은 일단 차분하게. 모르는 것은 모른다고 적는 것도 연구야.",
  last:"수호자: 이번엔 근거와 한계를 모두 적었네. 이제 잠깐 쉬고 다음 실험을 준비하자.",
  source:"https://www.postech.ac.kr/kor/research-industry-academia/research_infrastructure.do",wiki:"https://m.namu.moe/w/포항공과대학교/교육·연구"}
};
PRPG.friendStoryProgress=function(id,talks,score){
 if(!Object.hasOwn(PRPG.FRIEND_STORIES,id))return null;
 const story=PRPG.FRIEND_STORIES[id],met=Array.isArray(talks)&&talks.includes(id);
 const best=story.score(score);
 return {met,best,stage:!met?0:best>=story.goal?3:best>=story.mid?2:1};
};
// Gwanak rpg-life.js CHAINS.fair @ 4aa3b18a96a00ee575c50075bc2ca1ae2c8d2cfa:
// adapt student union -> club conversation -> performance area -> four conversations ->
// final club activity. Reuse the existing POSTECH friend dex and bundleOk adapter.
// This is a retrospective checklist, not the upstream sequential semester state machine.
// No actual applications, personal data, inventory, XP, or new storage.
PRPG.clubFairTourProgress=function(visited,cast,talks,pois,score){
 const visits=new Set(Array.isArray(visited)?visited:[]);
 const friends=PRPG.friendDexProgress(cast,talks,pois);
 const practice=PRPG.clubFieldProgress([],[],score).counts.practice;
 const steps=[
  {label:"학생회관 발견",done:visits.has("student")},
  {label:"동아리 홍보왕과 대화",done:friends.clubMet},
  {label:"지곡회관 발견",done:visits.has("jigok")},
  {label:"서로 다른 친구 네 명과 대화 ("+Math.min(friends.met.length,4)+"/4)",done:friends.met.length>=4},
  {label:"동아리 리크루팅 연습 ("+practice+"/90점)",done:practice>=90}
 ];
 return {steps,targets:friends.targets,complete:steps.every(s=>s.done)};
};
// Reuse the existing Gwanak rpg-life.js bundleOk adapter and the directly ported
// group-photo game; the performance assignment is fictional, not an actual club event.
// Existing discoveries, visits, conversations, rumor and photo score are read-only inputs.
PRPG.stageFieldProgress=function(words,visited,talks,rumors,photo){
 const seen=new Set(Array.isArray(words)?words:[]),walk=new Set(Array.isArray(visited)?visited:[]),met=new Set(Array.isArray(talks)?talks:[]),heard=new Set(Array.isArray(rumors)?rumors:[]);
 const counts={words:["chukjun","cheero","bluepeanuts"].filter(id=>seen.has(id)).length,visits:["student","jigok"].filter(id=>walk.has(id)).length,talk:met.has("club")?1:0,rumor:heard.has("festival-stage")?1:0,photo:Number.isInteger(photo)&&photo>=0&&photo<=300?photo:0};
 const b={need:{words:3,visits:2,talk:1,rumor:1,photo:300}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Reuse the already ported bundleOk adapter and existing rumor/activity/NPC saves.
// A fictional postcard route, inspired by Gwanak rpg-story.js letterhome.
// No mail, user-written text, reward mutation or new save format.
PRPG.pondPostcardProgress=function(words,talks,rumors,activities){
 const set=v=>new Set(Array.isArray(v)?v:[]);
 const counts={word:set(words).has("pond")?1:0,talk:set(talks).has("walker")?1:0,rumor:set(rumors).has("m5")?1:0,activity:set(activities).has("pond")?1:0};
 const b={need:{word:1,talk:1,rumor:1,activity:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Adapt the already ported pondPostcardProgress / Gwanak bundleOk record pattern
// to lostball's clue, conversation, and final activity (rpg-story.js blob a0c39462c77758f39a0b1fa1e44b52f247bffd35).
// Original Gwanak story engine requires RPGX, dog/role/quest state; none imported.
// All POSTECH story text is fictional; reuse existing records, no new save schema.
PRPG.baseballStoryProgress=function(words,talks,rumors,activities){
 const set=v=>new Set(Array.isArray(v)?v:[]);
 const counts={word:set(words).has("sport-tachyons")?1:0,talk:set(talks).has("club")?1:0,rumor:set(rumors).has("tachyons-old-ball")?1:0,activity:set(activities).has("sports")?1:0};
 const b={need:{word:1,talk:1,rumor:1,activity:1}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Reuse the existing Gwanak bundleOk adapter and directly ported group-photo game.
// A fictional exhibition assignment, never a real club membership or photograph.
PRPG.exhibitionProgress=function(words,talks,photo){
 const seen=new Set(Array.isArray(words)?words:[]),met=new Set(Array.isArray(talks)?talks:[]);
 const counts={words:["atlas","exhibit-art","exhibit-photo","exhibit-letter"].filter(id=>seen.has(id)).length,
  talk:met.has("club")?1:0,photo:Number.isInteger(photo)&&photo>=0&&photo<=300?photo:0};
 const b={need:{words:4,talk:1,photo:240}};
 return {counts,complete:Object.entries(b.need).every(([k,n])=>(counts[k]||0)>=n)};
};
// Direct logic port: Gwanak campushappen.js parcelGame @ 701a8599294798319ec997f2c26b587b4f870287.
// Original 4x5 board, 40-second clock, distractor probabilities and wrong-click freeze.
// Adapt fictional delivery identifiers to board-game pieces; prevent accidental duplicate targets.
// Same-owner requested source reuse, no upstream assets or actual parcel/student identifiers.
PRPG.createHobbyMatchGame=function(rng=Math.random){
 const rr=()=>rng(),pk=a=>a[Math.floor(rr()*a.length)],say=(st,t,s)=>{st.say=t;st.sayT=s;};
 const MG={tip(){},sub(){},snd(){}},rec=()=>({best:0});
 const done=(st,id,n,result)=>{st.over=true;st.result=result;};
 function parcelGame(){const W=360,H=430,DUR=40,COLS=4,ROWS=5;let st;
  const d4=()=>String(1000+Math.floor(rr()*9000));
  const newTask=()=>{const room=`${Math.floor(rr()*3)+1}번 세트 ${100+Math.floor(rr()*4)*100+Math.floor(rr()*20)+1}번`,code=d4();const boxes=[];const ti=Math.floor(rr()*COLS*ROWS);
    for(let i=0;i<COLS*ROWS;i++){if(i===ti){boxes.push({room,code});continue;}const t=rr();let r=room,cd=d4();if(t<.35)cd=code.slice(0,3)+((+code[3]+1+Math.floor(rr()*8))%10);else if(t<.6){r=room.replace(/\d+번$/,m=>`${(parseInt(m)+1+Math.floor(rr()*9))}번`);cd=code;}else if(t<.75)cd=code.split("").reverse().join("")===code?d4():code.split("").reverse().join("");else r=`${Math.floor(rr()*3)+1}번 세트 ${100+Math.floor(rr()*400)}번`;if(r===room&&cd===code)cd=code.slice(0,3)+((+code[3]+1)%10);boxes.push({room:r,code:cd,s:.8+rr()*.4});}
    st.task={room,code};st.boxes=boxes;st.ti=ti;};
  const g={id:"hobby-match",title:"보드게임 조각 맞추기",w:W,h:H,buttons:[["다시",()=>g.start(),true]],
   start(){st={clock:0,n:0,wrong:0,fz:0,over:false,say:"",sayT:0};newTask();MG.tip("세트와 네 자리 조각 코드가 모두 맞는 타일을 고르세요.");MG.sub(`최고 ${rec("parcel").best}개`);},
   tap(x,y){if(!st||st.over||st.fz>0)return;const col=Math.floor((x-12)/((W-24)/COLS)),row=Math.floor((y-112)/58);if(col<0||col>=COLS||row<0||row>=ROWS)return;const i=row*COLS+col;
     if(i===st.ti){st.n++;say(st,pk(["정확한 조각!","세트 완성!","다음 조각을 찾아보자!"]),.9);MG.snd("good");newTask();}else{st.wrong++;st.fz=.6;const b=st.boxes[i];say(st,b.room===st.task.room?"세트는 맞지만 조각 코드가 달라요":"다른 세트의 조각이에요",.9);MG.snd("click");}},
   step(dt){st.clock+=dt;st.sayT-=dt;st.fz-=dt;if(st.over)return;if(st.clock>=DUR){const n=st.n;done(st,"parcel",n,n>=10?"조각 정리의 달인!":n>=6?"조각을 척척 찾아냈어요":"천천히 다시 도전해 보세요",{name:"조각 맞추기",xp:35,div:.25,unit:"개",good:n>=6,titles:[[n>=10,"조각 정리 달인"]]});}},
   get state(){return st;}};return g;}
 return parcelGame();
};
PRPG.hobbyMatchRecord=function(a,b){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=160?n:0;
 return Math.max(valid(a),valid(b));
};
// Direct logic port: Gwanak campushappen.js omrGame @ e4bc64bebdb3ca7a97e5117ad4750a42e8741ca6.
// Same-owner requested source reuse; original generation, sequential marking,
// skip/timeout and scoring. Canvas/audio/global rewards replaced by local adapter.
// No upstream art or student information.
PRPG.createHobbyStoryboardGame=function(rng=Math.random){
 const rr=()=>rng(),MG={snd(){}};
 const done=(st,id,n,result)=>{st.over=true;st.result=result;};
 function omrGame(){const W=360,H=440,NQ=12,DUR=40,RY=86,RH=27,BX=200,BW=28;let st;
  const g={id:"hobby-storyboard",title:"MANIA 콘티 편집",w:W,h:H,buttons:[["이 문제 건너뛰기",()=>mark(-1),false,true],["다시",()=>g.start(),true]],
   start(){const ans=[];for(let i=0;i<NQ;i++)ans.push(rr()<.17?-1:Math.floor(rr()*5));if(!ans.includes(-1))ans[3+Math.floor(rr()*6)]=-1;
     st={ans,omr:new Array(NQ).fill(null),row:0,clock:0,over:false,say:"",sayT:0};},
   tap(x,y){if(!st||st.over)return;const i=Math.floor((y-RY)/RH);const k=Math.floor((x-BX)/BW);if(i===st.row&&k>=0&&k<5)mark(k);},
   key(k,d){if(!d)return false;if(/^[1-5]$/.test(k)){mark(+k-1);return true;}if(k==="0"||k===" "){mark(-1);return true;}return false;},
   step(dt){st.clock+=dt;st.sayT-=dt;if(st.over)return;if(st.clock>=DUR){while(st.row<NQ){st.omr[st.row]=-1;st.row++;}finish();}},
   get state(){return st;}};
  function mark(k){if(!st||st.over)return;st.omr[st.row]=k;st.row++;MG.snd("click");if(st.row>=NQ)finish();}
  function finish(){let ok=0,shift=0;for(let i=0;i<NQ;i++){if(st.omr[i]===st.ans[i]||(st.ans[i]<0&&st.omr[i]===-1))ok++;}
    for(let i=1;i<NQ;i++)if(st.omr[i]!==null&&st.omr[i]===st.ans[i-1]&&st.omr[i]!==st.ans[i])shift++;st.score=ok;
    done(st,"hobby-storyboard",ok,ok===NQ?"완벽한 콘티!":shift>=3?"컷 순서를 다시 확인해 보세요":ok>=9?"거의 완성했어요":"다시 편집해 보세요");}
  return g;}
 return omrGame();
};
PRPG.hobbyStoryboardRecord=function(a,b){
 const valid=n=>Number.isInteger(n)&&n>=0&&n<=12?n:0;
 return Math.max(valid(a),valid(b));
};
// Adapt the existing Gwanak rpg-life.js bundleOk threshold pattern to a local
// fictional festival tour. Reuse only already-earned activity records; no new save.
PRPG.festivalHobbyTourProgress=function(hobbyReady,festivalReady,match,star,storyboard){
 const counts={hobby:hobbyReady===true?1:0,festival:festivalReady===true?1:0,
  match:PRPG.hobbyMatchRecord(0,match),star:Number.isInteger(star)&&star>=0&&star<=400?star:0,
  storyboard:PRPG.hobbyStoryboardRecord(0,storyboard)};
 const need={hobby:1,festival:1,match:5,star:380,storyboard:12};
 return {counts,complete:Object.entries(need).every(([k,n])=>counts[k]>=n)};
};
PRPG.initCampusLexicon=function(w,hearRumor){
 const KEY="postech.lexicon.v1";
 const BROADCAST_KEY="postech.lexicon.broadcast.best.v1", broadcastIds=["pbs","bluepeanuts","zinnia"];
 const HOBBY_KEY="postech.lexicon.hobby.best.v1",hobbyIds=["hobby-bgm","hobby-mania","starlovers"];
 const MAP="https://www.postech.ac.kr/kor/university-introduction/campus_map.do";
 const FEST="https://www.postech.ac.kr/kor/college-life/festival.do";
 const CABIN="https://www.postech.ac.kr/kor/newscenter/university-news.do?article.offset=0&articleLimit=10&articleNo=5356&mode=view";
 const WIKI="https://m.namu.moe/w/%ED%8F%AC%ED%95%AD%EA%B3%BC%ED%95%99%EA%B5%90/%EC%BA%A0%ED%8D%BC%EC%8A%A4";
 // [id, word, definition, fictional aside, unlock condition, hint, source]
 let places=new Set();
 // Real OSM build can omit both sports and gym POIs. Discover the event lore
 // via Student Union (stadium nearby) or the library (2026 hacking venue).
 // These are game discovery hints, not assertions that matches occur there.
 // https://www.postech.ac.kr/kor/college-life/stadium.do
 // https://pokawar.postech.ac.kr/pokawar/index.do
 const warHints=["sports","gym"];
 if(!w.D.poi.some(q=>warHints.includes(q.id)))warHints.push("student","library");
 // Facility facts are from the official campus/facility guides, cross-checked with campus wiki.
 // Hints use mapped POIs, falling back to the student union only when a facility is absent.
 const stadiumHints=w.D.poi.some(q=>q.id==="sports")?["sports"]:["student"];
 const gymHints=w.D.poi.some(q=>q.id==="gym")?["gym"]:["student"];
 const W=[
  ["stairs","78계단","학교 공식 지도에 등재된 캠퍼스 명소.","친구: 오늘의 유산소 과제 제출 완료!",()=>places.has("stairs"),["stairs"],MAP],
  ["notice","78공고","78계단의 계단 면을 활용한 홍보 문화로 알려져 있다.","친구: 픽셀 해상도는 계단 수에 맞춰 주세요.",()=>places.has("stairs"),["stairs"],WIKI],
  ["pond","지곡연못","학교 공식 지도에 소개된 연못.","친구: 버그는 잠깐 잊고 물결부터 보자.",()=>places.has("pond"),["pond"],MAP],
  ["cabin","통집","통나무집을 줄여 부르는 별칭으로 알려져 있다.","친구: 메뉴 선택 알고리즘이 아직 종료되지 않았어.",()=>places.has("cabin"),["cabin"],CABIN],
  ["spring","해맞이한마당","봄에 열리는 학교 축제로, 학생 공연과 부스가 마련된다. 2026년에는 지곡회관 앞에서 열렸다.","친구: 오늘만큼은 공연이 전공이다.",()=>["festival","pond","jigok"].some(id=>places.has(id)),["festival","pond","jigok"],FEST],
  ["pokawar","포카전","포스텍과 카이스트가 과학기술, 체육 등으로 교류하는 학생대제전.","친구: 경기 후에는 풀이도 응원도 함께 복기하자.",()=>warHints.some(id=>places.has(id)),warHints,FEST],
  ["library","박태준학술정보관","공식 캠퍼스 지도에 등재된 학술정보관.","친구: 책갈피를 꽂았으니 오늘도 한 걸음 전진!",()=>places.has("library"),["library"],MAP],
  ["nobel","노벨동산","학교가 캠퍼스 명소로 소개하는 공간.","친구: 산책 중 떠오른 아이디어는 잊기 전에 기록하자.",()=>places.has("nobel"),["nobel"],MAP],
  ["bobyak","밥약","밥 약속. 주로 선배가 후배에게 밥을 사 주는 자리.","새내기의 3월 달력은 밥약으로 꽉 찬다.",()=>places.has("student")||places.has("jigok"),["student","jigok"],null],
  ["gwajam","과잠","학과 이름이 등에 크게 적힌 야구 점퍼.","입고 지하철을 타려면 용기가 조금 필요하다.",()=>places.has("student"),["student"],null]
 ];
 // Reuse Gwanak lexicon's existing conditional discovery and save loop.
 for(const [id,word,definition,joke,hints,source] of PRPG.WIKI_LEXICON)
  W.push([id,word,definition,joke,()=>hints.some(h=>places.has(h)),hints,source]);
 W.push(
  ["stadium-life","대운동장","학생회관 뒤편에 축구장과 육상트랙이 있는 야외 체육시설.","친구: 오늘의 팀플은 바통 전달이다.",()=>stadiumHints.some(id=>places.has(id)),stadiumHints,"https://www.postech.ac.kr/kor/college-life/stadium.do"],
  ["gym-life","대학체육관","농구·배구와 배드민턴 등을 즐길 수 있는 다목적 체육시설.","친구: 운동도 연구도 꾸준함이 중요해.",()=>gymHints.some(id=>places.has(id)),gymHints,"https://postech.ac.kr/kor/college-life/gym.do"]);
 // Gwanak lexicon.js dorm discovery pattern, adapted to the mapped RC POI.
 // Official RC introduction; campus wiki section 5.1 cross-checked, not copied.
 const RC="https://freshman.postech.ac.kr/freshman/rc-program/about_rc.do";
 W.push(
  ["rc-life","RC(생활관 21동)","포스텍의 기숙대학으로 공동체 교육 프로그램을 운영한다.","가상 룸메이트: 짐 정리도 협동 퀘스트야.",()=>places.has("rc"),["rc"],RC],
  ["rc-kitchen","소셜키친","RC의 공용공간 중 함께 요리하며 교류할 수 있는 공간.","가상 친구: 요리도 재현 가능한 레시피부터!",()=>places.has("rc"),["rc"],RC]);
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
 let nextLifeAction=null;
 const open=button("포스텍 생활 사전",()=>{if(!w.avatar.visible||w.activeVehicle){document.getElementById("message").textContent="차량에서 내려 생활 사전을 열어 보세요.";return;}if(dialog.open)return;PRPG.keys.clear();discover();book();dialog.showModal();});
 function wordCard(i){const word=W[i];if(!has(word[0]))return;
  root.replaceChildren(el("h3",word[1]),el("p",(word[6]?"뜻 · ":"일반 대학 생활어 · ")+word[2]),el("p","창작 한마디 · "+word[3]));
  if(word[6]){const a=el("a",/namu\.moe\//.test(word[6])?"공개 위키 참고 (비공식)":"학교 공식 자료");a.href=word[6];a.target="_blank";a.rel="noopener noreferrer";root.append(a);}
  root.append(button("사전으로",book));
 }
 // Port quizCard's guarded one-answer/one-advance flow to the native dialog.
 // Practice only discovered facts, without granting discoveries, XP or stamps.
 const practiced=[];let reviewGeneration=0,visibilityEpoch=0,visibilityListening=false;
 // Reuse Gwanak quizCard onDone (rpg-life.js blob 1521838f1bad307b7c680991db20589503336c47).
 function review(ids=null,onDone=null,back=book){
  syncWords();
  const pool=W.filter(row=>!ids||ids.includes(row[0]));
  const qs=PRPG.lexiconQuizRound(pool.map(row=>({id:row[0],q:row[2],a:row[1],x:row[2]})),S.w,practiced);
  if(!qs.length||(ids&&qs.length!==ids.length)){back();return;}
  const owner=++reviewGeneration;let i=0,ok=0,finished=false;
  const current=()=>dialog.open&&owner===reviewGeneration;
  const next=()=>{
   if(!current()||finished)return;
   if(i>=qs.length){finished=true;const result=onDone?onDone(ok,qs.length):null;root.replaceChildren(el("h3","취재 복습 결과"),el("p",result||ok+"/"+qs.length+" 정답 · 창작 연습 점수 (저장하지 않음)"),button("다시 복습",()=>{if(current())review(ids,onDone,back);}),button(ids?"의뢰로":"사전으로",()=>{if(current())back();}));return;}
   const f=qs[i],opts=f.opts;let answered=false;
   root.replaceChildren(el("h3","취재 복습 "+(i+1)+"/"+qs.length),el("p",f.q));
   opts.forEach(o=>root.append(button(o,()=>{
    if(answered||!current())return;answered=true;const right=o===f.a;
    if(right){ok++;if(!practiced.includes(f.id))practiced.push(f.id);}
    i++;root.replaceChildren(el("p",(right?"정답! ":"아쉽! ")+"정답: "+f.a),el("p",f.x));
    let advanced=false;root.append(button(i<qs.length?"다음 문제":"결과 보기",()=>{if(advanced||!current())return;advanced=true;next();}),button(ids?"의뢰로":"사전으로",()=>{if(current())back();}));
   })));
   root.append(button(ids?"의뢰로":"사전으로",()=>{if(current())back();}));
  };
  next();
 }
 // A read-only bridge to actual existing NPC and minigame saves.
 // No new persistent key and no writes to multiplayer or NPC/score records.
 const read=key=>{try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}};
 function clubProgress(){
  syncWords();
  return PRPG.clubFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.club.recruit.best.v1"));
 }
 function scienceWarProgress(){
  syncWords();
  return PRPG.scienceWarFieldProgress(S.w,read("postech.sciencewar.best.v1"),read("postech.penalty.best.v1"));
 }
 function spectatorProgress(){
  syncWords();
  return PRPG.spectatorFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.spectator.best.v1"),read("postech.spectator.clean.v1"));
 }
 function scienceWarExchangeProgress(){
  syncWords();
  return PRPG.scienceWarExchangeProgress(S.w,read("postech.npc.talk.v1"),read("postech.sciencewar.best.v1"),read("postech.penalty.best.v1"),read("postech.spectator.best.v1"),read("postech.spectator.clean.v1"));
 }
 function hoopExchangeProgress(){
  const exchange=scienceWarExchangeProgress();
  return PRPG.hoopExchangeProgress(exchange.complete,S.w,read("postech.hoop.best.v1"));
 }
 function researchProgress(){
  syncWords();
  return PRPG.researchFieldProgress(S.w,read("postech.research.page8.best.v1"),read("postech.research.reviewer.best.v1"));
 }
 function researchBasicsProgress(){
  syncWords();
  return PRPG.researchBasicsProgress(S.w,read("postech.research.v1"));
 }
 function festivalProgress(){
  syncWords();
  return PRPG.festivalFieldProgress(S.w,read("postech.festival.snack.best.v1"));
 }
 function teamProgress(){
  syncWords();
  return PRPG.teamFieldProgress(S.w,read("postech.relay.best.v1"));
 }
 function sportsClubProgress(){
  syncWords();
  return PRPG.sportsClubFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.club.recruit.best.v1"),read("postech.relay.best.v1"));
 }
 function anniversaryProgress(){
  syncWords();
  return PRPG.anniversaryFieldProgress(S.w,read("postech.group.photo.best.v1"));
 }
 function computingProgress(){
  syncWords();
  return PRPG.computingFieldProgress(S.w,read("postech.research.gpu.queue.best.v1"));
 }
 function academicClubProgress(){
  syncWords();
  return PRPG.academicClubFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.research.gpu.queue.best.v1"));
 }
 function instituteProgress(){
  syncWords();
  return PRPG.instituteFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.research.fit.best.v1"),read("postech.research.gpu.queue.best.v1"));
 }
 function fitFieldProgress(){
  syncWords();
  return PRPG.fitFieldProgress(S.w,read("postech.npc.talk.v1"),read("postech.research.fit.best.v1"));
 }
 function rainyProgress(){
  syncWords();
  return PRPG.rainyFieldProgress(S.w,read("postech.umbrella.best.v1"));
 }
 function orientationProgress(){
  syncWords();
  return PRPG.orientationFieldProgress(S.w,read("postech.npc.talk.v1"));
 }
 function rcProgress(){
  syncWords();
  return PRPG.rcFieldProgress(S.w,read("postech.memes.v1"));
 }
 // Reuse the existing club handoff for all existing life-panel openers.
 function appendLifeAction(id,label){
  const opener=document.getElementById(id),owner=reviewGeneration;
  if(opener?.id!==id||typeof opener.click!=="function")return;
  root.append(button(label,()=>{
   if(!dialog.open||owner!==reviewGeneration||nextLifeAction)return;
   nextLifeAction=opener;dialog.close();
  }));
 }
 function travelProgress(){
  syncWords();
  return PRPG.travelFieldProgress(S.w,[...(PRPG.getVisited?.()||[])],read("postech.npc.talk.v1"));
 }
 function travelCard(){
  reviewGeneration++;
  const {counts,complete}=travelProgress();
  const official=el("a","학교 공식 오시는 길");official.href="https://www.postech.ac.kr/kor/university-introduction/direction.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 주변지역 위키 (비공식)");wiki.href="https://m.namu.moe/w/포항공과대학교/주변지역";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const hints=["student","admin"].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","포항 귀향 길잡이"),el("p","창작 취재 · 캠퍼스 안에서 귀향 교통편을 조사하고 가상 선배에게 인사하세요. 실제 교통시설 방문, 승차권 예매 또는 NPC의 실제 교통 조언은 아닙니다. 운행 정보는 공식 안내에서 확인하세요."),
   el("p","생활 사전: 포항역, 포항시외버스터미널, 포항시청 간이승강장 "+counts.words+"/3"),
   el("p","캠퍼스 장소 발견 "+counts.visits+"/2 · "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","계단 마스터 선배와 대화 "+counts.talk+"/1"),
   el("p",complete?"✓ 귀향 취재 완료 · 포항 길잡이 배지 (기존 기록으로 판정)":"진행 중 · 장소 상호작용과 생활 패널의 대화 버튼을 이용하세요."),
   official,wiki,button("사전으로",book));
 }
 function postcardProgress(){
  syncWords();
  return PRPG.pondPostcardProgress(S.w,read("postech.npc.talk.v1"),read("postech.memes.v1"),read("postech.activities.v1"));
 }
 function postcardCard(feedback=""){
  const owner=++reviewGeneration,{counts,complete}=postcardProgress();
  const place=w.D.poi.find(p=>p.id==="pond");
  const official=el("a","학교 공식 캠퍼스 지도");official.href=MAP;official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 캠퍼스 위키 (비공식)");wiki.href=WIKI;wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","지곡연못에서 보내는 엽서"),
   el("p","창작 이야기 · 고향 친구에게 보낼 가상의 엽서를 완성하세요. 실제 우편 발송, 사진 촬영이나 학생 정보 수집은 하지 않습니다."),
   el("p","첫 장면: 지곡연못 생활 사전 "+counts.word+"/1"),
   el("p","두 번째 장면: 지곡 산책 친구와 대화 "+counts.talk+"/1"),
   el("p","세 번째 장면: 포항 바람 소문 "+counts.rumor+"/1 · 연못 가까이에서 듣기"),
   el("p","마지막 장면: 연못 산책 활동 도장 "+counts.activity+"/1 · 연못 근처에서 산책 기록을 7초 안에 다섯 번 남겨요."),
   el("p","게임 내 장소: "+(place?.n||"현재 지도에 연못이 표시되지 않음 · 이전 기록은 유지")),
   el("p",complete?"✓ 엽서 완성 · 지곡 산책 친구 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·대화·소문·활동 기록이 자동 반영됩니다."));
  if(complete)root.append(el("p","창작 엽서: 바람이 불어도 연못 한 바퀴, 친구와 나눈 인사 한마디. 오늘의 캠퍼스를 기억할게."));
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");root.append(status);
  if(typeof hearRumor==="function"){
   const hear=button("포항 바람 이야기 듣기",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=hearRumor("m5",true);
    if(result.ok)postcardCard(result.text);else status.textContent=result.text;
   });hear.disabled=!!counts.rumor||!place;root.append(hear);
  }
  if(typeof PRPG.advanceCampusActivity==="function"){
   const walk=button("연못 산책 기록 남기기",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.advanceCampusActivity(w,"pond");
    if(!result)return;
    if(result.completed)postcardCard(result.text);else status.textContent=result.text;
   });walk.disabled=!!counts.activity||!place;root.append(walk);
  }
  root.append(official,wiki,button("사전으로",book));
 }
 function baseballProgress(){
  syncWords();
  return PRPG.baseballStoryProgress(S.w,read("postech.npc.talk.v1"),read("postech.memes.v1"),read("postech.activities.v1"));
 }
 function baseballCard(feedback=""){
  const owner=++reviewGeneration,{counts,complete}=baseballProgress();
  const place=w.D.poi.find(p=>p.id==="sports");
  const official=el("a","학교 공식 TACHYONS 소개 (2019)");official.href="https://www.postech.ac.kr/kor/newscenter/postechian_list.do?articleNo=10196&mode=view";
  const wiki=el("a","공개 동아리 위키 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";
  for(const a of [official,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  root.replaceChildren(el("h3","타키온스의 낡은 야구공"),
   el("p","창작 이야기 · TACHYONS는 학교 공식 안내에 소개된 야구 동아리입니다. 가상의 연습용 공에 얽힌 단서를 찾고 친구에게 돌려주세요. 실제 분실물, 학생, 경기 결과 또는 동아리 가입 기록이 아닙니다."),
   el("p","첫 장면: TACHYONS 생활 사전 "+counts.word+"/1"),
   el("p","두 번째 장면: 낡은 야구공의 단서 "+counts.rumor+"/1 · 대운동장 가까이에서 듣기"),
   el("p","세 번째 장면: 동아리 홍보왕과 대화 "+counts.talk+"/1 · 학생회관 근처에서 대화"),
   el("p","마지막 장면: 단합대회 활동 도장 "+counts.activity+"/1 · 대운동장 근처에서 7초 안에 응원 박수 다섯 번 (기존 활동, 야구 타격 게임 아님)"),
   el("p","게임 내 장소: "+(place?.n||"현재 지도에 체육 장소가 표시되지 않음 · 이전 기록은 유지")),
   el("p",complete?"✓ 야구공 이야기 완료 · 추억의 야구공 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·대화·소문·활동 기록이 자동 반영됩니다."));
  if(complete)root.append(el("p","창작 결말: 동아리 친구는 공을 받아 들고 웃었다. 다음 연습도 함께하자는 약속으로 이야기가 끝난다."));
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");root.append(status);
  if(typeof hearRumor==="function"){
   const hear=button("낡은 야구공 단서 듣기",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=hearRumor("tachyons-old-ball",true);
    if(result.ok)baseballCard(result.text);else status.textContent=result.text;
   });hear.disabled=!!counts.rumor||!place;root.append(hear);
  }
  if(typeof PRPG.talkCampusFriend==="function")root.append(button("근처 친구와 대화",()=>{
   if(!dialog.open||owner!==reviewGeneration)return;
   const result=PRPG.talkCampusFriend(w);
   if(result?.ok)baseballCard(result.text);else if(result)status.textContent=result.text;
  }));
  if(typeof PRPG.advanceCampusActivity==="function"){
   const cheer=button("단합대회 응원 박수",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.advanceCampusActivity(w,"sports");
    if(!result)return;
    if(result.completed)baseballCard(result.text);else status.textContent=result.text;
   });cheer.disabled=!!counts.activity||!place;root.append(cheer);
  }
  root.append(official,wiki,button("사전으로",book));
 }
 function exhibitionProgress(){
  syncWords();
  return PRPG.exhibitionProgress(S.w,read("postech.npc.talk.v1"),read("postech.group.photo.best.v1"));
 }
 function exhibitionCard(){
  reviewGeneration++;
  const {counts,complete}=exhibitionProgress();
  const official=el("a","학교 공식 동아리 안내");official.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 전시분과 위키 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","전시분과 추억 액자"),
   el("p","창작 의뢰 · 공개 위키의 연합전시 문화에서 영감을 받아 친구들과 가상 전시를 준비해요. 실제 전시 일정, 작품, 사진, 동아리 가입 기록이 아닙니다."),
   el("p","학생회관 생활 사전: 연합전시, 게르브와, 빛노을, 참글 "+counts.words+"/4"),
   el("p","동아리 홍보왕과 대화 "+counts.talk+"/1 · 학생회관 주변"),
   el("p","단체 사진 연습 최고 "+counts.photo+"/240점 · 가상 친구들의 사진을 완성해요."),
   el("p",complete?"✓ 전시 준비 완료 · 추억 액자 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·대화·사진 연습 기록이 반영됩니다."),official,wiki);
  if(complete)root.append(el("p","창작 전시 문구: 서로 다른 색과 글씨, 한 장의 추억으로 만나다."));
  appendLifeAction("group-photo-open","단체 사진 연습 열기");
  root.append(button("사전으로",book));
 }
 function fairProgress(){
  return PRPG.clubFairTourProgress([...(PRPG.getVisited?.()||[])],PRPG.CAMPUS_CAST,read("postech.npc.talk.v1"),w.D.poi,read("postech.club.recruit.best.v1"));
 }
 function fairCard(){
  reviewGeneration++;
  const {steps,targets,complete}=fairProgress();
  const official=el("a","학교 공식 동아리 안내");official.href=PRPG.CLUB_SOURCE||"https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 동아리 위키 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const festival=el("a","학교 공식 축제 안내");festival.href=FEST;festival.target="_blank";festival.rel="noopener noreferrer";
  root.replaceChildren(el("h3","동아리 박람회 순례"),
   el("p","창작 순례 · 동아리 문화와 공연을 주제로 학생회관과 지곡회관을 둘러보세요. 실제 박람회 일정·장소, 가입 신청 또는 행사 참가 기록이 아닙니다."),
   el("p","발견은 장소 가까이에서 기존 상호작용 버튼을 누르고, 대화는 생활 패널을 이용하세요. 순서와 상관없이 기존 기록이 반영됩니다."));
  const list=el("ol");steps.forEach(s=>list.append(el("li",(s.done?"✓ ":"○ ")+s.label)));root.append(list);
  root.append(el("p",complete?"✓ 박람회 순례 완료 · 박람회 순례자 배지 (기존 기록으로 판정)":"진행 중 · "+steps.filter(s=>s.done).length+"/5 단계"));
  if(!complete&&targets.length){const hints=el("ul");targets.forEach(n=>hints.append(el("li",n.name+" · "+n.hint)));root.append(el("p","아직 만나지 않은 친구의 지도상 힌트"),hints);}
  root.append(official,wiki,festival);
  appendLifeAction("club-recruit-open","리크루팅 연습 열기");
  root.append(button("사전으로",book));
 }
 function clubCard(){
  reviewGeneration++;
  const {counts,complete}=clubProgress();
  const source=el("a","학교 공식 동아리 안내");source.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";source.target="_blank";source.rel="noopener noreferrer";
  root.replaceChildren(el("h3","동아리 취재 의뢰"),el("p","창작 의뢰 · 가상 동아리 홍보왕과 만나 동아리 문화를 취재하고 전단 고르기를 연습해 보세요. 실제 가입이나 학생 정보 수집은 하지 않습니다."),
   el("p","학생회관 생활 사전: G-POS, POSCAT, CHEERO "+counts.words+"/3"),
   el("p","동아리 홍보왕 NPC와 대화 "+counts.talk+"/1 · 학생회관 주변의 NPC에게 가까이 다가가 대화하세요."),
   el("p","동아리 리크루팅 최고 "+counts.practice+"/90점 · 생활 패널에서 연습할 수 있습니다."),
   el("p",complete?"✓ 동아리 취재 완료 · 캠퍼스 취재 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·대화·연습 기록이 자동 반영됩니다."),
   source);
  // Hand off to the existing activity opener only after the native modal closes.
  // Keep the original game, storage and driving guard authoritative.
  appendLifeAction("club-recruit-open","리크루팅 연습 열기");
  root.append(button("사전으로",book));
 }
 function scienceWarCard(){
  reviewGeneration++;
  const {counts,complete}=scienceWarProgress();
  const source=el("a","2026 학생대제전 공식 일정");source.href="https://pokawar.postech.ac.kr/pokawar/index.do";source.target="_blank";source.rel="noopener noreferrer";
  root.replaceChildren(el("h3","포카전 취재 의뢰"),el("p","창작 의뢰 · 과학과 체육을 함께 연습해 보세요. 실제 경기 성적이나 대표 선발이 아닙니다."),
   el("p","생활 사전: 포카전, 포준위, CHEERO "+counts.words+"/3"),
   el("p","과학퀴즈 최고 "+counts.quiz+"/5"),
   el("p","승부차기 최고 "+counts.penalty+"/5"),
   el("p",complete?"✓ 포카전 취재 완료 · 과학과 체육 취재 배지 (기존 기록으로 판정)":"진행 중 · 두 기존 연습전의 최고 기록을 반영합니다."),
   source);
  appendLifeAction("science-war-open","과학퀴즈 연습 열기");
  appendLifeAction("penalty-open","승부차기 연습 열기");
  root.append(button("사전으로",book));
 }
 function spectatorCard(){
  const owner=++reviewGeneration;
  const {counts,complete}=spectatorProgress();
  const source=el("a","학생대제전 공식 일정");source.href="https://pokawar.postech.ac.kr/pokawar/index.do";source.target="_blank";source.rel="noopener noreferrer";
  const clubs=el("a","학교 공식 동아리 안내");clubs.href="https://postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";clubs.target="_blank";clubs.rel="noopener noreferrer";
  const wiki=el("a","포카전 공개 위키 (비공식)");wiki.href="https://www.namu.moe/w/포카전";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","포카전 응원석 취재 의뢰"),
   el("p","창작 의뢰 · 포카전의 응원 문화를 취재하고 빈 관중석을 안내하세요. 실제 응원단 가입, 경기 성적, 좌석이나 예약 정보가 아닙니다."),
   el("p","생활 사전: 포카전, 포준위, CHEERO "+counts.words+"/3"),
   el("p","가상 응원단원 또는 동아리 홍보왕과 대화 "+counts.talk+"/1 · 학생회관의 홍보왕도 인정됩니다."),
   el("p","관중 안내 최고 "+counts.best+"명 · 목표 8명"),
   el("p","예약석 실수 없는 완료 도장 "+counts.clean+"/1 · 기존 최고 점수만으로는 도장을 판정할 수 없습니다."),
   el("p",complete?"✓ 응원석 취재 완료 · 배려하는 응원단 배지":"진행 중 · 발견, NPC 대화, 최고 기록과 실수 없는 완료 도장을 반영합니다."),source,clubs,wiki);
  if(typeof PRPG.talkCampusFriend==="function"&&!counts.talk){
   const status=el("p","가상 친구 가까이에서 대화하세요.");status.setAttribute("role","status");
   root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)spectatorCard();else if(result)status.textContent=result.text;
   }));
  }
  appendLifeAction("spectator-open","관중 안내 연습 열기");
  root.append(button("사전으로",book));
 }
 // 2026 event schedule and public wiki agree on the seven disciplines.
 // The supporter badge and practice requirements are fictional, not official standings.
 function scienceWarExchangeCard(){
  const owner=++reviewGeneration,{counts,complete}=scienceWarExchangeProgress();
  const source=el("a","2026 포카전 공식 일정");source.href="https://pokawar.postech.ac.kr/pokawar/index.do";
  const wiki=el("a","포카전 공개 위키 (비공식)");wiki.href="https://m.namu.moe/w/포카전";
  for(const a of [source,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  const go=fn=>()=>{if(dialog.open&&owner===reviewGeneration)fn();};
  root.replaceChildren(el("h3","포카전 교류 취재 순례"),
   el("p","창작 연계 의뢰 · 양교 친구들과 과학과 체육을 연습하고 관중을 배려하세요. 실제 경기 참가나 성적이 아닙니다."),
   el("p","공식 2026년 9월 18~19일 종목: 과학퀴즈, AI, 해킹, 축구, 농구, 야구, 이스포츠."),
   el("p","과학과 체육 취재 배지 "+counts.science+"/1 · 배려하는 응원단 배지 "+counts.spectator+"/1"),
   el("p",complete?"✓ 교류 취재 순례 완료 · 함께하는 포카전 배지 (기존 기록으로 판정)":"진행 중 · 두 취재 의뢰를 완료하세요. 관중 안내는 농구 경기에서 착안한 창작 활동입니다."),
   source,wiki,button("과학과 체육 취재 열기",go(scienceWarCard)),button("응원석 취재 열기",go(spectatorCard)),
    button(hoopExchangeProgress().complete?"농구 교류 추가 취재 ✓":"농구 교류 추가 취재",go(hoopExchangeCard)),button("사전으로",go(book)));
 }
 function hoopExchangeCard(){
  const owner=++reviewGeneration,{counts,complete}=hoopExchangeProgress();
  const source=el("a","2026 포카전 공식 일정");source.href="https://pokawar.postech.ac.kr/pokawar/index.do";
  const clubs=el("a","학교 공식 동아리 안내");clubs.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";
  const wiki=el("a","포카전 공개 위키 (비공식)");wiki.href="https://m.namu.moe/w/포카전";
  for(const a of [source,clubs,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  root.replaceChildren(el("h3","농구 교류 추가 취재"),
   el("p","2026년 포카전 농구는 포스텍 체육관에서 열렸으며 POBBA는 학교 공식 목록에 등재된 농구 동아리입니다."),
   el("p","창작 추가 의뢰 · 기존 교류 배지는 유지됩니다. 실제 선수 선발, 가입, 기록이나 시설 이용 허가가 아닙니다."),
   el("p","함께하는 포카전 배지 "+counts.exchange+"/1 · POBBA 생활 사전 "+counts.club+"/1"),
   el("p","농구 슛 최고 "+counts.hoop+"/5 · 목표 3골"),
   el("p",complete?"✓ 농구 교류 추가 취재 완료 · 코트 교류 배지 (기존 기록으로 판정)":"진행 중 · 학생회관 또는 체육관에서 POBBA를 발견하고 기존 농구 연습에 도전하세요."),
   source,clubs,wiki);
  appendLifeAction("hoop-open","농구 슛 연습 열기");
  root.append(button("교류 순례로",()=>{if(dialog.open&&owner===reviewGeneration)scienceWarExchangeCard();}),
   button("체육 동아리 취재로",()=>{if(dialog.open&&owner===reviewGeneration)sportsClubCard();}));
 }
 function researchCard(){
  reviewGeneration++;
  const {counts,complete}=researchProgress();
  const source=el("a","학교 공식 연구 인프라 안내");source.href="https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","포항가속기연구소 공개 위키 (비공식)");wiki.href="https://ko.wikipedia.org/wiki/포항가속기연구소";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","연구 생활 취재 의뢰"),el("p","창작 의뢰 · 연구기관과 도서관을 알아보고 논문 편집과 리뷰 답장을 연습하세요. 실제 연구 참여, 심사 또는 시설 출입 허가가 아닙니다."),
   el("p","생활 사전: 포항가속기연구소, 박태준학술정보관 "+counts.words+"/2"),
   el("p","게임 내 발견 힌트: "+(w.D.poi.find(p=>p.id==="research")?.n||"연구동 (현재 지도에 없음)")+" 및 "+(w.D.poi.find(p=>p.id==="library")?.n||"학술정보관 (현재 지도에 없음)")+". 연구동은 가속기연구소의 실제 위치나 출입구가 아닙니다."),
   el("p","8쪽 맞추기 최고 "+counts.page8+"/200점"),
   el("p","리뷰어 답장 최고 "+counts.reviewer+"/10점"),
   el("p",complete?"✓ 연구 생활 취재 완료 · 연구 소통 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,wiki);
  appendLifeAction("page8-open","8쪽 맞추기 연습 열기");
  appendLifeAction("reviewer-open","리뷰어 답장 연습 열기");
  root.append(button("사전으로",book));
 }
 // Official ethics guidance is factual; the training and badge are entirely fictional.
 function researchBasicsCard(){
  reviewGeneration++;
  const {counts,quizzes,complete}=researchBasicsProgress();
  const ethics=el("a","학교 공식 연구윤리 안내");ethics.href="https://postech.ac.kr/kor/usage-guide/research_ethics.do";ethics.target="_blank";ethics.rel="noopener noreferrer";
  const infra=el("a","학교 공식 연구인프라 안내");infra.href="https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do";infra.target="_blank";infra.rel="noopener noreferrer";
  const wiki=el("a","포항가속기연구소 공개 위키 (비공식)");wiki.href="https://ko.wikipedia.org/wiki/포항가속기연구소";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const names={ethics:"재현성 수호자",paper:"논문 8쪽의 기적",gpu:"GPU 예약 전쟁",review:"리뷰어 2의 답장"};
  root.replaceChildren(el("h3","연구 기본기 취재 의뢰"),
   el("p","창작 의뢰 · 학교는 연구 전 과정의 진실성을 강조합니다. 이 게임의 퀴즈와 배지는 실제 연구윤리 교육, 평가, 자격 또는 시설 이용 허가가 아닙니다."),
   el("p","생활 사전: 포항가속기연구소, 박태준학술정보관 "+counts.words+"/2"),
   el("p","연구 기본기 퀴즈 만점 "+counts.quizzes+"/4"));
  const list=el("ul");quizzes.forEach(q=>list.append(el("li",names[q.id]+" · "+q.score+"/3")));root.append(list,
   el("p",complete?"✓ 연구 기본기 취재 완료 · 연구 기본기 배지 (기존 기록으로 판정)":"진행 중 · 연구동, 공학관 또는 학술정보관 가까이에서 도보로 퀴즈를 풀어 보세요."),
   ethics,infra,wiki);
  appendLifeAction("research-open","연구실 미니게임 열기");
  root.append(button("사전으로",book));
 }
 function festivalCard(){
  reviewGeneration++;
  const {counts,complete}=festivalProgress();
  const source=el("a","2026 해맞이한마당 공식 안내");source.href="https://sunrise.postech.ac.kr/sunrise/index.do";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","공개 동아리 위키 참고 (비공식)");wiki.href="https://namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","해맞이한마당 부스 취재 의뢰"),
   el("p","창작 의뢰 · 지곡회관 일대의 봄 축제와 학생 공연 문화를 알아보고 친구들의 간식 부스를 준비하세요. 실제 동아리의 참가 여부, 판매 품목, 가격이나 행사 운영을 재현한 것이 아닙니다."),
   el("p","생활 사전: 해맞이한마당, 축준위, BLUE PEANUTS "+counts.words+"/3"),
   el("p","발견 힌트: 학생회관과 지곡회관 (게임 내 취재 장소)"),
   el("p","간식 부스 최고 "+counts.snack+"/250점"),
   el("p",complete?"✓ 봄 축제 취재 완료 · 축제 취재 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,wiki);
  appendLifeAction("festival-snack-open","간식 부스 연습 열기");
  root.append(button("사전으로",book));
 }
 function stageProgress(){
  syncWords();
  return PRPG.stageFieldProgress(S.w,[...(PRPG.getVisited?.()||[])],read("postech.npc.talk.v1"),read("postech.memes.v1"),read("postech.group.photo.best.v1"));
 }
 function stageCard(feedback=""){
  const owner=++reviewGeneration;
  const {counts,complete}=stageProgress();
  const activities=read("postech.activities.v1"),rumors=read("postech.memes.v1");
  const cheer=Array.isArray(activities)&&activities.includes("festival"),cheerRumor=Array.isArray(rumors)&&rumors.includes("m3");
  const cheerPlace=PRPG.rumorPlace({place:"festival"},w.D.poi),cheerName=w.D.poi.find(p=>p.id===cheerPlace)?.n;
  const official=el("a","학교 공식 축제 안내");official.href=FEST;official.target="_blank";official.rel="noopener noreferrer";
  const clubs=el("a","학교 공식 동아리 안내");clubs.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";clubs.target="_blank";clubs.rel="noopener noreferrer";
  const wiki=el("a","공개 동아리 위키 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","해맞이한마당 무대 리허설"),
   el("p","창작 의뢰 · 응원과 재즈 등 공연 문화를 알아보고 가상 친구들의 기념사진을 준비하세요. 실제 동아리의 출연 여부, 공연 순서 또는 행사 참가 기록이 아닙니다."),
   el("p","생활 사전: 축준위, CHEERO, BLUE PEANUTS "+counts.words+"/3"),
   el("p","장소 발견 "+counts.visits+"/2 · 학생회관 / 지곡회관"),
   el("p","동아리 홍보왕과 대화 "+counts.talk+"/1 · 생활 패널에서 대화"),
   el("p","축준위의 밤 소문 "+counts.rumor+"/1 · 지곡회관 가까이에서 듣기"),
   el("p","단체 사진 최고 "+counts.photo+"/300점"),
   el("p",complete?"✓ 무대 리허설 완료 · 공연 준비 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·대화·소문·연습 기록이 자동 반영됩니다."),official,clubs,wiki);
  const status=el("p",feedback);status.setAttribute("role","status");root.append(status);
  if(typeof hearRumor==="function"){
   const hear=button("무대 이야기 듣기",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=hearRumor("festival-stage",true);
    if(result.ok)stageCard(result.text);else status.textContent=result.text;
   });hear.disabled=counts.rumor===1;root.append(hear);
  }
  appendLifeAction("group-photo-open","단체 사진 연습 열기");
  // Optional encore: old rehearsal badge remains earned; existing stamps/rumors are read only.
  root.append(el("h3","앵콜 · 응원단과 함께"),
   el("p","창작 추가 의뢰 · "+(cheerName||"현재 지도에 응원 장소 없음")+" 근처에서 생활 패널의 활동 시작으로 응원 박수 5회를 연습하고 응원 소문을 발견하세요."),
   el("p","응원 활동 도장 "+(cheer?1:0)+"/1 · 응원 소문 "+(cheerRumor?1:0)+"/1"),
   el("p",complete&&cheer&&cheerRumor?"✓ 앵콜 완료 · 응원단 친구 배지 (기존 기록으로 판정)":"앵콜 진행 중 · 무대 리허설과 응원 활동, 소문 발견을 모두 완료하세요."));
  if(typeof hearRumor==="function"){
   const hear=button("응원 소문 듣기",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=hearRumor("m3",true);
    if(result.ok)stageCard(result.text);else status.textContent=result.text;
   });hear.disabled=cheerRumor;root.append(hear);
  }
  root.append(button("사전으로",book));
 }
 function teamCard(feedback=""){
  const owner=++reviewGeneration;
  const {counts,time,complete}=teamProgress();
  const finale=PRPG.teamFinaleProgress(S.w,time,read("postech.tug.best.v1"),read("postech.npc.talk.v1"));
  const source=el("a","학교 공식 대운동장 안내");source.href="https://www.postech.ac.kr/kor/college-life/stadium.do";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","공개 캠퍼스 위키 참고 (비공식)");wiki.href="https://namu.moe/w/포항공과대학교/캠퍼스";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const hints=[...new Set([...stadiumHints,...gymHints])].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","친구들과 단합대회 취재 의뢰"),
   el("p","창작 의뢰 · 캠퍼스 체육시설을 알아보고 네 친구와 바통 전달을 연습하세요. 실제 대회나 포카전 종목, 기록 또는 시설 이용 허가가 아닙니다."),
   el("p","생활 사전: 대운동장, 대학체육관 "+counts.words+"/2"),
   el("p","게임 내 발견 힌트: "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","계주 최고 "+(time===null?"기록 없음":time.toFixed(2)+"초")+" · 목표 48초 이내"),
   el("p",complete?"✓ 단합대회 취재 완료 · 팀워크 취재 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,wiki);
  appendLifeAction("relay-practice-open","계주 연습 열기");
  root.append(el("p",read("postech.tug.best.v1")===1?"선택 연습: 줄다리기 승리 도장 ✓":"선택 연습: 줄다리기 승리 도전 (기존 취재 배지 조건은 그대로)"));
  appendLifeAction("tug-practice-open","줄다리기 연습 열기");
  root.append(el("h4","창작 후일담 · 명랑운동회 마지막 인사"),
   el("p","2023년 CSE/AI 명랑운동회에서는 계주와 줄다리기가 실제로 열렸습니다. 아래는 가상의 친구들과 즐기는 별도 도전입니다. 기존 팀워크 취재 배지 조건은 바뀌지 않습니다."),
   el("p","체육시설 사전 "+finale.counts.words+"/2 · 계주 "+finale.counts.relay+"/1 · 줄다리기 "+finale.counts.tug+"/1 · 운동 친구 대화 "+finale.counts.talk+"/1"),
   el("p",finale.complete?"✓ 명랑운동회 완주 · 함께 달린 친구 배지":"추가 도전 진행 중 · 두 경기와 운동 친구와의 인사를 모두 마쳐요."));
  if(finale.complete)root.append(el("p","창작 결말: 마지막 바통도, 줄도 내려놓고 서로에게 박수를 보냈다. 다음 운동회에도 함께하자는 약속을 남겼다."));
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");
  root.append(status);
  if(!finale.counts.talk&&typeof PRPG.talkCampusFriend==="function"){
   const hint=PRPG.CAMPUS_CAST?.find(n=>n[0]==="runner");
   const place=hint&&w.D.poi.find(p=>p.id===hint[2]);
   root.append(el("p",place?"운동 친구 발견 힌트: "+place.n:"운동 친구와 가까이에서 대화하세요."),button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)teamCard(result.text);else if(result)status.textContent=result.text;
   }));
  }
  const event=el("a","학교 2023년 명랑운동회 기록");event.href="https://ai.postech.ac.kr/gallery/view/id/331";event.target="_blank";event.rel="noopener noreferrer";
  root.append(event,button("사전으로",book));
 }
 function sportsClubCard(){
  const owner=++reviewGeneration;
  const {counts,complete}=sportsClubProgress();
  const official=el("a","학교 공식 동아리 안내");official.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";official.target="_blank";official.rel="noopener noreferrer";
  const courts=el("a","학교 공식 테니스장 안내");courts.href="https://www.postech.ac.kr/kor/college-life/tennis-futsal_court.do";courts.target="_blank";courts.rel="noopener noreferrer";
  const wiki=el("a","공개 동아리 위키 (비공식)");wiki.href="https://www.namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","체육 동아리 교류 취재"),
   el("p","창작 의뢰 · 야구·농구·테니스 동아리를 알아보고 친구들과 가상의 교류 행사를 준비하세요. 실제 대회 종목, 가입, 훈련이나 시설 이용 허가가 아닙니다."),
   el("p","생활 사전: TACHYONS, POBBA, PASSING "+counts.words+"/3 · 학생회관 또는 각 체육시설에서 발견"),
   el("p","가상 동아리 홍보왕과 대화 "+counts.talk+"/1"),
   el("p","리크루팅 최고 "+counts.recruit+"점 · 목표 90점"),
   el("p","계주 48초 이내 기록 "+counts.relay+"/1"),
   el("p",complete?"✓ 체육 동아리 교류 완료 · 스포츠 교류 배지":"진행 중 · 기존 발견과 연습 기록이 자동 반영됩니다."),official,courts,wiki);
  if(typeof PRPG.talkCampusFriend==="function"&&!counts.talk){
   const status=el("p","학생회관의 가상 홍보왕 가까이에서 대화하세요.");status.setAttribute("role","status");
   root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)sportsClubCard();else if(result)status.textContent=result.text;
   }));
  }
  appendLifeAction("club-recruit-open","리크루팅 연습 열기");
  appendLifeAction("relay-practice-open","계주 연습 열기");
  // Optional link to the existing POBBA challenge; the original sports badge is unchanged.
  root.append(button(hoopExchangeProgress().complete?"농구 교류 추가 취재 ✓":"농구 교류 추가 취재",()=>{
   if(dialog.open&&owner===reviewGeneration)hoopExchangeCard();
  }),button("사전으로",book));
 }
 function anniversaryCard(){
  reviewGeneration++;
  const {counts,complete}=anniversaryProgress();
  const source=el("a","학교 공식 개교 40주년 안내");source.href="https://40th.postech.ac.kr/postech40/index.do";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","공개 위키 학교 연혁 (비공식)");wiki.href="https://ko.wikipedia.org/wiki/포항공과대학교";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const map=el("a","학교 공식 캠퍼스 지도");map.href=MAP;map.target="_blank";map.rel="noopener noreferrer";
  root.replaceChildren(el("h3","개교 40주년 추억 취재 의뢰"),
   el("p","포스텍은 1986년 12월 3일 개교하여 2026년 40주년을 맞았습니다. 아래는 창작 의뢰이며 공식 기념행사, 사진 공모전 또는 실제 촬영이 아닙니다."),
   el("p","생활 사전: 78계단, 지곡연못, 노벨동산 "+counts.words+"/3"),
   el("p","게임 내 발견 힌트: "+["stairs","pond","nobel"].map(id=>w.D.poi.find(p=>p.id===id)?.n||"현재 지도에 없음").join(" / ")),
   el("p","단체 사진 최고 "+counts.photo+"/300점 · 가상 친구들과 눈 뜬 사진 세 장"),
   el("p",complete?"✓ 40주년 추억 취재 완료 · 캠퍼스 추억 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,wiki,map);
  appendLifeAction("group-photo-open","단체 사진 연습 열기");
  root.append(button("사전으로",book));
 }
 function rainyCard(){
  reviewGeneration++;
  const {counts,complete}=rainyProgress();
  const source=el("a","학교 공식 도서관 투어 안내");source.href="https://libguides.postech.ac.kr/tour";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","공개 캠퍼스 위키 참고 (비공식)");wiki.href=WIKI;wiki.target="_blank";wiki.rel="noopener noreferrer";
  const hints=["stairs","student","library"].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","비 오는 날 도서관 취재 의뢰"),
   el("p","창작 의뢰 · 폭풍의 언덕과 학술정보관 주변의 캠퍼스 생활을 알아보고 색, 무늬, 손잡이를 기억해 가상의 내 우산을 찾아보세요. 실제 우산꽂이 위치나 도서관 규정은 재현하지 않습니다."),
   el("p","생활 사전: 폭풍의 언덕, 138계단, 박태준학술정보관 "+counts.words+"/3"),
   el("p","게임 내 발견 힌트: "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","우산 찾기 최고 "+counts.umbrella+"/220점"),
   el("p",complete?"✓ 비 오는 날 취재 완료 · 우산 탐정 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,wiki);
  appendLifeAction("umbrella-open","우산 찾기 연습 열기");
  root.append(button("사전으로",book));
 }
 function computingCard(){
  reviewGeneration++;
  const {counts,complete}=computingProgress();
  const source=el("a","포스텍 PSAL GPU 컴퓨팅 연구 소개");source.href="https://www.psal.postech.ac.kr/research";source.target="_blank";source.rel="noopener noreferrer";
  const clubs=el("a","학교 공식 동아리 안내");clubs.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";clubs.target="_blank";clubs.rel="noopener noreferrer";
  const wiki=el("a","포항가속기연구소 공개 위키 (비공식)");wiki.href="https://ko.wikipedia.org/wiki/포항가속기연구소";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const hints=["student","eng3","research"].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","연구 컴퓨팅 취재 의뢰"),
   el("p","창작 의뢰 · 알고리즘 동아리와 연구기관을 알아보고 가상 연구실에서 GPU 작업을 배정해 보세요. POSCAT·포항가속기연구소·PSAL의 실제 공동 프로젝트, GPU 수량이나 예약 규칙을 뜻하지 않습니다."),
   el("p","생활 사전: POSCAT, 포항가속기연구소 "+counts.words+"/2"),
   el("p","게임 내 발견 힌트: "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","GPU 줄서기 최고 "+counts.gpu+"/40점"),
   el("p",complete?"✓ 연구 컴퓨팅 취재 완료 · GPU 스케줄링 배지 (기존 기록으로 판정)":"진행 중 · 기존 발견·연습 기록이 자동 반영됩니다."),source,clubs,wiki);
  appendLifeAction("gpu-queue-open","GPU 줄서기 연습 열기");
  root.append(button("사전으로",book));
 }
 function academicClubCard(){
  const owner=++reviewGeneration,{counts,complete}=academicClubProgress();
  const official=el("a","학교 공식 동아리 안내");official.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 동아리 위키 (비공식)");wiki.href="https://www.namu.moe/w/포항공과대학교/동아리";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","학술 동아리 아이디어 발표회"),
   el("p","창작 의뢰 · 프로그래밍, IT 서비스, 경영전략 동아리를 알아보고 가상의 발표회를 준비하세요. GPU 줄서기는 자원 배분을 연습하는 게임이며 실제 공동 프로젝트나 시설 예약이 아닙니다."),
   el("p","생활 사전: POWER-ON, PoApper, MSSA "+counts.words+"/3 · 학생회관에서 발견"),
   el("p","가상 동아리 홍보왕과 대화 "+counts.talk+"/1"),
   el("p","GPU 줄서기 최고 "+counts.gpu+"/40점"),
   el("p",complete?"✓ 발표 준비 완료 · 학술 교류 배지 (기존 기록으로 판정)":"진행 중 · 발견, 대화 및 연습 기록이 자동 반영됩니다."),official,wiki);
  if(typeof PRPG.talkCampusFriend==="function"&&!counts.talk){
   const status=el("p","학생회관 주변에서 홍보왕과 대화하세요.");status.setAttribute("role","status");root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)academicClubCard();else if(result)status.textContent=result.text;
   }));
  }
  appendLifeAction("gpu-queue-open","GPU 줄서기 연습 열기");
  root.append(button("사전으로",book));
 }
 function instituteCard(){
  const owner=++reviewGeneration,{counts,complete}=instituteProgress();
  const source=(label,href)=>{const a=el("a",label);a.href=href;a.target="_blank";a.rel="noopener noreferrer";return a;};
  root.replaceChildren(el("h3","융합 연구기관 탐방"),
   el("p","창작 의뢰 · 나노 소재와 인공지능 연구 분야를 알아보고 가상 데이터를 분석한 뒤 GPU 자원을 배정하세요. 실제 공동 연구, 장비 이용 또는 시설 출입 허가가 아닙니다."),
   el("p","생활 사전: 나노융합기술원, 인공지능연구원 "+counts.words+"/2 · 연구동 또는 학술정보관에서 발견"),
   el("p","가상 연구원과 대화 "+counts.talk+"/1"),
   el("p","추세선 긋기 최고 "+counts.fit+"/300점"),el("p","GPU 줄서기 최고 "+counts.gpu+"/40점"),
   el("p",complete?"✓ 융합 연구 탐방 완료 · 융합 연구 배지 (기존 기록으로 판정)":"진행 중 · 발견, 대화 및 연습 기록이 자동 반영됩니다."),
   source("학교 공식 연구 인프라 안내","https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do"),
   source("인공지능연구원 공식 연구 안내","https://piai.postech.ac.kr/projects"),
   source("공개 교육·연구 위키 (비공식)","https://m.namu.moe/w/포항공과대학교/교육·연구"));
  if(typeof PRPG.talkCampusFriend==="function"&&!counts.talk){
   const status=el("p","연구원 가까이에서 대화하세요.");status.setAttribute("role","status");root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)instituteCard();else if(result)status.textContent=result.text;
   }));
  }
  appendLifeAction("fit-open","추세선 긋기 연습 열기");
  appendLifeAction("gpu-queue-open","GPU 줄서기 연습 열기");
  root.append(button("사전으로",book));
 }
 function fitFieldCard(){
  const owner=++reviewGeneration;
  const {counts,complete}=fitFieldProgress();
  const official=el("a","학교 공식 연구 인프라 안내");official.href="https://postech.ac.kr/kor/research-industry-academia/research_infrastructure.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","포항가속기연구소 공개 위키 (비공식)");wiki.href="https://ko.wikipedia.org/wiki/포항가속기연구소";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const hints=["research","library"].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","실험 데이터 취재 의뢰"),
   el("p","창작 의뢰 · 방사광은 물질 구조 연구에 활용됩니다. 가상 연구원과 인사하고 창작 산점도 네 개에 추세선을 맞춰 보세요. 실제 방사광 측정 자료, 연구 성적이나 시설 출입 허가가 아닙니다."),
   el("p","생활 사전: 포항가속기연구소, 박태준학술정보관 "+counts.words+"/2"),
   el("p","가상 연구원과 대화 "+counts.talk+"/1"),
   el("p","게임 내 발견 힌트: "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","추세선 긋기 최고 "+counts.fit+"/300점"),
   el("p",complete?"✓ 실험 데이터 취재 완료 · 데이터 분석 배지 (기존 기록으로 판정)":"진행 중 · 발견, 대화 및 연습 최고 기록이 자동 반영됩니다."),official,wiki);
  if(typeof PRPG.talkCampusFriend==="function"&&!counts.talk){
   const status=el("p","연구원 가까이에서 대화하세요.");status.setAttribute("role","status");root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)fitFieldCard();else if(result)status.textContent=result.text;
   }));
  }
  appendLifeAction("fit-open","추세선 긋기 연습 열기");
  root.append(button("사전으로",book));
 }
 // Optional fictional newsroom assignment, using existing culture field-note discoveries.
 // PBS official https://pbs.postech.ac.kr/ ; public wiki https://m.namu.moe/w/포항공과대학교%20방송국
 // Official clubs and university symbol pages are linked from the existing lexicon.
 let broadcastBest=0;
 function broadcastProgress(){
  syncWords();
  const old=read(BROADCAST_KEY);
  if(Number.isInteger(old)&&old>=0&&old<=3)broadcastBest=Math.max(broadcastBest,old);
  const words=broadcastIds.filter(has).length;
  return {words,best:broadcastBest,complete:words===3&&broadcastBest===3};
 }
 function broadcastResult(score,total){
  const {best,words}=broadcastProgress();
  if(total!==3||words!==3||!Number.isInteger(score)||score<0||score>3)return "유효하지 않은 복습 결과";
  broadcastBest=Math.max(best,score);
  let saved=true;
  try{localStorage.setItem(BROADCAST_KEY,JSON.stringify(broadcastBest));}catch{saved=false;}
  return score+"/3 정답 · 최고 "+broadcastBest+"/3"+(saved?" (이 기기에 저장)":" (저장 실패, 이번 실행에만 유지)");
 }
 function broadcastCard(){
  const owner=++reviewGeneration,{words,best,complete}=broadcastProgress();
  const source=el("a","PBS 공식 홈페이지");source.href="https://pbs.postech.ac.kr/";source.target="_blank";source.rel="noopener noreferrer";
  const wiki=el("a","공개 방송국 위키 참고 (비공식)");wiki.href="https://m.namu.moe/w/포항공과대학교%20방송국";wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","캠퍼스 방송 취재 의뢰"),
   el("p","창작 의뢰 · 학생회관과 지곡회관 또는 노벨동산 등에서 발견한 문화 사전을 바탕으로 가상 방송의 사실 확인을 연습하세요. 실제 PBS 활동, 방송 송출 또는 동아리 가입은 아닙니다."),
   el("p","생활 사전: PBS, BLUE PEANUTS, 백일홍 "+words+"/3"),
   el("p","방송 사실 확인 최고 "+best+"/3"),
   el("p",complete?"✓ 방송 취재 완료 · 캠퍼스 방송 배지":"진행 중 · 낱말 세 개를 발견하고 복습에서 모두 맞히세요."),source,wiki);
  const start=button("방송 사실 확인 시작",()=>{if(dialog.open&&owner===reviewGeneration&&broadcastProgress().words===3)review(broadcastIds,broadcastResult,broadcastCard);});
  start.disabled=words!==3;root.append(start,button("사전으로",book));
 }
 // Reuse the existing Gwanak-derived quizCard / review loop and broadcast score adapter.
 // Fictional hobby fair: real club fields, no actual meeting, membership or student data.
 let hobbyBest=0;
 function hobbyProgress(){
  syncWords();
  const old=read(HOBBY_KEY);
  if(Number.isInteger(old)&&old>=0&&old<=3)hobbyBest=Math.max(hobbyBest,old);
  const words=hobbyIds.filter(has).length,talks=read("postech.npc.talk.v1");
  const met=Array.isArray(talks)&&talks.includes("club");
  return {words,met,best:hobbyBest,complete:words===3&&met&&hobbyBest===3};
 }
 // The official festival includes booths and club performances. This tour,
 // its club games and thresholds are fictional, not an actual event programme.
 function festivalHobbyTourProgress(){
  return PRPG.festivalHobbyTourProgress(hobbyProgress().complete,festivalProgress().complete,
   read("postech.lexicon.hobby.match.best.v1"),read("postech.lexicon.hobby.star.best.v1"),read("postech.lexicon.hobby.storyboard.best.v1"));
 }
 function festivalHobbyTourCard(){
  const owner=++reviewGeneration,{counts,complete}=festivalHobbyTourProgress();
  const source=el("a","2026 해맞이한마당 공식 안내");source.href="https://sunrise.postech.ac.kr/sunrise/index.do";
  const wiki=el("a","공개 동아리 위키 참고 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";
  for(const a of [source,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  const go=fn=>()=>{if(dialog.open&&owner===reviewGeneration)fn();};
  root.replaceChildren(el("h3","해맞이 취미 체험 순례"),
   el("p","창작 연계 의뢰 · 봄 축제의 부스와 공연 문화에서 착안했습니다. 실제 세 동아리의 축제 참가나 운영 방식이 아닙니다."),
   el("p","취향 지도 배지 "+counts.hobby+"/1 · 봄 축제 취재 배지 "+counts.festival+"/1"),
   el("p","BGM 조각 "+counts.match+"/5개 · 별사랑 관측 "+counts.star+"/380점 · MANIA 콘티 "+counts.storyboard+"/12컷"),
   el("p",complete?"✓ 취미 체험 순례 완료 · 축제 탐험가 배지 (기존 기록으로 판정)":"진행 중 · 취향 지도에서 세 게임을 연습하고 봄 축제 부스 취재를 마치세요."),
   source,wiki,button("취향 지도 열기",go(hobbyCard)),button("봄 축제 취재 열기",go(festivalCard)),button("사전으로",go(book)));
 }
 function hobbyResult(score,total){
  const {words,met,best}=hobbyProgress();
  if(!met||words!==3||total!==3||!Number.isInteger(score)||score<0||score>3)return "유효하지 않은 복습 결과";
  hobbyBest=Math.max(best,score);
  let saved=true;
  try{localStorage.setItem(HOBBY_KEY,JSON.stringify(hobbyBest));}catch{saved=false;}
  return score+"/3 정답 · 최고 "+hobbyBest+"/3"+(saved?" (이 기기에 저장)":" (저장 실패, 이번 실행에만 유지)");
 }
 function hobbyCard(){
  const owner=++reviewGeneration,{words,met,best,complete}=hobbyProgress();
  const source=el("a","학교 공식 동아리 안내");source.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";
  const wiki=el("a","공개 동아리 위키 참고 (비공식)");wiki.href="https://d.namu.moe/w/포항공과대학교/동아리";
  for(const a of [source,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  root.replaceChildren(el("h3","취미분과 취재 · 취향 지도"),
   el("p","창작 활동 · 학생회관 주변에서 보드게임, 만화, 천체관측 동아리 정보를 발견하고 가상 홍보왕과 이야기한 뒤 서로의 취향을 연결하는 퀴즈에 도전하세요. 실제 행사나 가입 기록이 아닙니다."),
   el("p","생활 사전: BGM, MANIA, 별사랑 "+words+"/3"),el("p","동아리 홍보왕과 대화 "+(met?"1/1":"0/1")),
   el("p","취향 퀴즈 최고 "+best+"/3"),el("p",complete?"✓ 취미분과 취재 완료 · 취향 지도 배지":"진행 중 · 발견과 대화 후 세 문제를 모두 맞히세요."),source,wiki);
  if(!met&&typeof PRPG.talkCampusFriend==="function"){
   const status=el("p","홍보왕 근처에서 대화하세요.");status.setAttribute("role","status");
   root.append(status,button("근처 친구와 대화",()=>{
    if(!dialog.open||owner!==reviewGeneration)return;
    const result=PRPG.talkCampusFriend(w);
    if(result?.ok)hobbyCard();else if(result)status.textContent=result.text;
   }));
  }
  const start=button("취향 퀴즈 시작",()=>{
   if(!dialog.open||owner!==reviewGeneration)return;
   const progress=hobbyProgress();
   if(progress.words===3&&progress.met)review(hobbyIds,hobbyResult,hobbyCard);
  });
  start.disabled=words!==3||!met;
  const match=button("보드게임 조각 맞추기",()=>{if(dialog.open&&owner===reviewGeneration&&hobbyProgress().complete)hobbyMatchCard();});
  match.disabled=!complete;
  const starReady=typeof PRPG.createUmbrellaGame==="function"&&typeof PRPG.umbrellaRecord==="function";
  const star=button("별사랑 관측 카드",()=>{if(dialog.open&&owner===reviewGeneration&&hobbyProgress().complete&&starReady)hobbyStarCard();});
  star.disabled=!complete||!starReady;
  const starBest=starReady?PRPG.umbrellaRecord(0,read("postech.lexicon.hobby.star.best.v1")):0;
  const storyboard=button("MANIA 콘티 편집",()=>{if(dialog.open&&owner===reviewGeneration&&hobbyProgress().complete)hobbyStoryboardCard();});
  storyboard.disabled=!complete;
  const storyboardBest=PRPG.hobbyStoryboardRecord(0,read("postech.lexicon.hobby.storyboard.best.v1"));
  root.append(start,el("p","후속 창작 활동 · 조각 맞추기 최고 "+PRPG.hobbyMatchRecord(0,read("postech.lexicon.hobby.match.best.v1"))+"개"),match,
   el("p","별사랑 관측 카드 최고 "+starBest+"/400점"+(starBest>=380?" · 별빛 기록 도장":"")),star,el("p","MANIA 콘티 편집 최고 "+storyboardBest+"/12컷"+(storyboardBest===12?" · 콘티 완성 도장":"")),storyboard,button("사전으로",book));
 }
 // Native activity inside the existing life card; no new shell or network API.
 function hobbyMatchCard(){
  if(!dialog.open||!hobbyProgress().complete)return;
  const owner=++reviewGeneration,key="postech.lexicon.hobby.match.best.v1";
  const current=()=>dialog.open&&reviewGeneration===owner;
  let best=PRPG.hobbyMatchRecord(0,read(key)),game=null,last=null,lastInput=-1,shown=null,seenVisibility=visibilityEpoch;
  const heading=el("h3","보드게임 조각 맞추기"),status=el("p"),target=el("p"),feedback=el("p"),grid=el("div");
  status.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
  grid.setAttribute("role","group");grid.setAttribute("aria-label","가상 보드게임 조각");
  grid.style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px";
  const back=button("취향 지도로",()=>{if(current())hobbyCard();});
  const begin=button("40초 도전 시작",()=>{if(!current()||game)return;
   // Only matching needs a document visibility listener. Register once on first play,
   // not during friend/lexicon initialization; hidden RAF gaps cannot consume game time.
   if(!visibilityListening){document.addEventListener("visibilitychange",()=>{visibilityEpoch++;});visibilityListening=true;}
   seenVisibility=visibilityEpoch;
   game=PRPG.createHobbyMatchGame();game.start();render();requestAnimationFrame(frame);
  });
  root.replaceChildren(heading,el("p","BGM의 실제 보드게임 활동 분야에서 착안한 창작 게임입니다. 세트와 네 자리 코드가 모두 같은 조각을 찾으세요. 오답은 0.6초 동안 선택을 막고, 화면을 벗어나면 시간이 멈춥니다. 실제 동아리 규칙이나 가입 기록이 아닙니다."),el("p","최고 "+best+"개"),begin,back);
  function render(){
   if(!current()||!game)return;
   const st=game.state;
   status.textContent=Math.max(0,Math.ceil(40-st.clock))+"초 · "+st.n+"개 · 실수 "+st.wrong+"회";
   target.textContent="찾을 조각: "+st.task.room+" / "+st.task.code;
   feedback.textContent=st.sayT>0?st.say:"";
   if(shown===st.task){for(const b of grid.children)b.disabled=st.fz>0;return;}
   shown=st.task;
   grid.replaceChildren(...st.boxes.map((piece,i)=>{
    const task=st.task,b=button(piece.room+" / "+piece.code,()=>{
     if(!current()||document.hidden||game.state.over||game.state.task!==task||game.state.fz>0)return;
     const now=game.state.clock;if(lastInput>=0&&now-lastInput<.25)return;lastInput=now;
     game.tap(12+(i%4+.5)*84,112+(Math.floor(i/4)+.5)*58);render();
    });
    b.style="min-height:44px;min-width:0;white-space:normal;overflow-wrap:anywhere";
    return b;
   }));
   root.replaceChildren(heading,status,target,feedback,grid,back);
  }
  function frame(t){
   if(!current()||!game||game.state.over)return;
   if(seenVisibility!==visibilityEpoch){seenVisibility=visibilityEpoch;last=null;}
   if(document.hidden)last=null;
   else{
    if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;
    if(game.state.over){
     best=PRPG.hobbyMatchRecord(PRPG.hobbyMatchRecord(best,read(key)),game.state.n);
     let saved=true;try{localStorage.setItem(key,JSON.stringify(best));}catch{saved=false;}
     root.replaceChildren(heading,el("p",game.state.result),el("p","맞춘 조각 "+game.state.n+"개 · 최고 "+best+"개"+(saved?" (이 기기에 저장)":" (저장 실패)")),button("다시 도전",()=>{if(current())hobbyMatchCard();}),back);
     return;
    }
    render();
   }
   requestAnimationFrame(frame);
  }
 }
 // Direct reuse of the existing Gwanak campushappen.js umbrellaGame port
 // (activities.js createUmbrellaGame): identical memory rounds, distractors,
 // timing and scoring. Only fictional observation labels and local save differ.
 // Sources: https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do
 // https://d.namu.moe/w/포항공과대학교/동아리
 // Not an actual sky map, observation schedule, or club membership record.
 function hobbyStarCard(){
  if(!dialog.open||!hobbyProgress().complete||typeof PRPG.createUmbrellaGame!=="function")return;
  const owner=++reviewGeneration,key="postech.lexicon.hobby.star.best.v1";
  const current=()=>dialog.open&&reviewGeneration===owner;
  const heading=el("h3","별사랑 관측 카드"),status=el("p"),feedback=el("p");
  status.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
  const sectors=["북","북동","동","남동","남","남서","서","북서"],patterns=["⋆ 점 하나","⋆⋆ 나란히","△ 삼각형","◇ 마름모"],lights=["밝게","은은하게"];
  const describe=u=>sectors[u.c]+" · "+patterns[u.p]+" · "+lights[u.h];
  const record=PRPG.umbrellaRecord;
  let best=record(0,read(key)),game=null,last=null,signature="",seenVisibility=visibilityEpoch;
  const back=button("취향 지도로",()=>{if(current())hobbyCard();});
  const begin=button("관측 연습 시작",()=>{
   if(!current()||game)return;
   if(!visibilityListening){document.addEventListener("visibilitychange",()=>{visibilityEpoch++;});visibilityListening=true;}
   seenVisibility=visibilityEpoch;
   game=PRPG.createUmbrellaGame();game.start();render();requestAnimationFrame(frame);
  });
  root.replaceChildren(heading,el("p","별사랑의 천체관측 활동에서 착안한 창작 기억력 게임입니다. 가상의 관측 카드에서 방향, 모양, 밝기를 기억한 뒤 같은 카드를 찾으세요. 실제 별자리나 관측 일정은 아닙니다. 4라운드, 오답은 2초 차감."),el("p","최고 "+best+"/400점"),begin,back);
  function render(){
   if(!current()||!game)return;
   const st=game.state,sig=st.round+":"+st.ph;
   if(sig!==signature){
    signature=sig;
    const round=el("p","관측 "+(st.round+1)+"/4");
    if(st.ph==="show")root.replaceChildren(heading,round,status,el("p","기억할 관측 카드: "+describe(st.me)),feedback,back);
    else if(st.ph==="find"){
     const grid=el("div"),roundId=st.round;
     grid.setAttribute("role","group");grid.setAttribute("aria-label","가상 관측 카드 선택");
     grid.style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px";
     grid.append(...st.list.map((u,i)=>{
      const b=button(describe(u),()=>{
       if(!current()||document.hidden||game.state.over||game.state.round!==roundId||game.state.ph!=="find"||game.state.rt<=0)return;
       game.choose(i);render();
      });b.style="min-height:44px;white-space:normal;overflow-wrap:anywhere";return b;
     }));
     root.replaceChildren(heading,round,status,grid,feedback,back);
    }else root.replaceChildren(heading,round,status,feedback,back);
   }
   const label=st.score+"점 · "+(st.ph==="show"?"기억 "+Math.max(0,Math.ceil(st.pt))+"초":st.ph==="find"?"찾기 "+Math.max(0,Math.ceil(st.rt))+"초":"관측 결과");
   if(status.textContent!==label)status.textContent=label;
   const msg=st.sayT>0?(st.ph==="find"?"다른 카드예요 · 2초 차감":st.ph==="res"?(st.rt<=0?"관측 시간 종료":"관측 카드 일치!"):""):"";
   if(feedback.textContent!==msg)feedback.textContent=msg;
  }
  function frame(t){
   if(!current()||!game||game.state.over)return;
   if(seenVisibility!==visibilityEpoch){seenVisibility=visibilityEpoch;last=null;}
   if(document.hidden)last=null;
   else{
    if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;
    if(game.state.over){
     best=record(record(best,read(key)),game.state.score);
     let saved=true;try{localStorage.setItem(key,JSON.stringify(best));}catch{saved=false;}
     root.replaceChildren(heading,el("p","관측 완료 · "+game.state.score+"/400점"),el("p","최고 "+best+"/400점"+(best>=380?" · 별빛 기록 도장":"")+(saved?" (이 기기에 저장)":" (저장 실패)")),button("다시 도전",()=>{if(current())hobbyStarCard();}),back);
     return;
    }
    render();
   }
   requestAnimationFrame(frame);
  }
 }
 // Fictional storyboard assignment, based on MANIA's public comics/art activities.
 // https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do
 // https://popo.poapper.club/club/introduce/hobbyAndExhibition/MANIA
 // https://d.namu.moe/w/포항공과대학교/동아리
 function hobbyStoryboardCard(){
  if(!dialog.open||!hobbyProgress().complete)return;
  const owner=++reviewGeneration,key="postech.lexicon.hobby.storyboard.best.v1";
  const current=()=>dialog.open&&reviewGeneration===owner,record=PRPG.hobbyStoryboardRecord;
  const labels=["전경","인물","표정","동작","효과"],heading=el("h3","MANIA 콘티 편집"),status=el("p");
  status.setAttribute("role","status");
  let best=record(0,read(key)),game=null,last=null,shown=-1,seenVisibility=visibilityEpoch,finished=false;
  const back=button("취향 지도로",()=>{if(current())hobbyCard();});
  const begin=button("40초 콘티 편집 시작",()=>{
   if(!current()||game)return;
   if(!visibilityListening){document.addEventListener("visibilitychange",()=>{visibilityEpoch++;});visibilityListening=true;}
   seenVisibility=visibilityEpoch;game=PRPG.createHobbyStoryboardGame();game.start();render();requestAnimationFrame(frame);
  });
  root.replaceChildren(heading,el("p","MANIA의 만화·애니메이션 활동에서 착안한 창작 게임입니다. 12컷의 가상 편집 지시를 차례로 옮기세요. 보류는 건너뛰기를 선택합니다. 실제 동아리 작품이나 가입 기록이 아닙니다."),el("p","최고 "+best+"/12컷"),begin,back);
  function render(){
   if(!current()||!game||finished)return;
   const st=game.state;
   if(st.over){
    finished=true;best=record(record(best,read(key)),st.score);
    let saved=true;try{localStorage.setItem(key,JSON.stringify(best));}catch{saved=false;}
    root.replaceChildren(heading,el("p",st.result),el("p","편집 완료 · "+st.score+"/12컷"),el("p","최고 "+best+"/12컷"+(best===12?" · 콘티 완성 도장":"")+(saved?" (이 기기에 저장)":" (저장 실패)")),button("다시 도전",()=>{if(current())hobbyStoryboardCard();}),back);return;
   }
   status.textContent=Math.max(0,Math.ceil(40-st.clock))+"초 · "+(st.row+1)+"/12컷";
   if(shown===st.row)return;
   shown=st.row;const row=st.row,grid=el("div");
   grid.setAttribute("role","group");grid.setAttribute("aria-label","가상 콘티 연출 선택");
   grid.style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px";
   function choose(k){
    if(!current()||document.hidden||game.state.over||game.state.row!==row)return;
    if(k<0)game.key("0",true);else game.tap(200+(k+.5)*28,86+(row+.5)*27);
    render();
   }
   for(let i=0;i<labels.length;i++){const b=button(labels[i],()=>choose(i));b.style="min-height:44px";grid.append(b);}
   const skip=button("건너뛰기",()=>choose(-1));skip.style="min-height:44px";grid.append(skip);
   root.replaceChildren(heading,status,el("p","편집 지시: "+(st.ans[row]<0?"보류":labels[st.ans[row]])),grid,back);
  }
  function frame(t){
   if(!current()||!game||finished)return;
   if(seenVisibility!==visibilityEpoch){seenVisibility=visibilityEpoch;last=null;}
   if(document.hidden)last=null;
   else{if(last!==null)game.step(Math.min(.25,Math.max(0,(t-last)/1000)));last=t;render();}
   if(!finished)requestAnimationFrame(frame);
  }
 }
 // The official freshman orientation includes a team mission tour.
 // Game route and conversations are fictional, not the official event itinerary.
 function orientationCard(){
  reviewGeneration++;
  const {counts,complete}=orientationProgress();
  const official=el("a","무은재학부 공식 새내기새로배움터 안내");official.href="https://freshman.postech.ac.kr/freshman/ot/ot_detail.do";official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 총학생회 위키 참고 (비공식)");wiki.href="https://namu.moe/w/포항공과대학교/총학생회";wiki.target="_blank";wiki.rel="noopener noreferrer";
  const map=el("a","학교 공식 캠퍼스 지도");map.href=MAP;map.target="_blank";map.rel="noopener noreferrer";
  const hints=["student","rc","stairs","library"].map(id=>w.D.poi.find(p=>p.id===id)?.n).filter(Boolean);
  root.replaceChildren(el("h3","새내기 미션투어 취재 의뢰"),
   el("p","새내기새로배움터에는 캠퍼스 탐방과 협동 활동이 있다. 이 의뢰는 창작 미션이며 실제 새터 일정이나 선배의 실제 대화가 아닙니다."),
   el("p","생활 사전: 새준위, 78계단, 박태준학술정보관 "+counts.words+"/3"),
   el("p","게임 내 발견 힌트: "+(hints.join(" / ")||"현재 지도에 표시되지 않음")),
   el("p","계단 마스터 선배 또는 도서관 탐험가와 대화 "+counts.talk+"/1"),
   el("p",complete?"✓ 미션투어 취재 완료 · 새내기 길잡이 배지 (기존 기록으로 판정)":"진행 중 · 두 NPC 중 한 명에게 가까이 가서 생활 패널의 대화 버튼을 누르세요."),
   official,wiki,map,button("사전으로",book));
 }
 // Fictional RC community field assignment; the rumor uses the existing
 // location-based interaction and save, not an invented new minigame.
 function rcCard(feedback=""){
  const owner=++reviewGeneration;
  const {counts,complete}=rcProgress();
  const official=el("a","무은재학부 공식 RC 안내");official.href=RC;official.target="_blank";official.rel="noopener noreferrer";
  const wiki=el("a","공개 캠퍼스 위키 참고 (비공식)");wiki.href=WIKI;wiki.target="_blank";wiki.rel="noopener noreferrer";
  root.replaceChildren(el("h3","RC 공동생활 취재 의뢰"),
   el("p","창작 의뢰 · 기숙대학의 공동생활 문화를 알아보고 가상 룸메이트의 세탁 이야기를 수집하세요. 실제 학생의 일화나 생활관 출입 허가가 아닙니다."),
   el("p","생활 사전: RC(생활관 21동), 소셜키친 "+counts.words+"/2"),
   el("p","RC 세탁 실험 소문 "+counts.rumor+"/1 · 게임의 RC 장소 근처에서 아래 버튼 또는 생활 패널의 캠퍼스 소문 듣기를 이용하세요."),
   el("p",complete?"✓ RC 공동생활 취재 완료 · 공동생활 취재 배지 (기존 기록으로 판정)":"진행 중 · 발견과 창작 소문 기록이 자동 반영됩니다."),official,wiki);
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");root.append(status);
  if(typeof hearRumor==="function")root.append(button("RC 세탁 이야기 듣기",()=>{
   if(!dialog.open||owner!==reviewGeneration)return;
   const result=hearRumor("rc-laundry");
   if(result.ok)rcCard(result.text);else status.textContent=result.text;
  }));
  root.append(button("사전으로",book));
 }
 // Reuse the Gwanak friend dex's list of met NPCs with native DOM text nodes.
 // Historical conversations remain visible even if a POI disappears on a new map.
 function friendDexCard(feedback=""){
  const owner=++reviewGeneration;
  const {met,total,targets,clubMet,complete}=PRPG.friendDexProgress(PRPG.CAMPUS_CAST,read("postech.npc.talk.v1"),w.D.poi);
  const source=el("a","학교 공식 동아리 안내");source.href="https://www.postech.ac.kr/kor/college-life/student_organizations_and_clubs.do";source.target="_blank";source.rel="noopener noreferrer";
  root.replaceChildren(el("h3","캠퍼스 친구 수첩"),el("p","창작 인물 도감 · 실제 학생 정보가 아닌 게임 NPC와 나눈 첫 대화 기록입니다. 반복 대화로 점수를 얻거나 실제 동아리에 가입하지 않습니다."),
   el("p","만난 친구 "+met.length+"/"+total),
   el("p","동아리 홍보왕 포함 서로 다른 친구 3명과 대화 · "+(complete?"✓ 캠퍼스 인연 배지":"진행 중")),
   el("p","배지 진행: 서로 다른 친구 "+Math.min(met.length,3)+"/3 · 동아리 홍보왕 "+(clubMet?"1/1":"0/1")));
  const list=el("ul");
  met.forEach(n=>list.append(el("li",n.name+(n.hint?" · "+n.hint:" · 현재 지도에 해당 장소 없음"))));
  if(met.length)root.append(list);else root.append(el("p","아직 만난 친구가 없어요."));
  for(const n of met){
   if(!Object.hasOwn(PRPG.FRIEND_STORIES,n.id))continue;
   const story=PRPG.FRIEND_STORIES[n.id],progress=PRPG.friendStoryProgress(n.id,[n.id],read(story.key));
   root.append(button(n.name+" 이야기 · "+progress.stage+"/3",()=>{
    if(dialog.open&&owner===reviewGeneration)friendStoryCard(n.id);
   }));
  }
  if(targets.length){
   root.append(el("p","아직 만나지 않은 친구의 지도상 장소 힌트 · NPC 등장 여부는 지형에 따라 달라질 수 있습니다."));
   const next=el("ul");targets.forEach(n=>next.append(el("li",n.name+" · "+n.hint)));root.append(next);
  }
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");root.append(status);
  // Reuse the existing fictional NPC dialogue, never manufacture a contact from a POI.
  if(typeof PRPG.talkCampusFriend==="function")root.append(button("근처 친구와 대화",()=>{
   if(!dialog.open||owner!==reviewGeneration)return;
   const result=PRPG.talkCampusFriend(w);
   if(result?.ok)friendDexCard(result.text);else if(result)status.textContent=result.text;
  }));
  root.append(source,button("사전으로",book));
 }
 function friendStoryCard(id){
  reviewGeneration++;
  if(!Object.hasOwn(PRPG.FRIEND_STORIES,id)){friendDexCard();return;}
  const story=PRPG.FRIEND_STORIES[id];
  const progress=PRPG.friendStoryProgress(id,read("postech.npc.talk.v1"),read(story.key));
  if(!progress.met){friendDexCard();return;}
  root.replaceChildren(el("h3",story.title),
   el("p","창작 친구 이야기 · 기존 대화와 연습 최고 기록으로 세 장면을 열어요. 실제 학생의 일화나 친밀도 점수가 아니며, 기록을 반복 지급하지 않습니다."),
   el("p","이야기 "+progress.stage+"/3 · 연습 "+progress.best+"/"+story.goal+"점"),
   el("p","1. 첫 만남 · 친구에게 인사를 건넸어요."),
   el("p",progress.stage>=2?"2. 창작 대화 · "+story.first:"2. 연습 "+story.mid+"점에서 열립니다."),
   el("p",progress.stage>=3?"3. 창작 대화 · "+story.last:"3. 연습 "+story.goal+"점에서 열립니다."));
  // The original activity owns scoring, dialog lifecycle and persistent record.
  appendLifeAction(story.opener,story.action);
  const source=el("a","학교 공식 자료"),wiki=el("a","공개 위키 참고 (비공식)");
  source.href=story.source;wiki.href=story.wiki;
  for(const a of [source,wiki]){a.target="_blank";a.rel="noopener noreferrer";}
  root.append(source,wiki,button("친구 수첩으로",friendDexCard));
 }
 // Gwanak memes.js dictCard concept, using the existing POSTECH rumor collector.
 // The existing save and hear() are authoritative; no extra reward or save key.
 function rumorDexCard(feedback=""){
  const owner=++reviewGeneration;
  const records=read("postech.memes.v1"),seen=new Set(Array.isArray(records)?records:[]);
  const names=new Map(w.D.poi.map(q=>[q.id,q.n]));
  const got=PRPG.MEMES.filter(m=>seen.has(m.id)),missing=PRPG.MEMES.filter(m=>!seen.has(m.id));
  const reachable=missing.filter(m=>names.has(PRPG.rumorPlace(m,w.D.poi))).length;
  root.replaceChildren(el("h3","캠퍼스 소문 수첩"),
   el("p","창작 대사 도감 · 실제 학생의 발언이나 사건이 아닙니다. 기존 소문 듣기 기록만 반영합니다."),
   el("p","수집 "+got.length+"/"+PRPG.MEMES.length+" · 현재 지도에서 남은 수집 "+reachable+"개"));
  if(!missing.length)root.append(el("p","✓ 캠퍼스 소문 수집 완료"));
  else if(!reachable)root.append(el("p","✓ 현재 지도에서 수집 가능한 소문 완료 · 다른 지도 기록은 보존됩니다."));
  const status=el("p",typeof feedback==="string"?feedback:"");status.setAttribute("role","status");root.append(status);
  if(typeof hearRumor==="function")root.append(button("근처 소문 듣기",()=>{
   if(!dialog.open||owner!==reviewGeneration)return;
   const result=hearRumor(null,true);
   if(result.ok)rumorDexCard(result.text);else status.textContent=result.text;
  }));
  for(const m of [...got,...missing]){
   const row=el("p");
   if(seen.has(m.id)){
    row.append(el("strong",m.title),el("span"," · "+m.line+" (창작 대사)"));
    if(m.source){const a=el("a"," · 소재 참고");a.href=m.source;a.target="_blank";a.rel="noopener noreferrer";row.append(a);}
   }else row.append(el("span","미수집 · "+(names.get(PRPG.rumorPlace(m,w.D.poi))||"현재 지도에 해당 장소 없음")));
   root.append(row);
  }
  root.append(button("사전으로",book));
 }
 function book(){
  reviewGeneration++;syncWords();
  root.replaceChildren(el("p",`${S.w.length}/${W.length} 낱말 · 장소를 방문하거나 가까이에서 사전을 열면 실립니다. 학교 사실과 창작 농담은 구분합니다. 취재 수첩 · ${POSTECH_FIELD_NOTES.map(([name,ids])=>`${ids.every(has)?"✓ ":""}${name} ${ids.filter(has).length}/${ids.length}`).join(" · ")}`));
  const mission=clubProgress();root.append(button(mission.complete?"동아리 취재 의뢰 ✓":"동아리 취재 의뢰",clubCard));
  const fair=fairProgress();root.append(button(fair.complete?"동아리 박람회 순례 ✓":"동아리 박람회 순례",fairCard));
  const exhibit=exhibitionProgress();root.append(button(exhibit.complete?"전시분과 추억 액자 ✓":"전시분과 추억 액자",exhibitionCard));
  const hobby=hobbyProgress();root.append(button(hobby.complete?"취미분과 취재 ✓":"취미분과 취재",hobbyCard));
  const tour=festivalHobbyTourProgress();root.append(button(tour.complete?"해맞이 취미 체험 순례 ✓":"해맞이 취미 체험 순례",festivalHobbyTourCard));
  const war=scienceWarProgress();root.append(button(war.complete?"포카전 취재 의뢰 ✓":"포카전 취재 의뢰",scienceWarCard));
  const spectator=spectatorProgress();root.append(button(spectator.complete?"포카전 응원석 취재 의뢰 ✓":"포카전 응원석 취재 의뢰",spectatorCard));
  const exchange=scienceWarExchangeProgress();root.append(button(exchange.complete?"포카전 교류 취재 순례 ✓":"포카전 교류 취재 순례",scienceWarExchangeCard));
  const research=researchProgress();root.append(button(research.complete?"연구 생활 취재 의뢰 ✓":"연구 생활 취재 의뢰",researchCard));
  const basics=researchBasicsProgress();root.append(button(basics.complete?"연구 기본기 취재 의뢰 ✓":"연구 기본기 취재 의뢰",researchBasicsCard));
  const festival=festivalProgress();root.append(button(festival.complete?"해맞이한마당 부스 취재 의뢰 ✓":"해맞이한마당 부스 취재 의뢰",festivalCard));
  const stage=stageProgress();root.append(button(stage.complete?"해맞이한마당 무대 리허설 ✓":"해맞이한마당 무대 리허설",stageCard));
  const team=teamProgress();root.append(button(team.complete?"친구들과 단합대회 취재 의뢰 ✓":"친구들과 단합대회 취재 의뢰",teamCard));
  const sportsClub=sportsClubProgress();root.append(button(sportsClub.complete?"체육 동아리 교류 취재 ✓":"체육 동아리 교류 취재",sportsClubCard));
  const anniversary=anniversaryProgress();root.append(button(anniversary.complete?"개교 40주년 추억 취재 의뢰 ✓":"개교 40주년 추억 취재 의뢰",anniversaryCard));
  const rainy=rainyProgress();root.append(button(rainy.complete?"비 오는 날 도서관 취재 의뢰 ✓":"비 오는 날 도서관 취재 의뢰",rainyCard));
  const computing=computingProgress();root.append(button(computing.complete?"연구 컴퓨팅 취재 의뢰 ✓":"연구 컴퓨팅 취재 의뢰",computingCard));
  const academic=academicClubProgress();root.append(button(academic.complete?"학술 동아리 아이디어 발표회 ✓":"학술 동아리 아이디어 발표회",academicClubCard));
   const fit=fitFieldProgress();root.append(button(fit.complete?"실험 데이터 취재 의뢰 ✓":"실험 데이터 취재 의뢰",fitFieldCard));
  const institute=instituteProgress();root.append(button(institute.complete?"융합 연구기관 탐방 ✓":"융합 연구기관 탐방",instituteCard));
  
const broadcast=broadcastProgress();root.append(button(broadcast.complete?"캠퍼스 방송 취재 의뢰 ✓":"캠퍼스 방송 취재 의뢰",broadcastCard));
  const orientation=orientationProgress();root.append(button(orientation.complete?"새내기 미션투어 취재 의뢰 ✓":"새내기 미션투어 취재 의뢰",orientationCard));
  const rc=rcProgress();root.append(button(rc.complete?"RC 공동생활 취재 의뢰 ✓":"RC 공동생활 취재 의뢰",rcCard));
  const travel=travelProgress();root.append(button(travel.complete?"포항 귀향 길잡이 ✓":"포항 귀향 길잡이",travelCard));
  const postcard=postcardProgress();root.append(button(postcard.complete?"지곡연못에서 보내는 엽서 ✓":"지곡연못에서 보내는 엽서",postcardCard));
  const baseball=baseballProgress();root.append(button(baseball.complete?"타키온스의 낡은 야구공 ✓":"타키온스의 낡은 야구공",baseballCard));
  const friends=PRPG.friendDexProgress(PRPG.CAMPUS_CAST,read("postech.npc.talk.v1"),w.D.poi);
  root.append(button(friends.complete?"캠퍼스 친구 수첩 ✓":"캠퍼스 친구 수첩",friendDexCard));
  root.append(button("캠퍼스 소문 수첩",rumorDexCard));
  const practice=button("취재 복습 (3문제)",()=>review());
  practice.disabled=S.w.length<3;root.append(practice);
  if(practice.disabled)root.append(el("p","낱말 3개 이상을 발견하면 복습할 수 있어요."));
  const names=new Map(w.D.poi.map(q=>[q.id,q.n]));
  W.forEach((word,i)=>{const b=button(has(word[0])?word[1]:"아직 못 들은 말",()=>wordCard(i));b.disabled=!has(word[0]);
   const row=el("p");row.append(b);if(b.disabled){const hints=word[5].filter(id=>names.has(id)).map(id=>names.get(id));row.append(el("small",hints.length?" · "+hints.join(" / "):" · 현재 지도에 해당 장소가 표시되지 않음"));}root.append(row);});
 }
 dialog.append(title,root,close);document.body.append(dialog);document.querySelector("aside").append(open);
 dialog.addEventListener("close",()=>{
  reviewGeneration++;PRPG.keys.clear();
  const next=nextLifeAction;nextLifeAction=null;
  if(!dialog.open&&next&&next===document.getElementById(next.id)&&!next.disabled){next.focus();next.click();}
  else if(!dialog.open)open.focus();
 });
};

// Keep existing rumor collection intact; register alongside it in the same life panel.
{const initMemes=PRPG.initMemes;PRPG.initMemes=function(w){const hear=initMemes(w);PRPG.initCampusLexicon(w,hear);};}
