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
const music = process.argv[2] === '--local-music';
let sample;
if (music) {
  if (process.argv.length !== 4) throw Error('Usage: node build.mjs --local-music path/to/sample.wav');
  sample = await readFile(process.argv[3]);
  if (sample.toString('ascii',0,4) !== 'RIFF' || sample.toString('ascii',8,12) !== 'WAVE') {
    throw Error('The local music preview requires a WAV file.');
  }
}
const targets = music ? [['site','music-dist']] : preview ? [['site','funnel-dist']] : [['src','dist'],['site','site-dist']];
for (const [source,output] of targets) {
  await rm(path.join(root,output),{recursive:true,force:true});
  await mkdir(path.join(root,output),{recursive:true});
  await build({entryPoints:[path.join(root,source,'app.mjs')],outfile:path.join(root,output,'app.js'),
    plugins: preview ? [{
      name:'local-funnel',
      setup(builder) {
        builder.onResolve({filter:/^\.\/visit\.mjs$/}, () => ({path:path.join(root,'preview/funnel/visit.mjs')}));
      },
    }] : [],
    bundle:true,format:'esm',platform:'browser',target:['safari15.4','chrome100'],
    define:{RUNAWAY_MUSIC_PREVIEW:JSON.stringify(music),RUNAWAY_HARNESS_SOURCES:JSON.stringify(sources)},logLevel:'warning'});
  // Keep an updated page from running a previous release's cached event handlers.
  const script = await readFile(path.join(root,output,'app.js'));
  const version = createHash('sha256').update(script).digest('hex').slice(0,16);
  let html = await readFile(path.join(root,source,'index.html'),'utf8');
  if (music) {
    html = html.replace("connect-src 'none';", "connect-src 'none'; media-src 'self';");
    await writeFile(path.join(root,output,'sample.wav'),sample);
  }
  await writeFile(path.join(root,output,'index.html'),html.replace('src="./app.js"',`src="./app.js?v=${version}"`));
  await copyFile(path.join(root,source,'style.css'),path.join(root,output,'style.css'));
  await copyFile(path.join(root,'assets/icon.svg'),path.join(root,output,'icon.svg'));
}
execFileSync('python3',[path.resolve(root,'../council/companion/build.py'),path.join(root,targets.at(-1)[1],'runaway-debate.pyz')]);
if (preview) {
  for (const name of ['report.html','report.mjs','visit.mjs']) {
    await copyFile(path.join(root,'preview/funnel',name),path.join(root,'funnel-dist',name));
  }
}
console.log(music ? 'Built the local music preview in music-dist.' : preview ? 'Built the loopback-only funnel preview.' : 'Built the offline app and static website.');
