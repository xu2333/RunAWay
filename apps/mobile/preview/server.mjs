import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {Session} from '../src/session.mjs';

export async function startPreview(port=0){
  const fixture=JSON.parse(await readFile(new URL('../src/paper-crane.json',import.meta.url),'utf8'));
  const expected=Buffer.from(new Session().prepare(fixture.dialogue,'trajectory',768));
  const client=await build({entryPoints:[fileURLToPath(new URL('./client.mjs',import.meta.url))],bundle:true,platform:'browser',format:'esm',write:false});
  const assets=new Map([
    ['/', ['text/html; charset=utf-8',await readFile(new URL('./index.html',import.meta.url))]],
    ['/client.js',['text/javascript',client.outputFiles[0].contents]],
    ['/style.css',['text/css',await readFile(new URL('../src/style.css',import.meta.url))]],
  ]);
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    if(req.method==='GET' && assets.has(req.url)){
      const [type,body]=assets.get(req.url);
      res.writeHead(200,{'Content-Type':type});res.end(body);return;
    }
    if(req.method!=='POST' || req.url!=='/api/demo/extract'){res.writeHead(404).end();return;}
    if(req.headers.origin!=='http://127.0.0.1:'+server.address().port){res.writeHead(403).end();return;}
    let size=0;
    const chunks=[];
    try{
      for await(const chunk of req){
        size+=chunk.length;
        if(size>expected.length){res.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      if(!Buffer.concat(chunks).equals(expected)){res.writeHead(422).end();return;}
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(fixture.answer));
    }catch{res.destroy();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return server;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=await startPreview();
  console.log('Local fixture preview: http://127.0.0.1:'+server.address().port+'/');
}
