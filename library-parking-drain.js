/* Naver panorama bl811QwkunevHWPMRy2Ing, 2025-11, heading 148°.
   A slotted lateral drain meets a channel at the north parking frontage.
   Widths, grate spacing and station on the mapped frontage are approximate. */
PRPG.addLibraryParkingDrain = function(T,scene,D,ground) {
 const road=D.r.find(r=>r.osm===1012928005), library=D.b.find(b=>b.osm===136182168);
 if(!road || !library) return;
 const path=road.displayPath||road.p;
 const a=path.find(p=>Math.hypot(p[0]-151.3,p[1]-216.4)<1);
 const b=path.find(p=>Math.hypot(p[0]-191.3,p[1]-195.6)<1);
 if(!a || !b) return;
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const tx=(b[0]-a[0])/len, tz=(b[1]-a[1])/len, nx=-tz, nz=tx;
 const cx=a[0]+.43*(b[0]-a[0]), cz=a[1]+.43*(b[1]-a[1]);
 function point(u,v){ return [cx+u*tx+v*nx,0,cz+u*tz+v*nz]; }
 // Measure the depth up to the actual north wall on each side of the apron.
 function wallDepth(u) {
   const start=point(u,0);
   let nearest=Infinity;
   for(let i=0;i<library.p.length;i++){
     const p=library.p[i],q=library.p[(i+1)%library.p.length];
     const dx=q[0]-p[0], dz=q[1]-p[1], det=nx*dz-nz*dx;
     if(Math.abs(det)<.001) continue;
     const rx=p[0]-start[0],rz=p[1]-start[2];
     const v=(rx*dz-rz*dx)/det, t=(rx*nz-rz*nx)/det;
     if(t>=0 && t<=1 && v>0) nearest=Math.min(nearest,v);
   }
   return nearest;
 }
 const left=-4.5,right=4.5,dl=wallDepth(left),dr=wallDepth(right);
 if(Math.max(dl,dr)>25 || Math.min(dl,dr)<4) return;
 const group=new T.Group();group.name="library-parking-drain";
 function surface(name,verts,lift,color) {
   const geo=new T.BufferGeometry();
   geo.setAttribute("position",new T.Float32BufferAttribute(PRPG.drapeRoadTriangles(verts,D,ground,lift),3));
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}));
   mesh.name=name;group.add(mesh);
 }
 function quad(a,b,c,d){return [...a,...b,...c,...a,...c,...d];}
 const curb=PRPG.roadWidth(road.t)/2;
 surface("library-parking-apron",quad(point(left,curb-.15),point(right,curb-.15),point(right,dr),point(left,dl)),.12,0x626669);
 const bars=[],slots=[];
 function grate(u,v,horizontal,length) {
   function pt(t,w){return horizontal?point(u+t,v+w):point(u+w,v+t);}
   slots.push(...quad(pt(0,-.13),pt(length,-.13),pt(length,.13),pt(0,.13)));
   const n=Math.ceil(length/.22);
   for(let i=0;i<n;i++){
     const t=i*length/n;
     bars.push(...quad(pt(t,-.13),pt(t+.075,-.13),pt(t+.075,.13),pt(t,.13)));
   }
 }
 grate(left,curb+.38,true,right-left);
 grate(1.1,curb+.52,false,Math.min(dl,dr)-curb-1.0);
 surface("library-drain-channels",slots,.144,0x282b2c);
 surface("library-drain-bars",bars,.151,0x77797b);
 scene.add(group);
};
