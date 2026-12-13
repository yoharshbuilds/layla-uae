export const reasons={deposit:'Down payment',price:'Asking price',release:'Unit unavailable'};
const validText=x=>typeof x==='string'&&x.trim()&&x.length<=600;
const positive=x=>Number.isSafeInteger(x)&&x>0;
export function validate(d){
  if(!validText(d?.project)||!Array.isArray(d.buyers)||!Array.isArray(d.units)||!d.units.length||d.units.length>100||!d.buyers.length||d.buyers.length>5000)throw Error('Expected one project, 1–100 units and 1–5,000 buyers.');
  for(const rows of [d.units,d.buyers]){
    if(rows.some(r=>!validText(r?.id)||!positive(r.beds)||!validText(r.view))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Check IDs, bedroom counts and views. IDs must be unique.');
  }
  if(d.units.some(u=>!positive(u.price)||!positive(u.deposit)||u.deposit>100||typeof u.available!=='boolean'))throw Error('Check prices, deposit percentages and availability.');
  if(d.buyers.some(b=>![b.name,b.quote,b.date].every(validText)||!positive(b.budget)||!positive(b.maxDeposit)||b.maxDeposit>100||!Object.hasOwn(reasons,b.reason)||!['Call','WhatsApp'].includes(b.channel)||typeof b.consent!=='boolean'))throw Error('Check buyer fields against the sample, including consent and reason.');
  return d;
}
function fits(b,u){
  return u.available&&u.beds===b.beds&&(b.view==='Any'||b.view===u.view)&&u.price<=b.budget&&u.deposit<=b.maxDeposit;
}
export function matches(data,kind,value){
  // Count each buyer once. A buyer already served by current stock isn't recovered.
  const available=data.units.filter(u=>u.available);
  const stock=kind==='release'?data.units.filter(u=>!u.available&&u.id===value):available;
  const offers=stock.map(old=>{
    const unit={...old,available:true};
    if(kind==='price')unit.price=Math.round(old.price*(100-value)/100);
    if(kind==='deposit')unit.deposit=value;
    return {old,unit};
  }).sort((a,b)=>a.unit.price-b.unit.price);
  const rows=[];
  for(const buyer of data.buyers){
    if(!buyer.consent||buyer.reason!==kind)continue;
    const offer=offers.find(({unit})=>fits(buyer,unit));
    if(offer&&!available.some(u=>fits(buyer,u)))rows.push({buyer,...offer});
  }
  return rows;
}
export const money=n=>'AED '+n.toLocaleString('en-US');
export function draft(project,{buyer:b,unit:u,old},kind){
  const update=kind==='price'?'the price has dropped from '+money(old.price)+' to '+money(u.price):kind==='deposit'?'the down payment has changed from '+old.deposit+'% to '+u.deposit+'% ('+money(Math.round(u.price*u.deposit/100))+')':'it’s back on the market at '+money(u.price);
  return 'Hi '+b.name.trim().split(/\s+/)[0]+', Layla here from '+project+'. You asked about a '+u.beds+'-bedroom home'+(b.view==='Any'?'':' with a '+u.view.toLowerCase()+' view')+'. For unit '+u.id+', '+update+'. Would you like the floor plan and payment schedule?';
}
