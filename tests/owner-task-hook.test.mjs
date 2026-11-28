import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {json,replaceJSON,ledger} from '../scripts/owner_task_store.mjs';
import {handle,receiptPath,sessionKey} from '../scripts/owner_task_hook.mjs';
import {review} from '../scripts/owner_task_review.mjs';
import {configure,nativeEvents} from '../scripts/owner_task_install.mjs';
import {replay,startStudy,studySummary} from '../web/dist/owner-task-study.mjs';

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'rw-intake-'));
  t.after(()=>rm(dir,{force:true,recursive:true}));
  const cfg={book:join(dir,'book.json'),marker:'入组：',projects:[],rubric:{p:[{pattern:'label',value:'context'}]}};
  const plan={version:1,protocol:'owner-task-20-v1',frozen_at:'2026-01-01T00:00:00Z',nonce:'c'.repeat(64),
    arms:Array.from({length:20},(_,i)=>i%2?'no_card':'card'),rules:[{id:'p',text:'private preference',source:'private source'}],card:'private preference'};
  await replaceJSON(cfg.book,{...ledger.empty(),schema_version:2,study:await startStudy(plan)});
  const send=(h,id,type,extra)=>handle(cfg,h,{cwd:dir,session_id:id,hook_event_name:type,...extra});
  return {cfg,dir,send};
}
test('two native event formats use one book and record first delivery, matching and a real correction separately',async t=>{
  const {cfg,send}=await setup(t);
  for(const [h,field] of [['codex','turn_id'],['claude','prompt_id']]){
    await send(h,'fixture','SessionStart',{source:'startup'});
    const submit={prompt:'入组：label the fixture',[field]:'u1'};
    const context=await send(h,'fixture','UserPromptSubmit',submit);
    assert.equal(context,h==='codex'?'private preference':undefined);
    assert.equal(await send(h,'fixture','UserPromptSubmit',submit),context);
    const stop=(turn,text)=>send(h,'fixture','Stop',{[field]:turn,last_assistant_message:text});
    await stop('u1','clarifying question');
    const next=(turn,prompt)=>send(h,'fixture','UserPromptSubmit',{[field]:turn,prompt});
    await next('u2','clarification');
    await stop('u2','first actual fixture delivery');
    await next('u3','Please fix the label');
    await next('u3','Please fix the label');
    await stop('u3','revision');
    await next('u4','Accepted');
    const slot=h==='codex'?1:2;
    const answers=['3','no','The first label had the wrong size','correction','p','acceptance'];
    await review(cfg.book,slot,async()=>answers.shift(),()=>{});
    assert.equal(answers.length,0);
    const book=await ledger.validate(await json(cfg.book));
    const task=replay(book.study)[slot-1];
    assert.equal(task.delivery.evidence.includes('first actual fixture delivery'),true);
    assert.equal(task.corrections.length,1);
    assert.equal(task.observation.use[0].value,'no');
    assert.equal(task.launch.exposure,'unknown');
    assert.equal(task.close.basis,'owner_acceptance');
    assert.ok(!JSON.stringify(studySummary(book.study)).includes('label'));
  }
});
test('only eligible fresh tasks are registered; concurrently submitted tasks get distinct slots',async t=>{
  const {cfg,dir,send}=await setup(t);
  await send('claude','resume','SessionStart',{source:'resume'});
  await send('claude','resume','UserPromptSubmit',{prompt:'入组：old'});
  await send('codex','other','SessionStart',{source:'startup'});
  await send('codex','other','UserPromptSubmit',{prompt:'unrelated'});
  await send('codex','other','UserPromptSubmit',{prompt:'入组：too late'});
  await assert.rejects(stat(receiptPath(cfg.book,sessionKey('codex','other'))),{code:'ENOENT'});
  cfg.projects=[dir];
  await send('codex','outside','SessionStart',{cwd:dir+'2',source:'startup'});
  for(const id of ['a','b'])await send('codex',id,'SessionStart',{source:'startup'});
  await Promise.all(['a','b'].map(id=>send('codex',id,'UserPromptSubmit',{turn_id:id,prompt:'入组：'+id})));
  const book=await ledger.validate(await json(cfg.book));
  const tasks=replay(book.study);
  assert.deepEqual(tasks.map(t=>t.enrollment.slot),[1,2]);
  assert.deepEqual(tasks.map(t=>t.enrollment.opportunities[0].value),['unclear','unclear']);
  assert.equal(studySummary(book.study).arms.card.corrections,null);
});
test('install, re-install and uninstall preserve existing settings and other commands',async t=>{
  const {dir}=await setup(t);
  const path=join(dir,'settings.json');
  const old={theme:'dark',hooks:{Stop:[{hooks:[{type:'command',command:'existing'}]}]}};
  await replaceJSON(path,old);
  await configure(path,'intake',true);
  await configure(path,'intake',true);
  for(const name of nativeEvents)assert.equal((await json(path)).hooks[name].flatMap(x=>x.hooks).filter(h=>h.command==='intake').length,1);
  await configure(path,'intake',false);
  assert.deepEqual(await json(path),old);
});
