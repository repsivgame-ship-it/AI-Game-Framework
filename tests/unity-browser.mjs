import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=spawn('python3',['-m','http.server','4189','--bind','127.0.0.1','--directory','unity-generated/BuildOutput/WebGL'],{stdio:'ignore'});
await mkdir('unity-output',{recursive:true});
let browser,page;
try {
 await new Promise(r=>setTimeout(r,1000));
 browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:960,height:540}});
 page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.goto('http://127.0.0.1:4189/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__aigfUnity?.ready,{},{timeout:240000});
 await page.locator('canvas').click();
 const before=await page.evaluate(()=>window.__aigfUnity);
 await page.keyboard.down('KeyW');
 await page.waitForFunction(p=>{const q=window.__aigfUnity;return Math.hypot(q.x-p.x,q.z-p.z)>.15},before,{timeout:60000});
 await page.keyboard.up('KeyW');
 const now=await page.evaluate(()=>window.__aigfUnity);
 assert.ok(Math.hypot(now.x-before.x,now.z-before.z)>.15);
 if(now.canEnter){
   await page.keyboard.press('KeyE');
   await page.waitForFunction(()=>window.__aigfUnity.driving,{},{timeout:30000});
   const car=await page.evaluate(()=>window.__aigfUnity);
   await page.keyboard.down('KeyW');
   await page.waitForFunction(p=>{const q=window.__aigfUnity;return Math.hypot(q.x-p.x,q.z-p.z)>.15},car,{timeout:60000});
   await page.keyboard.up('KeyW');
   console.log('UNITY_CAR_MOVEMENT_OK');
 }else console.log('Vehicle interaction not tested: custom scene starts outside interaction range.');
 await page.screenshot({path:'unity-output/Unity-gameplay.png',timeout:60000});
 console.log('UNITY_WEBGL_MOVEMENT_OK');
} catch(e){console.error(e);process.exitCode=1;await page?.screenshot({path:'unity-output/Unity-error.png',timeout:15000}).catch(()=>{});}
finally {await browser?.close();server.kill();}
