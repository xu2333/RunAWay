import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,copyFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {SOURCE_FILES} from '../../packages/harnesses/bundle.mjs';

const root = fileURLToPath(new URL('.',import.meta.url));
const sources = {};
for (const name of SOURCE_FILES) sources[name] = await readFile(new URL('../../packages/harnesses/'+name,import.meta.url),'utf8');
const preview = process.argv.includes('--local-funnel');
// The preview has a separate output and is never a publishable build.
const macPreview=process.argv.includes('--mac-preview');
const release=process.env.RUNAWAY_MAC_RELEASE;
if(macPreview && (preview||release))throw Error('Choose a single build mode.');
const macBundle=macPreview?'LOCAL-ONLY-arm64.zip':release?'RunAWay-arm64.zip':'';
if(release)execFileSync('python3',[path.join(root,'../council/companion/desktop/check_release.py'),release]);
const targets = macPreview ? [['site','build/mac-preview']] : preview ? [['site','funnel-dist']] : [['src','dist'],['site','site-dist']];
for (const [source,output] of targets) {
  await rm(path.join(root,output),{recursive:true,force:true});
  await mkdir(path.join(root,output),{recursive:true});
  await build({absWorkingDir:root,entryPoints:[path.join(root,source,'app.mjs')],outfile:path.join(root,output,'app.js'),
    plugins: preview ? [{
      name:'local-funnel',
      setup(builder) {
        builder.onResolve({filter:/^\.\/visit\.mjs$/}, () => ({path:path.join(root,'preview/funnel/visit.mjs')}));
      },
    }] : [],
    bundle:true,format:'esm',platform:'browser',target:['safari15.4','chrome100'],
    define:{RUNAWAY_MAC_BUNDLE:JSON.stringify(macBundle),RUNAWAY_HARNESS_SOURCES:JSON.stringify(sources)},logLevel:'warning'});
  // Keep an updated page from running a previous release's cached event handlers.
  const script = await readFile(path.join(root,output,'app.js'));
  const version = createHash('sha256').update(script).digest('hex').slice(0,16);
  const html = await readFile(path.join(root,source,'index.html'),'utf8');
  const page=html.replace('src="./app.js"',`src="./app.js?v=${version}"`).replace('href="./style.css"',`href="./style.css?v=${version}"`);
  await writeFile(path.join(root,output,'index.html'),page);
  // Allow only the discussion page to reach the loopback connector.
  if(source==='site')await writeFile(path.join(root,output,'ask.html'),page
    .replace("connect-src 'none'",'connect-src http://127.0.0.1:8784 http://127.0.0.1:8785')
    .replace('RunAWay · 随身短卡与问一圈','问一圈 · RunAWay')
    .replace('网页会在本机读取材料。','以连接本机订阅。'));
  await copyFile(path.join(root,source,'style.css'),path.join(root,output,'style.css'));
  await copyFile(path.join(root,'assets/icon.svg'),path.join(root,output,'icon.svg'));
}
const directory=path.join(root,targets.at(-1)[1]);
if(release)await copyFile(release,path.join(directory,macBundle));
execFileSync('python3',[path.resolve(root,'../council/companion/build.py'),path.join(directory,'runaway-debate.pyz')]);
const mac=path.resolve(root,'../council/companion/mac');
execFileSync('python3',[path.join(mac,'shortcut.py'),path.join(directory,'runaway-debate.pyz')]);
await copyFile(path.join(mac,'RunAWay.shortcut'),path.join(directory,'RunAWay.shortcut'));
if (preview) {
  for (const name of ['report.html','report.mjs','visit.mjs']) {
    await copyFile(path.join(root,'preview/funnel',name),path.join(root,'funnel-dist',name));
  }
}
console.log(preview ? 'Built the loopback-only funnel preview.' : 'Built the offline app and static website.');
