// Deposit payments: an interface that is ready for a provider, with only a practice one built in.
//
// Off unless PAYMENTS_MODE=test. There is no live mode: nothing here can charge anyone.
// To add a real provider later, add an entry with live: true and
//   start(env, { id, amount, returnUrl }) -> { url }   opens the provider's own checkout page
//   confirm(env, { id, amount, request }) -> boolean   checks the provider's signature and the amount
// then allow it in `provider` below. Never mark a payment paid from the browser's word alone: the
// practice provider does so only because no money is involved.
const providers = {
  test: {
    live: false,
    start: async () => ({ url: null }),
    confirm: async () => true,
  },
};
export const provider = (env) => (env.PAYMENTS_MODE === 'test' ? { id: 'test', ...providers.test } : null);

export const paymentFor = (db, quote) => db.prepare('SELECT * FROM payments WHERE quote=?').bind(quote).first();

export async function startDeposit(env, quote, amount) {
  const p = provider(env), now = Date.now();
  await env.DB.prepare("INSERT INTO payments(id,quote,provider,amount,status,live,created,updated) VALUES(?,?,?,?,'pending',?,?,?) ON CONFLICT(quote) DO NOTHING")
    .bind(crypto.randomUUID(), quote, p.id, amount, p.live ? 1 : 0, now, now).run();
  const row = await paymentFor(env.DB, quote);
  return { status: row.status, ...(await p.start(env, row)) };
}
export async function confirmDeposit(env, quote, request) {
  const p = provider(env), row = await paymentFor(env.DB, quote);
  if (!row || !(await p.confirm(env, { ...row, request }))) return null;
  await env.DB.prepare("UPDATE payments SET status='paid',updated=? WHERE id=? AND status='pending'").bind(Date.now(), row.id).run();
  return paymentFor(env.DB, quote);
}
