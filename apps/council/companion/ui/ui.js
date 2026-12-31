const site='https://zichengxu.com', host=window.opener;
const el=id=>document.getElementById(id);
const channel=location.hash.slice(1);
if(host && /^[a-f0-9]{32}$/.test(channel)){
  function receive(event){
    if(event.origin!==site || event.source!==host || event.data?.channel!==channel || event.data?.type!=='pair')return;
    window.removeEventListener('message',receive);
    history.replaceState(null,'','/');
    el('status').textContent='连接到 zichengxu.com。你的密码和验证码只交给各家官方客户端。';
    if(!el('secretary').options.length){
      el('status').textContent='没有找到可用的官方客户端。可以回到网页手动做卡。';
      return;
    }
    el('controls').hidden=false;
    el('allow').onclick=async()=>{
      el('allow').disabled=true;
      try{
        const res=await fetch('/pair',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({secretary:el('secretary').value,includedOnly:true})});
        if(!res.ok)throw Error();
        const {token}=await res.json();
        host.postMessage({type:'paired',channel,token},site);
        el('controls').hidden=true;
        el('status').textContent='已连接，请回到官网。';
        window.close();
      }catch{el('allow').disabled=false;el('status').textContent='连接未完成，请回到官网重新连接。';}
    };
  }
  window.addEventListener('message',receive);
  host.postMessage({type:'ready-v2',channel},site);
}
