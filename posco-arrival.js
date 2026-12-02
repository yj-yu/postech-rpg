/* POSCO International Center arrival loop, Naver street view, Nov 2025,
   panorama atPlVhBeP-rNhf0wENoCIQ. The forecourt has pale paving with darker
   crossing bands. Panel spacing and extent are schematic. */
PRPG.addPoscoForecourt = function (T, shell, wall, turn, width, ground, floor, roads) {
 const depth = 4.4, bays = 8, rows = 3;
 const position = [], colors = [], indices = [];
 const stone = new T.Color(0xc9c4ba), band = new T.Color(0x777777);
 const cosine = Math.cos(turn), sine = Math.sin(turn);
 // Intersect rays from the entrance with the same triangles used to draw the
 // service loop. Paving is lower than the asphalt; overlap hides hairline gaps.
 const loop = roads?.find(r => r.t === "service" && r.p.some(([x,z]) => Math.hypot(x+159.4,z-120.8)<.75)
   && r.p.some(([x,z]) => Math.hypot(x+143.7,z-126.1)<.75));
 const strip = loop ? PRPG.roadRibbon(loop.displayPath || loop.p, PRPG.roadWidth(loop.t), () => 0, 0) : [];
 const edges = [];
 for (let i=0; i<strip.length; i+=9) {
   const points=[];
   for (let j=i;j<i+9;j+=3) {
     const dx=strip[j]-wall.x, dz=strip[j+2]-wall.z;
     points.push([dx*cosine-dz*sine, dx*sine+dz*cosine]);
   }
   for (let j=0;j<3;j++) edges.push([points[j],points[(j+1)%3]]);
 }
 function edgeDepth(along) {
   let nearest = Infinity;
   for (const [a,b] of edges) {
     if ((a[0]>along)===(b[0]>along)) continue;
     const t=(along-a[0])/(b[0]-a[0]), out=a[1]+t*(b[1]-a[1]);
     if(out>0) nearest=Math.min(nearest,out);
   }
   return nearest<18 ? nearest+.3 : depth;
 }
 function corner(along, out, color) {
   out = .06 + (out-.06)*edgeDepth(along)/depth;
   const x = wall.x + along*cosine + out*sine;
   const z = wall.z - along*sine + out*cosine;
   position.push(x, ground(x,z)-floor+.06, z);
   colors.push(color.r,color.g,color.b);
 }
 function cuts(span, count, start) {
   const points = [start];
   for (let i=1; i<count; i++) {
     const center = start + span*i/count;
     points.push(center-.10, center+.10);
   }
   points.push(start+span);
   return points;
 }
 const xs = cuts(width,bays,-width/2), zs = cuts(depth,rows,.06);
 for (let x=0; x<xs.length-1; x++) {
   for (let z=0; z<zs.length-1; z++) {
     const color = x%2 || z%2 ? band : stone;
     const base = position.length/3;
     corner(xs[x],zs[z],color); corner(xs[x],zs[z+1],color);
     corner(xs[x+1],zs[z+1],color); corner(xs[x+1],zs[z],color);
     indices.push(base,base+1,base+2,base,base+2,base+3);
   }
 }
 const geo = new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(position,3));
 geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);
 geo.computeVertexNormals();
 const paving = new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));
 paving.name = "posco-arrival-paving";
 shell.add(paving);
};
