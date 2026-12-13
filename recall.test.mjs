import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {once} from 'node:events';
import {makeServer} from './server.mjs';
import {validate,matches} from './recall/engine.js';
import data from './recall/sample.json' with {type:'json'};
test('match only newly eligible buyers with consent and the right property',()=>{
  validate(data);
  const ids=(k,v)=>matches(data,k,v).map(r=>r.buyer.id);
  assert.deepEqual(ids('deposit',10),['B1','B2','B3']);
  assert.deepEqual(ids('deposit',20),[]);
  assert.deepEqual(ids('price',10),['B6','B7']);
  assert.deepEqual(ids('release','3204'),['B10','B11']);
  assert.deepEqual(ids('release','2701'),['B12']);
  const changed=structuredClone(data);
  changed.units[0].deposit=10;
  assert.deepEqual(matches(changed,'deposit',10).map(r=>r.buyer.id),['B2','B3']);
  changed.buyers[0].consent='false';
  assert.throws(()=>validate(changed));
});
test('Recall scenario, evidence, shortlist, export and project import on mobile and desktop',async t=>{
  const server=makeServer('',fetch,{});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const p=await browser.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.waitForSelector('.row');assert.equal(await p.locator('.row').count(),3);
  await p.click('[data-example=price]');
  assert.match(await p.innerText('#change'),/10% price cut/);
  await p.click('#previewBuyer');
  assert.match(await p.inputValue('textarea'),/Priya/);
  await p.keyboard.press('Escape');
  await p.click('[data-example=release]');
  assert.match(await p.innerText('#change'),/3204/);
  await p.click('[data-example=deposit]');
  assert.match(await p.innerText('#person'),/Ahmed/);
  await p.click('.action a');
  await p.locator('.bar').first().click();assert.match(await p.innerText('#panel'),/Twenty is too much/);
  await p.keyboard.press('Escape');
  await p.click('.row');assert.match(await p.inputValue('textarea'),/240,000/);
  await p.click('.primary');
  await p.click('.row');await p.fill('textarea','Edited');await p.click('.primary');
  assert.match(await p.innerText('#queue'),/1/);
  await p.click('#queue');
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('.primary')]);
  const {readFile}=await import('node:fs/promises');
  assert.equal(JSON.parse(await readFile(await download.path()))[0].message,'Edited');
  await p.keyboard.press('Escape');
  await p.click('[data-kind=price]');assert.equal(await p.locator('.row').count(),2);
  await p.focus('#scenario');await p.keyboard.press('Home');assert.equal(await p.locator('.row').count(),0);
  await p.setViewportSize({width:375,height:800});
  await p.click('[data-kind=release]');await p.selectOption('#scenario','2701');
  assert.match(await p.innerText('#results'),/Mia Fernandes/);
  assert.equal(await p.innerText('#person'),'Mia Fernandes');
  assert.match(await p.innerText('.action a'),/1 match$/);
  assert.match(await p.innerText('#change'),/2701/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('summary').first().click();
  assert.equal(await p.locator('details[open]').count(),1);
  assert.equal(await p.locator('#sky div').first().evaluate(n=>getComputedStyle(n).animationName),'none');
  await p.click('#data');
  await p.setInputFiles('input[type=file]',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await p.waitForSelector('[role=alert]:not(:empty)');
  await p.setInputFiles('input[type=file]','recall/sample.json');
  await p.waitForSelector('#source:has-text("Imported")');
  assert.match(await p.innerText('#queue'),/0/);
  assert.deepEqual(errors,[]);
});
test('Recall responsive layout, navigation, evidence, suggestions and draft management',async t=>{
  const server=makeServer('',fetch,{});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>server.close());
  const browser=await chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const p=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  await p.route('https://**/*',r=>r.abort());
  await p.goto('http://127.0.0.1:'+server.address().port+'/recall/');
  for(const width of [320,375,430,501,768,861,1024,1440]){
    await p.setViewportSize({width,height:700});
    await p.evaluate(()=>document.fonts.ready);
    for(const kind of ['price','release','deposit']){
      await p.locator('[data-example='+kind+']').press('Enter');
      assert.equal(await p.getAttribute('[data-kind='+kind+']','aria-pressed'),'true');
      const fits=await p.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect();
        return document.documentElement.scrollWidth<=innerWidth&&box('#queue').bottom<=box('header').bottom&&
          Math.abs(box('.device').width/box('.device').height-9/19.5)<0.001&&
          box('#quote').bottom<=box('.preference').top&&box('.offer').bottom<=box('#previewBuyer').top&&
          box('.device').right<box('.property').left&&
          ['#quote','#person','#condition','#change','#terms','.choices'].every(s=>{
            const el=document.querySelector(s);
            return el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1;
          });
      });
      assert.ok(fits,'Layout at '+width+' example '+kind);

    }
  }
  await p.click('.jump');
  for(const bar of await p.locator('.bar').all()){
    await bar.click();
    assert.ok(await p.locator('blockquote').count());
    await p.click('dialog form button');
  }
  await p.click('[data-reason=price]');
  await p.click('#panel .primary');
  assert.equal(await p.innerText('#person'),'Priya Rao');
  assert.equal(await p.locator('.row').count(),2);
  await p.click('[data-kind=deposit]');
  await p.click('#insight button');
  assert.equal(await p.locator('.row').count(),4);
  for(const k of ['deposit','price','release']){
    await p.click('[data-kind='+k+']');
    for(const row of await p.locator('.row').all()){
      const name=await row.locator('b').first().innerText();
      await row.click();
      assert.equal(await p.innerText('#dialogTitle'),name);
      await p.keyboard.press('Escape');
    }
  }
  await p.setViewportSize({width:320,height:568});
  await p.click('.row');
  await p.fill('textarea','  ');await p.click('.primary');
  assert.equal(await p.locator('textarea:invalid').count(),1);
  await p.fill('textarea','Draft');await p.click('.primary');
  await p.click('#queue');await p.click('.entry button');
  assert.equal(await p.inputValue('textarea'),'Draft');
  await p.keyboard.press('Escape');
  await p.click('#queue');await p.click('.entry button:last-child');
  assert.equal(await p.locator('.entry').count(),0);
  await p.keyboard.press('Escape');
  for(const summary of await p.locator('summary').all()){
    await summary.click();assert.equal(await p.locator('details[open]').count(),1);await summary.click();
  }
  await p.locator('footer').scrollIntoViewIfNeeded();
  await p.evaluate(()=>document.fonts.ready);
  assert.equal(await p.locator('.footLinks nav').count(),3);
  assert.equal(await p.locator('.badges img').evaluateAll(images=>images.filter(i=>i.naturalWidth>0).length),4);
  assert.equal(await p.locator('#sky div:first-child span').count(),15);
  assert.ok(await p.locator('#sky .lit').count()>0);
  await p.click('#cookies');
  assert.equal(await p.innerText('#dialogTitle'),'Cookie settings');
  await p.keyboard.press('Escape');
  await p.click('footer a[href="#workspace"]');
  await p.click('#data');
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#panel a')]);
  assert.equal(file.suggestedFilename(),'recall-sample.json');
  await p.click('#panel button');assert.equal(await p.locator('dialog[open]').count(),0);
  assert.equal(await p.locator('a[href="/dubai/"]').count(),0);
  assert.deepEqual(errors,[]);
});
