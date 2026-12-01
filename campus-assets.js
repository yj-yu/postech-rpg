/* Original procedural placeholder assets. Locations and appearance are fictional, not survey evidence. */
PRPG.placeholder=function(T,s,p,mesh){
 const [x,z]=p.c;
 const box=(w,h,d,dx,dz,color,y)=>{const m=mesh(w,h,d,x+dx,z+dz,color);if(y!==undefined)m.position.y=y;return m;};
 const round=(r,h,color,y)=>{const m=new T.Mesh(new T.CylinderGeometry(r,r,h,16),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);s.add(m);return m;};
 if(p.kind==="stairs"){for(let i=0;i<8;i++)box(9,.25*(i+1),1,0,i-4,0xb9b1a5);return true;}
 if(p.kind==="fountain"){round(5,.35,0x9c9e96,.2);round(4.4,.1,0x5898ac,.42);round(.45,2,0x9c9e96,1.4);return true;}
 if(p.kind==="clock"){box(2,9,2,0,0,0xa34a42);box(1.5,1.5,.1,0,-1.05,0xf6e9cf,7.6);return true;}
 if(p.kind==="garden"){round(6,.15,0x527d48,.2);box(2,.8,2,0,0,0xb8b1a0);return true;}
 if(!["lecture","lab","admin","library","student","food","dorm","cabin"].includes(p.kind))return false;
 const low=["cabin","food"].includes(p.kind),h=low?3.5:p.kind==="dorm"?9:7,w=p.kind==="library"?15:12,d=8;
 box(w,h,d,0,0,p.kind==="cabin"?0x765039:p.kind==="library"?0xa8a49a:0xa35445);
 box(w+.5,.25,d+.5,0,0,0x584c48,h+.1);
 for(let floor=0;floor<Math.floor(h/2);floor++)for(let i=-2;i<=2;i++)box(1.25,.85,.08,i*2,-d/2-.05,0x7ba5b3,1.3+floor*2);
 box(2,2.3,.15,0,d/2+.1,0x394950,1.15);return true;
};
