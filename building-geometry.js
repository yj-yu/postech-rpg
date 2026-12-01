// Indexed exterior geometry. Keep separate vertices wherever normals or texture
// coordinates meet a seam, but share the diagonal of each rectangular panel.
(function () {
  'use strict';
  const T = window.THREE;

  function shell(footprint, height, underside) {
    const points = [];
    for (const [x,z] of footprint) {
      const last = points[points.length-1];
      if (!last || last.x !== x || last.y !== -z) points.push(new T.Vector2(x,-z));
    }
    if (!T.ShapeUtils.isClockWise(points)) points.reverse();
    const faces = T.ShapeUtils.triangulateShape(points, []);
    const p = [], n = [], uv = [], indices = [];
    function cap(y, up) {
      const start = p.length / 3;
      for (const a of points) { p.push(a.x,y,-a.y); n.push(0,up,0); uv.push(a.x,a.y); }
      for (const [a,b,c] of faces) indices.push(start+a,start+(up>0?b:c),start+(up>0?c:b));
    }
    if (underside) cap(0,-1);
    cap(height,1);
    const caps = indices.length;
    for (let i=0; i<points.length; i++) {
      const a=points[i], b=points[(i+points.length-1)%points.length];
      const dx=Math.fround(b.x)-Math.fround(a.x), dz=Math.fround(a.y)-Math.fround(b.y), len=Math.hypot(dx,dz);
      if (!len) continue;
      const start=p.length/3, useX=Math.abs(b.x-a.x)>Math.abs(a.y-b.y);
      const u=useX?a.x:a.y, v=useX?b.x:b.y;
      p.push(a.x,0,-a.y, b.x,0,-b.y, b.x,height,-b.y, a.x,height,-a.y);
      uv.push(u,1, v,1, v,1-height, u,1-height);
      for (let k=0;k<4;k++) n.push(-dz/len,0,dx/len);
      indices.push(start,start+1,start+3,start+1,start+2,start+3);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.addGroup(0,caps,0);
    g.addGroup(caps,indices.length-caps,1);
    return g;
  }

  function acc(rgb=false) { return {p:[],n:[],u:[],c:[],indices:[],rgb}; }
  function vertex(out,v) {
    out.p.push(v[0],v[1],v[2]); out.n.push(v[3],v[4],v[5]); out.u.push(v[6],v[7]);
    if(out.u1){const first=out.rgb?11:9;out.u1.push(v[first]??0,v[first+1]??0);}
    out.c.push(v[8],out.rgb?(v[9]??v[8]):v[8],out.rgb?(v[10]??v[8]):v[8]);
  }
  function winding(a,b,c) {
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    if (x===0 && y===0 && z===0) return 0;
    return x*a[3]+y*a[4]+z*a[5]<0 ? -1 : 1;
  }
  function tri(out,a,b,c) {
    const sign=winding(a,b,c);
    if (!sign) return;
    const start=out.p.length/3;
    vertex(out,a); vertex(out,b); vertex(out,c);
    out.indices.push(start,start+(sign>0?1:2),start+(sign>0?2:1));
  }
  function quad(out,a,b,c,d) {
    const left=winding(a,b,c), right=winding(a,c,d);
    if (!left || !right) {
      if (left) tri(out,a,b,c);
      if (right) tri(out,a,c,d);
      return;
    }
    const i=out.p.length/3;
    vertex(out,a);vertex(out,b);vertex(out,c);vertex(out,d);
    out.indices.push(i,i+(left>0?1:2),i+(left>0?2:1),i,i+(right>0?2:3),i+(right>0?3:2));
  }
  // Flat-shaded landmark builders supply triangles in material order, usually two per
  // panel. Merge matching corners of neighbouring triangles while the source is at hand.
  function flatParts(parts,{windowKey=false,tile=false}={}) {
    const maximum=parts.reduce((sum,part)=>sum+part.p.length/3,0);
    const pos=new Float32Array(maximum*3), normal=new Int8Array(maximum*3), uv=new Float32Array(maximum*2);
    const color=new Uint16Array(maximum*3), wk=windowKey?new Float32Array(maximum):null;
    const atlas=tile?new Float32Array(maximum*4):null, Index=maximum>65535?Uint32Array:Uint16Array;
    const indices=new Index(maximum),g=new T.BufferGeometry();
    let count=0,used=0;
    for(const [material,part] of parts.entries()){
      const p=part.p,u=part.u||part.r,c=part.c,first=used,previous=new Int32Array(3);
      let nx0,ny0,nz0;
      function equal(values,size,i,j){
        for(let k=0;k<size;k++)if(values[i*size+k]!==values[j*size+k])return false;
        return true;
      }
      for(let i=0;i<p.length/3;i+=3){
        const base=i*3,dx=p[base+3]-p[base],dy=p[base+4]-p[base+1],dz=p[base+5]-p[base+2];
        const ux=p[base+6]-p[base],uy=p[base+7]-p[base+1],uz=p[base+8]-p[base+2];
        const x=dy*uz-dz*uy,y=dz*ux-dx*uz,z=dx*uy-dy*ux,len=Math.hypot(x,y,z);
        if(len<1e-12){nx0=null;continue;}
        const nx=Math.round(x/len*127),ny=Math.round(y/len*127),nz=Math.round(z/len*127);
        const coplanar=nx===nx0&&ny===ny0&&nz===nz0;
        for(let v=i;v<i+3;v++){
          let reuse=-1;
          if(coplanar)for(let j=i-3;j<i;j++){
            if(equal(p,3,v,j)&&equal(u,2,v,j)&&equal(c,3,v,j)&&
               (!wk||part.w[v]===part.w[j])&&(!atlas||equal(part.t,4,v,j))){reuse=previous[j-i+3];break;}
          }
          if(reuse>=0){indices[used++]=reuse;continue;}
          indices[used++]=count;
          for(let k=0;k<3;k++){pos[count*3+k]=p[v*3+k];color[count*3+k]=T.DataUtils.toHalfFloat(c[v*3+k]);}
          normal[count*3]=nx;normal[count*3+1]=ny;normal[count*3+2]=nz;
          uv[count*2]=u[v*2];uv[count*2+1]=u[v*2+1];
          if(wk)wk[count]=part.w[v];
          if(atlas)for(let k=0;k<4;k++)atlas[count*4+k]=part.t[v*4+k];
          count++;
        }
        nx0=nx;ny0=ny;nz0=nz;for(let k=0;k<3;k++)previous[k]=indices[used-3+k];
      }
      if(used>first)g.addGroup(first,used-first,material);
    }
    g.setAttribute('position',new T.BufferAttribute(pos.slice(0,count*3),3));
    g.setAttribute('normal',new T.BufferAttribute(normal.slice(0,count*3),3,true));
    g.setAttribute('uv',new T.BufferAttribute(uv.slice(0,count*2),2));
    g.setAttribute('color',new T.Float16BufferAttribute(color.slice(0,count*3),3));
    if(wk)g.setAttribute('wk',new T.BufferAttribute(wk.slice(0,count),1));
    if(atlas)g.setAttribute('tile',new T.BufferAttribute(atlas.slice(0,count*4),4));
    g.setIndex(new T.BufferAttribute(count<=65535&&Index===Uint32Array?
      Uint16Array.from(indices.subarray(0,used)):indices.slice(0,used),1));
    g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
  // Add optional frame/trim geometry only when its owning building is in range.
  // The parent holds the far shell and all walk/click geometry throughout the transition.
  function nearObject(name,parent,building,camera,range,generate) {
    let mesh=null,steps=null;
    const distance=()=>{
      if(building.collapsed||building.ch||!building.mesh.visible||!parent.visible)return Infinity;
      const [x0,z0,x1,z1]=building.bb,{x,z}=camera.position;
      return Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1));
    };
    function step(deadline){
      steps??=generate();
      do{
        const item=steps.next();
        if(item.done){
          mesh=item.value;generate=null;steps=null;
          mesh.visible=distance()<range;parent.add(mesh);return true;
        }
      }while(performance.now()<deadline);
      return false;
    }
    const queue=window.BuildQueue;
    queue?.slices?.(name,step,()=>{const d=distance();return d<range?d:Infinity;});
    return ()=>{
      const active=distance()<range;
      if(!mesh&&active&&!queue?.slices)step(Infinity);
      if(mesh)mesh.visible=active;
      return !!mesh?.visible;
    };
  }
  function distanceToBuilding(b) {
    const p=window.__g.camera.position,bb=b.bb;
    return Math.hypot(Math.max(0,bb[0]-p.x,p.x-bb[2]),Math.max(0,bb[1]-p.z,p.z-bb[3]));
  }
  // Generate a custom near model one bay at a time. Keep the far model installed
  // throughout teleports, construction and building destruction.
  function nearModel(b,far,range,generate,ready) {
    let near=null,iterator=null;
    function owned(){return !b.ch&&!b.collapsed&&b.mesh.visible&&(b.mesh.geometry===far||(near&&b.mesh.geometry===near));}
    function update(){
      if(owned())b.mesh.geometry=near&&distanceToBuilding(b)<range?near:far;
      return near!==null&&b.mesh.geometry===near;
    }
    BuildQueue.slices('facade-'+(b.dong||b.i),deadline=>{
      iterator??=generate();
      let result;
      do{result=iterator.next();}while(!result.done&&performance.now()<deadline);
      if(!result.done)return false;
      near=result.value;generate=null;iterator=null;
      ready?.(near);ready=null;update();return true;
    },()=>{if(!owned())return Infinity;const d=distanceToBuilding(b);return d<range?d:Infinity;});
    return update;
  }

  // Retain the surveyed opening in the wall. Close it with one pane in the far
  // variant and replace that pane with its original recessed profile on approach.
  function openings() {
    const windows=[];
    return {
      add(emit,profile){windows.push({emit,profile});},
      models(groups){
        // Each material has its own shell prefix, followed by its far-only glass.
        const permanent=new Map(groups.map(([a,material])=>[material,a.indices.length]));
        function pack() {
          const geometry=window.FacadeOpening.geometry(groups);
          for(const [a] of groups){
            a.p.length=a.n.length=a.u.length=a.c.length=a.indices.length=0;
            if(a.u1)a.u1.length=0;
          }
          return geometry;
        }
        for(const {emit,profile:{left:l,right:r,bottom:b,top:t}} of windows){
          emit('glass',[[l,b,0],[r,b,0],[r,t,0],[l,t,0]],[0,0,1]);
        }
        const far=pack();
        function* detailed(){
          for(const {emit,profile} of windows){window.FacadeOpening.write(emit,profile);yield;}
          windows.length=0;
          return pack();
        }
        return {far,permanent,detailed};
      }
    };
  }
  // The program is shared across facades. Each building updates its own light color.
  function addFillLight(material, fillColor) {
    material.onBeforeCompile = shader => {
      shader.uniforms.shFill = fillColor;
      shader.fragmentShader = 'uniform vec3 shFill;\n' + shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
{float sk=1.0;
#if NUM_DIR_LIGHTS > 0
sk=1.0-0.75*max(dot(normal,directionalLights[0].direction),0.0);
#endif
reflectedLight.indirectDiffuse+=shFill*sk*BRDF_Lambert(material.diffuseColor);}`
      );
    };
    material.customProgramCacheKey = () => 'building-fill-light';
    return material;
  }
  window.BuildingGeometry={shell,acc,tri,quad,winding,flatParts,nearObject,nearModel,distanceToBuilding,openings,addFillLight};
})();
