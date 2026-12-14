import 'dotenv/config';
import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import fs from 'node:fs';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurada. Liga o backend ao PostgreSQL antes de iniciar.');
pg.types.setTypeParser(20, value => Number(value));
pg.types.setTypeParser(1700, value => Number(value));
const url = new URL(process.env.DATABASE_URL);
// Prevent URL sslmode from replacing explicit TLS certificate verification.
for (const name of ['sslmode','sslcert','sslkey','sslrootcert']) url.searchParams.delete(name);
const supabase = url.hostname.endsWith('.supabase.com') || url.hostname.endsWith('.supabase.co');
const pool = new pg.Pool({
  connectionString: url.toString(), max: 4, idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000, statement_timeout: 20000,
  ssl: supabase ? { rejectUnauthorized: true, ca: fs.readFileSync(new URL('./certs/supabase-ca.crt', import.meta.url), 'utf8') } : (process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: true }),
  allowExitOnIdle: true
});
pool.on('error', err => console.error('[EDUCA DB] ligação inativa:', err.code || 'connection_error'));
const context = new AsyncLocalStorage();
export const now = () => new Date().toISOString();
export async function runTx(fn) {
  if (context.getStore()) return fn();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Serialize business transactions across serverless instances, not just this process.
    await client.query('SELECT pg_advisory_xact_lock(4544554341)');
    const result = await context.run(client, fn);
    await client.query('COMMIT');
    return result;
  } catch (err) { await client.query('ROLLBACK').catch(() => {}); throw err; }
  finally { client.release(); }
}

// Compatibility at the SQL boundary only: route queries are fully asynchronous.
export function postgresSQL(sql) {
  const ignore = /^\s*INSERT OR IGNORE INTO/i.test(sql);
  sql = sql.replace(/INSERT OR IGNORE INTO/gi, 'INSERT INTO').replace(/\bIFNULL\s*\(/gi, 'COALESCE(');
  let result = '', quoted = false, doubleQuoted = false, index = 0;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !doubleQuoted) {
      if (quoted && sql[i+1] === "'") { result += "''"; i++; continue; }
      quoted = !quoted;
    } else if (ch === '"' && !quoted) doubleQuoted = !doubleQuoted;
    result += ch === '?' && !quoted && !doubleQuoted ? '$' + (++index) : ch;
  }
  if (ignore) result = result.replace(/;\s*$/, '') + ' ON CONFLICT DO NOTHING';
  return result;
}
async function query(sql, values = []) {
  return (context.getStore() || pool).query(postgresSQL(sql), values.map(v => v === undefined ? null : v));
}
const db = {
  prepare(sql) {
    return {
      async get(...values) { return (await query(sql, values)).rows[0]; },
      async all(...values) { return (await query(sql, values)).rows; },
      async run(...values) { const r = await query(sql, values); return { changes: r.rowCount || 0 }; }
    };
  },
  async query(sql, values) { return query(sql, values); },
  async close() { await pool.end(); }
};
export default db;

export const uid = (prefix = '') => prefix + randomBytes(12).toString('hex');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split(':');
    if (scheme !== 'scrypt') return false;
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  } catch { return false; }
}

