import {visibleBody} from './preferences.mjs';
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
    show('连接中断','请保持电脑上的 RunAWay 开着。如果已经提过问题，可以刷新查看进度，不会重复提问。');
    status.textContent=err.name==='Error'?err.message:'没有收到本机回复。';
    action('重新检查',open);
    action('查看连接步骤',setup);
  }
  // Store only the random basename suffix. Never paste arbitrary storage into a command.
  const fileKey='runaway.connector.download';
  const macKey='runaway.mac.paired';
  function desktopSteps(wait=false){
    const g=show('连接这台 Mac',wait?'解压后，把 RunAWay 拖进「应用程序」，再双击打开。':'在「应用程序」里打开 RunAWay。看到「助手已就绪」后，回到这里点「连接这台电脑」。');
    append('p',content,'如果 Chrome 询问是否允许访问本地网络，请点「允许」。');
    action('连接这台电脑',()=>pair('desktop'));
    action('遇到问题',()=>{
      show('检查本机助手','如果没看到连接窗口，请检查 RunAWay 是否还开着，并在 Chrome 网站设置中允许访问本地网络。');
      action('返回连接',()=>desktopSteps());
      if(macBundle)action('重新下载',downloadDesktop);
      else action('其他方式',()=>changeHelper('?manual=1'));
    });
    append('p',notes,'连接时不会发送问题。需要登录时，请在对应服务的官网输入密码和验证码。');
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
    const g=show('在 Mac 上安装 RunAWay','装好后，网页就能通过这台 Mac 使用你自己的订阅。');
    const list=append('ol',content);list.className='installSteps';
    for(const [title,detail] of [
      ['打开下载的压缩包','把 RunAWay 拖到「应用程序」，双击打开。'],
      ['等助手显示「已就绪」','RunAWay 只使用这台 Mac 已安装的工具，不会替你安装其他软件。'],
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
    action('已安装，直接连接',connectMac);
    append('p',notes,'适用于 Apple 芯片 Mac'+(macBundle.startsWith('LOCAL-')?' · 仅本机预览':''));
  }
  async function architecture(){
    try{return (await navigator.userAgentData?.getHighEntropyValues(['architecture']))?.architecture;}
    catch{return undefined;}
  }
  function isMobile(){
    return /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Mac/.test(navigator.platform) && navigator.maxTouchPoints>1);
  }
  function canConnect(){return !isMobile() && !/Win/.test(navigator.platform);}
  function isMac(){return /Mac/.test(navigator.platform) && !isMobile();}
  async function setup(){
    if(desktop)return desktopSteps();
    try{
      if(!location.search && localStorage.getItem('runaway.desktop.paired')==='1')
        return changeHelper('?mac=1');
    }catch{}
    if(!isMac())return manual(!cardFlow && !location.search);
    if(macBundle && location.search!=='?manual=1'){
      const g=generation,arch=await architecture();
      if(g!==generation)return;
      if(arch==='arm')return downloadDesktop();
    }
    let paired=false;
    try{paired=localStorage.getItem(macKey)==='1';}catch{}
    if(paired)return launchMac(true);
    if(location.search==='?manual=1')return legacyOptions();
    if(cardFlow){
      show('用 Mac 上的 RunAWay 整理','如果装过 RunAWay，请在「应用程序」里打开它，再回来连接。连接后还能检查一次聊天内容。');
      action('连接这台 Mac',connectMac);
      action('改用聊天窗口整理',manualCard);
      return;
    }
    discussionIntro();
  }
  function discussionIntro(){
    show('看看它们怎么讨论','读书会定在周六还是周日？两个 Agent 选了不同的日子。听完对方的理由，谁改了主意？');
    action('看读书会示例',example);
    if(isMac()){
      action('连接这台 Mac',connectMac);
      append('p',notes,'Mac 版暂未开放下载。如果你已经装好 RunAWay，在「应用程序」里打开它，连接后就能用自己的订阅提问。');
    }else{
      if(canConnect())action('连接这台电脑',()=>manual());
      append('p',notes,'看示例不用登录。想问自己的问题，需要在 Mac 或 Linux 电脑上连接 RunAWay。');
    }
  }
  function connectMac(){
    history.replaceState(null,'','./ask.html?mac=1'+(cardFlow?'#card':''));
    selectHelper();pair('desktop');
  }
  function example(){
    show('读书会定在哪天？','这是写好的示例，不会发送问题，也不占用你的订阅额度。');
    append('p',content,'周六有 20 人报名，但只有 12 个座位。周日有 16 人报名，正好坐满。');
    append('h3',content,'各自的回答');
    append('p',content,'第一位建议周六，因为想来的人更多。第二位选周日，因为周六有 8 人坐不下。');
    append('h3',content,'看过对方的理由后');
    append('p',content,'第一位改选周日，但提醒大家，换个大一点的场地也许能让更多人来。');
    append('h3',content,'最后的建议');
    append('p',content,'定在周日。虽然报名的人少了 4 个，实际能来的人却多了 4 个。如果周六能换到 20 人的场地，就改到周六。');
    action('返回',discussionIntro);
    if(isMac())action('高级设置',advancedMac);
  }
  function advancedMac(){
    const g=show('用「快捷指令」连接 Mac','如果没有安装 RunAWay 应用，可以用 Mac 自带的「快捷指令」启动连接。');
    append('p',content,'这种方式适合已经装好 Python、Git 和官方命令行工具的用户，需要允许快捷指令运行脚本。它不会帮你安装这些工具。');
    const link=append('a',actions,'下载 Mac 快捷指令');
    link.href='./RunAWay.shortcut';link.download='RunAWay.shortcut';
    link.onclick=()=>setTimeout(()=>{if(g===generation)launchMac(false);},0);
    action('其他连接方式',legacyOptions);
  }
  function launchMac(returning){
    const g=show(returning?'启动本机助手':'添加 RunAWay 快捷指令',returning?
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
    action('手动启动助手',()=>manual());
  }
  function waitMac(){
    const g=show('等待本机助手','请在系统提示中确认运行，再回到 Chrome。如有提示，请允许官网访问本地网络。');
    append('p',notes,'运行期间可在 Mac 菜单栏停止快捷指令。五分钟未配对会自动结束。');
    action('已启动，直接连接',()=>pair('mac'));
    action('遇到问题',()=>{
      show('助手没有启动？','在「快捷指令」中查找 RunAWay。若提示脚本已停用，相关权限在「快捷指令 → 设置 → 高级」，也可以保留设置并改用手动方式。');
      action('重新下载快捷指令',advancedMac);
      action('手动启动助手',()=>manual());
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
  function manual(firstVisit=false){
    let saved;
    try{saved=localStorage.getItem(fileKey);}catch{}
    if(/^[a-f0-9]{8}$/.test(saved??''))return start(saved);
    if(firstVisit)return discussionIntro();
    welcome();
  }
  function welcome(){
    const g=show('连接你自己的订阅','这种连接方式需要用到终端。提问会使用你自己的订阅额度。');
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
    if(!popup){status.textContent='浏览器拦住了连接窗口。请允许本站打开弹出式窗口，再试一次。';return;}
    leave();
    status.textContent='请在新窗口选择账号并允许连接。如果 Chrome 询问是否允许访问本地网络，请点「允许」。';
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
      show('请打开官网','请在新标签页里打开 RunAWay 官网，再连接这台电脑。');
      const link=append('a',actions,'打开官网');link.href='https://zichengxu.com/runaway/ask.html';link.target='_blank';link.rel='noopener noreferrer';return;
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
          show('本机助手正在工作','请等上个问题处理完再试。这段聊天还没有发送。');
          action('重新检查',open);action('用聊天窗口整理',manualCard);return;
        }
        if(cardVersion!==1){
          show('本机助手需要更新','当前版本只能讨论问题。可以换用新版 RunAWay，或直接在聊天窗口整理偏好。');
          action('重新连接',()=>{sessionStorage.removeItem(id);return setup();});
          action('用聊天窗口整理',manualCard);return;
        }
        return accounts(state.seq);
      }
      if(state.job.stage && (!state.job.done||location.hash!=='#accounts'))return result(state);
      await accounts(state.seq);
    }catch(err){if(g===generation)failed(err);}
  }
  async function accounts(seq){
    const g=show('检查登录状态','正在查看这台电脑上有哪些账号可以用。');
    try{
      const poll=async()=>{
        const {states,secretary,login,failedLogin}=await request('accounts');
        if(g!==generation)return;
        const installed=Object.keys(names).filter(k=>!partial || states[k]!=='missing');
        if(partial && !installed.includes(secretary)){
          show('暂时无法连接 '+names[secretary],'可以换一个已登录的 Agent，或用平时的聊天窗口整理偏好。');
          action('换个 Agent',async()=>{await request('disconnect');sessionStorage.removeItem(id);setup();});
          action('用聊天窗口整理',cardFlow?manualCard:()=>{location.hash='card';});
          return;
        }
        const key=(cardFlow?[secretary]:installed).find(k=>states[k]!=='ready');
        if(cardFlow && !key && !login)return confirmCard(seq,secretary);
        if(!key && !login && location.hash!=='#accounts')return compose(seq,states,secretary);
        content.replaceChildren();actions.replaceChildren();notes.replaceChildren();
        providers(states);
        document.getElementById('hint').textContent='需要登录时，请在对应服务的官网操作。这里不会要求你输入密码。';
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
      show('用这台 Mac 整理聊天记录','在「应用程序」里双击 RunAWay，再回到这里点「连接这台电脑」。连接时不会发送聊天记录。');
      action('连接这台电脑',()=>pair('desktop'));
      action('用聊天窗口整理',manualCard);return;
    }
    if(!canConnect())return manualCard();
    show('怎么整理这段对话？','可以把下面的内容复制到 ChatGPT 或 Claude，再把回复贴回来。装过 RunAWay 的话，也可以自动整理。');
    append('pre',content,flow.excerpt).className='excerpt';
    action('用聊天窗口整理',manualCard);
    action(isMac()?'用已安装的 RunAWay 整理':'连接这台电脑',setup);
  }
  function confirmCard(seq,secretary){
    const flow=cardFlow;
    const g=show('让 '+names[secretary]+' 整理偏好','确认后，下面的聊天记录只会发给 '+names[secretary]+'，会用掉一次订阅额度。发送前请删掉敏感信息。');
    if(catalog?.[secretary])modelPicker(content,secretary,names[secretary],catalog[secretary]);
    append('pre',content,flow.excerpt).className='excerpt';
    action('发送并整理',async()=>{
      if(g!==generation)return;
      actions.replaceChildren();
      content.querySelector('.modelPicker')?.setAttribute('disabled','');
      status.textContent='正在整理你的要求。请先不要关闭这个页面。';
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
        show('短卡未启用','之前保存的偏好没有变。网页没有自动重试。');
        status.textContent=e.name==='Error'?e.message:'没有收到完整回复，请检查本机连接。';
        action('返回对话',flow.back);action('用聊天窗口整理',manualCard);
      }
    });
    action('用聊天窗口整理',manualCard);
  }
  function manageCard(seq,states,secretary){
    show('我的短卡','只在这个浏览器中保存。删除后，后续提问不再带上这张卡。');
    const card=savedCard();
    if(card){
      append('p',content,'这份说明只会交给 '+names[card.secretary]);
      append('pre',content,visibleBody(card.text));
      action('删除短卡',()=>{forgetCard();compose(seq,states,secretary);});
      const replace=append('a',notes,'换一张卡');replace.href='#card';replace.className='manage';
    }else action('从聊天记录整理偏好',()=>{location.hash='card';});
    action('返回提问',()=>compose(seq,states,secretary));
  }
  function compose(seq,states,secretary){
    const participants=Object.keys(names).filter(k=>states[k]==='ready');
    if(participants.length<2){
      const others=Object.keys(names).filter(k=>k!==secretary).map(k=>names[k]).join(' 或 ');
      show('已连接 '+names[secretary],'要让它们互相讨论，还需要连接 '+others+'。');
      append('p',content,'你也可以先让 '+names[secretary]+' 把你在聊天里提过的要求整理成一段话。');
      action('从聊天记录整理偏好',()=>{location.hash='card';});
      action('管理连接',()=>{location.hash='accounts';});
      return;
    }
    const count=participants.length,group=participants.map(k=>names[k]).join('、');
    const g=show('你想问什么？',group+' 会分别回答，再看过彼此的答案补充意见。最后由 '+names[secretary]+' 用三句话总结。');
    providers(states,true);
    if(!catalog)append('p',content,'当前助手使用默认模型。更新助手后可以选择模型和推理强度，也能单独重试总结。');
    const saved=savedCard();
    const card=cardVersion===1 && saved?.secretary===secretary?saved:null;
    if(card){
      append('p',content,'总结时，只有 '+names[secretary]+' 会收到你的偏好卡，供回答时参考。');
    }else if(saved){
      append('p',content,cardVersion!==1?'请先更新 RunAWay。本次回答不会使用你的偏好。':'这张卡仅供 '+names[saved.secretary]+' 使用。本次回答不会使用你的偏好。');
    }
    const field=textarea('输入你的问题',draft);field.oninput=()=>{draft=field.value;};
    field.focus({preventScroll:true});
    append('p',notes,'大家都会看到你的问题和第一轮回答。'+names[secretary]+' 还会看到大家的补充意见。每次提问最多使用 '+(count*2+1)+' 次订阅额度。');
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
    action('发送问题',()=>submit(Boolean(card)));
    if(card)action('不带偏好发送',()=>submit(false));
    else if(!saved && cardVersion===1)action('从聊天记录整理偏好',()=>{location.hash='card';});
    if(saved){
      const manage=append('a',notes,'查看或删除短卡');manage.href='#manage';manage.className='manage';
      manage.onclick=e=>{e.preventDefault();if(!field.disabled)manageCard(seq,states,secretary);};
    }
  }
  function result({job,seq,secretary}){
    const retry=job.failed && job.canRetry;
    const g=show(retry?'只差最后的总结':job.conclusion?'讨论结果':job.failed?'讨论未完成':'正在讨论',
      retry?'前两轮的回答都还在。点「只重新总结」，只会再请 '+names[secretary]+' 总结一次。':names[secretary]+' 总结 · '+job.stage);
    if(retry)append('p',notes,job.stage);
    if(job.personalized&&job.conclusion)append('p',notes,'已把偏好说明交给 '+names[secretary]+' 参考。');
    for(const line of job.conclusion??[])append('p',content,line).className='conclusion';
    for(const [field,label] of [['answers','各自的回答'],['replies','看过其他回答后']]){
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
