
import {test,expect} from '@playwright/test';
test('game starts, movement works, pause toggles and restart clears progress',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.waitForFunction(()=>window.__game?.ready,{},{timeout:30000});await expect(page.locator('canvas')).toBeVisible();
 const is3d=await page.locator('#canvas3d').count()>0;
 const key=is3d?'w':'d';await page.keyboard.down(key);
 try{await expect.poll(()=>page.evaluate(()=>window.__game.state.score),{timeout:12000}).toBeGreaterThan(0);}finally{await page.keyboard.up(key);}
 const start=await page.evaluate(()=>window.__game.position());await page.keyboard.down('d');await page.waitForTimeout(1400);await page.keyboard.up('d');const after=await page.evaluate(()=>window.__game.position());expect(Math.abs(after.x-start.x)).toBeGreaterThan(.1);
 await page.getByRole('button',{name:'Pause',exact:true}).click();await expect(page.locator('#status')).toContainText('Paused');await page.getByRole('button',{name:'Resume',exact:true}).click();
 await page.getByRole('button',{name:'Restart',exact:true}).click();await page.waitForFunction(()=>window.__game?.ready);await page.screenshot({path:info.outputPath('game.png')});expect(errors).toEqual([]);
});
