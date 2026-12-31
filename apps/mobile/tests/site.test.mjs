import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright-core';

const fixture=JSON.parse(await readFile(new URL('../src/paper-crane.json',import.meta.url)));
async function visit(t){
  const types={'/':'text/html','/app.js':'text/javascript','/style.css':'text/css','/icon.svg':'image/svg+xml'};
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    if(!Object.hasOwn(types,path))return res.writeHead(404).end();
    res.setHeader('Content-Type',types[path]);res.end(await readFile(new URL('../site-dist/'+(path==='/'?'index.html':path.slice(1)),import.meta.url)));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  const browser=await chromium.launch({headless:true,...(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{})});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
  const page=await ctx.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  await check(page,'你想做什么？');
  await page.getByRole('button',{name:'让新 Agent 了解我的偏好'}).click();
  return {page,ctx};
}
async function check(page,title){
  await page.getByRole('heading',{level:1,name:title}).waitFor({timeout:4000});
  const count=await page.locator('button:visible,a:visible,textarea:visible,select:visible,input:visible,summary:visible').count();
  assert.ok(count>0 && count<=2,title+' has '+count+' controls');
}
test('first visit to export and contribution stays within two visible controls, including fields',async t=>{
  const {page,ctx}=await visit(t);
  const external=[];
  await ctx.route('https://chatgpt.com/**',route=>{external.push(route.request().url());return route.fulfill({body:'Fixture chat'});});
  await check(page,'粘贴一段聊天记录');
  assert.match(await page.locator('#hint').innerText(),/先给结论/);
  assert.match(await page.locator('#notes').innerText(),/不会发送聊天记录/);
  await page.getByRole('textbox').fill(fixture.dialogue);
  await page.getByRole('button',{name:'用这段对话'}).click();
  await check(page,'让谁帮你整理？');
  const opening=page.waitForEvent('popup');
  await page.getByRole('button',{name:'复制并打开 ChatGPT'}).click();
  const popup=await opening;await popup.waitForURL('https://chatgpt.com/');await popup.close();
  await check(page,'把完整回复粘贴到这里');
  assert.deepEqual(external,['https://chatgpt.com/']);
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/纸鹤/);
  await page.getByRole('textbox').fill('{}');
  await page.getByRole('button',{name:'复制修正要求'}).waitFor();
  await check(page,'把完整回复粘贴到这里');
  await page.getByRole('textbox').fill('给你整理好了。\n```json\n'+JSON.stringify(fixture.answer)+'\n```\n请核对。');
  await check(page,'你的偏好');
  assert.equal(await page.locator('#content pre').innerText(),fixture.answer.claims.map(c=>c.statement).join('\n'));
  assert.doesNotMatch(await page.locator('main').innerText(),/Tentative preferences|材料未说明/);
  await page.getByRole('button',{name:'复制这段话'}).click();
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/纸鹤/);
  await page.getByRole('button',{name:'导出或分享'}).click();
  await check(page,'想怎么用这张卡？');
  await page.getByRole('button',{name:'导出到项目'}).click();
  await check(page,'项目里用哪个 Agent？');
  await page.getByRole('combobox').selectOption('codex');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:'下载安装包'}).click();
  assert.equal((await download).suggestedFilename(),'runaway-codex.zip');
  await check(page,'接进 Codex');
  await page.getByRole('button',{name:'回到短卡'}).click();
  await page.getByRole('button',{name:'导出或分享'}).click();
  await page.getByRole('button',{name:'贡献一条规则'}).click();
  await check(page,'贡献一条规则');
  assert.equal(await page.getByRole('link').getAttribute('href'),'https://github.com/xu2333/RunAWay/issues/new?template=trajectory-pattern.yml');
});
test('plain pasted turns preserve role choices and paragraph boundaries; popup denial has a direct link',async t=>{
  const {page}=await visit(t);
  await page.evaluate(()=>{window.open=()=>null;});
  await page.getByRole('textbox').fill('晨班开什么灯？\n\n青灯。\n\n夜班是白灯。');
  await page.getByRole('button',{name:'用这段对话'}).click();
  for(const role of ['我说的','Agent 说的','Agent 说的']){
    await check(page,'这段是谁说的？');await page.getByRole('button',{name:role}).click();
  }
  await page.getByRole('button',{name:'复制并打开 Claude'}).click();
  await check(page,'内容已复制');assert.equal(await page.getByRole('link').getAttribute('href'),'https://claude.ai/new');
  assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).includes('青灯。\\n\\n夜班是白灯。'));
});
