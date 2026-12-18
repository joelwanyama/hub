const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{
 const p=await b.newPage({viewport:{width:320,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'}),base=process.env.HUB_TEST_BASE||'http://localhost:3114',errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/entertainment?*',r=>{const c=new URL(r.request().url()).searchParams.get('category');return r.fulfill({json:{items:[{id:c==='films'?'tmdb-movie-21':c==='series'?'tmdb-tv-22':'anilist-23',kind:c==='films'?'film':c,title:c+' result',subtitle:'',posterUrl:'',backdropUrl:'',trailerEmbedUrl:null,year:null,score:null}]}})});
 await p.route('**/api/discover?*',r=>r.fulfill({json:{items:[]}}));
 await p.goto(base);await p.getByRole('button',{name:'Explore as Guest'}).click();await p.getByRole('link',{name:'Search',exact:true}).click();
 const input=p.getByLabel('Search Hub',{exact:true});await input.waitFor();await input.fill('space');await p.getByRole('search').getByRole('button',{name:'Search'}).click();await p.getByRole('button',{name:'Details: films result'}).waitFor();
 await p.goto(base+'/search?q=space&scope=films');await p.getByText('Title results are limited to Films.',{exact:false}).waitFor();assert.equal(await p.getByRole('region',{name:'Anime results'}).count(),0);await p.getByRole('button',{name:'Search all titles'}).click();await p.getByRole('region',{name:'Anime results'}).waitFor();
 await p.goto(base+'/history');await p.getByRole('link',{name:'Explore Hub'}).waitFor();await p.getByRole('link',{name:'Explore Hub'}).click();await p.getByRole('link',{name:'My collections'}).waitFor();await p.getByRole('link',{name:'Ad-free short film'}).click();await p.getByText('Other sources in Hub may show ads.',{exact:false}).waitFor();
 await p.getByRole('button',{name:'Search titles',exact:true}).click();const headerSearch=p.getByLabel('Search titles, genres, or cast'),box=await headerSearch.boundingBox();assert(box && box.x>=0 && box.x+box.width<=320,'Header search must fit a narrow screen');
 assert.deepEqual(errors,[]);console.log('PASS: guest entry, visible search, scoped search escape, empty history, discoverable collections, accurate open film label and narrow-screen search');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
