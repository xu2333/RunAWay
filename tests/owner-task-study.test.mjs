import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startStudy,studySummary,replay} from '../web/dist/owner-task-study.mjs';
import {createLedger} from '../web/dist/preference-ledger.mjs';
import {createTemporal} from '../web/dist/temporal-core.mjs';
const load=async name=>JSON.parse(await readFile(new URL('../web/dist/'+name,import.meta.url)));
const ledger=createLedger(createTemporal(await load('temporal-protocol.json')),await load('choice-contract.json'));
const seed={version:1,protocol:'owner-task-20-v1',frozen_at:'2026-01-01T00:00:00Z',nonce:'a'.repeat(64),
  arms:Array.from({length:20},(_,i)=>i%2?'no_card':'card'),
  rules:[{id:'p',text:'private choice value',source:'private source'}],card:'private choice value'};
const book=async()=>({...ledger.empty(),schema_version:2,study:await startStudy(structuredClone(seed))});
const at='2026-01-01T01:00:00Z';
const event=(slot,type,extra)=>({id:type+'-'+slot,slot,type,at,...extra});
const rows=(value)=>[{id:'p',value,evidence:'private evidence'}];
function events(slot){
  return [
    event(slot,'enroll',{task_id:'task-'+slot,request:'private task '+slot,opportunities:rows('context')}),
    event(slot,'launch',{session:'fresh-'+slot,model:'fixed',harness:'one',exposure:seed.arms[slot-1],evidence:'verified inputs'}),
    event(slot,'deliver',{evidence:'private delivery'}),
    event(slot,'observe',{use:rows('yes')})
  ];
}
const correction=event(1,'correction',{message_id:'m1',message_at:at,evidence:'private correction',rule_ids:['p']});
const close=slot=>event(slot,'close',{basis:'owner_acceptance',evidence:'private explicit acceptance'});
test('assignment, verified delivery, observed action and final zero have separate denominators',async()=>{
  const b=await book();b.study.events.push(...events(1),correction, ...events(2),close(2));
  await ledger.validate(b);
  let report=studySummary(b.study);
  assert.equal(report.arms.card.observed.context.yes,1);
  assert.equal(report.arms.card.corrections,null);
  assert.equal(report.arms.no_card.corrections,0);
  assert.equal(report.complete_pairs,0);
  b.study.events.push(close(1));
  report=studySummary(b.study);
  assert.equal(report.arms.card.corrections,1);
  assert.equal(report.paired_card_minus_no_card,1);
  for(const secret of ['private','fresh-','m1'])assert.ok(!JSON.stringify(report).includes(secret));
});
test('legacy records can merge with a private study; forks and freeze changes fail closed',async()=>{
  const b=await book();b.study.events.push(...events(1));
  const early=structuredClone(b);early.study.events=early.study.events.slice(0,1);
  assert.deepEqual(await ledger.merge(early,b),b);
  assert.deepEqual(await ledger.merge(b,ledger.empty()),b);
  const fork=structuredClone(b);fork.study.events[0].request='other task';
  await assert.rejects(ledger.merge(fork,b),/Conflicting/);
  const altered=structuredClone(b);altered.study.plan.arms.reverse();
  await assert.rejects(ledger.validate(altered),/mismatch/);
});
test('no silent zero, duplicate correction, missing substitution, or correction outside follow-up',async()=>{
  const b=await book();b.study.events.push(...events(1));
  for(const e of [
    {...close(1),basis:'complete_window'},
    {...correction,message_at:'2026-02-01T00:00:00Z'},
    event(3,'enroll',{task_id:'other',request:'other',opportunities:rows('none')})]){
    assert.throws(()=>replay({...b.study,events:[...b.study.events,e]}));
  }
  assert.throws(()=>replay({...b.study,events:[...b.study.events,correction,{...correction,id:'different'}]}),/distinct/);
  b.study.events.push(event(1,'missing',{reason:'no follow-up'}));
  assert.equal(studySummary(b.study).arms.card.missing,1);
  assert.equal(studySummary(b.study).arms.card.corrections,null);
});
