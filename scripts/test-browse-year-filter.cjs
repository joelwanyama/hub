const {chromium}=require('playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{
const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}), requests=[],errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/api/entertainment?*',r=>{const u=new URL(r.request().url());requests.push({category:u.searchParams.get('category'),filter:u.searchParams.get('filter')||'',year:u.searchParams.get('year')});return r.fulfill({contentType:'application/json',body:'{"items":[]}'});});
await p.route('**/api/discover?*',r=>r.fulfill({contentType:'application/json',body:'{"items":[]}'}));
await p.goto('http://localhost:3114/');await p.getByLabel('Your name').fill('Tester');await p.getByRole('button',{name:'Create profile'}).click();await p.goto('http://localhost:3114/browse/films');
await p.getByText('Featured filters',{exact:false}).click();await p.getByLabel('Release year',{exact:true}).selectOption('2020');await p.waitForFunction(()=>document.body.textContent.includes('2020'));await p.waitForTimeout(400);assert(requests.some(x=>x.category==='films'&&x.year==='2020'));
await p.getByRole('button',{name:'Action',exact:true}).first().click();await p.waitForTimeout(500);assert(requests.some(x=>x.category==='films'&&x.year==='2020'&&x.filter==='Action'));
await p.getByRole('button',{name:'Clear filters'}).click();await p.waitForTimeout(500);assert.equal(await p.getByLabel('Release year',{exact:true}).inputValue(),'');assert(requests.some(x=>x.category==='films'&&x.year===null&&x.filter===''));
await p.goto('http://localhost:3114/browse/series');await p.getByText('Featured filters',{exact:false}).click();await p.getByLabel('First aired year').selectOption('2019');await p.waitForTimeout(400);assert(requests.some(x=>x.category==='series'&&x.year==='2019'));
await p.goto('http://localhost:3114/browse/anime');assert.equal(await p.getByLabel('Release year',{exact:true}).count(),0);assert.equal(await p.getByLabel('First aired year').count(),0);
assert.deepEqual(errors,[]);console.log('PASS: film release year + genre, clear, series first-aired year and anime exclusion');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
