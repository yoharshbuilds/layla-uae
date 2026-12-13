import {compose,providers,synthesize} from './providers.mjs';
import {messageBuyer} from './whatsapp.mjs';
import {createBrain} from './brain.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const files = new Set(['recall/inter.woff2',...['gdpr','hipaa','iso27001','soc2'].map(name=>'recall/badges/'+name+'.webp'),'recall/index.html','recall/app.js','recall/engine.js','recall/style.css','recall/sample.json','style.css','assets/icon.svg','dubai/index.html','dubai/app.js','dubai/lead.js','dubai/sales.js','dubai/studio.js','dubai/samples.js','dubai/dubai.css','dubai/dubai.jpg','dubai/home.jpg',...['phone','ringg','whatsapp','chrome','chat','logo'].map(icon=>'dubai/'+icon+'.svg'),'dubai/coast.jpg','dubai/experience.css','dubai/experience.js']);
const types = {woff2:'font/woff2',webp:'image/webp',json:'application/json',js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg'};
export function makeServer(key, request=fetch, env=process.env) {
  const calls = new Map();
  const projects=JSON.parse(env.LAYLA_PROJECTS||'{}');
  const brain=createBrain(env.LAYLA_DB||':memory:',env.LAYLA_TOOL_SECRET||'practice-only',projects);
  let last = 0;
  async function ringg(path, body) {
    const res = await request('https://prod-api.ringg.ai/ca/api/v0/'+path, {
      method:body?'POST':'GET',headers:{'X-API-KEY':key,'Content-Type':'application/json'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(12000),redirect:'error'
    });
    if(!res.ok)throw Error('Ringg request failed ('+res.status+'). Check workspace configuration.');
    const data = await res.json();
    if (!res.ok || data.success===false || data.status==='error') throw Error('Ringg request failed ('+res.status+'). Check workspace permissions, balance and number availability.');
    return data;
  }
  const server=createServer(async (req,res)=>{
    const send = (status,value) => {
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(value));
    };
    res.setHeader('X-Frame-Options','DENY');
    const host = req.headers.host;
    if (!['localhost','127.0.0.1'].some(h=>host===h+':'+req.socket.localPort)) return send(403,{error:'Local access only'});
    const path = req.url.split('?')[0];
    if (req.method==='GET') {
      const name = path==='/recall/'?'recall/index.html':path==='/'?'dubai/index.html':path==='/dubai/'||path==='/dubai'?'dubai/index.html':path.slice(1);
      if (path==='/'||path==='/dubai'||path==='/recall') {res.writeHead(302,{Location:path==='/dubai'?'/dubai/':'/recall/'});return res.end();}
      if (!files.has(name)) return send(404,{error:'Missing file'});
      try {
        const content = await readFile(new URL(name,import.meta.url));
        res.writeHead(200,{'Content-Type':types[name.split('.').pop()]});
        return res.end(content);
      } catch {return send(404,{error:'Missing asset'});}
    }
    const tool=path==='/tools/layla';
    if(tool && (!env.LAYLA_TOOL_SECRET || env.LAYLA_TOOL_SECRET.length<32 || req.headers.authorization!=='Bearer '+env.LAYLA_TOOL_SECRET))return send(403,{error:'Unauthorized'});
    if (req.method!=='POST'||(!tool && req.headers.origin!=='http://'+host)||req.headers['content-type']?.split(';')[0]!=='application/json') return send(403,{error:'Invalid origin'});
    try {
      let raw='';
      for await (const chunk of req) {raw+=chunk; if(raw.length>30000) return send(413,{error:'Project too large'});}
      const b=JSON.parse(raw);
      const disconnected=new AbortController();
      res.once('close',()=>{if(!res.writableEnded)disconnected.abort();});
      const deadline=ms=>AbortSignal.any([disconnected.signal,AbortSignal.timeout(ms)]);
      if(tool || path==='/api/practice'){
        if(!tool && !['read','book','cancel'].includes(b.action))return send(400,{error:'Invalid practice action'});
        if(tool && ['claim','receipt'].includes(b.action))return send(400,{error:'Internal operation'});
        if(tool && b.action==='reply'){
          const context=brain.run({...b,action:'read'});
          if(context.error||context.stopped||typeof b.text!=='string'||!b.text.trim())return send(409,{error:'No active conversation'});
          const {profile,listing,history,appointment,slots,project}=context;
          const lang=/^(ar(?:-.*)?|arabic)$/i.test(b.lang||profile.language)?'ar':'en';
          const reply=await compose({profile,listing,project,appointment,slots,history:history.slice(-16).map(({channel,note,patch,action,status,kind})=>({channel,patch,action,status,kind,note:action==='receipt'?'':note})),channel:b.channel,lang,text:b.text},env,request,deadline(b.channel==='voice'?1800:4000)).catch(()=>({
            provider:'fallback',text:lang==='ar'?'ما أقدر أتأكد الآن. تحب أطلب مساعدة مستشار؟':'I can’t verify that right now. Would you like an advisor to check?'
          }));
          return send(200,reply);
        }
        if(tool && b.action==='message'){
          const result=await messageBuyer(brain,b,env,request);
          return send(result.error?409:200,result);
        }
        const result=brain.run(b,!tool);
        if(tool && !result.error && b.action==='book' && b.requested===true){
          const receipt=await messageBuyer(brain,{...b,kind:'confirmation'},env,request);
          result.notification=receipt.notification||receipt.error;
        }
        return send(result.error?409:200,result);
      }
      if(path==='/api/config'){
        const number=(env.RINGG_WHATSAPP_NUMBER||'').replace(/^\+/,'');
        return send(200,{
          sarvam:Boolean(env.SARVAM_API_KEY),
          models:{en:providers(env,'en'),ar:providers(env,'ar')},
          whatsapp:/^[1-9]\d{7,14}$/.test(number)?number:'',
          widget:env.RINGG_WEB_AGENT_ID && env.RINGG_WEBCALL_PUBLIC_KEY ?
            {id:env.RINGG_WEB_AGENT_ID, publicKey:env.RINGG_WEBCALL_PUBLIC_KEY}:null
        });
      }
      if(path==='/api/reply'){
        if(!b.draft||!['voice','wa','chat'].includes(b.channel))return send(400,{error:'Missing draft or channel'});
        return send(200,await compose(b,env,request,deadline(b.channel==='voice'?1000:2350)));
      }
      if(path==='/api/speech'){
        if(typeof b.text!=='string'||!b.text.trim()||b.text.length>1000)return send(400,{error:'Invalid speech request'});
        const sound=await synthesize(b.text,b.lang||'en',env,request,deadline(2050));
        return sound?send(200,{sound}):send(502,{error:'Missing audio'});
      }
      if (!key) return send(503,{error:'Ringg is disconnected. Add RINGG_API_KEY to .env and restart. Browser practice is available.'});
      if (path==='/api/result' && calls.has(b.id)) {
        const {data}=await ringg('calling/call-details?id='+encodeURIComponent(b.id)+'&send_analysis=true');
        let turns=[];
        try {turns=JSON.parse(data.transcription_url||'[]');} catch {}
        return send(200,{context:brain.run({...calls.get(b.id),action:"read"}),status:data.call_status,summary:data.platform_analysis?.summary,turns:Array.isArray(turns)?turns:[]});
      }
      if (!['/api/lines','/api/call'].includes(path)) return send(404,{error:'Unknown request'});
      const lines=(await ringg('workspace/numbers')).workspace_numbers.filter(n=>!n.is_test_number && !n.is_spam).map(({id,number})=>({id,number}));
      if (!lines.length) return send(409,{error:'No eligible caller number. Connect an outbound number in Ringg.'});
      if (path==='/api/lines') return send(200,lines);
      if (!lines.some(l=>l.id===b.line)||!/^\+[1-9]\d{7,14}$/.test(b.phone)||b.scenario!=='lead'||!Array.isArray(b.listings)) return send(400,{error:'Check phone and project details.'});
      if (Date.now()-last<60000) return send(429,{error:'Wait a minute between test calls.'});
      if(!env.RINGG_LEAD_AGENT_ID||!env.LAYLA_TOOL_SECRET||env.LAYLA_TOOL_SECRET.length<32)return send(409,{error:'Connect a Ringg agent with the Layla tools first.'});
      const identity={project:b.project,phone:b.phone,channel:'voice'};
      const lead=brain.run({...identity,action:'update',source:b.source,name:b.name,note:'Requested test callback'});
      if(lead.error)return send(409,{error:lead.error});
      last=Date.now();
      const {data}=await ringg('calling/outbound/individual',{name:b.name||'Test Buyer',mobile_number:b.phone,agent_id:env.RINGG_LEAD_AGENT_ID,from_number_id:b.line,
        custom_args_values:{project:b.project,brochure_url:lead.listing.brochure_url,source:b.source||'website',callee_name:b.name||'Test Buyer'}});
      if (!data?.call_id) throw Error();
      calls.set(data.call_id,identity);
      return send(200,{id:data.call_id});
    } catch(e) {return send(502,{error:e.message.startsWith('Ringg request')?e.message:'Provider unavailable. Check your configuration.'});}
  });
  server.on("close",brain.close);
  return server;
}
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT||8787);
  makeServer(process.env.RINGG_API_KEY,fetch,{...process.env,LAYLA_DB:'.layla/context.sqlite'}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/recall/'));
}
