import {Session} from '../src/session.mjs';
import fixture from '../src/paper-crane.json';

const field=document.getElementById('source');
const button=document.getElementById('generate');
const status=document.getElementById('status');
field.value=fixture.dialogue;
button.onclick=async()=>{
  const session=new Session();
  button.disabled=true;
  document.getElementById('result').hidden=true;
  status.textContent='正在等待本机示例服务…';
  try{
    const request=session.prepare(field.value,'trajectory',768);
    const response=await fetch('/api/demo/extract',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:request,signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('本机示例服务没有返回结果。');
    session.importAnswer(await response.text());
    const {portable}=await session.bundle();
    document.getElementById('prompt').textContent=portable.text;
    document.getElementById('result').hidden=false;
    status.textContent='示例回复已通过与正式网页相同的引文和字数校验。';
  }catch(error){status.textContent=error.message;}
  finally{button.disabled=false;}
};
