
import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'game.spec.mjs',timeout:45000,use:{headless:true,launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']},baseURL:'http://127.0.0.1:4173'},webServer:{command:'npm run preview -- --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:30000}});
