import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import db, { runTx, uid, now, hashPassword } from '../server/db.js';
const base = process.env.BASE_URL || 'http://127.0.0.1:3001';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base)) throw new Error('Regression suite must run on localhost.');
const ids = [uid('qa_teacher_'), uid('qa_student_'), uid('qa_student_')];
const password = randomBytes(18).toString('hex');
const lessonId = uid('qa_lesson_');
async function http(path,body,cookie) {
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(body?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json(),cookie:(r.headers.get('set-cookie')||'').split(';')[0]};
}
try {
 assert.equal((await http('/api/health')).data.database,'postgresql');
 console.log('PASS: health checks the real PostgreSQL connection');
 const role=uid('qa_rollback_');
 await assert.rejects(()=>runTx(async()=>{await db.prepare('INSERT INTO roles(code,name) VALUES(?,?)').run(role,'Rollback');throw new Error('expected rollback');}));
 assert.equal(await db.prepare('SELECT code FROM roles WHERE code=?').get(role),undefined);
 console.log('PASS: failed transaction is rolled back');
 const literal=await db.prepare("SELECT '?' AS literal, ?::integer AS value").get(42);
 assert.equal(literal.literal,'?');assert.equal(literal.value,42);
 console.log('PASS: SQL parameters do not rewrite quoted question marks');
 await runTx(async()=>{
  for(const [i,id] of ids.entries()) await db.prepare('INSERT INTO users(id,email,password_hash,name,role,email_verified,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)').run(id,id+'@example.com',hashPassword(password),'QA PostgreSQL',i===0?'teacher':'student',now(),now());
  await db.prepare('INSERT INTO profiles(id,user_id,name,headline,bio,city,price,subjects,levels,created_at,updated_at) VALUES(?,?,?,?,?,?,0,?,?,?,?)').run(uid('qa_profile_'),ids[0],'QA PostgreSQL','Teste temporário','Teste automático temporário','Maputo','["matematica"]','["secundario-2"]',now(),now());
  await db.prepare("INSERT INTO lessons(id,teacher_id,title,description,subject_id,level_id,mode,price,start_at,seats,status,room_code,created_at,updated_at) VALUES(?,?,?,?,'matematica','secundario-2','grupo',0,?,1,'published',?,?,?)").run(lessonId,ids[0],'QA concorrência','Teste temporário de concorrência',new Date(Date.now()+600000).toISOString(),uid('qa_room_'),now(),now());
 });
 const logins=await Promise.all(ids.slice(1).map(id=>http('/api/auth/login',{email:id+'@example.com',password})));
 assert.ok(logins.every(r=>r.status===200));
 const body={method:'M-Pesa',studentName:'QA PostgreSQL',studentPhone:'840000010'};
 const bookings=await Promise.all(logins.map(l=>http(`/api/student/lessons/${lessonId}/bookings`,body,l.cookie)));
 assert.deepEqual(bookings.map(r=>r.status).sort(),[201,409]);
 assert.equal((await db.prepare('SELECT count(*)::int AS n FROM bookings WHERE lesson_id=?').get(lessonId)).n,1);
 console.log('PASS: concurrent bookings cannot oversell the last seat');
 const admin=await http('/api/auth/login',{email:process.env.ADMIN_EMAIL||'admin@educa.mz',password:process.env.ADMIN_PASSWORD});
 assert.equal(admin.status,200);
 await db.prepare('UPDATE users SET email_verified=0 WHERE id=?').run(ids[1]);
 assert.equal((await http(`/api/admin/users/${ids[1]}/verify-account`,{attested:true,note:'QA identity verification'},logins[0].cookie)).status,403);
 assert.equal((await http(`/api/admin/users/${ids[1]}/verify-account`,{attested:false,note:'QA identity verification'},admin.cookie)).status,400);
 assert.equal((await http(`/api/admin/users/${ids[1]}/verify-account`,{attested:true,note:'QA identity verification'},admin.cookie)).status,200);
 assert.equal((await db.prepare('SELECT email_verified FROM users WHERE id=?').get(ids[1])).email_verified,1);
 console.log('PASS: manual verification requires admin and explicit attestation');
 const stats=await http('/api/admin/stats' ,null,admin.cookie);assert.equal(stats.status,200);assert.ok('totalUsers' in stats.data.counts);assert.ok('pendingApplications' in stats.data.counts);
 console.log('PASS: dashboard aliases preserve their JSON names');
 const settings=await http('/api/settings');assert.equal(typeof settings.data.commission,'number');
 console.log('PASS: PostgreSQL numeric values remain JSON numbers');
} finally {
 await runTx(async()=>{
  await db.prepare('DELETE FROM files WHERE owner_id IN (?,?,?)').run(...ids);
  await db.prepare('DELETE FROM audit_logs WHERE actor_id IN (?,?,?) OR entity_id IN (?,?,?)').run(...ids,...ids);
  await db.prepare('DELETE FROM users WHERE id IN (?,?,?)').run(...ids);
 });
 await db.close();
 console.log('Temporary regression fixtures removed.');
}
