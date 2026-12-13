'use strict';
let restoring=false;
const practiceKey='layla.firstContact.v1';
function savePractice(){
  if(restoring)return;
  try{
    if(!call)return sessionStorage.removeItem(practiceKey);
    sessionStorage.setItem(practiceKey,JSON.stringify({call,proj,channel}));
  }catch{}
}
function restorePractice(){
  let saved;
  try{saved=JSON.parse(sessionStorage.getItem(practiceKey));}catch{}
  if(!saved?.call?.p?.timeline)return renderProject(false);
  restoring=true;
  proj=saved.proj;
  renderProject(false);
  call=saved.call;
  call.busy=false;call.writing=false;
  call.listenNext=false;
  channel=saved.channel;

  $('#lang').value=call.lang;
  $('#replyInput').placeholder=call.lang==='ar'?'اكتب ردك…':'Type a reply…';
  $('#buyer').value=call.name;
  $('#leadSrc').value=call.p.contact.source;
  $('#transcript').replaceChildren();
  for(const event of call.p.timeline){
    if(event.kind)continue;
    channel=event.channel;
    bubble(event.speaker,event.text);
  }
  channel=saved.channel;
  restoring=false;
  if(call.state){
    for(const id of ['buyer','startBtn','leadSrc'])$('#'+id).disabled=true;
    for(const id of ['endBtn','sendBtn','replyInput'])$('#'+id).disabled=false;
    $('#micBtn').disabled=!SR;
    startClock();
    renderChips(call.lastChips);
  }
  renderPayload();
  refreshChannel();
}
function previewBrochure(){
  if(call.p.brochure)return false;
  const at=new Date().toISOString();
  call.p.brochure={project:proj.project,requested_via:channel,status:'simulated',at};
  call.p.timeline.push({kind:'brochure',channel:'wa',at,speaker:'agent',text:proj.project});
  act('whatsapp_brochure_preview');
  return true;
}
function nextQuestion(){
  const q=call.p.qualification;
  if(call.state==='time')return {say:L('May I ask a couple of questions?', 'ممكن أسألك سؤالين؟'),next:'time',chips:[L('Yes','نعم'),L('Call later','اتصل بعدين')]};
  if(!q.purpose)return Q.purpose();
  if(!q.unit_type)return Q.unit();
  if(!q.budget_aed)return Q.budget();
  if(!q.finance)return Q.finance();
  return recommend();
}
function handleLeadTurn(t){
  const q=call.p.qualification;
  const brochure=/\b(?:brochures?|broshure|prospectus|pdf|e-?brochure)\b|بروشور|كتيب|كتالوج/i.test(t);
  const negative=/\b(?:no|never|don.t|do not|not interested|stop|without|already have|already got|received|got it)\b|لا ترسل|ما أبغى|ما أبي|وصلني|ما ابي/i.test(t);
  if(brochure && negative){
    agentTurn({say:L("I won't send another copy. ","لن أرسل نسخة أخرى. ")+call.prompt,next:call.state,chips:call.lastChips});
    return true;
  }
  if(call.state==='whynot')return false;
  if(!brochure && visitRequest(t))return true;
  const unit=parseUnit(t), budget=parseBudget(t);
  const question=/\b(?:how much|price|cost|how many|what is|do you have)\b|كم سعر|بكم/i.test(t);
  const facts=[];
  if(!question && unit!==null){
    call.f.unit=unit;
    q.unit_type=unit===0?'studio':unit+'BR';
    facts.push(unitName(unit));
  }
  if(!question && budget && !/\d\s*(to|–|-)\s*\d/i.test(t)){
    q.budget_aed=call.f.budget=budget;
    facts.push(aed(budget));
  }
  if(!question && (RX.invest.test(t)||RX.live.test(t))){
    q.purpose=RX.invest.test(t)?'investment':'end_user';
    facts.push(q.purpose==='investment'?L('investment','استثمار'):L('personal use','للسكن'));
  }
  if(!question && (RX.cash.test(t)||RX.mortgage.test(t))){
    q.finance=RX.cash.test(t)?'cash':'mortgage';
    facts.push(q.finance==='cash'?L('cash','كاش'):L('mortgage','تمويل'));
  }
  if(!brochure && !facts.length)return false;
  if(call.state==='time' && facts.length){call.state='purpose';crm('status=contacted');}
  if(facts.length && (unit!==null||budget)){
    delete q.recommended; delete q.budget_fit; delete call.f.pick;
    if(q.finance && q.purpose && q.unit_type && q.budget_aed)recommend();
  }
  const fresh=brochure && previewBrochure();
  if(brochure && (RX.busy.test(t)||/just send|بس أرسل|فقط/i.test(t))){
    replyWithoutLosingPlace(L('The brochure is in your WhatsApp preview. Take a look when it suits you.','البروشور موجود في معاينة الواتساب. خذ وقتك.'));
    switchChannel('wa');return true;
  }
  const intro=brochure?(fresh?L('The brochure is in your WhatsApp preview. ','البروشور في معاينة الواتساب. '):L('The brochure is already in WhatsApp. ','البروشور موجود في الواتساب. ')):'';
  const ack=facts.length && channel==='wa'?L('Got it — ','تمام، ')+facts.join(' · ')+'. ':'';
  const resume=['slot','callback'].includes(call.state)&&!facts.length;
  const r=call.state==='followup'?{say:L('Anything else I can help with?','كيف أقدر أساعدك؟'),next:'followup',chips:followups()}:resume?{say:call.prompt,next:call.state,chips:call.lastChips}:nextQuestion();
  call.misses=0;
  agentTurn({...r,say:intro+ack+r.say});
  call.prompt=r.say;
  savePractice();
  return true;
}
function renderInbox(){
  $('#shortcuts').hidden=!call?.state||['slot','followup','confirmCancel','whynot'].includes(call.state);
  const feed=$('#waFeed');
  const items=call?.p.timeline?.filter(e=>e.channel==='wa')||[];
  feed.innerHTML=items.map(e=>e.kind==='brochure'
    ? '<button class="document"><span>▤</span><b>'+esc(e.text)+'<small>Project brochure · Open preview ↗</small></b></button>'
    : '<p dir="auto" class="'+(e.speaker==='user'?'buyerText':'')+'">'+esc(e.text)+'</p>').join('') || '<p class="emptyWa">Ask Layla for a brochure during the call. A preview will appear here.</p>';
  const doc=feed.querySelector('button');
  if(doc)doc.onclick=()=>{
    $('#docBody').innerHTML='<img src="home.jpg" alt="Illustrative interior"><p>Illustrative project brief · '+esc(proj.developer)+'</p><h2>'+esc(proj.project)+'</h2><p>'+esc([proj.community,proj.plan,proj.handover].filter(Boolean).join(' · '))+'</p>'+proj.listings.map(l=>'<article><b>'+esc(l.name)+'</b><br>'+esc(l.beds||'')+' · From '+esc(aed(l.price))+'</article>').join('')+'<p>Starting prices only. Confirm availability and pricing with the developer.</p>';
    $('#brochure').showModal();
  };
  feed.scrollTop=feed.scrollHeight;
  $('#syncStatus').textContent=call?.state?'Synced · Demo':'Demo inbox';
  $('#waText').disabled=$('#waReply button').disabled=!call?.state;
}
$('#closeDoc').onclick=()=>$('#brochure').close();
$('#waReply').onsubmit=e=>{
  e.preventDefault();
  const t=$('#waText').value.trim();
  if(!call?.state||!t||call.busy)return;
  $('#waText').value='';
  const activeChannel=channel;
  channel='wa';
  if(call.p.channels.at(-1)!=='wa')call.p.channels.push('wa');
  userSays(t);
  channel=call.p.contact.preferred_channel==='wa'?'wa':activeChannel;
  if(call.state && call.p.channels.at(-1)!==channel)call.p.channels.push(channel);
  if(call.state && channel==='voice' && !call.busy){
    const session=call, turn=call.turn;
    const q=call.p.qualification;
    const budget=parseBudget(t);
    const line=budget && q.budget_aed===budget
      ? L('I’ll keep your search within '+aed(budget)+'.','بنلتزم بميزانيتك، '+aedAr(budget)+'.')
      : L('I saw your WhatsApp message.','وصلتني رسالتك على الواتساب.');
    bubble('agent',line);
    const resume=()=>{if(call===session && call.turn===turn && channel==='voice' && call.state && call.listenNext && !recActive)listen();};
    if($('#voiceOn').checked)narrate(line,call.lang).then(resume);else resume();
  }
  renderPayload();refreshChannel();
};
$('#clearLead').onclick=()=>{
  resetCall();$('#buyer').value='';$('#waText').value='';$('#replyInput').value='';
  refreshChannel();
};
$('#buyer').oninput=()=>updateSummary();

function whatsappNote(text){
  call.p.timeline.push({channel:'wa',speaker:'agent',kind:'note',text,at:new Date().toISOString()});
}
function details(){
  const q=call.p.qualification;
  const pick=q.recommended;
  return [
    pick?.project||proj.project,proj.community,
    L('From ','ابتداءً من ')+aed(pick?.from_aed||fromPrice()),
    proj.plan && L('Payment plan ','خطة الدفع ')+proj.plan,
    proj.handover && L('Handover ','التسليم ')+proj.handover,
    q.unit_type,q.budget_aed&&typeof q.budget_aed==='number'&&L('Your budget ','ميزانيتك ')+aed(q.budget_aed),
    L('Starting prices only. Exact unit pricing needs confirmation.','السعر المبدئي فقط. يرجى تأكيد سعر الوحدة.')
  ].filter(Boolean).join(' · ');
}
function slotLabel(at){
  return new Intl.DateTimeFormat(call.lang==='ar'?'ar-AE':'en-GB',{timeZone:'Asia/Dubai',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(at))+' GST';
}
async function scheduling(action, at){
  const active=call, medium=channel;
  const respond=r=>agentTurn(r,medium);
  if(call.busy)return;
  call.busy=true;
  $('#sendBtn').disabled=$('#waReply button').disabled=true;
  const id=call.p.call_id;
  try{
    const result=await api('practice',{action,at,project:proj.project,channel:medium,id,confirmed:action!=='read',replace:!!call.p.qualification.appointment});
    if(active!==call||!call.state)return;
    const q=call.p.qualification;
    if(action==='read'){
      call.slots=result.slots;
      if(!call.slots.length)return respond({say:L('No open slots this week. Shall an advisor call you?','لا توجد مواعيد متاحة هذا الأسبوع. تحب يتصل مستشار؟'),next:'callback',chips:[]});
      const chips=call.slots.slice(0,4).map(slotLabel);
      const say=L('Choose a viewing time in Dubai: ','اختر موعداً بتوقيت دبي: ')+chips.slice(0,2).join(' / ');
      if(medium!=='wa')whatsappNote(say);
      return respond({say,next:'slot',chips});
    }
    let say;
    if(action==='cancel'){
      delete q.appointment; delete call.booked; delete call.p.lead_score;
      call.p.outcome='in_progress';
      act('viewing_cancelled');
      say=L('Your viewing has been cancelled.','تم إلغاء الموعد.');
    }else{
      const where=call.f.mode==='video'?L('Video walkthrough','جولة فيديو'):L('Sales gallery visit','زيارة المعرض');
      q.appointment={type:call.f.mode,at:slotLabel(result.appointment),advisor:ADVISOR_SAY[call.lang]};
      call.booked=result.appointment;
      call.p.lead_score='hot';
      call.p.outcome='appointment_booked';
      act('demo_viewing_booked');
      say=L('Viewing confirmed','تم تأكيد الموعد')+' · '+proj.project+' · '+where+' · '+q.appointment.at+' · '+q.appointment.advisor;
    }
    if(medium!=='wa')whatsappNote(say);
    act('whatsapp_viewing_update_preview');
    respond({say,next:'followup',chips:followups()});
  }catch{
    if(active===call && call.state)respond({say:L('I couldn’t confirm that change. Check available times again.','تعذر تأكيد التغيير. تحقق من المواعيد مرة أخرى.'),next:'followup',chips:followups()});
  }finally{
    active.busy=false;
    if(call===active && call.state){
      $('#sendBtn').disabled=$('#waReply button').disabled=false;
      savePractice();
    }
  }
}
function followups(){
  return [L('Project details','تفاصيل المشروع'),...(call.p.qualification.appointment?[L('Reschedule visit','تغيير الموعد'),L('Cancel visit','إلغاء الموعد')]:[L('Schedule a visit','حجز زيارة')])];
}
function visitRequest(t){
  const q=call.p.qualification;
  if(call.state==='confirmCancel'){
    if(RX.yes.test(t))scheduling('cancel',call.booked);
    else agentTurn({say:L('I’ve kept your appointment.','أبقينا موعدك.'),next:'followup',chips:followups()});
    return true;
  }
  if(q.appointment && /cancel|إلغاء|الغاء/i.test(t)){
    agentTurn({say:L('Cancel your viewing on ','إلغاء موعد ')+q.appointment.at+'?',next:'confirmCancel',chips:[L('Yes','نعم'),L('No','لا')]});
    return true;
  }
  if(/\b(?:schedule|book|arrange|reschedule|change|cancel)\b.*\b(?:visit|appointment|viewing|tour|meeting)\b|\breschedule\b|حجز زيارة|تغيير الموعد|احجز|حجز موعد/i.test(t) && !/don't|do not|cancel|no thanks/i.test(t)){
    call.f.mode=RX.video.test(t)?'video':call.f.mode||'gallery';
    scheduling('read');return true;
  }
  if(call.state==='slot'){
    const exact=call.slots?.find(at=>slotLabel(at)===t);
    const s=parseSlot(t);
    const match=exact || (s && s.hour!==null && !/\b(?:am|pm)\b/i.test(t.replace(/11\s*am|4\s*pm/ig,'')) && call.slots?.find(at=>{
      const date=new Date(at);
      const day=new Date(date.getTime()+14400000).getUTCDay();
      return (s.day!==null?day===s.day:s.tomorrow&&at.slice(0,10)===new Date(Date.now()+100800000).toISOString().slice(0,10)) && (s.hour===4?16:s.hour)===date.getUTCHours()+4 && s.min==='00';
    }));
    if(match){scheduling('book',match);return true;}
    if(s && !parseBudget(t) && parseUnit(t)===null){
      agentTurn({say:L('Please choose an available time below.','اختر موعداً متاحاً أدناه.'),next:'slot',chips:call.slots.slice(0,4).map(slotLabel)});return true;
    }
  }
  if((call.state==='visit' && !RX.no.test(t) && (RX.yes.test(t)||RX.video.test(t)||RX.gallery.test(t))) || /^(?:video call|visit the gallery|مكالمة فيديو|زيارة المعرض)$/i.test(t)){
    call.f.mode=RX.video.test(t)?'video':'gallery';
    scheduling('read');return true;
  }
  return false;
}
document.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>userSays(b.dataset.ask==='visit'?L('Schedule a visit','حجز زيارة'):L('Project details','تفاصيل المشروع')));
