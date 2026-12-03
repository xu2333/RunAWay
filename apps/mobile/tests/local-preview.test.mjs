import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {startPreview} from '../preview/server.mjs';

test('one click replays the fictional provider reply through the card validator',async t=>{
  const server=await startPreview();
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const origin='http://127.0.0.1:'+server.address().port;
  const wrong=await fetch(origin+'/api/demo/extract',{method:'POST',headers:{Origin:origin},body:'unrelated'});
  assert.equal(wrong.status,422);
  const browser=await chromium.launch({headless:true,...(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{})});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const requests=[];
  page.on('request',req=>requests.push(req));
  await page.goto(origin);
  await page.locator('#generate').click();
  await page.locator('#result').waitFor({state:'visible',timeout:10000});
  assert.match(await page.locator('#prompt').textContent(),/纸鹤/);
  assert.equal(requests.filter(r=>r.method()==='POST').length,1);
  assert.ok(requests.every(r=>new URL(r.url()).origin===origin));
});
