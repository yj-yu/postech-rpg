/* Character mesh and gait from yj-yu/kaist-rpg player.js @ 4e77c0d, adapted to PRPG. */
PRPG.installStudent=function(w){
 const T=THREE;
    function sculpt(rings, segments=24, colorize=null) {
      const positions=[],colors=[],indices=[];
      for(let j=0;j<rings.length;j++){
        const [y,rx,rz,cz=0]=rings[j];
        for(let i=0;i<=segments;i++){
          const a=2*Math.PI*i/segments, x=rx*Math.sin(a),z=cz+rz*Math.cos(a);
          positions.push(x,y,z);
          if(colorize){const rgb=colorize(x,y,z,a,j);colors.push(...rgb);}
        }
      }
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
        const a=j*(segments+1)+i,b=a+segments+1;
        indices.push(a,a+1,b,a+1,b+1,b);
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      if(colors.length)g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
    }
    const cloth=(x,y,z,a,j)=>{const k=.94+.035*Math.sin(a*5+j*1.8)+.025*Math.cos(a*11-j);return [k,k,k];};
    const shapes = {
      body: sculpt([[-.32,.01,.01],[-.30,.175,.115],[-.22,.18,.125],[-.10,.175,.125],[.03,.19,.135],[.18,.222,.15],[.31,.239,.137],[.39,.20,.11],[.43,.09,.075],[.45,.001,.001]],28,cloth),
      head: sculpt([[-.17,.001,.001,.025],[-.145,.065,.075,.025],[-.105,.098,.096,.015],[-.045,.119,.116,.004],[.025,.124,.122,-.005],[.095,.119,.112,-.013],[.145,.09,.088,-.014],[.174,.001,.001,-.015]],32),
      hair: sculpt([[-.075,.108,.105,-.025],[-.035,.126,.125,-.014],[.04,.132,.131,-.009],[.105,.123,.115,-.013],[.153,.087,.085,-.02],[.18,.001,.001,-.022]],32),
      legSegment: sculpt([[-.24,.001,.001],[-.21,.068,.073],[-.14,.082,.085],[0,.085,.094],[.12,.094,.103],[.20,.089,.09],[.24,.001,.001]],20,cloth),
      sleeve: sculpt([[-.235,.001,.001],[-.21,.071,.075],[-.12,.076,.082],[.02,.085,.088],[.12,.094,.092],[.19,.079,.079],[.23,.001,.001]],20,cloth),
      cuff: sculpt([[-.205,.001,.001],[-.18,.053,.055],[-.11,.059,.063],[.015,.07,.07],[.12,.071,.071],[.17,.001,.001]],20,cloth),
      bag: sculpt([[-.23,.001,.001],[-.215,.145,.075],[-.16,.176,.095],[.12,.176,.10],[.20,.145,.082],[.235,.001,.001]],24,cloth),
      shoe: sculpt([[-.058,.001,.001,.04],[-.052,.082,.145,.035],[-.015,.084,.15,.035],[.025,.078,.132,.021],[.065,.062,.085,-.01],[.082,.001,.001,-.02]],20),
      hand: sculpt([[-.085,.001,.001],[-.07,.043,.029,.01],[-.035,.051,.035,.005],[.03,.046,.035],[.07,.037,.032],[.085,.001,.001]],16),
      detail: new T.SphereGeometry(1,12,8)
    };
    for(const g of Object.values(shapes)){if(!g.getAttribute("color")){const col=new Float32Array(g.getAttribute("position").count*3).fill(1);g.setAttribute("color",new T.BufferAttribute(col,3));}}
    const hp=shapes.hair.getAttribute("position");
    for(let i=0;i<hp.count;i++){const z=hp.getZ(i),y=hp.getY(i);if(z>.025&&y<.045)hp.setY(i,y+(.045-y)*Math.min(1,(z-.025)/.075));}
    hp.needsUpdate=true;shapes.hair.computeVertexNormals();shapes.hair.computeBoundingSphere();
    const fabrics = new Map();
    function fabric(color) {
      if (!fabrics.has(color)) fabrics.set(color, new T.MeshStandardMaterial({ color, roughness: .85, vertexColors:true }));
      return fabrics.get(color);
    }
    function part(shape, color) {
      return new T.Mesh(shapes[shape], fabric(color));
    }
    function makeStudent(jacket = "#1a5fb4", sleeveColor = jacket) {
      const g = new T.Group();
      const body = part("body", jacket); body.position.y = 1.0; body.scale.set(1, 1.18, 1);
      const head = part("head", "#f1c9a5"); head.position.y = 1.65; head.scale.set(1,1,1);
      const hair = part("hair", "#1d1d22"); hair.position.y = 1.69; hair.scale.set(1,1,1);
      const legL = new T.Group(); legL.position.set(-.115, .36, 0);
      const hip = new T.Group(); hip.name = "hip"; hip.position.y = .39;
      const thigh = part("legSegment", "#2b3240"); thigh.position.y = -.175;
      const knee = new T.Group(); knee.name = "knee"; knee.position.y = -.35;
      const shin=thigh.clone(); shin.scale.set(.86,1,.86); knee.add(shin);
      const shoe=part("shoe","#26292e");shoe.position.set(0,-.35,.035);knee.add(shoe);
      hip.add(thigh, knee); legL.add(hip);
      const legR = legL.clone(); legR.position.x = .115;
      const bag = part("bag", "#e8e3d5"); bag.position.set(0, 1.08, -.23);
      const armL = new T.Group();
      armL.position.set(-.245, 1.39, 0); armL.rotation.order = "YXZ";
      const sleeve = part("sleeve", sleeveColor); sleeve.position.y = -.19;
      const elbow = new T.Group(); elbow.name = "elbow"; elbow.position.y = -.38;
      const cuff = part("cuff", sleeveColor); cuff.position.y = -.14;
      const hand = part("hand", "#f1c9a5"); hand.name = "fist"; hand.position.y = -.36;
      elbow.add(cuff, hand); armL.add(sleeve, elbow);
      const armR = armL.clone(); armR.position.x = -armL.position.x;
      // 미터 단위 지도에서 발바닥이 y=0이고 머리카락 끝까지 1.75m인 기본 학생.
      g.scale.setScalar(1.75 / (hair.position.y + .18));
      const torso = new T.Group();
      const neck = new T.Mesh(new T.CylinderGeometry(.065,.075,.16,8),fabric("#f1c9a5")); neck.position.y=1.50;neck.geometry.setAttribute("color",new T.BufferAttribute(new Float32Array(neck.geometry.getAttribute("position").count*3).fill(1),3));
      torso.add(body, neck, head, hair, bag, armL, armR);
      function detail(parent,color,x,y,z,sx,sy,sz){
        const mesh=part("detail",color);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
      }
      // Face: eyes, brows, nose bridge, mouth, ears and jaw silhouette.
      for(const side of [-1,1]){
        detail(torso,"#e2b592",side*.12,1.65,-.002,.025,.047,.022);
        detail(torso,"#eee6db",side*.048,1.666,.108,.026,.011,.009);
        detail(torso,"#302923",side*.048,1.666,.116,.011,.010,.005);
        detail(torso,"#292329",side*.048,1.692,.109,.031,.007,.007);
      }
      detail(torso,"#e6b895",0,1.63,.124,.023,.035,.025);
      detail(torso,"#99645c",0,1.586,.105,.033,.007,.006);
      // Jacket zipper, collar, belt and bag straps remain readable from chase camera.
      detail(torso,"#c4cbd0",0,1.10,.145,.008,.245,.009);
      for(const side of [-1,1]){
        const strap=detail(torso,"#353b40",side*.155,1.13,.116,.026,.265,.018);
        strap.rotation.z=-side*.07;
        detail(torso,"#25384d",side*.115,.94,.128,.050,.014,.009);
      }
      detail(torso,"#252c34",0,.755,.015,.177,.052,.118);
      detail(torso,"#d4d8d9",-.10,1.28,.139,.035,.023,.010);
      const figure = new T.Group(); figure.add(torso, legL, legR); g.add(figure);
      g.userData = { legL, legR, body, bag, armL, armR, torso, figure,
        hips: [hip, legR.getObjectByName("hip")], knees: [knee, legR.getObjectByName("knee")], hipRestY:.39, legLink:.35,
        elbowL: elbow, elbowR: armR.getObjectByName("elbow") };
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      return g;
    }
    PRPG.makeStudent = makeStudent;
    // Visual animation only; preserve collision root and vehicle choreography.
    PRPG.humanGait = (mesh, phase, run, air, amount) => {
      const r=mesh.userData;if(!r?.hips||!r?.knees)return;
      const m=Math.max(0,Math.min(1,amount)),s=Math.sin(phase),c=Math.cos(phase);
      const a=(run?.78:.48)*m;
      r.legL.rotation.x=-s*a;r.legR.rotation.x=s*a;
      for(let i=0;i<2;i++){const wave=i?s:-s;r.knees[i].rotation.x=(.10+Math.max(0,wave)*(.62+(run?.35:0)))*m;}
      r.torso.rotation.x=(run?.19:.045)*m;
      r.torso.rotation.y=.075*s*m;
      r.torso.position.y=(.012+.020*Math.abs(c))*m + (1-m)*.006*Math.sin(performance.now()*.0025);
      r.armL.rotation.x=s*a*.85;r.armR.rotation.x=-s*a*.85;
      r.elbowL.rotation.x=-(run?.95:.25)*m;r.elbowR.rotation.x=-(run?.95:.25)*m;
      r.armL.rotation.z=.055;r.armR.rotation.z=-.055;
      if(air){r.legL.rotation.x=-.55;r.legR.rotation.x=-.28;r.knees[0].rotation.x=.85;r.knees[1].rotation.x=.55;r.torso.rotation.x=.13;r.torso.rotation.y=0;r.torso.position.y=0;r.armL.rotation.x=-.42;r.armR.rotation.x=-.30;r.elbowL.rotation.x=-.65;r.elbowR.rotation.x=-.65;}
    };
    PRPG.setStudentJacket = (mesh, color) => {
      const previous = mesh.userData.body?.material;
      if (!previous) return null;
      const next = color.isMaterial ? color : fabric(color);
      mesh.traverse(part => { if (part.material === previous) part.material = next; });
      return previous;
    };


 const old=w.avatar,root=new T.Group();root.position.copy(old.position);w.scene.remove(old);w.scene.add(root);
 const student=PRPG.makeStudent("#96344d", "#e8e3d5");student.position.y=-1.1;root.add(student);w.avatar=root;w.student=student;
 return student;
};

/* KAIST campus-avatar.js bridge: default skeletal, donor ?avatar=classic escape hatch. No UI/server/map
   edits; keep the collision root, classic fallback and existing save keys. */
(function(){
 const source=document.currentScript?.src;
 PRPG.startCampusAvatar=function(w){
  if(!source||!THREE.GLTFLoader||new URLSearchParams(location.search).get("avatar")==="classic"||w.avatarBridge)return;
  let frame=null,speed=0;
  const P={
   get mesh(){return w.student},get pos(){return w.avatar.position},get cam(){return w.view},
   get yaw(){return w.student.rotation.y},get speed(){return speed},
   get run(){return PRPG.isFootRunning?.()||false},get jumping(){return false},
   // Direct KAIST hasControlInput rule, with POSTECH's separate player/camera adapters.
   get hasControlInput(){return !!(PRPG.hasFootControlInput?.()||w.hasViewControlInput?.()||speed>.15)},
   clearInput(){PRPG.keys?.clear()},
   blocked(x,z){return !PRPG.canStand(x,z,.2,w.solids,w.bounds)}
  };
  const bridge={player:P,scene:w.scene,camera:w.camera,renderer:w.renderer,dock:window.CampusDock,
   avatarLocalOnly:true,avatarManualOnly:true,
   vehicles:{get active(){return w.activeVehicle}},
   onBuilt(fn){fn()},onFrame(fn){frame=fn}
  };
  w.avatarBridge=PRPG.avatarBridge=bridge;
  w.tickCampusAvatar=(dt,footSpeed)=>{
   speed=Number.isFinite(footSpeed)?footSpeed:0;
   if(!frame)return;
   try{frame(dt)}catch(error){
    frame=null;bridge.runtimeError=String(error.message||error);
    w.student.userData.figure.visible=true;
    w.student.getObjectByName("etaverse-avatar")?.removeFromParent();
    console.warn("POSTECH avatar fallback:",bridge.runtimeError);
   }
  };
  const script=document.createElement("script"),url=new URL("campus-avatar.js",source);
  url.search=new URL(source).search;script.src=url.href;
  script.onerror=()=>{bridge.runtimeError="avatar module load failed";};
  document.head.append(script);
 };
})();

// Staged vehicle-entry actor adapter; no gameplay activation here.
// Gwanak vehicle-entry.js @ e4bc64bebdb3ca7a97e5117ad4750a42e8741ca6, actor():
// copy transforms, share geometry/materials, never serialize live userData.
// KAIST campus-avatar.js (POSTECH direct port @ 8c38d42462600c8908fbf1aed781a96d5144be26):
// construct SkinnedMesh and bind garment bones to a separate rig. Map by
// object identity rather than name, because several garments share joints.
PRPG.copyVehicleActor=function(source){
 if(!source?.isObject3D)return null;
 const T=THREE,parts=new Map(),skins=[],skeletons=new Map();
 function copy(node){
  if(node.isSprite||node.isLine)return null;
  const o=node.isSkinnedMesh?new T.SkinnedMesh(node.geometry,node.material):
   node.isMesh?new T.Mesh(node.geometry,node.material):
   node.isBone?new T.Bone():node.isGroup?new T.Group():new T.Object3D();
  parts.set(node,o);o.name=node.name;
  o.position.copy(node.position);o.quaternion.copy(node.quaternion);o.scale.copy(node.scale);
  o.matrixAutoUpdate=node.matrixAutoUpdate;o.matrix.copy(node.matrix);
  o.castShadow=node.castShadow;o.receiveShadow=node.receiveShadow;o.visible=node.visible;
  o.frustumCulled=node.frustumCulled;o.renderOrder=node.renderOrder;o.layers.mask=node.layers.mask;
  if(node.morphTargetInfluences)o.morphTargetInfluences=node.morphTargetInfluences.slice();
  if(node.isSkinnedMesh)skins.push([node,o]);
  for(const child of node.children){const c=copy(child);if(c)o.add(c);}
  return o;
 }
 const model=copy(source);if(!model)return null;
 // Fail closed if a skin references an external rig. Never borrow live
 // player bones, and never mutate or dispose source geometry/materials.
 if(skins.some(([src])=>!src.skeleton||src.skeleton.bones.some(b=>!parts.has(b))))return null;
 model.visible=true;model.updateMatrixWorld(true);
 for(const [src,dst] of skins){
  let skeleton=skeletons.get(src.skeleton);
  if(!skeleton){
   skeleton=new T.Skeleton(src.skeleton.bones.map(b=>parts.get(b)),src.skeleton.boneInverses.map(m=>m.clone()));
   skeletons.set(src.skeleton,skeleton);
  }
  dst.bindMode=src.bindMode;dst.bind(skeleton,src.bindMatrix.clone());
 }
 model.updateMatrixWorld(true);
 let disposed=false;
 return {model,parts,dispose(){
  if(disposed)return;disposed=true;model.removeFromParent();
  for(const skeleton of skeletons.values())skeleton.dispose();
  skeletons.clear();parts.clear();
 }};
};
