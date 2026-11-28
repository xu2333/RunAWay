// Both the manual event CLI and the client hooks honor this same ledger lock.
import {open,readFile,rename,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {createLedger} from '../web/dist/preference-ledger.mjs';
import {createTemporal} from '../web/dist/temporal-core.mjs';

export const json=async path=>JSON.parse(await readFile(path,'utf8'));
const asset=name=>new URL('../web/dist/'+name,import.meta.url);
export const ledger=createLedger(createTemporal(await json(asset('temporal-protocol.json'))),await json(asset('choice-contract.json')));
export async function replaceJSON(path,value){
  const tmp=path+'.'+randomUUID()+'.tmp';
  const f=await open(tmp,'wx',0o600);
  try{
    try{await f.writeFile(JSON.stringify(value,null,2)+'\n');await f.sync();}finally{await f.close();}
    await rename(tmp,path);
  }finally{await rm(tmp,{force:true});}
}
export async function editBook(path,edit){
  const deadline=Date.now()+10000;
  let lock;
  while(!lock){
    try{lock=await open(path+'.lock','wx',0o600);}
    catch(err){if(err.code!=='EEXIST'||Date.now()>deadline)throw err;await wait(50);}
  }
  try{
    const book=await ledger.validate(await json(path));
    if(!book.study)throw Error('Expected study ledger');
    const before=book.study.events.length;
    const result=await edit(book.study);
    if(before!==book.study.events.length){await ledger.validate(book);await replaceJSON(path,book);}
    return result;
  }finally{await lock.close();await rm(path+'.lock');}
}
