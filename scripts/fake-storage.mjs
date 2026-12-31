// Stands in for the few Supabase Storage calls this site makes, for tests and local use.
// `files` is anything with get, set, delete and has.
import { randomUUID } from 'node:crypto';
export function fakeStorage(key, files = new Map()) {
  const links = new Map();
  const json = (v, status = 200) => Response.json(v, { status });
  const missing = () => json({ statusCode: '404', error: 'not_found', message: 'Object not found' }, 400);
  const sign = (kind, name, seconds) => {
    const token = randomUUID();
    links.set(token, { kind, name, until: Date.now() + seconds * 1000 });
    return '/object/' + (kind === 'put' ? 'upload/sign/' : 'sign/') + name + '?token=' + token;
  };
  return {
    files,
    async handle(req) {
      const url = new URL(req.url), path = decodeURIComponent(url.pathname.replace('/storage/v1', ''));
      const link = links.get(url.searchParams.get('token')), live = link && link.until > Date.now();
      const send = (name, extra = {}) => {
        const f = files.get(name);
        if (!f) return missing();
        const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''), size = f.bytes.length;
        const headers = { 'Content-Type': f.type, 'Accept-Ranges': 'bytes', ...extra };
        if (!m) return new Response(f.bytes, { headers: { ...headers, 'Content-Length': String(size) } });
        const end = Math.min(m[2] ? +m[2] : size - 1, size - 1);
        return new Response(f.bytes.subarray(+m[1], end + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${m[1]}-${end}/${size}` } });
      };
      const body = async () => ({ bytes: new Uint8Array(await req.arrayBuffer()), type: req.headers.get('content-type') });
      if (path.startsWith('/object/upload/sign/') && req.method === 'PUT') {
        const name = path.slice(20);
        if (!live || link.kind !== 'put' || link.name !== name || files.has(name)) return json({ error: 'InvalidJWT' }, 400);
        files.set(name, await body());
        return json({ Key: name });
      }
      if (path.startsWith('/object/sign/') && req.method === 'GET') {
        if (!live || link.kind !== 'get' || link.name !== path.slice(13)) return json({ error: 'InvalidJWT' }, 400);
        const save = url.searchParams.get('download');
        return send(link.name, save ? { 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(save) } : {});
      }
      if (req.headers.get('apikey') !== key || req.headers.get('authorization') !== 'Bearer ' + key) return json({ error: 'Unauthorized' }, 401);
      if (path.startsWith('/bucket')) return json({ public: false });
      if (path.startsWith('/object/upload/sign/')) return json({ url: sign('put', path.slice(20), 7200) });
      if (path.startsWith('/object/sign/')) return files.has(path.slice(13)) ? json({ signedURL: sign('get', path.slice(13), (await req.json()).expiresIn) }) : missing();
      if (path.startsWith('/object/authenticated/')) return send(path.slice(22));
      if (req.method === 'DELETE') {
        for (const p of (await req.json()).prefixes) files.delete(path.slice(8) + '/' + p);
        return json([]);
      }
      files.set(path.slice(8), await body());
      return json({ Key: path.slice(8) });
    },
  };
}
