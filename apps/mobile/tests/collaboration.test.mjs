import test from 'node:test';
import assert from 'node:assert/strict';
import {Session} from '../src/session.mjs';
import {makeExport} from '../../../packages/harnesses/index.mjs';

test('one paste, one request and one portable instruction for choices and supported handoffs', async () => {
  const session = new Session();
  const raw = '助手：我开了三个窗口。\n用户：我先看反例。稿子有分歧时，校对员把两份意见交给编辑，由我定稿。';
  const request = session.prepare(raw, 'trajectory', 768);
  assert.equal(session.request(), request);
  assert.equal(request.split('SOURCE_JSON:').length, 2);
  assert.match(request, /协作判断的 supports/);
  const body = '先看反例；稿件有分歧时，校对员将双方意见交给编辑，稿主决定定稿。';
  const claims = ['我先看反例。','稿子有分歧时，校对员把两份意见交给编辑，由我定稿。'].map((quote,i) => ({
    id:'c'+i, statement:quote, scope:'审稿', basis:i?'task_requirement':'self_report', conditions:[], exceptions:[],
    evidence:[{source_id:'message-2',quote,relation:'supports'}],related_claim_ids:[]
  }));
  // Fixture model reply: exercise the import and export contract, not model fidelity.
  const reply = {name:'读稿人',tagline:'先看反例',prompt:body,claims,unknowns:[],covered_claim_ids:['c0','c1']};
  const unsupported = structuredClone(reply);
  unsupported.claims[1].evidence=[{source_id:'message-1',quote:'我开了三个窗口。',relation:'supports'}];
  assert.throws(()=>session.importAnswer(JSON.stringify(unsupported)),/偏好证据/);
  session.importAnswer(JSON.stringify(reply));
  const {portable} = await session.bundle();
  for (const id of ['codex','claude-code','antigravity']) {
    const exported = await makeExport(id,portable.text);
    assert.ok(exported.files[0].content.includes(body));
    assert.ok(!exported.files[0].content.includes('三个窗口'));
  }
});

test('a worker report pasted after a user message stays with the worker', () => {
  const session = new Session();
  session.prepare('用户：只处理我选的。\nOrchestrator: 分给三人。\n子代理：已做完。\n下一段仍是我的报告。\n用户：等我确认。', 'trajectory', 768);
  assert.deepEqual(session.prepared.sources.sources.map(({role,text})=>[role,text]), [
    ['user','只处理我选的。'], ['assistant','Orchestrator: 分给三人。'],
    ['assistant','子代理：已做完。\n下一段仍是我的报告。'], ['user','等我确认。']
  ]);
});
