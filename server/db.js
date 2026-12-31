// A small layer over Postgres: prepare(sql).bind(...).first() / all() / run(), and batch() for a
// transaction. SQL uses ? for values. `client` needs query(sql, args) and transaction(fn).
const numbered = (sql) => {
  let n = 0;
  return sql.replace(/\?/g, () => '$' + ++n);
};
export function database(client) {
  const statement = (sql, args = []) => {
    const on = (q) => q.query(numbered(sql), args);
    return {
      bind: (...values) => statement(sql, values),
      on,
      first: async () => (await on(client)).rows[0] ?? null,
      all: async () => ({ results: (await on(client)).rows }),
      run: async () => ({ meta: { changes: (await on(client)).changes } }),
    };
  };
  return {
    prepare: (sql) => statement(sql),
    batch: (statements) =>
      client.transaction(async (q) => {
        const out = [];
        for (const s of statements) out.push({ meta: { changes: (await s.on(q)).changes } });
        return out;
      }),
  };
}
