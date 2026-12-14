import 'dotenv/config';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import db, { runTx, hashToken } from '../server/db.js';
const base='https://educa-mz.vercel.app';
const email=`qa.persistence.${Date.now()}@example.com`;
const password=randomBytes(18).toString('hex');
let testId;
try {
 const health=await fetch(base+'/api/health',{cache:'no-store'});assert.equal(health.status,200);assert.equal((await health.json()).database,'postgresql');console.log('PASS production: live health is PostgreSQL');
 const reg=await fetch(base+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'QA Persistência',email,password})});
 const data=await reg.json();assert.equal(reg.status,201,JSON.stringify(data));testId=data.user.id;
 assert.equal(data.verification?.url,undefined);assert.equal(data.user.emailVerified,false);
 const cookie=reg.headers.get('set-cookie');assert.ok(cookie.includes('HttpOnly'));assert.ok(cookie.includes('Secure'));assert.ok(cookie.includes('SameSite=Lax'));
 assert.equal((await db.prepare('SELECT email FROM users WHERE id=?').get(testId)).email,email);
 console.log('PASS production: registration saved in Supabase, secure cookie, no dev verification link');
 const login=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});assert.equal(login.status,200);
 const session=login.headers.get('set-cookie').split(';')[0];
 const token=session.slice(session.indexOf('=')+1);
 assert.ok(await db.prepare('SELECT user_id FROM sessions WHERE id=?').get(hashToken(token)));
 const me=await fetch(base+'/api/auth/me',{headers:{cookie:session}});assert.equal((await me.json()).user.id,testId);
 console.log('PASS production: login and session persist in PostgreSQL');
 const unauthorized=await fetch(base+'/api/admin/stats',{headers:{cookie:session}});assert.equal(unauthorized.status,403);
 console.log('PASS production: student cannot access admin API');
 const browser=await chromium.launch({args:['--no-sandbox']});
 try {
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.addCookies([{name:'educa_session',value:token,domain:'educa-mz.vercel.app',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.getByRole('heading',{name:/Olá, QA/}).waitFor();
  assert.equal(await page.locator('.hero').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.reload();await page.getByRole('heading',{name:/Olá, QA/}).waitFor();
  await page.goto(base+'/inicio');await page.getByRole('heading',{name:/Olá, QA/}).waitFor();
  await page.goto(base+'/apresentacao');await page.getByRole('heading',{name:/Aprende com os/}).waitFor();assert.equal(await page.locator('.mobile-nav').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS production: mobile home, direct routes, session reload, separate presentation');
  await context.close();
  const adminContext=await browser.newContext({viewport:{width:390,height:844}});const adminPage=await adminContext.newPage();
  await adminPage.goto(base+'/login');
  await adminPage.locator('input[type=email]').fill(process.env.ADMIN_EMAIL||'admin@educa.mz');
  await adminPage.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD);
  await adminPage.getByRole('button',{name:'Entrar na EDUCA'}).click();
  await adminPage.waitForURL('**/admin');
  await adminPage.getByText('Total de utilizadores',{exact:true}).waitFor();
  assert.equal(await adminPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  fs.mkdirSync('/home/user/educa-evidence',{recursive:true});
  await adminPage.screenshot({path:'/home/user/educa-evidence/admin-mobile.png'});
  console.log('PASS production: admin login through browser and dashboard');
 } finally {await browser.close();}
} finally {
 if(testId)await runTx(async()=>{
  await db.prepare('DELETE FROM audit_logs WHERE actor_id=? OR entity_id=?').run(testId,testId);
  await db.prepare('DELETE FROM users WHERE id=? AND email=?').run(testId,email);
 });
 await db.close();console.log('Production test account removed.');
}
