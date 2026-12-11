import {recordVisit} from './visit.mjs';
import {Session} from '../src/session.mjs';
import {recognize,readConversationFile,pack} from '../src/conversation-import.mjs';
import {clipboardMessages,groupParagraphs} from '../src/clipboard-messages.mjs';
import {copyText,saveFile} from '../src/io.mjs';
import {BOUNDARY,adapters} from '../../../packages/harnesses/index.mjs';
import {makeBundle} from '../../../packages/harnesses/bundle.mjs';

const byId=id=>document.getElementById(id);
const content=byId('content'), actions=byId('actions'), status=byId('status');
const session=new Session();
let draft='', clip=null, request='', answerDraft='', epoch=0;
const budget=768;
const bytes=text=>new TextEncoder().encode(text).length;

function screen(title,hint,home=false){
  if(!home && !history.state?.runawayFlow)history.pushState({runawayFlow:true},'','');
  epoch++;
  content.replaceChildren();actions.replaceChildren();byId('notes').replaceChildren();status.textContent='';
  byId('title').textContent=title;byId('hint').textContent=hint;
  byId('title').focus({preventScroll:true});window.scrollTo(0,0);
}
function append(tag,parent,text){
  const el=document.createElement(tag);el.textContent=text??'';parent.append(el);return el;
}
function action(label,fn){
  const button=append('button',actions,label);
  button.onclick=async()=>{
    const here=epoch;
    button.disabled=true;
    try{await fn();}catch(e){if(epoch===here)status.textContent=e.message;}
    finally{button.disabled=false;}
  };
  return button;
}
function link(label,url){
  const a=append('a',actions,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
}
function textarea(label,value){
  const el=append('textarea',content);el.setAttribute('aria-label',label);el.placeholder=label;el.value=value;return el;
}
function chooser(label,options){
  const el=append('select',content);el.setAttribute('aria-label',label);
  for(const [value,name] of options)el.add(new Option(name,value));
  return el;
}
function code(text){return append('pre',content,text);}
function source(){
  screen('贴一段你和助手的对话','挑一段你纠正过助手的对话，把你在意的事做成短卡，带去下一个聊天。材料留在本页。',true);
  const field=textarea('在这里粘贴对话',draft);
  const file=document.createElement('input');
  file.type='file';file.hidden=true;file.accept='.zip,.json,.jsonl,.md,.txt';content.append(file);
  const next=action(draft.trim()?'用这段对话':'或从文件导入',()=>{
    if(draft.trim()){recordVisit('source');return intake(draft);}
    file.click();
  });
  field.oninput=()=>{draft=field.value;if(draft.trim())recordVisit('input');if(clip?.plain!==draft)clip=null;next.textContent=draft.trim()?'用这段对话':'或从文件导入';status.textContent='';};
  field.onpaste=e=>{
    const plain=e.clipboardData?.getData('text/plain')??'';
    const messages=clipboardMessages(plain,e.clipboardData?.getData('text/html')??'');
    clip=messages?{plain,messages}:null;
  };
  file.onchange=async()=>{
    const selected=file.files[0];if(!selected)return;
    recordVisit('input');recordVisit('source');
    const here=epoch;next.disabled=true;
    try{
      const {chats,raw}=await readConversationFile(selected);
      if(epoch!==here)return;
      if(chats)chooseChat(chats);
      else{draft=raw??'';clip=null;field.value=draft;field.oninput();await intake(draft);}
    }catch(e){if(here===epoch)status.textContent=e.message;}
    finally{file.value='';next.disabled=false;}
  };
}
function chooseChat(chats){
  if(!chats.length)throw Error('文件里没有可用的文字对话。');
  function take(chat){
    const turns=chat.read();
    if(chat.review)return reviewBlocks(turns);
    fromTurns(turns);
  }
  if(chats.length===1)return take(chats[0]);
  screen('想带走哪段对话？','只使用你选中的这一段。');
  const select=chooser('选择一段对话',chats.map((chat,i)=>[String(i),chat.title]));
  action('用这段对话',()=>take(chats[Number(select.value)]));
}
function fromTurns(turns){
  const raw=pack(turns);
  if(bytes(raw)>64000){
    draft=turns.map(t=>(t.role==='user'?'用户：':'助手：')+t.text).join('\n');
    clip=null;source();status.textContent='这段太长了。请在框内只留想提炼的片段。';return;
  }
  prepare(raw);
}
function reviewBlocks(turns){
  const accepted=[];let i=0;
  function step(){
    while(i<turns.length && turns[i].role==='user')accepted.push(turns[i++]);
    if(i===turns.length)return fromTurns(accepted);
    screen('这段是助手说的吗？','文字导出有时混入工具提示。只保留对话原文。');
    code(turns[i].text);
    action('是，保留',()=>{accepted.push(turns[i++]);step();});
    action('跳过这段',()=>{i++;step();});
  }
  step();
}
function labelParts(raw){
  recordVisit('roles');
  const texts=clip?.plain===raw?clip.messages:null;
  const pieces=texts??raw.split(/(\n[ \t]*\n(?:[ \t]*\n)*)/);
  const parts=texts?texts.map((text,i)=>({text,separator:i?'\n\n':''})):
    pieces.flatMap((text,i)=>i%2 || !text.trim()?[]:[{text,separator:i?pieces[i-1]:''}]);
  if(!parts.length)throw Error('请先贴入对话文字。');
  const roles=[];
  function step(){
    if(roles.length===parts.length)return fromTurns(groupParagraphs(parts,roles));
    screen('这段是谁说的？','原文没有标出说话人。相邻段落选同一个人，会保留原来的分段。');
    code(parts[roles.length].text);
    action('我说的',()=>{roles.push('user');step();});
    action('助手说的',()=>{roles.push('assistant');step();});
  }
  step();
}
async function intake(raw){
  let obj;
  if(raw.trimStart().startsWith('{')){try{obj=JSON.parse(raw);}catch{}}
  if(['runaway_mobile_archive','browser_session','portable_expression'].includes(obj?.artifact_type)){
    await session.restore(raw);recordVisit('restored');return result();
  }
  const chats=recognize(raw);if(chats)return chooseChat(chats);
  try{prepare(raw);}catch(e){
    if(!e.message.startsWith('对话请用'))throw e;
    labelParts(raw);
  }
}
function prepare(raw){
  request=session.prepare(raw,'trajectory',budget);answerDraft='';
  recordVisit('ready');
  screen('用哪个聊天工具？','请求会包含下面这段材料。点一下复制并打开聊天，由你粘贴发送。无需 API key。');
  action('用 ChatGPT',()=>launch('https://chatgpt.com/'));
  action('用 Claude',()=>launch('https://claude.ai/new'));
  const labels={user:'我',assistant:'助手',tool:'工具',context:'背景'};
  const excerpt=session.prepared.sources.sources.map(s=>labels[s.role]+'：'+s.text).join('\n\n');
  const preview=code(excerpt);preview.className='excerpt';
}
async function launch(url){
  const writing=copyText(request);
  const tab=window.open('about:blank','_blank');
  if(tab)tab.opener=null;
  try{await writing;}
  catch{
    tab?.close();
    recordVisit('manual_copy');
    screen('复制这段请求','浏览器没有允许自动复制。请复制选中的文字，再打开聊天。');
    const field=textarea('提炼请求',request);field.readOnly=true;field.select();
    action('复制好了，打开聊天',()=>{recordVisit('taken');window.open(url,'_blank','noopener,noreferrer');receive();});
    return;
  }
  recordVisit('taken');
  if(tab && !tab.closed){tab.location.replace(url);receive();return;}
  recordVisit('popup_blocked');
  screen('请求已复制','浏览器拦住了新窗口。打开聊天粘贴发送，复制回复后回到本页。');
  link('打开聊天',url);action('我拿到回复了',receive);
}
function receive(){
  screen('把聊天回复贴回来','整段复制即可，网页会自动核对出处并打开短卡。');
  const field=textarea('在这里粘贴完整回复',answerDraft);
  let timer;
  async function check(){
    if(!field.isConnected || !field.value.trim())return;
    try{
      recordVisit('reply');
      let reply=field.value;
      if(bytes(reply)<=512000){
        const fences=[...reply.matchAll(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gim)];
        if(fences.length===1)reply=fences[0][1];
      }
      session.importAnswer(reply);recordVisit('valid');result();
    }
    catch(e){
      recordVisit('rejected');
      status.textContent=e.message;actions.replaceChildren();
      action('复制修正要求',async()=>{
        const instruction='网页核对结果时提示「'+e.message+'」。请按本对话最初的提炼请求修正，并重新给出完整 JSON。';
        await copyText(instruction);recordVisit('repair');status.textContent='已复制。发回刚才的聊天，再用新回复替换框里的内容。';field.select();
      });
    }
  }
  field.oninput=()=>{answerDraft=field.value;actions.replaceChildren();status.textContent='';clearTimeout(timer);timer=setTimeout(check,220);};
}
function result(){
  const prompt=session.portable?.text??BOUNDARY+session.body+'\n';
  screen(session.answer?.name??'你的随身短卡','读一遍，符合你的意思就复制给下一个助手。');
  code(prompt);
  action('复制短卡',async()=>{
    await copyText(prompt);recordVisit('copied');
    screen('短卡已复制','贴进新聊天就能用。如果想看它从哪句原话里学到了什么，也可以在这里核对。');
    action('导出或分享',options);action('核对这张卡',inspect);
  });
  action('导出或分享',options);
  if(session.answer?.claims.length){
    const notes=byId('notes');
    append('h2',notes,'卡里的判断来自这里');
    const labels={user:'你',assistant:'助手',tool:'工具',context:'背景'};
    const sources=new Map(session.prepared.sources.sources.map(s=>[s.id,s]));
    for(const claim of session.answer.claims){
      append('p',notes,claim.statement);
      for(const e of claim.evidence)append('blockquote',notes,labels[sources.get(e.source_id).role]+'：'+e.quote);
    }
  }
}
function options(){
  screen('想怎么用这张卡？','导出能让项目里的助手读到整张卡。投稿时，你自己挑一条愿意公开的规则。');
  action('导出到项目',exportProject);
  action('贡献一条规则',()=>{
    screen('贡献一条规则','在公开投稿表里写下规则、虚构例子和署名。收录后记入贡献榜。原文和卡不会自动填入。');
    link('打开 GitHub 投稿表','https://github.com/xu2333/RunAWay/issues/new?template=trajectory-pattern.yml');action('回到短卡',result);
  });
}
function exportProject(){
  screen('接进哪个助手？','选你在项目里使用的那个。网页会自动准备对应的文件。');
  const select=chooser('项目里的助手',adapters.map(a=>[a.id,a.label]));
  action('下载安装包',async()=>{
    const adapter=adapters.find(a=>a.id===select.value);
    const {portable}=await session.bundle();
    const bundle=await makeBundle(adapter.id,portable.text,RUNAWAY_HARNESS_SOURCES);
    await saveFile('runaway-'+adapter.id+'.zip',bundle.bytes,'application/zip');
    recordVisit('download');
    screen('接进 '+adapter.label,'解压下载的 ZIP。在解压目录的终端运行下面的命令，把路径换成你的项目目录。');
    code('node install.mjs --project "/path/to/your/project"');action('回到短卡',result);
  });
}
function inspect(){
  screen('短卡从哪里来',session.answer?'下面是每条判断的出处和适用条件。':'这是从文件带回的短卡。原对话没有随卡导出。');
  for(const c of session.answer?.claims??[]){
    append('h2',content,c.statement);append('p',content,[c.scope,...c.conditions,...c.exceptions].join(' · '));
    for(const e of c.evidence){const src=session.prepared.sources.sources.find(s=>s.id===e.source_id);code(src.role+' · '+e.quote+'\n\n'+src.text);}
  }
  for(const u of session.answer?.unknowns??[])append('p',content,u);
  if(session.answer)action('编辑短卡',()=>{
    screen('调整短卡','改成你愿意带走的样子。');const field=textarea('短卡正文',session.body);
    action('保存',async()=>{const old=session.body;session.body=field.value;try{await session.bundle();}catch(e){session.body=old;throw e;}result();});
  });
  action('保存到本机',()=>{
    screen('要留下什么？','短卡可以给下一个助手。私有档案还包含本次原文和引文，适合自己留存。');
    action('只存短卡',async()=>{const {portable}=await session.bundle();await saveFile('portable.json',JSON.stringify(portable,null,2),'application/json');status.textContent='已请求保存短卡。';});
    if(session.answer)action('保存私有档案',async()=>{await session.bundle();await saveFile('runaway.private.json',JSON.stringify(session.archive(),null,2),'application/json');status.textContent='已请求保存私有档案。';});
  });
}
const companion='http://127.0.0.1:8784';
let questionDraft='',disconnect=()=>{};
function route(){
  disconnect();
  if(location.hash==='#ask')return ask();
  if(location.hash==='#card')return source();
  if(RUNAWAY_MUSIC_PREVIEW && location.hash==='#more'){
    screen('音乐与问一圈','',true);
    action('试听配套音乐',()=>{location.hash='music';});
    action('问一圈',()=>{location.hash='ask';});
    return;
  }
  if(RUNAWAY_MUSIC_PREVIEW && location.hash==='#music'){
    screen('配套音乐','本地试听样例，正式曲目待定。',true);
    const player=append('audio',content);
    player.controls=true;
    player.preload='none';
    player.src='./sample.wav';
    player.setAttribute('aria-label','试听配套音乐样例');
    action('从对话做短卡',()=>{location.hash='card';});
    return;
  }
  screen('你想做什么？','用平时的 AI 聊天工具，把对话做成短卡，或一起讨论一个问题。',true);
  action('从对话做短卡',()=>{location.hash='card';});
  if(RUNAWAY_MUSIC_PREVIEW)action('听音乐 · 问一圈',()=>{location.hash='more';});
  else action('问一圈',()=>{location.hash='ask';});
}
function ask(){
  screen('想问三家什么？','ChatGPT、Claude 和 Gemini 先各答一次，再读彼此的答案。最后由你选的秘书用三句话收口。请在已登录三个客户端的电脑上使用。',true);
  const field=textarea('输入你的问题',questionDraft);
  field.oninput=()=>{questionDraft=field.value;};
  action('连接本机',()=>{
    const question=field.value.trim();
    if(!question || Array.from(question).length>4000)throw Error('请填写 1 至 4000 字的问题。');
    const channel=crypto.randomUUID().replaceAll('-','');
    const popup=window.open(companion+'/#'+channel,'_blank');
    screen('连接本机助手','若新标签显示无法连接，请回到这里，按下面两步启动助手。',true);
    append('p',content,'首次使用：下载助手，打开终端运行下面的命令（若保存到了别处，请替换路径）。已启动过的助手只需保持终端开着。');
    code('python3 ~/Downloads/runaway-debate.pyz');
    append('p',content,'需要 macOS 或 Linux、Python 3.9+、Git，以及已安装并登录的 codex、claude、agy 命令。');
    const dl=append('a',actions,'下载本机助手');dl.href='./runaway-debate.pyz';dl.download='runaway-debate.pyz';
    action('已启动，返回问题',()=>{disconnect();ask();});
    if(!popup){status.textContent='浏览器拦住了新标签。请允许弹窗，再返回问题连接。';return;}
    function receive(event){
      if(event.origin!==companion || event.source!==popup || event.data?.channel!==channel)return;
      if(event.data.type==='ready')popup.postMessage({type:'question',channel,question},companion);
      if(event.data.type==='received'){
        disconnect();screen('问题已送到本机','在本机助手标签页选择秘书并开始讨论。',true);
        action('回到本机讨论',()=>popup.focus());
        action('问另一个问题',()=>{questionDraft='';ask();});
      }
    }
    window.addEventListener('message',receive);
    disconnect=()=>{window.removeEventListener('message',receive);disconnect=()=>{};};
  });
}
window.addEventListener('popstate',route);
recordVisit('opened');
route();
