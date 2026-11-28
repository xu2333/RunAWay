// Local JSON files only. No model calls, network requests or automatic grading.
import {link,open,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {canonical} from '../web/dist/core.mjs';
import {editBook,json as load,ledger} from './owner_task_store.mjs';
import {replay,startStudy,studySummary} from '../web/dist/owner-task-study.mjs';

const [command,path,arg]=process.argv.slice(2);
async function main(){
  if(!path || !['init','append','brief','summary','status'].includes(command))
    throw Error('Usage: node scripts/owner_task_ledger.mjs init|append|brief|summary|status PRIVATE_BOOK [PLAN_OR_EVENT_FILE|SLOT]');
  if(command==='init' || command==='append'){
    if(!arg || resolve(arg)===resolve(path))throw Error('Supply a separate input JSON file');
    const input=await load(arg);
    if(command==='append'){
      const added=await editBook(path,study=>{
        const existing=study.events.find(e=>e.id===input.id);
        if(existing){
          if(canonical(existing)!==canonical(input))throw Error('Conflicting event ID');
          return false;
        }
        study.events.push(input);
        return true;
      });
      console.log(added?'Event recorded':'Already recorded');return;
    }
    const lockPath=path+'.lock', tmp=path+'.'+randomUUID()+'.tmp';
    const lock=await open(lockPath,'wx',0o600);
    try{
      const book={...ledger.empty(),schema_version:2,study:await startStudy(input)};
      await ledger.validate(book);
      const file=await open(tmp,'wx',0o600);
      try{await file.writeFile(JSON.stringify(book,null,2)+'\n');await file.sync();}finally{await file.close();}
      await link(tmp,path); // Never overwrite an existing freeze.
      console.log('Study initialized');
    }finally{await lock.close();await rm(tmp,{force:true});await rm(lockPath);}
    return;
  }
  const book=await ledger.validate(await load(path));
  if(!book.study)throw Error('Expected study ledger');
  if(command==='summary') return console.log(JSON.stringify(studySummary(book.study),null,2));
  const tasks=replay(book.study);
  if(command==='status'){
    for(const t of tasks)console.log(t.enrollment.slot,t.arm,t.close?'closed':t.missing?'missing':t.observation?'observed':t.delivery?'delivered':t.launch?'launched':'enrolled');
    return;
  }
  const task=tasks[Number(arg)-1];
  if(!task || task.missing || task.close)throw Error('Enroll an open task before requesting its brief');
  // Only this output is for the worker. Never pass the ledger or opportunity assessment.
  console.log(task.arm==='card'?book.study.plan.card+'\n\n'+task.enrollment.request:task.enrollment.request);
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
