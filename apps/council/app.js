const context = document.querySelector('#context');
const answers = document.querySelector('#answers');
const actions = document.querySelector('#actions');

function text(tag, parent, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}
function action(label, callback) {
  const button = text('button', actions, label);
  button.onclick = callback;
  return button;
}
function entry(parent, title, body) {
  const item = document.createElement('article');
  parent.append(item);
  text('h2', item, title);
  text('p', item, body);
}
const config = await (await fetch('/config')).json();
const secretary = config.models.codex;
document.querySelector('#mode').textContent = config.live
  ? '订阅实测 · 秘书 '+secretary : '本地演示 · 四份答复均为虚构示例，模型调用 0 次';
text('h2',context,config.title);
text('p',context,config.question);
text('h2',context,'秘书收到的短卡');
text('p',context,config.card);
text('p',context,'本轮秘书 '+secretary+'，顾问 '+config.models.claude+'、'+config.models.antigravity+'。');
const start = action('问一圈',async()=>{
  start.disabled=true;
  answers.textContent=config.live?'正在准备两份秘书答复…':'正在运行本地演示…';
  try {
    const response=await fetch('/ask',{method:'POST'});
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    actions.replaceChildren();
    answers.replaceChildren();
    for (const [i,answer] of data.answers.entries()) entry(answers,'答复 '+('AB'[i]),answer);
    action('揭晓读法和顾问意见',()=>{
      answers.replaceChildren();actions.replaceChildren();
      const direct=data.order.indexOf('direct'), combined=data.order.indexOf('combined');
      entry(answers,'问一圈后的结论 · '+('AB'[combined]),data.answers[combined]);
      entry(answers,'秘书直接答 · '+('AB'[direct]),data.answers[direct]);
      entry(answers,config.models.claude,data.opinions[0]);
      entry(answers,config.models.antigravity,data.opinions[1]);
    });
  } catch(error) {
    answers.textContent=error.message;
    start.textContent='重新读取本轮状态';start.disabled=false;
  }
});
