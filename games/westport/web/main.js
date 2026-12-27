import {Engine,Scene,ArcRotateCamera,HemisphericLight,DirectionalLight,ShadowGenerator,MeshBuilder,Mesh,TransformNode,Vector3,Color3,Color4,PBRMaterial,StandardMaterial,Texture,HDRCubeTexture,SceneLoader,ImageProcessingConfiguration,Matrix} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
const $=id=>document.getElementById(id),canvas=$('view');
const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true,adaptToDeviceRatio:false});
const qa=new URLSearchParams(location.search).has('qa');
engine.setHardwareScalingLevel(qa?2:Math.max(1,window.devicePixelRatio/1.5));
const scene=new Scene(engine);scene.clearColor=new Color4(.64,.79,.87,1);scene.fogMode=Scene.FOGMODE_EXP2;scene.fogDensity=.0039;scene.fogColor=new Color3(.64,.79,.87);
scene.imageProcessingConfiguration.toneMappingEnabled=true;scene.imageProcessingConfiguration.toneMappingType=ImageProcessingConfiguration.TONEMAPPING_ACES;scene.imageProcessingConfiguration.exposure=1.1;
scene.environmentIntensity=.75;
const cam=new ArcRotateCamera('follow',-Math.PI/2,1.18,7.8,new Vector3(0,1.4,0),scene);
cam.lowerRadiusLimit=4.5;cam.upperRadiusLimit=17;cam.lowerBetaLimit=.62;cam.upperBetaLimit=1.48;cam.wheelPrecision=30;cam.panningSensibility=0;cam.minZ=.08;cam.maxZ=360;cam.attachControl(canvas,true);cam.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
const ambient=new HemisphericLight('sky',new Vector3(0,1,0),scene);ambient.intensity=.85;ambient.groundColor=new Color3(.22,.27,.25);
const sun=new DirectionalLight('sun',new Vector3(-.6,-1,.38),scene);sun.intensity=2.2;sun.position=new Vector3(65,100,-45);sun.diffuse=new Color3(1,.93,.8);
const shadows=new ShadowGenerator(qa?512:2048,sun);shadows.usePercentageCloserFiltering=true;shadows.filteringQuality=ShadowGenerator.QUALITY_MEDIUM;shadows.bias=.0008;shadows.normalBias=.02;
const art='./art/';const V=(x,y,z)=>new Vector3(x,y,z),C=x=>Color3.FromHexString(x);
const keys=new Set();let mode='menu',carMode=false,money=0,job=0,velocity=0,heading=0,ready=false;
const U=()=>Math.random();let seed=17;const R=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const obstacles=[],groups=new Map(),moving=[],people=[];
const roads=[-60,-30,0,30,60],bounds=71;
let player,car,playerAnim,currentAnim='',carRoot,activeCar;
const missionPoints=[{x:6,z:0,title:'Besuche die Promenade'},{x:30,z:30,title:'Erreiche den Markt'},{x:0,z:60,title:'Fahre zum Aussichtspunkt'},{x:-30,z:0,title:'Besuche das Atelier'},{x:0,z:-30,title:'Zurück ins Viertel'}];
const mat=(name,color,metal=0,rough=.75)=>{const m=new PBRMaterial(name,scene);m.albedoColor=C(color);m.metallic=metal;m.roughness=rough;return m};
function pbr(name,repeat,color='#ffffff'){
 const m=mat(name,color,0,.8);m.albedoTexture=new Texture(art+'textures/'+name+'-diff.jpg',scene);m.bumpTexture=new Texture(art+'textures/'+name+'-normal.jpg',scene);m.bumpTexture.level=.7;
 const orm=new Texture(art+'textures/'+name+'-arm.jpg',scene);m.metallicTexture=orm;m.useRoughnessFromMetallicTextureGreen=true;m.useMetallnessFromMetallicTextureBlue=true;m.useAmbientOcclusionFromMetallicTextureRed=true;
 for(const t of [m.albedoTexture,m.bumpTexture,orm]){t.uScale=repeat;t.vScale=repeat;t.anisotropicFilteringLevel=8;}
 return m;
}
const road=pbr('asphalt',1,'#b4b1ad'),pave=pbr('pavement',1,'#d7d4ca'),brick=pbr('brick',1,'#d8c8b9'),facade=pbr('facade',1,'#d7e2de');
const stone=mat('stone','#aeb6af',0,.78),dark=mat('dark steel','#35444b',.65,.43),glass=mat('reflective glass','#617a82',.77,.16),glass2=mat('blue glass','#64869a',.78,.18),warm=mat('warm frame','#ab9075',.18,.54),roof=mat('roof','#626b68',.08,.82),paint=mat('line paint','#e8e4d8',0,.6),yellow=mat('yellow line','#e7c263',0,.65),grass=mat('grass','#547956',0,.87),water=mat('water','#325f70',.4,.15),wood=mat('wood','#6d5440',0,.7);
const sign=mat('sign','#254b4d',0,.8);
function surface(name,w,d,x,z,y,m,repeat=1){
 const mesh=MeshBuilder.CreateGround(name,{width:w,height:d},scene);mesh.position=V(x,y,z);mesh.material=m;mesh.receiveShadows=true;
 if(repeat!==1){const u=mesh.getVerticesData('uv');for(let i=0;i<u.length;i+=2){u[i]*=w/repeat;u[i+1]*=d/repeat;}mesh.setVerticesData('uv',u);}
 return mesh;
}
function box(name,w,h,d,x,y,z,m,merge=true,uvScale=0){
 const mesh=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);mesh.position=V(x,y,z);mesh.material=m;
 if(uvScale){const u=mesh.getVerticesData('uv');for(let i=0;i<u.length;i+=2){u[i]*=Math.max(w,d)/uvScale;u[i+1]*=h/uvScale;}mesh.setVerticesData('uv',u);}
 if(merge){if(!groups.has(m))groups.set(m,[]);groups.get(m).push(mesh);}
 else{mesh.receiveShadows=true;shadows.addShadowCaster(mesh);}
 return mesh;
}
function building(x,z,w,d,h,kind){
 const baseMat=kind===0?brick:facade;const trim=kind===0?warm:stone,win=kind===0?glass:glass2;
 box('facade',w,h,d,x,h/2,z,baseMat,true,3.8);box('foundation',w+.2,.55,d+.2,x,.275,z,stone);box('cornice',w+.55,.34,d+.55,x,h-.1,z,trim);box('roof',w-.5,.2,d-.5,x,h+.13,z,roof);
 const floors=Math.floor(h/3.2);
 for(let f=0;f<floors;f++){const yy=1.85+f*3.2;if(yy+.8>h)break;
  const frontCount=Math.max(2,Math.floor(w/2.5)),sideCount=Math.max(2,Math.floor(d/2.5));
  for(let n=0;n<frontCount;n++){const xx=x-w/2+(n+.5)*w/frontCount;for(const s of [-1,1]){
    const zz=z+s*(d/2+.065);box('window surround',1.65,2.1,.14,xx,yy,zz,trim);box('glass',1.37,1.76,.16,xx,yy,zz+s*.1,win);box('mullion',.065,1.76,.19,xx,yy,zz+s*.13,dark);box('sill',1.8,.12,.43,xx,yy-.94,zz+s*.13,stone);
   }}
  for(let n=0;n<sideCount;n++){const zz=z-d/2+(n+.5)*d/sideCount;for(const s of [-1,1]){
    const xx=x+s*(w/2+.065);box('window surround',.14,2.1,1.66,xx,yy,zz,trim);box('glass',.16,1.76,1.37,xx+s*.10,yy,zz,win);box('mullion',.19,1.76,.065,xx+s*.13,yy,zz,dark);
   }}
  if(kind===1&&f>0)box('floor band',w+.18,.11,d+.18,x,yy-1.25,z,stone);
 }
 box('entrance',2.4,2.8,.2,x,1.4,z-d/2-.14,dark);
 box('door',1.9,2.6,.24,x,1.3,z-d/2-.2,glass);
 box('awning',3.3,.14,1.3,x,3.05,z-d/2-.67,trim);
 box('roof access',3.8,1.7,3.1,x+w*.17,h+.84,z,baseMat,true,3);
 obstacles.push({x,z,w:w/2+.38,d:d/2+.38});
}
function city(){
 surface('land',145,145,0,0,-.045,road,9);
 for(const x of roads){surface('avenue',9,142,x,0,.001,road,10);for(let z=-68;z<69;z+=5){box('dash',.11,.012,2.3,x,.022,z,paint);}}
 for(const z of roads){surface('avenue',142,9,0,z,.006,road,10);for(let x=-68;x<69;x+=5){box('dash',2.3,.012,.11,x,.026,z,paint);}}
 for(let ix=0;ix<roads.length-1;ix++)for(let iz=0;iz<roads.length-1;iz++){
  const x=(roads[ix]+roads[ix+1])/2,z=(roads[iz]+roads[iz+1])/2;
  surface('city block',21,21,x,z,.15,pave,5);box('curb',21.4,.15,21.4,x,.047,z,stone);
  if((ix===2&&iz===2)||(ix===1&&iz===3)){
   surface('plaza',17,17,x,z,.158,pave,4);
   box('garden',5.5,.4,5.5,x,.32,z,grass);box('planter rim',5.8,.12,5.8,x,.52,z,stone);
   // Original civic plaza. Benches and lamps are scanned assets added below.
  }else if(ix===1&&iz===1){
   // Walk-through market gallery with an open ground-floor entrance.
   market(x,z);
  }else{
   const h=12+Math.floor(R()*4)*3.2;
   building(x,z,15+R()*3,15+R()*3,h,(ix+iz)%2);
  }
 }
 for(const x of roads)for(const z of roads){
  for(let n=-2;n<=2;n++){
   box('crosswalk',.45,.015,2.6,x+n*.85,.025,z+6.05,paint);
   box('crosswalk',2.6,.015,.45,x+6.05,.025,z+n*.85,paint);
  }
 }
 surface('waterfront',150,48,0,95,-.22,water,12);
 surface('promenade',145,7,0,69,.15,pave,4);
 for(let x=-70;x<=70;x+=5){box('rail post',.12,.95,.12,x,.5,73,dark);box('rail',5,.1,.1,x+2.5,1.02,73,dark);}
 for(const [m,meshes] of groups){const merged=Mesh.MergeMeshes(meshes,true,true,undefined,false,true);if(merged){merged.name=m.name+' architecture';merged.receiveShadows=true;shadows.addShadowCaster(merged);merged.freezeWorldMatrix();}}
}
function market(x,z){
 const w=17,d=17,h=8;
 box('market roof',w,.45,d,x,h,z,stone);box('back wall',w,4,.35,x,2,z+d/2,brick,true,3);
 box('upper facade',w,3,.4,x,6.2,z-d/2,facade,true,3);
 for(const a of [-1,1]){box('side gallery wall',.35,4,d,x+a*w/2,2,z,brick,true,3);obstacles.push({x:x+a*w/2,z,w:.55,d:d/2});}
 obstacles.push({x,z:z+d/2,w:w/2,d:.55});
 for(const a of [-1,1]){box('column',.5,4,.5,x+a*6,2,z-d/2,stone);obstacles.push({x:x+a*6,z:z-d/2,w:.6,d:.6});}
 surface('shop floor',16.5,16.5,x,z,.19,pave,3);
 for(let i=0;i<3;i++){box('counter',3.6,.9,1.1,x-5+i*5, .65,z+4,wood);box('counter top',3.8,.12,1.26,x-5+i*5,1.16,z+4,stone);}
}
const meshGroups={};
async function loadAsset(folder,file){return SceneLoader.LoadAssetContainerAsync(art+folder,file,scene);}
function instantiate(container,name,pos,size,axis='y'){
 const a=container.instantiateModelsToScene(n=>name+'_'+n,false,{doNotInstantiate:true});
 const node=new TransformNode(name,scene);a.rootNodes.forEach(n=>{n.parent=node;});
 // Normalize model bounds, preserve existing node structure and animation.
 const ext=node.getHierarchyBoundingVectors(true),diff=ext.max.subtract(ext.min);const ratio=size/(axis==='y'?diff.y:Math.max(diff.x,diff.z));
 if(!Number.isFinite(ratio)||ratio<=0)throw Error('Invalid bounds '+name);
 const pivot=new TransformNode(name+' pivot',scene);node.parent=pivot;node.scaling.setAll(ratio);node.position=V(-(ext.max.x+ext.min.x)*ratio/2,-ext.min.y*ratio,-(ext.max.z+ext.min.z)*ratio/2);
 pivot.position.copyFrom(pos);a.animationGroups.forEach(g=>g.stop());return {node:pivot,model:node,animations:a.animationGroups};
}
function playAnimation(actor,type){
 if(actor.anim===type)return;actor.anim=type;actor.animations.forEach(a=>a.stop());
 const a=actor.animations.find(g=>g.name.toLowerCase().endsWith('_'+type.toLowerCase()));if(a)a.start(true,type==='run'?1.1:1);
}
function blocked(x,z,r=.45){return Math.abs(x)>bounds||z>72||z< -bounds||obstacles.some(o=>Math.abs(x-o.x)<o.w+r&&Math.abs(z-o.z)<o.d+r)}
function movePos(node,dx,dz,r){let p=node.position;if(!blocked(p.x+dx,p.z,r))p.x+=dx;if(!blocked(p.x,p.z+dz,r))p.z+=dz;p.y=.15;}
function nearCar(){return Vector3.Distance(player.node.position,carRoot.position)<4.0}
function interact(){
 if(mode!=='play')return;
 if(carMode){carMode=false;velocity=0;player.node.setEnabled(true);player.node.position.copyFrom(carRoot.position.add(V(2.2,0,0)));if(blocked(player.node.position.x,player.node.position.z))player.node.position.copyFrom(carRoot.position.add(V(-2.2,0,0)));playAnimation(player,'Idle');}
 else if(nearCar()){carMode=true;player.node.setEnabled(false);heading=carRoot.rotation.y;velocity=0;}
}
function start(){mode='play';$('menu').hidden=true;$('hud').hidden=false;$('map-box').hidden=false;$('info').hidden=false;$('touch').hidden=false;canvas.focus()}
function pause(){if(mode==='play'){mode='pause';$('menu').hidden=false;$('start').textContent='Weiterspielen'}else if(mode==='pause')start();}
$('start').onclick=start;$('pause').onclick=pause;$('use').onclick=interact;
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat&&e.code==='KeyE')interact();if(!e.repeat&&e.code==='Escape')pause()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
for(const b of document.querySelectorAll('[data-key]')){const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(k)}
const markerMat=new StandardMaterial('checkpoint',scene);markerMat.diffuseColor=C('#ffca69');markerMat.emissiveColor=C('#ffb533').scale(.75);
const marker=MeshBuilder.CreateTorus('destination',{diameter:2.1,thickness:.12,tessellation:40},scene);marker.material=markerMat;marker.position.y=.23;
const beam=MeshBuilder.CreateCylinder('destination beam',{height:3.2,diameter:.14},scene);beam.material=markerMat;
function updateMission(){const a=missionPoints[job%missionPoints.length];marker.position.set(a.x,.27,a.z);beam.position.set(a.x,1.8,a.z);$('objective').textContent=job>=missionPoints.length?'Freie Erkundung':a.title;$('progress').textContent=Math.min(job,5)+' / 5 Aufträge';$('money').textContent=money+' €';if(job>=5){marker.setEnabled(false);beam.setEnabled(false)}}
const mc=$('minimap'),ctx=mc.getContext('2d');
function mini(pos){
 ctx.fillStyle='#192e32';ctx.fillRect(0,0,180,180);const m=x=>90+x*1.12;ctx.lineWidth=7;ctx.strokeStyle='#6d8683';for(const r of roads){ctx.beginPath();ctx.moveTo(m(r),m(-72));ctx.lineTo(m(r),m(72));ctx.stroke();ctx.beginPath();ctx.moveTo(m(-72),m(r));ctx.lineTo(m(72),m(r));ctx.stroke();}ctx.fillStyle='#315b6d';ctx.fillRect(0,m(73),180,30);if(job<5){const p=missionPoints[job];ctx.fillStyle='#ffcf79';ctx.beginPath();ctx.arc(m(p.x),m(p.z),4,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#67f4ce';ctx.beginPath();ctx.arc(m(pos.x),m(pos.z),5,0,Math.PI*2);ctx.fill();
}
function tick(dt){
 const w=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),a=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 if(mode==='play'){
 if(carMode){
  if(w!==0)velocity=Math.max(-5,Math.min(19,velocity+w*dt*9));else velocity*=Math.pow(.12,dt);
  heading+=a*dt*1.85*Math.min(1,Math.abs(velocity)/2+.15)*Math.sign(velocity||1);carRoot.rotation.y=heading;const old=carRoot.position.clone();movePos(carRoot,Math.sin(heading)*velocity*dt,Math.cos(heading)*velocity*dt,1.32);if(Vector3.Distance(old,carRoot.position)<Math.abs(velocity*dt)*.3&&Math.abs(velocity)>1)velocity*=.45;
 }else{
  const forward=cam.target.subtract(cam.position);forward.y=0;forward.normalize();const right=V(forward.z,0,-forward.x);const dir=forward.scale(w).add(right.scale(a));
  if(dir.lengthSquared()>.01){dir.normalize();const speed=keys.has('ShiftLeft')?6.5:3.5;movePos(player.node,dir.x*speed*dt,dir.z*speed*dt,.45);player.node.rotation.y=Math.atan2(dir.x,dir.z);playAnimation(player,speed>4?'Run':'Walk')}else playAnimation(player,'Idle');
 }
 for(const actor of people){const p=actor.node.position;p.z+=actor.dir*dt*.8;if(p.z>60||p.z< -60){actor.dir*=-1;actor.node.rotation.y=actor.dir>0?0:Math.PI;} }
 for(const c of moving){c.node.position.z+=c.dir*dt*c.speed;if(c.node.position.z>67)c.node.position.z=-67;if(c.node.position.z< -67)c.node.position.z=67;}
 }
 const pos=carMode?carRoot.position:player.node.position;const target=pos.add(V(0,carMode?1.25:1.5,0));cam.target=Vector3.Lerp(cam.target,target,Math.min(1,dt*7));
 if(job<5){const p=missionPoints[job],d=Math.hypot(pos.x-p.x,pos.z-p.z);$('distance').textContent=Math.round(d)+' m';if(mode==='play'&&d<2.8){money+=250;job++;updateMission();}}
 $('speed').hidden=!(carMode&&mode==='play');$('kmh').textContent=Math.round(Math.abs(velocity)*3.6);
 $('interaction').hidden=mode!=='play'||(!carMode&&!nearCar());$('interaction').textContent=carMode?'E · Aussteigen':'E · Fahrzeug benutzen';
 mini(pos);
}
async function init(){
 $('load-status').textContent='Realistische Materialien und Stadt …';
 scene.environmentTexture=new HDRCubeTexture(art+'sky.hdr',scene,128,false,true,false);
 city();
 $('load-status').textContent='Fahrzeug und animierte Bewohner …';
 const [man,suit,woman,casual,carAsset,lamp,bench]=await Promise.all([
 loadAsset('actors/','man.glb'),loadAsset('actors/','man-in-suit.glb'),loadAsset('actors/','woman.glb'),loadAsset('actors/','woman-casual.glb'),loadAsset('models/','car.glb'),loadAsset('models/street_lamp_01/','street_lamp_01_1k.gltf'),loadAsset('models/painted_wooden_bench/','painted_wooden_bench_1k.gltf')]);
 player=instantiate(man,'player',V(4,.15,-2.5),1.81);playAnimation(player,'Idle');for(const m of player.node.getChildMeshes())shadows.addShadowCaster(m);
 car=instantiate(carAsset,'car',V(2,.15,0),4.4,'z');carRoot=car.node;carRoot.rotation.y=0;for(const m of carRoot.getChildMeshes())shadows.addShadowCaster(m);
 for(let i=0;i<10;i++){let x=[-34,-26,-4,4,26,34][i%6];let z=-55+i*11;const p=instantiate([suit,woman,casual,man][i%4],'resident'+i,V(x,.15,z),1.65+(i%3)*.07);p.dir=i%2?1:-1;p.node.rotation.y=p.dir>0?0:Math.PI;playAnimation(p,'Walk');people.push(p)}
 for(let i=0;i<4;i++){const c=instantiate(carAsset,'traffic'+i,V([2,-2,32,-32][i],.02,-48+i*30),4.4,'z');c.dir=i%2?-1:1;c.speed=5+i;c.node.rotation.y=c.dir>0?0:Math.PI;moving.push(c)}
 for(let i=0;i<roads.length;i++)for(let j=0;j<roads.length-1;j++){
  const x=roads[i]+5.7,z=roads[j]+14;const l=instantiate(lamp,'lamp'+i+'-'+j,V(x,.13,z),4.8);for(const m of l.node.getChildMeshes())m.receiveShadows=true;
 }
 for(const [i,p] of [[0,V(15,.16,11)],[1,V(-15,.16,45)],[2,V(12,.16,69)],[3,V(-15,.16,-14)]])instantiate(bench,'bench'+i,p,.9);
 cam.target=player.node.position.add(V(0,1.5,0));cam.alpha=-Math.PI/2;cam.beta=1.17;cam.radius=7.8;updateMission();
 await scene.whenReadyAsync();
 ready=true;$('loading').hidden=true;$('menu').hidden=false;
 window.__westport={get ready(){return ready},get mode(){return mode},get carMode(){return carMode},position:()=>{const p=carMode?carRoot.position:player.node.position;return {x:p.x,z:p.z}},get money(){return money},get job(){return job},get assets(){return {characters:people.length+1,vehicles:moving.length+1}}};
 engine.runRenderLoop(()=>{let dt=Math.min(engine.getDeltaTime()/1000,.5);while(dt>0){const step=Math.min(dt,.05);tick(step);dt-=step;}scene.render()});
}
addEventListener('resize',()=>engine.resize());
init().catch(e=>{console.error(e);$('load-status').textContent='Fehler beim Laden: '+e.message;window.__westportError=e.message;});
