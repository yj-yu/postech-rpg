// Driverless cars slow under the same rolling resistance on every client and the server.
// KAIST uses 3.6 km/h per world unit and Gwanak uses 1.2, so linear resistance is tripled.
(function(){
  "use strict";
  const rolling=8.7,drag=.055;
  const stopTime=v=>Math.log1p(Math.abs(v)*drag/rolling)/drag;
  function sample(v,seconds){
    const stop=stopTime(v),t=Math.max(0,Math.min(seconds,stop));
    const lost=(Math.abs(v)+rolling/drag)*-Math.expm1(-drag*t);
    return {distance:Math.sign(v)*(lost-rolling*t)/drag,
      speed:t>=stop?0:Math.sign(v)*(Math.abs(v)-lost)};
  }
  function duration(v,limit=Infinity){
    let low=0,high=stopTime(v);
    if(limit<=0)return 0;
    if(Math.abs(sample(v,high).distance)<=limit)return high;
    // Invert the stopping curve only when an obstacle shortens the path.
    for(let i=0;i<27;i++){
      const mid=(low+high)/2;
      if(Math.abs(sample(v,mid).distance)<limit)low=mid;else high=mid;
    }
    return low;
  }
  globalThis.FleetCoast=Object.freeze({sample,duration});
})();
