// Only the authenticated Ringg tool can reach this adapter. Practice never calls it.
export async function messageBuyer(brain,b,env,request){
  const current=brain.run({...b,action:'read'});
  if(current.error||current.stopped)return {error:current.error||'Contact suppressed'};
  const {listing,project,appointment}=current;
  const payload={
    brochure:listing.brochure_url,
    details:listing.details,
    confirmation:appointment && new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeStyle:'short',timeZone:'Asia/Dubai'}).format(new Date(appointment))+' GST · '+(current.profile.mode||'Sales gallery')+' · '+(listing.location||project)
  };
  const template=env['WA_'+String(b.kind).toUpperCase()+'_TEMPLATE'];
  const value=payload[b.kind];
  if(!template||!value||!env.WA_TOKEN||!/^\d+$/.test(env.WA_PHONE_ID))return {error:'Missing approved template, sender or project information'};
  if(b.kind==='brochure'&&!/^https:\/\//.test(value))return {error:'Missing HTTPS brochure'};
  const claim={...b,action:'claim',at:appointment};
  const outcome=brain.run(claim);
  if(outcome.error||!outcome.send)return {...outcome,notification:'not_sent'};
  let status='unknown',note='Check provider before retrying';
  try{
    const r=await request('https://graph.facebook.com/'+(env.WA_GRAPH_VERSION||'v27.0')+'/'+env.WA_PHONE_ID+'/messages',{
      method:'POST',headers:{Authorization:'Bearer '+env.WA_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify({messaging_product:'whatsapp',to:String(b.phone).replace(/\D/g,''),type:'template',
        template:{name:template,language:{code:env.WA_LANGUAGE||'en'},components:[{type:'body',
          parameters:[project,value].map(text=>({type:'text',text:String(text).replace(/\s+/g,' ')}))}]}}),
      signal:AbortSignal.timeout(7000),redirect:'error'
    });
    const data=await r.json();
    if(r.ok && data.messages?.[0]?.id){status='accepted';note=data.messages[0].id;}
    else if(r.status>=400 && r.status<500){status='failed';note='Provider rejected request';}
  }catch{}
  const result=brain.run({...claim,action:'receipt',status,note});
  return {...result,notification:status};
}
