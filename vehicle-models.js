/* KAIST RPG vehicles.js model factory @ fc4b531458eb7b6962fd8b5ee5fbe38edb563b3f; adapted to POSTECH orientation and local driving interface. */
(function(){const L=(ko,en)=>ko;
function makeModel(T, type, spec) {
    const group = new T.Group();
    const buffers = () => ({ parts:[], normals:[], colors:[], panes:[] });
    const body = buffers();
    let batch = body;
    const paint = spec.paint, w = spec.width, l = spec.length, h = spec.height;
    const bus = type === "shuttle", suv = type === "suv";
    const tire = "#25282b", trim = "#363e46", ivory = "#e6e8df";
    const mat = new T.MeshStandardMaterial({ vertexColors:true, roughness:.72 });
    const glassMaterial = new T.MeshBasicMaterial({color:"#507887",transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
    function solidGeometry(batch) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(batch.parts,3));
      geo.setAttribute("normal",new T.Float32BufferAttribute(batch.normals,3));
      geo.setAttribute("color",new T.Float32BufferAttribute(batch.colors,3));
      return geo;
    }
    function finish(batch,parent,originX=0,originZ=0) {
      const geo = solidGeometry(batch).translate(-originX,0,-originZ);
      const shell = new T.Mesh(geo,mat);
      if (parent===group) shell.name="bodywork";
      shell.castShadow = true; shell.receiveShadow = true; parent.add(shell);
      const glass = new T.BufferGeometry();
      glass.setAttribute("position",new T.Float32BufferAttribute(batch.panes,3));
      glass.translate(-originX,0,-originZ);
      const panes=new T.Mesh(glass,glassMaterial);
      if (parent===group) panes.name="windows";
      parent.add(panes);
    }
    function append(geo,color) {
      const {parts,normals,colors} = batch;
      const pos = geo.getAttribute("position"), norm = geo.getAttribute("normal"), index = geo.index;
      const c = new T.Color(color);
      for (let i = 0; i < (index ? index.count : pos.count); i++) {
        const j = index ? index.getX(i) : i;
        parts.push(pos.getX(j),pos.getY(j),pos.getZ(j));
        normals.push(norm.getX(j),norm.getY(j),norm.getZ(j));
        colors.push(c.r,c.g,c.b);
      }
      geo.dispose();
    }
    function box(x,y,z,width,height,length,color) {
      append(new T.BoxGeometry(width,height,length).translate(x,y,z),color);
    }
    function pillar(a,b,size,color) {
      const start = new T.Vector3(...a), end = new T.Vector3(...b);
      const direction = end.clone().sub(start), mid = start.addScaledVector(direction,.5);
      const geo = new T.BoxGeometry(size,direction.length(),size);
      geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()));
      append(geo.translate(mid.x,mid.y,mid.z),color);
    }
    function pane(a,b,c,d) { batch.panes.push(...a,...b,...c,...a,...c,...d); }
    const wheel = bus ? .47 : suv ? .39 : .32;
    const belt = bus ? 1.30 : suv ? 1.04 : .87;
    const bottom = wheel*.78, half = w*.47, roofW = bus ? half : half*.84;
    const rear = bus ? -l*.48 : type === "sedan" ? -l*.30 : -l*.43;
    const front = bus ? l*.48 : type === "compact" ? l*.30 : l*.24;
    const rearTop = rear + (bus ? .09 : type === "sedan" ? .56 : .15);
    const frontTop = front - (bus ? .14 : .52);
    const roofHeight = bus ? .34 : .10;
    const roofY = h-roofHeight;
    group.userData.panels={bottom,belt,half,roofW,rear,front,rearTop,frontTop,roofY};
    const doorSide = bus ? -1 : 1;
    const doorRear = bus ? 3.14 : (rear+front)/2;
    const doorFront = bus ? 4.30 : front;
    const doorLength = doorFront-doorRear;
    const lowerColor = bus ? ivory : paint;
    const floorY = bottom+.16;
    function lowerPanel(x,width,z1,z2,color) {
      box(x,(floorY+belt)/2,(z1+z2)/2,width,belt-floorY,z2-z1,color);
    }
    // Two pairs of linked panels fold from their centre seam into the front stepwell.
    // Both outer pivots are fixed to the jambs; the centre tips track the side of the bus.
    function foldingEntrance(parent,panelX) {
      const span=doorLength/4, top=roofY-.045, low=.32, bottomRail=.63;
      for (const direction of [1,-1]) {
        const rearLeaf=direction===1, end=rearLeaf ? "rear" : "front";
        const jambZ=rearLeaf ? doorRear : doorFront;
        const jamb=new T.Group(), fold=new T.Group();
        jamb.name="door-"+end+"-jamb"; fold.name="door-"+end+"-fold";
        jamb.position.set(panelX-parent.position.x,0,jambZ-parent.position.z);
        jamb.userData.openYaw=direction*81*Math.PI/180;
        fold.position.z=direction*span;
        parent.add(jamb); jamb.add(fold);
        for (const [i,leaf] of [jamb,fold].entries()) {
          const z=jambZ+direction*i*span, next=z+direction*span, mid=(z+next)/2;
          batch=buffers();
          // Inset rails keep adjacent frames and the folded glass from intersecting.
          const edge=.0125, frame=.025, depth=.044, crossbar=1.33;
          box(panelX,(low+bottomRail)/2,mid,depth,bottomRail-low,span-.006,"#293943");
          box(panelX,top-.027,mid,depth,.054,span-.006,trim);
          for (const stile of [z+direction*edge,next-direction*edge])
            box(panelX,(low+top)/2,stile,depth,top-low,frame,trim);
          box(panelX,crossbar,mid,depth,.044,span-.012,trim);
          for (const [y0,y1] of [[bottomRail,crossbar-.022],[crossbar+.022,top-.054]]) {
            const z0=z+direction*frame, z1=next-direction*frame;
            pane([panelX,y0,z0],[panelX,y0,z1],[panelX,y1,z1],[panelX,y1,z0]);
          }
          if (i===1) box(panelX,(low+top)/2,next-direction*.008,.050,top-low,.012,"#141b21");
          finish(batch,leaf,panelX,z);
        }
        batch=body;
      }
      // Fixed jambs and the header are distinct from the linked glass panels.
      for (const z of [doorRear-.022,doorFront+.022]) {
        box(panelX,(low+roofY)/2,z,.075,roofY-low,.044,trim);
      }
      box(panelX,roofY-.018,(doorRear+doorFront)/2,.09,.05,doorLength+.085,trim);
      box(panelX+.30,1.47,doorRear-.055,.039,1.54,.039,"#dfb24b");
    }
    if (bus) {
      // Lowered entrance treads meet the aisle. Leave the adjacent front seat bay clear.
      for (const [a,b] of [[-l/2,doorRear],[doorFront,l/2]])
        box(0,bottom+.08,(a+b)/2,w,.16,b-a,paint);
      const inset=.75, inner=-w/2+inset, mid=(doorRear+doorFront)/2;
      box(inset/2,bottom+.08,mid,w-inset,.16,doorLength,paint);
      const tread=inset/2;
      for (const [i,y] of [.30,.42].entries()) {
        const edge=-w/2+i*tread;
        box(edge+tread/2,y-.035,mid,tread,.07,doorLength,"#525c61");
        box(edge+.022,y+.002,mid,.045,.008,doorLength-.044,"#e3bb54");
      }
      box(inner+.022,floorY+.002,mid,.045,.008,doorLength-.044,"#e3bb54");
      lowerPanel(0,w,-l/2,-l/2+.16,ivory);
      lowerPanel(0,w,l/2-.16,l/2,ivory);
    } else {
      box(0,bottom+.08,0,w,.16,l,trim);
      lowerPanel(0,w,-l/2,rear,paint);
      lowerPanel(0,w,front,l/2,paint);
    }
    box(0,belt-.12,front-.08,w*.87,.20,.24,trim);
    box(0,roofY+roofHeight/2,(frontTop+rearTop)/2,2*roofW+.08,roofHeight,frontTop-rearTop+.10,bus ? ivory : paint);
    for (const side of [-1,1]) {
      const a = [side*half,belt,rear], b = [side*half,belt,front];
      const c = [side*roofW,roofY,frontTop], d = [side*roofW,roofY,rearTop];
      const hasDoor = side === doorSide;
      const panelStart = bus ? -l/2 : rear, panelEnd = bus ? l/2 : front;
      const panelX = side*(w/2-.045);
      if (hasDoor) {
        lowerPanel(panelX,.09,panelStart,doorRear,lowerColor);
        if (panelEnd>doorFront) lowerPanel(panelX,.09,doorFront,panelEnd,lowerColor);
        const topAt = z => bus ? z : rearTop+(frontTop-rearTop)*(z-rear)/(front-rear);
        pane(a,[side*half,belt,doorRear],[side*roofW,roofY,topAt(doorRear)],d);
        if (doorFront < front) pane([side*half,belt,doorFront],b,c,[side*roofW,roofY,topAt(doorFront)]);
        const hinge = new T.Group();
        hinge.name = "boarding-door"; hinge.position.set(side*w/2,0,doorFront);
        group.add(hinge);
        if (bus) {
          foldingEntrance(hinge,panelX);
          group.userData.doorCenterZ=(doorRear+doorFront)/2;
        } else {
          batch=buffers();
          lowerPanel(panelX,.09,doorRear,doorFront,paint);
          box(panelX,belt-.08,(doorRear+doorFront)/2,.115,.035,doorLength,"#bbc1c1");
          pane([side*half,belt,doorRear],[side*half,belt,doorFront],
            [side*roofW,roofY,topAt(doorFront)],[side*roofW,roofY,topAt(doorRear)]);
          pillar([side*half,belt,doorRear],[side*roofW,roofY,topAt(doorRear)],.05,trim);
          pillar([side*half,belt,doorFront],[side*roofW,roofY,topAt(doorFront)],.06,trim);
          box(side*w*.508,belt-.13,doorRear+.20,.055,.07,.21,trim);
          box(side*(half+.13),belt+.12,front-.14,.22,.13,.19,trim);
          finish(batch,hinge,hinge.position.x,doorFront);
          batch=body;
        }
        group.userData.doorSide=side;
        group.userData.handleZ=doorRear+.25;
        group.userData.doorLength=doorLength;
      } else {
        lowerPanel(panelX,.09,panelStart,panelEnd,lowerColor);
        pane(a,b,c,d);
      }
      pillar(a,d,bus ? .11 : .085,paint);
      pillar(b,c,bus ? .12 : .09,paint);
      const n = bus ? 8 : 2;
      for (let j=1; j<n; j++) {
        const t=j/n;
        const z=rear+(front-rear)*t;
        if (!hasDoor || z <= doorRear || z >= doorFront)
          pillar([side*half,belt,z],[side*roofW,roofY,rearTop+(frontTop-rearTop)*t],bus ? .08 : .105,trim);
      }
      for (const [start,end] of hasDoor ? [[-l*.48,doorRear],[doorFront,l*.48]] : [[-l*.48,l*.48]]) {
        if (end>start) box(side*w*.50,belt-.08,(start+end)/2,.035,bus ? .13 : .035,end-start,bus ? paint : "#bbc1c1");
      }
      if (bus) {
        for (const z of [-3.7,-2.7,-1.7,-.7,.3,1.3,2.3]) {
          box(side*w*.29,belt+.19,z,.60,.62,.16,"#52687d");
          box(side*w*.29,belt-.09,z+.16,.60,.13,.45,"#657c90");
        }
        box(side*w*.25,roofY-.16,0,.045,.045,7.3,"#deaf43");
        for (let i=0; i<4; i++) box(side*w*.503,.63+i*.09,-3.86,.03,.033,.94,trim);
      } else if (!hasDoor) box(side*w*.508,belt-.12,-.12,.04,.045,.21,trim);
      if (bus || !hasDoor) box(side*(half+.13),belt+(bus ? .71 : .12),front-.14,.22,bus ? .32 : .13,.19,trim);
      box(side*w*.33,belt-.17,l/2+.018,w*.23,bus ? .17 : .11,.045,"#fff4ce");
      box(side*w*.35,belt-.18,-l/2-.018,w*.20,.14,.045,"#a62c30");
    }
    for (const [z,top] of [[rear,rearTop],[front,frontTop]]) {
      pane([-half,belt,z],[half,belt,z],[roofW,roofY,top],[-roofW,roofY,top]);
    }
    box(0,belt-.27,l/2+.02,w*.35,.105,.04,trim);
    for (const end of [-1,1]) box(0,bottom+.11,end*(l/2+.027),.43,.105,.035,"#e7e9e8");
    const driverX = w*(bus ? .27 : .23), driverZ = front-(bus ? .64 : .52);
    const headY = bus ? 2.22 : roofY-.20;
    for (const side of bus ? [1] : [-1,1]) {
      box(side*driverX,headY-.40,driverZ-.21,.47,.45,.13,"#485059");
      box(side*driverX,headY-.70,driverZ+.02,.47,.12,.40,"#485059");
      box(side*driverX,headY-.11,driverZ-.23,.22,.16,.11,"#515b63");
    }
    if (suv) for (const side of [-1,1]) box(side*w*.32,h+.045,-.32,.075,.10,1.48,trim);
    if (spec.roofLamp) box(0,h+.07,(rearTop+frontTop)/2,.46,.15,.21,spec.roofLamp);
    if (bus) {
      box(0,h+.12,-.8,1.5,.25,2.5,"#b2b7bd");
      function label(text,width,height,ink,paper) {
        const sign = document.createElement("canvas"); sign.width=512; sign.height=80;
        const ctx = sign.getContext("2d");
        if (paper) { ctx.fillStyle=paper; ctx.fillRect(0,0,512,80); }
        ctx.fillStyle=ink; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="bold 54px sans-serif";
        ctx.fillText(text,256,43);
        const texture=new T.CanvasTexture(sign); texture.colorSpace=T.SRGBColorSpace;
        return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,transparent:!paper}));
      }
      const display=label(L("교내셔틀","CAMPUS SHUTTLE"),w*.81,.30,"#ffd86c","#142323");
      display.position.set(0,roofY+.12,frontTop+.063); group.add(display);
      const brand=label(L("POSTECH  캠퍼스 셔틀","POSTECH  Campus Shuttle"),2.68,.40,"#164f82",null);
      for (const side of [-1,1]) {
        const decal=brand.clone();
        decal.rotation.y=side*Math.PI/2;
        decal.position.set(side*(w/2+.024),.83,-.36);
        group.add(decal);
      }
    }
    finish(body,group);
    batch=buffers();
    append(new T.CylinderGeometry(wheel,wheel,.25,16).rotateZ(Math.PI/2),tire);
    append(new T.CylinderGeometry(wheel*.61,wheel*.61,.27,16).rotateZ(Math.PI/2),"#444c54");
    for (let i=0; i<5; i++) {
      const spoke=new T.BoxGeometry(.29,wheel*.50,wheel*.14);
      append(spoke.translate(0,wheel*.31,0).rotateX(i*2*Math.PI/5),"#c3c8ca");
    }
    append(new T.CylinderGeometry(wheel*.19,wheel*.19,.31,10).rotateZ(Math.PI/2),"#959da2");
    const wheels=new T.InstancedMesh(solidGeometry(batch),mat,4);
    wheels.name="wheels"; wheels.castShadow=true; wheels.receiveShadow=true;
    wheels.boundingSphere=new T.Sphere(new T.Vector3(0,wheel,0),Math.hypot(w/2,l*.32)+wheel+.2);
    group.add(wheels); group.userData.wheelRadius=wheel;
    const driver = new T.Group();
    function driverPart(geo,color,x,y,z) {
      const mesh = new T.Mesh(geo,new T.MeshLambertMaterial({color}));
      mesh.position.set(x,y,z); driver.add(mesh);
    }
    group.userData.seat = { x:driverX, y:headY, z:driverZ };
    driverPart(new T.CapsuleGeometry(.225,.28,4,8),"#354d6a",driverX,headY-.39,driverZ);
    driverPart(new T.SphereGeometry(.197,10,7),"#f1c9a5",driverX,headY,driverZ);
    driverPart(new T.SphereGeometry(.208,10,6,0,Math.PI*2,0,Math.PI/2),"#1d1d22",driverX,headY+.025,driverZ);
    driver.name = "driver"; group.add(driver);
    return group;
  }
const dimensions={compact:{width:1.60,length:3.60,height:1.55},sedan:{width:1.78,length:4.63,height:1.46},suv:{width:1.92,length:4.72,height:1.83}};
PRPG.createVehicleVisual=function(T,type,paint){
 const spec={...dimensions[type],paint};const mesh=makeModel(T,type,spec),root=new T.Group();mesh.rotation.y=Math.PI;root.add(mesh);
 const wheels=mesh.getObjectByName("wheels"),driver=mesh.getObjectByName("driver"),dummy=new T.Object3D();dummy.rotation.order="YXZ";let roll=0;
 function update(speed,steer,dt,occupied){roll+=speed*dt/mesh.userData.wheelRadius;for(let i=0;i<4;i++){const front=i>=2;dummy.position.set((i%2?1:-1)*(spec.width/2-.10),mesh.userData.wheelRadius,spec.length*(front?.32:-.32));dummy.rotation.x=roll;dummy.rotation.y=front?steer:0;dummy.updateMatrix();wheels.setMatrixAt(i,dummy.matrix)}wheels.instanceMatrix.needsUpdate=true;driver.visible=!!occupied;}
 update(0,0,0,false);return {root,mesh,update,spec};
};
PRPG.vehicleDimensions=dimensions;
})();