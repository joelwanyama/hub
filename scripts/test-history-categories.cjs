const {chromium}=require('playwright');
const assert=require('assert');
(async()=>{
 const root=process.env.HUB_TEST_BASE||'http://localhost:3114';
 const b=await chromium.launch({args:['--no-sandbox']});
 try {
  const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/entertainment?*',r=>{const category=new URL(r.request().url()).searchParams.get('category');const movie=category==='films';return r.fulfill({contentType:'application/json',body:JSON.stringify({items:[{id:movie?'tmdb-movie-100':'tmdb-tv-200',kind:movie?'film':'series',title:movie?'History Film':'History Series',subtitle:movie?'Film':'Series',posterUrl:'',backdropUrl:'',trailerEmbedUrl:'https://example.com/embed'}]})})});
  await p.route('**/api/discover?*',r=>r.fulfill({contentType:'application/json',body:'{"items":[]}'}));
  await p.goto(root+'/');await p.getByLabel('Your name').fill('First');await p.getByRole('button',{name:'Create profile'}).click();
  await p.getByRole('heading',{name:'History Film'}).waitFor();await p.getByRole('button',{name:'Details',exact:true}).click();await p.getByRole('dialog',{name:'Details: History Film'}).getByRole('button',{name:'Play Movie'}).click();await p.getByRole('button',{name:'Close player'}).click();await p.getByRole('button',{name:'Close title details'}).click();
  await p.getByRole('button',{name:'Series',exact:true}).first().click();await p.getByRole('heading',{name:'History Series'}).waitFor();await p.getByRole('button',{name:'Details',exact:true}).click();await p.getByRole('dialog',{name:'Details: History Series'}).getByRole('button',{name:'Play Series'}).click();await p.getByRole('button',{name:'Close player'}).click();await p.getByRole('button',{name:'Close title details'}).click();
  await p.goto(root+'/history');
  const categories=p.getByRole('group',{name:'History categories'});
  await categories.getByRole('button',{name:'Films',exact:true}).click();await p.getByRole('button',{name:'History Film Film'}).waitFor();
  assert.equal(await p.getByText('History Series',{exact:true}).count(),0);
  await p.getByRole('button',{name:'History Film Film'}).click();await p.getByRole('dialog',{name:'Details: History Film'}).getByRole('button',{name:'Play Movie'}).click();await p.getByRole('button',{name:'Minimize player'}).click();await p.getByRole('button',{name:'Up next'}).click();await p.getByText('No other items in this selection.',{exact:false}).waitFor();await p.getByRole('button',{name:'Close mini player'}).click();await p.getByRole('button',{name:'Close title details'}).click();
  await categories.getByRole('button',{name:'Series',exact:true}).click();await p.getByRole('button',{name:'Remove History Series from history'}).click();
  await p.getByText('History Film',{exact:true}).first().waitFor();assert.equal(await categories.getByRole('button',{name:'All',exact:true}).getAttribute('aria-pressed'),'true');
  await p.goto(root+'/profiles');await p.getByRole('button',{name:'Add Profile'}).click();await p.getByPlaceholder('Enter name').fill('Second');await p.locator('form').getByRole('button',{name:'Save Profile'}).click();await p.goto(root+'/history');await p.getByText('No history yet.').waitFor();
  await p.goto(root+'/profiles');await p.getByRole('button',{name:/First/}).click();await p.goto(root+'/history');await p.getByText('History Film',{exact:true}).first().waitFor();
  assert.deepEqual(errors,[]);console.log('PASS: history filtering, filtered queue, removal, reset, profile isolation');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
