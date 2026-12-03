import {localReport} from './visit.mjs';

function append(parent,tag,text) {
  const child=document.createElement(tag);
  child.textContent=text;
  parent.append(child);
  return child;
}
try {
  const {total,funnel,counts}=localReport();
  document.querySelector('#summary').textContent='共 '+total+' 次本机访问。';
  for (const [i,step] of funnel.entries()) {
    const row=append(document.querySelector('#steps'),'tr','');
    const conversion=i && step.previous ? Math.round(100*step.visits/step.previous)+'%' : '—';
    for (const text of [step.label,step.visits,conversion,i ? step.previous-step.visits : '—']) append(row,'td',text);
  }
  for (const {label,visits} of counts) {
    append(document.querySelector('#details'),'dt',label);
    append(document.querySelector('#details'),'dd',visits);
  }
} catch {
  document.querySelector('#summary').textContent='本机存储不可用，无法读取统计。';
}
