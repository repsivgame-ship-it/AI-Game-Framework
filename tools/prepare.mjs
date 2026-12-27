
import {readFile,mkdir,writeFile,copyFile,rm,realpath} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {validate} from '../core/config.mjs';
const root=resolve(import.meta.dirname,'..');
const input=process.env.GAME_CONFIG||'game.json';
if(!/^(game\.json|examples\/[a-zA-Z0-9_-]+\.json|games\/[a-zA-Z0-9_-]+\.json)$/.test(input))throw Error('Invalid config path');
const c=validate(JSON.parse(await readFile(resolve(root,input),'utf8')));
for(const p of c.plugins){const path=await realpath(resolve(root,p));if(!path.startsWith(resolve(root,'plugins')+'/'))throw Error('Plugin outside plugins');}
if(process.argv.includes('--validate')){console.log('Valid:',c.title,c.template);process.exit(0);}
const gen=resolve(root,'.generated');await rm(gen,{recursive:true,force:true});await mkdir(resolve(gen,'public/assets'),{recursive:true});
for(const f of ['index.html','style.css'])await copyFile(resolve(root,'web',f),resolve(gen,f));
for(const a of c.assets){
 let bytes;
 if(a.path){const path=await realpath(resolve(root,a.path));if(!path.startsWith(resolve(root,'assets')+'/'))throw Error('Asset outside assets');bytes=await readFile(path);}
 else {const r=await fetch(a.url,{redirect:'error',signal:AbortSignal.timeout(30000)});if(!r.ok||!r.body)throw Error('Asset HTTP '+r.status);const chunks=[];let total=0;for await(const chunk of r.body){total+=chunk.length;if(total>25*1024*1024)throw Error('Asset too large');chunks.push(chunk);}bytes=Buffer.concat(chunks);}
 if(bytes.length>25*1024*1024||createHash('sha256').update(bytes).digest('hex')!==a.sha256.toLowerCase())throw Error('Asset size or hash mismatch: '+a.name);
 await writeFile(resolve(gen,'public/assets',a.name),bytes);
}
await writeFile(resolve(gen,'public/assets/credits.json'),JSON.stringify(c.assets,null,2));
await writeFile(resolve(gen,'config.json'),JSON.stringify(c));
const engine=c.template.startsWith('2d')?'phaser':'babylon';
const imports=c.plugins.map((p,i)=>'import plugin'+i+' from '+JSON.stringify('../'+p)+';').join('\n');
const calls=c.plugins.map((p,i)=>'await plugin'+i+'({config:c,session,ui,game});').join('\n');
await writeFile(resolve(gen,'main.js'),[
"import c from './config.json';",
"import {createSession} from '../core/session.mjs';",
"import {mountUI} from '../core/ui.mjs';",
"import {start} from '../templates/"+engine+".mjs';",imports,
"document.title=c.title;const session=createSession(c,localStorage);if(session.enabled('save'))session.load();const ui=mountUI(c,session);const game=start(c,session,ui);",
"async function plugins(){while(!game.ready)await new Promise(r=>setTimeout(r,16));"+calls+"} plugins().catch(console.error);",
"window.__game={get ready(){return game.ready},position:game.position,state:session.state};"
].join('\n'));
console.log('Prepared',c.title);
