// Dimensions in metres. Seat counts describe the particular configuration used on campus.
// Loaded by the classic game scripts and imported by both world-server runtimes.
(function () {
  "use strict";
  const specs = {};
  function model(id, name, length, width, height, seats, mass, kind = "car") {
    specs[id] = Object.freeze({id, name, length, width, height, seats, mass, kind});
  }
  model("avante", "현대 아반떼", 4.71, 1.825, 1.42, 5, 1.31);
  model("tucson", "현대 디 올 뉴 투싼", 4.64, 1.865, 1.665, 5, 1.64);
  model("grandeur", "현대 그랜저", 5.035, 1.88, 1.46, 5, 1.71);
  model("ray", "기아 레이", 3.595, 1.595, 1.70, 4, 1.05);
  model("sorento", "기아 쏘렌토", 4.815, 1.90, 1.695, 6, 1.84);
  model("modely", "테슬라 모델 Y", 4.79, 1.92, 1.625, 5, 1.95);
  model("cybertruck", "테슬라 사이버트럭", 5.68, 2.20, 1.79, 5, 3.10);
  model("roadster", "테슬라 로드스터 2세대 Rocket", 4.55, 1.99, 1.16, 2, 1.90);
  model("bongo", "기아 봉고 III 탑차", 5.13, 1.75, 2.54, 3, 1.77);
  model("sonata", "현대 쏘나타 택시", 4.91, 1.86, 1.445, 5, 1.57);
  model("cybercab", "테슬라 사이버캡", 4.40, 1.9, 1.4, 2, 1.60);
  model("ioniq5police", "현대 아이오닉 5 순찰차", 4.635, 1.89, 1.605, 5, 2.02);
  model("shuttle", "교내 셔틀버스", 10, 2.50, 3.10, 21, 10.2);
  model("sl63", "메르세데스-AMG SL 63", 4.705, 1.915, 1.36, 2, 1.97);
  model("pcx", "혼다 PCX 125", 1.935, .74, 1.125, 2, .134, "moto");
  model("kickboard", "고속 전동 킥보드", 1.25, .57, 1.20, 1, .028, "moto");
  const everyday=["avante","tucson","grandeur","ray","sorento","modely","cybertruck"];
  function hash(n){
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return (n^(n>>>16))>>>0;
  }
  function trafficModels(hour){
    const roll=hash(hour);
    return [...everyday,roll%256===0?"roadster":everyday[roll%everyday.length],"bongo","sonata","cybercab",...everyday,"pcx","pcx"];
  }
  function parkedModel(x,z){
    const roll=hash(Math.imul(Math.round(Number(x.toFixed(1))*10),65537)^Math.round(Number(z.toFixed(1))*10));
    return everyday[roll%everyday.length];
  }
  globalThis.FleetSpawn=Object.freeze({trafficModels,parkedModel,rareSlot:everyday.length});
  globalThis.FleetSpecs = Object.freeze(specs);
})();
