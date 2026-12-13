import {validate,matches,reasons,money,draft} from './engine.js';
const $=s=>document.querySelector(s),dialog=$('dialog'),panel=$('#panel');
function el(tag,text,cls){
  const n=document.createElement(tag);n.textContent=text??'';if(cls)n.className=cls;return n;
}
function button(label,action,cls){
  const n=el('button',label,cls);n.onclick=action;return n;
}
function show(...nodes){
  panel.replaceChildren(...nodes);
  const form=dialog.querySelector('form');
  form.querySelector('small')?.remove();
  form.prepend(panel.querySelector('small'));
  const title=panel.querySelector('h2');
  title.id='dialogTitle';
  dialog.setAttribute('aria-labelledby',title.id);
  if(!dialog.open)dialog.showModal();
  else dialog.querySelector('button').focus();
  panel.scrollTop=0;
}
const sample=validate(await (await fetch('sample.json')).json());
let data=sample,kind='deposit',values,shortlist=[];
function init(next){
  data=next;shortlist=[];kind='deposit';
  values={deposit:10,price:10,release:data.units.find(u=>!u.available)?.id};
  $('#source').textContent=data.project+'  /  '+(data===sample?'Sample':'Imported');
  $('#total').textContent=data.buyers.length+' buyer records · '+data.buyers.filter(b=>!b.consent).length+' excluded from outreach';
  const groups=Object.keys(reasons).map(k=>[k,data.buyers.filter(b=>b.reason===k)]).sort((a,b)=>b[1].length-a[1].length);
  $('#bars').replaceChildren(...groups.map(([k,rows])=>{
    const bar=button('',()=>show(el('small','Conversation evidence'),el('h2',reasons[k]),...rows.flatMap(b=>[el('h3',b.name+' · '+b.channel),el('blockquote',b.quote)])),'bar');
    const meter=el('i');meter.style.setProperty('--share',100*rows.length/data.buyers.length+'%');
    bar.append(el('span',reasons[k]+' ↗'),el('b',rows.length),meter);
    return bar;
  }));

  updateQueue();render();examplesForProject();
}
function updateQueue(){$('#queue').textContent='Shortlist · '+shortlist.length;}
function render(){
  for(const tab of document.querySelectorAll('[data-kind]')){
    tab.setAttribute('aria-pressed',tab.dataset.kind===kind);
    tab.onclick=()=>{kind=tab.dataset.kind;render();};
  }
  const box=$('#control'),label=el('label'),output=el('b');
  const input=el(kind==='release'?'select':'input');
  if(kind==='release'){
    label.append('Reopen a reserved unit');
    for(const u of data.units.filter(u=>!u.available))input.add(new Option(u.id+' · '+u.beds+' BR · '+u.view+' · '+money(u.price),u.id));
    if(!input.length){input.add(new Option('No reserved units',''));input.disabled=true;}
  }else{
    label.append(kind==='deposit'?'New down payment':'Discount on available units',output);
    input.type='range';input.min=kind==='price'?0:1;input.max=kind==='price'?30:50;
  }
  input.id='scenario';label.htmlFor=input.id;input.value=values[kind]??'';
  box.replaceChildren(label,input);
  input.oninput=()=>{
    const value=values[kind]=kind==='release'?input.value:+input.value;
    output.textContent=value+'%';
    if(kind!=='release')input.setAttribute('aria-valuetext',value+'%');
    const rows=matches(data,kind,value);
    const insight=$('#insight');
    insight.replaceChildren(el('b','What changes demand?'));
    const alternatives=kind==='release'?data.units.filter(u=>!u.available&&u.id!==value).map(u=>u.id):
      kind==='deposit'?Array.from({length:value-1},(_,i)=>value-i-1):Array.from({length:30-value},(_,i)=>value+i+1);
    let suggestion;
    for(const candidate of alternatives){
      const count=matches(data,kind,candidate).length;
      if(count>rows.length){
        const terms=kind==='deposit'?candidate+'% down':kind==='price'?candidate+'% off':'unit '+candidate;
        suggestion=button('Try '+terms+' for '+count+' matches →',()=>{values[kind]=candidate;render();});
        break;
      }
    }
    insight.append(el('p',suggestion?'The current scenario reaches '+rows.length+' eligible buyers.':'No other tested '+(kind==='release'?'unit':'setting here')+' reaches more eligible buyers.'));
    if(suggestion)insight.append(suggestion);
    $('#count').textContent=rows.length+(rows.length===1?' buyer matches':' buyers match');
    $('#results').replaceChildren(...rows.map(row=>{
      const {buyer:b,unit:u}=row;
      const item=button('',()=>review(row,kind,value),'row');
      const info=el('div');
      info.append(el('b',b.name),el('p',b.channel+' · '+b.date));
      const detail=el('div');detail.append(el('b','Unit '+u.id),el('p',money(u.price)));
      item.append(el('span',b.name.split(/\s+/).slice(0,2).map(w=>w[0]).join(''),'avatar'),info,detail,el('span','→'));
      return item;
    }));
    if(!rows.length)$('#results').append(el('p','No new fit. Try a different change or check the buyer requirements.'));
  };
  input.oninput();
}
function review(row,k,v){
  const {buyer:b,unit:u,old}=row;
  const change=k==='deposit'?old.deposit+'% → '+u.deposit+'% down':k==='price'?money(old.price)+' → '+money(u.price):'Reserved → available';
  const text=el('textarea');text.setAttribute('aria-label','Proposed message');
  text.oninput=()=>text.setCustomValidity('');
  const existing=shortlist.find(s=>s.row.buyer.id===b.id);
  text.value=existing&&existing.k===k&&existing.v===v?existing.message:draft(data.project,row,k);
  const save=button(existing?'Replace shortlisted draft':'Add to shortlist',()=>{
    if(!text.value.trim()){
      text.setCustomValidity('Enter a draft before shortlisting.');
      text.reportValidity();
      return;
    }
    shortlist=shortlist.filter(s=>s.row.buyer.id!==b.id);
    shortlist.push({row,k,v,message:text.value.trim()});updateQueue();dialog.close();
  },'primary');
  show(el('small',b.channel+' · '+b.date),el('h2',b.name),el('blockquote','“'+b.quote+'”'),
    el('p',b.beds+' BR · '+b.view+' view · Up to '+money(b.budget)+' · Max '+b.maxDeposit+'% down'),
    el('h3','Unit '+u.id+' · '+change),el('p',u.beds+' BR · '+u.view+' view · '+money(u.price)+' · '+u.deposit+'% down'),
    el('h3','Layla’s draft · '+b.channel),text,el('p','Simulation only. Verify the offer, availability and permission before contact.'),save);
}
$('#queue').onclick=()=>{
  show(el('small','Planning only'),el('h2','Shortlist'),el('p','One draft per buyer. Each keeps its own proposed terms. Export before reloading.'));
  for(const s of shortlist){
    const line=el('div',null,'entry');
    line.append(button(s.row.buyer.name+' · '+reasons[s.k]+' ↗',()=>review(s.row,s.k,s.v)),button('Remove',()=>{shortlist=shortlist.filter(i=>i!==s);updateQueue();$('#queue').click();}));
    panel.append(line);
  }
  if(shortlist.length)panel.append(button('Export drafts ↓',()=>{
    const plans=shortlist.map(({row,k,v,message})=>({simulation:true,project:data.project,buyerId:row.buyer.id,name:row.buyer.name,channel:row.buyer.channel,change:k,value:v,unit:row.unit,message}));
    const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(plans,null,2)],{type:'application/json'}));a.download='recall-drafts.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  },'primary'));
  else panel.append(el('p','Review a match to add your first draft.'));
};
$('#data').onclick=()=>{
  const template=el('a','Download sample JSON ↓');template.href='sample.json';template.download='recall-sample.json';
  const file=el('input'),error=el('p');file.type='file';file.accept='.json';file.setAttribute('aria-label','Load project JSON');error.role='alert';
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    try{
      if(f.size>5000000)throw Error('Choose a file under 5 MB.');
      const project=validate(JSON.parse(await f.text()));init(project);dialog.close();
    }catch(e){error.textContent=e instanceof SyntaxError?'Invalid JSON. Check the sample format.':e.message;}
  };
  show(el('small','Project data'),el('h2',data.project),el('p','Use a single project with structured buyer preferences, consent, quotes and inventory. Importing replaces this session and clears the shortlist. Data stays in this tab.'),template,file,error,button('Reset to sample',()=>{init(sample);dialog.close();}));
};
// Keep the example and the simulator on the same matching rules.
let examples=[],index=0;
function examplesForProject(){
  examples=[];
  for(const [k,v] of [['deposit',10],['price',10],...data.units.filter(u=>!u.available).map(u=>['release',u.id])]){
    const row=matches(data,k,v)[0];
    if(row)examples.push({row,k,v});
  }
  $('.stage').hidden=$('.switcher').hidden=!examples.length;
  $('.action a').onclick=null;
  if(examples.length)showExample(0);
}
function showExample(i){
  index=(i+examples.length)%examples.length;
  const {row,k,v}=examples[index],{buyer:b,unit:u,old}=row;
  $('#person').textContent=b.name;
  $('#when').textContent=b.channel+' · '+b.date;
  $('#via').src='/dubai/'+(b.channel==='Call'?'phone':'whatsapp')+'.svg';
  $('#quote').textContent=b.quote;
  $('#project').textContent=data.project;
  $('#scene').src='/dubai/'+({deposit:'home',release:'coast',price:'dubai'})[k]+'.jpg';
  $('#unit').textContent='Unit '+u.id+' · '+u.beds+' BR · '+u.view+' view';
  $('#terms').textContent=money(u.price)+' · '+u.deposit+'% down';
  $('#change').textContent=k==='deposit'?old.deposit+'% → '+v+'% down':k==='price'?v+'% price cut':'Unit '+u.id+' is back';
  $('#previewBuyer').onclick=()=>review(row,k,v);
  $('.action a').onclick=()=>{kind=k;values[k]=v;render();};
  $('#previewBuyer').setAttribute('aria-label','Review '+b.name+' · '+$('#change').textContent);
  $('#slide').textContent=reasons[k]+'  ·  '+(index+1)+' / '+examples.length;
  $('#prev').disabled=$('#next').disabled=examples.length<2;
  if(!reduced.matches)for(const node of [$('#quote'),$('.property'),$('#previewBuyer')])node.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:420,easing:'ease-out'});
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
$('#prev').onclick=()=>showExample(index-1);
$('#next').onclick=()=>showExample(index+1);
for(let i=0;i<42;i++){
  const n=el('span');n.style.height=4+Math.abs(Math.sin(i/3)*Math.cos(i*2))*22+'px';$('.wave').append(n);
}
for(const link of document.querySelectorAll('footer a[href^="https:"]')){
  link.target='_blank';
  link.rel='noopener noreferrer';
}
$('#cookies').onclick=()=>show(el('small','Independent Recall concept'),el('h2','Cookie settings'),
  el('p','Recall does not set analytics or advertising cookies. Project data and shortlisted drafts stay in this tab.'),
  el('p','Ringg AI manages cookie settings separately on its own website.'));
const sky=$('#sky');
let columns=[],timer,visible=false;
function drawWave(){
  const t=reduced.matches?0:performance.now()/1000;
  const peak=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  columns.forEach((column,i)=>{
    const x=i/columns.length;
    const h=Math.round(3.3+1.1*Math.sin(19*x+2*t)+1.2*Math.cos(33*x-1.8*t)
      +5*peak(x,.19+.06*Math.sin(t),.07)+8*peak(x,.57+.085*Math.sin(1.1*t),.05)
      +3*peak(x,.9+.05*Math.cos(t),.05)+.7*Math.sin(i*2.7+t*4));
    if(h===column.height)return;
    column.height=h;
    for(let j=0;j<15;j++)column.children[j].classList.toggle('lit',j<h);
  });
}
function resizeWave(){
  const n=Math.max(1,Math.floor(sky.clientWidth/28));
  if(n===columns.length)return;
  columns=Array.from({length:n},(_,i)=>{
    const column=el('div');
    for(let j=0;j<15;j++)column.append(el('span',null,((i*17+j*7+i*j*5)%13)<6?'round':''));
    return column;
  });
  sky.replaceChildren(...columns);
  drawWave();
}
function animateWave(){
  clearInterval(timer);
  drawWave();
  if(visible&&!document.hidden&&!reduced.matches)timer=setInterval(drawWave,110);
}
new ResizeObserver(resizeWave).observe(sky);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;animateWave();}).observe(sky);
document.addEventListener('visibilitychange',animateWave);
reduced.addEventListener('change',animateWave);
resizeWave();
let pending=false;
function paint(){
  pending=false;
  $('#progress').style.transform='scaleX('+scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)+')';
  if(!reduced.matches)$('.stage').style.setProperty('--shift',Math.min(22,scrollY*.04)+'px');
}
addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(paint);}},{passive:true});
paint();
init(sample);
