/* 관리자 페이지 (GET /admin). 실제 권한은 POST /admin 의 관리자 키(ADMIN_KEY)로만 확인한다.
   키는 Cloudflare 대시보드 → Workers → gwanak-world → Settings → Variables and Secrets 에서 ADMIN_KEY(Secret)로 넣는다.
   로컬: ADMIN_KEY=... node node.js */
export const ADMIN_HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>관악 월드 운영</title><style>
body{font:14px/1.5 system-ui,'Apple SD Gothic Neo',sans-serif;max-width:860px;margin:0 auto;padding:16px;background:#101921;color:#f3ecd9}
input,select,textarea,button{font:inherit;border-radius:8px;border:1px solid #ffffff33;background:#1b2733;color:#f3ecd9;padding:6px 8px}
button{cursor:pointer;background:#26394b}button.pri{background:#f0b33a;color:#1b2733;font-weight:700}
fieldset{border:1px solid #ffffff22;border-radius:12px;margin:12px 0;padding:10px}legend{color:#f0b33a}
.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}pre{white-space:pre-wrap;background:#0008;padding:10px;border-radius:10px;max-height:50vh;overflow:auto}
</style></head><body>
<h1>🌐 관악 월드 운영</h1>
<p>관리자 키는 이 브라우저 탭에만 잠시 둡니다(저장하지 않음).</p>
<div class="row"><input id="key" type="password" placeholder="ADMIN_KEY" size="30"><button class="pri" onclick="go({op:'stats'})">상태 보기</button></div>
<fieldset><legend>공지</legend><div class="row"><input id="nm" placeholder="모두에게 보일 공지 (비우면 내림)" size="50"><input id="nmin" type="number" placeholder="분(0=계속)" style="width:110px">
<button onclick="go({op:'notice',m:v('nm'),mins:+v('nmin')||0})">공지 올리기</button></div></fieldset>
<fieldset><legend>신고</legend><div class="row"><button onclick="go({op:'reports',n:100})">최근 신고</button><button onclick="if(confirm('신고 목록을 비울까요?'))go({op:'clearReports'})">목록 비우기</button></div></fieldset>
<fieldset><legend>건의함</legend><div class="row"><button onclick="go({op:'suggests',n:100})">최근 건의</button><input id="sseq" type="number" placeholder="건의 번호(seq)" style="width:150px"><button onclick="if(confirm('이 건의를 지울까요?'))go({op:'delSuggest',seq:+v('sseq')})">지우기</button></div>
<p style="margin:4px 0;color:#f3ecd9aa">건의는 하루 한 번 공개 저장소의 suggestions/inbox 로 옮겨집니다. 옮겨지기 전에 지우면 저장소에 올라가지 않아요.</p></fieldset>
<fieldset><legend>캐릭터</legend>
<div class="row"><input id="q" placeholder="이름, 학번, id"><button onclick="go({op:'find',q:v('q')})">찾기</button></div>
<div class="row"><input id="id" placeholder="대상 id 또는 학번">
<input id="mins" type="number" placeholder="채팅 금지 분" style="width:120px"><button onclick="go({op:'mute',id:v('id'),mins:+v('mins')||60})">채팅 금지</button><button onclick="go({op:'mute',id:v('id'),mins:0})">해제</button></div>
<div class="row"><input id="why" placeholder="정지 사유"><button onclick="go({op:'ban',id:v('id'),why:v('why')})">정지</button><button onclick="go({op:'ban',id:v('id'),on:false})">정지 해제</button><button onclick="go({op:'kick',id:v('id')})">내보내기</button></div>
<div class="row"><input id="nn" placeholder="새 이름"><button onclick="go({op:'rename',id:v('id'),name:v('nn')})">이름 바꾸기</button>
<button onclick="go({op:'freeSid',id:v('id')})">직접 넣은 학번 풀기</button>
<button onclick="if(confirm('정말 지울까요? 되돌릴 수 없어요.'))go({op:'delete',id:v('id')})">캐릭터 삭제</button>
<button onclick="if(confirm('금칙어, 불량 이름을 쓰는 기존 캐릭터를 모두 정리할까요?'))go({op:'purgeBadNames'})">불량 이름 일괄 삭제</button></div></fieldset>
<pre id="out">결과가 여기에 나옵니다.</pre>
<script>
const v=id=>document.getElementById(id).value.trim();
async function go(a){const o=document.getElementById('out');o.textContent='…';
 try{const r=await fetch(location.pathname,{method:'POST',headers:{'content-type':'application/json','x-admin-key':v('key')},body:JSON.stringify(a)});
 const j=await r.json();o.textContent=r.status+'\\n'+JSON.stringify(j,(k,x)=>typeof x==='number'&&x>1.6e12&&x<2.2e12?new Date(x).toLocaleString('ko-KR'):x,2);}catch(e){o.textContent='오류: '+e.message;}}
</script></body></html>`;
