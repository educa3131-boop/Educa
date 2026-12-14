import 'dotenv/config';
import db, { runTx, uid, now, hashPassword } from './db.js';
const seedSubjects = [
  ['Matemática','matematica','Calculator'], ['Física','fisica','Atom'], ['Química','quimica','FlaskConical'],
  ['Biologia','biologia','Dna'], ['Português','portugues','BookOpen'], ['Inglês','ingles','Languages'],
  ['História','historia','Landmark'], ['Geografia','geografia','Globe2'], ['Informática','informatica','Monitor'],
  ['Contabilidade','contabilidade','Receipt'], ['Estatística','estatistica','ChartColumn'], ['Desenho','desenho','Palette']
];
const seedLevels = [
  ['Primário','primario',1], ['Secundário 1º ciclo','secundario-1',2], ['Secundário 2º ciclo','secundario-2',3],
  ['Universitário','universitario',4], ['Adultos','adultos',5]
];


try {
 await runTx(async () => {
  for (const [code,name] of [['student','Estudante'],['teacher','Professor'],['admin','Administrador']]) await db.prepare('INSERT INTO roles(code,name) VALUES (?,?) ON CONFLICT DO NOTHING').run(code,name);
  for (const [i,[name,slug,icon]] of seedSubjects.entries()) await db.prepare('INSERT INTO subjects(id,name,slug,icon,sort_order) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING').run(slug,name,slug,icon,i);
  for (const [name,slug,order] of seedLevels) await db.prepare('INSERT INTO education_levels(id,name,slug,sort_order) VALUES (?,?,?,?) ON CONFLICT DO NOTHING').run(slug,name,slug,order);
  await db.prepare('INSERT INTO platform_settings(id,updated_at) VALUES(1,?) ON CONFLICT DO NOTHING').run(now());
  const email = (process.env.ADMIN_EMAIL || 'admin@educa.mz').toLowerCase();
  const existing = await db.prepare('SELECT id FROM users WHERE email=?').get(email);
  if (!existing) {
   if (!process.env.ADMIN_PASSWORD) throw new Error('Define ADMIN_PASSWORD para criar o administrador.');
   await db.prepare("INSERT INTO users(id,email,password_hash,name,role,status,is_owner,email_verified,created_at,updated_at) VALUES(?,?,?,?,'admin','active',1,1,?,?)").run(uid('usr_'),email,hashPassword(process.env.ADMIN_PASSWORD),'Administrador EDUCA',now(),now());
  }
 });
 console.log('Catálogo e administrador preparados; nenhuma palavra-passe foi alterada.');
} finally { await db.close(); }
