// Postgres inside Node, behind the same small interface as server/postgres.js.
const shape = (r) => ({ rows: r.rows, changes: r.affectedRows ?? 0 });
export const liteClient = (lite, schema) => {
  const inside = (work) =>
    lite.transaction(async (tx) => {
      if (schema) await tx.query('SET LOCAL search_path TO ' + schema);
      return work({ query: async (sql, args) => shape(await tx.query(sql, args)) });
    });
  return { query: (sql, args) => inside((q) => q.query(sql, args)), transaction: inside };
};
