// This module runs only in the separate loopback preview and its report.
export const steps = [
  ['opened','打开网页'], ['input','填入文字或选择文件'], ['source','提交对话或选择文件'], ['ready','生成提炼请求'],
  ['taken','请求已复制或手动确认复制'], ['reply','填入回复并触发校验'],
  ['valid','回复通过并生成短卡'], ['used','复制短卡或请求下载项目包'],
];
export const diagnostics = [
  ['roles','需要手动标注说话人'], ['manual_copy','浏览器要求手动复制'],
  ['popup_blocked','聊天窗口被拦截'], ['rejected','至少一次校验未通过'],
  ['repair','已复制修正要求'], ['recovered','首次拒收后成卡'],
  ['first_pass','首次校验即成卡'], ['restored','导入已有档案或短卡'],
];
const allowed = new Set([...steps, ...diagnostics].map(([name])=>name));
const prefix = 'runaway-local-funnel-v1/';
const lifetime = 7 * 86400000;
let key;
const seen = new Set();
let generated = false;

function loopback() {
  return ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
}
function loadVisits(storage, now) {
  const rows = [];
  for (const key of Object.keys(storage)) {
    if (!key.startsWith(prefix)) continue;
    const timestamp = Number(key.slice(prefix.length).split('/')[0]);
    if (!timestamp || now - timestamp >= lifetime) { storage.removeItem(key); continue; }
    try {
      const values = JSON.parse(storage.getItem(key));
      if (Array.isArray(values) && values.every(value=>allowed.has(value))) rows.push(new Set(values));
    } catch { /* Ignore an unreadable local entry. */ }
  }
  return rows;
}
export function recordVisit(event) {
  if (!loopback()) return;
  try {
    if (!key) {
      if (event !== 'opened') return;
      loadVisits(localStorage, Date.now());
      key = prefix + Date.now() + '/' + crypto.randomUUID();
    }
    if (event === 'valid') {
      generated = true;
      if (!seen.has('valid')) seen.add(seen.has('rejected') ? 'recovered' : 'first_pass');
    }
    if (event === 'restored') generated = false;
    if (event === 'copied' || event === 'download') {
      if (!generated) return;
      event = 'used';
    }
    if (!allowed.has(event) || seen.has(event)) return;
    seen.add(event);
    localStorage.setItem(key, JSON.stringify([...seen]));
  } catch { /* Unavailable storage must never interrupt the task. */ }
}
export function summarize(rows) {
  let cohort = rows.filter(row=>!row.has('restored') || row.has('ready'));
  const funnel = steps.map(([code,label])=>{
    const previous = cohort.length;
    cohort = cohort.filter(row=>row.has(code));
    return {code,label,visits:cohort.length,previous};
  });
  const counts = diagnostics.map(([code,label])=>({code,label,visits:rows.filter(row=>row.has(code)).length}));
  return {total:rows.length, funnel, counts};
}
export function localReport() {
  if (!loopback()) throw Error('此预演仅在本机运行。');
  return summarize(loadVisits(localStorage, Date.now()));
}
