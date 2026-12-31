import test from 'node:test';
import assert from 'node:assert/strict';
import {Session} from '../src/session.mjs';
import {preferenceRequest,reviewPreferences,visibleBody} from '../site/preferences.mjs';
import {HEADER} from '../../../web/dist/core.mjs';

function prepare(text){
  const session=new Session();
  session.prepare(text,'trajectory',768);
  return session.prepared;
}
const source=prepare('用户：以后写邮件先说结论。\n助手：请查收附件。\n用户：去掉附件。');
const evidence=(n,quote)=>({source_id:'message-'+n,quote,relation:'supports'});
const row={id:'c1',statement:'写邮件时先说结论。',scope:'写邮件',basis:'self_report',
  conditions:[],exceptions:[],related_claim_ids:[],evidence:[evidence(1,'以后写邮件先说结论。')]};
const edit={...row,id:'c2',scope:'当前邮件',basis:'task_requirement',statement:'去掉附件。',evidence:[evidence(3,'去掉附件。')]};
function read(...claims){return reviewPreferences(JSON.stringify({claims}),source);}

test('the website asks for supported instructions, with no persona or free-form second summary',()=>{
  const req=preferenceRequest(source);
  assert.ok(req.startsWith('同一段材料读两遍。'));
  assert.deepEqual(JSON.parse(req.split('SOURCE_JSON:\n')[1]),source.sources);
  assert.doesNotMatch(req.split('SOURCE_JSON:')[0],/邮件|附件|个人判断分身/);
  assert.match(req,/task_requirement/);
});
test('a local edit, an inferred trait or no evidence cannot become a card',()=>{
  assert.deepEqual(read(edit),{answer:null,temporary:['去掉附件。']});
  assert.equal(read({...edit,basis:'self_report'}).answer,null);
  assert.equal(read({...edit,basis:'self_report',evidence:[evidence(3,'附件')]}).answer,null);
  assert.equal(read({...row,basis:'inference'}).answer,null);
  assert.deepEqual(read(),{answer:null,temporary:[]});
  assert.throws(()=>read({...row,evidence:[evidence(2,'请查收附件。')]}),/助手或工具/);
  assert.throws(()=>read({...row,evidence:[evidence(1,'以后写邮件先发附件。')]}),/引文/);
});
test('a mixed conversation keeps only reusable rows and checks repeated choices across messages',()=>{
  const reviewed=read({...row,related_claim_ids:['c2']},edit);
  assert.equal(reviewed.answer.prompt,row.statement);
  assert.deepEqual(reviewed.answer.claims,[row]);
  assert.deepEqual(reviewed.temporary,['去掉附件。']);
  const repeated={...row,basis:'observed_choice',evidence:[...row.evidence,...row.evidence]};
  assert.equal(read(repeated).answer,null);
  repeated.evidence[1]=evidence(2,'这封邮件也先说结论。');
  const twice=prepare('用户：以后写邮件先说结论。\n用户：这封邮件也先说结论。');
  assert.equal(reviewPreferences(JSON.stringify({claims:[repeated]}),twice).answer.prompt,row.statement);
});
test('the UI hides only the fixed header and never changes exported bytes',()=>{
  const text='Give the result first.';
  assert.equal(visibleBody(HEADER+text+'\n'),text);
  assert.equal(visibleBody(text),text);
  assert.equal(visibleBody(text+HEADER),text+HEADER);
});
