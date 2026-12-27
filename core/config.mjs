
export const templates=['2d-platform','2d-topdown','3d-explore','3d-time-trial'];
export const modules=['inventory','quest','timer','save','economy','dialogue'];
const fail=m=>{throw new Error(m)};
const range=(v,min,max,n)=>{if(!Number.isFinite(v)||v<min||v>max)fail(n+' outside '+min+'..'+max);return v};
const integer=(v,min,max,n)=>{range(v,min,max,n);if(!Number.isInteger(v))fail(n+' must be integer');return v};
export function validate(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('Game configuration must be an object');
 const c={...raw,seed:raw.seed??1,world:{size:64,collectibles:8,obstacles:12,...raw.world},player:{speed:7,...raw.player},theme:{sky:'#8dbbd0',ground:'#45735e',accent:'#ffcf69',...raw.theme},modules:raw.modules??['inventory','quest'],assets:raw.assets??[],plugins:raw.plugins??[]};
 if(typeof c.title!=='string'||!c.title.trim()||c.title.length>80)fail('Invalid title');
 if(!templates.includes(c.template))fail('Unknown template: '+c.template);
 integer(c.seed,0,2147483647,'seed');integer(c.world.size,32,128,'world.size');integer(c.world.collectibles,1,24,'world.collectibles');integer(c.world.obstacles,0,40,'world.obstacles');range(c.player.speed,2,15,'player.speed');
 for(const k of ['sky','ground','accent'])if(!/^#[0-9a-f]{6}$/i.test(c.theme[k]))fail('Invalid theme color: '+k);
 if(!Array.isArray(c.modules)||c.modules.some(x=>!modules.includes(x))||new Set(c.modules).size!==c.modules.length)fail('Invalid modules');
 if(!Array.isArray(c.plugins)||c.plugins.some(x=>typeof x!=='string'||!/^plugins\/[a-zA-Z0-9_-]+\.mjs$/.test(x)))fail('Plugins must be local plugins/name.mjs');
 if(!Array.isArray(c.assets)||c.assets.length>40)fail('Invalid asset list');
 const names=new Set();
 for(const a of c.assets){
  if(!a||typeof a.name!=='string'||!(/^[a-zA-Z0-9_-]+\.(png|jpg|webp|svg|glb)$/i.test(a.name))||names.has(a.name))fail('Invalid or duplicate visual asset name');
  names.add(a.name);
  if(!['CC0-1.0','CC-BY-4.0','MIT','owned'].includes(a.license)||typeof a.credit!=='string'||!a.credit.trim())fail('Asset needs license and credit');
  if(!/^[a-f0-9]{64}$/i.test(a.sha256??''))fail('Asset requires SHA256');
  if(Number(!!a.url)+Number(!!a.path)!==1)fail('Use exactly one asset source');
  if(a.path&&!/^assets\/[a-zA-Z0-9_./-]+$/.test(a.path))fail('Invalid local asset path');
  if(a.path?.split('/').includes('..'))fail('Asset traversal');
  if(a.url){const u=new URL(a.url);if(u.protocol!=='https:'||u.username||u.password||!['raw.githubusercontent.com','dl.polyhaven.org','kenney.nl','www.kenney.nl'].includes(u.hostname))fail('Unapproved asset host');}
 }
 return c;
}
export function random(seed){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
