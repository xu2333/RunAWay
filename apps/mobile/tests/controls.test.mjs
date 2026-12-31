// Browser + packaged server, with isolated CLI fixtures. No provider traffic.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:https';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const site='https://zichengxu.com',local='http://127.0.0.1:8785';
const preview=process.env.RUNAWAY_PREVIEW_DIR;
const dist=new URL(preview?'../build/mac-preview/':'../site-dist/',import.meta.url);
const fixture=`#!/usr/bin/env python3
import sys,json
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
with (root/'calls').open('a') as f:f.write(json.dumps([name,prompt,args])+'\\n')
if '"replies":' in prompt:
    if not (root/'failed').exists():
        (root/'failed').touch();sys.exit(1)
    text='["建议周六上午办读书会。","家长和孩子都有时间参加。","如果周六场地不可用，就改到周日。"]'
else:text='模拟回应 '+name
if name=='codex':Path(args[args.index('-o')+1]).write_text(text)
elif name=='claude':print(json.dumps(dict(subtype='success',result=text)))
else:print(json.dumps(dict(status='success',response=text)))
`;
for(const count of (preview?[3]:[3,2,1]))test('available clients, settings and explicit closing retry, installed: '+count,async t=>{
  const tmp=await mkdtemp(join(tmpdir(),'runaway-controls-'));
  t.after(()=>rm(tmp,{force:true,recursive:true}));
  for(const name of ['codex','claude','agy'])await writeFile(join(tmp,name),fixture,{mode:0o700});
  const zip=fileURLToPath(new URL('runaway-debate.pyz',dist));
  const boot=`import sys,os
sys.path.insert(0,sys.argv[1])
import server
server.PORT=0
paths={name:os.path.abspath(name if name!='antigravity' else 'agy') for name in server.NAMES}
for name in list(paths)[int(sys.argv[2]):]:paths[name]=None
with server.serve(client_paths=paths) as http:
 print(http.server_port,flush=True)
 http.serve_forever()`;
  const proc=spawn('python3',['-I','-c',boot,zip,String(count)],{cwd:tmp});
  t.after(()=>proc.kill());
  const [port]=await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('No fixture port');})]);
  const target='http://127.0.0.1:'+Number(port);
  const args=[];
  if(preview){
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=zichengxu.com','-keyout','key.pem','-out','cert.pem'],{cwd:tmp,stdio:'ignore'});
    const web=createServer({key:await readFile(join(tmp,'key.pem')),cert:await readFile(join(tmp,'cert.pem'))},async(req,res)=>{
      if(req.url!=='/runaway/LOCAL-ONLY-arm64.zip')return res.writeHead(404).end();
      res.setHeader('Content-Type','application/zip');
      res.end(await readFile(new URL('LOCAL-ONLY-arm64.zip',dist)));
    });
    await new Promise(r=>web.listen(0,'127.0.0.1',r));
    t.after(()=>{web.close();web.closeAllConnections();});
    args.push('--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP zichengxu.com 127.0.0.1:'+web.address().port);
  }
  const browser=await chromium.launch({args,...(process.env.RUNAWAY_CHROME?{executablePath:process.env.RUNAWAY_CHROME}:{})});
  t.after(()=>browser.close());
  const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1120,height:830},serviceWorkers:'block'});
  await ctx.grantPermissions(['local-network-access'],{origin:site});
  const remote=[];
  await ctx.route('**/*',async route=>{
    const r=route.request(), u=new URL(r.url());
    if(u.origin===site && r.method()==='GET'){
      if(preview && ['/','/coast.png'].includes(u.pathname))
        return route.fulfill({path:join(preview,'../pages',u.pathname==='/'?'index.html':'coast.png')});
      if(preview && u.pathname==='/runaway/LOCAL-ONLY-arm64.zip')return route.continue();
      const file=u.pathname.replace(/^\/runaway\//,'')||'index.html';
      if(['index.html','ask.html','style.css','app.js','icon.svg','LOCAL-ONLY-arm64.zip'].includes(file))
        return route.fulfill({path:fileURLToPath(new URL(file,dist))});
    }
    if(u.origin!==local || u.pathname==='/v2/login'){
      remote.push(r.url());return route.abort();
    }
    const h=await r.allHeaders();
    if(h.origin===local)h.origin='http://127.0.0.1:8784';
    h.host='127.0.0.1:8784';
    const response=await route.fetch({url:target+u.pathname,headers:h,maxRedirects:0});
    await route.fulfill({response});
  });
  const page=await ctx.newPage();
  page.setDefaultTimeout(9500);
  page.on('pageerror',e=>console.error(e.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const shot=async name=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    if(preview)await page.screenshot({path:join(preview,name+'.png'),fullPage:name!=='options'});
  };
  const calls=async()=> (await readFile(join(tmp,'calls'),'utf8')).trim().split('\n').map(line=>JSON.parse(line));
  if(preview){
    await page.goto(site);await shot('home');
    await page.locator('a[href="/runaway/"]').click();
  }else await page.goto(site+'/runaway/');
  await button('让多个 Agent 一起回答').waitFor();
  await shot('start');
  await page.setViewportSize({width:390,height:844});
  await shot('start-mobile');
  await page.setViewportSize({width:1120,height:830});
  if(preview){
    await button('让多个 Agent 一起回答').click();
    const link=page.getByRole('link',{name:'下载 Mac 助手'});
    await link.waitFor();await shot('install');
    const downloaded=page.waitForEvent('download');
    await link.click();
    const zip=await downloaded;
    await zip.saveAs(join(preview,'download.zip'));
    const downloadedBytes=await readFile(await zip.path());
    assert.ok(downloadedBytes.equals(await readFile(new URL('LOCAL-ONLY-arm64.zip',dist))));
    await page.getByText('助手已就绪，可以连接了。').waitFor();
  }else await page.goto(site+'/runaway/ask.html?mac=1');
  const popup=page.waitForEvent('popup');
  await button('连接这台电脑').click();
  const localTab=await popup;
  await localTab.getByRole('combobox').selectOption('codex');
  assert.equal(await localTab.locator('option').count(),count);
  await localTab.getByRole('button',{name:/允许连接/}).click();
  if(count===1){
    await button('从聊天记录整理偏好').waitFor();
    assert.equal(await button('发送问题').count(),0);
    await button('从聊天记录整理偏好').click();
    await page.getByRole('textbox').waitFor();
    await assert.rejects(readFile(join(tmp,'calls')),e=>e.code==='ENOENT');
    return;
  }
  const controls=page.locator('.modelPicker');
  await controls.first().waitFor();
  assert.deepEqual(await controls.allTextContents(),Array(count).fill('Auto'));
  await shot('auto');
  const token=await page.evaluate(()=>sessionStorage.getItem('runaway.desktop.pair.v2'));
  const post=(path,data)=>ctx.request.post(target+'/v2/'+path,{data,headers:{Host:'127.0.0.1:8784',Origin:site,Authorization:'Bearer '+token}});
  assert.equal((await post('summarize',{seq:1})).status(),400);
  assert.equal((await post('ask',{seq:1,question:'?',choices:{codex:{model:'--help',effort:'max'}}})).status(),400);
  for(const [i,id,effort] of [[0,'gpt-6.2-sol','high'],[1,'sonnet','low'],[2,'gemini-4-carbon','high']].slice(0,count)){
    await controls.nth(i).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByLabel('模型').selectOption(id);
    await dialog.getByLabel('推理强度').selectOption(effort);
    if(!i)await shot('options');
    await button('完成').click();
  }
  await page.evaluate(()=>localStorage.setItem('runaway.personal.v1',JSON.stringify({secretary:'codex',text:'PRIVATE_TEST_CARD'})));
  await page.reload();await controls.first().waitFor();
  assert.deepEqual(await controls.allTextContents(),['GPT-6.2 Sol · High','Sonnet · Low','Carbon · High'].slice(0,count));
  await page.getByRole('textbox').fill('这周的亲子读书会，周六还是周日办更合适？');
  await page.setViewportSize({width:390,height:844});await shot('selected-mobile');
  await page.setViewportSize({width:1120,height:830});await shot('selected');
  await button('发送问题').click();
  await button('只重新总结').waitFor();await page.reload();
  await button('只重新总结').waitFor();await shot('retry');
  const first=count*2+1;
  assert.equal((await calls()).length,first);
  assert.equal((await post('summarize',{seq:2,question:'changed'})).status(),400);
  assert.ok(!(await (await post('status',{})).text()).includes('PRIVATE_TEST_CARD'));
  await button('只重新总结').click();
  await page.getByRole('heading',{name:'讨论结果'}).waitFor();await shot('result');
  assert.equal((await post('summarize',{seq:2})).status(),400);
  assert.equal((await post('summarize',{seq:3})).status(),400);
  const log=await calls();
  assert.equal(log.length,first+1);
  if(count===2){
    assert.ok(log.every(([key])=>key!=='agy'));
    assert.match(log[first][1],/两份初答和两份回应/);
  }
  assert.equal(log[first-1][1],log[first][1]);
  assert.ok(log[first][1].includes('PRIVATE_TEST_CARD'));
  assert.ok(log.slice(0,first-1).every(([,p])=>!p.includes('PRIVATE_TEST_CARD')));
  for(const [name,,args] of log){
    const expected={codex:['gpt-6.2-sol','model_reasoning_effort="high"'],claude:['sonnet','--effort','low'],agy:['gemini-4-carbon-high']};
    for(const value of expected[name])assert.ok(args.includes(value),value);
  }
  assert.equal((await post('disconnect',{})).status(),200);
  assert.equal((await post('summarize',{seq:3})).status(),403);
  assert.deepEqual(remote,[]);
  console.log(browser.version(),log.map(([n])=>n).join(' '));
});
