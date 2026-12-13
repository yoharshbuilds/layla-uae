'use strict';
function updateSummary() {
  const p = call?.p, fields = p?.qualification || p?.unit || {};
  const rows = {
    Buyer: p?.contact.name || $('#buyer').value.trim() || 'Ahmed',
    Source: $('#leadSrc').value,
    Project: proj.project,
    Language: $('#lang').selectedOptions[0].textContent,
    Channel: {voice:'Call',chat:'Web chat',wa:'WhatsApp'}[channel],
    Status: p ? LABELS[p.outcome]?.[0] || p.outcome : 'Ready to start',
    ...fields
  };
  $('#summary').innerHTML = Object.entries(rows).map(([k,v]) => {
    const value = k === 'appointment' ? [v.type.replaceAll('_',' '),v.at,v.advisor].join(' · ') : k === 'recommended' ? v.project : k.endsWith('_aed') && typeof v === 'number' ? 'AED ' + fmt(v) : v;
    return '<div><dt>' + esc(k.replace('_aed','').replaceAll('_',' ').replace(/^./, c=>c.toUpperCase())) + '</dt><dd>' + esc(String(value).replaceAll('_',' ')) + '</dd></div>';
  }).join('');
  $('#download').disabled = !p || p.outcome === 'in_progress';
  document.querySelectorAll('[data-sample]').forEach(b => b.setAttribute('aria-pressed', String(proj.source === 'sample' && proj.project === SAMPLE_PROJECTS[b.dataset.sample].project)));
}
$('#download').onclick = () => {
  const transcript = call.p.timeline;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({...call.p,transcript},null,2)],{type:'application/json'}));
  a.download = call.p.call_id + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
$('#voiceOn').onchange = () => { if (!$('#voiceOn').checked) stopAudio(); };

if (!SR) $('#micBtn').title = 'Speech recognition unavailable. Use text or suggested replies.';
proj = structuredClone(SAMPLE_PROJECTS[0]);
restorePractice();
initExperience();
setInterval(renderRules,60000);

async function api(path, body, cancel, timeout=45000) {
  const deadline=AbortSignal.timeout(timeout);
  const response = await fetch('/api/'+path, {
    method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify(body), signal:cancel?AbortSignal.any([cancel,deadline]):deadline
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Start the local Node server to connect Ringg.');
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
$('#live').ontoggle = async () => {
  if (!$('#live').open || !$('#dial').hidden) return;
  try {
    const lines = await api('lines',{});
    $('#line').replaceChildren(...lines.map(l => new Option(l.number,l.id)));
    $('#connection').textContent = 'English test · Uses the configured Ringg first-contact agent and project.';
    $('#dial').hidden = false;
  } catch(e) { $('#connection').textContent = e.message; }
};
$('#dial').onsubmit = async e => {
  e.preventDefault();
  const button = $('#dial button'), result = $('#liveResult');
  if (!confirm('Call '+$('#phone').value+' now for an English '+$('#scenario').selectedOptions[0].textContent+' test for '+proj.project+'? This uses Ringg credits.')) return;
  button.disabled = true;
  result.hidden = false;
  result.textContent = 'Requesting test call…';
  let id;
  try {
    ({id} = await api('call',{line:$('#line').value,phone:$('#phone').value,name:$('#buyer').value.trim()||'Test Buyer',source:$('#leadSrc').value,scenario:$('#scenario').value,project:proj.project,listings:proj.listings.slice(0,12),plan:proj.plan,handover:proj.handover}));
    for (let i=0;i<120;i++) {
      if(i===0)result.textContent = 'Call '+id+' · Waiting for result…';
      await new Promise(resolve => setTimeout(resolve,5000));
      const data = await api('result',{id});
      result.textContent = [id,data.status,data.summary, data.context?.profile && JSON.stringify(data.context.profile,null,2),data.context?.appointment,...(data.context?.history||[]).slice(-6).map(h=>[h.channel,h.action,h.kind,h.status,h.note].filter(Boolean).join(' · ')),...data.turns.map(t=>t.bot?'Layla: '+t.bot:'You: '+t.user)].filter(Boolean).join('\n');
      if (!['registered','ongoing','retry'].includes(data.status)) return;
    }
    result.textContent += '\nCheck Ringg Logs for the final result.';
  } catch(err) { result.textContent = (id || '')+' '+err.message+' Check Ringg Logs before retrying.'; }
  finally { button.disabled = false; }
};
