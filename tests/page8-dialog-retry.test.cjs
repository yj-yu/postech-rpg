const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../research-games.js'),'utf8');
class El {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.events={};this.attrs={};this.open=false;}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.events[k]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;this.events.close?.();}
 focus(){this.focused=true;}
 click(){this.onclick?.();}
}
const data=new Map(), aside=new El('aside'), body=new El('body'), message=new El('p');
const w={avatar:{visible:true},activeVehicle:null}, PRPG={keys:{clear(){}}};
const document={createElement:t=>new El(t),querySelector:()=>aside,getElementById:()=>message,body};
vm.runInNewContext(code,{PRPG,document,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
let made=0, current;const create=PRPG.makePage8Game;
PRPG.makePage8Game=(...args)=>{made++;current=create(...args);return current;};
PRPG.initPage8Game(w);
const opener=aside.children[0], dialog=body.children[0], root=dialog.children[3];
const all=e=>[e,...e.children.flatMap(all)], find=t=>all(root).find(e=>e.textContent===t);
const key='postech.research.page8.best.v1';
opener.click();const staleStart=find('투고 준비 시작');dialog.close();opener.click();
staleStart.click();assert.equal(made,0,'detached menu must not start a new game');
find('투고 준비 시작').click();assert.equal(made,1);
function complete(){
 for(let i=0;i<3;i++){
  // Use actual rule engine and dialog controls. Select legal cuts with best obtainable score.
  const st=current.state;let bestScore=-1,bestMask=0;
  for(let mask=0;mask<128;mask++){
   let p=st.start,cost=0,cheat=false;
   st.opts.forEach((o,j)=>{if(mask&(1<<j)){p-=o.p;cost+=o.cost;cheat ||= o.cheat;}});
   if(cheat||p>8.0001)continue;
   const score=Math.max(0,Math.round(100-cost*1.5-(8-p)*40));
   if(score>bestScore){bestMask=mask;bestScore=score;}
  }
  assert.ok(bestScore>=0);
  const choices=all(root).filter(e=>e.tag==='button'&&e.attrs['aria-pressed']!==undefined);
  assert.equal(choices.length,7);
  choices.forEach((b,j)=>{if(bestMask&(1<<j))b.click();});
  const submit=find('제출!');submit.click();const score=st.score;
  submit.click();assert.equal(st.score,score);
  const next=find(i===2?'최종 결과':'다음 논문');assert.ok(next.focused);next.click();
  const round=current.state.round;next.click();assert.equal(current.state.round,round);
 }
 assert.ok(current.state.over);assert.ok(Number(data.get(key))>=current.state.score);
}
complete();
const retry=find('다시 도전'), staleMenu=find('연습 메뉴');
assert.ok(retry.focused);
const saved=data.get(key);
retry.click();assert.equal(made,2);const playing=current;
staleMenu.click();assert.equal(current,playing);assert.ok(find('제출!'),'old result menu must not interrupt retry');
staleStart.click();retry.click();assert.equal(made,2);assert.equal(data.get(key),saved);
data.set(key,'300');complete();assert.equal(data.get(key),'300');
retry.click();assert.equal(made,2,'old result retry cannot start from a later result');
const newRetry=find('다시 도전');dialog.close();opener.click();newRetry.click();assert.equal(made,2);
dialog.close();w.activeVehicle={};opener.click();assert.equal(dialog.open,false);assert.match(message.textContent,/차량/);
assert.deepEqual([...data.keys()],[key]);
console.log('Page8 dialog: full rounds, stale controls, retry focus, existing best record and vehicle guard passed');
