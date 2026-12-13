import {chromium} from 'playwright-core';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from './server.mjs';
let server,browser,page;
const errors=[];
before(async()=>{
  server=makeServer('',fetch,{});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  browser=await chromium.launch({channel:'chrome'});
  page=await browser.newPage({reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(3000);
  await page.route('https://**/*',r=>r.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/dubai/');
});
after(async()=>{await browser?.close();server.close();assert.deepEqual(errors,[]);});
const payload=async()=>JSON.parse(await page.textContent('#payload'));
async function start(lang='en',channel='voice'){
  if(!await page.locator('#agent').evaluate(d=>d.open))await page.click('.outline');
  await page.click('#clearLead');
  await page.selectOption('#lang',lang);
  await page.click('[data-channel=voice]');
  await page.uncheck('#voiceOn');
  await page.click('[data-channel='+channel+']');
  await page.click('#startBtn');
}
async function say(text,wa=false){
  await page.fill(wa?'#waText':'#replyInput',text);
  await page.click(wa?'#waReply button':'#sendBtn');
  await page.waitForFunction(()=>!call.busy);
  return page.locator('.msg.agent').last().innerText();
}
test('single conversation across phone, WhatsApp, reload, viewings and cancellation',async()=>{
  await start();
  await say('Yes, for investment, two bedrooms with a mortgage');
  await say('Please WhatsApp me the brochure');await say('brochure please');
  assert.equal(await page.locator('.document').count(),1);
  await page.click('.document');await page.click('#closeDoc');
  await say('My budget is 2.5M',true);
  assert.equal((await payload()).qualification.recommended.project,'Marina Vista Tower A');
  await say('Actually, make it 3 bedrooms',true);
  assert.equal((await payload()).qualification.recommended.project,'Marina Vista Tower B');
  await page.reload();await page.uncheck('#voiceOn');
  assert.equal((await payload()).qualification.budget_aed,2500000);
  await say('Schedule a visit',true);
  await page.click('#chips button:has-text("GST")');
  await page.waitForSelector('#waFeed :text("Viewing confirmed")');
  const first=(await payload()).qualification.appointment.at;
  await say('Reschedule visit');
  await page.click('#chips button:has-text("GST")');
  await page.waitForFunction(()=>!call.busy);
  assert.notEqual((await payload()).qualification.appointment.at,first);
  await say('Cancel visit',true);await say('Yes',true);
  assert.equal((await payload()).qualification.appointment,undefined);
});
test('channel-specific responses and Arabic numerals',async()=>{
  await start('ar');
  await say('أرسل البروشور على الواتساب');
  await say('غرفتين للاستثمار وميزانيتي ٢٫٥ مليون',true);
  const q=(await payload()).qualification;
  assert.equal(q.unit_type,'2BR');assert.equal(q.budget_aed,2500000);assert.equal(q.purpose,'investment');
  assert.match(await say('خطة الدفع؟'),/60\/40/);
  assert.match(await say('هل العائد مضمون؟'),/ما أقدر أضمن/);
});
test('price and plan questions preserve qualification and do not book a visit',async()=>{
  await start();await say('yes');await say('for my family');
  assert.match(await say('What is the price for a 3 bedroom?'),/2.85M/);
  assert.match(await say('What is the payment plan and handover?'),/60\/40.*2028/);
  await say('two bedrooms');
  assert.equal((await payload()).qualification.unit_type,'2BR');
  assert.equal((await payload()).qualification.appointment,undefined);
});
test('no automatic brochure on refusal, opt out ends exchange',async()=>{
  await start();await say("Don't send me a brochure");
  assert.equal(await page.locator('.document').count(),0);
  await say('Please stop calling',true);
  assert.ok((await payload()).crm_updates.includes('do_not_contact=true'));
  assert.ok(await page.isDisabled('#waText'));
});
test('WhatsApp identity, sourcing, cost and human handoff',async()=>{
  await start('en','wa');
  assert.match(await say('Are you a bot?'),/AI sales assistant/);
  assert.match(await say('Where did you get my number?'),/Property Finder/);
  assert.match(await say('Is the service charge included?'),/verified breakdown/);
  await say('cash, studio, investment, 1.5m');
  await say('Can I talk to a human?');
  assert.equal((await payload()).handoff.context.unit_type,'studio');
});
test('busy buyer can interrupt qualification',async()=>{
  await start();await say('yes');await say('I am driving');
  await say('Tomorrow at 10am');
  assert.match((await payload()).qualification.callback_at,/10:00/);
});
for(const [text,expected] of [
  ['Can you guarantee a 9% rental yield?',/can.t guarantee/],
  ['That is too expensive, max 1.2M',/Vista Studios/],
  ['Is a discount available?',/approved discount/],
  ['Do you have parking?',/verified information/],
  ['Do I qualify for the golden visa?',/immigration authority/],
  ['What is the handover date?',/Q4 2028/],
  ['Where is the project?',/Dubai Marina/],
  ['هل يوجد خصم؟',/خصم معتمد/],
  ['Not interested',/stop here/]
])test(text,async()=>{await start(text.startsWith('ه')?'ar':'en');assert.match(await say(text),expected);});
test('WhatsApp only suppresses calls and keeps earlier budget without requalification',async()=>{
  await start();await say('2 bedrooms, 2 million for investment');
  await say('WhatsApp only please, do not call');
  assert.equal((await payload()).contact.preferred_channel,'wa');
  assert.match(await say('What was my budget?'),/2M/);
});
test('busy buyer gets the requested brochure without further questioning',async()=>{
  await start();const answer=await say('In a meeting, just send the brochure');
  assert.doesNotMatch(answer,/\?/);
  assert.equal((await payload()).channels.at(-1),'wa');
});
test('same phone conversation can switch to text while keeping project and facts',async()=>{
  await start();await say('yes');await say('investment');
  await page.click('[data-channel=chat]');await say('2BR with a mortgage, 2.5M');
  assert.equal((await payload()).qualification.purpose,'investment');
  assert.equal((await payload()).qualification.finance,'mortgage');
});
test('only problem and solution, walkthrough and optional practice on mobile',async()=>{
  await page.goto('http://127.0.0.1:'+server.address().port+'/dubai/');
  await page.click('#clearLead');
  await page.reload();
  await page.setViewportSize({width:360,height:800});
  assert.equal(await page.locator('main section').count(),2);
  assert.equal(await page.locator('#roi,#plan').count(),0);
  assert.equal(await page.isVisible('#startBtn'),false);
  for(const step of [1,2,3,0]){
    await page.click('#advance');
    assert.equal(await page.getAttribute('#tour','data-active'),String(step));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
  }
  await page.click('.startLinks a');
  await page.waitForSelector('#startBtn');
  await page.click('#projects summary');await page.click('[data-sample="1"]');
  assert.equal(await page.textContent('#currentProject'),'Sandline Gardens');
});
test('WhatsApp booking stays in chat and the voice call acknowledges a budget once',async()=>{
  await start();
  await say('two bedrooms for investment');
  await say('2.5m',true);
  const timeline=(await payload()).timeline;
  assert.equal(timeline.filter(e=>e.channel==='voice'&&e.speaker==='agent'&&e.text.includes('2.5M')).length,1);
  await say('Schedule a visit',true);
  const last=(await payload()).timeline.at(-1);
  assert.equal(last.channel,'wa');
  assert.match(last.text,/Dubai/);
  assert.equal(await page.locator('#previewVoice').count(),0);
});
test('interrupted model turn cannot replace the latest cross-channel reply',async()=>{
  await start();
  await page.evaluate(async()=>{
    const original=window.fetch;
    const pending=[];
    window.fetch=(url,opts)=>url==='/api/reply'?new Promise(resolve=>pending.push({resolve,signal:opts.signal})):original(url,opts);
    document.querySelector('#useAI').checked=true;
    userSays('yes');
    if(call.state!=='purpose')throw Error('Old state visible');
    userSays('investment');
    if(!pending[0].signal.aborted)throw Error('Old request still active');
    pending[1].resolve(Response.json({text:'Which layout?',provider:'mock'}));
    pending[0].resolve(Response.json({text:'Stale text',provider:'mock'}));
    window.fetch=original;
    document.querySelector('#useAI').checked=false;
  });
  await page.waitForSelector('.msg:has-text("Which layout?")');
  assert.doesNotMatch(await page.innerText('#transcript'),/Stale text/);
  assert.equal((await payload()).qualification.purpose,'investment');
});
test('language changes preserve the current question and buyer across channels and reload',async()=>{
  await start();
  await say('Yes, for investment, two bedrooms');
  const before=await payload();
  assert.equal(before.qualification.purpose,'investment');
  await say('Switch to Arabic please',true);
  assert.equal((await payload()).contact.language,'arabic');
  assert.match(await page.evaluate(()=>call.prompt),/الميزانية/);
  await page.reload();
  await page.uncheck('#voiceOn');
  await page.selectOption('#lang','en');
  assert.match(await page.evaluate(()=>call.prompt),/budget/);
  await say('تكلم عربي');
  assert.equal(await page.inputValue('#lang'),'ar');
  await say('English please');
  assert.deepEqual((await payload()).qualification,before.qualification);
  assert.equal((await payload()).contact.language,'english');
});
