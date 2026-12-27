
import {Engine,Scene,ArcRotateCamera,HemisphericLight,DirectionalLight,ShadowGenerator,MeshBuilder,StandardMaterial,Color3,Color4,Vector3,SceneLoader} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import {random} from '../core/config.mjs';
export function start(c,session,ui){
 const canvas=document.createElement('canvas');canvas.id='canvas3d';document.querySelector('#game').append(canvas);
 const engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true});const scene=new Scene(engine);const size=c.world.size,rng=random(c.seed);
 const hex=Color3.FromHexString;const sky=hex(c.theme.sky);scene.clearColor=new Color4(sky.r,sky.g,sky.b,1);scene.fogMode=Scene.FOGMODE_LINEAR;scene.fogColor=sky;scene.fogStart=size*.6;scene.fogEnd=size*1.5;
 const camera=new ArcRotateCamera('camera',-Math.PI/2,1.05,15,new Vector3(0,1,0),scene);camera.lowerRadiusLimit=7;camera.upperRadiusLimit=30;camera.attachControl(canvas,true);camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
 const light=new HemisphericLight('ambient',new Vector3(0,1,0),scene);light.intensity=.8;const sun=new DirectionalLight('sun',new Vector3(-1,-2,1),scene);sun.position=new Vector3(30,40,-30);sun.intensity=1.2;
 const shadow=new ShadowGenerator(1024,sun);shadow.useBlurExponentialShadowMap=true;
 const mat=(name,color)=>{const m=new StandardMaterial(name,scene);m.diffuseColor=hex(color);m.specularColor=new Color3(.15,.15,.15);return m};
 const ground=MeshBuilder.CreateGround('terrain',{width:size,height:size},scene);ground.material=mat('grass',c.theme.ground);ground.receiveShadows=true;
 const player=MeshBuilder.CreateCapsule('player',{height:1.9,radius:.52},scene);player.position.y=.95;player.material=mat('player','#e4ebf3');shadow.addShadowCaster(player);
 const obstacles=[];const bark=mat('bark','#65513b'),leaves=mat('leaves','#284d3e');
 for(let i=0;i<c.world.obstacles;i++){const x=(rng()-.5)*(size-6),z=(rng()-.5)*(size-6);if(Math.hypot(x,z)<5||Math.abs(x)<4)continue;const trunk=MeshBuilder.CreateCylinder('trunk',{height:3,diameter:.6+taper(i)},scene);trunk.position.set(x,1.5,z);trunk.material=bark;const crown=MeshBuilder.CreateSphere('crown',{diameter:2.8,segments:10},scene);crown.position.set(x,3.8,z);crown.material=leaves;shadow.addShadowCaster(trunk);shadow.addShadowCaster(crown);obstacles.push({x,z,r:1});}
 function taper(i){return i%3*.15}
 const gold=mat('token',c.theme.accent);gold.emissiveColor=hex(c.theme.accent).scale(.18);const items=[];
 const model=c.assets.find(a=>a.name.endsWith('.glb'));
 let ready=false;
 if(model)SceneLoader.ImportMeshAsync('','./assets/',model.name,scene).then(r=>{const root=r.meshes[0];root.parent=player;root.position.set(0,-.95,0);player.visibility=0;}).catch(e=>console.error('Model import failed',e));
 for(let i=0;i<c.world.collectibles;i++){if(session.state.collected.includes(i))continue;const token=MeshBuilder.CreateTorus('token-'+i,{diameter:1.3,thickness:.25,tessellation:24},scene);token.position.set(Math.sin(i*.8)*size*.26,1.05, (i+1)*size*.7/(c.world.collectibles+1)-size*.35);if(i===0)token.position.set(0,1.05,3);token.material=gold;items.push({id:i,mesh:token});}
 const trailMat=mat('trail','#ad9a77');const trail=MeshBuilder.CreateGround('trail',{width:4,height:size},scene);trail.position.y=.015;trail.material=trailMat;
 let vertical=0;const keys=ui.keys;engine.runRenderLoop(()=>{const dt=Math.min(.05,engine.getDeltaTime()/1000);
  if(!session.state.paused&&!session.state.won){let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),z=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));const len=Math.hypot(x,z)||1;x/=len;z/=len;
   const nx=Math.max(-size/2+1,Math.min(size/2-1,player.position.x+x*c.player.speed*dt)),nz=Math.max(-size/2+1,Math.min(size/2-1,player.position.z+z*c.player.speed*dt));if(!obstacles.some(o=>Math.hypot(nx-o.x,nz-o.z)<o.r+.55)){player.position.x=nx;player.position.z=nz;}
   if(keys.has('Space')&&player.position.y<=.951)vertical=5;vertical-=12*dt;player.position.y=Math.max(.95,player.position.y+vertical*dt);if(player.position.y===.95)vertical=0;
   for(const item of items){if(item.mesh.isDisposed())continue;item.mesh.rotation.y+=dt*2;if(Vector3.Distance(player.position,item.mesh.position)<1.5&&session.collect(item.id))item.mesh.dispose();}
   session.tick(dt);
  }
  camera.target=Vector3.Lerp(camera.target,player.position,.12);ui.update();scene.render();ready=true;
 });addEventListener('resize',()=>engine.resize());
 return {get ready(){return ready},scene,player,position:()=>({x:player.position.x,z:player.position.z}),dispose:()=>engine.dispose()};
}
