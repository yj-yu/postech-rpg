/* Fictional campus characters; no real student identities.
 * Supporter uses the mapped main stadium (sports), not the unmapped festival POI.
 * Fictional meeting location, not an actual team schedule.
 * https://www.postech.ac.kr/kor/college-life/stadium.do */
PRPG.CAMPUS_CAST=[["senior","계단 마스터 선배","stairs",10963539,["78계단을 오르면 강의실 도착 전에 이미 오늘의 운동 완료.","오늘은 78계단이 나보다 출석률이 높네."]],["researcher","재현성 수호자","research",5601674,["실험이 잘 되면 기쁘고, 왜 잘 됐는지 모르면 무섭다.","커피가 아니라 실험 조건을 추가하는 중입니다."]],["club","동아리 홍보왕","student",13802312,["동아리 가입하면 친구가 생겨요. 회의도 생겨요.","딱 5분만 설명할게요. 발표 자료는 32장입니다."]],["runner","포카전 응원단원","sports",10302279,["응원은 에너지 보존 법칙의 예외입니다.","포카전 준비 운동: 목소리부터 풀기!"]],["friend","통집 약속 친구","cabin",6916443,["오늘 메뉴 투표는 이미 세 번째 결선입니다.","연못 한 바퀴 돌고 가자. 오늘은 하늘이 좋네."]],["reader","도서관 탐험가","library",7103637,["책을 빌리러 왔다가 책상에 정착했습니다.","공부 계획표를 만드는 데 공부 시간을 다 썼어."]],["fresh","새내기","eng2",4426650,["강의실은 찾았는데 강의 내용은 아직 탐험 중.","내 시간표는 왜 최적화 문제가 되었을까?"]],["walker","지곡 산책 친구","pond",10059598,["오늘의 가장 중요한 일정: 연못 구경.","바람이 불어서 머리 스타일이 자동 업데이트됐어."]]];
PRPG.npcPosition=function(t,anchor,phase){const a=t*.24+phase;return [anchor[0]+Math.cos(a)*5,anchor[1]+Math.sin(a)*5]};

// Direct source: yj-yu/gwanak-rpg npc-routing.js @ 92ef8ce80d0e21971b29d8933cdd27760f0ba39c.
// Kept in a private scope to avoid changing shared script/module interfaces.
(function(){
// Scheduled walkers share a shortest-path tree for each departure point.
// Directed walking costs include uphill grades and crossings installed by Roads.
function createNpcRouter(adjacency) {
  const trees = new Map();
  const pending = new Set();
  const limit = 24;

  // Index the continuation of every directed edge once. -1 is a junction;
  // -2 is a dead end with only the edge back to the preceding point.
  let offsets, destinations, weights, onward;
  let counted = 0, packed = 0;
  function pack(deadline) {
    if (!offsets) offsets = new Uint32Array(adjacency.length + 1);
    while (counted < adjacency.length) {
      offsets[counted + 1] = offsets[counted] + adjacency[counted].length;
      counted++;
      if (deadline !== Infinity && counted % 128 === 0 && performance.now() >= deadline) return false;
    }
    if (!destinations) {
      const count = offsets[counted];
      destinations = new Uint32Array(count);
      weights = new Float64Array(count);
      onward = new Int32Array(count);
    }
    while (packed < adjacency.length) {
      const row = adjacency[packed];
      for (let i = 0; i < row.length; i++) {
        const edge = row[i], to = edge[0], exits = adjacency[to], slot = offsets[packed] + i;
        destinations[slot] = to;
        weights[slot] = edge[3] ?? edge[1];
        let next = -1;
        if (exits.length === 1 && exits[0][0] === packed) next = -2;
        if (exits.length === 2) {
          if (exits[0][0] === packed) next = offsets[to] + 1;
          else if (exits[1][0] === packed) next = offsets[to];
        }
        onward[slot] = next;
      }
      packed++;
      if (deadline !== Infinity && packed % 32 === 0 && performance.now() >= deadline) return false;
    }
    return true;
  }

  function treeFor(source) {
    let tree = trees.get(source);
    if (tree) {
      trees.delete(source);
    } else {
      if (trees.size >= limit) trees.delete(trees.keys().next().value);
      const parent = new Int32Array(adjacency.length).fill(-1);
      parent[source] = source;
      const distance = new Float64Array(adjacency.length).fill(Infinity);
      distance[source] = 0;
      tree = {parent, search: {
        distance,
        heap: [source], scores: [0], size: 1,
      }};
    }
    trees.set(source, tree);
    return tree;
  }

  function push(search, node, score) {
    const {heap, scores} = search;
    let slot = search.size++;
    while (slot > 0) {
      const parent = (slot - 1) >> 1;
      if (scores[parent] <= score) break;
      heap[slot] = heap[parent];
      scores[slot] = scores[parent];
      slot = parent;
    }
    heap[slot] = node;
    scores[slot] = score;
  }

  // Settle the next node AND expand its edges before pausing, so another
  // destination can continue exactly where this request stopped.
  function advance(tree, target, deadline) {
    const search = tree.search;
    if (!search) return;
    const {heap, scores, distance} = search;
    let pops = 0;
    while (search.size) {
      if (target >= 0 && distance[target] <= scores[0]) return;
      const node = heap[0], base = scores[0];
      const size = --search.size;
      const last = heap[size], priority = scores[size];
      let slot = 0, child = 1;
      while (child < size) {
        if (child + 1 < size && scores[child + 1] < scores[child]) child++;
        if (scores[child] >= priority) break;
        heap[slot] = heap[child];
        scores[slot] = scores[child];
        slot = child;
        child = slot * 2 + 1;
      }
      heap[slot] = last;
      scores[slot] = priority;
      if (base === distance[node]) {
        for (let i = offsets[node]; i < offsets[node + 1]; i++) {
          let arc = i, previous = node, cost = base;
          // Each bend still gets a predecessor. Entering from the other end
          // can improve it later. Limit the run so idle work stays interruptible.
          for (let hops = 0; ; hops++) {
            const next = destinations[arc];
            cost += weights[arc];
            if (cost >= distance[next]) break;
            distance[next] = cost;
            tree.parent[next] = previous;
            arc = onward[arc];
            if (arc === -2) break;
            if (arc === -1 || hops >= 31) {
              push(search, next, cost);
              break;
            }
            previous = next;
          }
        }
      }
      if (deadline !== Infinity && ++pops % 32 === 0 && performance.now() >= deadline) break;
    }
    if (!search.size) tree.search = null; // Only the predecessors are needed now.
  }

  function route(from, to) {
    if (!adjacency[from] || !adjacency[to]) return null;
    if (from === to) return [from];
    pack(Infinity);
    const tree = treeFor(from);
    advance(tree, to, Infinity);
    if (tree.parent[to] === -1) return null;
    const result = [to];
    for (let node = to; node !== from;) {
      node = tree.parent[node];
      result.push(node);
    }
    return result.reverse();
  }

  function prepare(from) {
    if (!adjacency[from] || trees.get(from)?.search === null || pending.has(from)) return false;
    pending.add(from);
    return true;
  }

  function warm(deadline) {
    if (pending.size && !pack(deadline)) return false;
    for (const from of pending) {
      if (performance.now() >= deadline) break;
      const tree = treeFor(from);
      advance(tree, -1, deadline);
      if (tree.search) break;
      pending.delete(from);
    }
    return pending.size === 0;
  }

  function invalidate() {
    offsets = destinations = weights = onward = null;
    counted = packed = 0;
    trees.clear();
    pending.clear();
  }
  return {route, prepare, warm, invalidate};
}

// Local adapter: pedestrian paths only, with existing POSTECH collision/ground.
// Graph edges are sampled, not inferred between disconnected OSM paths.
PRPG.npcSegmentClear=function(a,b,w,solids=w.solids){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.ceil(len/.25));
 let last;
 for(let i=0;i<=steps;i++){
  const x=a[0]+(b[0]-a[0])*i/steps,z=a[1]+(b[1]-a[1])*i/steps;
  if(!PRPG.canStand(x,z,.4,solids,w.bounds||104))return false;
  const h=w.ground?.(x,z)??0;
  if(!Number.isFinite(h)||(last!==undefined&&Math.abs(h-last)>.22))return false;
  last=h;
 }
 return true;
};
PRPG.npcPathGraph=function(w,anchors){
 const points=[],adj=[],ids=new Map(),types=new Set(["footway","pedestrian","path","steps"]);
 const node=(p)=>{const k=p.join(",");if(!ids.has(k)){ids.set(k,points.length);points.push(p);adj.push([]);}return ids.get(k);};
 const near=p=>anchors.some(a=>Math.hypot(a[0]-p[0],a[1]-p[1])<=50);
 for(const road of w.D.r||[]){
  if(!types.has(road.t)||road.tu||road.br||road.bridge)continue;
  const p=road.displayPath||road.p;if(!Array.isArray(p))continue;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];if(!a?.slice(0,2).every(Number.isFinite)||!b?.slice(0,2).every(Number.isFinite))continue;
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!Number.isFinite(len)||len<.01)continue;
   const count=Math.ceil(len/8),at=j=>j===0?a.slice(0,2):j===count?b.slice(0,2):[a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count];
   for(let j=0;j<count;j++){
    const u=at(j),v=at(j+1);if(!near(u)||!near(v)||!PRPG.npcSegmentClear(u,v,w))continue;
    const x=node(u),y=node(v),d=Math.hypot(v[0]-u[0],v[1]-u[1]);
    if(x!==y&&!adj[x].some(e=>e[0]===y)){adj[x].push([y,d]);adj[y].push([x,d]);}
   }
  }
 }
 return {points,router:createNpcRouter(adj)};
};
PRPG.npcPatrol=function(graph,anchor,w,solids){
 const {points,router}=graph;
 const ordered=points.map((p,i)=>({i,d:Math.hypot(p[0]-anchor[0],p[1]-anchor[1])})).sort((a,b)=>a.d-b.d);
 for(const s of ordered.filter(q=>q.d<=35).slice(0,8)){
  const a=points[s.i];if(!PRPG.canStand(a[0],a[1],.4,solids,w.bounds||104))continue;
  const targets=ordered.map(q=>({...q,span:Math.hypot(points[q.i][0]-a[0],points[q.i][1]-a[1])})).filter(q=>q.d<=50&&q.span>=8&&q.span<=24).sort((a,b)=>Math.abs(a.span-18)-Math.abs(b.span-18));
  for(const t of targets.slice(0,24)){
   const ids=router.route(s.i,t.i);if(!ids||ids.length<2)continue;
   const route=ids.map(i=>points[i]);let length=0;
   for(let i=1;i<route.length;i++)length+=Math.hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]);
   if(length<=65)return route;
  }
 }
 // No connected pedestrian route: remain at a clear local spot rather than
 // inventing a through-building shortcut. Prototype-only safe circular patrol.
 if(w.D.prototype){
  const loop=Array.from({length:24},(_,i)=>PRPG.npcPosition(i*2*Math.PI/(24*.24),anchor,0));
  if(loop.every((p,i)=>PRPG.npcSegmentClear(p,loop[(i+1)%loop.length],w,solids)))return [...loop,loop[0]];
 }
 for(const p of [anchor,...Array.from({length:16},(_,i)=>[anchor[0]+5*Math.cos(i*Math.PI/8),anchor[1]+5*Math.sin(i*Math.PI/8)])]){
  if(PRPG.canStand(p[0],p[1],.4,solids,w.bounds||104)&&Number.isFinite(w.ground?.(...p)??0))return [p];
 }
 return null;
};
// Gwanak index.html moveToward copied verbatim. Its result is proposed first,
// then checked against POSTECH's swept collision and live parked vehicle envelopes.
function moveToward(o,tx,tz,spd,dt){const dx=tx-o.x,dz=tz-o.z,d=Math.hypot(dx,dz);if(d<1e-3)return true;const s=spd*dt;if(s>=d){o.x=tx;o.z=tz;return true;}o.x+=dx/d*s;o.z+=dz/d*s;return false;}
PRPG.advanceCampusNpc=function(n,dt,w,solids){
 if(!Number.isFinite(dt)||dt<=0||n.route.length<2)return 0;
 let bud=1.35*Math.min(dt,.1),travel=0;
 for(let guard=0;bud>1e-6&&guard<n.route.length+1;guard++){
  const [tx,tz]=n.route[n.way],d=Math.hypot(tx-n.x,tz-n.z),q={x:n.x,z:n.z};
  const arrived=moveToward(q,tx,tz,bud,1);
  if(!PRPG.npcSegmentClear([n.x,n.z],[q.x,q.z],w,solids))break;
  const step=Math.hypot(q.x-n.x,q.z-n.z);
  // Gwanak NPC heading: +Z is the student rig's front.
  if(step>1e-6)n.yaw=Math.atan2(q.x-n.x,q.z-n.z);
  n.x=q.x;n.z=q.z;travel+=step;bud-=step;
  if(!arrived)break;
  if(n.way===n.route.length-1)n.dir=-1;else if(n.way===0)n.dir=1;
  n.way+=n.dir;
  if(d<1e-6&&n.route.length<2)break;
 }
 return travel;
};

})();
// POSTECH fleet adapter: the donor pedestrian movement must see both parked
// and locally simulated traffic bodies. A claimed traffic body moves into
// w.vehicles, so rebuild from the two live arrays before each NPC step.
function npcSolids(w){return w.solids.concat(PRPG.vehicleObstacles((w.vehicles||[]).concat(w.trafficVehicles||[])));}
PRPG.initCampusNPCs=function(w){
 // Adapted from yj-yu/koreaworld-rpg public/npc/npc.js. Notice someone once
 // per approach. Give a short nod at close range, then look back to the path.
 // The outer radius keeps someone hovering near the inner edge from retriggering.
 function pedestrianAttention(r,dt,dx,dz,yaw,seed,known,talking){
  const d2=dx*dx+dz*dz,reach=known?7:4.5+(seed%5)*.4;
  if(!(d2<81))r.noticed=false;
  let target=0;
  if(d2>.09&&d2<(talking?64:reach*reach)){
   const delta=Math.atan2(dx,dz)-yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta));
   if(Math.abs(a)<1.75){
    if(!r.noticed){r.noticed=true;r.noticeTime=0;}
    if(r.noticeTime<1.25+(seed%7)*.14||talking){
     target=Math.max(-.86,Math.min(.86,a));
     if(d2<9&&r.nodTime==null&&(known||talking||seed%3===0))r.nodTime=0;
    }
   }
  }
  if(r.noticed)r.noticeTime+=dt;
  r.gaze=(r.gaze||0)+(target-(r.gaze||0))*(-Math.expm1(-dt*7));
  if(Math.abs(r.gaze)<.0005&&!target)r.gaze=0;
  if(r.nodTime!=null)r.nodTime+=dt;
  r.nod=r.nodTime!=null&&r.nodTime<.62 ? .14*Math.sin(Math.PI*r.nodTime/.62)**2 : 0;
  if(!r.noticed&&!r.nod)r.nodTime=null;
 }
 // Keep collision headings exact. Smooth only the model, along the shortest arc.
 function pedestrianFacing(r,yaw,dt){
  if(r.facing==null)r.facing=yaw;
  const a=yaw-r.facing;
  return r.facing+=Math.atan2(Math.sin(a),Math.cos(a))*(-Math.expm1(-dt*12));
 }
 // The local student keeps the torso, hair, face details and limbs as siblings.
 // Bind these pivots only to crowd copies. Player and vehicle rigs stay intact.
 function bindNpcPose(g){
  const r=g.userData;if(!r?.torso||!r.knees)return;
  const head=new THREE.Group();head.name="npc head";head.position.y=1.52;
  for(const part of [...r.torso.children])if(part.position.y>1.55){
   part.position.y-=head.position.y;head.add(part);
  }
  r.torso.add(head);
  const feet=r.knees.map(knee=>{
   const shoe=knee.children.find(m=>m.position.y===-r.legLink);
   const ankle=new THREE.Group();ankle.position.y=-r.legLink;
   shoe.position.y=0;ankle.add(shoe);knee.add(ankle);return ankle;
  });
  return {head,feet};
 }
 // Each step covers half a cycle. The standing shoe travels backwards by the
 // distance the body moved. Solve both .35 m links from hip to ankle in +Z.
 const stride=1.22;
 function poseNpc(n){
  const rig=n.pose;if(!rig)return;
  const r=n.g.userData,scale=n.g.scale.y,reach=.25*stride*n.amp/scale;
  const t=(n.phase/(2*Math.PI)+.75)%1,u=(t*2)%1;
  const planted=reach*(1-2*u),swing=-reach*Math.cos(Math.PI*u);
  const link=r.legLink,down=Math.sqrt((2*link-.006)**2-planted**2);
  // Preserve the original collision root +.1 and the shoe sole offset -.058.
  r.figure.position.y=down+.058-.1/scale-r.legL.position.y-r.hipRestY;
  r.legL.rotation.x=r.legR.rotation.x=0;
  for(let i=0;i<2;i++){
   const support=(t<.5)===(i===0),z=support?planted:swing;
   const y=down-(support?0:.11*n.amp*Math.sin(Math.PI*u)**2);
   const bend=Math.acos(Math.min(1,Math.hypot(z,y)/(2*link))),pitch=Math.atan2(z,y);
   r.hips[i].rotation.x=-pitch-bend;r.knees[i].rotation.x=2*bend;
   rig.feet[i].rotation.x=pitch-bend;
  }
  rig.head.rotation.y=n.gaze;rig.head.rotation.x=n.nod;
 }
 const people=[],seen=new Set();
 // Preserve existing dialogue IDs when another tab has met a friend since startup.
 const key="postech.npc.talk.v1";
 function syncSeen(){try{const saved=JSON.parse(localStorage.getItem(key)||"[]");if(Array.isArray(saved))for(const id of saved)if(typeof id==="string")seen.add(id)}catch{}}
 syncSeen();
 const names=new Map(w.D.poi.map(p=>[p.id,p]));
 const cast=PRPG.CAMPUS_CAST.filter(c=>names.has(c[2])).map(c=>({c,anchor:[names.get(c[2]).c[0]+9,names.get(c[2]).c[1]+7]}));
 const graph=PRPG.npcPathGraph(w,cast.map(n=>n.anchor)),initial=npcSolids(w);
 for(const {c:[id,name,place,color,lines],anchor} of cast){
  const route=PRPG.npcPatrol(graph,anchor,w,initial);if(!route)continue;
  const g=PRPG.makeStudent(color),[x,z]=route[0];
  g.position.set(x,(w.ground?.(x,z)??0)+.1,z);w.scene.add(g);
  people.push({id,name,lines,g,route,x,z,way:1,dir:1,yaw:0,phase:people.length*1.7,amp:0,next:0,
    pose:bindNpcPose(g),index:people.length,chat:0});
 }
 // Gwanak vehicles.js people() (blob 258d9cb66f87448d32a3462dc60b6661291c3af7):
 // collect visible, outdoor NPC positions. All eight local actors are cheap
 // to include; the same snapshot also protects off-screen traffic recycling.
 w.campusPedestrianObstacles=()=>{
  const out=[];
  for(const n of people)if(n.g.visible!==false&&!n.inside&&Number.isFinite(n.x)&&Number.isFinite(n.z))
   out.push({circle:true,x:n.x,z:n.z,radius:.4});
  return out;
 };
 const b=document.createElement("button"),out=document.createElement("p");b.type="button";b.textContent="학생과 대화";out.setAttribute("role","status");document.querySelector("aside").append(b,out);
 function closest(){if(!w.avatar.visible||w.activeVehicle)return null;const p=w.avatar.position;let best=null,d=6;for(const n of people){if(!n.g.visible)continue;const r=Math.hypot(n.g.position.x-p.x,n.g.position.z-p.z);if(r<d){best=n;d=r}}return best}
 // Both the original life button and the friend book call the same nearby NPC interaction.
 function talk(){
  const n=closest();
  if(!n){out.textContent="학생 NPC 가까이에서 도보로 대화하세요.";return {ok:false,text:out.textContent};}
  const line=n.lines[n.next++%n.lines.length];
  for(const person of people)person.chat=person===n?2.8:0;
  syncSeen();seen.add(n.id);
  try{localStorage.setItem(key,JSON.stringify([...seen]))}catch{}
  out.textContent=n.name+" : "+line+" · 만난 친구 "+people.filter(p=>seen.has(p.id)).length+"/"+people.length;
  return {ok:true,text:out.textContent};
 }
 b.onclick=talk;
 PRPG.talkCampusFriend=world=>world===w?talk():null;

 return dt=>{
  const solids=npcSolids(w);
  const rdt=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;
  for(const n of people){
   const p=w.avatar.position,available=w.avatar.visible&&!w.activeVehicle&&!n.inside&&n.g.visible;
   if(!available||Math.hypot(p.x-n.x,p.z-n.z)>6.5)n.chat=0;
   const talking=n.chat>0;
   if(talking)n.chat=Math.max(0,n.chat-rdt);
   const moved=talking?0:PRPG.advanceCampusNpc(n,rdt,w,solids);
   // Gwanak crowd.js @ a8990db0e09c6780740a1340b5c79fe0c5d5eb83:
   // copy near-walker ground interpolation and gait amplitude easing.
   // All eight local actors update each frame; keep collision X/Z exact.
   const h=(w.ground?.(n.x,n.z)??0)+.1,y=n.g.position.y;
   const height=Number.isFinite(h)?(Number.isFinite(y)&&Math.abs(h-y)<1.2?y+(h-y)*Math.min(1,rdt*24):h):y;
   const dx=p.x-n.x,dz=p.z-n.z,closeFloor=!Number.isFinite(p.y)||Math.abs(p.y-height)<2.4;
   const face=talking&&dx*dx+dz*dz>.09?Math.atan2(dx,dz):n.yaw;
   n.g.position.set(n.x,height,n.z);n.g.rotation.y=pedestrianFacing(n,face,rdt);
   pedestrianAttention(n,rdt,available&&closeFloor?dx:Infinity,dz,n.facing,n.index,seen.has(n.id),talking);
   const mv=moved>1e-6;
   n.amp+=((mv?1:0)-n.amp)*Math.min(1,rdt*8);
   n.phase+=moved*2*Math.PI/stride;
   PRPG.humanGait(n.g,n.phase,false,false,n.amp);poseNpc(n);
  }
  const n=closest(),label=n?n.name+"와 대화":"학생과 대화";if(b.textContent!==label)b.textContent=label;
 };
};
