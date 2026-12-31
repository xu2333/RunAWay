// The website receives a short-lived local session capability, never provider credentials.

import {modelPicker,modelPayload} from './models.mjs';
import {savedCard,enableCard,forgetCard} from './personal.mjs';

const macBundle=RUNAWAY_MAC_BUNDLE;
const names={codex:'ChatGPT',claude:'Claude',antigravity:'Gemini'};
const labels={ready:'已登录',signedOut:'待登录',unknown:'无法核实',unsupported:'请检查计费方式',missing:'未安装'};
const installs={codex:'https://developers.openai.com/codex/cli/',claude:'https://code.claude.com/docs/en/quickstart',antigravity:'https://antigravity.google/docs/install/?tab=cli'};
const clients={codex:'Codex CLI',claude:'Claude Code',antigravity:'Antigravity CLI'};
const commands={codex:'codex login',claude:'claude auth login --claudeai',antigravity:'agy login'};

const valid=t=>typeof t==='string'&&/^[0-9a-f]{64}$/.test(t);

export function createAsk({screen,append,action,textarea,content,actions,status,notes}){
  let desktop,base,id,cardFlow=null,cardVersion=0,catalog=null,partial=false;
  // Stay in the same document while pairing so a transcript never needs browser storage.
  function changeHelper(search){
    if(!cardFlow)return location.assign('./ask.html'+search);
    history.replaceState(null,'','./ask.html'+search+'#card');
    return open();
  }
  function selectHelper(){
    desktop=location.search==='?mac=1';
    base=desktop?'http://127.0.0.1:8785':'http://127.0.0.1:8784';
    id=desktop?'runaway.desktop.pair.v2':'runaway.pair.v2';
  }
  let draft='',generation=0,timer,detach=()=>{};
  function leave(){
    generation++;clearTimeout(timer);detach();detach=()=>{};
  }
  function show(title,hint){
    leave();screen(title,hint,true);
    return generation;
  }
  function request(path,data={}){
    return fetch(base+'/v2/'+path,{method:'POST',redirect:'error',credentials:'omit',
      headers:{Authorization:'Bearer '+sessionStorage.getItem(id),'Content-Type':'application/json'},
      body:JSON.stringify(data),signal:AbortSignal.timeout(path==='extract'?210000:25000)}).then(async res=>{
      if(res.status===403){sessionStorage.removeItem(id);throw Error('连接已过期，请重新连接。');}
      if(!res.ok)throw Error((await res.json()).error||'请重新连接本机。');
      return res.json();
    });
  }
  function failed(err){
    show('连接中断','请确认本机助手仍在运行，并允许 Chrome 访问本地网络。若已提交问题，刷新只查询进度。');
    status.textContent=err.name==='Error'?err.message:'没有收到本机回复。';
    action('重新检查',open);
    action('查看连接步骤',setup);
  }
  // Store only the random basename suffix. Never paste arbitrary storage into a command.
  const fileKey='runaway.connector.download';
  const macKey='runaway.mac.paired';
  function desktopSteps(wait=false){
    const g=show('连接 Mac 助手',wait?'解压后把 RunAWay 拖到「应用程序」并打开。助手只查找已安装的客户端。':'打开 RunAWay，等窗口显示「助手已就绪」再连接。');
    append('p',content,'如果 Chrome 询问是否允许访问本地网络，请点「允许」。');
    action('连接这台电脑',()=>pair('desktop'));
    action('遇到问题',()=>{
      show('检查本机助手','请保持 RunAWay 窗口打开，允许 Chrome 连接本地网络。没有找到可用客户端时，也可以手动做卡。');
      action('返回连接',()=>desktopSteps());
      if(macBundle)action('重新下载',downloadDesktop);
      else action('其他方式',()=>changeHelper('?manual=1'));
    });
    append('p',notes,'连接后，只需登录还没登录的账号。密码和验证码只在官方页面填写。');
    if(!wait)return;
    status.textContent='等待助手启动…';
    let tries=0;
    async function poll(){
      if(g!==generation)return;
      try{
        const r=await fetch(base+'/v2/ready',{method:'POST',redirect:'error',credentials:'omit',
          headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(3000)});
        if(r.ok && (await r.json()).ready && g===generation){
          status.textContent='助手已就绪，可以连接了。';return;
        }
      }catch{}
      if(g!==generation)return;
      if(++tries<60)timer=setTimeout(poll,3000);
      else status.textContent='助手准备好后，点「连接这台电脑」。';
    }
    timer=setTimeout(poll,2000);
  }
  function downloadDesktop(){
    const g=show('先装好 Mac 助手','只需安装一次，就能用这台 Mac 上的订阅，无需 API key。');
    const list=append('ol',content);list.className='installSteps';
    for(const [title,detail] of [
      ['打开下载的压缩包','把 RunAWay 拖到「应用程序」，双击打开。'],
      ['等助手显示「已就绪」','只使用本机已有的官方客户端，没装的会跳过。'],
      ['回到这里连接','选择谁来总结，再登录还没登录的账号。']
    ]){
      const li=append('li',list);
      append('strong',li,title);append('small',li,detail);
    }
    function afterDownload(){
      if(g!==generation)return;
      history.replaceState(null,'','./ask.html?mac=1'+(cardFlow?'#card':''));
      selectHelper();desktopSteps(true);
    }
    const link=append('a',actions,'下载 Mac 助手');
    link.href='./'+macBundle;link.download=macBundle;
    link.onclick=()=>setTimeout(afterDownload,0);
    action('已安装，直接连接',()=>{
      history.replaceState(null,'','./ask.html?mac=1'+(cardFlow?'#card':''));
      selectHelper();pair('desktop');
    });
    append('p',notes,'适用于 Apple 芯片 Mac'+(macBundle.startsWith('LOCAL-')?' · 仅本机预览':''));
  }
  async function architecture(){
    try{return (await navigator.userAgentData?.getHighEntropyValues(['architecture']))?.architecture;}
    catch{return undefined;}
  }
  async function setup(){
    if(desktop)return desktopSteps();
    try{
      if(!location.search && localStorage.getItem('runaway.desktop.paired')==='1')
        return changeHelper('?mac=1');
    }catch{}
    if(!/Mac/.test(navigator.platform)||navigator.maxTouchPoints>1)return manual();
    if(macBundle && location.search!=='?manual=1'){
      const g=generation,arch=await architecture();
      if(g!==generation)return;
      if(arch==='arm')return downloadDesktop();
    }
    let paired=false;
    try{paired=localStorage.getItem(macKey)==='1';}catch{}
    if(paired)return launchMac(true);
    if(location.search==='?manual=1')return legacyOptions();
    firstMac();
  }
  function firstMac(){
    show('先打开 RunAWay 助手','它让网页用你自己的账号提问，密码不用交给 RunAWay。');
    append('p',content,'在 Mac 上按 ⌘ + 空格，输入 RunAWay，按回车。看到「助手已就绪」后，回到这里连接。');
    action('已打开，连接助手',()=>{
      history.replaceState(null,'','./ask.html?mac=1'+(cardFlow?'#card':''));
      selectHelper();pair('desktop');
    });
    action('找不到 RunAWay？',installMac);
  }
  function installMac(){
    show('还没装 RunAWay？','Mac 助手暂时还不能直接下载。'+(cardFlow?'你可以用平时的聊天窗口整理偏好。':'你可以先看一个例子，了解几个助手怎样一起回答问题。'));
    if(cardFlow)action('用聊天窗口整理偏好',manualCard);
    else action('先看一个例子',example);
    action('高级设置',advancedMac);
  }
  function example(){
    show('读书会定在哪天？','示例 · 不会发送问题或使用你的订阅');
    append('p',content,'假设你问「周六有 20 人能来，周日有 16 人能来，但周六只有 12 个座位。怎么选？」');
    append('h3',content,'两个助手分别考虑');
    append('p',content,'一个看报名人数，建议周六。另一个看座位，提醒大家周六有 8 人坐不下。');
    append('h3',content,'讨论后的建议');
    append('p',content,'如果周日能坐下 16 人，就选周日。虽然少了 4 人报名，但实际能多来 4 人。如果周六能换到 20 人的场地，就改选周六。');
    action('返回连接',firstMac);
    action('高级设置',advancedMac);
  }
  function advancedMac(){
    const g=show('用 Mac 的「快捷指令」启动助手','这是另一种连接方式，不需要安装 RunAWay 应用。');
    append('p',content,'这种方式适合已经装好 Python、Git 和官方命令行工具的用户，需要允许快捷指令运行脚本。它不会帮你安装这些工具。');
    const link=append('a',actions,'下载 Mac 快捷指令');
    link.href='./RunAWay.shortcut';link.download='RunAWay.shortcut';
    link.onclick=()=>setTimeout(()=>{if(g===generation)launchMac(false);},0);
    action('其他连接方式',legacyOptions);
  }
  function launchMac(returning){
    const g=show(returning?'启动本机助手':'把助手加到「快捷指令」',returning?
      '已在运行可以直接连接。首次启动后可在 Mac 菜单栏停止。':
      '点 Chrome 右上角的下载箭头，打开刚下载的 RunAWay。');
    if(!returning)append('p',content,'在弹出的窗口里查看内容，点「添加快捷指令」。然后回到这里，点「启动 RunAWay」。');
    const link=append('a',actions,'启动 RunAWay');
    link.href='shortcuts://run-shortcut?name=RunAWay';
    link.onclick=()=>setTimeout(()=>{if(g===generation)waitMac();},0);
    action('已有助手或其他方式',optionsMac);
    append('p',notes,'若系统提示脚本已停用，可在「快捷指令 → 设置 → 高级」查看权限。该权限影响所有快捷指令。也可保留设置，选择其他方式。');
  }
  async function optionsMac(){
    // Probe only after the visitor chooses an existing helper. No token or account lookup.
    const g=show('正在查找助手','如 Chrome 询问是否允许访问本地网络，请点「允许」。这里只检查本机助手是否已打开。');
    action('使用快捷指令或手动助手',legacyOptions);
    try{
      const r=await fetch('http://127.0.0.1:8785/v2/ready',{method:'POST',redirect:'error',credentials:'omit',
        headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(25000)});
      if(r.ok && (await r.json()).ready===true && g===generation)return changeHelper('?mac=1');
    }catch{}
    if(g!==generation)return;
    show('没有连上 Mac 助手','请打开 RunAWay。若刚才点了拒绝，请在 Chrome 地址栏左侧的网站设置中允许本地网络访问，再试一次。');
    action('重新检查',optionsMac);
    action('使用快捷指令或手动助手',legacyOptions);
  }
  function legacyOptions(){
    show('选择连接方式','如果本机助手已经运行，可以直接连接。若保留脚本停用设置，也可以手动启动。');
    action('助手已启动，直接连接',()=>pair());
    action('手动启动助手',manual);
  }
  function waitMac(){
    const g=show('等待本机助手','请在系统提示中确认运行，再回到 Chrome。如有提示，请允许官网访问本地网络。');
    append('p',notes,'运行期间可在 Mac 菜单栏停止快捷指令。五分钟未配对会自动结束。');
    action('已启动，直接连接',()=>pair('mac'));
    action('遇到问题',()=>{
      show('助手没有启动？','在「快捷指令」中查找 RunAWay。若提示脚本已停用，相关权限在「快捷指令 → 设置 → 高级」，也可以保留设置并改用手动方式。');
      action('重新下载快捷指令',installMac);
      action('手动启动助手',manual);
    });
    let tries=0;
    async function poll(){
      try{
        const res=await fetch(base+'/v2/ready',{method:'POST',redirect:'error',credentials:'omit',
          headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(2500)});
        if(res.ok&&(await res.json()).ready===true){
          if(g!==generation)return;
          show('助手已就绪','下一步，在本机确认账号用量并选择由谁总结。');
          action('连接这台电脑',()=>pair('mac'));
          append('p',notes,'官网收不到三家的密码、验证码或 API key。');
          return;
        }
      }catch{}
      if(g!==generation)return;
      if(++tries<45)timer=setTimeout(poll,1500);
      else status.textContent='未检测到助手。请检查「快捷指令」中是否有名为 RunAWay 的指令并已在运行，或点「遇到问题」。';
    }
    poll();
  }
  function manual(){
    let saved;
    try{saved=localStorage.getItem(fileKey);}catch{}
    if(/^[a-f0-9]{8}$/.test(saved??''))return start(saved);
    welcome();
  }
  function welcome(){
    const g=show('连接你自己的订阅','让 ChatGPT、Claude 和 Gemini 一起回答。用量计入你的账号，无需填写密钥。');
    const suffix=crypto.randomUUID().slice(0,8);
    append('p',content,'首次使用，把助手保存到「下载」文件夹。按钮会同时复制这行启动命令。');
    append('pre',content,command(suffix)).className='launch';
    const dl=append('a',actions,'下载助手并复制命令');
    dl.href='./runaway-debate.pyz';dl.download=filename(suffix);
    dl.onclick=async()=>{
      // Let the browser handle the download even when clipboard access is denied.
      let copied=false;
      try{
        copied=await Promise.race([navigator.clipboard.writeText(command(suffix)).then(()=>true),
          new Promise(resolve=>setTimeout(()=>resolve(false),1800))]);
      }catch{}
      if(g===generation)start(suffix,copied);
    };
    action('助手已启动，直接连接',pair);
    append('p',notes,'需要 Mac 或 Linux、Python 3.9+ 和 Git。连接后会逐个检查官方客户端，跳过未安装的客户端。');
  }
  function filename(suffix){return 'runaway-debate-'+suffix+'.pyz';}
  function command(suffix){return 'python3 -I ~/Downloads/'+filename(suffix);}
  function start(suffix,copied){
    const mac=/Mac/.test(navigator.platform);
    show('启动本机助手',copied===true?'命令已复制。下载完成后，按下面两步操作。':
      copied===false?'请手动复制下方整行，再按下面两步操作。':
      '助手还在运行？直接连接即可。若已关闭，请在终端重新运行下面一行。');
    append('pre',content,command(suffix)).className='launch';
    const steps=append('ol',content);steps.className='launchSteps';
    append('li',steps,mac?'按 ⌘ 空格，搜索「终端」并打开。按 ⌘ V 粘贴命令，再按回车。':'打开终端，粘贴上方命令并按回车。');
    append('li',steps,'看到「已就绪」后保持终端打开，回到此页连接。');
    action('连接这台电脑',()=>pair(suffix));
    action('重新下载',welcome);
    append('p',notes,'如果找不到文件，在终端输入 python3 -I 和一个空格，把下载的 .pyz 文件拖进去，再按回车。');
  }
  function pair(suffix){
    const channel=crypto.randomUUID().replaceAll('-','');
    const popup=window.open(base+'/#'+channel,'_blank');
    if(!popup){status.textContent='请允许官网打开本机确认页。';return;}
    leave();
    status.textContent='请在新窗口确认使用自己的订阅。如 Chrome 询问，请允许访问本地网络。若无法打开，请先启动助手。';
    function receive(e){
      if(e.origin!==base||e.source!==popup||e.data?.channel!==channel)return;
      if(e.data.type==='ready-v2')popup.postMessage({type:'pair',channel},base);
      if(e.data.type==='ready')status.textContent='请关闭旧版助手，下载并启动新版后再连接。';
      if(e.data.type==='paired'&&valid(e.data.token)){
        try{
          if(suffix==='desktop')localStorage.setItem('runaway.desktop.paired','1');
          else localStorage.removeItem('runaway.desktop.paired');
          if(suffix==='mac')localStorage.setItem(macKey,'1');
          else if(suffix && suffix!=='desktop')localStorage.setItem(fileKey,suffix);
        }catch{}
        sessionStorage.setItem(id,e.data.token);open();
      }
    }
    window.addEventListener('message',receive);
    detach=()=>window.removeEventListener('message',receive);
  }
  function providers(states,editable=false){
    const group=append('div',content);group.className='providers';
    for(const [key,name] of Object.entries(names)){
      const item=append('div',group);item.className=states[key];
      append('strong',item,name);
      append('span',item,labels[states[key]]||'待连接');
      if(editable && states[key]==='ready' && catalog?.[key])modelPicker(item,key,name,catalog[key]);
    }
  }
  async function open(){
    selectHelper();
    if(window.top!==window.self||location.origin!=='https://zichengxu.com'){
      show('请打开官网','本机订阅只向官网的独立标签页开放。');
      const link=append('a',actions,'在官网问一圈');link.href='https://zichengxu.com/runaway/ask.html';link.target='_blank';link.rel='noopener noreferrer';return;
    }
    if(!valid(sessionStorage.getItem(id)))return setup();
    const g=show('正在连接','检查本机状态，不会发出问题。');
    try{
      const state=await request('status');
      if(g!==generation)return;
      cardVersion=state.cardVersion??0;
      catalog=state.catalog??null;
      partial=state.partialCouncil===true;
      if(cardFlow){
        if(state.job.stage && !state.job.done){
          show('本机助手正在工作','等当前任务结束后再提炼，未发送新请求。');
          action('重新检查',open);action('手动做卡',manualCard);return;
        }
        if(cardVersion!==1){
          show('本机助手需要更新','当前版本只能讨论。请退出旧版并打开新版助手，或手动做卡。');
          action('重新连接',()=>{sessionStorage.removeItem(id);return setup();});
          action('手动做卡',manualCard);return;
        }
        return accounts(state.seq);
      }
      if(state.job.stage && (!state.job.done||location.hash!=='#accounts'))return result(state);
      await accounts(state.seq);
    }catch(err){if(g===generation)failed(err);}
  }
  async function accounts(seq){
    const g=show('检查订阅登录','正在读取本机客户端的登录状态。');
    try{
      const poll=async()=>{
        const {states,secretary,login,failedLogin}=await request('accounts');
        if(g!==generation)return;
        const installed=Object.keys(names).filter(k=>!partial || states[k]!=='missing');
        if(partial && !installed.includes(secretary)){
          show('这位秘书暂不可用','请换用本机已有的客户端，也可以手动做卡。');
          action('重选秘书',async()=>{await request('disconnect');sessionStorage.removeItem(id);setup();});
          action('手动做卡',cardFlow?manualCard:()=>{location.hash='card';});
          return;
        }
        const key=(cardFlow?[secretary]:installed).find(k=>states[k]!=='ready');
        if(cardFlow && !key && !login)return confirmCard(seq,secretary);
        if(!key && !login && location.hash!=='#accounts')return compose(seq,states,secretary);
        content.replaceChildren();actions.replaceChildren();notes.replaceChildren();
        providers(states);
        document.getElementById('hint').textContent='用自己的订阅登录，无需 API key。';
        if(login){
          status.textContent='请在 '+names[login]+' 的官方窗口完成登录。完成后会自动检查。';
          action('检查登录',()=>accounts(seq));
          timer=setTimeout(()=>poll().catch(e=>{if(g===generation)failed(e);}),3000);
          return;
        }
        if(!key){
          status.textContent='已连接 '+installed.map(k=>names[k]).join('、')+'。断开后可以重新选择谁来总结，不会退出你的账号。';
          action('去提问',()=>{history.replaceState(null,'','#ask');compose(seq,states,secretary);});
          action('断开本机',async()=>{await request('disconnect');sessionStorage.removeItem(id);history.replaceState(null,'','#ask');setup();});
          return;
        }
        const name=names[key], state=states[key];
        if(desktop && state==='missing'){
          status.textContent='请重新打开 Mac 助手，检查本机已有的客户端。';
        }else if(state==='missing'){
          status.textContent='要连接 '+name+'，请安装 '+clients[key]+'。安装后返回此处重新检查。';
          const a=append('a',actions,'安装 '+clients[key]);a.href=installs[key];a.target='_blank';a.rel='noopener noreferrer';
        }else if(state==='signedOut'){
          status.textContent='下一步，在 '+name+' 的官方页面登录订阅账号。';
          action('打开 '+name+' 官方登录',async()=>{await request('login',{provider:key});if(g===generation)await accounts(seq);});
        }else{
          status.textContent='无法确认 '+name+' 使用兼容的订阅登录。请在官方客户端检查账号和计费方式。';
        }
        if(state!=='missing' && (failedLogin===key || state==='unknown'||state==='unsupported')){
          if(desktop)append('p',notes,'请确认所选账号可用，完成官方浏览器授权后点「重新检查」。');
          else{
            append('p',notes,'也可以在终端完成官方登录，再检查状态。');
            append('pre',notes,commands[key]);
          }
        }
        action('重新检查',()=>accounts(seq));
      };
      await poll();
    }catch(e){if(g===generation)failed(e);}
  }
  function manualCard(){
    const flow=cardFlow;
    leave();cardFlow=null;flow.manual();
  }
  function prepareCard(flow){
    cardFlow=flow;
    selectHelper();
    if(!desktop && !location.search){
      try{
        if(localStorage.getItem('runaway.desktop.paired')==='1')
          history.replaceState(null,'','./ask.html?mac=1#card');
      }catch{}
      selectHelper();
    }
    if(valid(sessionStorage.getItem(id)))return open();
    if(desktop){
      show('先打开 RunAWay 助手','在 Mac 上按 ⌘ + 空格，输入 RunAWay，按回车。连接后你可以先检查对话，再发送给选好的助手。');
      action('连接这台电脑',()=>pair('desktop'));
      action('手动做卡',manualCard);return;
    }
    show('从对话里找出你的偏好','连接自己的账号，让你选的助手来整理。你也可以自己复制到聊天窗口。');
    append('pre',content,flow.excerpt).className='excerpt';
    action('连接订阅自动提炼',setup);
    action('手动做卡',manualCard);
  }
  function confirmCard(seq,secretary){
    const flow=cardFlow;
    const g=show('用 '+names[secretary]+' 提炼短卡','下方对话只发给这位秘书，使用 1 次订阅。请先移除敏感信息。');
    if(catalog?.[secretary])modelPicker(content,secretary,names[secretary],catalog[secretary]);
    append('pre',content,flow.excerpt).className='excerpt';
    action('自动提炼',async()=>{
      if(g!==generation)return;
      actions.replaceChildren();
      content.querySelector('.modelPicker')?.setAttribute('disabled','');
      status.textContent='秘书正在提炼，请保留本页。不会自动重试。';
      try{
        const {answer}=await request('extract',{seq:seq+1,prompt:flow.prompt,secretary,...modelPayload(catalog,[secretary])});
        if(g!==generation)return;
        flow.accept(answer);
        cardFlow=null;
        flow.display({name:names[secretary],use:text=>{
          enableCard(secretary,text);
          flow.clear();
          history.replaceState(null,'','#ask');
          return open();
        }});
      }catch(e){
        if(g!==generation)return;
        show('短卡未启用','未替换已有短卡，也没有自动重试。');
        status.textContent=e.name==='Error'?e.message:'没有收到完整回复，请检查本机连接。';
        action('返回对话',flow.back);action('手动做卡',manualCard);
      }
    });
    action('手动做卡',manualCard);
  }
  function manageCard(seq,states,secretary){
    show('我的短卡','只在这个浏览器中保存。删除后，后续提问不再带上这张卡。');
    const card=savedCard();
    if(card){
      append('p',content,'绑定秘书 · '+names[card.secretary]);
      append('pre',content,card.text);
      action('删除短卡',()=>{forgetCard();compose(seq,states,secretary);});
      const replace=append('a',notes,'换一张卡');replace.href='#card';replace.className='manage';
    }else action('从对话做短卡',()=>{location.hash='card';});
    action('返回提问',()=>compose(seq,states,secretary));
  }
  function compose(seq,states,secretary){
    const participants=Object.keys(names).filter(k=>states[k]==='ready');
    if(participants.length<2){
      const others=Object.keys(names).filter(k=>k!==secretary).map(k=>names[k]).join(' 或 ');
      show('目前只连上了 '+names[secretary],'要让多个助手一起回答，还需要连接 '+others+'。');
      append('p',content,'你现在就可以让 '+names[secretary]+' 从旧对话中整理出你的偏好，带到下一次聊天。');
      action('从旧对话提炼偏好',()=>{location.hash='card';});
      action('管理连接',()=>{location.hash='accounts';});
      return;
    }
    const count=participants.length,group=participants.map(k=>names[k]).join('、');
    const g=show('问一圈',group+'各自回答，再互读并回应。最后由 '+names[secretary]+' 用三句话总结。');
    providers(states,true);
    if(!catalog)append('p',content,'当前助手使用默认模型。更新助手后可以选择模型和推理强度，也能单独重试总结。');
    const saved=savedCard();
    const card=cardVersion===1 && saved?.secretary===secretary?saved:null;
    if(card){
      append('p',content,'已启用短卡 · 仅在总结时把整张卡发给 '+names[secretary]+'，按问题选用相关偏好。');
    }else if(saved){
      append('p',content,cardVersion!==1?'助手需更新，暂不带卡。':'这张卡仅供 '+names[saved.secretary]+' 使用，本次不带卡。');
    }
    const field=textarea('输入你的问题',draft);field.oninput=()=>{draft=field.value;};
    field.focus({preventScroll:true});
    append('p',notes,'每个助手都会看到问题和其他助手的回答。'+names[secretary]+' 还会看到后续讨论。每次提问最多使用 '+(count*2+1)+' 次订阅额度。');
    const settings=append('a',notes,'管理连接');settings.href='#accounts';settings.className='manage';
    async function submit(useCard){
      const question=field.value.trim();
      if(!question||Array.from(question).length>4000)throw Error('请填写 1 至 4000 字的问题。');
      if(g!==generation||field.disabled)return;
      if(useCard && JSON.stringify(savedCard())!==JSON.stringify(card)){
        compose(seq,states,secretary);
        status.textContent='本机短卡已更改，请确认后再提问。';return;
      }
      content.querySelectorAll('.modelPicker').forEach(button=>button.disabled=true);
      field.disabled=true;settings.hidden=true;actions.replaceChildren();status.textContent='正在核对登录并提交…';
      try{
        await request('ask',{question,seq:seq+1,...(count===2?{participants}:{}),...modelPayload(catalog,participants),...(useCard?{card:card.text,secretary}:{})});
        if(g!==generation)return;
        draft='';await open();
      }catch(e){if(g===generation)failed(e);}
    }
    action('问一圈',()=>submit(Boolean(card)));
    if(card)action('这次不带卡',()=>submit(false));
    else if(!saved && cardVersion===1)action('从旧对话提炼偏好',()=>{location.hash='card';});
    if(saved){
      const manage=append('a',notes,'查看或删除短卡');manage.href='#manage';manage.className='manage';
      manage.onclick=e=>{e.preventDefault();if(!field.disabled)manageCard(seq,states,secretary);};
    }
  }
  function result({job,seq,secretary}){
    const retry=job.failed && job.canRetry;
    const g=show(retry?'只差最后的总结':job.conclusion?'秘书结论':job.failed?'讨论未完成':'问一圈',
      retry?'已保留全部初答和回应。重试只调用 '+names[secretary]+' 一次。':names[secretary]+' 总结 · '+job.stage);
    if(retry)append('p',notes,job.stage);
    if(job.personalized&&job.conclusion)append('p',notes,'已向秘书提供短卡。是否采用取决于问题。');
    for(const line of job.conclusion??[])append('p',content,line).className='conclusion';
    for(const [field,label] of [['answers','独立回答'],['replies','回应分歧']]){
      if(!job[field])continue;
      const details=append('details',content);append('summary',details,label);
      for(const [key,text] of Object.entries(job[field])){
        append('h3',details,names[key]);append('p',details,text);
      }
    }
    if(job.done){
      if(retry)action('只重新总结',async()=>{
        if(g!==generation)return;
        actions.replaceChildren();
        status.textContent='正在提交总结请求…';
        try{
          await request('summarize',{seq:seq+1});
          if(g===generation)await open();
        }catch(e){if(g===generation)failed(e);}
      });
      action('再问一个问题',()=>accounts(seq));
      return;
    }
    status.textContent='可以刷新查看进度，不会重新发起讨论。';
    timer=setTimeout(refresh,1000);
    async function refresh(){
      try{
        const next=await request('status');
        if(g!==generation)return;
        if(next.job.stage===job.stage&&!next.job.done)timer=setTimeout(refresh,1300);
        else result(next);
      }catch(e){if(g===generation)failed(e);}
    }
  }
  return {open,prepareCard,leave:()=>{leave();cardFlow=null;}};
}
