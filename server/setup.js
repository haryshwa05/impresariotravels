// Applies database migrations that have not run yet, all together or not at all.
const LOCK = 7203114;
export async function migrate(client, files) {
  return client.transaction(async (q) => {
    await q.query('SELECT pg_advisory_xact_lock(' + LOCK + ')', []);
    await q.query('CREATE TABLE IF NOT EXISTS site_migrations(name text PRIMARY KEY, applied timestamptz NOT NULL DEFAULT now())', []);
    await q.query('ALTER TABLE site_migrations ENABLE ROW LEVEL SECURITY', []);
    const done = new Set((await q.query('SELECT name FROM site_migrations', [])).rows.map((r) => r.name));
    const added = [];
    for (const { name, sql } of files) {
      if (done.has(name)) continue;
      for (const part of sql.split('--> statement-breakpoint')) if (part.trim()) await q.query(part, []);
      await q.query('INSERT INTO site_migrations(name) VALUES($1)', [name]);
      added.push(name);
    }
    return added;
  });
}
