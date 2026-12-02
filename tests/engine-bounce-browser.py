"""Real Chromium render-hook regression, with renderer/terrain test doubles."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    page=browser.new_page()
    page.set_content('<canvas></canvas>')
    page.evaluate('window.PRPG={}')
    page.add_script_tag(path=ROOT/'vehicles.js')
    result=page.evaluate('''()=>{
      const car={position:{x:2,y:1,z:3},rotation:{x:.1,y:Math.PI,z:.2},updateWorldMatrix(){}};
      const snapshot=()=>[car.position.x,car.position.y,car.position.z,car.rotation.x,car.rotation.z];
      const base=snapshot(),same=a=>JSON.stringify(a)===JSON.stringify(base),camera={},other={};
      let fail=false;
      const w={camera,renderer:{render(){if(fail)throw Error('render failure');return snapshot()}}};
      const b=PRPG.vehicleBounce(w),check=(v,msg)=>{if(!v)throw Error(msg)};
      b.bumpBody(car,Math.PI,0,5.4);b.stepBounce(.02);
      check(same(w.renderer.render(null,camera)),'threshold');
      b.bumpBody(car,Math.PI,0,12);b.stepBounce(.02);
      const forward=w.renderer.render(null,camera);
      check(forward[1]>base[1]&&forward[3]>base[3],'forward pitch and lift');
      check(same(snapshot()),'restore after render');
      check(same(w.renderer.render(null,other)),'other camera');
      fail=true;try{w.renderer.render(null,camera)}catch(e){check(e.message==='render failure','exception')}
      fail=false;check(same(snapshot()),'restore after exception');
      for(let i=0;i<100;i++)b.stepBounce(.02);
      check(same(w.renderer.render(null,camera)),'settle');
      b.bumpBody(car,Math.PI,0,-12);b.stepBounce(.02);
      const reverse=w.renderer.render(null,camera);
      check(reverse[1]>base[1]&&reverse[3]<base[3],'reverse pitch');
      check(same(snapshot()),'restore reverse');
      return {forward,reverse,base};
    }''')
    print(result)
    browser.close()
