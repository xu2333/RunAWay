import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const mobile=new URL('../',import.meta.url);
const fixture=JSON.parse(await readFile(new URL('src/paper-crane.json',mobile)));
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml'};

test('local funnel distinguishes departure, first-pass success and return after rejection',async t=>{
  execFileSync(process.execPath,['build.mjs','--local-funnel'],{cwd:mobile});
  const production=await readFile(new URL('site-dist/app.js',mobile),'utf8');
  assert.ok(!production.includes('runaway-local-funnel-v1/'));
  const server=createServer(async(req,res)=>{
    const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
    if (!/^[\w.-]+$/.test(name) || req.method!=='GET') return res.writeHead(404).end();
    try {
      const data=await readFile(new URL('funnel-dist/'+name,mobile));
      res.setHeader('Content-Type',types[name.split('.').pop()]);
      res.end(data);
    } catch {res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({...(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{})});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
  const outside=[];
  await ctx.route('**/*',route=>{
    if (route.request().url().startsWith(base+'/')) return route.continue();
    outside.push(route.request().url());return route.abort();
  });
  for (const pathway of ['landing','typing','left-with-request','first-pass','repaired']) {
    const page=await ctx.newPage();
    await page.goto(base+'/#card');
    // Exercise the real popup-blocked fallback without opening an external chat.
    await page.evaluate(()=>{window.open=()=>null;});
    if (pathway!=='landing') await page.getByRole('textbox').fill(fixture.dialogue);
    if (!['landing','typing'].includes(pathway)) {
      await page.getByRole('button',{name:'用这段对话'}).click();
      await page.getByRole('button',{name:'复制并打开 Claude'}).click();
      await page.getByRole('heading',{name:'内容已复制'}).waitFor();
    }
    if (['first-pass','repaired'].includes(pathway)) {
      await page.getByRole('button',{name:'我拿到回复了'}).click();
      if (pathway==='repaired') {
        await page.getByRole('textbox').fill('{}');
        await page.getByRole('button',{name:'复制修正要求'}).click();
      }
      await page.getByRole('textbox').fill(JSON.stringify(fixture.answer));
      await page.getByRole('heading',{name:fixture.answer.name}).waitFor();
      if (pathway==='first-pass') {
        await page.getByRole('button',{name:'复制这段话'}).click();
        await page.getByRole('heading',{name:'偏好已复制'}).waitFor();
      } else {
        await page.getByRole('button',{name:'导出或分享'}).click();
        await page.getByRole('button',{name:'导出到项目'}).click();
        const download=page.waitForEvent('download');
        await page.getByRole('button',{name:'下载安装包'}).click();
        await download;
        await page.getByRole('heading',{name:/接进 /}).waitFor();
      }
    }
    await page.close();
  }
  const report=await ctx.newPage();
  await report.goto(base+'/report.html');
  const data=await report.evaluate(async()=> (await import('./visit.mjs')).localReport());
  assert.equal(data.total,5);
  assert.deepEqual(data.funnel.map(x=>x.visits),[5,4,3,3,3,2,2,2]);
  const counts=Object.fromEntries(data.counts.map(x=>[x.code,x.visits]));
  for(const name of ['rejected','first_pass','repair','recovered']) assert.equal(counts[name],1);
  assert.equal(counts.popup_blocked,3);
  assert.deepEqual(outside,[]);
  assert.ok(!(await report.evaluate(()=>JSON.stringify(localStorage))).includes('纸鹤'));
  assert.match(await report.locator('#summary').innerText(),/5 次本机访问/);
  if(process.env.RUNAWAY_FUNNEL_SCREENSHOT) await report.screenshot({path:process.env.RUNAWAY_FUNNEL_SCREENSHOT,fullPage:true});
});
