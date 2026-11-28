// Run on the owner's machine. Select actual receipt numbers; no need to re-enter a message.
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import {editBook,json,ledger} from './owner_task_store.mjs';
import {receiptPath,event} from './owner_task_hook.mjs';
import {replay} from '../web/dist/owner-task-study.mjs';

export async function review(book,slot,ask,show){
  const study=(await ledger.validate(await json(book))).study;
  const task=replay(study)[slot-1];
  if(!task?.launch || task.close || task.missing)throw Error('Choose an open, launched slot');
  const receipt=await json(receiptPath(book,task.enrollment.task_id));
  const messages=receipt.messages;
  show(task.enrollment.request);
  messages.forEach((m,i)=>show('['+(i+1)+'] '+m.kind+' '+m.at+'\n'+m.text));
  const additions=[];
  const add=(type,fields)=>additions.push(event(slot,type,fields));
  const get=async(label,options)=>{
    const value=(await ask(label+' ['+options.join('/')+'] ')).trim();
    if(!options.includes(value))throw Error('Invalid selection. Review was not saved.');
    return value;
  };
  let deliveryIndex=task.delivery ? messages.findIndex((m,i)=>
    m.kind==='assistant' && task.delivery.evidence==='Local receipt '+(i+1)+' (assistant): '+m.text) : -1;
  if(task.delivery && deliveryIndex<0)throw Error('Private delivery receipt does not match this review');
  let delivered=task.delivery?.delivered_at??task.delivery?.at;
  if(!delivered){
    const candidates=messages.flatMap((m,i)=>m.kind==='assistant'?[String(i+1)]:[]);
    if(!candidates.length){show('Waiting for a client Stop receipt.');return;}
    const choice=await get('第一份实际交付是哪条？只有澄清或进度消息可选 pending', ['pending',...candidates]);
    if(choice==='pending')return;
    deliveryIndex=Number(choice)-1;
    const m=messages[deliveryIndex];
    delivered=m.at;
    add('deliver',{evidence:'Local receipt '+choice+' (assistant): '+m.text,delivered_at:m.at});
  }
  if(!task.observation){
    const use=[];
    for(const [i,rule] of study.plan.rules.entries()){
      const opp=task.enrollment.opportunities[i].value;
      if(['none','unclear'].includes(opp)){
        use.push({id:rule.id,value:opp==='none'?'not_applicable':'unclear',evidence:task.enrollment.opportunities[i].evidence});
      }else{
        const value=await get(rule.text+' —— 第一份交付是否落实？',['yes','no','unclear']);
        const evidence=(await ask('请指出交付里的动作、遗漏或无法判断的原因：')).trim();
        if(!evidence)throw Error('Supply a basis for the rating');
        use.push({id:rule.id,value,evidence});
      }
    }
    add('observe',{use});
  }
  const cutoff=Date.parse(delivered)+7*86400000;
  const observedCorrections=new Set(task.corrections.map(m=>m.message_id));
  let closing=false, pending=false;
  for(const [i,m] of messages.entries()){
    if(i<=deliveryIndex||m.kind!=='user'||Date.parse(m.at)>cutoff)continue;
    const message_id=task.enrollment.task_id+'-'+m.turn;
    if(observedCorrections.has(message_id))continue;
    const kind=await get('用户消息 '+(i+1)+' 对已有交付的作用',['correction','acceptance','other','pending']);
    if(kind==='pending'){pending=true;break;}
    if(kind==='acceptance'){add('close',{basis:'owner_acceptance',evidence:m.text});closing=true;break;}
    if(kind==='correction'){
      const rule_ids=(await ask('涉及偏好 ID（空格分开，可留空） '+study.plan.rules.map(r=>r.id).join('/')+' ')).trim().split(/\s+/).filter(Boolean);
      add('correction',{message_id,message_at:m.at,evidence:m.text,rule_ids});
    }
  }
  if(!closing && !pending && Date.now()>=cutoff){
    const choice=await get('已满七天，已核全七天内的反馈？',['pending','complete_window']);
    if(choice==='complete_window'){
      const evidence=(await ask('完整观察七天的依据：')).trim();
      if(!evidence)throw Error('Supply evidence for complete follow-up');
      add('close',{basis:choice,evidence});closing=true;
    }
  }
  // A later turn can arrive while the reviewer is reading. Never close from a stale snapshot.
  if(additions.length)await editBook(book,async current=>{
    if(current.events.filter(e=>e.slot===slot).length!==study.events.filter(e=>e.slot===slot).length)
      throw Error('This slot changed during review; reopen it');
    if(closing && (await json(receiptPath(book,task.enrollment.task_id))).messages.length!==messages.length)
      throw Error('A new receipt arrived; reopen review');
    for(const a of additions)current.events.push({...a,at:new Date().toISOString()});
  });
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const ui=createInterface({input:process.stdin,output:process.stdout});
  try{
    const book=process.argv[2];
    let slot=Number(process.argv[3]);
    if(!slot){
      const tasks=replay((await ledger.validate(await json(book))).study);
      const open=tasks.filter(t=>t.launch&&!t.close&&!t.missing);
      if(!open.length){console.log('目前没有待复核任务。');}
      else{
        for(const t of open)console.log(t.enrollment.slot,t.enrollment.request.slice(0,100));
        slot=open.length===1?open[0].enrollment.slot:Number(await ui.question('复核哪一题？ '));
        if(!open.some(t=>t.enrollment.slot===slot))throw Error('Choose a pending slot');
      }
    }
    if(slot)await review(book,slot,q=>ui.question(q),console.log);
  }
  finally{ui.close();}
}
