const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{
 const page=await browser.newPage({serviceWorkers:'block',userAgent:'Mozilla/5.0 HubAndroid/2'});
 await page.route('**/api/google/session',r=>r.fulfill({status:401,json:{connected:false}}));
 await page.goto('http://localhost:3114/');
 await page.getByLabel('Your name').fill('Viewer');await page.getByRole('button',{name:'Create profile'}).click();
 await page.goto('http://localhost:3114/settings');
 const link=page.getByRole('link',{name:'Sign in with Google'});await link.waitFor();assert.equal(await link.getAttribute('href'),'/api/google/auth');
 assert.equal(await page.getByText('Sign in to continue.').count(),0);
 await page.unroute('**/api/google/session');await page.route('**/api/google/session',r=>r.fulfill({json:{connected:true,name:'Viewer Account',email:'viewer@example.test'}}));
 await page.reload();await page.getByText('Viewer Account').waitFor();await page.getByRole('button',{name:'Sign out'}).waitFor();
 console.log('PASS: Hub opens without Google and account sign-in remains available in settings');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
