import {chromium} from 'playwright-core';
import {once} from 'node:events';
import {makeServer} from './server.mjs';
const server=makeServer('',fetch,{});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try {
  browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.route('https://**/*',route=>route.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/dubai/#agent');
  const results=await page.evaluate(async()=>{
    const timings={guided:[],calendar:[]};
    document.querySelector('#voiceOn').checked=false;
    for(let n=0;n<12;n++){
      startCall();
      for(const text of ['yes','investment','two bedrooms','send brochure','2.5m','cash','schedule a visit']){
        const start=performance.now();
        userSays(text);
        while(call.busy)await new Promise(r=>setTimeout(r,1));
        await new Promise(requestAnimationFrame);
        if(n>=2)timings[call.state==='slot'?'calendar':'guided'].push(performance.now()-start);
      }
      if(call.state!=='slot')throw Error('Unexpected flow');
      resetCall();
    }
    return timings;
  });
  for(const [name,list] of Object.entries(results)){
    list.sort((a,b)=>a-b);
    const pct=p=>list[Math.ceil(p*list.length)-1].toFixed(1);
    console.log(name,list.length,'samples; p50',pct(.5),'ms; p95',pct(.95),'ms');
  }
  console.log('Local typed input to next animation frame. No model, audio or external network.');
}finally{await browser?.close();server.close();}
