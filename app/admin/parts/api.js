export async function api(path = '', method = 'GET', data) {
  const upload = data instanceof Blob;
  const res = await fetch('/api/admin' + path, {
    method,
    headers: data === undefined ? {} : { 'Content-Type': upload ? data.type : 'application/json' },
    body: data === undefined ? undefined : upload ? data : JSON.stringify(data),
    cache: 'no-store',
  });
  let value;
  try {
    value = await res.json();
  } catch {
    throw new Error('The portal is unavailable. Refresh to try again.');
  }
  if (!res.ok) {
    if (res.status === 401 && !/^\/(login|setup|password)$/.test(path)) dispatchEvent(new Event('desk:signed-out'));
    throw Object.assign(new Error(value.error || 'Request failed.'), { status: res.status });
  }
  return value;
}

// Sends a large file straight to storage, then asks the server to check it.
export async function sendFile(kind, file, details = {}) {
  const { url, ...target } = await api('/' + kind + '/start', 'POST', details);
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': kind === 'video' ? 'video/mp4' : 'application/octet-stream' }, body: file.slice() }).catch(() => null);
  if (!res?.ok) throw Error('The upload didn’t finish. Check your connection and try again.');
  return api('/' + kind + '/finish', 'POST', { ...details, ...target });
}

async function shrink(img, max, quality) {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob || blob.type !== 'image/webp') throw Error('Please use a browser with WebP support, such as Chrome.');
  return blob;
}
// Re-encoding in the browser also removes location and camera details stored in the photo.
export async function uploadPhoto(file) {
  if (file.size > 24000000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw Error(file.name + ': choose a JPG, PNG or WebP under 24 MB.');
  let img;
  try {
    img = await createImageBitmap(file);
  } catch {
    throw Error(file.name + ' could not be opened as a photo.');
  }
  try {
    const { path } = await api('/photos?name=' + encodeURIComponent(file.name.slice(0, 100)), 'POST', await shrink(img, 2100, 0.82));
    await api('/photos?small=' + encodeURIComponent(path), 'POST', await shrink(img, 800, 0.78));
    return path;
  } finally {
    img.close();
  }
}
export const move = (list, i, n) => {
  const next = [...list];
  [next[i], next[i + n]] = [next[i + n], next[i]];
  return next;
};
export const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56).replace(/-+$/, '');
