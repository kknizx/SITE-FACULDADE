const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Neon/Supabase pela Vercel podem criar a variável com outro nome; aceitamos as duas.
const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!DATABASE_URL) {
  throw new Error('Defina DATABASE_URL (no .env, ou em Settings → Environment Variables na Vercel).');
}

// Provedores como Neon, Supabase, Render e Railway exigem SSL.
const ssl = process.env.DATABASE_SSL === 'false'
  ? false
  : { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === 'true' };

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl,
  // Na Vercel cada instância é pequena e há muitas: poucas conexões por instância.
  max: Number(process.env.DATABASE_POOL_MAX || (process.env.VERCEL ? 3 : 10)),
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => console.error('Erro inesperado no banco:', err.message));

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, query: (t, p) => pool.query(t, p), migrate, tx };
