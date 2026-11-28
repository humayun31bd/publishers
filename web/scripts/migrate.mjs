import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

// Loads .env.local / .env for DATABASE_URL when run outside Next.
for (const f of ['.env.local', '.env']) {
  try {
    for (const line of (await readFile(f, 'utf8')).split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {}
}

const dir = path.resolve(process.argv[2] || '../db/migrations');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
for (const f of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  process.stdout.write(`applying ${f} ... `);
  await client.query('begin');
  try {
    await client.query(await readFile(path.join(dir, f), 'utf8'));
    await client.query('insert into schema_migrations(name) values ($1)', [f]);
    await client.query('commit');
    console.log('ok');
  } catch (e) {
    await client.query('rollback');
    console.error('FAILED\n', e.message);
    process.exit(1);
  }
}
console.log('migrations up to date');
await client.end();
