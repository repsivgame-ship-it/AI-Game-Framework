
export function createSession(c, storage=null){
 const state={score:0,coins:0,inventory:[],elapsed:0,won:false,paused:false,message:'',collected:[]};
 const hooks={collect:[],win:[],tick:[]};
 const key='agf:'+c.title+':'+c.template+':'+c.seed+':'+c.world.collectibles;
 const enabled=x=>c.modules.includes(x);
 const emit=(event,...args)=>{for(const fn of hooks[event]??[])fn(...args)};
 const api={state,config:c,enabled,on(event,fn){if(!hooks[event]||typeof fn!=='function')throw Error('Unknown hook');hooks[event].push(fn);},collect(id){
  if(state.won||state.collected.includes(id))return false;
  state.collected.push(id);state.score++;
  if(enabled('inventory'))state.inventory.push({id,type:'token'});
  if(enabled('economy'))state.coins+=10;
  emit('collect',id,state);
  if(state.score>=c.world.collectibles){state.won=true;state.message='Route complete!';emit('win',state);}
  if(enabled('save'))api.save();return true;
 },tick(dt){if(!state.paused&&!state.won){state.elapsed+=Math.max(0,Math.min(dt,0.2));emit('tick',dt,state);}},save(){try{storage?.setItem(key,JSON.stringify(state));}catch{}},load(){try{const s=JSON.parse(storage?.getItem(key)??'null');if(s&&Array.isArray(s.collected)&&s.collected.length===s.score&&s.score<=c.world.collectibles)Object.assign(state,s,{paused:false});}catch{}},reset(){try{storage?.removeItem(key)}catch{}},say(text){if(enabled('dialogue'))state.message=String(text);}};
 return api;
}
