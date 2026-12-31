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
test('pair once, sign in, ask on the website, refresh and disconnect with no replay',async t=>{
  const tmp=await mkdtemp(path.join(os.tmpdir(),'runaway-debate-test-'));
  t.after(()=>rm(tmp,{recursive:true,force:true}));
  const fake=`#!/usr/bin/env python3
import sys,json,os
from pathlib import Path
name=Path(sys.argv[0]).name
root=Path(sys.argv[0]).parent
assert 'OPENAI_API_KEY' not in os.environ and 'ANTHROPIC_API_KEY' not in os.environ
if sys.argv[1:]==['login','status']:
    print('Logged in using ChatGPT' if not (root/'api').exists() else 'Logged in using an API key')
    sys.exit(0)
if sys.argv[1:]==['auth','status','--json']:
    print(json.dumps(dict(loggedIn=(root/'signed').exists(),authMethod='claude.ai',apiProvider='firstParty',subscriptionType='pro',email='private@example.com')))
    sys.exit(0)
if sys.argv[1:]==['auth','login','--claudeai']:
    import time
    time.sleep(0.35)
    (root/'signed').touch()
    sys.exit(0)
if sys.argv[1:]==['login','--status']:
    print('Signed in as private@example.com (Google OAuth).')
    sys.exit(0)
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
      if(!['index.html','ask.html','app.js','style.css','runaway-debate.pyz','RunAWay.shortcut','icon.svg'].includes(name))return res.writeHead(404).end();
      res.setHeader('Content-Type',({'index.html':'text/html','ask.html':'text/html','app.js':'text/javascript','style.css':'text/css','icon.svg':'image/svg+xml'})[name]||'application/octet-stream');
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
  // Keep the developer's real clipboard intact.
  await ctx.addInitScript(()=>{
    Object.defineProperty(navigator,'platform',{value:'Linux x86_64',configurable:true});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
      if(window.denyCopy)throw Error('denied');
      window.launchCommand=text;
    }}});
  });
  const page=await ctx.newPage();await page.goto(site);
  assert.ok((await page.content()).includes("connect-src 'none'"));
  await page.getByRole('button',{name:'让多个 Agent 一起回答'}).click();
  const question='测试讨论：保留周六还是周日？';
  await page.getByRole('button',{name:'看读书会示例'}).waitFor();
  assert.equal(await page.locator('pre').count(),0);
  await page.getByRole('button',{name:'连接这台电脑'}).click();
  await page.getByRole('heading',{name:'连接你自己的订阅'}).waitFor();
  await page.setViewportSize({width:375,height:770});
  const download=page.waitForEvent('download');
  await page.getByRole('link',{name:'下载助手并复制命令'}).click();
  const file=await download, name=file.suggestedFilename();
  assert.match(name,/^runaway-debate-[a-f0-9]{8}\.pyz$/);
  const zip=path.join(tmp,name);await file.saveAs(zip);
  const launch='python3 -I ~/Downloads/'+name;
  await page.getByRole('heading',{name:'启动本机助手'}).waitFor();
  assert.equal(await page.evaluate(()=>window.launchCommand),launch);
  assert.equal(await page.locator('pre').textContent(),launch);
  assert.equal(await page.locator('#actions > *').count(),2);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const proc=spawn('python3',['-u','-I',zip],{cwd:tmp,env:{...process.env,PATH:tmp+':'+process.env.PATH,RUNAWAY_AGY:path.join(tmp,'agy'),OPENAI_API_KEY:'fixture',ANTHROPIC_API_KEY:'fixture'}});
  t.after(()=>proc.kill());
  await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('companion could not start');})]);
  const post=(path,origin,token,data)=>ctx.request.post(base+path,{headers:{Origin:origin,Authorization:'Bearer '+token},data});
  assert.equal((await post('/pair',site,'',{secretary:'codex',includedOnly:true})).status(),403);
  assert.equal((await post('/v2/ask',site,'0'.repeat(64),{question,seq:1})).status(),403);
  // macOS import requires native consent. Exercise Chrome's download, exact OS
  // handoff URL and readiness check against the real running connector separately.
  const phone=await ctx.newPage();
  await phone.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Android'}));
  await phone.goto(site+'/ask.html');
  await phone.getByRole('button',{name:'看读书会示例'}).click();
  await phone.getByText(/不会发送问题/).waitFor();
  assert.equal(await phone.locator('#actions > *').count(),1);
  await phone.getByRole('button',{name:'返回'}).click();
  assert.equal(await phone.locator('#actions > *').count(),1);
  await phone.close();

  const mac=await ctx.newPage();
  await mac.addInitScript(()=>{
    document.addEventListener('click',event=>{
      if(event.target.href?.startsWith('shortcuts:')){
        window.launchURL=event.target.href;
        event.preventDefault();
      }
    },true);
  });
  await mac.goto(site+'/ask.html');
  await mac.evaluate(()=>{
    Object.defineProperty(navigator,'platform',{value:'MacIntel'});
    dispatchEvent(new PopStateEvent('popstate'));
  });
  await mac.setViewportSize({width:375,height:780});
  const macFile=mac.waitForEvent('download');
  await mac.getByRole('button',{name:'连接这台 Mac'}).waitFor();
  assert.equal(await mac.locator('#actions > *').count(),2);
  assert.match(await mac.locator('main').innerText(),/暂未开放下载/);
  assert.doesNotMatch(await mac.locator('main').innerText(),/快捷指令|Python|Git|做卡|两家起|⌘/);
  await mac.getByRole('button',{name:'看读书会示例'}).click();
  await mac.getByText(/不会发送问题/).waitFor();
  await mac.getByText(/第一位改选周日/).waitFor();
  await mac.getByRole('button',{name:'高级设置'}).click();
  await mac.getByRole('link',{name:'下载 Mac 快捷指令'}).click();
  const shortcut=await macFile;
  assert.equal(shortcut.suggestedFilename(),'RunAWay.shortcut');
  assert.deepEqual(await readFile(await shortcut.path()),await readFile(new URL('RunAWay.shortcut',dist)));
  await mac.getByRole('link',{name:'启动 RunAWay'}).click();
  await mac.getByRole('heading',{name:'助手已就绪'}).waitFor({timeout:10000});
  assert.equal(await mac.evaluate(()=>window.launchURL),'shortcuts://run-shortcut?name=RunAWay');
  assert.equal(await mac.evaluate(()=>window.launchCommand),undefined);
  assert.equal(await mac.evaluate(()=>sessionStorage.getItem('runaway.pair.v2')),null);
  assert.equal((await post('/v2/ready','https://other.example','',{})).status(),403);
  assert.deepEqual(await (await post('/v2/ready',site,'',{})).json(),{ready:true});
  assert.equal((await post('/v2/ready',site,'',{question})).status(),400);
  assert.equal(await mac.locator('pre').count(),0);
  assert.ok(await mac.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  const opening=page.waitForEvent('popup');
  await page.getByRole('button',{name:'连接这台电脑'}).click();
  const local=await opening;
  await local.getByRole('combobox').selectOption('claude',{timeout:5000});
  assert.equal(new URL(local.url()).origin,base);
  await local.getByRole('button',{name:/允许连接/}).click();
  await page.getByRole('button',{name:'打开 Claude 官方登录'}).click({timeout:10000});
  await page.getByRole('textbox').waitFor({timeout:20000});
  assert.equal(await page.locator('.providers .ready').count(),3);
  assert.ok(!(await page.content()).includes('private@example'));
  const token=await page.evaluate(()=>sessionStorage.getItem('runaway.pair.v2'));
  assert.match(token,/^[a-f0-9]{64}$/);
  assert.equal((await post('/v2/ask','https://other.example',token,{question,seq:1})).status(),403);
  assert.equal((await post('/v2/login',site,token,{provider:'arbitrary'})).status(),400);
  await writeFile(path.join(tmp,'api'),'');
  assert.equal((await post('/v2/ask',site,token,{question,seq:1})).status(),409);
  await rm(path.join(tmp,'api'));
  await assert.rejects(readFile(path.join(tmp,'calls')),e=>e.code==='ENOENT');
  await page.getByRole('textbox').fill(question);
  await page.getByRole('button',{name:'发送问题'}).click();
  await page.getByRole('heading',{name:'讨论结果'}).waitFor({timeout:18000});
  assert.equal(page.url(),site+'/ask.html');
  assert.equal((await post('/v2/ask',site,token,{question,seq:1})).status(),400);
  await page.reload();await page.getByRole('heading',{name:'讨论结果'}).waitFor();
  assert.deepEqual(await page.locator('.conclusion').allTextContents(),['选择周六。','理由成立。','有变化再改。']);
  assert.deepEqual(await page.locator('summary').allTextContents(),['各自的回答','看过其他回答后']);
  await page.getByRole('button',{name:'再问一个问题'}).click();
  await page.getByText('管理连接').click();
  await page.getByRole('button',{name:'断开本机'}).click();
  await page.getByRole('heading',{name:'启动本机助手'}).waitFor();
  assert.equal(await page.locator('pre').textContent(),launch);
  await page.evaluate(()=>{localStorage.setItem('runaway.connector.download','invalid value');});
  await page.reload();
  await page.getByRole('button',{name:'连接这台电脑'}).click();
  await page.getByRole('button',{name:'助手已启动，直接连接'}).waitFor();
  await page.evaluate(()=>{window.denyCopy=true;});
  const denied=page.waitForEvent('download');
  await page.getByRole('link',{name:'下载助手并复制命令'}).click();
  const fallback=await denied;
  await page.getByText(/手动复制下方整行/).waitFor();
  assert.equal(await page.locator('pre').textContent(),'python3 -I ~/Downloads/'+fallback.suggestedFilename());
  assert.equal((await post('/v2/status',site,token,{})).status(),403);
  const confirm=mac.waitForEvent('popup');
  await mac.getByRole('button',{name:'连接这台电脑'}).click();
  const localMac=await confirm;
  await localMac.getByRole('button',{name:/允许连接/}).click();
  await mac.getByRole('textbox').waitFor({timeout:15000});
  assert.equal(await mac.locator('.providers .ready').count(),3);
  await mac.getByText('管理连接').click();
  await mac.getByRole('button',{name:'断开本机'}).click();
  await mac.getByRole('link',{name:'启动 RunAWay'}).waitFor();
  assert.equal(await mac.locator('pre').count(),0);
  if(!process.env.RUNAWAY_LIVE_SITE){
    const desktopRequests=[];
    await mac.route('http://127.0.0.1:8785/**',route=>{
      desktopRequests.push(new URL(route.request().url()).pathname);
      return route.abort('accessdenied');
    });
    await mac.getByRole('button',{name:'已有助手或其他方式'}).click();
    await mac.getByRole('heading',{name:'没有连上 Mac 助手'}).waitFor();
    assert.deepEqual(desktopRequests,['/v2/ready']);
    await mac.getByRole('button',{name:'使用快捷指令或手动助手'}).click();
    await mac.getByRole('button',{name:'手动启动助手'}).waitFor();
  }
  await mac.goto(site+'/ask.html?mac=1');
  await mac.getByRole('heading',{name:'连接这台 Mac'}).waitFor();
  assert.equal(await mac.locator('pre').count(),0);
  assert.equal(await mac.locator('#actions > *').count(),2);
  assert.equal(await mac.evaluate(()=>sessionStorage.getItem('runaway.desktop.pair.v2')),null);
  assert.ok(await mac.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mac.getByRole('button',{name:'遇到问题'}).click();
  await mac.getByRole('button',{name:'其他方式'}).click();
  await mac.waitForURL(site+'/ask.html?manual=1');
  await mac.close();
  assert.deepEqual((await readFile(path.join(tmp,'calls'),'utf8')).trim().split('\n').sort(),['agy','agy','claude','claude','claude','codex','codex']);
  await page.goto(site+'/#ask');
  await page.waitForURL(site+'/ask.html#ask');
  assert.ok(external.every(r=> r.method()==='GET' && !decodeURI(r.url()).includes(question) && !r.postData()));
});
