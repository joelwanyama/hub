const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{for(const mode of ['old','new','no-bridge','browser']){
const context=await browser.newContext({userAgent:mode==='browser'?'Mozilla/5.0':'Mozilla/5.0 HubAndroid/2',serviceWorkers:'block'});const page=await context.newPage();
await page.addInitScript((mode)=>{if(mode==='browser'||mode==='no-bridge')return;const listeners=new Set();window.HubNative={addEventListener:(t,f)=>listeners.add(f),removeEventListener:(t,f)=>listeners.delete(f),postMessage:s=>{let m=JSON.parse(s);if(m.op==='token'||(m.op==='screen-awake'&&mode==='new'))setTimeout(()=>listeners.forEach(fn=>fn({data:JSON.stringify({id:m.id,error:m.op==='token'?'Notifications are off.':undefined})})),20)}}},mode);
await page.goto(process.env.BASE_URL||'http://127.0.0.1:3100/');await page.waitForTimeout(5000);const notice=page.getByRole('dialog',{name:'A new Hub is ready'});assert.equal(await notice.count(),mode==='old'?1:0,mode);
if(mode==='old'){assert.match(await notice.innerText(),/uninstall this version/i);assert.match(await notice.innerText(),/saved data.*deleted/i);const link=notice.getByRole('link',{name:'Download update'});assert.equal(await link.getAttribute('href'),'/api/youtube/auth?profile=hub-legacy-update-download-2026');}
await context.close();console.log('PASS',mode)}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
