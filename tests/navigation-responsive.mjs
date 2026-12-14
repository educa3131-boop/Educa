import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({args:['--no-sandbox']});
try {
 for (const width of [320,360,390,768,1280]) {
  for (const signedIn of [false,true]) {
   const page = await browser.newPage({viewport:{width,height:850}});
   await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    let data = {};
    if(path === '/api/auth/me') data = {user:signedIn ? {id:'test',name:'Nilton',role:'student'}:null};
    if(path === '/api/subjects') data=[];
    if(path === '/api/lessons') data={lessons:[]};
    if(path === '/api/teachers') data={teachers:[]};
    route.fulfill({json:data});
   });
   await page.goto('http://127.0.0.1:5173/');
   await page.getByRole('heading',{name:signedIn ? /Olá, Nilton/:/Aprende com os/}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`overflow ${width} signedIn=${signedIn}`);
   if(signedIn){
    assert.equal(await page.locator('.hero').count(),0);
    await page.goto('http://127.0.0.1:5173/apresentacao');
    await page.getByRole('heading',{name:/Aprende com os/}).waitFor();
    assert.equal(await page.locator('.mobile-nav').count(),0);
   }
   console.log(`PASS ${width}px ${signedIn?'session':'visitor'}`);
   await page.close();
  }
 }
} finally {await browser.close();}
