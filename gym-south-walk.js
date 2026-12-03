/* Naver panorama DIqQp3JYlfNnrwwiPh4MNg, Nov 2025, heading 33°.
   Small interlocking blocks and clipped shrubs on the gym side of Jigok-ro
   127beon-gil. Extent, colors, spacing and shrub outlines are schematic. */
PRPG.addGymSouthWalk = function(T, scene, D, ground) {
 const road=D.r.find(r=>r.osm===135513592);
 if(!road || !D.b.some(b=>b.osm===136961863)) return;
 const path=road.displayPath||road.p;
 const a=path.find(([x,z])=>Math.hypot(x+41.8,z+384.1)<1);
 const b=path.find(([x,z])=>Math.hypot(x+1.5,z+365)<1);
 if(!a||!b) return;
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length;
 const shoulder=PRPG.roadWidth(road.t)/2, start=length*.50, span=14.4;
 function point(s,w) { return [a[0]+dx*s+dz*w,a[1]+dz*s-dx*w]; }
 const vertices=[], colors=[], indices=[];
 const palette=[0x776861,0x75686b,0x826e65,0x746e6b,0x655e5d].map(c=>new T.Color(c));
 const stone=new T.Color(0x9a9489);
 function quad(s1,s2,w1,w2,lift,color) {
   const base=vertices.length/3;
   for(const [s,w] of [[s1,w1],[s2,w1],[s2,w2],[s1,w2]]){
     const [x,z]=point(s,w); vertices.push(x,ground(x,z)+lift,z);
     colors.push(color.r,color.g,color.b);
   }
   indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 const outer=shoulder+1.85;
 // A dark continuous bed shows through the staggered paver joints.
 for(let col=0;col<36;col++){
   for(let row=0;row<8;row++){
     const w=shoulder-.09+row*.24;
     quad(start+col*.4,start+(col+1)*.4,w,w+.24,.105,palette[4]);
   }
 }
 for(let row=0;row<8;row++){
   const w=shoulder-.09+row*.24;
   for(let col=-1;col<36;col++){
     const offset=(col+(row%2)*.5)*.4;
     const lo=Math.max(0,offset+.009), hi=Math.min(span,offset+.391);
     if(hi>lo) quad(start+lo,start+hi,w+.008,w+.232,.13,palette[(row+col+5)%4]);
   }
 }
 for(let i=0;i<12;i++) quad(start+i*1.2,start+(i+1)*1.2-.012,outer-.04,outer+.10,.155,stone);
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
 const group=new T.Group();group.name="gym-south-paver-walk";
 group.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true})));
 const shrubs=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.95}),8);
 const transform=new T.Object3D();
 for(let i=0;i<8;i++){
   const [x,z]=point(start+1.0+i*1.76,outer+1.15);
   transform.position.set(x,ground(x,z)+.45,z);
   transform.rotation.y=-Math.atan2(dz,dx)+.10*Math.sin(i);
   transform.scale.set(1.26,.68+.12*Math.cos(i),.83);
   transform.updateMatrix();shrubs.setMatrixAt(i,transform.matrix);
   shrubs.setColorAt(i,new T.Color(i%3===0?0x516345:0x465a40));
 }
 group.add(shrubs);scene.add(group);
};
