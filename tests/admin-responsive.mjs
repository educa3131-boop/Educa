import 'dotenv/config';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL||'http://127.0.0.1:3001';
if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base)) throw new Error('Run against a local test server.');
const browser=await chromium.launch({args:['--no-sandbox']});
try {
 for(const width of [320,390,768,1280]) {
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.goto(base+'/login');
  await page.locator('input[type=email]').fill(process.env.ADMIN_EMAIL||'admin@educa.mz');
  await page.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD);
  await page.getByRole('button',{name:'Entrar na EDUCA'}).click();
  await page.waitForURL('**/admin');
  await page.getByText('Total de utilizadores',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  console.log('PASS admin responsive',width);
  await page.close();
 }
} finally {await browser.close();}
