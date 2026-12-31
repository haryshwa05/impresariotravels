// Supabase Storage, one private bucket. Everything goes through this site or a short-lived signed link.
export const BUCKET = 'website';

export function storage(address, key, send = (...a) => fetch(...a)) {
  const root = new URL(address).origin + '/storage/v1';
  const call = (path, method, { headers, ...init } = {}) =>
    send(root + path, { method, headers: { apikey: key, Authorization: 'Bearer ' + key, ...headers }, signal: AbortSignal.timeout(30000), ...init });
  const at = (name) => BUCKET + '/' + name.split('/').map(encodeURIComponent).join('/');
  const post = (path, body) => call(path, 'POST', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const ok = async (res, what) => {
    if (res.ok) return res;
    throw Object.assign(Error('Storage ' + what + ' failed: ' + res.status), { status: res.status, body: (await res.text()).slice(0, 300) });
  };
  // Storage answers a missing file with 400 or 404 depending on the route.
  const missing = (e) => e.status === 404 || (e.status === 400 && /not.?found|NoSuchKey/i.test(e.body));
  const orNull = (e) => {
    if (missing(e)) return null;
    throw e;
  };
  return {
    async put(name, bytes, type) {
      await ok(await call('/object/' + at(name), 'POST', { headers: { 'Content-Type': type, 'x-upsert': 'true' }, body: bytes }), 'upload');
    },
    get: (name) => call('/object/authenticated/' + at(name), 'GET').then((r) => ok(r, 'read')).then((r) => ({ body: r.body }), orNull),
    // The first bytes and full size of a file the browser uploaded directly, to check what it really is.
    async peek(name) {
      try {
        const res = await ok(await call('/object/authenticated/' + at(name), 'GET', { headers: { Range: 'bytes=0-31' } }), 'read');
        const total = res.status === 206 ? res.headers.get('content-range')?.split('/')[1] : res.headers.get('content-length');
        const { value } = await res.body.getReader().read();
        return { start: (value || new Uint8Array()).slice(0, 32), size: Number(total) || 0 };
      } catch (e) {
        return orNull(e);
      }
    },
    async delete(names) {
      await ok(await call('/object/' + BUCKET, 'DELETE', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [names].flat() }) }), 'delete');
    },
    async uploadLink(name) {
      const { url } = await (await ok(await post('/object/upload/sign/' + at(name), {}), 'upload link')).json();
      return root + url;
    },
    async link(name, seconds, download) {
      try {
        const { signedURL } = await (await ok(await post('/object/sign/' + at(name), { expiresIn: seconds }), 'link')).json();
        return root + signedURL + (download ? '&download=' + encodeURIComponent(download) : '');
      } catch (e) {
        return orNull(e);
      }
    },
    async prepare() {
      const res = await call('/bucket/' + BUCKET, 'GET');
      if (res.ok) {
        if ((await res.json()).public) throw Error('The "' + BUCKET + '" storage bucket is public. Make it private in Supabase: it holds travel documents.');
        return;
      }
      await ok(await post('/bucket', { id: BUCKET, name: BUCKET, public: false }), 'bucket setup');
    },
  };
}
