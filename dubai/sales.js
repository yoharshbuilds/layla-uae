'use strict';
// A deterministic practice counterpart to the Ringg sales instructions.
function replyWithoutLosingPlace(say,chips=call.lastChips){
  const question=call.prompt;
  agentTurn({say,next:call.state,chips});
  call.prompt=question;
  savePractice();
}
function salesReply(t){
  const q=call.p.qualification;
  const reply=(en,ar,chips)=>{replyWithoutLosingPlace(L(en,ar),chips);return true;};
  const person=L('Speak to an advisor','أبي أكلم مستشار');
  const visit=L('Schedule a visit','حجز زيارة');
  if(/^(stop|unsubscribe|quit)[.! ]*$|wrong number|remove me|not interested|do not contact|don.t contact|never call|no more calls|مو مهتم|مش مهتم|غير مهتم|رقم غلط|رقم خطأ|احذف رقمي/i.test(t)){
    crm('do_not_contact=true');
    agentTurn(finish('not_interested',L('Understood. I’ll stop here and flag this number for no further contact.','حاضر، بوقف التواصل وأسجل طلبك.')));
    return true;
  }
  if(/(?:who are you|are you (?:a |an )?(?:bot|human|ai|robot)|real person\?|من انت|من أنت|روبوت)/i.test(t))
    return reply('I’m Layla, the AI sales assistant for '+proj.developer+'. I can help with '+proj.project+' or pass your questions to an advisor.','أنا ليلى، مساعدة مبيعات بالذكاء الاصطناعي لمشروع '+proj.project+'. أقدر أساعدك أو أحوّلك لمستشار.',[person,L('Project details','تفاصيل المشروع')]);
  if(/(where|how).*(get|got|find|have).*(number|details|contact)|من وين.*رقم/i.test(t))
    return reply('The enquiry on file is from '+call.p.contact.source+' for '+proj.project+'. If that wasn’t you, I can stop contact.','الطلب المسجل عندنا من '+call.p.contact.source+' لمشروع '+proj.project+'. إذا الطلب مو لك نوقف التواصل.',[L('Wrong number','رقم غلط'),L('Go ahead','تفضل')]);
  if(RX.human.test(t)&&!/advisor fee|agent fee/i.test(t)){
    call.p.handoff={reason:t,context:{...q},source:call.p.contact.source,brochure:call.p.brochure?.status||'none'};
    agentTurn(escalate());return true;
  }
  if(call.state!=='callback' && RX.busy.test(t) && !/brochure|بروشور|visit|viewing|زيارة/i.test(t)){
    agentTurn({say:L('Of course. When would a callback suit you?','أكيد، متى يناسبك نتصل؟'),next:'callback',chips:[L('Tomorrow at 10am','بكرة الساعة 10'),L('Stop calling','لا تتصل')]});return true;
  }
  if(/already told|already shared|what.*(?:my budget|you remember)|تذكر ميزانيتي/i.test(t)){
    const known=[q.unit_type,call.f.budget&&aed(call.f.budget),q.finance].filter(Boolean);
    return reply(known.length?'I have '+known.join(', ')+'. Is anything different?':'I don’t have that detail yet. What should I use?',known.length?'عندي '+known.join('، ')+'. تغير شيء؟':'ما عندي المعلومة. ممكن توضح؟');
  }
  if(/just browsing|just looking|not ready|need to think|think about it|بس أشوف|بفكر/i.test(t))
    return reply('Take your time. Would a short project summary help you compare options?','خذ راحتك. تحب أرسل لك ملخص للمقارنة؟',[L('Project details','تفاصيل المشروع'),L('Not interested','مو مهتم')]);
  if(/guarantee|guaranteed|rental yield|return on|\broi\b|rental income|yield|عائد|مضمون|أرباح/i.test(t))
    return reply('I can’t guarantee a return. An advisor can compare recent rents and service charges for the layout you like. Would that help?','ما أقدر أضمن عائد. يقدر مستشار يقارن الإيجارات ورسوم الخدمات لنفس نوع الوحدة. يناسبك؟',[person,L('Project details','تفاصيل المشروع')]);
  if(RX.qVisa.test(t)||RX.qFees.test(t)||/down ?payment|deposit|حجز الوحدة|دفعة أولى/i.test(t))
    return reply(RX.qVisa.test(t)?'I can’t confirm visa eligibility. Please check with the immigration authority before deciding.':'I don’t have a verified breakdown for this unit. Would you like an advisor to check the full cost?',RX.qVisa.test(t)?'ما أقدر أؤكد أهلية الإقامة. تأكد من جهة الإقامة المختصة قبل القرار.':'ما عندي تفاصيل مؤكدة لتكلفة الوحدة. تحب يتأكد منها مستشار؟',[person,L('Payment plan','خطة الدفع')]);
  if(/discount|best deal|negotiable|last price|خصم|آخر سعر|اخر سعر/i.test(t))
    return reply('I don’t have an approved discount. What total price would work for you?','ما عندي خصم معتمد. كم السعر الإجمالي المناسب لك؟',[person,L('Under 1.5 million','مليون ونص')]);
  if(/too expensive|too high|out of (my )?budget|can.t afford|over (my )?budget|غالي|فوق ميزانيتي/i.test(t)){
    const limit=parseBudget(t)||call.f.budget;
    if(limit){q.budget_aed=call.f.budget=limit;}
    const lower=proj.listings.filter(l=>limit&&l.price<=limit).sort((a,b)=>a.price-b.price)[0];
    const en=lower?lower.name+' starts at '+aed(lower.price)+'. Would a different layout work?':limit?'I don’t see a listed option within that limit. Would you consider another project?':'What’s the most you want to spend?';
    return reply(en,lower?lower.name+' يبدأ من '+aedAr(lower.price)+'. يناسبك نوع آخر؟':limit?'ما عندي وحدة بالسعر هذا. يناسبك مشروع آخر؟':'كم الحد الأعلى لميزانيتك؟',[L('Studio','استوديو'),person]);
  }
  if(/floor ?plan|square feet|sq ?ft|availability|available units|how many left|amenities|parking|pool|school|مساحة|مواقف|مسبح|مخطط|متوفر/i.test(t)){
    crm('verify_project_detail');
    return reply('I don’t have verified information on that. I can flag it for an advisor or show the project brief.','هالمعلومة تحتاج تأكيد من المستشار. تحب أعرض لك البروشور؟',[L('Show brochure','أرسل البروشور'),person]);
  }
  if(/brochure|بروشور|كتيب|pdf/i.test(t))return false;
  if(RX.qPrice.test(t)||RX.qWhere.test(t)||RX.qHandover.test(t)||RX.qPlan.test(t)||/prices|details|تفاصيل|الدفع|كم سعر/i.test(t)){
    const n=parseUnit(t)??call.f.unit;
    const listing=proj.listings.filter(l=>n==null||(l.bedMin<=n&&n<=l.bedMax)).sort((a,b)=>a.price-b.price)[0];
    const answer=[];
    if(RX.qPrice.test(t)||/prices/i.test(t)){
      if(!listing)answer.push(L('That layout isn’t listed.','هذا النوع غير مدرج.'));
      else answer.push(L(listing.name+' starts at '+aed(listing.price)+'.'+(n!=null?' The exact unit price needs confirmation.':''),listing.name+' يبدأ من '+aedAr(listing.price)+'. سعر الوحدة يحتاج تأكيد.'));
    }
    if(RX.qPlan.test(t)||/الدفع/.test(t))answer.push(proj.plan?L('The listed plan is '+proj.plan+'.','خطة الدفع '+proj.plan+'.'):L('No payment plan is listed.','خطة الدفع غير مذكورة.'));
    if(RX.qHandover.test(t))answer.push(proj.handover?L('Expected handover is '+proj.handover+'.','التسليم المتوقع '+proj.handover+'.'):L('The handover date needs confirmation.','موعد التسليم يحتاج تأكيد.'));
    if(RX.qWhere.test(t))answer.push(proj.community?L('It’s in '+proj.community+'.','المشروع في '+proj.community+'.'):L('The location needs confirmation.','الموقع يحتاج تأكيد.'));
    const short=answer.join(' ')||L('I’ve put the project summary in WhatsApp.','أضفت تفاصيل المشروع في الواتساب.');
    const full=answer.length?answer.join('\n'):details().replaceAll(' · ','\n');
    if(channel!=='wa')whatsappNote(full);
    act('whatsapp_details_preview');
    replyWithoutLosingPlace(channel==='wa'?full:short,call.lastChips);return true;
  }
  if(/^(?:hello|hi|hey|مرحبا|هلا|السلام عليكم)[!. ]*$/i.test(t))
    return reply('Hi '+call.name+'! What would you like to know about '+proj.project+'?','هلا '+call.name+'، وش تحب تعرف عن '+proj.project+'؟',[L('Starting price?','كم السعر؟'),L('Payment plan?','خطة الدفع؟'),visit]);
  return false;
}
