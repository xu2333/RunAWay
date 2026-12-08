import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright-core';

const site='https://zichengxu.com';
const base='http://127.0.0.1:8784';
const dist=new URL('../site-dist/',import.meta.url);
// Run the downloadable app with three offline CLI fixtures. No account or model is used.
test('website hands a question to the downloaded companion and returns seven-call debate',async t=>{
  const tmp=await mkdtemp(path.join(os.tmpdir(),'runaway-debate-test-'));
  t.after(()=>rm(tmp,{recursive:true,force:true}));
  const fake=`#!/usr/bin/env python3
import sys,json,os
from pathlib import Path
name=Path(sys.argv[0]).name
prompt=sys.stdin.read() if name=='codex' else sys.argv[-1]
data=json.loads(prompt.split('以下 JSON',1)[1].split('\\n',1)[1])
assert data['question']=='测试讨论：保留周六还是周日？'
assert 'OPENAI_API_KEY' not in os.environ
if 'replies' in data:
    assert set(data['answers'])==set(data['replies'])=={'codex','claude','antigravity'}
    assert all(x.startswith('初答') for x in data['answers'].values())
    assert all(x.startswith('回应') for x in data['replies'].values())
    text=json.dumps(['选择周六。','理由成立。','有变化再改。'],ensure_ascii=False)
elif 'answers' in data:
    assert len(set(data['answers'].values()))==3
    assert data['you']=={'codex':'codex','claude':'claude','agy':'antigravity'}[name]
    text='回应'+name
else:
    assert set(data)=={'question'}
    text='初答'+name
with (Path(sys.argv[0]).parent/'calls').open('a') as f:f.write(name+'\\n')
if name=='codex':Path(sys.argv[sys.argv.index('-o')+1]).write_text(text)
elif name=='claude':print(json.dumps(dict(subtype='success',result=text)))
else:print(json.dumps(dict(status='success',response=text)))
`;
  for(const name of ['codex','claude','agy'])await writeFile(path.join(tmp,name),fake,{mode:0o700});
  const args=[];
  if(!process.env.RUNAWAY_LIVE_SITE){
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=zichengxu.com','-keyout','key.pem','-out','cert.pem'],{cwd:tmp,stdio:'ignore'});
    const web=createServer({key:await readFile(path.join(tmp,'key.pem')),cert:await readFile(path.join(tmp,'cert.pem'))},async(req,res)=>{
      const name=new URL(req.url,site).pathname.slice(1)||'index.html';
      if(!['index.html','app.js','style.css','runaway-debate.pyz','icon.svg'].includes(name))return res.writeHead(404).end();
      res.setHeader('Content-Type',({'index.html':'text/html','app.js':'text/javascript','style.css':'text/css','icon.svg':'image/svg+xml'})[name]||'application/octet-stream');
      res.end(await readFile(new URL(name,dist)));
    });
    await new Promise(r=>web.listen(0,'127.0.0.1',r));
    t.after(()=>web.close());
    args.push('--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP zichengxu.com 127.0.0.1:'+web.address().port);
  }
  const browser=await chromium.launch({args,...(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{})});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({acceptDownloads:true});
  const external=[];
  ctx.on('request',req=>{if(req.url().startsWith(site))external.push(req);});
  const page=await ctx.newPage();await page.goto(site);
  await page.getByRole('button',{name:'问一圈'}).click();
  const question='测试讨论：保留周六还是周日？';
  await page.getByRole('textbox').fill(question);
  const first=page.waitForEvent('popup');
  await page.getByRole('button',{name:'连接本机'}).click();
  const unavailable=await first;await unavailable.close();
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'下载本机助手'}).click();
  const zip=path.join(tmp,'debate.pyz');await (await download).saveAs(zip);
  const proc=spawn('python3',['-u',zip],{cwd:tmp,env:{...process.env,PATH:tmp+':'+process.env.PATH,RUNAWAY_AGY:path.join(tmp,'agy'),OPENAI_API_KEY:'fixture'}});
  t.after(()=>proc.kill());
  await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('companion could not start');})]);
  await page.getByRole('button',{name:'已启动，返回问题'}).click();
  assert.equal(await page.getByRole('textbox').inputValue(),question);
  const opening=page.waitForEvent('popup');await page.getByRole('button',{name:'连接本机'}).click();
  const local=await opening;await local.getByRole('heading',{name:'确认你的问题'}).waitFor({timeout:7000});
  assert.equal(await local.locator('#question').textContent(),question);
  assert.equal(new URL(local.url()).origin,base);assert.ok(!local.url().includes('?'));
  const originCheck=await ctx.request.post(base+'/ask',{headers:{Origin:site,Authorization:'Bearer '+'0'.repeat(32)},data:{question,secretary:'codex'}});
  assert.equal(originCheck.status(),403);
  await local.getByRole('combobox').selectOption('claude');
  await local.getByRole('button',{name:'开始讨论'}).click();
  await local.getByRole('heading',{name:'秘书结论'}).waitFor({timeout:18000});
  await local.reload();await local.getByRole('heading',{name:'秘书结论'}).waitFor();
  assert.deepEqual(await local.locator('#result > p').allTextContents(),['选择周六。','理由成立。','有变化再改。']);
  assert.deepEqual(await local.locator('summary').allTextContents(),['独立回答','回应分歧']);
  assert.deepEqual((await readFile(path.join(tmp,'calls'),'utf8')).trim().split('\n').sort(),['agy','agy','claude','claude','claude','codex','codex']);
  assert.ok(external.every(r=> r.method()==='GET' && !decodeURI(r.url()).includes(question) && !r.postData()));
});
