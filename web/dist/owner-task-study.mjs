import {canonical, hash} from './core.mjs';

const arms = ['card', 'no_card'];
const week = 7 * 24 * 60 * 60 * 1000;
const check = (ok, message) => { if (!ok) throw Error(message); };
const nonempty = value => typeof value === 'string' && !!value.trim();
const date = value => typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) && Number.isFinite(Date.parse(value));
const fields = (value, names) => check(value && typeof value === 'object' &&
  Object.keys(value).sort().join('|') === [...names].sort().join('|'), 'Unexpected study fields');

export async function startStudy(plan) {
  fields(plan, ['version','protocol','frozen_at','nonce','arms','rules','card']);
  check(plan.version===1 && plan.protocol==='owner-task-20-v1' && date(plan.frozen_at) &&
    /^[a-f0-9]{64}$/.test(plan.nonce), 'Invalid freeze');
  check(Array.isArray(plan.arms) && plan.arms.length===20, 'Expected twenty slots');
  for (let i=0; i<20; i+=2)
    check(arms.every(arm=>plan.arms.slice(i,i+2).includes(arm)), 'Each pair needs both assignments');
  check(Array.isArray(plan.rules) && plan.rules.length && plan.rules.every(rule=>
    nonempty(rule.id) && nonempty(rule.text) && nonempty(rule.source)) &&
    new Set(plan.rules.map(rule=>rule.id)).size===plan.rules.length &&
    plan.card===plan.rules.map(rule=>rule.text).join('\n'), 'Invalid fixed preference card');
  return {plan, commitment:await hash(canonical(plan)), events:[]};
}

function ruleRows(plan, rows, values) {
  check(Array.isArray(rows) && rows.length===plan.rules.length, 'Record every frozen rule');
  rows.forEach((row,i)=>{
    fields(row,['id','value','evidence']);
    check(row.id===plan.rules[i].id && values.includes(row.value) && nonempty(row.evidence),
      'Each preference needs a valid judgment and local evidence');
  });
}

// Replay is the single validation and state-transition path for import, append and reporting.
export function replay(study) {
  const {plan,events}=study;
  const tasks=[], ids=new Set(), feedbackIDs=new Set();
  let lastTime=Date.parse(plan.frozen_at);
  for (const e of events) {
    const time=Date.parse(e.at);
    check(nonempty(e.id) && !ids.has(e.id) && date(e.at) && time>=lastTime, 'Duplicate event or invalid chronology');
    ids.add(e.id); lastTime=time;
    const base=['id','at','slot','type'];
    if (e.type==='enroll') {
      fields(e,[...base,'task_id','request','opportunities']);
      check(e.slot===tasks.length+1 && e.slot<=20 && nonempty(e.request), 'Enroll the next unused slot');
      check(nonempty(e.task_id) && !tasks.some(t=>t.enrollment.task_id===e.task_id), 'Task already enrolled');
      ruleRows(plan,e.opportunities,['context','explicit','none','unclear']);
      tasks.push({enrollment:e,arm:plan.arms[e.slot-1],corrections:[]});
      continue;
    }
    const t=tasks[e.slot-1];
    check(Number.isInteger(e.slot) && t && !t.close && !t.missing, 'Slot is absent or already closed');
    switch(e.type) {
      case 'launch':
        fields(e,[...base,'harness','model','session','exposure','evidence']);
        check(!t.launch && [e.harness,e.model,e.session,e.evidence].every(nonempty) &&
          !tasks.some(task=>task.launch?.session===e.session) &&
          ['card','no_card','unknown'].includes(e.exposure), 'A new session and its actual exposure are required');
        t.launch=e; break;
      case 'deliver':
        fields(e,[...base,'evidence',...(Object.hasOwn(e,'delivered_at')?['delivered_at']:[])]);
        if(Object.hasOwn(e,'delivered_at')) check(date(e.delivered_at) && t.launch &&
          Date.parse(e.delivered_at)>=Date.parse(t.launch.at) && Date.parse(e.delivered_at)<=time,
          'Invalid delivery receipt time');
        check(t.launch && !t.delivery && nonempty(e.evidence), 'Delivery needs a launch and a local receipt');
        t.delivery=e; break;
      case 'correction':
        fields(e,[...base,'message_id','message_at','evidence','rule_ids']);
        check(t.delivery && nonempty(e.message_id) && !feedbackIDs.has(e.message_id) &&
          date(e.message_at) && Date.parse(e.message_at)>=Date.parse(t.delivery.delivered_at ?? t.delivery.at) &&
          Date.parse(e.message_at)<=Math.min(time,Date.parse(t.delivery.delivered_at ?? t.delivery.at)+week) && nonempty(e.evidence),
          'Correction must identify one distinct owner message inside the observation window');
        check(Array.isArray(e.rule_ids) && new Set(e.rule_ids).size===e.rule_ids.length &&
          e.rule_ids.every(id=>plan.rules.some(rule=>rule.id===id)), 'Invalid correction attributions');
        feedbackIDs.add(e.message_id); t.corrections.push(e); break;
      case 'observe':
        fields(e,[...base,'use']);
        check(t.delivery && !t.observation,'Observe the first delivery once');
        ruleRows(plan,e.use,['yes','no','unclear','not_applicable']);
        e.use.forEach((row,i)=>{
          const opp=t.enrollment.opportunities[i].value;
          check((opp==='none')===(row.value==='not_applicable') && (opp!=='unclear'||row.value==='unclear'),
            'Use judgment conflicts with frozen opportunity');
        });
        t.observation=e; break;
      case 'close':
        fields(e,[...base,'basis','evidence']);
        check(t.observation && nonempty(e.evidence) && (e.basis==='owner_acceptance' ||
          (e.basis==='complete_window' && time>=Date.parse(t.delivery.delivered_at ?? t.delivery.at)+week)), 'Follow-up is not complete');
        t.close=e; break;
      case 'missing':
        fields(e,[...base,'reason']);
        check(nonempty(e.reason),'Record the reason for the missing outcome');
        t.missing=e; break;
      default: throw Error('Unknown study event');
    }
  }
  return tasks;
}

export async function validateStudy(study) {
  fields(study,['plan','commitment','events']);
  const freeze=await startStudy(study.plan);
  check(freeze.commitment===study.commitment && Array.isArray(study.events),'Study freeze mismatch');
  replay(study);
  return study;
}

export function mergeStudies(left,right) {
  if (!left || !right) return left ?? right;
  check(left.commitment===right.commitment,'Cannot merge different study freezes');
  const [short,long]=left.events.length<=right.events.length?[left,right]:[right,left];
  check(short.events.every((event,i)=>canonical(event)===canonical(long.events[i])),
    'Conflicting study histories; keep both local copies for review');
  return long;
}

export function studySummary(study) {
  const tasks=replay(study);
  const report={protocol:study.plan.protocol,commitment:study.commitment,arms:{},complete_pairs:0,paired_card_minus_no_card:null};
  for (const arm of arms) {
    const inArm=tasks.filter(t=>t.arm===arm);
    const scored=inArm.filter(t=>t.close);
    const corrections=scored.reduce((n,t)=>n+t.corrections.length,0);
    const opportunities={context:0,explicit:0,none:0,unclear:0};
    const observed={context:{yes:0,no:0,unclear:0},explicit:{yes:0,no:0,unclear:0}};
    for (const t of inArm) for (const [i,row] of t.enrollment.opportunities.entries()) {
      opportunities[row.value]++;
      if (t.observation && Object.hasOwn(observed,row.value)) observed[row.value][t.observation.use[i].value]++;
    }
    report.arms[arm]={assigned:10,enrolled:inArm.length,launched:inArm.filter(t=>t.launch).length,
      exposure_verified_as_assigned:inArm.filter(t=>t.launch?.exposure===arm).length,
      exposure_unknown:inArm.filter(t=>t.launch?.exposure==='unknown').length,
      exposure_mismatch:inArm.filter(t=>t.launch && arms.includes(t.launch.exposure) && t.launch.exposure!==arm).length,
      delivered:inArm.filter(t=>t.delivery).length,scored:scored.length,missing:inArm.filter(t=>t.missing).length,
      pending:inArm.filter(t=>!t.close&&!t.missing).length,corrections:scored.length?corrections:null,
      corrections_per_scored_task:scored.length?corrections/scored.length:null,opportunities,observed};
  }
  let difference=0;
  for (let i=0;i+1<tasks.length;i+=2) {
    const pair=tasks.slice(i,i+2);
    if (!pair.every(t=>t.close)) continue;
    report.complete_pairs++;
    difference+=pair.find(t=>t.arm==='card').corrections.length-pair.find(t=>t.arm==='no_card').corrections.length;
  }
  if(report.complete_pairs) report.paired_card_minus_no_card=difference/report.complete_pairs;
  return report;
}
