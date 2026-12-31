import {savedCard,forgetCard} from './personal.mjs';
import {preferenceRequest,reviewPreferences,visibleBody} from './preferences.mjs';
import {createAsk} from './ask.mjs';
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
const connectedPage=()=>location.pathname.endsWith('/ask.html');
let activation=null,temporary=[];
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
  activation=null;temporary=[];
  screen('粘贴一段聊天记录','找一段你说过「以后回答短一点，先给结论」这类话的聊天。我们会把你想沿用的要求整理出来。',true);
  append('p',byId('notes'),'这一步不会发送聊天记录。请先删掉不想分享的内容。');
  const field=textarea('粘贴聊天记录',draft);
  field.placeholder='把你说的话和对方的回复一起粘贴到这里';
  const file=document.createElement('input');
  file.type='file';file.hidden=true;file.accept='.zip,.json,.jsonl,.md,.txt';content.append(file);
  const next=action(draft.trim()?'用这段对话':'选择聊天记录文件',()=>{
    if(draft.trim()){recordVisit('source');return intake(draft);}
    file.click();
  });
  field.oninput=()=>{draft=field.value;if(draft.trim())recordVisit('input');if(clip?.plain!==draft)clip=null;next.textContent=draft.trim()?'用这段对话':'选择聊天记录文件';status.textContent='';};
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
  if(!chats.length)throw Error('没找到聊天文字。试试直接复制粘贴。');
  function take(chat){
    const turns=chat.read();
    if(chat.review)return reviewBlocks(turns);
    fromTurns(turns);
  }
  if(chats.length===1)return take(chats[0]);
  screen('选择一段聊天记录','文件里有多段聊天。只会用你选中的这一段。');
  const select=chooser('选择一段对话',chats.map((chat,i)=>[String(i),chat.title]));
  action('用这段对话',()=>take(chats[Number(select.value)]));
}
function fromTurns(turns){
  const raw=pack(turns);
  if(bytes(raw)>64000){
    draft=turns.map(t=>(t.role==='user'?'用户：':'助手：')+t.text).join('\n');
    clip=null;source();status.textContent='文字太多了。留下你提要求的那几句和对方的回复，再试一次。';return;
  }
  prepare(raw);
}
function reviewBlocks(turns){
  const accepted=[];let i=0;
  function step(){
    while(i<turns.length && turns[i].role==='user')accepted.push(turns[i++]);
    if(i===turns.length)return fromTurns(accepted);
    screen('这是 Agent 的回复吗？','如果是系统提示或运行记录，可以跳过。');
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
    screen('这段是谁说的？','这段聊天没有标明谁在说话。请按原来的顺序，逐段选一下。');
    code(parts[roles.length].text);
    action('我说的',()=>{roles.push('user');step();});
    action('Agent 说的',()=>{roles.push('assistant');step();});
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
  session.prepare(raw,'trajectory',budget);
  request=preferenceRequest(session.prepared);answerDraft='';
  recordVisit('ready');
  const labels={user:'我',assistant:'助手',tool:'工具',context:'背景'};
  const excerpt=session.prepared.sources.sources.map(s=>labels[s.role]+'：'+s.text).join('\n\n');
  function manual(){
    screen('让谁帮你整理？','点下面的按钮，网页会复制对话和整理要求。到新打开的聊天里粘贴并发送，再把完整回复复制回来。');
    action('复制并打开 ChatGPT',()=>launch('https://chatgpt.com/'));
    action('复制并打开 Claude',()=>launch('https://claude.ai/new'));
    code(excerpt).className='excerpt';
  }
  if(!connectedPage())return manual();
  return ask.prepareCard({prompt:request,excerpt,manual,back:source,accept:importReply,
    clear:()=>{session.reset();draft=request=answerDraft='';clip=activation=null;},
    display:next=>{activation=next;result();}});
}
async function launch(url){
  const writing=copyText(request);
  const tab=window.open('about:blank','_blank');
  if(tab)tab.opener=null;
  try{await writing;}
  catch{
    tab?.close();
    recordVisit('manual_copy');
    screen('请手动复制下面的文字','浏览器没能自动复制。复制选中的内容，再打开新聊天粘贴并发送。');
    const field=textarea('要发给聊天工具的内容',request);field.readOnly=true;field.select();
    action('复制好了，打开聊天',()=>{recordVisit('taken');window.open(url,'_blank','noopener,noreferrer');receive();});
    return;
  }
  recordVisit('taken');
  if(tab && !tab.closed){tab.location.replace(url);receive();return;}
  recordVisit('popup_blocked');
  screen('内容已复制','浏览器拦住了新窗口。点下面的按钮打开聊天，粘贴并发送。收到回复后，完整复制回来。');
  link('打开聊天',url);action('我拿到回复了',receive);
}
function importReply(value){
  recordVisit('reply');
  let reply=value;
  if(bytes(reply)<=512000){
    const fences=[...reply.matchAll(/^```(?:json)?[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gim)];
    if(fences.length===1)reply=fences[0][1];
  }
  const review=reviewPreferences(reply,session.prepared);
  if(review.answer)session.importAnswer(JSON.stringify(review.answer));
  temporary=review.temporary;
  recordVisit('valid');
}
function receive(){
  screen('把完整回复粘贴到这里','在刚打开的聊天里粘贴并发送。等对方答完，复制整条回复，回到这里粘贴。');
  const field=textarea('请粘贴对方的回复，不用修改格式',answerDraft);
  let timer;
  async function check(){
    if(!field.isConnected || !field.value.trim())return;
    try{
      importReply(field.value);result();
    }
    catch(e){
      recordVisit('rejected');
      status.textContent=e.message;actions.replaceChildren();
      action('复制修正要求',async()=>{
        const instruction='网页核对结果时提示「'+e.message+'」。请按本对话最初的提炼请求修正，并重新给出完整 JSON。';
        await copyText(instruction);recordVisit('repair');status.textContent='已复制修改要求。在刚才的聊天里粘贴并发送，再把新回复粘贴到这里。';field.select();
      });
    }
  }
  field.oninput=()=>{answerDraft=field.value;actions.replaceChildren();status.textContent='';clearTimeout(timer);timer=setTimeout(check,220);};
}
function result(exportOnly=false){
  if(!session.answer && !session.portable){
    screen(temporary.length?'这次的要求':'还没找到明确的偏好',
      temporary.length?'还不确定你以后是否也想这样，所以没有保存为长期偏好。':'试试你说过「以后也这样」的对话。已有偏好没有改变。');
    for(const quote of temporary)append('blockquote',content,quote);
    action('换一段对话',()=>{
      session.reset();draft=request=answerDraft='';clip=null;source();
    });
    return;
  }
  const prompt=session.portable?.text??BOUNDARY+session.body+'\n';
  const activate=activation && !exportOnly;
  screen('你的偏好',activate?
    '保存后会替换旧偏好。只有 '+activation.name+' 总结时会收到这段话。共用电脑请勿保存。':
    '复制到新聊天的开头，就能让 Agent 参考这些要求。');
  code(visibleBody(prompt));
  if(temporary.length)append('p',byId('notes'),'仅限这次的要求已略过。');
  if(activate){
    action('保存偏好并去提问',()=>activation.use(prompt));
    action('复制或导出',()=>result(true));
  }else{
    action('复制这段话',async()=>{
      await copyText(prompt);recordVisit('copied');
      screen('偏好已复制','打开新聊天，把这段话粘贴到你的问题前面。你也可以查看每条偏好对应的原话。');
      action('导出或分享',options);action('核对这张卡',inspect);
    });
    action('导出或分享',options);
  }
}
function options(){
  screen('想怎么用这张卡？','你可以把整份说明放进自己的项目，也可以挑一条愿意公开的建议投稿。');
  action('导出到项目',exportProject);
  action('贡献一条规则',()=>{
    screen('贡献一条规则','GitHub 投稿对所有人可见。请用虚构的例子说明你的建议。网页不会自动填入原对话或偏好说明。收录后会在贡献榜署名。');
    link('打开 GitHub 投稿表','https://github.com/xu2333/RunAWay/issues/new?template=trajectory-pattern.yml');action('回到短卡',result);
  });
}
function exportProject(){
  screen('项目里用哪个 Agent？','选好后，下载适合它的文件。');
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
  screen('查看偏好的出处',session.answer?'逐条看看你当时说了什么，以及这条要求适用于哪些情况。':'这是从文件带回的短卡。原对话没有随卡导出。');
  for(const c of session.answer?.claims??[]){
    append('h2',content,c.statement);append('p',content,[c.scope,...c.conditions,...c.exceptions].join(' · '));
    for(const e of c.evidence){const src=session.prepared.sources.sources.find(s=>s.id===e.source_id);code(src.role+' · '+e.quote+'\n\n'+src.text);}
  }
  for(const u of session.answer?.unknowns??[])append('p',content,u);
  if(session.answer)action('编辑短卡',()=>{
    screen('调整短卡','删掉只适用于上次任务的要求，留下以后还想用的部分。');const field=textarea('短卡正文',session.body);
    action('保存',async()=>{const old=session.body;session.body=field.value;try{await session.bundle();}catch(e){session.body=old;throw e;}result();});
  });
  action('保存到本机',()=>{
    screen('要留下什么？','只想在新聊天里用这些偏好，选「只存短卡」。私有档案还包含原聊天记录，请勿转发。');
    action('只存短卡',async()=>{const {portable}=await session.bundle();await saveFile('portable.json',JSON.stringify(portable,null,2),'application/json');status.textContent='已请求保存短卡。';});
    if(session.answer)action('保存私有档案',async()=>{await session.bundle();await saveFile('runaway.private.json',JSON.stringify(session.archive(),null,2),'application/json');status.textContent='已请求保存私有档案。';});
  });
}
const ask=createAsk({screen,append,action,textarea,content,actions,status,notes:byId('notes')});
function route(){
  ask.leave();
  if(connectedPage() && location.hash!=='#card')return ask.open();
  if(location.hash==='#ask'||location.hash==='#accounts')return location.replace('./ask.html'+location.hash);
  if(location.hash==='#card')return source();
  screen('你想做什么？','',true);
  function entry(title,description,fn){
    const button=action('',fn);
    button.className='entry';
    button.setAttribute('aria-label',title);
    append('strong',button,title);
    append('small',button,description);
  }
  entry('让新 Agent 了解我的偏好','把你在聊天里反复提过的要求整理成一段话。下次换个 Agent，直接粘贴就能用。',()=>{
    if(location.origin==='https://zichengxu.com')location.href='./ask.html#card';
    else location.hash='card';
  });
  entry('让多个 Agent 一起回答','让 ChatGPT、Claude 和 Gemini 讨论同一个问题，最后用三句话给你建议。',()=>{location.href='./ask.html';});
  if(savedCard()){
    const notes=byId('notes');
    const clear=append('a',notes,'删除本浏览器保存的短卡');clear.href='#forget';
    clear.className='manage';
    clear.onclick=e=>{
      e.preventDefault();
      screen('删除短卡？','只清除这个浏览器保存的短卡，不影响已导出的文件。');
      action('确认删除',()=>{forgetCard();route();});action('返回',route);
    };
  }
}
window.addEventListener('popstate',route);
recordVisit('opened');
route();
