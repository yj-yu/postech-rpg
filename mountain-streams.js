/* Channel centrelines come from OSM. Small cross-sections depict exposed
   gravel and a shallow wetted channel; the map does not report water depth. */
window.MountainStreams={
  mount(g,streams){
    if(!streams?.length||g.scene.getObjectByName("postech-mountain-streams"))return;
    const T=THREE,areas=new Map();
    const [west,north,east,south]=g.D.bounds;
    const ground=g.ground;
    const gravel=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
    const front=new T.MeshPhongMaterial({color:0x688d84,specular:0x758c88,shininess:45,transparent:true,opacity:.7,depthWrite:false});
    const back=front.clone();back.side=T.BackSide;
    const water=[back,front];
    const rock=new T.MeshLambertMaterial({color:0xffffff,flatShading:true});
    const stoneGeo=new T.DodecahedronGeometry(1),color=new T.Color(),pose=new T.Object3D();
    function tile(x,z){
      const key=Math.floor(x/160)+","+Math.floor(z/160);
      if(!areas.has(key))areas.set(key,{bed:[],wet:[],colors:[],stones:[]});
      return areas.get(key);
    }
    for(const stream of streams){
      if(stream.tu||!stream.p?.length)continue;const pts=stream.p;
      let travel=0,prev=null,seed=Number(stream.id)>>>0;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      function section(x,z,nx,nz){
        // Garden and Trails already own the waterways inside the campus.
        if(x<west || x>east || z<north || z>south){prev=null;return;}
        const width=Math.min(12,Math.max(1.1,stream.width||1.8));
        const half=width*(.53+.06*Math.sin(travel*.11)),offset=.12*Math.sin(travel*.23);
        const point=(k,lift)=>{const a=x+(k+offset)*half*nx,b=z+(k+offset)*half*nz;return [a,ground(a,b)+lift,b];};
        const bed=[point(-1,.055),point(-.36,.06),point(.36,.06),point(1,.055)];
        const wet=[point(-.37,.095),point(.37,.095)];
        if(prev){
          const area=tile(x,z);
          for(let i=0;i<3;i++){
            const vertices=[prev.bed[i],prev.bed[i+1],bed[i],prev.bed[i+1],bed[i+1],bed[i]];
            for(const v of vertices){
              area.bed.push(...v);
              const l=(i===1?.38:.49)+.055*Math.sin(v[0]*.9+v[2]*.73);
              color.setRGB(l,l*.95,l*.80,T.SRGBColorSpace);area.colors.push(color.r,color.g,color.b);
            }
          }
          area.wet.push(...prev.wet[0],...prev.wet[1],...wet[0],...prev.wet[1],...wet[1],...wet[0]);
          if(rand()<.55){
            const edge=(rand()<.5?-1:1)*(.36+.65*rand()),p=point(edge,.03);
            area.stones.push({p,r:(.12+rand()**2*.52)*Math.min(1,width/2.8),y:rand()*6,l:.42+.28*rand()});
          }
        }
        prev={bed,wet};
      }
      for(let j=1;j<pts.length;j++){
        const [x,z]=pts[j-1],[bx,bz]=pts[j],dx=bx-x,dz=bz-z,dist=Math.hypot(dx,dz);
        if(dist<.05)continue;
        const n=Math.ceil(dist/2.2);
        if(!prev)section(x,z,-dz/dist,dx/dist);
        for(let i=1;i<=n;i++){
          travel+=dist/n;
          section(x+i*dx/n,z+i*dz/n,-dz/dist,dx/dist);
        }
      }
    }
    const root=new T.Group();root.name="postech-mountain-streams";
    for(const area of areas.values()){
      for(const [verts,mat] of [[area.bed,gravel],[area.wet,water]]){
        const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));
        if(mat===gravel)geo.setAttribute("color",new T.Float32BufferAttribute(area.colors,3));
        else{
          // At bends, opposing slopes overlap in a low camera view. Draw the
          // back faces first, with fixed materials so Three can reuse each program.
          geo.addGroup(0,verts.length/3,0);
          geo.addGroup(0,verts.length/3,1);
        }
        geo.computeVertexNormals();const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;root.add(mesh);
      }
      if(area.stones.length){
        const mesh=new T.InstancedMesh(stoneGeo,rock,area.stones.length);
        area.stones.forEach(({p,r,y,l},i)=>{
          pose.position.set(...p);pose.rotation.set(.14,y,.11);pose.scale.set(1.4*r,.52*r,r);pose.updateMatrix();
          mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color.setRGB(l,l*.97,l*.90,T.SRGBColorSpace));
        });
        mesh.receiveShadow=true;root.add(mesh);
      }
    }
    g.scene.add(root);
  }
};
