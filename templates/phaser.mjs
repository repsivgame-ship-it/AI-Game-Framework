
import Phaser from 'phaser';
import {random} from '../core/config.mjs';
export function start(c,session,ui){
 const platform=c.template==='2d-platform', rng=random(c.seed), width=960,height=540, worldW=c.world.size*24;
 let scene,player,items,ready=false;
 const color=x=>parseInt(x.slice(1),16);
 class Game extends Phaser.Scene{
  preload(){const a=c.assets.find(x=>/\.(png|jpg|webp|svg)$/i.test(x.name));if(a)this.load.image('asset-token','./assets/'+a.name);}
  create(){
   scene=this;this.cameras.main.setBackgroundColor(c.theme.sky);this.physics.world.setBounds(0,0,worldW,height);
   const tex=(name,w,h,fill,shape)=>{const g=this.make.graphics({x:0,y:0,add:false});g.fillStyle(fill);if(shape==='circle')g.fillCircle(w/2,h/2,w/2);else g.fillRoundedRect(0,0,w,h,Math.min(8,w/4));g.generateTexture(name,w,h);g.destroy()};
   tex('hero',32,40,0xffffff);tex('ground',64,24,color(c.theme.ground));tex('token',22,22,color(c.theme.accent),'circle');
   const floor=this.add.graphics();floor.fillStyle(color(c.theme.ground),0.25);for(let i=0;i<worldW;i+=100){floor.fillCircle(i,90+rng()*340,20+rng()*64);}
   const walls=this.physics.add.staticGroup();if(platform){const ground=walls.create(worldW/2,510,'ground').setDisplaySize(worldW,60);ground.refreshBody();}
   for(let i=0;i<c.world.obstacles;i++){const x=190+(worldW-300)*(i+1)/(c.world.obstacles+1);const y=platform?410-rng()*70:100+rng()*340;const block=walls.create(x,y,'ground').setDisplaySize(platform?95:58,platform?22:54);block.refreshBody();}
   player=this.physics.add.sprite(60,platform?440:270,'hero').setCollideWorldBounds(true);if(platform)player.setGravityY(900);this.physics.add.collider(player,walls);
   items=this.physics.add.staticGroup();
   for(let i=0;i<c.world.collectibles;i++){if(session.state.collected.includes(i))continue;const x=120+(worldW-240)*i/Math.max(1,c.world.collectibles-1);const item=items.create(x,platform?460:270+Math.sin(i*1.7)*115,this.textures.exists('asset-token')?'asset-token':'token').setDisplaySize(24,24);item.refreshBody();item.setData('id',i);}
   this.physics.add.overlap(player,items,(_,item)=>{if(session.collect(item.getData('id')))item.destroy();});
   this.cameras.main.setBounds(0,0,worldW,height);this.cameras.main.startFollow(player,true,0.1,0.1);
   ready=true;
  }
  update(_,delta){if(!player)return;if(session.state.paused||session.state.won){player.setVelocity(0);this.physics.world.pause();ui.update();return;}this.physics.world.resume();
   const k=ui.keys,x=Number(k.has('ArrowRight')||k.has('KeyD'))-Number(k.has('ArrowLeft')||k.has('KeyA')),y=Number(k.has('ArrowDown')||k.has('KeyS'))-Number(k.has('ArrowUp')||k.has('KeyW'));
   player.setVelocityX(x*c.player.speed*32);if(platform){if((k.has('Space')||y<0)&&player.body.blocked.down)player.setVelocityY(-470);}else player.setVelocityY(y*c.player.speed*32);
   session.tick(delta/1000);ui.update();
  }
 }
 const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width,height,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:'arcade',arcade:{debug:false}},scene:Game});
 return {get ready(){return ready},get scene(){return scene},get player(){return player},position:()=>player?{x:player.x,z:player.y}:null,dispose:()=>game.destroy(true)};
}
