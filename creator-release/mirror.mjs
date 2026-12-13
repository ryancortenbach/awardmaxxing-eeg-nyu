// Supabase is where student data lives. The app itself still works on a local SQLite working copy,
// so none of its code (the apply engine included) had to change to use Postgres.
//
//   save(file, schema)     copies every table of one SQLite database into that Postgres schema, one
//                          table at a time, skipping tables whose contents have not changed.
//   restore(file, schema)  rebuilds the SQLite file from Postgres. Used when the working copy is missing,
//                          for example on a new or rebuilt server.
//   watch(file, schema)    saves again within a couple of seconds of any change to the file.
//
// One database becomes one schema: the accounts database is `awardmaxxing`, each student is
// `am_<account id>`. A student's data never shares a table with another student's.
//
// Setting: DATABASE_URL, a Postgres connection string (see .data/supabase.env). Without it the
// app runs on SQLite alone, as it always has.
// Only the live server may have it: a second server with the same setting would overwrite the
// live accounts. Development machines run on SQLite alone.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import postgres from 'postgres';

const quote = name => '"' + String(name).replace(/"/g, '""') + '"';
const pgType = declared => /INT/i.test(declared) ? 'bigint' : /BLOB/i.test(declared) ? 'bytea'
  : /REAL|FLOA|DOUB/i.test(declared) ? 'double precision' : 'text';
export const schemaFor = accountId => 'am_' + String(accountId).toLowerCase().replace(/[^a-z0-9]/g, '');

function tablesOf(db) {
  return db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
    .map(table => ({ ...table, columns: db.prepare(`PRAGMA table_info(${quote(table.name)})`).all().map(column => ({ name: column.name, type: column.type })) }));
}
const indexesOf = db => db.prepare("SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL").all().map(row => row.sql);
// Rows in insertion order, with a fingerprint of the whole table to tell whether it changed.
function rowsOf(db, table) {
  const rows = db.prepare(`SELECT * FROM ${quote(table.name)} ORDER BY rowid`).all();
  const digest = createHash('sha256');
  for (const row of rows) {
    for (const column of table.columns) {
      const value = row[column.name];
      digest.update(value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value ?? null)));
      digest.update('\u0000');
    }
  }
  return { rows, hash: digest.digest('base64') };
}

export function createMirror({ url = process.env.DATABASE_URL, log = () => {} } = {}) {
  if (!url) return null;
  const sql = postgres(url, { ssl: 'require', max: 4, idle_timeout: 30, connect_timeout: 15, onnotice: () => {},
    // 64-bit numbers come back as numbers, as SQLite gives them.
    types: { bigint: { to: 20, from: [20], serialize: value => String(value), parse: value => Number(value) } } });
  const known = new Map();
  const watchers = new Map();
  const queues = new Map();

  async function saved(schema) {
    if (!known.has(schema)) {
      const [exists] = await sql`SELECT 1 FROM information_schema.tables WHERE table_schema = ${schema} AND table_name = '_mirror'`;
      known.set(schema, new Map(exists ? (await sql.unsafe(`SELECT name, hash FROM ${quote(schema)}._mirror`)).map(row => [row.name, row.hash]) : []));
    }
    return known.get(schema);
  }

  async function saveNow(file, schema) {
    if (!existsSync(file)) return { tables: 0 };
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const hashes = await saved(schema);
      const tables = tablesOf(db);
      const indexes = indexesOf(db);
      let written = 0;
      for (const table of tables) {
        const { rows, hash } = rowsOf(db, table);
        if (hashes.get(table.name) === hash) continue;
        await sql.begin(async tx => {
          await tx.unsafe(`CREATE SCHEMA IF NOT EXISTS ${quote(schema)}`);
          await tx.unsafe(`CREATE TABLE IF NOT EXISTS ${quote(schema)}._mirror (name text PRIMARY KEY, ddl text NOT NULL,
            columns jsonb NOT NULL, indexes jsonb NOT NULL, hash text NOT NULL, rows bigint NOT NULL, saved_at timestamptz NOT NULL)`);
          const target = quote(schema) + '.' + quote(table.name);
          await tx.unsafe(`CREATE TABLE IF NOT EXISTS ${target} (${table.columns.map(column => quote(column.name) + ' ' + pgType(column.type)).join(', ')})`);
          for (const column of table.columns) await tx.unsafe(`ALTER TABLE ${target} ADD COLUMN IF NOT EXISTS ${quote(column.name)} ${pgType(column.type)}`);
          await tx.unsafe(`DELETE FROM ${target}`);
          const names = table.columns.map(column => column.name);
          // Postgres takes at most 65535 values per statement.
          const per = Math.max(1, Math.floor(30000 / names.length));
          for (let start = 0; start < rows.length; start += per) {
            const chunk = rows.slice(start, start + per);
            const values = [];
            const groups = chunk.map(row => '(' + names.map(name => {
              const value = row[name];
              values.push(value instanceof Uint8Array ? Buffer.from(value) : typeof value === 'bigint' ? String(value) : value ?? null);
              return '$' + values.length;
            }).join(', ') + ')');
            await tx.unsafe(`INSERT INTO ${target} (${names.map(quote).join(', ')}) VALUES ${groups.join(', ')}`, values);
          }
          await tx.unsafe(`INSERT INTO ${quote(schema)}._mirror VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6, now())
            ON CONFLICT (name) DO UPDATE SET ddl = excluded.ddl, columns = excluded.columns, indexes = excluded.indexes,
            hash = excluded.hash, rows = excluded.rows, saved_at = excluded.saved_at`,
          [table.name, table.sql, JSON.stringify(table.columns), JSON.stringify(indexes), hash, rows.length]);
        });
        hashes.set(table.name, hash);
        written += 1;
      }
      return { tables: written };
    } finally {
      db.close();
    }
  }

  // Saves for one schema run one after another, so two never overlap.
  function save(file, schema) {
    const next = (queues.get(schema) ?? Promise.resolve()).then(() => saveNow(file, schema));
    queues.set(schema, next.catch(error => log('save failed for ' + schema + ': ' + error.message)));
    return next;
  }

  async function restore(file, schema) {
    const [exists] = await sql`SELECT 1 FROM information_schema.tables WHERE table_schema = ${schema} AND table_name = '_mirror'`;
    if (!exists) return false;
    const meta = await sql.unsafe(`SELECT name, ddl, columns, indexes, hash FROM ${quote(schema)}._mirror ORDER BY name`);
    const json = value => typeof value === 'string' ? JSON.parse(value) : value;
    for (const table of meta) Object.assign(table, { columns: json(table.columns), indexes: json(table.indexes) });
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(file);
    try {
      db.exec('PRAGMA journal_mode = WAL');
      db.exec('BEGIN');
      for (const table of meta) {
        db.exec(table.ddl);
        const columns = table.columns.map(column => column.name);
        const rows = await sql.unsafe(`SELECT ${columns.map(quote).join(', ')} FROM ${quote(schema)}.${quote(table.name)}`);
        const insert = db.prepare(`INSERT INTO ${quote(table.name)} (${columns.map(quote).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`);
        for (const row of rows) insert.run(...columns.map(name => row[name] ?? null));
      }
      for (const index of new Set(meta.flatMap(table => table.indexes))) db.exec(index.replace(/^CREATE (UNIQUE )?INDEX (?!IF NOT EXISTS)/i, 'CREATE $1INDEX IF NOT EXISTS '));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    } finally {
      db.close();
    }
    known.set(schema, new Map(meta.map(table => [table.name, table.hash])));
    return true;
  }

  // A second, read-only connection notices every commit made by the app through PRAGMA data_version.
  function watch(file, schema, every = 2000) {
    if (watchers.has(file)) return;
    let reader = null;
    let version = null;
    const timer = setInterval(() => {
      try {
        if (!reader && existsSync(file)) reader = new DatabaseSync(file, { readOnly: true });
        if (!reader) return;
        const now = reader.prepare('PRAGMA data_version').get().data_version;
        if (version !== null && now === version) return;
        version = now;
        save(file, schema).catch(() => {});
      } catch (error) {
        log('watch failed for ' + schema + ': ' + error.message);
      }
    }, every);
    timer.unref();
    watchers.set(file, () => { clearInterval(timer); reader?.close(); });
  }
  async function unwatch(file, schema) {
    watchers.get(file)?.();
    watchers.delete(file);
    await save(file, schema).catch(() => {});
  }

  return { sql, save, restore, watch, unwatch, close: async () => {
    for (const stop of watchers.values()) stop();
    watchers.clear();
    await Promise.all(queues.values());
    await sql.end({ timeout: 5 });
  } };
}
