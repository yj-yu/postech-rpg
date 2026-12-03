// Shared vehicles belong to one campus channel. Seat changes are synchronous after the first room read.
// Occupied poses survive Worker hibernation in socket attachments. Only parked/lifecycle changes write storage.
import "../fleet-specs.js";
import "../fleet-coast.js";
// The research rover is an owned lab vehicle outside the campus traffic fleet.
const fleet={...globalThis.FleetSpecs,rover:{kind:"car",seats:4,mass:1.48,length:2.8,width:1.65}};
const LIMIT = 160, RANGE = 8, SLOW = 4, MAX_SPEED = 65;
const MAX_PATROLS=3, DISPATCH_TTL=90000;
const ID = /^[a-zA-Z0-9_.:,~-]{1,100}$/;
const OWN_MODELS = new Map([["pcx","moto"],["ray","car"],["sl63","car"],["rover","car"]]);
const legacyOwned={sadalla:"pcx",scooter:"pcx",classic:"pcx",kei:"ray",sedan:"sl63"};
function migrate(row){
  if(Object.hasOwn(fleet,row.model)){
    const maximum=fleet[row.model].seats-1;
    return row.passengers.length>maximum?{...row,passengers:row.passengers.slice(0,maximum)}:row;
  }
  const owned=row.source==="owned",model=owned?legacyOwned[row.model]:
    ({sedan:"avante",suv:"tucson",van:"sorento","hatchback-sports":"ray",car_hatchback:"ray",car_sedan:"avante",car_wagon:"sorento"})[row.model];
  if(!model||!Object.hasOwn(fleet,model))return null;
  const id=owned?row.id.slice(0,row.id.lastIndexOf(":")+1)+model:row.id;
  return {...row,id,model,kind:fleet[model].kind,passengers:row.passengers.slice(0,fleet[model].seats-1)};
}
const bounded = (v, limit) => Number.isFinite(v) && Math.abs(v) <= limit;
const position = m => bounded(m.x, 3000) && bounded(m.z, 3000) && bounded(m.yaw, 100000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const ownedBy = (c, id) => c.source === "owned" && OWN_MODELS.get(c.model)===c.kind && c.id === "own:" + id + ":" + c.model;
const seats = c => c.driver ? [c.driver, ...c.passengers] : c.passengers;
const copy = c => ({ id:c.id, source:c.source, model:c.model, kind:c.kind, x:c.x, z:c.z, yaw:c.yaw,
  v:c.v, hp:c.hp, alt:c.alt||0, roof:!!c.roof, thrust:c.thrust||0, boost:!!c.boost, driver:c.driver, passengers:c.passengers.slice(), rev:c.rev,
  ...(c.coast?{coast:{...c.coast}}:{}),
  ...(c.pursuit?{pursuit:c.pursuit,npcDriver:!!c.npcDriver,officer:c.officer||undefined}:{}) });
function campusOrigin(m,hour) {
  if (m.source==="traffic") {
    if(/^t:(?:0|[1-9]\d?)$/.test(m.id))return FleetSpawn.trafficModels(hour)[Number(m.id.slice(2))]===m.model;
    return (m.model==="shuttle"&&/^s:\d{1,2}$/.test(m.id)) ||
      (m.model==="sonata"&&/^x:sonata:[a-zA-Z0-9_-]{1,48}$/.test(m.id));
  }
  if (m.source!=="parked") return false;
  const parts=m.id.split(":");
  return parts.length===3 && parts[0]==="p" && parts.slice(1).every(x=>/^-?(?:0|[1-9]\d{0,3})\.\d$/.test(x)) &&
    Math.hypot(+parts[1]-m.x,+parts[2]-m.z)<.15 && FleetSpawn.parkedModel(+parts[1],+parts[2])===m.model;
}
function validModel(m) {
  return position(m) && typeof m.model==="string" && Object.hasOwn(fleet,m.model) && m.kind===fleet[m.model].kind;
}
function vehicle(m) {
  return {id:m.id,model:m.model,kind:m.kind,source:m.source,x:m.x,z:m.z,yaw:angle(m.yaw),v:0,
    roof:m.model==="sl63"&&m.roof===true,alt:0,thrust:0,boost:false,hp:Math.max(1,Math.round(m.hp??100)),driver:null,passengers:[],rev:0};
}
// Occupants are saved on their sockets. Changing seats in a stationary car should not incur a database write.
const parkingSignature = rows => JSON.stringify(rows.map(c=>[c.id,c.x,c.z,c.yaw,c.hp,c.model,c.kind,c.source,!!c.roof,c.coast?.at]));
const mass=c=>fleet[c.model].mass;

function coastPosition(c,distance){
  const travel=Math.sign(c.coast.v)*distance;
  return {x:c.coast.x+Math.sin(c.yaw)*travel,z:c.coast.z+Math.cos(c.yaw)*travel};
}

// The server accepts only origins from its own reviewed POSTECH parking plan.
 // An empty plan deliberately authorizes no new parked vehicles.
function parkingCatalog(rows) {
  if (!Array.isArray(rows) || rows.length > 15) throw new TypeError("invalid parking catalog");
  const origins = new Map();
  for (const row of rows) {
    if (!row || typeof row.id !== "string" || row.source !== "parked" ||
        !validModel(row) || !campusOrigin(row) ||
        row.id !== "p:" + (Number(row.x.toFixed(1)) || 0).toFixed(1) + ":" +
          (Number(row.z.toFixed(1)) || 0).toFixed(1) ||
        row.x !== Number(row.x.toFixed(1)) || row.z !== Number(row.z.toFixed(1)) ||
        origins.has(row.id)) throw new TypeError("invalid parking origin");
    origins.set(row.id, Object.freeze({id:row.id,x:row.x,z:row.z,yaw:angle(row.yaw),model:row.model,kind:row.kind}));
  }
  return origins;
}

export class SharedVehicles {
  #parkedOrigins;
  constructor(world, parkedOrigins = []) {
    this.world = world; this.rooms = new Map();
    this.#parkedOrigins = parkingCatalog(parkedOrigins);
  }
  validOrigin(m, hour) {
    if (m.source !== "parked") return campusOrigin(m, hour);
    const row = this.#parkedOrigins.get(m.id);
    return !!row && m.x === row.x && m.z === row.z &&
      m.model === row.model && m.kind === row.kind &&
      Math.abs(angle(m.yaw - row.yaw)) < 1e-6 &&
      (m.hp == null || m.hp === 100) && m.roof !== true;
  }
  room(ch) {
    if (!this.rooms.has(ch)) this.rooms.set(ch, { ch, cars:new Map(), ready:null, write:null });
    return this.rooms.get(ch);
  }
  load(room) {
    if (!room.ready) {
      room.ready = this.world.store.get("cars:" + room.ch).then(rows => {
        room.saved = parkingSignature(rows || []);
        for (const row of rows || []) {
          const c=migrate(row);if(!c)continue;
          const live = room.cars.get(c.id);
          if (!live || c.rev > live.rev) { room.cars.set(c.id,c);this.advanceCoast(room,c); }
        }
      }).catch(error => { room.ready = null; throw error; });
    }
    return room.ready;
  }
  persist(room) {
    // Serialize writes in mutation order. Room contents come from both restored attachments and the parked cache.
    const write = (room.write || Promise.resolve()).catch(() => {}).then(async () => {
      await this.load(room);
      const rows = [...room.cars.values()].filter(c=>!c.pursuit).map(c => ({ ...copy(c),
        ...(c.coast?coastPosition(c,c.coast.limit):{}), driver:null, passengers:[], v:0, alt:0, thrust:0, boost:false }));
      const signature=parkingSignature(rows);
      if (room.saved===signature) return;
      await this.world.store.put("cars:" + room.ch, rows);
      room.saved=signature;
    });
    room.write = write;
    return write;
  }
  restore(conn, attachment) {
    const c = attachment.car&&migrate(attachment.car);
    conn.st.cars = attachment.cars === 1;conn.st.fleetHour=attachment.fleetHour??Math.floor(Date.now()/3600000);
    if(conn.st.id){
      conn.st.dispatch=(attachment.dispatch||[]).filter(t=>Date.now()<t.until);
      conn.st.patrolIds=new Set();
      const room=this.room(conn.st.ch);
      for(const row of attachment.patrols||[]){
        if(row.pursuit!==conn.st.id||row.model!=="ioniq5police")continue;
        if(!room.cars.has(row.id)||room.cars.get(row.id).rev<row.rev)room.cars.set(row.id,row);
        conn.st.patrolIds.add(row.id);
      }
    }
    if (!conn.st.id || !c || !ID.test(c.id) || !seats(c).includes(conn.st.id)) return;
    const room = this.room(conn.st.ch), existing = room.cars.get(c.id);
    conn.st.carId = c.id;
    if (!existing || c.rev > existing.rev)room.cars.set(c.id,c);
    if(c.coast){
      const seated=room.cars.get(c.id);this.advanceCoast(room,seated);
      Object.assign(conn.st,{x:seated.x,z:seated.z});
    }
  }
  car(conn) { return this.rooms.get(conn.st.ch)?.cars.get(conn.st.carId); }
  attachment(conn) {
    const c = this.car(conn);
    const st=conn.st,room=this.rooms.get(st.ch);
    const active=st.patrolIds?.size?[...st.patrolIds].map(id=>room?.cars.get(id)).filter(c=>c?.pursuit===st.id).map(copy):null;
    return {patrols:active?.length?active:undefined,dispatch:st.dispatch?.length?st.dispatch:undefined,cars:conn.st.cars ? 1 : undefined, fleetHour:conn.st.fleetHour, car:c && seats(c).includes(conn.st.id) ? copy(c) : undefined };
  }
  send(conn, message) { try { conn.send(JSON.stringify({ t:"car", ...message })); } catch (_) {} }
  emit(room, message, filter) {
    this.world.bcastCh(room.ch, { t:"car", ...message }, null, k => k.st.cars && (!filter || filter(k)));
  }
  occupants(room, c) {
    return seats(c).map(id => this.world.byId.get(id)).filter(k => k && k.st.ch === room.ch && k.st.carId === c.id);
  }
  startCoast(room,c,speed,clear){
    if(Math.abs(speed)<=.1)return;
    const max=Math.abs(FleetCoast.sample(speed,Infinity).distance),dx=Math.sign(speed)*Math.sin(c.yaw),dz=Math.sign(speed)*Math.cos(c.yaw);
    let limit=Number.isFinite(clear)?Math.max(0,Math.min(max,clear)):max;
    for(const [start,dir] of [[c.x,dx],[c.z,dz]])if(dir)limit=Math.min(limit,(3000*Math.sign(dir)-start)/dir);
    // The departing client sweeps campus geometry. Also bound travel against authoritative vehicle footprints.
    const car=fleet[c.model];
    for(const other of room.cars.values()){
      if(other===c||other.alt>2.4)continue;
      this.advanceCoast(room,other);
      const x=other.x-c.x,z=other.z-c.z,along=x*dx+z*dz;
      if(along<=0)continue;
      const spec=fleet[other.model],cos=Math.abs(Math.cos(other.yaw-c.yaw)),sin=Math.abs(Math.sin(other.yaw-c.yaw));
      if(Math.abs(x*dz-z*dx)>=(car.width+spec.width*cos+spec.length*sin)/2)continue;
      limit=Math.min(limit,Math.max(0,along-(car.length+spec.length*cos+spec.width*sin)/2-.05));
    }
    if(limit<=.01)return;
    c.coast={x:c.x,z:c.z,at:Date.now(),v:speed,limit};c.v=speed;
    this.advanceCoast(room,c);
  }
  advanceCoast(room,c){
    const q=c?.coast;if(!q)return;
    const now=Date.now(),age=Math.max(0,(now-q.at)/1000),sample=FleetCoast.sample(q.v,age);
    const remaining=q.at+FleetCoast.duration(q.v,q.limit)*1000-now;
    const done=remaining<=0;
    Object.assign(c,coastPosition(c,done?q.limit:Math.min(q.limit,Math.abs(sample.distance))));
    c.v=done?0:sample.speed;
    if(done){
      delete c.coast;delete c.coastTimer;
      this.update(room,c);
      this.persist(room).catch(e=>this.world.log("vehicle coast settlement "+e));
    }else{
      for(const k of this.occupants(room,c)){k.st.x=c.x;k.st.z=c.z;}
      if(c.coastTimer!==q){
        c.coastTimer=q;
        // One expiry notification; clients and late joiners evaluate the same trajectory without a tick stream.
        this.world.defer(()=>{if(room.cars.get(c.id)===c&&c.coast===q)this.advanceCoast(room,c);},Math.ceil(remaining)+1);
      }
    }
  }
  update(room, c, pose = false, exit) {
    c.rev = Math.max(Date.now(), c.rev + 1);
    const occupants = this.occupants(room, c);
    for (const k of occupants) {
      const s = k.st, moving = Math.abs(c.v) > .1;
      Object.assign(s, { x:c.x, z:c.z, y:c.yaw, inside:null, had:true, mv:moving ? 1 : 0,
        r:c.driver===s.id ? (c.kind==="moto" ? 3 : 5) : 0, vx:c.v*Math.sin(c.yaw), vz:c.v*Math.cos(c.yaw) });
      s.pv = (s.pv || 0) + 1;
      this.world.queueP(k);
      // A driver's last accepted pose can be the final packet before hibernation. Other seat attachments
      // need refreshing only when the roster changes, as the driver carries the newest pose.
      if (!pose || s.id === c.driver) this.world.keep(k);
    }
    // Close viewers and occupants receive the motion stream. Distant viewers only need occasional updates,
    // including the last stop, so a car moved across campus never stays stranded at its old parking space.
    const now = Date.now(), all = !pose || !c.v || now - (c.farAt || 0) >= 2000;
    if (all) c.farAt = now;
    this.emit(room, { op:"state", car:copy(c), exit }, all ? null : k => dist(k.st,c) <= 270);
  }
  freeSeat(c, id) {
    if (c.driver === id) { c.driver = null; c.v = 0;c.alt=0;c.thrust=0;c.boost=false; }
    c.passengers = c.passengers.filter(p => p !== id);
  }
  exit(conn, c) {
    this.freeSeat(c, conn.st.id);
    const s = conn.st;
    Object.assign(s,{carId:null,x:c.x,z:c.z,y:c.yaw,mv:0,r:0,vx:0,vz:0});
    s.pv=(s.pv||0)+1;
    if (this.world.conns.has(conn)) this.world.queueP(conn);
    this.world.keep(conn);
  }
  authorizePatrol(conn){
    if(!conn?.st.cars)return;
    const st=conn.st,now=Date.now();
    const active=st.patrolIds?.size||0;
    const tickets=(st.dispatch||[]).filter(t=>now<t.until);
    if(active+tickets.length>=MAX_PATROLS)return;
    // IDs are issued only after a server-observed theft, collision, or loss of durability.
    const ticket={id:"p:"+st.id+":"+crypto.randomUUID(),until:now+DISPATCH_TTL};
    tickets.push(ticket);st.dispatch=tickets;this.world.keep(conn);
    this.send(conn,{op:"dispatch",ticket:ticket.id});
  }
  withdraw(room,c){
    this.world.byId.get(c.pursuit)?.st.patrolIds?.delete(c.id);
    room.cars.delete(c.id);this.emit(room,{op:"gone",id:c.id});
  }
  disconnect(conn) {
    const current=this.rooms.get(conn.st.ch);
    if(current)for(const c of current.cars.values())if(c.pursuit===conn.st.id)this.withdraw(current,c);
    conn.st.cars=false;delete conn.st.fleetHour;delete conn.st.dispatch;delete conn.st.patrolIds;
    const c = this.car(conn);
    if (!c || !seats(c).includes(conn.st.id)) return;
    const room = this.room(conn.st.ch), wasDriver = c.driver===conn.st.id;
    this.advanceCoast(room,c);
    this.exit(conn, c); this.update(room, c);
    if (wasDriver) return this.persist(room);
  }
  trim(room) {
    if (room.cars.size < LIMIT) return true;
    let oldest = null;
    for (const c of room.cars.values()) if (!c.pursuit && !c.coast && !seats(c).length && (!oldest || c.rev < oldest.rev)) oldest = c;
    if (!oldest) return false;
    room.cars.delete(oldest.id); room.evicted=true;
    this.emit(room, { op:"gone", id:oldest.id });
    return true;
  }
  hit(room, a, b, isNew) {
    if (!b || a === b || !a.hp || Math.abs((a.alt||0)-(b.alt||0))>3 || dist(a,b) > 8) return;
    const now = Date.now(), dx = b.x-a.x, dz = b.z-a.z, d = Math.hypot(dx,dz);
    const nx = d > .1 ? dx/d : Math.sin(a.yaw), nz = d > .1 ? dz/d : Math.cos(a.yaw);
    const closing = a.v*(Math.sin(a.yaw)*nx+Math.cos(a.yaw)*nz)-b.v*(Math.sin(b.yaw)*nx+Math.cos(b.yaw)*nz);
    if (closing < 1.5 || now-(a.hits?.get(b.id)??0)<650) return;
    if (isNew) {
      if (!this.trim(room)) return;
      room.cars.set(b.id,b);
    }
    for (const [c,other] of [[a,b],[b,a]]) {
      c.hits??=new Map();
      for (const [id,t] of c.hits) if (now-t>=650)c.hits.delete(id);
      c.hits.set(other.id,now);
    }
    const impulse = 1.37 * closing / (1/mass(a)+1/mass(b));
    for (const [c, sign] of [[a,-1],[b,1]]) {
      const dv = sign*impulse/mass(c), vx = nx*dv, vz = nz*dv;
      const damage = Math.round(Math.max(0,Math.abs(dv)-1.2)**1.28*1.45);
      c.hp = Math.max(0,c.hp-damage);
      delete c.coast;delete c.coastTimer;
      c.v = c.driver ? Math.max(-MAX_SPEED, Math.min(MAX_SPEED,c.v+vx*Math.sin(c.yaw)+vz*Math.cos(c.yaw))) : 0;
      if (!c.driver) {
        const skid=Math.min(4, dv*dv/18)*Math.sign(dv);
        c.x=Math.max(-3000,Math.min(3000,c.x+nx*skid));
        c.z=Math.max(-3000,Math.min(3000,c.z+nz*skid));
      }
      for (const k of this.occupants(room,c)) {
        this.send(k,{op:"impact",id:c.id,vx,vz,damage,hp:c.hp});
      }
      if (!c.hp) this.wreck(room, c);
      this.update(room,c);
      this.emit(room,{op:"bump",id:c.id,vx,vz},k=>dist(k.st,c)<=270);
    }
    if(a.driver)this.authorizePatrol(this.world.byId.get(a.driver));
    if (!a.driver || !b.driver) return this.persist(room);
  }
  wreck(room, c) {
    delete c.coast;delete c.coastTimer;
    for (const k of this.occupants(room,c)) this.exit(k,c);
    c.driver = null; c.passengers = []; c.v = 0;
    if(c.pursuit){const controller=this.world.byId.get(c.pursuit);delete c.pursuit;delete c.npcDriver;if(controller){controller.st.patrolIds?.delete(c.id);this.world.keep(controller);}}
  }
  acceptPose(c,m) {
    const now=Date.now(), dt=Math.min(3,Math.max(0,(now-(c.poseAt??c.rev))/1000));
    const flying=c.model==="roadster",speedLimit=flying?110:MAX_SPEED,alt=m.alt??0;
    if (!Number.isFinite(alt)||alt<0||alt>(flying?42:0)||Math.abs(alt-(c.alt||0))>1+10*dt ||
        !position(m) || !bounded(m.v,speedLimit) || (m.hp!=null && (!Number.isFinite(m.hp)||m.hp<0||m.hp>100)) ||
        dist(c,m)>3+speedLimit*dt) return false;
    c.x=m.x;c.z=m.z;c.yaw=angle(m.yaw);c.v=m.v;c.poseAt=now;
    c.alt=alt;c.thrust=flying&&bounded(m.thrust,1)?Math.max(0,m.thrust):0;
    c.boost=flying&&m.boost===true;
    if(c.model==="sl63"&&typeof m.roof==="boolean")c.roof=m.roof;
    if (m.hp!=null)c.hp=Math.min(c.hp,Math.round(m.hp));
    return true;
  }
  async handle(conn, m) {
    const st=conn.st, who=st.id, room=this.room(st.ch);
    const request=typeof m.req==="string" ? m.req.slice(0,64) : Number.isSafeInteger(m.req) ? m.req : undefined;
    const ack=(ok,reason) => this.send(conn,{op:"ack",id:typeof m.id==="string"?m.id.slice(0,100):undefined,req:request,ok:ok?1:0,reason});
    if (this.world.byId.get(who)!==conn) return ack(false,"session");
    if (m.op==="sync") {
      if (!this.world.rate(conn,"carSync",750)) return;
      await this.load(room);
      if (this.world.byId.get(who)!==conn || st.ch!==room.ch) return;
      // Late arrivals see the same unclaimed traffic as the players already in this channel.
      // An empty channel starts a new fleet on the next login. Socket attachments retain
      // the active cohort when a Worker hibernates.
      const peers=this.world.members.get(room.ch)||[];
      const peer=[...peers].find(k=>k!==conn&&k.st.cars&&Number.isSafeInteger(k.st.fleetHour));
      st.fleetHour=peer?.st.fleetHour??st.fleetHour??Math.floor(Date.now()/3600000);
      for(const car of room.cars.values())this.advanceCoast(room,car);
      st.cars=true;this.world.keep(conn);
      return this.send(conn,{op:"sync",fleetHour:st.fleetHour,dispatch:(st.dispatch||[]).filter(t=>Date.now()<t.until).map(t=>t.id),cars:[...room.cars.values()].map(copy)});
    }
    if (!st.cars || typeof m.id!=="string" || !ID.test(m.id)) return ack(false,"invalid");
    await this.load(room);
    if (this.world.byId.get(who)!==conn || st.id!==who || st.ch!==room.ch || st.busy) return;
    let c=room.cars.get(m.id);
    this.advanceCoast(room,c);
    if(m.op==="incident"){
      // Civilian reactions run locally; reports can only summon pursuit against the reporter.
      const car=this.car(conn),onFoot=m.id==="assault"&&!st.carId;
      const driving=m.id==="pedestrian"&&car?.driver===who&&Math.abs(car.v)>=2&&car.alt<2.4;
      if((onFoot||driving)&&!st.inside&&bounded(m.x,3000)&&bounded(m.z,3000)&&
         dist(onFoot?st:car,m)<=(onFoot?3.2:9)&&this.world.rate(conn,"civilianIncident",2400))this.authorizePatrol(conn);
      return;
    }
    if(m.op==="patrolHit"){
      const target=this.car(conn);
      if(!c||c.pursuit!==who||!c.npcDriver||!target||target.driver!==who||!target.hp||
         !position(m)||!bounded(m.v,36)||!this.world.rate(conn,"patrolHit",180))return;
      const dt=Math.min(5,Math.max(0,(Date.now()-(c.poseAt??c.rev))/1000));
      if(dist(c,m)>3+36*dt||dist(m,target)>8)return;
      Object.assign(c,{x:m.x,z:m.z,yaw:angle(m.yaw),v:m.v,poseAt:Date.now()});
      return this.hit(room,c,target,false);
    }
    if(m.op==="patrolSpawn"){
      const ticket=st.dispatch?.find(t=>t.id===m.id&&Date.now()<t.until);
      if(!ticket||c||!position(m)||dist(m,st)>120||!this.trim(room))return ack(false,"dispatch");
      st.dispatch=st.dispatch.filter(t=>t.id!==m.id);
      c=vehicle({id:m.id,source:"patrol",model:"ioniq5police",kind:"car",x:m.x,z:m.z,yaw:m.yaw});
      c.pursuit=who;c.npcDriver=true;
      (st.patrolIds??=new Set()).add(c.id);
      room.cars.set(c.id,c);this.update(room,c);this.world.keep(conn);ack(true);
      if(room.evicted){room.evicted=false;return this.persist(room);}
      return;
    }
    if(m.op==="patrolPose"||m.op==="patrolRemove"){
      if(!c||c.pursuit!==who)return;
      if(m.op==="patrolRemove"){this.withdraw(room,c);this.world.keep(conn);return;}
      const now=Date.now();
      if(!position(m)||!bounded(m.v,36)||now-(c.poseAt||0)<180)return;
      const dt=Math.max(0,Math.min(5,(now-(c.poseAt??c.rev))/1000));
      if(dist(c,m)>3+36*dt)return;
      const foot=m.officer;
      if(foot&&(m.npcDriver||!position(foot)||dist(foot,m)>300||!bounded(foot.swing,.7)||
        dist(foot,c.officer||c)>4+10*dt))return;
      c.officer=foot?{x:foot.x,z:foot.z,yaw:angle(foot.yaw),swing:foot.swing}:null;
      Object.assign(c,{x:m.x,z:m.z,yaw:angle(m.yaw),v:m.v,poseAt:now,npcDriver:!!m.npcDriver});
      this.update(room,c,true);this.world.keep(conn);return;
    }
    if (m.op==="pose") {
      if (!c || c.driver!==who || st.carId!==c.id || !this.world.rate(conn,"carPose",105)) return;
      const previousHP=c.hp;
      if (!this.acceptPose(c,m)) return this.send(conn,{op:"correct",car:copy(c)});
      if(previousHP-c.hp>=5)this.authorizePatrol(conn);
      if (!c.hp) {this.wreck(room,c);this.update(room,c);return this.persist(room);}
      this.update(room,c,true);return;
    }
    if (m.op==="hit") {
      if (!c || c.driver!==who || st.carId!==c.id || !this.world.rate(conn,"carHit",100)) return;
      let other=room.cars.get(m.other);
      this.advanceCoast(room,other);
      const isNew=!other;
      if (isNew) {
        const o=m.otherVehicle;
        if (!o || typeof o.id!=="string" || o.id!==m.other || !validModel(o) || !this.validOrigin(o,st.fleetHour)) return;
        other=vehicle({...o,hp:100});
        if (o.source==="traffic" && bounded(o.v,16)) other.v=o.v;
      }
      return this.hit(room,c,other,isNew);
    }
    if (!["drive","summon","take","ride","leave","repair","despawn"].includes(m.op))return ack(false,"invalid");
    if (m.op==="leave") {
      if (c && !c.hp && !st.carId) return ack(true);
      if (!c || st.carId!==c.id || !seats(c).includes(who)) return ack(false,"seat");
      const wasDriver=c.driver===who;
      if (wasDriver && m.x!=null) this.acceptPose(c,m);
      if (c.hp && m.voluntary===true && c.alt>.4) return ack(false,"airborne");
      const exit=c.hp && m.voluntary===true ? {id:who,speed:c.v} : undefined;
      if (!c.hp)this.wreck(room,c);else this.exit(conn,c);
      if(wasDriver && exit)this.startCoast(room,c,exit.speed,m.coastLimit);
      this.update(room,c,false,exit);ack(true);
      if (wasDriver) return this.persist(room);
      return;
    }
    if (st.inside) return ack(false,"inside");
    if (!this.world.rate(conn,"car:"+m.op,200)) return ack(false,"busy");
    if(c?.coast)return ack(false,"moving");
    if (m.op==="despawn") {
      if (!c || !ownedBy(c,who) || seats(c).length) return ack(false,"occupied");
      room.cars.delete(c.id);this.emit(room,{op:"gone",id:c.id});ack(true);return this.persist(room);
    }
    if (m.op==="repair") {
      if (!c || seats(c).length || Math.abs(c.v)>.1 || dist(st,c)>RANGE || c.hp>=100) return ack(false,"repair");
      c.hp=100;this.update(room,c);ack(true);return this.persist(room);
    }
    if (st.carId && st.carId!==m.id) return ack(false,"seated");
    const wasNPC=!!c?.pursuit;
    const crime=wasNPC||m.op==="take"&&c?.driver&&c.driver!==who||(!c&&m.source==="traffic")||c?.model==="shuttle"&&c.driver!==who;
    if (!c) {
      if (m.op!=="drive" && m.op!=="summon") return ack(false,"missing");
      if (m.model==="cybercab" || !validModel(m) || (m.source!=="owned" && !this.validOrigin(m,st.fleetHour)) || dist(st,m)>(m.source==="owned"?17:RANGE)) return ack(false,"invalid");
      if ((m.source==="owned" || m.id.startsWith("own:") || m.op==="summon") && !ownedBy(m,who)) return ack(false,"owner");
      if (m.hp!=null && (!Number.isFinite(m.hp)||m.hp<=0||m.hp>100)) return ack(false,"broken");
      if (!this.world.rate(conn,"carSpawn",500) || !this.trim(room)) return ack(false,"busy");
      c=vehicle(m);
      room.cars.set(c.id,c);
    }else if (m.op==="summon") {
      if (!ownedBy(c,who) || seats(c).length) return ack(false,"occupied");
      if (!c.hp || !position(m) || dist(st,m)>17) return ack(false,"invalid");
      c.x=m.x;c.z=m.z;c.yaw=angle(m.yaw);c.v=0;
    }else if (dist(st,c)>RANGE) return ack(false,"far");
    if (c.model==="cybercab"||c.alt>.4)return ack(false,"unavailable");
    if (!c.hp) return ack(false,"broken");
    if (Math.abs(c.v)>SLOW) return ack(false,"moving");
    if (c.driver && this.world.blocked(c.driver,who)) return ack(false,"blocked");
    if (m.op==="ride") {
      if(c.pursuit)return ack(false,"unavailable");
      if (c.driver===who) return ack(false,"seated");
      if (!c.passengers.includes(who)) {
        if (c.passengers.length >= (fleet[c.model].seats-1)) return ack(false,"full");
        c.passengers.push(who);
      }
    }else {
      if (c.driver && c.driver!==who){
        if (m.op!=="take" || (m.from!=null && m.from!==c.driver)) return ack(false,"occupied");
        if (Date.now()-(c.takeAt||0)<1000) return ack(false,"busy");
        c.takeAt=Date.now();
        const old=this.world.byId.get(c.driver);
        if (old && old.st.carId===c.id && old.st.ch===room.ch) this.exit(old,c);
      }
      if(c.pursuit){
        const controller=this.world.byId.get(c.pursuit);
        delete c.pursuit;delete c.npcDriver;
        if(controller){controller.st.patrolIds?.delete(c.id);this.world.keep(controller);}
      }
      if(crime)this.authorizePatrol(conn);
      c.passengers=c.passengers.filter(id=>id!==who);c.driver=who;c.v=0;c.poseAt=Date.now();
    }
    st.carId=c.id;this.update(room,c);ack(true);
    if (room.evicted) { room.evicted=false;return this.persist(room); }
  }
}
