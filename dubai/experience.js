'use strict';
let channel='voice', config={}, audio, sequence=0, cancelPlay;
let speechRequest,replyRequest;
function stopAudio(){
  sequence++;
  speechRequest?.abort();
  synth?.cancel();
  audio?.pause();
  cancelPlay?.();
  cancelPlay=null;
}
async function narrate(text,lang){
  stopAudio();
  const id=sequence;
  const state=$('#modeHint');
  const voice=config.models?.[lang]?.voice;
  if(voice){
    speechRequest=new AbortController();
    try{
      const {sound}=await api('speech',{text:speakable(text,lang),lang},speechRequest.signal,2200);
      if(id!==sequence)return;
      audio=new Audio('data:audio/wav;base64,'+sound);
      state.textContent=voice+' · '+(lang==='ar'?'Arabic':'English');
      await new Promise((resolve,reject)=>{
        cancelPlay=resolve;
        audio.onended=resolve;audio.onerror=reject;
        audio.play().catch(reject);
      });
      return;
    }catch{if(id!==sequence)return;state.textContent='Using browser voice';}
  }
  if(!synth){state.textContent='Voice unavailable. Continue by text.';return;}
  const spoken=await browserSpeech(text,lang);
  if(id===sequence && !spoken)state.textContent='Voice unavailable. Continue by text.';
}
function refreshChannel(){
  updateSummary();
  const voice=channel==='voice';
  $('.call').dataset.mode=channel;
  document.querySelectorAll('[data-channel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.channel===channel)));
  $('.toggle').hidden=$('#micBtn').hidden=!voice;
  $('#startBtn').textContent=call?.state?(voice?'On call':'Chat active'):(voice?(call?'Call again':'Start call'):(call?'New chat':'Start chat'));
  const empty=$('.transcript .empty');
  if(empty)empty.textContent=voice?'Start a call to hear Layla introduce the project.':'Ask Layla about '+proj.project+'.';
  $('#modeHint').textContent=voice?'Speak, type or choose a reply.':'Layla remembers your answers across channels.';
  renderInbox();
}
function switchChannel(next){
  stopAudio();
  if(call)call.listenNext=false;
  stopListening();
  channel=next;
  if(call?.state && call.p.channels.at(-1)!==channel){
    call.p.channels.push(channel);
    renderPayload();
    if(channel==='voice'){
      const last=[...document.querySelectorAll('.msg.agent')].at(-1);
      if(last && $('#voiceOn').checked)narrate(last.lastChild.textContent,call.lang);
    }
  }
  refreshChannel();
}
function motion(){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const photos=[...document.querySelectorAll('.depth')];
  let frame;
  function paint(){
    frame=null;
    for(const img of photos){
      const r=img.parentElement.getBoundingClientRect();
      if(r.bottom<0||r.top>innerHeight)continue;
      const fraction=(innerHeight/2-r.top-r.height/2)/(innerHeight+r.height);
      img.style.transform='translate3d(0,'+(fraction*r.height*.21)+'px,0) scale(1.015)';
    }
  }
  function queue(){if(!frame && !reduced.matches)frame=requestAnimationFrame(paint);}
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);queue();
}
async function launchWeb(){
  const btn=$('#connectWeb'),status=$('#webStatus');
  if(!config.widget){status.textContent='No web agent connected. Use Web chat above for guided practice.';return;}
  btn.disabled=true;
  try{
    if(!window.loadAgent){
      const cdn='https://cdn.jsdelivr.net/npm/@desivocal/agents-cdn@1.0.21/dist/';
      const link=document.createElement('link');link.rel='stylesheet';link.href=cdn+'style.css';document.head.append(link);
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=cdn+'dv-agent.umd.js';
        script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
    }
    window.loadAgent({agentId:config.widget.id,authorization:'Bearer '+config.widget.publicKey,defaultTab:'text',hideTabSelector:false,variables:{project:proj.project,community:proj.community||'',starting_price:String(fromPrice()),unit_type:call?.p.qualification?.unit_type||''}});
    status.textContent='Use the Ringg launcher to open voice or chat. Project at launch: '+proj.project+'.';
  }catch{btn.disabled=false;status.textContent='Widget failed to load. Check the domain and connection.';}
}
function initExperience(){
  motion();
  function showTime(){ $('#gst').textContent=dubaiHour().label+' GST'; }
  showTime();setInterval(showTime,60000);
  api('config',{}).then(data=>{config=data;renderModel();}).catch(()=>{});
  document.querySelectorAll('[data-channel]').forEach(b=>b.onclick=()=>switchChannel(b.dataset.channel));
  const openDemo=()=>{ $('#agent').open=true; };
  document.querySelectorAll('a[href="#agent"]').forEach(a=>a.addEventListener('click',openDemo));
  if(location.hash==='#agent'||call)openDemo();
  window.addEventListener('hashchange',()=>{if(location.hash==='#agent')openDemo();});
  $('#connectWeb').onclick=launchWeb;
  ['scenario','lang','leadSrc'].forEach(id=>$('#'+id).addEventListener('change',refreshChannel));
}
function renderModel(previous){
  const model=config.models?.[$('#lang').value]?.reply;
  $('#aiOption').hidden=!model;
  $('#modelName').textContent=(model==='gemini'?'Gemini':'Sarvam')+' replies';
  if(!model || config.models?.[previous]?.reply!==model)$('#useAI').checked=false;
}
$('#lang').addEventListener('change',()=>{if(!call?.state)renderModel();});

// A self-contained example. Never write walkthrough events to a buyer's record.
const walkthrough=[
  {
    events:[['chat','Ahmed · Website','I’m looking for a two-bedroom home in Dubai Marina. Could you call me?'],['phone','Layla · Call','Hi Ahmed, I’m Layla, the AI assistant for Marina Vista. Is now a good time to talk about two-bedroom homes?']],
    title:'The call starts with the enquiry.',
    copy:'Ahmed can go straight to his questions about Marina Vista.',
    status:'Enquiry received'
  },
  {
    events:[['phone','Ahmed · Call','Yes, it’s an investment. Can you WhatsApp me the brochure?'],['whatsapp','Layla · WhatsApp','Here’s the Marina Vista brochure.', 'Marina Vista · Project brochure']],
    title:'The brochure arrives during the call.',
    copy:'Ahmed can look at the layouts while Layla answers his questions.',
    status:'Brochure shared'
  },
  {
    events:[['whatsapp','Ahmed · WhatsApp','My limit is AED 2.5 million. I’ll need a mortgage.'],['phone','Layla · Same call','I see your budget. Daniel can check which two-bedroom homes fit. Would Saturday at 4 pm work for a visit?']],
    title:'What Ahmed types, Layla remembers.',
    copy:'Layla uses the budget from WhatsApp on the same phone call.',
    status:'Preferences updated'
  },
  {
    events:[['phone','Ahmed · Call','Saturday at 4 works. Please book it.'],['whatsapp','Layla · WhatsApp','You’re booked with Daniel. Reply here if you need to reschedule.', 'Saturday · 4 pm GST · Sales gallery']],
    title:'Daniel knows what to prepare.',
    copy:'He can check two-bedroom options within AED 2.5 million before Ahmed arrives.',
    status:'Viewing booked'
  }
];
let tourIndex=0;
function showStep(index){
  tourIndex=index;
  const step=walkthrough[index];
  document.querySelectorAll('[data-step]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  $('#tour').dataset.active=index;
  $('#events').innerHTML=step.events.map(([icon,who,text,attachment])=>
    '<article><img src="'+icon+'.svg" width="31" alt=""><div><b>'+who+'</b><p>'+text+'</p>'+(attachment?'<div class="attachment">'+(index===1?'<img src="dubai.jpg" alt="">':'<span>✓</span>')+attachment+'</div>':'')+'</div></article>').join('');
  const fields=[['Project','Marina Vista'],['Layout','2 bedrooms'],['Purpose',index>0?'Investment':'—'],['Budget',index>1?'AED 2.5M':'—'],['Finance',index>1?'Mortgage':'—']];
  if(index===3)fields.push(['Advisor','Daniel']);
  $('#traits').innerHTML='<small>'+step.status+'</small>'+fields.map(([name,value])=>'<div><span>'+name+'</span><b>'+value+'</b></div>').join('');
  $('#explain').innerHTML='<b>'+step.title+'</b><p>'+step.copy+'</p>';
  $('#advance').textContent=index===3?'Replay ↻':'Next step →';
}
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>showStep(+b.dataset.step));
$('#advance').onclick=()=>showStep((tourIndex+1)%walkthrough.length);
showStep(0);

const ribbon=$('.soundRibbon');
for(let i=0;i<100;i++){
  const bar=document.createElement('i');
  const x=i/99;
  const height=10+Math.sin(x*Math.PI)**2*(28+22*Math.sin(x*33)+14*Math.sin(x*71));
  bar.style.setProperty('--height',height+'%');
  bar.style.animationDelay=(-i*.064)+'s';
  ribbon.append(bar);
}
$('#pauseWave').onclick=()=>{
  const paused=$('.ringgEnd').classList.toggle('paused');
  const btn=$('#pauseWave');
  btn.textContent=paused?'▶':'Ⅱ';
  btn.title=paused?'Play footer animation':'Pause footer animation';
  btn.setAttribute('aria-label',btn.title);
};
