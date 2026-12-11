const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const browser = await chromium.launch({args:['--no-sandbox']});
  try {
    const p = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[]; p.on('pageerror', e=>errors.push(e.message));
    await p.route('**/api/entertainment?*', async route => {
      const category = new URL(route.request().url()).searchParams.get('category');
      const items = category === 'films' ? [
        {id:'tmdb-movie-1001',kind:'film',title:'Test Film One',subtitle:'Film',posterUrl:'',backdropUrl:'',trailerEmbedUrl:'https://example.com/one'},
        {id:'tmdb-movie-1002',kind:'film',title:'Test Film Two',subtitle:'Film',posterUrl:'',backdropUrl:'',trailerEmbedUrl:'https://example.com/two'}
      ] : [{id:'tmdb-tv-2001',kind:'series',title:'Test Series',subtitle:'Series',posterUrl:'',backdropUrl:'',trailerEmbedUrl:'https://example.com/show'}];
      await route.fulfill({contentType:'application/json',body:JSON.stringify({items})});
    });
    await p.route('**/api/discover?*', route=>route.fulfill({contentType:'application/json',body:'{"items":[]}'}));
    await p.goto('http://localhost:3114/');
    await p.getByLabel('Your name').fill('Test profile');
    await p.getByRole('button',{name:'Create profile'}).click();
    await p.getByRole('heading',{name:'Test Film One'}).waitFor();
    assert.equal(await p.getByRole('button',{name:'Movies',exact:true}).getAttribute('aria-pressed'),'true');
    await p.getByRole('button',{name:'Add Test Film One to My List'}).click();
    await p.getByRole('button',{name:'Remove Test Film One from My List'}).waitFor();
    await p.getByRole('button',{name:'Next ›'}).click();
    await p.getByRole('heading',{name:'Test Film Two'}).waitFor();
    await p.getByRole('button',{name:'Add Test Film Two to My List'}).waitFor();
    await p.reload();
    await p.getByRole('button',{name:'Remove Test Film One from My List'}).waitFor();
    await p.goto('http://localhost:3114/my-list');
    await p.getByText('Test Film One',{exact:true}).first().waitFor();
    await p.goto('http://localhost:3114/');
    await p.getByRole('button',{name:'Remove Test Film One from My List'}).click();
    await p.getByRole('button',{name:'Add Test Film One to My List'}).waitFor();
    await p.getByRole('button',{name:'Series',exact:true}).first().click();
    await p.getByRole('heading',{name:'Test Series'}).waitFor();
    await p.getByRole('button',{name:'Add Test Series to My List'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS: movie default; save, hero switch, persistence, list, remove, series context');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
