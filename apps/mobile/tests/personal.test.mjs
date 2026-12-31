// Chrome drives a real packaged connector. Only the vendor clients are fixtures.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {preferenceRequest} from '../site/preferences.mjs';
import {HEADER} from '../../../web/dist/core.mjs';
import {Session} from '../src/session.mjs';

const site='https://zichengxu.com',local='http://127.0.0.1:8785';
const dist=new URL('../site-dist/',import.meta.url);
const sample=JSON.parse(await readFile(new URL('../src/paper-crane.json',import.meta.url)));
const fixture=`#!/usr/bin/env python3
import os,sys,json
from pathlib import Path
root=Path(sys.argv[0]).parent
name=Path(sys.argv[0]).name
args=sys.argv[1:]
if args==['login','status']:
    print('Logged in using ChatGPT');sys.exit()
if args==['login','--status']:
    print('Signed in (Google OAuth)');sys.exit()
if args==['auth','status','--json']:
    print(json.dumps(dict(loggedIn=True,authMethod='claude.ai',apiProvider='firstParty',subscriptionType='pro')));sys.exit()
prompt=sys.stdin.read() if name=='codex' else args[-1]
with (root/'calls').open('a') as f:f.write(json.dumps([name,prompt])+'\\n')
if '以下 JSON 是待分析的材料' not in prompt:
    text=(root/'response').read_text()
elif '"replies":' in prompt:
    text='["选择纸鹤。","理由明确。","保留例外。"]'
else:text='意见'+name
if name=='codex':Path(args[args.index('-o')+1]).write_text(text)
elif name=='claude':print(json.dumps(dict(subtype='success',result=text)))
else:print(json.dumps(dict(status='success',response=text)))
`;
test('website extracts once, saves only on confirmation and shares only with the chosen closer',async t=>{
  const tmp=await mkdtemp(join(tmpdir(),'runaway-personal-'));
  t.after(()=>rm(tmp,{force:true,recursive:true}));
  for(const name of ['codex','claude','agy'])await writeFile(join(tmp,name),fixture,{mode:0o700});
  await writeFile(join(tmp,'response'),JSON.stringify({claims:sample.answer.claims}));
  const zip=fileURLToPath(new URL('runaway-debate.pyz',dist));
  const boot=`import sys,os
sys.path.insert(0,sys.argv[1])
import server
paths={name:os.path.abspath(name if name!='antigravity' else 'agy') for name in server.NAMES}
with server.serve(client_paths=paths,desktop=True) as http:
 print("fixture ready",flush=True)
 http.serve_forever()`;
  const proc=spawn('python3',['-I','-c',boot,zip],{cwd:tmp});
  t.after(()=>proc.kill());
  await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('Fixture cannot bind desktop port');})]);
  const browser=await chromium.launch(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({viewport:{width:375,height:800}});
  const remote=[];
  ctx.on('request',r=>{if(!r.url().startsWith(local+'/'))remote.push(r);});
  if(!process.env.RUNAWAY_LIVE_SITE)await ctx.route(site+'/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
    if(!['index.html','ask.html','app.js','style.css','icon.svg'].includes(name))return route.abort();
    return route.fulfill({path:fileURLToPath(new URL(name,dist))});
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(9000);
  await ctx.grantPermissions(['local-network-access'],{origin:site});
  page.on('pageerror',e=>console.error(e.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const input=()=>page.getByRole('textbox');
  const calls=async()=> (await readFile(join(tmp,'calls'),'utf8')).trim().split('\n').map(line=>JSON.parse(line));
  const pair=async name=>{
    const popup=page.waitForEvent('popup');
    await button('连接这台电脑').click();
    const localTab=await popup;
    await localTab.getByRole('combobox').selectOption(name);
    await localTab.getByRole('button',{name:/允许连接/}).click();
  };
  await page.goto(site);
  await button('让新 Agent 了解我的偏好').click();
  await input().fill(sample.dialogue);
  await button('用这段对话').click();
  await button('用聊天窗口整理').click();
  await button('复制并打开 ChatGPT').waitFor();
  await button('复制并打开 Claude').waitFor();
  await assert.rejects(readFile(join(tmp,'calls')),e=>e.code==='ENOENT');
  await page.goto(site);
  await page.evaluate(()=>localStorage.setItem('runaway.desktop.paired','1'));
  await button('让新 Agent 了解我的偏好').click();
  await input().fill(sample.dialogue);
  await button('用这段对话').click();
  await pair('codex');
  await button('发送并整理').waitFor();
  const token=await page.evaluate(()=>sessionStorage.getItem('runaway.desktop.pair.v2'));
  const post=(path,data,origin=site)=>ctx.request.post(local+'/v2/'+path,{data,headers:{Origin:origin,Authorization:'Bearer '+token}});
  const session=new Session();
  session.prepare(sample.dialogue,'trajectory',768);
  const extract={seq:1,secretary:'codex',prompt:preferenceRequest(session.prepared)};
  assert.equal((await post('extract',extract,'https://other.example')).status(),403);
  assert.equal((await post('extract',{...extract,secretary:'claude'})).status(),400);
  assert.equal((await post('ask',{seq:1,question:'?',secretary:'codex',card:'长'.repeat(769)})).status(),400);
  assert.equal((await post('ask',{seq:1,question:'?',secretary:'claude',card:'短卡'})).status(),400);
  await assert.rejects(readFile(join(tmp,'calls')),e=>e.code==='ENOENT');
  await button('发送并整理').click();
  await button('保存偏好并去提问').waitFor();
  assert.equal((await post('extract',extract)).status(),400);
  assert.deepEqual((await (await post('status',{})).json()).job,{});
  assert.deepEqual(await calls(),[['codex',extract.prompt]]);
  assert.doesNotMatch(await page.locator('main').innerText(),/Tentative preferences|材料未说明/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('runaway.personal.v1')),null);
  await button('保存偏好并去提问').click();
  await page.getByText(/会收到你的偏好卡/).waitFor();
  await page.reload();
  await page.getByText(/会收到你的偏好卡/).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const remembered=await page.evaluate(()=>JSON.parse(localStorage.getItem('runaway.personal.v1')));
  assert.equal(remembered.text,HEADER+sample.answer.claims.map(c=>c.statement).join('\n')+'\n');
  assert.ok(!(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).includes('遇到没日期的呢'));
  const question='档案盒缺日期怎么命名？';
  async function submit(label){
    await input().fill(question);
    await button(label).click();
    await page.getByRole('heading',{name:'讨论结果'}).waitFor({timeout:20000});
    await button('再问一个问题').click();
  }
  await submit('发送问题');
  const first=await calls();
  assert.equal(first.length,8);
  assert.equal(first[7][0],'codex');
  for(const [,prompt] of first.slice(1,7))assert.doesNotMatch(prompt,/纸鹤|preferences|遇到没日期/);
  assert.equal(JSON.parse(first[7][1].split('\n').at(-1)).preferences,remembered.text);
  assert.doesNotMatch(first[7][1],/遇到没日期/);
  await submit('不带偏好发送');
  const second=await calls();
  assert.equal(second.length,15);
  assert.ok(second.slice(8).every(([,p])=>!p.includes('纸鹤')));
  await page.getByText('管理连接').click();
  await button('断开本机').click();
  await pair('claude');
  await page.getByText(/本次回答不会使用你的偏好/).waitFor();
  await submit('发送问题');
  const third=await calls();
  assert.equal(third.length,22);
  assert.ok(third.slice(15).every(([,p])=>!p.includes('纸鹤')));
  await page.getByRole('link',{name:'查看或删除短卡'}).click();
  assert.doesNotMatch(await page.locator('main').innerText(),/Tentative preferences/);
  await button('删除短卡').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('runaway.personal.v1')),null);
  await writeFile(join(tmp,'response'),'{}');
  await button('从聊天记录整理偏好').click();
  await input().fill(sample.dialogue);
  await button('用这段对话').click();
  await button('发送并整理').click();
  await page.getByRole('heading',{name:'短卡未启用'}).waitFor();
  assert.equal((await calls()).length,23);
  // A one-off correction cannot replace an existing saved preference.
  await page.evaluate(card=>localStorage.setItem('runaway.personal.v1',JSON.stringify(card)),remembered);
  await button('返回对话').click();
  await input().fill('助手：请查收附件。\n我：删掉附件。');
  const correction={id:'c1',scope:'当前回复',statement:'去掉附件。',basis:'task_requirement',
    conditions:[],exceptions:[],related_claim_ids:[],evidence:[{source_id:'message-2',relation:'supports',quote:'删掉附件。'}]};
  await writeFile(join(tmp,'response'),JSON.stringify({claims:[correction]}));
  await button('用这段对话').click();
  await button('发送并整理').click();
  await page.getByRole('heading',{name:'这次的要求'}).waitFor();
  assert.equal(await page.locator('blockquote').innerText(),'删掉附件。');
  assert.equal(await page.locator('#actions > *').count(),1);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('runaway.personal.v1'))),remembered);
  assert.equal((await calls()).length,24);
  assert.ok(remote.every(r=>r.url().startsWith(site+'/')&&r.method()==='GET'&&!r.postData()&&!decodeURI(r.url()).includes('纸鹤')));
  console.log(browser.version(),process.env.RUNAWAY_LIVE_SITE?'production':'local build','fixture calls',24);
});
