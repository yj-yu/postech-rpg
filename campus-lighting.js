/* Synthetic scenery and fixed KST lighting cycle. Not survey data or live weather. */
PRPG.campusLightState=function(epochMs){
 const minute=((Math.floor(epochMs/60000)+540)%1440+1440)%1440;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const daylight=Math.min(clamp((minute-330)/120),clamp((1170-minute)/120));
 return {daylight,night:1-daylight,minute};
};
PRPG.initCampusLighting=function(T,scene,hemi,sun,windowMaterial){
 const daySky=new T.Color(0xacc7cf),nightSky=new T.Color(0x24354e);
 const dayGround=new T.Color(0x536b58),nightGround=new T.Color(0x5d7191);
 const daySun=new T.Color(0xffe1ba),nightSun=new T.Color(0xa9c7ff);
 // Original lamp layout along the synthetic cross streets, not measured positions.
 const sites=[];
 for(const a of [-84,-56,-28,28,56,84])for(const side of [-5.5,5.5]){
   sites.push([side,a],[a,side]);
 }
 const instances=(geometry,material,y)=>{
   const m=new T.InstancedMesh(geometry,material,sites.length),dummy=new T.Object3D();
   sites.forEach(([x,z],i)=>{dummy.position.set(x,y,z);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)});
   m.instanceMatrix.needsUpdate=true;scene.add(m);return m;
 };
 instances(new T.CylinderGeometry(.09,.15,3.8,6),new T.MeshStandardMaterial({color:0x46545a}),2.1);
 const bulbs=new T.MeshStandardMaterial({color:0xffdf9a,emissive:0xffc174,emissiveIntensity:0});
 instances(new T.BoxGeometry(.7,.24,.7),bulbs,4.08);
 const pools=new T.MeshBasicMaterial({color:0xffd49a,transparent:true,opacity:0,depthWrite:false});
 const poolGeo=new T.CircleGeometry(3.1,20);poolGeo.rotateX(-Math.PI/2);
 const poolMesh=instances(poolGeo,pools,.265);
 // Only two local lamps cast actual light, independent of the total lamp count.
 const local=Array.from({length:2},()=>{const l=new T.PointLight(0xffce91,0,15,2);scene.add(l);return l});
 const starsGeo=new T.BufferGeometry(),xyz=[];
 for(let i=0;i<180;i++){const a=i*2.39996323,y=.16+.83*((i*73%181)/181),r=Math.sqrt(1-y*y);xyz.push(Math.cos(a)*r*180,y*180,Math.sin(a)*r*180)}
 starsGeo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
 const starsMat=new T.PointsMaterial({color:0xe3efff,size:.6,transparent:true,opacity:0,depthWrite:false,fog:false});
 const stars=new T.Points(starsGeo,starsMat);scene.add(stars);
 let lastMinute=-1,lastNight=0,elapsed=Infinity;
 return function update(position,dt=0,now=Date.now()){
   const state=PRPG.campusLightState(now);
   if(state.minute!==lastMinute){
     lastMinute=state.minute;const d=state.daylight,n=state.night;lastNight=n;
     scene.background.copy(nightSky).lerp(daySky,d);scene.fog.color.copy(scene.background);
     hemi.groundColor.copy(nightGround).lerp(dayGround,d);
     hemi.intensity=.85+1.15*d;sun.intensity=.32+1.68*d;sun.color.copy(nightSun).lerp(daySun,d);
     bulbs.emissiveIntensity=2.2*n;poolMesh.visible=n>.01;pools.opacity=.15*n;
     stars.visible=n>.6;starsMat.opacity=Math.max(0,(n-.6)/.4)*.85;
     if(windowMaterial){windowMaterial.emissive.setHex(0xffce92);windowMaterial.emissiveIntensity=.7*n;}
     elapsed=Infinity;
   }
   elapsed+=dt;if(elapsed<.25)return;elapsed=0;
   const nearest=sites.map(([x,z])=>({x,z,d:(position.x-x)**2+(position.z-z)**2})).sort((a,b)=>a.d-b.d);
   local.forEach((l,i)=>{const a=nearest[i];l.position.set(a.x,3.8,a.z);l.intensity=lastNight*42;});
 };
};
