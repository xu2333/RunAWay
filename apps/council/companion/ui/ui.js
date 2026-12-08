const site='https://zichengxu.com', host=window.opener;
const el=id=>document.getElementById(id);
const names={codex:'ChatGPT',claude:'Claude',antigravity:'Gemini'};
let question='',token=sessionStorage.getItem('debate');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function show(job){
  el('title').textContent=job.conclusion?'秘书结论':job.failed?'讨论未完成':'问一圈';
  el('status').textContent=job.stage;
  const box=el('result');box.replaceChildren();
  for(const line of job.conclusion??[]){
    const p=document.createElement('p');p.textContent=line;box.append(p);
  }
  for(const [field,label] of [['answers','独立回答'],['replies','回应分歧']]){
    if(!job[field])continue;
    const details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent=label; details.append(summary);
    for(const [key,value] of Object.entries(job[field])){
      const h=document.createElement('h3'),p=document.createElement('p');
      h.textContent=names[key];p.textContent=value;details.append(h,p);
    }
    box.append(details);
  }
}
async function watch(){
  try{
    while(true){
      const response=await fetch('/status',{headers:{Authorization:'Bearer '+token}});
      if(!response.ok)throw Error('本机没有这次讨论记录，请返回官网重新连接。');
      const job=await response.json();show(job);
      if(job.done)return;
      await pause(1500);
    }
  }catch(e){el('status').textContent=e.message+' 可刷新查看已开始的讨论。';}
}
const channel=location.hash.slice(1);
if(host && /^[a-f0-9]{32}$/.test(channel)){
  sessionStorage.removeItem('debate');token=null;
  window.addEventListener('message',function receive(event){
    if(event.origin!==site || event.source!==host || event.data?.channel!==channel || event.data?.type!=='question')return;
    if(typeof event.data.question!=='string'||!event.data.question.trim()||Array.from(event.data.question).length>4000)return;
    window.removeEventListener('message',receive);
    question=event.data.question;
    history.replaceState(null,'','/');
    el('question').textContent=question;el('controls').hidden=false;el('title').textContent='确认你的问题';el('status').textContent='';
    host.postMessage({type:'received',channel},site);
    window.opener=null;
  });
  host.postMessage({type:'ready',channel},site);
}else if(token){watch();}
el('start').onclick=async()=>{
  el('start').disabled=true;
  token??=crypto.randomUUID().replaceAll('-','');
  sessionStorage.setItem('debate',token);
  try{
    const res=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({question,secretary:el('secretary').value})});
    if(!res.ok)throw Error((await res.json()).error||'本机请求失败');
    el('controls').hidden=true;await watch();
  }catch(e){el('status').textContent=e.message;el('start').disabled=false;}
};
