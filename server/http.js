export const json = (value, status = 200, headers = {}) =>
  Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
export const error = (message, status = 400, headers) => json({ error: message }, status, headers);
export async function readBody(req, limit) {
  if (!req.headers.get('content-type')?.includes('application/json')) return null;
  if (Number(req.headers.get('content-length')) > limit) return null;
  const raw = await req.text();
  if (raw.length > limit) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}
