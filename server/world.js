/* 관악 상주 월드 (Gwanak persistent world) — 서버 핵심 로직.
   실행 환경과 무관한 순수 JS. node.js(ws)와 worker.js(Cloudflare Durable Object)가 이 파일을 감싼다.

   생각:
   - 캐릭터는 이름으로 서버에 저장된다. 학번+비밀번호 또는 비밀 토큰(브라우저에 보관)으로 다시 접속한다.
   - 접속하지 않은 캐릭터도 월드에 남아, 자기 역할 일정(sched)대로 캠퍼스를 오간다.
     위치 계산은 일정과 시각만으로 정해지는 결정적 계산이라 서버는 일정만 저장하고,
     각 브라우저가 같은 규칙으로 걸어 다니게 그린다(net.js offlinePos).
   - 다른 플레이어가 부재중 캐릭터를 만나면(인사, 쪽지) 그 캐릭터의 일기에 쌓이고,
     주인이 돌아오면 "부재중 일기"와 보상으로 받는다.
   - 공동 이벤트는 한국 시간 기준 일정으로 모두에게 같다: 매시 :20/:50 공동 보스, :00/:30 번개 모임.
   - 채널: 캐릭터 저장소는 하나, 실시간(위치, 채팅, 이모트, 공동 보스)은 채널별로 나눈다.
     한 채널 최대 CH_CAP명, 자동 배정은 자리가 남은 가장 붐비는 채널(같이 노는 맛).
   - 운영: 신고(3명 이상이 24시간 안에 신고하면 1시간 채팅 금지), 개인 차단(서버에 저장, 기기 무관),
     관리자 공지, 채팅 금지, 정지, 이름 바꾸기, 삭제(ADMIN_KEY가 있을 때 /admin), 본인 이름 바꾸기(7일에 한 번), 캐릭터 삭제.
   - 학번: 서버가 겹치지 않게 발급하거나, 학생이 자기 학번을 직접 넣을 수 있다(sidOwn).
     직접 넣은 학번은 다른 사람에게 "2023-1****"처럼 가려서 보여 주고, 본인에게만 전체를 준다.

   store 인터페이스: async get(k), async put(k,v), async list(prefix) -> [[k,v],...], async del(k)(없으면 put(k,null))
     키: "c:<id>" 캐릭터 기록(작게 유지, 전부 메모리에 올린다), "s:<id>" 세이브 묶음 {at, s}(접속할 때만 읽는다),
         "ev:bosses" "ev:meetup" "ev:chat" 공동 이벤트, 최근 채팅(서버가 잠들었다 깨도 이어지게), "meta:*" 공지, 신고.
   conn 인터페이스: send(str), close(code), 선택 keep(obj) — 서버가 잠들어도 남겨 둘 연결 상태(Cloudflare 휴면용).
     서버가 붙이는 conn.st 가 연결 상태. 깨어날 때는 open(conn, keep으로 남긴 값)으로 되살린다.

   비용 원칙(Cloudflare): 들어오는 메시지와 저장소 쓰기만 돈이 든다. 그래서
     - 가만히 있는 접속자는 아무것도 보내지 않아도 되게 한다(주변 위치는 서버가 기억했다가 알려 준다),
     - 메모리에만 두면 잠들 때 사라지는 것(보스 체력, 모임, 최근 채팅, 비밀번호 잠금)은 저장소에 둔다,
     - 세이브 묶음은 캐릭터 기록과 따로 두어 깨어날 때 전부 읽지 않는다.
   서버에 setInterval/setTimeout을 두지 않는다(휴면을 막는다). 시계는 tick()을 메시지와 알람이 부른다.
*/
import { Ranks } from "./rank.js";
import { Cup, CUP_GAP } from "./cup.js";
import { Siege } from "./siege.js";
import { Firsts } from "./firsts.js";
import { SharedVehicles } from "./vehicles.js";
const VERSION = 4;                    // 3: 휴면 대응, 일기 확인(diaryAck), 중복 접속 정리(kicked), 세이브 충돌(conflict), "ping"/"pong"
                                      // 랭킹(rank.js): welcome에 lb:1, "score"(점수 보고)와 "rank"(순위 요청). 버전 번호는 그대로(옛 클라이언트는 모른 채 지나간다)
                                      // 4: 위치 묶음 "ps"(hello v>=4인 클라이언트에게만, 옛 클라이언트는 "p" 하나씩), 속도(vx, vz) 전달
const PS_V = 4;                       // 이 버전 이상 클라이언트만 묶음 "ps"를 안다
const P_FLUSH = 150;                  // 위치는 채널마다 모아서 이 간격(ms)으로 한 번에 보낸다
const P_FAR = 130, P_FAR_MS = 1000;   // 이보다 먼 사람의 걷는 위치는 받는 사람마다 1초에 한 번만(멈춤, 상태 바뀜은 바로)
const CLOCK_MS = 10000; // Online shared clock: fixed 1x, day and night.
const MAX_CHARS = 5000;               // 캐릭터가 이보다 많아지면 오래 안 온 캐릭터부터 정리한다
const PRUNE_AFTER = 60 * 864e5;       // 정리 대상: 60일 넘게 접속하지 않은 캐릭터(정지된 캐릭터는 남긴다)
const FREE_REQ = 100000;              // Cloudflare 무료 요금제의 하루 요청 한도(UTC 기준 하루)
// 오늘의 공동 목표: 모두의 행동을 합쳐서 채운다(날마다 하나, 한국 시간 자정에 바뀜). 따로 메시지를 받지 않고 서버가 이미 아는 것만 센다.
const GOALS = [
  { k: "walk", name: "다 같이 관악 30km 걷기", target: 30000, unit: "m" },
  { k: "greet", name: "인사, 하트, 쪽지 25번 나누기", target: 25, unit: "번" },
  { k: "boss", name: "공동 보스 3마리 잡기", target: 3, unit: "마리" },
];
// 캠퍼스 포스트잇: 서 있는 자리에 짧은 글을 남기면 지나가는 사람이 읽고 하트를 준다(모든 채널 공통, 7일 뒤 사라짐)
const MARK_MAX = 150, MARK_MINE = 3, MARK_EVERY = 5 * 60e3, MARK_TTL = 7 * 864e5;
const MAX_CONNS = 400;                // 한 캠퍼스(Durable Object 하나)에 동시에 붙을 수 있는 연결 수
const MAX_SAVE = 96 * 1024;           // 세이브 JSON 최대 크기
const AOI = 260;                      // 위치를 전달할 반경(m)
const NEAR_CHAT = 70;                 // 근처 채팅 반경(m)
const MAX_LIST = 240;                 // 접속 때 내려주는 캐릭터 수
const CH_CAP = 40;                    // 채널 하나 최대 인원
const MAX_CH = 30;                    // 채널 번호 상한
const RENAME_EVERY = 7 * 864e5;       // 본인 이름 바꾸기 간격
const SID_EVERY = 30 * 864e5;         // 본인 학번 바꾸기 간격
// 같이 놀기 전달 메시지 종류와 연결별 간격(ms): 초대(inv)와 답(acc/no), 손 흔들기, 파티 초대(pinv), 파티 명단(pset), 파티 나가기, 파티 채팅
const PAL_RELAY = { inv: 3000, acc: 800, no: 800, wave: 1500, pinv: 3000, pset: 600, pleave: 600, pchat: 1000 };
const REPORT_N = 3, REPORT_WIN = 864e5, AUTO_MUTE = 60 * 60e3;
const ROLES = [
  "student", "grad", "prof", "staff", "hiker", "driver", "cat", "cook", "rider", "guard", "duck", "president", "exchange", "gosi", "alum", "visitor", "resident", "pungsu",
  "monk", "pastor", "rotc", "butler", "librarian", "squirrel", "creator", "clicker", "clubpres", "gardener", "catphoto", "stargazer", "menuchef", "tourguide", "tutor", "reporter", "cheer", "lostfound", "busker", "yaksuman"
];
// 총장(president)은 권능이 많은 디버그 캐릭터: 순위에서 빼고, 공동 보스 피해는 보통 사람 상한으로 둔다(권능은 각자 화면 안에서만)
const DEBUG_ROLES = new Set(["president"]);
// 총장 비밀번호 기본값: 원문 대신 PBKDF2-SHA256(10만 번) 해시만 둔다(공개 저장소). 서버 시크릿 PRESIDENT_KEY가 있으면 그것이 우선.
const PRES_HASH = { salt: "", it: 100000, h: "" };
async function pbkdf2(key, salt, it) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: it }, k, 256));
}

const BAD = [
  "시발", "씨발", "씨바", "씨빨", "시빨", "시바", "쉬발", "슈발", "썅", "병신", "븅신", "빙신",
  "좆", "존나", "졸라", "개새", "미친놈", "미친년", "니미", "엠창", "느금", "지랄", "꺼져", "닥쳐",
  "보지", "자지", "꼬추", "고추", "유두", "강간", "성폭행", "야동", "포르노", "변태",
  "섹스", "셕스", "색스", "쌕스", "쎅스", "쎅쓰", "섹쓰", "색쓰", "성교", "자위", "딸딸이", "창녀", "걸레",
  "일베", "운지", "이기야", "노무현", "김일성", "김정은",
  "fuck", "shit", "bitch", "cunt", "dick", "cock", "pussy", "penis", "vagina", "porn", "rape", "nigger", "faggot"
];
// 자음·특수문자·영문 마스킹 우회 차단 정규식 (예: 섹x, 섹X, 색x, 쎅x, 섹스, s.e.x, ㅅㅂ, ㅂㅅ, ㅈㄹ, ㅅㄲ, ㅈ같, ㅅㅅ 등)
const BAD_RE = /(?:[섹셕색쌕쎅섻][스쓰ㅅxX*×○●□■♡♥?~_-]|[sS][._\-*]*[eE3][._\-*]*[xX]|[fF][._\-*]*[uU*][._\-*]*[cC][._\-*]*[kK]|ㅅ[._\-*]*ㅂ|ㅂ[._\-*]*ㅅ|ㅈ[._\-*]*ㄹ|ㅅ[._\-*]*ㄲ|ㅈ[._\-*]*같|보[._\-*]*지|자[._\-*]*지|강[._\-*]*간|성[._\-*]*교)/i;
// 이름(아이디) 전용 추가 차단: 앞뒤가 영문이 아닌 단독 'sex', 단독 '섹'/'쎅'/'섻', 반복 자음 욕설 등
const BAD_NAME_RE = /(?:^|[^a-z])sex(?:$|[^a-z])|[쎅섻]|^섹$|[섹셕색쌕쎅][스쓰ㅅxX0-9*×○●□■♡♥?~_.-]|ㅅㅅ|야스|조건만남|오피|키스방|토토|바카라/i;
const RESERVED = ["관리자", "운영자", "admin", "gm", "운영", "system", "시스템", "총장"];
/* 건의함: 로그인 없이 남기는 짧은 건의. 공개 저장소(suggestions/)로 옮겨지므로 연락처, 학번, 링크처럼 보이는 것은 받는 자리에서 가린다 */
const SUG_KINDS = ["joke", "meme", "place", "bug", "etc"];
const SUG_KEEP = 2000, SUG_DAY_CAP = 400, SUG_GAP = 20000, SUG_PER_DAY = 12;
const scrub = s => clean(String(s)).replace(/https?:\/\/\S+|www\.\S+/gi, "[링크]").replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[메일]").replace(/\d[\d\s-]{6,}\d/g, "[번호]");
const sugKey = seq => "sg:" + String(seq).padStart(8, "0");
const REASONS = { abuse: "욕설, 괴롭힘", spam: "도배", name: "불쾌한 이름", cheat: "부정행위", privacy: "개인정보 노출", etc: "기타" };
const BOSSES = [
  { k: "midterm", name: "중간고사 괴물", hp: 400 },
  { k: "deadline", name: "마감 리퍼", hp: 380 },
  { k: "queue", name: "학식 줄 드래곤", hp: 420 },
  { k: "shuttle", name: "셔틀 대기열 히드라", hp: 450 },
  { k: "storm", name: "과제 폭풍", hp: 360 },
  { k: "wifi", name: "와이파이 끊김 유령", hp: 340 },
];
// 장소 이름만 서버가 정하고 좌표는 클라이언트가 지도에서 찾는다(net.js PLACES)
const SPOTS = ["박태준학술정보관","학생회관","지곡연못","대학본관"];
// 공동 보스 장소 좌표(net.js place()와 같은 값, 미터). 비어 있으면 거리 확인만 건너뜀
const BOSS_XZ = {};

const now = () => Date.now();
const KST = 9 * 3600e3;
const kst = (t = now()) => { const d = new Date(t + KST); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), m: d.getUTCMinutes(), wd: d.getUTCDay() }; };
const pad = n => String(n).padStart(2, "0");
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const clampStr = (s, n) => { const r = String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").trim().slice(0, n); return r && r.charCodeAt(r.length - 1) >= 0xd800 && r.charCodeAt(r.length - 1) <= 0xdbff ? r.slice(0, -1) : r; };
const num = (v, lo, hi, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const clean = s => {
  let o = String(s == null ? "" : s);
  for (const w of BAD) o = o.split(w).join("♡".repeat(Math.min(3, w.length)));
  o = o.replace(new RegExp(BAD_RE.source, "gi"), "♡♡");
  return o;
};

function hex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join(""); }
function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }
async function sha(s) { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))); }

function isBadName(raw) {
  const low = String(raw || "").toLowerCase().replace(/\s/g, "");
  const stripped = low.replace(/[._-]/g, "");
  if (BAD.some(w => low.includes(w) || stripped.includes(w))) return true;
  if (RESERVED.some(w => low.includes(w) || stripped.includes(w))) return true;
  if (BAD_RE.test(low) || BAD_RE.test(stripped) || BAD_NAME_RE.test(low) || BAD_NAME_RE.test(stripped)) return true;
  return false;
}

function validName(n) {
  n = clampStr(n, 12).replace(/\s+/g, " ");
  if (n.length < 2) return [null, "이름은 2~12자로 지어 주세요."];
  if (!/^[가-힣A-Za-z0-9_ .-]+$/.test(n)) return [null, "이름에는 완성된 한글, 영문, 숫자, _ . - 만 쓸 수 있어요."];
  if (isBadName(n)) return [null, "그 이름은 쓸 수 없어요."];
  return [n, null];
}

/* 학번(신분 번호): 서울대 학번처럼 "입학연도-5자리". 서버가 발급할 때는 첫 자리로 신분을 나눈다(게임 안의 약속).
   1 학부생, 2 대학원생, 3 교환학생, 4 동문, 5 교수, 6 교직원, 지킴이, 사서, 7 셔틀 기사, 조리원, 라이더, 정원사, 메뉴 셰프, 분실물, 8 등산객, 고시생, 견학생, 주민, 스님, 목사, 크리에이터, 사진가, 약수터(방문증), 9 고양이, 오리, 다람쥐, 풍수사
   학생이 직접 넣는 학번(sidOwn)은 이 약속을 따르지 않아도 된다. */
const SID_HEAD = {
  student: 1, grad: 2, prof: 5, staff: 6, driver: 7, cook: 7, hiker: 8, cat: 9, rider: 7, guard: 6, duck: 9, president: 0, exchange: 3, alum: 4, gosi: 8, visitor: 8, resident: 8, pungsu: 9,
  monk: 8, pastor: 8, rotc: 1, butler: 1, librarian: 6, squirrel: 9, creator: 8, clicker: 1, clubpres: 1, gardener: 7, catphoto: 8, stargazer: 1, menuchef: 7, tourguide: 1, tutor: 1, reporter: 1, cheer: 1, lostfound: 7, busker: 1, yaksuman: 8
};
const SID_LABEL = {
  student: "학번", grad: "학번", prof: "교번", staff: "사번", driver: "사번", cook: "사번", hiker: "방문증", cat: "명찰", rider: "사번", guard: "사번", duck: "명찰", president: "임명번호", exchange: "학번", alum: "동문 번호", gosi: "방문증", visitor: "방문증", resident: "방문증", pungsu: "부적 번호",
  monk: "수행 번호", pastor: "방문증", rotc: "후보생 번호", butler: "학번", librarian: "사번", squirrel: "명찰", creator: "방문증", clicker: "학번", clubpres: "학번", gardener: "사번", catphoto: "방문증", stargazer: "학번", menuchef: "사번", tourguide: "학번", tutor: "학번", reporter: "기자증 번호", cheer: "학번", lostfound: "사번", busker: "학번", yaksuman: "방문증"
};
const SID_RE = /^(19|20)\d{2}-\d{5}$/;
const normSid = s => clampStr(s, 12).replace(/\s/g, "").replace(/^(\d{4})(\d{5})$/, "$1-$2");
function validOwnSid(s) {
  s = normSid(s);
  if (!SID_RE.test(s)) return [null, "학번은 2023-12345 모양(입학연도 4자리-숫자 5자리)으로 넣어 주세요."];
  const y = +s.slice(0, 4), cy = kst().y;
  if (y < 1946 || y > cy + 1) return [null, `입학연도는 1946~${cy + 1} 사이여야 해요.`];
  if (/^\d{4}-(\d)\1{4}$/.test(s)) return [null, "그 학번은 쓸 수 없어요."];
  return [s, null];
}
const maskSid = s => s ? s.slice(0, 6) + "****" : s;
// 같은 이름끼리 구분하는 짧은 꼬리표: 게임 학번이면 뒤 4자리, 직접 넣은 학번이면 id에서 만든 4글자(진짜 학번을 드러내지 않게)
const tagOf = c => c.sidOwn || !c.sid ? (hash(c.id).toString(36) + "0000").slice(0, 4) : c.sid.slice(-4);
const validPin = p => typeof p === "string" && /^\d{4,6}$/.test(p) && !/^(\d)\1+$/.test(p) && !["1234", "12345", "123456", "4321", "0000"].includes(p);

function sanitizeSched(a) {
  if (!Array.isArray(a)) return [];
  return a.slice(0, 10).map(s => ({ h: num(s && s.h, 0, 23) | 0, m: num(s && s.m, 0, 59) | 0, b: clampStr(s && s.b, 30), what: clampStr(s && s.what, 16) }))
    .filter(s => s.b).sort((p, q) => p.h * 60 + p.m - (q.h * 60 + q.m));
}
function sanitizeLook(l) {
  l = l && typeof l === "object" ? l : {};
  const col = v => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) ? v : null;
  const o = { body: col(l.body) || "#3f6fb5", hair: col(l.hair) || "#2b2118", hat: clampStr(l.hat, 12), acc: clampStr(l.acc, 12) };
  // 꾸미기(custom.js): 색은 #rrggbb, 종류는 짧은 영문 id만 받는다
  for (const k of ["skin", "top", "bot", "shoe", "hatc", "packc", "accc"]) { const v = col(l[k]); if (v) o[k] = v; }
  for (const k of ["kind", "hs", "fit", "face", "back", "hand", "bt", "foot", "neck", "pet", "fx"]) { if (typeof l[k] === "string" && /^[a-z0-9]{1,12}$/.test(l[k])) o[k] = l[k]; }
  if (typeof l.h === "number" && l.h >= 0.85 && l.h <= 1.15) o.h = Math.round(l.h * 100) / 100;
  if (typeof l.w === "number" && l.w >= 0.85 && l.w <= 1.2) o.w = Math.round(l.w * 100) / 100;
  return o;
}

// 다른 사람에게 보이는 공개 정보가 바뀌었는지 볼 때 쓰는 열쇠
const pubKey = c => JSON.stringify([c.role, c.roleName, c.rank, c.lv, c.title, c.look, c.home, c.sched, c.dept]);

export class World {
  #testParkingIds; // Only isolated protocol and loopback transport tests opt in.
  #testParkingIdentity;
  constructor(store, opts = {}) {
    this.store = store;
    this.conns = new Set();
    this.members = new Map();    // 채널 -> 인증된 연결. 같은 캐릭터의 옛 클라이언트 탭도 각각 위치를 받는다.
    this.restoreViews = new Set(); // 휴면에서 돌아온 채널은 다음 입력 때만 근처 목록을 복구한다.
    this.byId = new Map();       // 캐릭터 id -> 가장 최근 연결
    this.liked = new Set();      // "보낸이>받는이:날짜" 하루 한 번 하트
    this.made = [];              // 최근 1분 동안 만들어진 캐릭터 시각
    this.evReady = null;
    this.cache = { board: null, boardAt: 0, recent: null, recentAt: 0 };
    this.usage = { day: "", msgs: 0, conns: 0, prev: null }; this.uAt = 0; this.uN = 0;   // 오늘 들어온 메시지, 연결 수(요금 어림)
    this.pruneAt = 0;
    this.goal = null; this.goalAt = 0;   // 오늘의 공동 목표 {day,k,name,target,unit,val,by:{id:기여},done}
    this.marks = []; this.marksAt = 0;   // 캠퍼스 포스트잇
    this.chars = new Map();      // id -> record (메모리 캐시)
    this.byName = new Map();     // 소문자 이름 -> Set(id). 이름은 겹쳐도 된다(학번, 꼬리표로 구분)
    this.bySid = new Map();      // 학번 -> id
    this.fails = new Map();      // 없는 학번에 대한 비밀번호 시도(있는 학번은 기록 c.fail에 저장)
    this.ready = null;
    this.bosses = new Map();     // 채널 -> 현재 공동 보스
    this.meetup = null;          // 현재 번개 모임(모든 채널 공통 장소, 시간)
    this.log = opts.log || (() => {});
    this.adminKey = opts.adminKey || "";
    this.presKey = opts.presidentKey || "";   // 총장 비밀번호(PRESIDENT_KEY 시크릿). 없으면 PRES_HASH와 비교
    this.presFail = new Map();   // 연결별 실패 + 전체 실패
    this.presFailAll = { n: 0, until: 0 };
    this.adminFail = { n: 0, until: 0 };
    this.chatLogs = new Map();   // 채널 -> 최근 전체 채팅 30개(새 접속자에게)
    this.notice = null;          // 관리자 공지 {m, until, at}
    this.reports = [];           // 최근 신고 200개
    this.sugSeq = 0;             // 건의 일련번호(저장 키 sg:00000001 …  "s:"는 세이브 묶음이 쓴다)
    this.sugReady = null;
    this.sugDay = { d: -1, n: 0, by: new Map() };   // 오늘 받은 수, 보낸 곳별 횟수(메모리에만 둔다)
    this.rateDay = { d: -1, by: new Map(), n: 0 };   // 놀이 좋아요, 싫어요: 오늘 보낸 곳별 표(메모리에만)
    this.sugLast = [];           // 최근 건의 글 50개(같은 글 도배 막기)
    // 위치 묶음: 채널 -> {last: 마지막 전송 시각, q: 갱신된 연결, due: 예약된 전송 시각}
    // 보낼 때가 안 됐으면 짧은 일회성 타이머(P_FLUSH 이하) 하나만 건다. 위치 메시지가 올 때만 생기고 곧 끝나므로 휴면을 막지 않는다
    // (Durable Object는 마지막 일이 끝나고 10초쯤 조용해야 잠든다). 반복 타이머(setInterval)는 여전히 쓰지 않는다.
    this.pq = new Map();
    this.defer = opts.defer || ((f, ms) => setTimeout(f, ms));
    this.pstat = { in: 0, out: 0, fl: 0, ms: 0, since: now() };   // 깨어난 뒤 위치 메시지 통계(/health)
    this.vehicles = new SharedVehicles(this, opts.parkedOrigins);
    if (opts.testParkingRides === true && !opts.parkedOrigins?.length) throw new TypeError("Test rides require a nonempty trusted parking catalog");
    this.#testParkingIds = opts.testParkingRides === true ? new Set(opts.parkedOrigins.map(row => row.id)) : null;
    this.#testParkingIdentity = this.#testParkingIds ? opts.testParkingIdentity || undefined : undefined;
    this.ranks = new Ranks(this);  // 랭킹: 순위, 점수 메시지가 처음 올 때만 "r:"를 읽는다
    this.cup = new Cup(this);      // 단과대 대항전, 동아리 리그, 월드 이벤트 기여(cup.js). 점수 메시지가 처음 올 때만 읽는다
    this.siege = new Siege(this);  // 캠퍼스 거점 쟁탈전(siege.js). 쟁탈전 메시지가 처음 올 때만 읽는다
    this.firsts = new Firsts(this); // 캠퍼스 최초 달성 공지(firsts.js)
  }
  isDebug(c) { return DEBUG_ROLES.has(c.role); }
  tagOf(c) { return tagOf(c); }
  /* 공동 이벤트, 채팅만 읽는다(가볍다). 알람으로 깨어났을 때는 이것만으로 충분하다. */
  initEv() {
    if (!this.evReady) this.evReady = (async () => {
      const keys = ["ev:bosses", "ev:meetup", "meta:usage", "meta:pruneAt", "ev:goal", "ev:marks", "ev:chat"];
      const [bosses, meetup, usage, pruneAt, goal, marks, chat] = this.store.getMany
        ? await this.store.getMany(keys)
        : await Promise.all(keys.map(key => this.store.get(key)));
      if (bosses && typeof bosses === "object") for (const [ch, boss] of Object.entries(bosses)) if (boss && boss.id) this.bosses.set(+ch, boss);
      if (meetup && meetup.id) this.meetup = meetup;
      if (usage && usage.day) { this.usage = { ...usage, msgs: (usage.msgs || 0) + this.usage.msgs, conns: (usage.conns || 0) + this.usage.conns }; this.usageDay = undefined; }
      this.pruneAt = pruneAt || 0;
      if (goal && goal.day) this.goal = goal;
      if (Array.isArray(marks)) this.marks = marks;
      if (chat && typeof chat === "object") for (const [ch, log] of Object.entries(chat)) if (Array.isArray(log)) this.chatLogs.set(+ch, log);
    })().catch(e => { this.evReady = null; throw e; });
    return this.evReady;
  }
  async purgeBadNames() {
    const removed = [];
    for (const c of [...this.chars.values()]) {
      if (!validName(c.name)[0]) {
        removed.push({ id: c.id, name: c.name, sid: c.sid });
        await this.removeChar(c, "사용할 수 없는 이름(금칙어, 초성)이라 캐릭터가 삭제됐어요.");
      }
    }
    if (removed.length) this.log(`purgeBadNames: removed ${removed.length} characters (${removed.map(x => x.name).join(", ")})`);
    return removed;
  }
  init() {
    if (!this.ready) this.ready = (async () => {
      await this.initEv();
      for (const [, c] of await this.store.list("c:")) { if (c && c.id && c.name) { this.chars.set(c.id, c); this.nameAdd(c); if (c.sid) this.bySid.set(c.sid, c.id); } }
      await this.purgeBadNames();
      for (const c of this.chars.values()) {
        let ch = false;
        if (!c.sid) { c.sid = this.newSid(c.role, c.created); this.bySid.set(c.sid, c.id); ch = true; }   // 학번이 없던 옛 캐릭터
        if ("save" in c) {   // 옛 형식: 세이브 묶음이 기록 안에 있었다 → 따로 옮긴다
          if (typeof c.save === "string") await this.store.put("s:" + c.id, { at: c.saveAt || c.lastSeen || now(), s: c.save });
          delete c.save; ch = true;
        }
        if (ch) await this.persist(c);
      }
      try { this.notice = (await this.store.get("meta:notice")) || null; } catch (e) {}
      try { this.reports = (await this.store.get("meta:reports")) || []; } catch (e) {}
      this.log(`world: ${this.chars.size} characters loaded`);
    })().catch(e => { this.ready = null; throw e; });
    return this.ready;
  }
  async persist(c) { c.pAt = now(); await this.store.put("c:" + c.id, c); }
  async blob(id) { const v = await this.store.get("s:" + id); return v && typeof v.s === "string" ? v : null; }
  /* ── 요금 어림: 들어온 메시지 20개 = 요청 1건, 연결 1번 = 1건. 하루는 UTC 기준(Cloudflare 한도가 그렇게 돈다) ── */
  count(kind) {
    const t = now(), day = Math.floor(t / 864e5), u = this.usage;
    if (this.usageDay !== day) {
      this.usageDay = day;
      const date = new Date(t).toISOString().slice(0, 10);
      if (u.day !== date) { if (u.day) u.prev = { day: u.day, req: this.reqOf(u) }; u.day = date; u.msgs = 0; u.conns = 0; }
    }
    u[kind]++; this.uN++;
    if (this.evReady && (t - this.uAt > 60000 || this.uN >= 400)) this.saveUsage();   // 저장은 1분에 한 번쯤만(쓰기도 요금이라)
  }
  reqOf(u) { return (u.conns || 0) + Math.ceil((u.msgs || 0) / 20); }
  saveUsage() { if (!this.uN) return; this.uN = 0; this.uAt = now(); Promise.resolve(this.store.put("meta:usage", this.usage)).catch(e => this.log("usage " + e)); }
  usagePub() { const u = this.usage, req = this.reqOf(u); return { day: u.day, req, msgs: u.msgs, conns: u.conns, limit: FREE_REQ, pct: Math.round(req / FREE_REQ * 1000) / 10, prev: u.prev || null }; }

  /* ── 하루 한 번 하는 일(알람이 부른다): 캐릭터가 너무 많으면 오래 안 온 캐릭터를 정리 ──
     MAX_CHARS를 넘었을 때만, 60일 넘게 안 온 캐릭터 중 (세이브 없는 Lv 1 먼저) 오래된 순으로, 한 번에 300명까지. */
  async maintain() {
    await this.initEv(); this.saveUsage();
    if (now() - this.pruneAt < 864e5) return 0;
    this.pruneAt = now(); await this.store.put("meta:pruneAt", this.pruneAt);
    await this.init();
    await this.purgeBadNames();
    const target = Math.floor(MAX_CHARS * 0.9); if (this.chars.size <= MAX_CHARS) return 0;
    const old = [...this.chars.values()].filter(c => !c.banned && !this.byId.has(c.id) && now() - (c.lastSeen || c.created || 0) > PRUNE_AFTER)
      .sort((a, b) => ((a.saveAt || a.lv > 1 ? 1 : 0) - (b.saveAt || b.lv > 1 ? 1 : 0)) || (a.lastSeen || 0) - (b.lastSeen || 0));
    let n = 0;
    for (const c of old) { if (this.chars.size <= target || n >= 300) break; await this.removeChar(c, "오래 접속하지 않아 정리된 캐릭터예요."); n++; }
    if (n) this.log(`prune: ${n} characters removed, ${this.chars.size} left`);
    return n;
  }
  /* ── 오늘의 공동 목표 ── */
  ensureGoal() {
    const day = Math.floor((now() + KST) / 864e5);
    if (this.goal && this.goal.day === day) return this.goal;
    const g = GOALS[hash("goal" + day) % GOALS.length];
    this.goal = { day, k: g.k, name: g.name, target: g.target, unit: g.unit, val: 0, by: {}, done: false };
    const cut = now() - MARK_TTL, n = this.marks.length; this.marks = this.marks.filter(x => x.at > cut); if (this.marks.length !== n) this.saveEv("marks");   // 하루 한 번 오래된 포스트잇 치우기
    this.saveEv("goal"); return this.goal;
  }
  goalAdd(kind, id, n) {
    const g = this.ensureGoal(); if (g.k !== kind || g.done || !(n > 0)) return;
    g.val += n; if (g.by[id] != null || Object.keys(g.by).length < 500) g.by[id] = (g.by[id] || 0) + n;
    const t = now();
    if (g.val >= g.target) {
      g.done = true; this.saveEv("goal");
      for (const k of this.conns) if (k.st.id) try { k.send(JSON.stringify({ t: "goalDone", goal: this.goalPub(k.st.id) })); } catch (e) {}
    } else if (t - this.goalAt > 60000) { this.goalAt = t; this.saveEv("goal"); }      // 저장은 1분에 한 번만
  }
  goalPub(id) { const g = this.ensureGoal(); return { day: g.day, k: g.k, name: g.name, target: g.target, unit: g.unit, val: Math.min(g.target, Math.round(g.val)), done: !!g.done, mine: Math.round((id && g.by[id]) || 0), n: Object.keys(g.by).length }; }

  /* ── 캠퍼스 포스트잇 ── */
  marksFor(c) { return this.marks.filter(x => !c || !this.blocked(c.id, x.byId)); }
  async mark(conn, me, m, send) {
    if (m.t === "markLike") {
      const x = this.marks.find(k => k.id === m.id); if (!x || x.byId === me.id || !this.rate(conn, "markLike", 1500)) return;
      const dk = me.id + ">" + x.id; if (this.liked.has(dk)) return send({ t: "ok", msg: "이미 하트를 준 글이에요." });
      if (this.liked.size > 20000) this.liked.clear(); this.liked.add(dk);
      x.likes = (x.likes || 0) + 1; this.goalAdd("greet", me.id, 1);
      if (now() - this.marksAt > 60000) { this.marksAt = now(); this.saveEv("marks"); }
      return this.bcast({ t: "markLike", id: x.id, likes: x.likes });
    }
    if (m.t === "markDel") {
      const x = this.marks.find(k => k.id === m.id); if (!x || x.byId !== me.id) return;
      this.marks = this.marks.filter(k => k !== x); this.saveEv("marks"); return this.bcast({ t: "markGone", id: x.id });
    }
    if (me.mutedUntil > now()) return send({ t: "err", code: "muted", msg: "지금은 글을 남길 수 없어요." });
    if (conn.st.inside) return send({ t: "err", code: "mark", msg: "포스트잇은 건물 밖에서 붙일 수 있어요." });
    const txt = scrub(clampStr(m.m, 50)); if (!txt) return;     // 링크, 연락처는 가린다(오래 남는 글이라)
    if (now() - (me.markAt || 0) < MARK_EVERY) return send({ t: "err", code: "mark", msg: `포스트잇은 5분에 한 장 붙일 수 있어요. (${Math.ceil((MARK_EVERY - (now() - me.markAt)) / 60000)}분 뒤)` });
    me.markAt = now();
    const x = { id: "m" + randHex(5), x: Math.round(conn.st.x), z: Math.round(conn.st.z), m: txt, by: me.name, byId: me.id, at: now(), likes: 0 };
    const gone = []; const mineOld = this.marks.filter(k => k.byId === me.id);
    while (mineOld.length >= MARK_MINE) gone.push(mineOld.shift());                      // 한 사람 3장까지: 넘으면 자기 옛 글부터
    this.marks = this.marks.filter(k => !gone.includes(k)); this.marks.push(x);
    while (this.marks.length > MARK_MAX) gone.push(this.marks.shift());
    this.saveEv("marks");
    for (const k of gone) this.bcast({ t: "markGone", id: k.id });
    this.bcast({ t: "mark", mark: x }, null, k => !this.blocked(k.st.id, me.id));
    send({ t: "ok", msg: "포스트잇을 붙였어요. 지나가는 사람들이 읽을 수 있어요." });
  }
  dropMarksOf(id) { const gone = this.marks.filter(k => k.byId === id); if (!gone.length) return; this.marks = this.marks.filter(k => k.byId !== id); this.saveEv("marks"); for (const k of gone) this.bcast({ t: "markGone", id: k.id }); }

  saveEv(k) {
    const v = k === "bosses" ? Object.fromEntries(this.bosses) : k === "meetup" ? this.meetup : k === "goal" ? this.goal : k === "marks" ? this.marks : Object.fromEntries(this.chatLogs);
    Promise.resolve(this.store.put("ev:" + k, v || null)).catch(e => this.log("saveEv " + e));
  }
  nameAdd(c) { const k = c.name.toLowerCase(); if (!this.byName.has(k)) this.byName.set(k, new Set()); this.byName.get(k).add(c.id); }
  nameDel(c) { const k = c.name.toLowerCase(), s = this.byName.get(k); if (s) { s.delete(c.id); if (!s.size) this.byName.delete(k); } }
  nameCount(n) { const s = this.byName.get(String(n).toLowerCase()); return s ? s.size : 0; }
  async unstore(k) { if (this.store.del) await this.store.del(k); else await this.store.put(k, null); }
  newSid(role, at) {
    const y = new Date((at || now()) + KST).getUTCFullYear(), head = SID_HEAD[role] ?? 1;
    for (let i = 0; i < 2000; i++) { const n = head * 10000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 10000); const s = `${y}-${String(n).padStart(5, "0")}`; if (!this.bySid.has(s)) return s; }
    for (let n = head * 10000; n < head * 10000 + 10000; n++) { const s = `${y}-${n}`; if (!this.bySid.has(s)) return s; }
    return `${y + 1}-${head}0000`;
  }
  tokOk(c, h) { return c && (c.tokH === h || (c.toks || []).includes(h)); }
  async issueTok(c) { const secret = randHex(16), h = await sha(secret); c.toks = [h, ...(c.toks || []).filter(x => x !== h)].slice(0, 6); return c.id + "." + secret; }
  async pinOk(c, pin) { return !!(c && c.pinH && c.pinH === await pbkdf2(String(pin || ""), c.pinSalt, 100000)); }

  /* 공개용 캐릭터 정보(다른 사람에게 보이는 것) */
  pub(c, online) {
    const k = online ? this.byId.get(c.id) : null, ch = k ? k.st.ch : 0;
    // 접속 중이면 지금 서 있는 곳(멈춰 있는 사람은 위치를 보내지 않으므로 서버가 기억한 값), 아니면 마지막으로 저장된 곳
    const pos = k ? { x: Math.round(k.st.x * 10) / 10, z: Math.round(k.st.z * 10) / 10 } : c.pos;
    return { id: c.id, name: c.name, role: c.role, roleName: c.roleName, rank: c.rank, lv: c.lv, title: c.title, look: c.look, home: c.home,
      sched: c.sched, pos, inside: (k ? k.st.inside : c.inside) || null, lastSeen: c.lastSeen, online: !!online, ch: ch || 0, likes: c.likes || 0,
      debug: DEBUG_ROLES.has(c.role) || undefined, sid: c.sidOwn ? maskSid(c.sid) : c.sid, sidOwn: !!c.sidOwn, tag: tagOf(c), dup: this.nameCount(c.name) > 1, sidLabel: SID_LABEL[c.role] || "학번", dept: c.dept || "", created: c.created };
  }
  mine(c, sv) { return { ...this.pub(c, true), presOk: !!c.presOk, sid: c.sid, save: sv ? sv.s : null, saveAt: sv ? sv.at : (c.saveAt || 0), hasPin: !!c.pinH, blocks: c.blocks || [], renameAt: (c.renamedAt || 0) + RENAME_EVERY, sidAt: (c.sidAt || 0) + SID_EVERY, mutedUntil: c.mutedUntil || 0 }; }

  /* ── 연결 ── */
  /* kept: 서버가 잠들기 전에 conn.keep()으로 남겨 둔 상태. 깨어나면 그대로 되살린다. */
  open(conn, kept) {
    const k = kept && typeof kept === "object" ? kept : {};
    conn.st = { id: null, ch: num(k.ch, 1, MAX_CH, 1) | 0, x: num(k.x, -3000, 3000), z: num(k.z, -3000, 3000), y: num(k.y, -10, 10), inside: k.in || null, mv: 0, r: 0, v: k.v || 1, pres: !!k.pres, g: k.g ? 1 : 0,
      last: {}, n: 0, w0: now(), wn: 0, logins: 0, got: new Map(), busy: false, view: k.view === 1 && k.v >= PS_V };
    if (!kept) this.count("conns");
    if (!kept && this.conns.size >= MAX_CONNS) { try { conn.send(JSON.stringify({ t: "err", code: "full", msg: "지금 캠퍼스가 꽉 찼어요. 잠시 후 다시 들어와 주세요." })); conn.close(1013); } catch (e) {} return false; }
    this.conns.add(conn);
    if (k.id) { conn.st.id = k.id; this.byId.set(k.id, conn); this.joinChannel(conn); this.eventPeriod = undefined; if (conn.st.view) this.restoreViews.add(conn.st.ch); this.vehicles.restore(conn,k); }
    return true;
  }
  keep(conn) { const s = conn.st; if (conn.keep) try { conn.keep({ ...this.vehicles.attachment(conn), id: s.id, ch: s.ch, x: Math.round(s.x), z: Math.round(s.z), y: s.y, in: s.inside, v: s.v, pres: s.pres ? 1 : 0, g: s.g ? 1 : undefined, view: s.view ? 1 : undefined }); } catch (e) {} }
  joinChannel(conn) {
    const ch = conn.st.ch;
    if (!this.members.has(ch)) this.members.set(ch, new Set());
    this.members.get(ch).add(conn);
  }
  leaveChannel(conn) {
    const ch = conn.st.ch, peers = this.members.get(ch);
    if (peers && peers.delete(conn) && !peers.size) this.members.delete(ch);
  }
  /* 연결에 캐릭터를 붙이거나(id) 뗀다(null). byId를 같이 맞춘다. */
  attach(conn, id) {
    const old = conn.st.id;
    if (old) { this.vehicles.disconnect(conn)?.catch(e => this.log("vehicle release " + e)); this.leaveChannel(conn); }
    if (old && this.byId.get(old) === conn) { this.byId.delete(old); for (const k of this.conns) if (k !== conn && k.st.id === old) { this.byId.set(old, k); break; } }
    conn.st.id = id || null; if (id) { this.byId.set(id, conn); this.joinChannel(conn); }
    this.keep(conn);
  }
  async close(conn) {
    if (!this.conns.delete(conn)) return;
    this.presFail.delete(conn);
    const id = conn.st && conn.st.id; if (!id) return;
    const parked = this.vehicles.disconnect(conn);
    this.leaveChannel(conn);
    if (this.byId.get(id) === conn) { this.byId.delete(id); for (const k of this.conns) if (k.st.id === id) { this.byId.set(id, k); break; } }
    if (parked) await parked;
    if (this.byId.has(id)) return;   // 같은 캐릭터의 다른 탭이 남음
    await this.init();
    await this.markOffline(id, conn.st);
  }
  async markOffline(id, st) {
    if (this.byId.has(id)) return;
    const c = this.chars.get(id); if (!c) return;
    c.lastSeen = now(); c.pos = { x: st.x, z: st.z }; c.inside = st.inside; if (!c.since) c.since = now();
    this.bcast({ t: "leave", id, char: this.pub(c, false), chans: this.channels() });
    await this.persist(c);
  }
  /* 서버 쪽에서 끊기: 알리고, 닫고, 바로 정리한다(닫힘 이벤트를 기다리지 않는다) */
  drop(conn, msg, code) { try { if (msg) conn.send(JSON.stringify(typeof msg === "string" ? { t: "err", code: "bye", msg } : msg)); conn.close(code || 1008); } catch (e) {} return this.close(conn); }
  chOf(id) { const k = this.byId.get(id); return k ? k.st.ch : 0; }
  online(id) { return this.byId.has(id); }
  onlineCount(ch) { if (!ch) return this.byId.size; let n = 0; for (const k of this.byId.values()) if (k.st.ch === ch) n++; return n; }
  channels() {
    const m = new Map();
    for (const k of this.byId.values()) m.set(k.st.ch, (m.get(k.st.ch) || 0) + 1);
    if (!m.size) m.set(1, 0);
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([ch, n]) => ({ ch, n, cap: CH_CAP }));
  }
  pickCh(want, id) {
    const cur = id && this.chOf(id); if (cur) return cur;          // 같은 캐릭터의 다른 탭과 같은 채널
    const list = this.channels(), n = ch => (list.find(x => x.ch === ch) || { n: 0 }).n;
    want = num(want, 0, MAX_CH, 0) | 0;
    if (want && n(want) < CH_CAP) return want;
    const open = list.filter(x => x.n < CH_CAP).sort((a, b) => b.n - a.n || a.ch - b.ch);
    if (open.length) return open[0].ch;
    for (let ch = 1; ch <= MAX_CH; ch++) if (!list.some(x => x.ch === ch)) return ch;
    return list.sort((a, b) => a.n - b.n)[0].ch;
  }
  blocked(a, b) { const c = this.chars.get(a); return !!(c && c.blocks && c.blocks.includes(b)); }
  bcast(m, except, filter, recipients = this.conns) { const s = JSON.stringify(m); for (const k of recipients) if (k !== except && k.st.id && (!filter || filter(k))) try { k.send(s); } catch (e) {} }
  bcastCh(ch, m, except, filter) { const peers = this.members.get(ch); if (peers) this.bcast(m, except, filter, peers); }
  rate(conn, kind, ms) { const t = now(), l = conn.st.last[kind] || 0; if (t - l < ms) return false; conn.st.last[kind] = t; return true; }
  noticePub() { const n = this.notice; return n && (!n.until || n.until > now()) ? { m: n.m, until: n.until, at: n.at } : null; }

  async message(conn, raw) {
    if (!this.conns.has(conn)) return;
    const st = conn.st, t0 = now();
    // 도배 막기: 10초에 300개(초당 30개)를 넘기면 끊는다. 들어오는 메시지는 전부 요금이라서.
    if (t0 - st.w0 > 10000) { st.w0 = t0; st.wn = 0; }
    this.count("msgs");
    if (++st.wn > 300) return this.drop(conn, "메시지가 너무 많아요.");
    let m; try { m = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return; }
    if (!m || typeof m.t !== "string") return;
    if (m.t === "car") {
      // Restrict the staged donor route to the parked fleet and supported seat
      // operations. No traffic, owned cars, police, damage or repair yet.
      if (!this.#testParkingIds || st.v < 4 || !st.id ||
          !["sync","drive","ride","pose","leave"].includes(m.op) ||
          (m.op !== "sync" && (!this.#testParkingIds.has(m.id) ||
            (m.source !== undefined && m.source !== "parked")))) return;
    } else if (!["hello","create","login","names","chans","ping","p","chat","emote","save","block","report","who","delete","diaryAck"].includes(m.t)) return;
    if (m.t==="create") { delete m.sid; m.role="student"; }
    if (m.t==="save") { delete m.force; if(m.pub) { delete m.pub.role; delete m.pub.sched; } }
    if (++st.n > 400 && !st.id) return this.drop(conn);
    await this.init();
    if (!this.conns.has(conn)) return;
    const t = now();
    // 보스와 모임은 10분 경계에서만 바뀐다. 새로 들어온 채널의 보스는 입장할 때 따로 만든다.
    if (Math.floor(t / 600e3) !== this.eventPeriod || (this.notice?.until && this.notice.until < t)) this.tick(t);
    if (this.restoreViews.size && this.restoreViews.delete(st.ch)) {
      for (const peer of this.members.get(st.ch) || []) if (peer.st.view) this.syncView(peer);
    }
    const send = o => { try { conn.send(JSON.stringify(o)); } catch (e) {} };
    const me = st.id ? this.chars.get(st.id) : null;
    switch (m.t) {
      case "hello": return this.hello(conn, m, send);
      case "create": return this.create(conn, m, send);
      case "login": return this.login(conn, m, send);
      case "names": { // 이름 중복 확인
        if (!this.rate(conn, "names", 250)) return;
        const [n, err] = validName(m.name); const dup = n ? this.nameCount(n) : 0; return send({ t: "names", name: clampStr(m.name, 40), ok: !!n, dup, err });
      }
      case "sidCheck": { // 직접 넣을 학번 확인
        if (!this.rate(conn, "sidCheck", 400)) return;
        const [s, err] = validOwnSid(m.sid); return send({ t: "sidCheck", sid: m.sid, ok: !!s && !this.bySid.has(s), err: err || (s && this.bySid.has(s) ? "이미 등록된 학번이에요." : null) });
      }
      case "chans": return this.rate(conn, "chans", 500) && send({ t: "chans", list: this.channels(), ch: conn.st.ch });
      case "presKey": return this.presAuth(conn, m, send);
      case "ping": return send({ t: "pong", at: now(), c: m.c });
    }
    if (!me) return send({ t: "err", code: "no_char", msg: "먼저 캐릭터를 만들어 주세요." });
    const ch = conn.st.ch;
    switch (m.t) {
      case "car": return this.vehicles.handle(conn,m);
      case "p": return st.carId ? undefined : this.move(conn, me, m);
      case "chat": {
        if (me.mutedUntil > now()) return send({ t: "err", code: "muted", msg: `채팅이 ${Math.ceil((me.mutedUntil - now()) / 60000)}분 동안 막혀 있어요.` });
        if (!this.rate(conn, "chat", 1200)) return send({ t: "err", code: "slow", msg: "채팅이 너무 빨라요." });
        const txt = clean(clampStr(m.m, 90)); if (!txt) return;
        // 같은 말 반복(도배) 막기
        if (conn.st.lastMsg === txt && now() - (conn.st.lastMsgAt || 0) < 15000) return send({ t: "err", code: "slow", msg: "같은 말을 반복하고 있어요." });
        conn.st.lastMsg = txt; conn.st.lastMsgAt = now();
        const scope = m.scope === "near" ? "near" : "all";
        const o = { t: "chat", id: me.id, name: me.name, tag: tagOf(me), dup: this.nameCount(me.name) > 1, title: me.title || "", m: txt, scope, x: conn.st.x, z: conn.st.z, at: now(), ch };
        const ok = k => !this.blocked(k.st.id, me.id);
        if (scope === "all") { const log = this.chatLogs.get(ch) || []; log.push(o); if (log.length > 30) log.shift(); this.chatLogs.set(ch, log); this.saveEv("chat"); return this.bcastCh(ch, o, null, ok); }
        const X = conn.st.x, Z = conn.st.z; return this.bcastCh(ch, o, null, k => ok(k) && Math.hypot(k.st.x - X, k.st.z - Z) < NEAR_CHAT);
      }
      case "emote": {
        if (!this.rate(conn, "emote", 700)) return;
        const e = clampStr(m.e, 8); if (!e) return;
        const X = conn.st.x, Z = conn.st.z;
        return this.bcastCh(ch, { t: "emote", id: me.id, e, to: m.to ? clampStr(m.to, 40) : null }, null, k => !this.blocked(k.st.id, me.id) && Math.hypot(k.st.x - X, k.st.z - Z) < AOI);
      }
      case "save": return this.save(conn, me, m, send);
      case "meet": case "note": case "like": return this.visit(conn, me, m, send);
      case "hit": return this.hit(conn, me, m, send);
      case "board": return this.rate(conn, "board", 2000) && send({ t: "board", top: this.board() });
      case "score": { // 내 기록 보고(바뀐 것만 묶어서). 캐릭터마다 25초에 한 번
        if (!this.rate(conn, "score", 20000)) return;
        const n = await this.ranks.score(me, m.s); return send({ t: "scored", n: Math.max(0, n), wait: n < 0 ? 1 : 0 });
      }
      case "rank": { // 순위표 한 장
        if (!this.rate(conn, "rank", 1200)) return send({ t: "err", code: "slow", msg: "순위는 잠시 뒤에 다시 볼 수 있어요." });
        const r = await this.ranks.rank(me, clampStr(m.k, 28), m.s, ch); return send(r || { t: "rank", k: clampStr(m.k, 28), s: m.s, top: [], me: null, n: 0, bad: 1 });
      }
      case "cup": { // 단과대 대항전 점수 보고(cup.js). 연결마다 20초에 한 번, 캐릭터마다 하루 상한
        if (!this.rate(conn, "cup", CUP_GAP)) return send({ t: "cup", slow: 1 });
        return send(await this.cup.add(me, m));
      }
      case "cupq": return this.rate(conn, "cupq", 3000) && send(await this.cup.query(me));
      case "first": { // 캠퍼스 최초 달성 확인(인자 없음, 서버가 랭킹 기록으로 판단). 연결마다 1분에 한 번
        if (!this.rate(conn, "first", 60e3)) return;
        const got = await this.firsts.check(me, o => this.bcast(o)); return send({ t: "first", got, all: this.firsts.pub() });
      }
      case "sgq": return this.rate(conn, "sgq", 2500) && send(await this.siege.query(me));   // 거점 쟁탈전 현황
      case "sgs": return this.rate(conn, "sgs", 3000) ? send(await this.siege.start(me, m)) : send({ t: "sgs", ok: 0, err: "slow" });
      case "sgsub": return this.rate(conn, "sgsub", 3000) ? send(await this.siege.submit(me, m, o => this.bcast(o))) : send({ t: "sgr", ok: 0, err: "slow" });
      case "mark": case "markLike": case "markDel": return this.mark(conn, me, m, send);
      case "diaryAck": { // 부재중 일기를 받았다: 그때까지의 인사, 쪽지를 지운다
        const to = num(m.to, 0, now() + 60000, 0); if (!to) return;
        const n0 = (me.meets || []).length + (me.notes || []).length;
        me.meets = (me.meets || []).filter(x => x.at > to); me.notes = (me.notes || []).filter(x => x.at > to);
        if (me.since || n0 !== me.meets.length + me.notes.length) { me.since = 0; await this.persist(me); }
        return;
      }
      case "pin": { // 비밀번호 바꾸기(이미 있으면 지금 비밀번호 확인)
        if (me.pinH && m.old != null && !(await this.pinOk(me, m.old))) return send({ t: "err", code: "bad_pin", msg: "지금 비밀번호가 맞지 않아요." });
        if (!validPin(m.pin)) return send({ t: "err", code: "bad_pin", msg: "비밀번호는 숫자 4~6자리(같은 숫자 반복, 1234 제외)로 정해 주세요." });
        if (!this.rate(conn, "pin", 2000)) return send({ t: "err", code: "slow", msg: "잠시 후 다시 시도해 주세요." });
        const salt = randHex(8), h = await sha(salt + ":" + m.pin);
        me.pinSalt = salt; me.pinH = h; delete me.fail; await this.persist(me); return send({ t: "ok", msg: "비밀번호를 바꿨어요." });
      }
      case "pal": return this.pal(conn, me, m, send);
      case "who": { if (!this.rate(conn, "who", 150)) return; const c = this.chars.get(clampStr(m.id, 40)); return c && send({ t: "char", char: this.pub(c, this.online(c.id)) }); }
      case "block": return this.block(conn, me, m, send);
      case "report": return this.report(conn, me, m, send);
      case "rename": return this.rename(conn, me, m, send);
      case "setSid": return this.setSid(conn, me, m, send);
      case "delete": return this.selfDelete(conn, me, m, send);
    }
  }

  /* 위치. 움직일 때만 온다(멈춘 사람은 보내지 않는다). 그래서 지나가는 사람에게는
     근처에 가만히 서 있는 사람의 위치를 서버가 대신 알려 준다(5초에 한 번). 같은 채널끼리만. */
  move(conn, me, m) {
    const st = conn.st;
    // 들어온 위치는 늘 받아 둔다(묶어서 보내므로 자주 와도 보내는 양은 늘지 않는다. 도배는 message()의 초당 30개 제한이 막는다).
    const ox = st.x, oz = st.z, had = st.had, pt = st.pt || 0, tn = now(), oin = st.inside, omv = st.mv; st.had = true; st.pt = tn;
    st.x = num(m.x, -3000, 3000); st.z = num(m.z, -3000, 3000); st.y = Math.round(num(m.y, -10, 10) * 100) / 100;
    st.inside = m.in ? clampStr(m.in, 30) : null; st.mv = m.mv ? 1 : 0; st.r = m.r ? Math.max(1, Math.min(9, m.r | 0)) : 0;   // r: 1 셔틀, 2~9 탈것 종류(vehicles.js)
    // 속도(m/s, 새 클라이언트만 보낸다): 받는 쪽이 다음 위치가 올 때까지 이어 그리는 데 쓴다
    st.vx = st.mv ? Math.round(num(m.vx, -60, 60) * 10) / 10 : 0; st.vz = st.mv ? Math.round(num(m.vz, -60, 60) * 10) / 10 : 0;
    // 공동 목표 '걷기': 탈것은 세지 않고, 지난 메시지 뒤로 흐른 시간에 걸을 수 있는 만큼(초당 20m, 한 번에 3초분)까지만 센다(순간이동 방지)
    if (had && !st.r) { const d = Math.hypot(st.x - ox, st.z - oz); if (d > 0.5) this.goalAdd("walk", me.id, Math.min(d, Math.min(3000, tn - pt) * 0.02)); }
    // 잠들 때 남길 상태: 멈췄을 때, 건물을 드나들 때, 아니면 2초에 한 번(휴면은 10초 넘게 조용해야 오므로 마지막 자리는 남는다)
    if (!st.mv || omv !== st.mv || oin !== st.inside || tn - (st.kAt || 0) > 2000) { st.kAt = tn; this.keep(conn); }
    st.pv = (st.pv || 0) + 1;
    this.pstat.in++;
    this.queueP(conn);
  }
  queueP(conn) {
    const ch = conn.st.ch, t = now();
    let q = this.pq.get(ch); if (!q) { q = { last: 0, q: new Set(), due: 0 }; this.pq.set(ch, q); }
    q.q.add(conn);
    const due = q.last + P_FLUSH;
    if (t >= due) { q.due = 0; return this.flushP(ch); }
    if (q.due) return;
    q.due = due;
    this.defer(() => {
      if (q.due !== due) return; // 늦게 실행된 타이머가 다음 묶음까지 비우지 않게 한다.
      q.due = 0;
      try { this.flushP(ch); } catch (e) { this.log("flushP " + (e && e.stack || e)); }
    }, Math.max(1, due - t));
  }
  /* 한 채널에 모인 위치를 보낸다. 받는 사람마다 관심 반경(AOI) 안의 것만 골라 한 메시지("ps")로.
     옛 클라이언트(v<4)에게는 예전처럼 "p"를 하나씩 보낸다(그래도 사람마다 최신 하나만이라 전보다 적다).
     처음 마주친 사이면 가만히 서 있는 쪽의 위치도 걷는 쪽에게 알려 준다(5초에 한 번). */
  flushP(ch) {
    const q = this.pq.get(ch); if (!q) return;
    const t = now(), c0 = Date.now(); q.last = t;
    const movers = [...q.q].filter(k => this.conns.has(k) && k.st.id && k.st.ch === ch); q.q.clear();
    if (!movers.length) { if (!q.due) this.pq.delete(ch); return; }
    const moving = new Map(), extra = new Map(), out = new Map();
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      moving.set(m, i);
      minX = Math.min(minX, m.st.x); maxX = Math.max(maxX, m.st.x);
      minZ = Math.min(minZ, m.st.z); maxZ = Math.max(maxZ, m.st.z);
    }
    const sendStill = (m, k) => {
      m.st.got.set(k.st.id, t);
      if (!extra.has(m)) extra.set(m, []);
      extra.get(m).push(k);
    };
    let exits;
    const leaveView = (viewer, peer) => {
      const id = peer.st.id;
      if (!this.leftView(viewer, peer)) return;
      if (!exits) exits = new Map();
      if (!exits.has(viewer)) exits.set(viewer, []);
      exits.get(viewer).push(id);
    };
    for (const k of this.members.get(ch)) {
      const ks = k.st;
      // 이동한 사람 모두가 이 수신자의 근거리 사각형 안이면 필터링할 위치가 자기 것뿐이다.
      const nearBatch = ks.v >= PS_V && maxX - ks.x <= P_FAR && ks.x - minX <= P_FAR &&
        maxZ - ks.z <= P_FAR && ks.z - minZ <= P_FAR;
      const receivingMover = moving.has(k);
      let list = null, duplicateSelf = false;
      for (const m of movers) {
        const ms = m.st;
        if (ms.id === ks.id) { if (m !== k) duplicateSelf = true; continue; }
        if (!nearBatch) {
          const dx = Math.abs(ms.x - ks.x), dz = Math.abs(ms.z - ks.z);
          if (dx >= AOI || dz >= AOI) {
            if (ks.view) leaveView(k, m);
            if (ms.view && !receivingMover) leaveView(m, k);
            continue;
          }
          // 먼 사람의 걷는 위치는 상태가 그대로면 받는 사람마다 P_FAR_MS에 한 번 보낸다.
          if (ms.mv && (dx > P_FAR || dz > P_FAR)) {
            const pf = ks.pf || (ks.pf = new Map()), prev = pf.get(ms.id);
            if (prev && t - prev.t < P_FAR_MS && prev.r === ms.r && prev.in === ms.inside) {
              if (ms.view && !receivingMover && !ms.got.has(ks.id)) sendStill(m, k);
              continue;
            }
            pf.set(ms.id, { t, r: ms.r, in: ms.inside }); if (pf.size > 400) pf.clear();
          } else ks.pf?.delete(ms.id);
          (list || (list = [])).push(m);
        } else ks.pf?.delete(ms.id);
        ks.got.set(ms.id, t);
        if (!receivingMover && t - (ms.got.get(ks.id) || 0) > 5000) sendStill(m, k);
      }
      if (nearBatch) {
        // 옛 버전의 중복 탭은 같은 캐릭터의 위치도 받지 않는다.
        if (duplicateSelf) list = movers.filter(m => m.st.id !== ks.id);
        else if (!receivingMover || movers.length > 1) list = movers;
      } else if (list && ks.v >= PS_V && list.length === movers.length - Number(receivingMover)) list = movers;
      if (list?.length) out.set(k, list);
      if (ks.got.size > 600) {
        if (ks.view) { for (const id of ks.got.keys()) if (!this.byId.has(id)) ks.got.delete(id); }
        else ks.got.clear();
      }
    }
    for (const m of extra.keys()) if (!out.has(m)) out.set(m, []);
    const fid = ++this.pstat.fl;
    const str = (peer, old, still = false) => {
      const s = peer.st, key = (old ? "p" : "a") + (still ? "s" : "m");
      if (s.fid !== fid) { s.fid = fid; s.fs = {}; }
      return s.fs[key] || (s.fs[key] = JSON.stringify(old ? this.pmsg(peer, still) : this.parr(peer, still)));
    };
    // 묶음의 행을 한 번만 인코딩한다. 움직인 수신자도 자기 행의 앞뒤만 이어 보내면 된다.
    const header = '{"t":"ps","a":[';
    let sharedRows, starts, fullPacket;
    for (const [k, list] of out) {
      const still = extra.get(k);
      if (k.st.v >= PS_V) {
        try {
          let rows;
          if (list === movers) {
            if (sharedRows === undefined) {
              starts = []; let offset = 0;
              sharedRows = movers.map(m => {
                const row = str(m, false);
                starts.push(offset); offset += row.length + 1;
                return row;
              }).join(",");
              fullPacket = header + sharedRows + "]}";
            }
            const i = moving.get(k);
            if (i === undefined) rows = sharedRows;
            else if (!i) rows = sharedRows.slice(starts[1]);
            else {
              rows = sharedRows.slice(0, starts[i] - 1);
              if (i + 1 < starts.length) rows += sharedRows.slice(starts[i + 1] - 1);
            }
          } else rows = list.map(m => str(m, false)).join(",");
          if (still) rows += (rows ? "," : "") + still.map(m => str(m, false, true)).join(",");
          k.send(rows === sharedRows ? fullPacket : header + rows + "]}");
        } catch (e) {} this.pstat.out++;
      } else {
        for (const m of list) { try { k.send(str(m, true)); } catch (e) {} this.pstat.out++; }
        if (still) for (const m of still) { try { k.send(str(m, true, true)); } catch (e) {} this.pstat.out++; }
      }
    }
    if (exits) for (const [viewer, ids] of exits) this.sendView(viewer, { t: "ps", a: [], out: ids });
    this.pstat.ms += Date.now() - c0;
  }
  sendView(conn, msg) {
    try { conn.send(JSON.stringify(msg)); this.pstat.out++; } catch (e) {}
  }
  nearView(a, b) { return Math.abs(a.x - b.x) < AOI && Math.abs(a.z - b.z) < AOI; }
  leftView(viewer, peer) {
    const st = viewer.st, id = peer.st.id;
    if (!st.got.has(id)) return false;
    // v1/v2는 같은 캐릭터의 두 탭을 허용한다. 다른 탭이 여전히 가까이 있으면 숨기지 않는다.
    for (const other of this.members.get(st.ch)) {
      if (other !== peer && other.st.id === id && this.nearView(st, other.st)) return false;
    }
    st.got.delete(id); st.pf?.delete(id); return true;
  }
  syncView(conn) {
    const st = conn.st, t = now(), a = [];
    st.got.clear(); st.pf?.clear();
    for (const peer of this.members.get(st.ch)) {
      const p = peer.st;
      if (p.id === st.id || st.got.has(p.id) || !this.nearView(st, p)) continue;
      st.got.set(p.id, t); a.push(this.parr(peer, false));
    }
    this.sendView(conn, { t: "ps", sync: 1, a });
  }
  joinedView(conn) {
    const st = conn.st, t = now();
    if (st.view) this.syncView(conn);
    for (const peer of this.members.get(st.ch)) {
      const p = peer.st;
      if (!p.view || p.id === st.id) continue;
      if (this.nearView(p, st)) {
        p.got.set(st.id, t); this.sendView(peer, { t: "ps", a: [this.parr(conn, false)] });
      } else if (this.leftView(peer, conn)) {
        this.sendView(peer, { t: "ps", a: [], out: [st.id] });
      }
    }
  }
  pmsg(k, still) { const s = k.st, o = { t: "p", id: s.id, x: Math.round(s.x * 10) / 10, z: Math.round(s.z * 10) / 10, y: s.y, in: s.inside, mv: still ? 0 : s.mv, r: s.r }; if (!still && s.mv && (s.vx || s.vz)) { o.vx = s.vx; o.vz = s.vz; } return o; }
  /* 묶음 한 칸: [id, x, z, y, mv, r, in, vx, vz] (뒤쪽 빈 칸은 뺀다) */
  parr(k, still) { const s = k.st, mv = still ? 0 : s.mv, a = [s.id, Math.round(s.x * 10) / 10, Math.round(s.z * 10) / 10, s.y, mv, s.r || 0, s.inside || 0];
    if (mv && (s.vx || s.vz)) a.push(s.vx, s.vz); else while (a.length > 4 && !a[a.length - 1]) a.pop(); return a; }

  /* 접속 때 내려주는 목록: 접속 중인 사람 전부 + 최근에 다녀간 사람 */
  listFor(c) {
    const t = now();
    if (!this.cache.recent || t - this.cache.recentAt > 15000) { this.cache.recent = [...this.chars.values()].filter(x => !x.banned).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, MAX_LIST + 1); this.cache.recentAt = t; }
    const out = [], seen = new Set(c ? [c.id] : []);
    for (const id of this.byId.keys()) { const x = this.chars.get(id); if (x && !x.banned && !seen.has(id)) { seen.add(id); out.push(this.pub(x, true)); } }
    for (const x of this.cache.recent) { if (out.length >= MAX_LIST) break; if (!seen.has(x.id) && this.chars.has(x.id)) { seen.add(x.id); out.push(this.pub(x, false)); } }
    return out;
  }
  channelChat(ch, c) { return (this.chatLogs.get(ch) || []).filter(x => !c || !this.blocked(c.id, x.id)).slice(-15); }
  welcome(ch, c, chars = this.listFor(c), chans = this.channels(), version = 0) {
    return { t: "welcome", v: VERSION, cars: c && version >= 4 && this.#testParkingIds ? 1 : 0, parkingCatalog: c && version >= 4 ? this.#testParkingIdentity : undefined, now: now(), clock: { ms: CLOCK_MS }, goal: this.goalPub(c && c.id), marks: this.marksFor(c), ch, chans, chars, online: this.onlineCount(), total: this.chars.size, boss: this.bossPub(ch),
      meetup: this.meetup && { ...this.meetup, at: undefined }, lb: 0, pal: 0, chat: this.channelChat(ch, c), top: this.board(), notice: this.noticePub() };
  }

  async hello(conn, m, send) {
    const st = conn.st; if (st.busy) return;
    const old = st.id, current = old && this.chars.get(old);
    if (current && !m.tok) return;
    const refresh = current && typeof m.tok === "string" && m.tok.split(".")[0] === old;
    if (refresh && !this.rate(conn, "refresh", 1500)) return;
    st.busy = true;
    try {
      if (old && !refresh) {
        this.pq.get(st.ch)?.q.delete(conn);
        this.attach(conn, null);
        await this.markOffline(old, st);
        st.got.clear(); st.pf?.clear();
        Object.assign(st, { x: 0, z: 0, y: 0, inside: null, mv: 0, r: 0, vx: 0, vz: 0, had: false, act: "", pres: false });
      }
      st.v = num(m.v, 1, 99, 1) | 0;
      st.view = st.v >= PS_V && m.view === 1;
      let c = null, sv = null;
      if (m.tok && typeof m.tok === "string") {
        const [id, secret] = m.tok.slice(0, 80).split(".");
        const r = this.chars.get(id);
        if (r && this.tokOk(r, await sha(secret || ""))) c = r;
        else send({ t: "err", code: "bad_token", msg: "저장된 캐릭터를 찾지 못했어요. 새로 만들거나 학번으로 불러와 주세요." });
      }
      if (c && c.banned) { send({ t: "err", code: "banned", msg: `이용이 정지된 캐릭터예요.${c.banWhy ? " (" + c.banWhy + ")" : ""}` }); c = null; }
      if (c) sv = await this.blob(c.id);
      if (refresh) {
        // 같은 캐릭터로 서버 세이브를 다시 읽을 때는 위치, 접속 명단, 채널을 그대로 둔다.
        if (c !== current || !this.conns.has(conn) || st.id !== old || this.chars.get(old) !== c) return;
        this.keep(conn);
        send({ ...this.welcome(st.ch, c, undefined, undefined, st.v), view: st.view ? 1 : undefined, you: this.mine(c, sv), diary: null });
        if (st.view) this.syncView(conn);
        return;
      }
      if (!this.conns.has(conn) || st.id) return;
      if (c && !this.chars.has(c.id)) c = null;
      // ── 여기부터 기록을 고치는 일은 중간에 끊기지 않게(await 없이) 한 번에 ──
      let diary = null, was = false;
      if (c) {
        // 같은 캐릭터가 다른 탭, 기기에 붙어 있으면 그쪽을 내보낸다(서로 세이브를 덮어쓰지 않게). 옛 클라이언트끼리는 그대로 둔다.
        for (const k of [...this.conns]) if (k !== conn && k.st.id === c.id && k.st.v >= 3 && st.v >= 3) {
          if (!m.ch) m.ch = k.st.ch;                                         // 있던 채널을 이어받는다
          try { k.send(JSON.stringify({ t: "kicked", msg: "다른 탭이나 기기에서 같은 캐릭터로 접속했어요." })); } catch (e) {}
          if (k.st.carId) c.pos = { x:k.st.x, z:k.st.z };
          this.attach(k, null); this.conns.delete(k); try { k.close(4001); } catch (e) {}
          was = true;
        }
        was = was || this.byId.has(c.id);
      }
      st.ch = this.pickCh(m.ch, c && c.id);
      if (c) {
        st.x = c.pos ? c.pos.x : 0; st.z = c.pos ? c.pos.z : 0; st.inside = null; this.attach(conn, c.id); this.ensureBoss(st.ch, true);
        if (sv) c.saveAt = sv.at;
        diary = was ? null : this.diary(c);
        if (diary && !c.since) c.since = diary.from;                       // 받았다는 확인(diaryAck)이 올 때까지 남겨 둔다
        if (st.v < 3) { c.meets = []; c.notes = []; c.since = 0; }          // 옛 클라이언트는 확인을 보내지 않으니 바로 지운다
        c.lastSeen = now();
      } else this.keep(conn);
      const base = this.welcome(st.ch, c, undefined, undefined, st.v);
      if (st.view) base.view = 1;
      if (!c) return send({ ...base, you: null });
      send({ ...base, you: this.mine(c, sv), diary });
      this.bcast(was ? { t: "char", char: this.pub(c, true) } : { t: "join", char: this.pub(c, true), chans: this.channels() }, conn);
      this.joinedView(conn);
      await this.persist(c);
    } finally { st.busy = false; }
  }

  /* 학번 + 비밀번호로 불러오기. 5번 틀리면 잠금(10분, 되풀이되면 두 배씩 최대 하루). 잠금은 기록에 저장돼 서버가 잠들어도 남는다. */
  async login(conn, m, send) {
    const st = conn.st;
    if (++st.logins > 12) return this.drop(conn, "로그인 시도가 너무 많아요.");
    if (!this.rate(conn, "login", 1500)) return send({ t: "err", code: "slow", msg: "잠시 후 다시 시도해 주세요." });
    const sid = normSid(m.sid);
    if (!SID_RE.test(sid)) return send({ t: "err", code: "bad_login", msg: "학번은 2026-12345 모양으로 넣어 주세요." });
    const c = this.chars.get(this.bySid.get(sid));
    const f = (c ? c.fail : this.fails.get(sid)) || { n: 0, until: 0, k: 0 };
    if (f.until > now()) return send({ t: "err", code: "locked", msg: `비밀번호를 여러 번 틀려서 ${Math.ceil((f.until - now()) / 60000)}분 뒤에 다시 할 수 있어요.` });
    // 확인하기 전에 먼저 한 번 센다(여러 연결로 동시에 찔러 보는 것을 막는다). 맞으면 지운다.
    f.n++; if (f.n >= 5) { f.n = 0; f.until = now() + Math.min(24 * 60, 10 * 2 ** (f.k || 0)) * 60e3; f.k = (f.k || 0) + 1; }
    if (c) c.fail = f; else { if (this.fails.size > 2000) this.fails.clear(); this.fails.set(sid, f); }
    if (!c || !(await this.pinOk(c, String(m.pin || "").slice(0, 12)))) { if (c && this.chars.has(c.id)) await this.persist(c); return send({ t: "err", code: "bad_login", msg: "학번이나 비밀번호가 맞지 않아요." }); }
    delete c.fail;
    if (c.banned) { await this.persist(c); return send({ t: "err", code: "banned", msg: "이용이 정지된 캐릭터예요." }); }
    const tok = await this.issueTok(c); await this.persist(c);
    send({ t: "login", tok, name: c.name, sid: c.sid });
  }

  async create(conn, m, send) {
    const st = conn.st;
    if (st.id) return send({ t: "err", code: "have_char", msg: "이미 캐릭터로 접속해 있어요." });
    if (st.busy) return;
    if (!this.rate(conn, "create", 3000)) return send({ t: "err", code: "slow", msg: "잠시 후 다시 시도해 주세요." });
    const [name, err] = validName(m.name); if (!name) return send({ t: "err", code: "bad_name", msg: err });
    if (!validPin(m.pin)) return send({ t: "err", code: "bad_pin", msg: "비밀번호는 숫자 4~6자리(같은 숫자 반복, 1234 제외)로 정해 주세요." });
    let role = ROLES.includes(m.role) ? m.role : "student";
    if (DEBUG_ROLES.has(role) && !st.pres) return send({ t: "err", code: "need_pres", msg: "총장은 총장 비밀번호를 먼저 넣어야 만들 수 있어요." });
    const t = now(); this.made = this.made.filter(x => t - x < 60000);
    if (this.made.length >= 40) return send({ t: "err", code: "slow", msg: "지금 입학 신청이 몰리고 있어요. 1분 뒤에 다시 해 주세요." });
    let sid, sidOwn = false;
    if (m.sid) {  // 학생이 자기 학번을 직접 넣음
      const [s, e] = validOwnSid(m.sid); if (!s) return send({ t: "err", code: "bad_sid", msg: e });
      if (this.bySid.has(s)) return send({ t: "err", code: "sid_taken", msg: "이미 등록된 학번이에요. 본인 학번인데 다른 캐릭터가 쓰고 있으면 신고해 주세요." });
      sid = s; sidOwn = true;
    } else sid = this.newSid(role);
    const id = "c" + randHex(6), pinSalt = randHex(8);
    this.made.push(t);
    this.bySid.set(sid, id);          // 학번을 먼저 잡아 둔다(아래 await 사이에 같은 학번이 또 들어와도 막히게)
    st.busy = true;
    try {
      const c = { id, name, sid, sidOwn, pinSalt, pinH: await pbkdf2(m.pin, pinSalt, 100000), dept: clampStr(m.dept, 20), role, roleName: clampStr(m.roleName, 12), rank: clampStr(m.rank, 16), lv: 1, title: "", look: sanitizeLook(m.look),
        home: clampStr(m.home, 30), sched: sanitizeSched(m.sched), pos: { x: num(m.x, -3000, 3000), z: num(m.z, -3000, 3000) }, created: now(), lastSeen: now(),
        meets: [], notes: [], likes: 0, saveAt: 0, since: 0, blocks: [], presOk: DEBUG_ROLES.has(role) || undefined };
      const tok = await this.issueTok(c);
      if (!this.conns.has(conn) || st.id) { if (this.bySid.get(sid) === id) this.bySid.delete(sid); return; }
      this.chars.set(id, c); this.nameAdd(c); this.cache.recent = null;
      // 입학 신청을 쓰던 사이 다른 신청이 마지막 자리를 채웠을 수 있다. 배정과 attach 사이에는 await을 두지 않는다.
      const offered = st.ch;
      st.ch = this.pickCh(offered);
      st.v = Math.max(st.v, num(m.v, 1, 99, 1) | 0); st.x = c.pos.x; st.z = c.pos.z; this.attach(conn, id);
      this.ensureBoss(st.ch, true);
      const chars = this.listFor(c), chans = this.channels(), reassigned = st.ch !== offered;
      // 예전 클라이언트는 welcome에서만 자기 채널을 갱신한다.
      if (reassigned && m.channelAck !== 1) send({ ...this.welcome(st.ch, null, chars, chans), view: st.view ? 1 : undefined, you: null });
      send({ t: "created", cars: st.v >= 4 && this.#testParkingIds ? 1 : 0, parkingCatalog: st.v >= 4 ? this.#testParkingIdentity : undefined, tok, you: this.mine(c), ch: st.ch, chans, boss: this.bossPub(st.ch), chars,
        chat: reassigned ? this.channelChat(st.ch, c) : undefined, online: this.onlineCount(), total: this.chars.size });
      this.bcast({ t: "join", char: this.pub(c, true), fresh: true, chans }, conn);
      this.joinedView(conn);
      await this.persist(c);
    } catch (e) { if (!this.chars.has(id) && this.bySid.get(sid) === id) this.bySid.delete(sid); throw e; }
    finally { st.busy = false; }
  }

  async save(conn, c, m, send) {
    if (!this.rate(conn, "save", 8000)) return send({ t: "err", code: "slow", msg: "저장은 잠시 뒤에 다시 돼요." });
    // 다른 기기에서 더 새로 저장한 게 있으면 덮어쓰지 않는다(클라이언트가 base로 자기가 아는 마지막 저장 시각을 보낸다)
    if (m.blob != null && m.base != null && !m.force && c.saveAt && num(m.base, 0, 1e15, 0) < c.saveAt) return send({ t: "conflict", saveAt: c.saveAt });
    const before = pubKey(c), p = m.pub && typeof m.pub === "object" ? m.pub : {};
    if (p.role && ROLES.includes(p.role) && (!DEBUG_ROLES.has(p.role) || c.presOk || conn.st.pres)) { c.role = p.role; if (DEBUG_ROLES.has(p.role)) c.presOk = true; }
    c.roleName = clampStr(p.roleName, 12) || c.roleName; c.rank = clampStr(p.rank, 16) || c.rank;
    { // 레벨은 은행만큼만 오른다(4분에 1, 최대 5). 내려가는 건(새 판) 그대로, 총장은 예외
      const want = num(p.level ?? p.lv, 1, 999, c.lv) | 0, prev = c.lv || 1, tl = now();
      c.lvBank = Math.min(5, (c.lvBank ?? 3) + (tl - (c.lvT || tl)) / 240e3); c.lvT = tl;
      const up = Math.max(0, Math.min(want - prev, Math.floor(c.lvBank)));
      c.lv = want <= prev || DEBUG_ROLES.has(c.role) ? want : prev + up; c.lvBank -= up; }
    c.title = clampStr(p.title, 20);
    if (p.look) c.look = sanitizeLook(p.look);
    if (p.home) c.home = clampStr(p.home, 30);
    if (p.dept) c.dept = clampStr(p.dept, 20);
    if (p.sched) c.sched = sanitizeSched(p.sched);
    if (p.pos && typeof p.pos === "object") c.pos = { x: num(p.pos.x, -3000, 3000), z: num(p.pos.z, -3000, 3000) };
    c.xp = num(p.xp, 0, 1e9, c.xp || 0);
    c.lastSeen = now();
    const changed = pubKey(c) !== before;
    if (m.blob != null) {
      const s = typeof m.blob === "string" ? m.blob : JSON.stringify(m.blob);
      if (s.length > MAX_SAVE) return send({ t: "err", code: "too_big", msg: "세이브가 너무 커요." });
      c.saveAt = now();
      await this.store.put("s:" + c.id, { at: c.saveAt, s });
    }
    if (!this.chars.has(c.id)) return;                 // 저장하는 사이에 지워진 캐릭터
    // 캐릭터 기록은 공개 정보가 바뀌었을 때, 아니면 5분에 한 번만 쓴다(쓰기 한 번 = 요금 한 줄)
    if (changed || now() - (c.pAt || 0) > 5 * 60e3) await this.persist(c);
    send({ t: "saved", at: c.saveAt, goal: this.goalPub(c.id) });        // 저장 답에 공동 목표 진행을 실어 보낸다(따로 묻지 않게)
    if (changed) { this.cache.board = null; this.bcast({ t: "char", char: this.pub(c, true) }, conn); }
  }

  /* 같이 놀기(접속자 탭, 파티): 저장소에 쓰지 않고 메모리에서 전달만 한다. welcome의 pal:1로 알린다(옛 클라이언트는 보내지 않으니 그대로).
     - k:"st"     내 상태(a: 겨루기, 알바 같은 짧은 코드, g: 현장 모드 GPS 켜짐). 보관만 하고 퍼뜨리지 않는다(roster가 읽는다).
     - k:"roster" 같은 채널 접속자의 대략 위치(5m 단위), 건물, 상태. 차단한 사이, GPS 켠 사람의 위치는 빼고. 연결마다 4초에 한 번.
     - 그 밖(RELAY): 같은 채널에 접속한 상대(to: id 또는 id 3개까지)에게만 그대로 전한다. 나를 차단한 사람에게는 조용히 안 보낸다. */
  pal(conn, me, m, send) {
    const k = clampStr(m.k, 8), st = conn.st, ch = st.ch;
    if (k === "st") { if (!this.rate(conn, "palst", 1500)) return; st.act = clampStr(m.a, 8); const g = m.g ? 1 : 0; if (g !== (st.g || 0)) { st.g = g; this.keep(conn); } return; }
    if (k === "roster") {
      if (!this.rate(conn, "roster", 4000)) return;
      const r5 = v => Math.round(v / 5) * 5, seen = new Set([me.id]), a = [];
      for (const q of this.members.get(ch)) { const qs = q.st; if (seen.has(qs.id)) continue; seen.add(qs.id);
        if (this.blocked(qs.id, me.id) || this.blocked(me.id, qs.id)) continue;
        a.push(qs.g ? [qs.id, null, null, null, qs.act || "", 1] : [qs.id, r5(qs.x), r5(qs.z), qs.inside || null, qs.act || "", 0]); if (a.length >= CH_CAP + 5) break; }
      return send({ t: "roster", ch, a, at: now() });
    }
    if (!PAL_RELAY[k] || !this.rate(conn, "pal:" + k, PAL_RELAY[k])) return;
    if (k === "pchat" && me.mutedUntil > now()) return send({ t: "err", code: "muted", msg: "지금은 채팅할 수 없어요." });
    const to = [...new Set((Array.isArray(m.to) ? m.to : [m.to]).slice(0, 3).map(x => clampStr(x, 40)).filter(x => x && x !== me.id))];
    const o = { t: "pal", k, by: me.name, byId: me.id, tag: tagOf(me), dup: this.nameCount(me.name) > 1, where: clampStr(m.where, 24) || undefined };
    if (k === "pchat") { o.m = clean(clampStr(m.m, 90)); if (!o.m) return; }
    if (Array.isArray(m.p)) o.p = m.p.slice(0, 4).map(x => clampStr(x, 40)).filter(Boolean);
    let n = 0;
    for (const id of to) { const q = this.byId.get(id); if (!q || q.st.ch !== ch) continue; n++; if (this.blocked(id, me.id)) continue; try { q.send(JSON.stringify(o)); } catch (e) {} }
    if (!n && to.length === 1) send({ t: "pal", k: "miss", id: to[0], was: k });
  }

  /* 부재중 캐릭터 만나기: 인사(meet), 쪽지(note), 좋아요(like). 나를 차단한 사람에게는 조용히 무시 */
  async visit(conn, me, m, send) {
    const c = this.chars.get(clampStr(m.id, 40)); if (!c || c.id === me.id) return;
    const key = m.t + ":" + c.id; if (!this.rate(conn, key, m.t === "meet" ? 20 * 60e3 : 4000)) return;
    const where = clampStr(m.where, 24);
    if (this.blocked(c.id, me.id)) { if (m.t !== "meet") send({ t: "ok", msg: m.t === "note" ? `${c.name}님에게 쪽지를 남겼어요.` : `${c.name}님에게 하트를 보냈어요.` }); return; }
    if (m.t === "note") {
      if (me.mutedUntil > now()) return send({ t: "err", code: "muted", msg: "지금은 쪽지를 보낼 수 없어요." });
      const txt = clean(clampStr(m.m, 80)); if (!txt) return;
      if ((c.notes || []).filter(x => x.byId === me.id).length >= 3) return send({ t: "ok", msg: `${c.name}님이 아직 지난 쪽지를 읽지 않았어요.` });
      c.notes = (c.notes || []).slice(-9); c.notes.push({ by: me.name, byId: me.id, m: txt, where, at: now() });
      send({ t: "ok", msg: `${c.name}님에게 쪽지를 남겼어요.` });
    } else if (m.t === "like" && !m.hi) {
      const dk = me.id + ">" + c.id + ":" + Math.floor((now() + KST) / 864e5);     // 하트는 한 사람에게 하루 한 번
      if (this.liked.has(dk)) return send({ t: "ok", msg: `${c.name}님에게는 오늘 이미 하트를 보냈어요.` });
      if (this.liked.size > 20000) this.liked.clear(); this.liked.add(dk);
      c.likes = (c.likes || 0) + 1; (c.meets = c.meets || []).push({ by: me.name, byId: me.id, k: "like", where, at: now() });
      send({ t: "ok", msg: `${c.name}님에게 하트를 보냈어요.` });
    } else {
      (c.meets = c.meets || []).push({ by: me.name, byId: me.id, k: "meet", where, at: now() });
      if (m.hi) send({ t: "ok", msg: `${c.name}님에게 인사를 남겼어요.` });
    }
    if (c.meets && c.meets.length > 20) c.meets = c.meets.slice(-20);
    this.goalAdd("greet", me.id, 1);
    await this.persist(c);
    if (this.online(c.id) && m.t !== "meet") this.bcast({ t: "visit", k: m.hi ? "hi" : m.t, to: c.id, by: me.name, byId: me.id, m: m.t === "note" ? c.notes[c.notes.length - 1].m : null }, null, k => k.st.id === c.id);
  }

  /* 부재중 일기: 비운 시간 동안 일정대로 지낸 일 + 만난 사람 + 쪽지.
     since = 아직 일기로 받지 않은 부재의 시작(일기를 받았다는 확인 diaryAck가 오면 0으로). */
  diary(c) {
    const t1 = now(), t0 = Math.min(t1, c.since || c.lastSeen || t1), hrs = Math.min(72, (t1 - t0) / 3.6e6);
    if (hrs < 0.25 && !(c.notes && c.notes.length) && !(c.meets && c.meets.length)) return null;
    const lines = [], rnd = (i) => hash(c.id + ":" + i + ":" + Math.floor(t0 / 3.6e6));
    const sched = c.sched && c.sched.length ? c.sched : [];
    // 비운 동안의 일정에서 기억에 남을 만한 일을 몇 개 고른다(공동 시계로는 실제 1시간이 게임 하루라 날짜 없이 시각만)
    const evs = hrs * 3600e3 >= CLOCK_MS * 60 ? sched.slice() : [];
    const pickN = Math.min(4, evs.length), seen = new Set();
    for (let i = 0; i < pickN; i++) { const e = evs[rnd(i) % evs.length]; if (seen.has(e)) continue; seen.add(e);
      lines.push({ at: t0 + e.h * 60 + e.m, k: "do", m: `${pad(e.h)}:${pad(e.m)}, ${e.b}에서 ${e.what || "시간을 보냈다"}` }); }
    lines.sort((a, b) => a.at - b.at);
    const SMALL = ["자하연 오리에게 눈인사를 했다", "셔틀을 한 대 놓쳤다", "학식 메뉴를 보고 한숨을 쉬었다", "도서관 자리 맡기에 성공했다", "버들골에서 낮잠을 잤다", "고양이 한 마리가 따라왔다", "비가 와서 우산을 빌렸다", "중도 앞 계단에서 친구를 만났다",
      "공대 폭포 앞에서 사진을 찍었다", "자판기에서 음료가 두 개 나왔다", "관악산 쪽에서 바람이 불어왔다", "길 잃은 신입생에게 길을 알려 줬다"];
    if (hrs > 1) lines.push({ at: t1, k: "small", m: SMALL[rnd(99) % SMALL.length] });
    const blk = id => id && (c.blocks || []).includes(id);
    for (const x of (c.meets || [])) if (!blk(x.byId)) lines.push({ at: x.at, k: x.k, m: x.k === "like" ? `${x.by}님이 하트를 보냈다 ♥` : `${x.by}님이 ${x.where || "캠퍼스"}에서 인사했다` });
    for (const x of (c.notes || [])) if (!blk(x.byId)) lines.push({ at: x.at, k: "note", m: `${x.by}님의 쪽지: "${x.m}"` });
    const meets = (c.meets || []).length, notes = (c.notes || []).length;
    const reward = { xp: Math.round(hrs * 4 + meets * 6 + notes * 4), money: Math.round(hrs * 250 / 10) * 10, steps: Math.round(hrs * 900 + (rnd(7) % 500)), hours: Math.round(hrs * 10) / 10 };
    return { from: t0, to: t1, hours: reward.hours, lines: lines.slice(-14), reward };
  }

  board() {
    const t = now();
    if (!this.cache.board || t - this.cache.boardAt > 30000) {    // 접속할 때마다 전체를 정렬하지 않게 30초 동안 기억한다
      this.cache.board = [...this.chars.values()].filter(c => !c.banned && !DEBUG_ROLES.has(c.role)).sort((a, b) => (b.lv - a.lv) || ((b.xp || 0) - (a.xp || 0)) || (b.likes || 0) - (a.likes || 0)).slice(0, 10)
        .map(c => ({ id: c.id, name: c.name, tag: tagOf(c), dup: this.nameCount(c.name) > 1, lv: c.lv, title: c.title, roleName: c.roleName, likes: c.likes || 0 }));
      this.cache.boardAt = t;
    }
    return this.cache.board;
  }

  /* 총장 비밀번호 확인: 맞으면 이 연결(과 로그인한 캐릭터)이 총장이 될 수 있다. 5번 틀리면 10분 잠금 */
  async presAuth(conn, m, send) {
    const f = this.presFail.get(conn) || { n: 0, until: 0 };
    if (f.until > now() || this.presFailAll.until > now()) return send({ t: "presKey", ok: false, msg: "여러 번 틀려서 잠시 뒤에 다시 할 수 있어요." });
    if (!this.rate(conn, "presKey", 1500)) return send({ t: "presKey", ok: false, msg: "잠시 후 다시 시도해 주세요." });
    const key = typeof m.key === "string" ? m.key.slice(0, 64) : "";
    const good = !!key && (this.presKey ? (await sha("p:" + key)) === (await sha("p:" + this.presKey)) : (await pbkdf2(key, PRES_HASH.salt, PRES_HASH.it)) === PRES_HASH.h);
    if (!good) {
      if (++f.n >= 5) { f.n = 0; f.until = now() + 10 * 60e3; } this.presFail.set(conn, f);
      if (++this.presFailAll.n >= 30) this.presFailAll = { n: 0, until: now() + 10 * 60e3 };
      return send({ t: "presKey", ok: false, msg: "총장 비밀번호가 맞지 않아요." });
    }
    this.presFail.delete(conn); conn.st.pres = true; this.keep(conn);
    const me = conn.st.id && this.chars.get(conn.st.id); if (me) { me.presOk = true; await this.persist(me); }
    this.log("president auth ok");
    send({ t: "presKey", ok: true, msg: "총장 권한이 확인됐어요." });
  }

  /* ── 운영: 차단, 신고, 이름, 학번, 삭제 ── */
  async block(conn, me, m, send) {
    const id = clampStr(m.id, 40), c = this.chars.get(id); if (!c || id === me.id) return;
    const set = new Set(me.blocks || []);
    if (m.on === false) set.delete(id); else set.add(id);
    me.blocks = [...set].slice(-200); await this.persist(me);
    send({ t: "blocks", blocks: me.blocks, msg: m.on === false ? `${c.name}님 차단을 풀었어요.` : `${c.name}님을 차단했어요. 채팅, 이모트, 쪽지가 보이지 않아요.` });
  }
  async report(conn, me, m, send) {
    if (!this.rate(conn, "report", 10000)) return send({ t: "err", code: "slow", msg: "신고는 잠시 후 다시 할 수 있어요." });
    const c = this.chars.get(clampStr(m.id, 40)); if (!c || c.id === me.id) return;
    const why = REASONS[m.why] ? m.why : "etc", txt = clampStr(m.m, 120);
    const r = { at: now(), by: me.id, byName: me.name, id: c.id, name: c.name, why, m: txt, ch: conn.st.ch };
    this.reports.push(r); if (this.reports.length > 200) this.reports = this.reports.slice(-200);
    await this.store.put("meta:reports", this.reports);
    c.rep = (c.rep || []).filter(x => now() - x.at < REPORT_WIN && x.by !== me.id); c.rep.push({ by: me.id, at: now(), why });
    let auto = false;
    if (new Set(c.rep.map(x => x.by)).size >= REPORT_N && !(c.mutedUntil > now())) {
      c.mutedUntil = now() + AUTO_MUTE; auto = true; c.rep = [];
      this.log(`auto-mute ${c.name} (${c.id})`);
      this.bcast({ t: "err", code: "muted", msg: "여러 사람의 신고로 1시간 동안 채팅이 막혔어요." }, null, k => k.st.id === c.id);
    }
    await this.persist(c);
    send({ t: "reported", id: c.id, msg: `신고를 접수했어요. (${REASONS[why]})${auto ? " 여러 신고가 모여 그 캐릭터의 채팅을 잠시 막았어요." : ""}` });
  }
  /* ── 건의함 ── who는 도배를 막는 구분값(IP 등)으로만 쓰고 저장하지 않는다.
     캐릭터를 읽는 init()을 부르지 않는다(건의 한 건 때문에 저장소 전체를 읽지 않게). 일련번호만 읽는다. */
  sugInit() {
    if (!this.sugReady) this.sugReady = (async () => { try { this.sugSeq = +(await this.store.get("meta:sugSeq")) || 0; } catch (e) {} })();
    return this.sugReady;
  }
  async suggest(who, a) {
    await this.sugInit();
    a = a && typeof a === "object" ? a : {};
    const bad = (status, msg) => ({ status, body: { ok: false, msg } });
    const text = scrub(clampStr(a.text, 300));
    if ([...text].length < 4) return bad(400, "조금만 더 길게 적어 주세요.");
    const t = now(), day = Math.floor((t + KST) / 864e5);
    if (this.sugDay.d !== day) this.sugDay = { d: day, n: 0, by: new Map() };
    const key = hash("sug:" + who), u = this.sugDay.by.get(key) || { n: 0, last: 0 };
    if (t - u.last < SUG_GAP) return bad(429, "건의는 20초에 한 번만 보낼 수 있어요.");
    if (u.n >= SUG_PER_DAY) return bad(429, "오늘은 건의를 충분히 보냈어요. 내일 또 부탁해요.");
    if (this.sugDay.n >= SUG_DAY_CAP) return bad(429, "오늘 건의함이 가득 찼어요. 내일 다시 넣어 주세요.");
    u.n++; u.last = t; this.sugDay.by.set(key, u);
    if (this.sugLast.includes(text)) return { status: 200, body: { ok: true, dup: true, msg: "이미 받은 건의예요. 고마워요!" } };
    this.sugDay.n++; this.sugLast.push(text); if (this.sugLast.length > 50) this.sugLast.shift();
    const seq = ++this.sugSeq;
    const it = { seq, at: t, kind: SUG_KINDS.includes(a.kind) ? a.kind : "etc", text, nick: scrub(clampStr(a.nick, 12)) || "익명",
      where: scrub(clampStr(a.where, 24)), role: ROLES.includes(a.role) ? a.role : "", ref: scrub(clampStr(a.ref, 120)) };
    await this.store.put(sugKey(seq), it);
    await this.store.put("meta:sugSeq", seq);
    if (seq > SUG_KEEP) await this.store.del(sugKey(seq - SUG_KEEP));   // 오래된 것은 하나씩 밀어낸다
    return { status: 200, body: { ok: true, seq, msg: "건의를 접수했어요. 고마워요!" } };
  }
  /* ── 놀이 좋아요, 싫어요 (POST /rate) ── 예전에는 이름이 rate라서 연결별 속도 제한 rate(conn, kind, ms)를 덮어써
     모든 속도 제한(채팅, 인사, 저장 등)이 꺼져 있었다. 그래서 vote로 이름을 바꿨다. 놀이마다 {up, down} 합계만 저장한다. 같은 곳(who)에서 같은 놀이는 하루 한 표, 마음을 바꾸면 덮어쓴다.
     who는 하루치 메모리에서 중복을 막는 데만 쓰고 저장하지 않는다. */
  async vote(who, a) {
    a = a && typeof a === "object" ? a : {};
    const id = String(a.id || "").slice(0, 24), v = a.v === 1 ? 1 : a.v === -1 ? -1 : 0;
    if (!/^[a-z0-9_-]{2,24}$/.test(id) || !v) return { status: 400, body: { ok: false, msg: "id, v(1|-1)" } };
    const day = Math.floor((now() + KST) / 864e5);
    if (this.rateDay.d !== day) this.rateDay = { d: day, by: new Map(), n: 0 };
    if (this.rateDay.n > 20000) return { status: 429, body: { ok: false, msg: "오늘은 표가 너무 많아요" } };
    const key = hash("rate:" + who + ":" + id), prev = this.rateDay.by.get(key) || 0;
    const k = "rate:" + id; const c = (await this.store.get(k)) || { up: 0, down: 0 };
    if (prev !== v) {
      if (prev === 1) c.up = Math.max(0, c.up - 1); if (prev === -1) c.down = Math.max(0, c.down - 1);
      if (v === 1) c.up++; else c.down++;
      this.rateDay.by.set(key, v); this.rateDay.n++;
      await this.store.put(k, c);
      const ids = (await this.store.get("meta:rateIds")) || [];
      if (!ids.includes(id) && ids.length < 200) { ids.push(id); await this.store.put("meta:rateIds", ids); }
    }
    return { status: 200, body: { ok: true, id, up: c.up, down: c.down } };
  }
  async rates() {
    const ids = (await this.store.get("meta:rateIds")) || [], out = {};
    for (const id of ids) { const c = await this.store.get("rate:" + id); if (c) out[id] = { up: c.up | 0, down: c.down | 0 }; }
    return { ok: true, rates: out };
  }
  /* since 다음 번호부터 차례로 읽는다(목록 전체를 훑지 않는다). 지워진 번호는 건너뛴다 */
  async suggestions(since, n) {
    await this.sugInit();
    since = Math.floor(num(since, 0, 1e12, 0)); n = num(n, 1, 500, 200);
    const items = [];
    for (let q = Math.max(since, this.sugSeq - SUG_KEEP) + 1; q <= this.sugSeq && items.length < n; q++) { const v = await this.store.get(sugKey(q)); if (v && v.seq === q) items.push(v); }
    return { ok: true, seq: this.sugSeq, items };
  }
  async renameChar(c, name) {
    this.nameDel(c);
    c.oldNames = [c.name, ...(c.oldNames || [])].slice(0, 5); c.name = name; c.renamedAt = now();
    this.nameAdd(c); this.cache.board = null; await this.persist(c);
    this.bcast({ t: "char", char: this.pub(c, this.online(c.id)) });
  }
  async rename(conn, me, m, send) {
    if (!this.rate(conn, "rename", 3000)) return;
    if ((me.renamedAt || 0) + RENAME_EVERY > now()) return send({ t: "err", code: "rename_wait", msg: `이름은 7일에 한 번 바꿀 수 있어요. (${new Date(me.renamedAt + RENAME_EVERY + KST).toISOString().slice(5, 16).replace("T", " ")} 이후)` });
    const [name, err] = validName(m.name); if (!name) return send({ t: "err", code: "bad_name", msg: err });
    if (me.pinH && !(await this.pinOk(me, m.pin))) return send({ t: "err", code: "bad_pin", msg: "비밀번호가 맞지 않아요." });
    await this.renameChar(me, name);
    send({ t: "renamed", name, you: this.mine(me) });
  }
  async setSid(conn, me, m, send) {
    if (!this.rate(conn, "setSid", 3000)) return;
    if (me.sidOwn && (me.sidAt || 0) + SID_EVERY > now()) return send({ t: "err", code: "sid_wait", msg: "직접 넣은 학번은 30일에 한 번 바꿀 수 있어요." });
    if (me.pinH && !(await this.pinOk(me, m.pin))) return send({ t: "err", code: "bad_pin", msg: "비밀번호가 맞지 않아요." });
    let s;
    if (m.sid === "auto") s = this.newSid(me.role);   // 다시 서버가 정한 학번으로
    else { const [v, e] = validOwnSid(m.sid); if (!v) return send({ t: "err", code: "bad_sid", msg: e }); s = v;
      if (this.bySid.has(s) && this.bySid.get(s) !== me.id) return send({ t: "err", code: "sid_taken", msg: "이미 등록된 학번이에요. 본인 학번인데 다른 캐릭터가 쓰고 있으면 신고해 주세요." }); }
    this.bySid.delete(me.sid); me.sid = s; me.sidOwn = m.sid !== "auto"; me.sidAt = now(); this.bySid.set(s, me.id);
    await this.persist(me);
    send({ t: "sidSet", sid: s, sidOwn: me.sidOwn, you: this.mine(me) });
    this.bcast({ t: "char", char: this.pub(me, true) }, conn);
  }
  async removeChar(c, why) {
    this.chars.delete(c.id); this.nameDel(c); if (c.sid) this.bySid.delete(c.sid);
    this.cache.board = null; this.cache.recent = null; this.dropMarksOf(c.id);
    try { await this.ranks.drop(c.id); } catch (e) { this.log("rank drop " + e); }
    try { await this.cup.drop(c.id); } catch (e) {}
    try { await this.siege.drop(c.id); } catch (e) {}
    await this.unstore("c:" + c.id); await this.unstore("s:" + c.id);
    for (const k of [...this.conns]) if (k.st.id === c.id) { try { k.send(JSON.stringify({ t: "deleted", msg: why || "캐릭터를 지웠어요." })); } catch (e) {} this.attach(k, null); }
    this.bcast({ t: "gone", id: c.id });
  }
  async selfDelete(conn, me, m, send) {
    if (!this.rate(conn, "delete", 3000)) return;
    const ok = me.pinH ? await this.pinOk(me, m.pin) : clampStr(m.confirm, 12) === me.name;
    if (!ok) return send({ t: "err", code: "bad_pin", msg: me.pinH ? "비밀번호가 맞지 않아요." : "확인용으로 캐릭터 이름을 정확히 넣어 주세요." });
    this.log(`self-delete ${me.name} (${me.id})`);
    await this.removeChar(me, "캐릭터와 서버 세이브를 지웠어요. 그동안 고마웠어요!");
  }

  /* ── 관리자 (ADMIN_KEY 필요). worker/node의 POST /admin 이 부른다 ── */
  async admin(key, a) {
    await this.init();
    if (!this.adminKey) return { status: 503, body: { ok: false, msg: "ADMIN_KEY가 설정되지 않았어요." } };
    if (this.adminFail.until > now()) return { status: 429, body: { ok: false, msg: "잠시 후 다시 시도해 주세요." } };
    if (typeof key !== "string" || (await sha("k:" + key)) !== (await sha("k:" + this.adminKey))) {
      if (++this.adminFail.n >= 5) { this.adminFail = { n: 0, until: now() + 5 * 60e3 }; }
      return { status: 401, body: { ok: false, msg: "관리자 키가 맞지 않아요." } };
    }
    this.adminFail.n = 0;
    a = a && typeof a === "object" ? a : {};
    const find = q => { q = clampStr(q, 40); if (!q) return null; const byN = this.byName.get(q.toLowerCase()); return this.chars.get(q) || this.chars.get(this.bySid.get(normSid(q))) || (byN && byN.size === 1 ? this.chars.get([...byN][0]) : null); };
    const info = c => ({ ...this.pub(c, this.online(c.id)), sid: c.sid, banned: !!c.banned, banWhy: c.banWhy || "", mutedUntil: c.mutedUntil || 0, oldNames: c.oldNames || [], reports: this.reports.filter(r => r.id === c.id).length });
    const ok = (o = {}) => ({ status: 200, body: { ok: true, ...o } });
    const need = () => { const c = find(a.id || a.q); if (!c) throw { status: 404, body: { ok: false, msg: this.nameCount(a.id || a.q) > 1 ? "같은 이름이 여러 명이에요. id나 학번으로 지정해 주세요." : "캐릭터를 찾지 못했어요." } }; return c; };
    this.log(`admin op ${a.op}`);
    try {
      switch (a.op) {
        case "stats": return ok({ usage: this.usagePub(), maxChars: MAX_CHARS, online: this.onlineCount(), total: this.chars.size, channels: this.channels(), notice: this.noticePub(), reports: this.reports.length, banned: [...this.chars.values()].filter(c => c.banned).length });
        case "notice": {
          const m = clampStr(a.m, 200);
          this.notice = m ? { m, at: now(), until: a.mins ? now() + num(a.mins, 1, 60 * 24 * 30) * 60e3 : 0 } : null;
          await this.store.put("meta:notice", this.notice);
          this.bcast({ t: "notice", notice: this.noticePub() });
          return ok({ notice: this.noticePub() });
        }
        case "reports": return ok({ reports: this.reports.slice(-num(a.n, 1, 200, 50)).reverse() });
        case "clearReports": this.reports = []; await this.store.put("meta:reports", []); return ok();
        case "suggests": { const r = await this.suggestions(Math.max(0, this.sugSeq - num(a.n, 1, 500, 50)), 500); return ok({ seq: r.seq, suggests: r.items.reverse() }); }
        case "delSuggest": { await this.sugInit(); await this.store.del(sugKey(num(a.seq, 0, 1e12))); return ok(); }
        case "find": { const q = clampStr(a.q, 40).toLowerCase(); const r = [...this.chars.values()].filter(c => c.id === a.q || c.sid === normSid(a.q) || c.name.toLowerCase().includes(q)).slice(0, 30).map(info); return ok({ chars: r }); }
        case "mute": { const c = need(); c.mutedUntil = num(a.mins, 0, 60 * 24 * 30, 60) ? now() + num(a.mins, 0, 60 * 24 * 30, 60) * 60e3 : 0; await this.persist(c);
          if (c.mutedUntil) this.bcast({ t: "err", code: "muted", msg: `운영자가 채팅을 ${Math.round((c.mutedUntil - now()) / 60000)}분 동안 막았어요.` }, null, k => k.st.id === c.id); return ok({ char: info(c) }); }
        case "ban": { const c = need(); c.banned = a.on !== false; c.banWhy = clampStr(a.why, 60); await this.persist(c);
          if (c.banned) this.dropMarksOf(c.id);
          if (c.banned) for (const k of [...this.conns]) if (k.st.id === c.id) { try { this.drop(k, { t: "err", code: "banned", msg: "이용이 정지됐어요." + (c.banWhy ? " (" + c.banWhy + ")" : "") }); } catch (e) {} }
          this.cache.board = null; this.cache.recent = null;
          return ok({ char: info(c) }); }
        case "marks": return ok({ marks: this.marks.slice(-num(a.n, 1, 200, 100)).reverse() });
        case "delMark": { const x = this.marks.find(k => k.id === a.id); if (!x) return { status: 404, body: { ok: false, msg: "그 포스트잇이 없어요." } }; this.marks = this.marks.filter(k => k !== x); this.saveEv("marks"); this.bcast({ t: "markGone", id: x.id }); return ok(); }
        case "kick": { const c = need(); for (const k of [...this.conns]) if (k.st.id === c.id) this.drop(k, "운영자가 연결을 끊었어요.", 1000); return ok(); }
        case "rename": { const c = need(); const [name, err] = validName(a.name); if (!name) return { status: 400, body: { ok: false, msg: err } };
          await this.renameChar(c, name); c.renamedAt = 0; await this.persist(c); return ok({ char: info(c) }); }
        case "freeSid": { const c = need(); this.bySid.delete(c.sid); c.sid = this.newSid(c.role); c.sidOwn = false; this.bySid.set(c.sid, c.id); await this.persist(c); return ok({ char: info(c) }); }
        case "delete": { const c = need(); await this.removeChar(c, "운영자가 캐릭터를 지웠어요."); return ok(); }
        case "purgeBadNames": { const removed = await this.purgeBadNames(); return ok({ removed, count: removed.length }); }
        default: return { status: 400, body: { ok: false, msg: "op: marks|delMark|stats|notice|reports|clearReports|suggests|delSuggest|find|mute|ban|kick|rename|freeSid|delete|purgeBadNames" } };
      }
    } catch (e) { if (e && e.status) return e; throw e; }
  }

  /* ── 공동 이벤트 (한국 시간 기준, 모두에게 같다) ── */
  bossWindow(k) { return (k.m >= 20 && k.m < 30) || k.m >= 50; }
  ensureBoss(ch, quiet) {
    const t = now(), k = kst(t); if (!this.bossWindow(k)) return;
    const slot = Math.floor((t + KST) / 1800e3), bid = "b" + slot, cur = this.bosses.get(ch);
    if (cur && cur.id === bid) return;
    const b = BOSSES[hash(bid) % BOSSES.length], n = Math.max(1, this.onlineCount(ch));
    const max = Math.round(b.hp * (0.6 + 0.4 * n));
    this.bosses.set(ch, { id: bid, k: b.k, name: b.name, spot: SPOTS[hash(bid + "s") % SPOTS.length], hp: max, max, until: t + ((k.m >= 50 ? 60 : 30) - k.m) * 60e3, hit: {}, ch, sAt: t });
    this.saveEv("bosses");
    if (!quiet) this.bcastCh(ch, { t: "boss", boss: this.bossPub(ch) });
  }
  tick(t = now()) {
    this.eventPeriod = Math.floor(t / 600e3);
    const k = kst(t), slot = Math.floor((t + KST) / 1800e3);   // 30분 칸
    // 공동 보스: 매시 20분, 50분에 10분간. 사람이 있는 채널마다 하나씩
    if (this.bossWindow(k)) {
      for (const ch of this.members.keys()) this.ensureBoss(ch);
    } else if (this.bosses.size) {
      for (const [ch, b] of this.bosses) if (b.hp > 0) this.bcastCh(ch, { t: "bossEnd", id: b.id, win: false });
      this.bosses.clear(); this.saveEv("bosses");
    }
    // 번개 모임: 매시 정각, 30분에 열리고 10분 뒤 마감
    const mid = "m" + slot, open = k.m % 30 < 10;
    if (open && (!this.meetup || this.meetup.id !== mid)) {
      this.meetup = { id: mid, spot: SPOTS[hash(mid) % SPOTS.length], until: t + (10 - (k.m % 30)) * 60e3, at: t };
      this.saveEv("meetup");
      this.bcast({ t: "meetup", meetup: this.meetup });
    } else if (!open && this.meetup && !this.meetup.done) {
      const mine = this.meetup.id === mid;      // 이번 칸의 모임이면 마감을 알린다(지난 칸 것은 조용히 닫는다)
      this.meetup.done = true; this.saveEv("meetup");
      if (mine) this.bcast({ t: "meetupEnd", id: mid, spot: this.meetup.spot });   // 참석 판정은 각자 위치로(클라이언트), 보상은 인원수 비례
    }
    if (this.notice && this.notice.until && this.notice.until < t) { this.notice = null; this.store.put("meta:notice", null); }
  }
  /* 다음에 tick이 꼭 불려야 하는 때: 다음 10분 경계 직후(보스, 모임이 열리고 닫히는 때) */
  nextTick(t = now()) { return (Math.floor(t / 600e3) + 1) * 600e3 + 1500; }
  bossPub(ch) { const b = this.bosses.get(ch); return b && { id: b.id, k: b.k, name: b.name, spot: b.spot, hp: b.hp, max: b.max, until: b.until, ch }; }
  hit(conn, me, m, send) {
    const ch = conn.st.ch, b = this.bosses.get(ch); if (!b || b.id !== m.id || b.hp <= 0) return;
    // 피해는 서버가 정한다(m.d 무시): 캐릭터당(탭 여러 개 합산) 450ms에 한 번, 보스 60m 안, Lv은 30까지만.
    // 한 사람 몫 상한은 최근 30초 안에 실제로 때린 사람 수로 나눈다(1명이면 전부, 2명 50%, 3명 34%, 4명 이상 25%).
    // 예전엔 채널 접속자가 2명 이상이면 무조건 25%여서, 때리는 사람이 4명 미만이면 보스가 끝까지 안 죽었다(건의 2026-11-29).
    const tt = now(); b.lastHit = b.lastHit || {}; b.hitN = b.hitN || {};
    if (tt - (b.lastHit[me.id] || 0) < 450) return;
    const sp = BOSS_XZ[b.spot]; if (sp && Math.hypot(conn.st.x - sp[0], conn.st.z - sp[1]) > 60) return;
    b.lastHit[me.id] = tt;
    const hn = b.hitN[me.id] = (b.hitN[me.id] || 0) + 1, hlv = Math.max(1, Math.min(30, me.lv | 0));
    let act = 0; for (const id in b.lastHit) if (tt - b.lastHit[id] < 30000) act++;
    const share = act <= 1 ? b.max : Math.max(40, Math.ceil(b.max / Math.min(4, act)));
    const d = Math.min(4 + Math.floor(hlv / 3) + hash(b.id + ":" + me.id + ":" + hn) % 5, share - (b.hit[me.id] || 0));
    if (d <= 0) return;
    b.hp = Math.max(0, b.hp - d); b.hit[me.id] = (b.hit[me.id] || 0) + d;
    if (b.hp <= 0) {
      const rank = Object.entries(b.hit).sort((p, q) => q[1] - p[1]).map(([id, dmg]) => ({ id, name: (this.chars.get(id) || {}).name || "?", dmg }));
      const o = { t: "bossDown", id: b.id, name: b.name, k: b.k, rank: rank.slice(0, 10), n: rank.length };
      // 각자에게 자기 피해량을 같이 보낸다(새로 고침해서 잊었어도 보상을 받게)
      for (const k of this.conns) if (k.st.id && k.st.ch === ch) try { k.send(JSON.stringify({ ...o, mine: b.hit[k.st.id] || 0 })); } catch (e) {}
      { const g = this.ensureGoal(); if (g.k === "boss" && !g.done) { for (const id of Object.keys(b.hit)) if (id !== me.id && (g.by[id] != null || Object.keys(g.by).length < 500)) g.by[id] = (g.by[id] || 0) + 1; this.goalAdd("boss", me.id, 1); } }   // 때린 사람 모두의 기여로
      this.saveEv("bosses");
    } else {
      // 체력 갱신은 0.4초에 한 번만 채널 모두에게, 저장은 15초에 한 번
      if (!b.lastB || tt - b.lastB > 400) { b.lastB = tt; this.bcastCh(ch, { t: "bossHp", id: b.id, hp: b.hp, max: b.max, by: me.name, d }); }
      if (tt - (b.sAt || 0) > 15000) { b.sAt = tt; this.saveEv("bosses"); }
    }
  }
}

export const _test = { CLOCK_MS, MAX_CHARS, PRUNE_AFTER, ROLES, SID_HEAD, SID_LABEL, clampStr, scrub, SUG_KINDS, pbkdf2, PRES_HASH, tagOf, validName, kst, clean, sanitizeSched, validPin, SID_RE, validOwnSid, maskSid, CH_CAP };
