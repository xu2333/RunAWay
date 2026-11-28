// Client command hook. stdin and the private sidecar never go into the worker brief.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {editBook,json,replaceJSON} from './owner_task_store.mjs';
import {replay} from '../web/dist/owner-task-study.mjs';

export const sessionKey=(h,id)=>createHash('sha256').update(h+'\0'+id).digest('hex');
export const receiptPath=(book,key)=>join(dirname(book),'project-intake',key+'.json');
const utc=()=>new Date().toISOString();
export const event=(slot,type,fields)=>({slot,type,id:randomUUID(),at:utc(),...fields});
const optional=async path=>{try{return await json(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}};

// The private, versioned rubric is evaluated before looking up the allocated arm.
// When the task gives no matching evidence the conservative result is unclear.
export function opportunities(rules,rubric,prompt){
  return rules.map(({id})=>{
    if(!Object.hasOwn(rubric,id))throw Error('Missing local opportunity rubric');
    for(const {pattern,value} of rubric[id]){
      if(!['explicit','context','none'].includes(value))throw Error('Invalid opportunity category');
      const match=new RegExp(pattern,'iu').exec(prompt);
      if(match?.[0])return {id,value,evidence:'Local intake v1 matched '+JSON.stringify(match[0])};
    }
    return {id,value:'unclear',evidence:'No decisive pre-work evidence in the request under local intake v1.'};
  });
}
export async function handle(config,harness,input){
  const {cwd,session_id:id,hook_event_name:name}=input;
  if(!cwd||!id||!['codex','claude'].includes(harness))return;
  if(!['SessionStart','UserPromptSubmit','Stop'].includes(name))return;
  // Native subagent events and out-of-scope projects cannot consume a slot.
  if(input.agent_id||input.agent_type)return;
  if(config.projects.length && !config.projects.some(p=>resolve(p)===resolve(cwd)))return;
  if(!config.projects.length && !config.marker)throw Error('Choose projects or a first-message marker');
  const key=sessionKey(harness,id), path=receiptPath(config.book,key);
  const fresh=path+'.fresh';
  if(name==='SessionStart'){
    if(input.source!=='startup')return;
    await mkdir(dirname(path),{recursive:true,mode:0o700});
    try{await writeFile(fresh,'1',{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
    return;
  }
  const msgId=input.turn_id || input.prompt_id;
  const state=await optional(path);
  const token=await optional(fresh);
  if(!state && !token)return;
  if(!state && name==='Stop')return;
  if(!state && config.marker && !input.prompt?.startsWith(config.marker)){
    await rm(fresh,{force:true});return;
  }
  return editBook(config.book,async study=>{
    let receipt=await optional(path);
    const tasks=replay(study);
    const task=tasks.find(t=>t.enrollment.task_id===key);
    if(task?.close||task?.missing)return;
    if(task?.delivery && Date.now()>Date.parse(task.delivery.delivered_at??task.delivery.at)+7*86400000)return;
    if(!task){
      if(name!=='UserPromptSubmit'||!input.prompt?.trim())return;
      if(tasks.length>=20){await rm(fresh,{force:true});return;}
      if(!await optional(fresh))return;
      if(receipt && (receipt.initial!==input.prompt || (msgId && receipt.firstId!==msgId)))
        throw Error('An earlier registration needs local review');
      const rows=opportunities(study.plan.rules,config.rubric,input.prompt);
      const slot=tasks.length+1;
      const firstId=msgId||randomUUID();
      receipt={harness,cwd,initial:input.prompt,firstId,turn:firstId,messages:[]};
      await replaceJSON(path,receipt);
      study.events.push(event(slot,'enroll',{task_id:key,request:input.prompt,opportunities:rows}));
      study.events.push(event(slot,'launch',{session:key,harness,model:input.model||'unknown',
        exposure:'unknown',evidence:'Native submit hook prepared the assigned context. Client consumption unverified.'}));
      return study.plan.arms[slot-1]==='card'?study.plan.card:undefined;
    }
    if(!receipt)throw Error('Missing private session receipt');
    if(name==='UserPromptSubmit'){
      if(msgId && msgId===receipt.firstId)return task.arm==='card'?study.plan.card:undefined;
      const turn=msgId||randomUUID();
      if(receipt.messages.some(m=>m.kind==='user' && m.turn===turn))return;
      receipt.turn=turn;
      receipt.messages.push({kind:'user',at:utc(),turn,text:input.prompt});
    }else{
      if(!input.last_assistant_message)return;
      const turn=msgId||receipt.turn;
      if(receipt.messages.some(m=>m.kind==='assistant' && m.turn===turn && m.text===input.last_assistant_message))return;
      receipt.messages.push({kind:'assistant',at:utc(),turn,text:input.last_assistant_message});
    }
    await replaceJSON(path,receipt);
  });
}
async function main(){
  const [file,harness]=process.argv.slice(2);
  const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
  const input=JSON.parse(Buffer.concat(chunks));
  try{
    const card=await handle(await json(file),harness,input);
    if(card)console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'UserPromptSubmit',additionalContext:card}}));
  }catch(e){
    // Avoid disclosing private paths, state, estimates or assignment in the conversation.
    if(input.hook_event_name==='UserPromptSubmit'){
      console.log(JSON.stringify({decision:'block',reason:'Local task intake could not save this request. Check its private setup before proceeding.'}));
    }else{process.stderr.write('Local intake receipt unavailable.\n');process.exitCode=1;}
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
