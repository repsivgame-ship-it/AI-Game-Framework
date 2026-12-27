
import {test,expect} from '@playwright/test';
test('game starts, collects a token using movement, pauses and restarts',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.waitForFunction(()=>window.__game?.ready,{},{timeout:30000});await expect(page.locator('canvas')).toBeVisible();
 await page.getByRole('button',{name:'Pause',exact:true}).click();await expect(page.locator('#status')).toContainText('Paused');await page.getByRole('button',{name:'Resume',exact:true}).click();
 const is3d=await page.locator('#canvas3d').count()>0;
 const start=await page.evaluate(()=>window.__game.position());
 const key=is3d?'w':'d';await page.keyboard.down(key);
 try{await expect.poll(()=>page.evaluate(()=>window.__game.state.score),{timeout:12000}).toBeGreaterThan(0);}finally{await page.keyboard.up(key);}
 const after=await page.evaluate(()=>window.__game.position());expect(Math.hypot(after.x-start.x,after.z-start.z)).toBeGreaterThan(.1);
 await page.screenshot({path:info.outputPath('game.png')});
 await page.getByRole('button',{name:'Restart',exact:true}).click();await page.waitForFunction(()=>window.__game?.ready);expect(await page.evaluate(()=>window.__game.state.score)).toBe(0);expect(errors).toEqual([]);
});
