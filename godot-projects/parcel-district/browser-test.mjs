import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('output/web');
const types={'.html':'text/html','.js':'application/javascript','.wasm':'application/wasm','.pck':'application/octet-stream','.png':'image/png','.json':'application/json','.css':'text/css'};
const server=createServer(async(req,res)=>{
  try{
    const path=resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));
    if(!path.startsWith(root+'/'))throw Error('bad path');
    res.setHeader('content-type',types[extname(path)]||'application/octet-stream');
    res.end(await readFile(path));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(4179,'127.0.0.1',r));
let browser;
try{
  browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const messages=[]; const errors=[];
  page.on('console',m=>{messages.push(m.text());console.log(m.text());});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await page.goto('http://127.0.0.1:4179',{timeout:60000});
  const until=async marker=>{
    const timeout=Date.now()+90000;
    while(!messages.some(m=>m.includes(marker))){
      if(Date.now()>timeout)throw Error('Missing '+marker+'; '+errors.join('; '));
      await new Promise(r=>setTimeout(r,500));
    }
  };
  await until('PARCEL_READY');
  await page.waitForTimeout(1000);
  await page.screenshot({path:'output/menu.png'});
  await page.locator('canvas').click({position:{x:640,y:405}});
  await page.keyboard.press('Enter');
  await until('PARCEL_START');
  await page.keyboard.down('d');
  await page.waitForTimeout(1200);
  await page.keyboard.up('d');
  await page.screenshot({path:'output/gameplay.png'});
  if(errors.length)throw Error(errors.join('; '));
  console.log('Browser game launched and accepted input.');
}finally{
  await browser?.close();
  server.close();
}
