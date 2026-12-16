// The website receives a short-lived local session capability, never provider credentials.
const base='http://127.0.0.1:8784';
const names={codex:'ChatGPT',claude:'Claude',antigravity:'Gemini'};
const labels={ready:'已登录',signedOut:'待登录',unknown:'无法核实',unsupported:'请检查计费方式',missing:'未安装'};
const installs={codex:'https://developers.openai.com/codex/cli/',claude:'https://code.claude.com/docs/en/quickstart',antigravity:'https://antigravity.google/docs/install/?tab=cli'};
const commands={codex:'codex login',claude:'claude auth login --claudeai',antigravity:'agy login'};
const id='runaway.pair.v2';
const valid=t=>typeof t==='string'&&/^[0-9a-f]{64}$/.test(t);

export function createAsk({screen,append,action,textarea,content,actions,status,notes}){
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
      body:JSON.stringify(data),signal:AbortSignal.timeout(25000)}).then(async res=>{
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
  function setup(){
    show('连接三个账号','首次使用请在这台电脑上启动本机助手。已经启动过，直接连接即可。');
    providers({codex:'pending',claude:'pending',antigravity:'pending'});
    append('p',content,'下载后，在终端运行下面一行，保持终端打开。');
    append('pre',content,'python3 ~/Downloads/runaway-debate.pyz');
    action('连接这台电脑',pair);
    const dl=append('a',actions,'下载本机助手');dl.href='./runaway-debate.pyz';dl.download='runaway-debate.pyz';
    append('p',notes,'适用于 Mac 或 Linux，需要 Python 3.9+ 和 Git。三家通过各自官方客户端登录，官网不接收密码、验证码或 API key。');
  }
  function pair(){
    const channel=crypto.randomUUID().replaceAll('-','');
    const popup=window.open(base+'/#'+channel,'_blank');
    if(!popup){status.textContent='请允许官网打开本机确认页。';return;}
    leave();
    status.textContent='请在本机确认页允许连接。若无法打开，请启动最新版助手后重新连接。';
    function receive(e){
      if(e.origin!==base||e.source!==popup||e.data?.channel!==channel)return;
      if(e.data.type==='ready-v2')popup.postMessage({type:'pair',channel},base);
      if(e.data.type==='ready')status.textContent='请关闭旧版助手，下载并启动新版后再连接。';
      if(e.data.type==='paired'&&valid(e.data.token)){
        sessionStorage.setItem(id,e.data.token);open();
      }
    }
    window.addEventListener('message',receive);
    detach=()=>window.removeEventListener('message',receive);
  }
  function providers(states){
    const group=append('div',content);group.className='providers';
    for(const [key,name] of Object.entries(names)){
      const item=append('div',group);item.className=states[key];
      append('strong',item,name);
      append('span',item,labels[states[key]]||'待连接');
    }
  }
  async function open(){
    if(window.top!==window.self||location.origin!=='https://zichengxu.com'){
      show('请打开官网','本机订阅只向官网的独立标签页开放。');
      const link=append('a',actions,'在官网问一圈');link.href='https://zichengxu.com/#ask';link.target='_blank';link.rel='noopener noreferrer';return;
    }
    if(!valid(sessionStorage.getItem(id)))return setup();
    const g=show('正在连接','检查本机状态，不会发出问题。');
    try{
      const state=await request('status');
      if(g!==generation)return;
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
        const key=Object.keys(names).find(k=>states[k]!=='ready');
        if(!key && !login && location.hash!=='#accounts')return compose(seq,states,secretary);
        content.replaceChildren();actions.replaceChildren();notes.replaceChildren();
        providers(states);
        if(login){
          status.textContent='请在 '+names[login]+' 的官方窗口完成登录。若没有弹出窗口，可在终端运行下面的命令。';
          append('pre',content,commands[login]);
          action('检查登录',()=>accounts(seq));
          timer=setTimeout(()=>poll().catch(e=>{if(g===generation)failed(e);}),3000);
          return;
        }
        if(!key){
          status.textContent='三家都已登录。断开后可重新选择秘书，不会退出三家账号。';
          action('去提问',()=>{history.replaceState(null,'','#ask');compose(seq,states,secretary);});
          action('断开本机',async()=>{await request('disconnect');sessionStorage.removeItem(id);setup();});
          return;
        }
        const name=names[key], state=states[key];
        if(state==='missing'){
          status.textContent='请先安装 '+name+' 的官方客户端。安装后请重新启动本机助手。';
          const a=append('a',actions,'查看安装说明');a.href=installs[key];a.target='_blank';a.rel='noopener noreferrer';
        }else if(state==='signedOut'){
          status.textContent='下一步，在 '+name+' 的官方页面登录订阅账号。';
          action('打开 '+name+' 官方登录',async()=>{await request('login',{provider:key});if(g===generation)await accounts(seq);});
        }else{
          status.textContent='无法确认 '+name+' 使用兼容的订阅登录。请在官方客户端检查账号和计费方式。';
        }
        if(failedLogin===key || state==='unknown'||state==='missing'||state==='unsupported'){
          append('p',notes,'也可以在终端完成官方登录，再检查状态。');
          append('pre',notes,commands[key]);
        }
        action('重新检查',()=>accounts(seq));
      };
      await poll();
    }catch(e){if(g===generation)failed(e);}
  }
  function compose(seq,states,secretary){
    const g=show('问一圈','三家各自回答，再互读并回应。最后由 '+names[secretary]+' 用三句话总结。');
    providers(states);
    const field=textarea('输入你的问题',draft);field.oninput=()=>{draft=field.value;};
    field.focus({preventScroll:true});
    append('p',notes,'每题最多 7 次订阅调用。三家都会收到问题和全部初答，秘书还会收到三份回应。用量以各家设置为准。');
    const settings=append('a',notes,'管理连接');settings.href='#accounts';settings.className='manage';
    action('问一圈',async()=>{
      const question=field.value.trim();
      if(!question||Array.from(question).length>4000)throw Error('请填写 1 至 4000 字的问题。');
      field.disabled=true;settings.hidden=true;status.textContent='正在核对登录并提交…';
      try{
        await request('ask',{question,seq:seq+1});
        if(g!==generation)return;
        draft='';await open();
      }catch(e){if(g===generation)failed(e);}
    });
  }
  function result({job,seq,secretary}){
    const g=show(job.conclusion?'秘书结论':job.failed?'讨论未完成':'问一圈',names[secretary]+' 总结 · '+job.stage);
    for(const line of job.conclusion??[])append('p',content,line).className='conclusion';
    for(const [field,label] of [['answers','独立回答'],['replies','回应分歧']]){
      if(!job[field])continue;
      const details=append('details',content);append('summary',details,label);
      for(const [key,text] of Object.entries(job[field])){
        append('h3',details,names[key]);append('p',details,text);
      }
    }
    if(job.done){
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
  return {open,leave};
}
