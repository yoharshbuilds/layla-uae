import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeServer} from './server.mjs';
import {once} from 'node:events';
async function setup(t,key) {
  const server=makeServer(key,async(url,options)=>{
    assert.equal(options.headers['X-API-KEY'],'mock');
    const path=new URL(url).pathname;
    if(path.endsWith('/numbers')) return Response.json({workspace_numbers:[{id:'line',number:'+12345678901'},{id:'test',is_test_number:true}]});

    if(path.endsWith('/individual')) {
      assert.equal(JSON.parse(options.body).agent_id,'agent');
      return Response.json({data:{call_id:'call'}});
    }
    if(path.endsWith('/call-details')) return Response.json({data:{call_status:'completed',transcription_url:'[{"bot":"Hello"}]'}});
    throw Error();
  },{RINGG_LEAD_AGENT_ID:'agent',LAYLA_TOOL_SECRET:'x'.repeat(32),LAYLA_PROJECTS:JSON.stringify({Marina:{brochure_url:'https://example.org/sample.pdf'}})});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  return (path,body,origin=base)=>fetch(base+path,body?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
}
test('local demo and credential isolation',async t=>{
  const api=await setup(t);
  assert.equal((await api('/dubai/')).status,200);
  assert.equal((await api('/.env')).status,404);
  assert.equal((await api('/api/lines',{})).status,503);
  assert.equal((await api('/api/lines',{},'https://example.org')).status,403);
});
test('mocked Ringg line, validation, configured agent, dial, cooldown and transcript',async t=>{
  const api=await setup(t,'mock');
  assert.equal((await (await api('/api/lines',{})).json()).length,1);
  const body={scenario:'lead',phone:'+12345678901',line:'line',project:'Marina',listings:[]};
  assert.equal((await api('/api/call',{...body,phone:'x'})).status,400);
  assert.deepEqual(await (await api('/api/call',body)).json(),{id:'call'});
  assert.equal((await api('/api/call',body)).status,429);
  const result=await (await api('/api/result',{id:'call'})).json();
  assert.equal(result.status,'completed');
  assert.deepEqual(result.turns,[{bot:'Hello'}]);
  assert.equal(result.context.project,'Marina');
});
test('Sarvam English speech, WhatsApp routing and public widget config',async t=>{
  const server=makeServer('workspace-secret',async(url,opt)=>{
    assert.equal(url,'https://api.sarvam.ai/text-to-speech');
    assert.equal(opt.headers['api-subscription-key'],'speech-secret');
    assert.equal(JSON.parse(opt.body).language_code,'en-IN');
    return Response.json({audios:['sample']});
  },{SARVAM_API_KEY:'speech-secret',RINGG_WHATSAPP_NUMBER:'+971500000000',RINGG_WEB_AGENT_ID:'web',RINGG_WEBCALL_PUBLIC_KEY:'public'});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const origin='http://127.0.0.1:'+server.address().port;
  const api=async(path,text)=>(await fetch(origin+'/api/'+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({text})})).json();
  assert.deepEqual(await api('config'),{sarvam:true,models:{en:{reply:'sarvam',voice:'sarvam'},ar:{reply:'sarvam',voice:''}},whatsapp:'971500000000',widget:{id:'web',publicKey:'public'}});
  assert.deepEqual(await api('speech','Hi'),{sound:'sample'});
});
import {createBrain} from './brain.mjs';
test('shared buyer facts, consent, duplicate guard, unknown send and suppression',t=>{
  const brain=createBrain(':memory:','test',{Marina:{}});
  t.after(brain.close);
  const run=(action,body={})=>brain.run({phone:'+971500000000',project:'Marina',channel:'voice',action,...body});
  run('update',{unit:'2BR'});
  run('update',{channel:'wa',budget:'2500000',phone:'971500000000'});
  assert.deepEqual(run('read').profile,{unit:'2BR',budget:'2500000'});
  assert.deepEqual(run('read',{phone:'+971500000001'}).profile,{});
  assert.ok(run('claim',{kind:'brochure'}).error);
  const claim={kind:'brochure',requested:true};
  assert.equal(run('claim',claim).send,true);
  assert.equal(run('claim',claim).send,false);
  run('receipt',{kind:'brochure',status:'unknown'});
  assert.equal(run('claim',claim).send,false);
  run('stop',{channel:'wa'});
  assert.ok(run('update').error);
});
test('one appointment per slot, explicit reschedule and cancellation',t=>{
  const brain=createBrain(':memory:','test',{Marina:{}});
  t.after(brain.close);
  const run=(action,body={})=>brain.run({phone:'+971500000000',project:'Marina',channel:'voice',action,confirmed:true,...body});
  const [at,next]=run('read').slots;
  assert.equal(run('book',{at}).appointment,at);
  assert.ok(run('book',{at,phone:'+971500000001'}).error);
  assert.ok(run('book',{at:next}).error);
  assert.equal(run('book',{at:next,replace:true,channel:'wa'}).appointment,next);
  assert.equal(run('read').appointment,next);
  assert.equal(run('cancel',{at:next}).appointment,null);
  assert.ok(run('read').slots.includes(next));
});
test('authenticated Ringg tool syncs an active conversation and dispatches templates once',async t=>{
  const secret='y'.repeat(32);
  const sent=[];
  const server=makeServer('',async(url,options)=>{
    sent.push(JSON.parse(options.body));
    return Response.json({messages:[{id:'mock-message'}]});
  },{LAYLA_TOOL_SECRET:secret,LAYLA_PROJECTS:JSON.stringify({Marina:{brochure_url:'https://example.org/file.pdf',details:'2BR',location:'Dubai'}}),WA_TOKEN:'token',WA_PHONE_ID:'123',WA_BROCHURE_TEMPLATE:'brochure',WA_DETAILS_TEMPLATE:'details',WA_CONFIRMATION_TEMPLATE:'confirmation'});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
  const send=async(body,key=secret)=>(await fetch('http://127.0.0.1:'+server.address().port+'/tools/layla',{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({channel:'voice',project:'Marina',phone:'+971500000000',...body})})).json();
  assert.ok((await send({action:'read'},'wrong')).error);
  const request={action:'message',kind:'brochure',requested:true};
  assert.ok((await send({...request,requested:false})).error);
  await Promise.all([send(request),send(request)]);
  assert.equal(sent.length,1);
  assert.equal(sent[0].template.components[0].parameters[1].text,'https://example.org/file.pdf');
  await send({action:'update',budget:'2500000',channel:'wa'});
  const context=await send({action:'read'});
  assert.equal(context.profile.budget,'2500000');
  await send({action:'update',language:'Arabic'});
  const arabic=await send({action:'reply',channel:'wa',text:'كم السعر؟'});
  assert.equal(arabic.provider,'fallback');
  assert.match(arabic.text,/مستشار/);
  assert.match((await send({action:'reply',lang:'en',text:'Price?'})).text,/advisor/);
  await send({...request,kind:'details'});
  const booking=await send({action:'book',requested:true,at:context.slots[0],confirmed:true});
  assert.equal(booking.notification,'accepted');
  assert.deepEqual(sent.map(m=>m.template.name),['brochure','details','confirmation']);
  assert.equal((await send({action:'read',channel:'wa'})).appointment,context.slots[0]);
});
import {compose,synthesize} from './providers.mjs';
test('Sarvam receives both channels and sales coaching, speech receives words only',async()=>{
  const env={SARVAM_API_KEY:'test'};
  const history=[{channel:'voice',text:'2BR'},{channel:'wa',text:'2.5M'}];
  const input={channel:'voice',profile:{unit:'2BR'},history,draft:'What time works?'};
  const request=async(url,opt)=>{
    const body=JSON.parse(opt.body);
    if(url.endsWith('text-to-speech')){
      assert.equal(body.text,'When suits you?');
      assert.equal(body.history,undefined);assert.equal(body.messages,undefined);
      return Response.json({audios:['sound']});
    }
    assert.match(body.messages[0].content,/Gulf Arabic/);
    assert.deepEqual(JSON.parse(body.messages[1].content).history,history);
    return Response.json({choices:[{message:{content:'When suits you?'}}]});
  };
  const result=await compose(input,env,request);
  assert.equal(await synthesize(result.text,'en',env,request),'sound');
  await assert.rejects(compose({...input,draft:'Is AED 2M your limit?'},env,request),/Changed figures/);
});
test('Gemini answers WhatsApp using the current buyer context and voices Arabic',async()=>{
  const env={GEMINI_API_KEY:'test'};
  const request=async(url,opt)=>{
    const body=JSON.parse(opt.body);
    assert.equal(body.store,false);
    const voice=!!body.response_format;
    if(!voice)assert.equal(JSON.parse(body.input).profile.budget,2000000);
    else assert.equal(body.input[0].content[0].text,'هلا');
    return Response.json({steps:[{type:'model_output',content:[voice?{type:'audio',data:'sound'}:{type:'text',text:'هلا'}]}]});
  };
  const result=await compose({profile:{budget:2000000},lang:'ar',channel:'wa'},env,request);
  assert.equal(result.provider,'gemini');
  assert.equal(await synthesize(result.text,'ar',env,request),'sound');
});
test('equivalent Arabic numbers pass, changed figures fail',async()=>{
  const request=async()=>Response.json({choices:[{message:{content:'٢٫٥ مليون'}}]});
  const env={SARVAM_API_KEY:'mock'};
  assert.equal((await compose({lang:'ar',draft:'2.5 مليون'},env,request)).text,'٢٫٥ مليون');
  await assert.rejects(compose({lang:'ar',draft:'3.5 مليون'},env,request),/Changed figures/);
});
test('PCM speech includes a playable WAV header',async()=>{
  const request=async()=>Response.json({steps:[{type:'model_output',content:[{type:'audio',mime_type:'audio/pcm;rate=24000',data:'AAAAAA=='}]}]});
  const wav=Buffer.from(await synthesize('هلا','ar',{GEMINI_API_KEY:'mock'},request),'base64');
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt32LE(40),4);
});
