
export function mountUI(c,session){
 const app=document.querySelector('#app');
 const hud=document.createElement('header');hud.className='hud';
 const title=document.createElement('h1');title.textContent=c.title;
 const status=document.createElement('p');status.id='status';status.setAttribute('aria-live','polite');
 const controls=document.createElement('p');controls.textContent='WASD / arrows • Space: jump • P: pause';
 const reset=document.createElement('button');reset.textContent='Restart';reset.onclick=()=>{session.reset();location.reload()};
 const pause=document.createElement('button');pause.textContent='Pause';pause.onclick=()=>{session.state.paused=!session.state.paused;pause.textContent=session.state.paused?'Resume':'Pause'};
 hud.append(title,status,controls,pause,reset);app.append(hud);
 addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat)pause.click()});
 const keys=new Set();
 addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
 const pad=document.createElement('nav');pad.className='pad';pad.setAttribute('aria-label','Touch controls');
 for(const [label,code] of [['↑','ArrowUp'],['←','ArrowLeft'],['↓','ArrowDown'],['→','ArrowRight'],['Jump','Space']]){const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',code);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(code)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(code);pad.append(b)}
 app.append(pad);
 const credits=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Asset credits';credits.append(summary);for(const a of c.assets){const line=document.createElement('p');line.textContent=a.name+' — '+a.credit+' ('+a.license+')';credits.append(line)}app.append(credits);
 return {keys,update(){const s=session.state;status.textContent=(s.won?'Complete! ':s.paused?'Paused • ':'')+s.score+' / '+c.world.collectibles+' tokens'+(session.enabled('timer')?' • '+Math.floor(s.elapsed)+'s':'')+(session.enabled('economy')?' • '+s.coins+' coins':'')+(s.message?' • '+s.message:'');}};
}
