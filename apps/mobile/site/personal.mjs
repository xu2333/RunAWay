// Store only the reviewed portable text, never the conversation, evidence or model response.
const key='runaway.personal.v1';
export function savedCard(){
  let value;
  try{value=JSON.parse(localStorage.getItem(key));}catch{return null;}
  return value && ['codex','claude','antigravity'].includes(value.secretary)
    && typeof value.text==='string' && value.text.trim() && Array.from(value.text).length<=768
    ? {text:value.text,secretary:value.secretary} : null;
}
export function enableCard(secretary,text){
  if(!text.trim()||Array.from(text).length>768)throw Error('请使用不超过 768 字的短卡。');
  try{localStorage.setItem(key,JSON.stringify({secretary,text}));}
  catch{throw Error('浏览器不允许保存短卡。你仍可复制或导出。');}
}
export function forgetCard(){localStorage.removeItem(key);}
