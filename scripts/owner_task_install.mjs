// Local user settings only. Keep the private intake configuration outside all project repositories.
import {homedir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,open,readFile,rm} from 'node:fs/promises';
import {json,replaceJSON} from './owner_task_store.mjs';
const quote=s=>"'"+s.replaceAll("'","'\"'\"'")+"'";
export const nativeEvents=['SessionStart','UserPromptSubmit','Stop'];

export async function configure(path,command,enable){
  await mkdir(dirname(path),{recursive:true,mode:0o700});
  const lock=await open(path+'.runaway-lock','wx',0o600);
  try{
    let raw=null;
    try{raw=await readFile(path,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
    if(raw===null&&!enable)return;
    const settings=raw===null?{}:JSON.parse(raw);
    if(enable&&settings.disableAllHooks)throw Error('Client has disabled hooks');
    settings.hooks??={};
    for(const name of nativeEvents){
      const groups=settings.hooks[name]||[];
      const cleaned=groups.flatMap(g=>{
        const kept=g.hooks.filter(h=>!(h.type==='command' && h.command===command));
        return kept.length===g.hooks.length?[g]:kept.length?[{...g,hooks:kept}]:[];
      });
      if(enable)cleaned.push({hooks:[{type:'command',command,timeout:20}]});
      if(cleaned.length)settings.hooks[name]=cleaned;
      else delete settings.hooks[name];
    }
    if(!Object.keys(settings.hooks).length)delete settings.hooks;
    // Don't overwrite a concurrent settings edit observed since our read.
    let latest=null;
    try{latest=await readFile(path,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
    if(raw!==latest)throw Error('Client settings changed; re-open them before installing');
    if(raw===null||JSON.stringify(settings)!==JSON.stringify(JSON.parse(raw)))await replaceJSON(path,settings);
  }finally{await lock.close();await rm(path+'.runaway-lock');}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [action,file,client]=process.argv.slice(2);
  if(!file||!['enable','disable'].includes(action)||!['codex','claude'].includes(client))
    throw Error('Usage: owner_task_install.mjs enable|disable PRIVATE_CONFIG codex|claude');
  const cfg=await json(file);
  if(!Array.isArray(cfg.projects)||(!cfg.projects.length&&!cfg.marker))throw Error('Select project roots or a marker');
  const command=[process.execPath,fileURLToPath(new URL('./owner_task_hook.mjs',import.meta.url)),resolve(file),client].map(quote).join(' ');
  const path=client==='codex'?join(process.env.CODEX_HOME||join(homedir(),'.codex'),'hooks.json'):
    join(process.env.CLAUDE_CONFIG_DIR||join(homedir(),'.claude'),'settings.json');
  await configure(path,command,action==='enable');
  console.log(client+' configuration '+(action==='enable'?'registered':'removed')+'; client trust and invocation are separate.');
}
