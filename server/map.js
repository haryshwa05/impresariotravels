import land from './land.json';

// Draws a route map as SVG from Natural Earth coastlines (public domain). Coastlines only: no
// country borders are drawn. No map company sees the visitor.
const chennai = { name: 'Chennai', lat: 13.083, lng: 80.27 };
const esc = (s) => s.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
let rings;
function loadRings() {
  return (rings ||= land.map((flat) => {
    const pts = [];
    let x = 0, y = 0, box = [999, 999, -999, -999];
    for (let i = 0; i < flat.length; i += 2) {
      x += flat[i];
      y += flat[i + 1];
      const p = [x / 200, y / 200];
      pts.push(p);
      box = [Math.min(box[0], p[0]), Math.min(box[1], p[1]), Math.max(box[2], p[0]), Math.max(box[3], p[1])];
    }
    return { pts, box };
  }));
}
function view(points, width, height, pad, min) {
  const lngs = points.map((p) => p.lng), lats = points.map((p) => p.lat);
  const cx = (Math.min(...lngs) + Math.max(...lngs)) / 2, cy = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((cy * Math.PI) / 180);
  let w = Math.max((Math.max(...lngs) - Math.min(...lngs)) * pad, min), h = Math.max(...lats) - Math.min(...lats);
  w = Math.max(w, (h * pad * width) / height / k);
  const scale = width / w;
  return {
    box: [cx - w / 2, cy - (height / scale / k) / 2, cx + w / 2, cy + (height / scale / k) / 2],
    at: (lng, lat) => [(lng - cx) * scale + width / 2, ((cy - lat) * scale) / k + height / 2],
  };
}
// Cuts a shape to the visible rectangle so a small map does not carry all of Asia's coastline.
function clip(points, [w, s, e, n]) {
  for (const [axis, edge, sign] of [[0, w, 1], [0, e, -1], [1, s, 1], [1, n, -1]]) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const inA = (a[axis] - edge) * sign >= 0, inB = (b[axis] - edge) * sign >= 0;
      if (inA) out.push(a);
      if (inA !== inB) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    points = out;
    if (!points.length) break;
  }
  return points;
}
function coast(v) {
  const [w, s, e, n] = v.box, m = (e - w) * 0.02;
  return loadRings()
    .filter(({ box: b }) => b[2] >= w && b[0] <= e && b[3] >= s && b[1] <= n)
    .map(({ pts }) => {
      const path = [];
      for (const [x, y] of clip(pts, [w - m, s - m, e + m, n + m])) {
        const p = v.at(x, y).map((c) => Math.round(c * 10) / 10), last = path.at(-1);
        if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.8) path.push(p);
      }
      return path.length > 2 ? 'M' + path.map((p) => p.join(' ')).join('L') + 'Z' : '';
    })
    .join('');
}
export function routeMap(stops, small = false) {
  const W = small ? 420 : 800, H = small ? 440 : 460;
  const v = view(stops, W, H, 1.9, 1.5);
  const pts = stops.map((s) => v.at(s.lng, s.lat));
  // Curve each leg slightly so a there-and-back route stays readable.
  let path = 'M' + pts[0].map(Math.round).join(' ');
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    path += `Q${Math.round((a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.14)} ${Math.round((a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.14)} ${b.map(Math.round).join(' ')}`;
  }
  const taken = pts.map(([x, y]) => [x - 15, y - 15, x + 15, y + 15]);
  const iw = small ? 132 : 210, ih = small ? 104 : 160;
  taken.push([W - iw - 16, H - ih - 16, W, H]);
  const labels = stops.map((s, i) => {
    const [x, y] = pts[i], w = s.name.length * 8.6 + 16;
    const options = [[x + 20, y - 13], [x - 20 - w, y - 13], [x - w / 2, y - 46], [x - w / 2, y + 20], [x + 14, y - 42], [x + 14, y + 16], [x - w - 14, y - 42], [x - w - 14, y + 16], [x - w / 2, y + 48], [x - w / 2, y - 76]];
    const fits = ([l, t]) => l > 4 && l + w < W - 4 && t > 4 && t + 26 < H - 4 && !taken.some((b) => l < b[2] && l + w > b[0] && t < b[3] && t + 26 > b[1]);
    const spot = options.find(fits);
    if (!spot) return '';
    taken.push([spot[0], spot[1], spot[0] + w, spot[1] + 26]);
    return `<rect x="${spot[0].toFixed(1)}" y="${spot[1].toFixed(1)}" width="${w.toFixed(1)}" height="26" rx="13" fill="#fff" fill-opacity=".94"/><text x="${(spot[0] + w / 2).toFixed(1)}" y="${(spot[1] + 18).toFixed(1)}" text-anchor="middle" textLength="${(w - 18).toFixed(1)}" lengthAdjust="spacingAndGlyphs">${esc(s.name)}</text>`;
  });
  const pins = pts.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="#f86534" stroke="#fff" stroke-width="3"/><text x="${x.toFixed(1)}" y="${(y + 4.6).toFixed(1)}" text-anchor="middle" fill="#fff" font-size="13">${i + 1}</text>`);
  // The inset shows where the trip is relative to Chennai.
  const centre = { lng: stops[0].lng, lat: stops[0].lat };
  const iv = view([chennai, centre], iw, ih, 1.75, 24);
  const a = iv.at(chennai.lng, chennai.lat), b = iv.at(centre.lng, centre.lat);
  const near = Math.hypot(a[0] - b[0], a[1] - b[1]) < 26;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'DM Sans',Avenir,'Segoe UI',Arial,sans-serif" font-weight="600" font-size="15" fill="#102f35"><defs><clipPath id="i"><rect width="${iw}" height="${ih}" rx="14"/></clipPath><pattern id="g" width="80" height="80" patternUnits="userSpaceOnUse"><path d="M80 0H0V80" fill="none" stroke="#067865" stroke-opacity=".07"/></pattern></defs><rect width="${W}" height="${H}" fill="#cfe9ea"/><path d="${coast(v)}" fill="#f3f1e6" stroke="#8fc3bd" stroke-width="1.6" fill-rule="evenodd"/><rect width="${W}" height="${H}" fill="url(#g)"/>${stops.length > 1 ? `<path d="${path}" fill="none" stroke="#067865" stroke-width="3.5" stroke-dasharray="2 9" stroke-linecap="round"/>` : ''}${pins.join('')}${labels.join('')}<g transform="translate(${W - iw - 14} ${H - ih - 14})"><g clip-path="url(#i)"><rect width="${iw}" height="${ih}" fill="#e3f3f3"/><path d="${coast(iv)}" fill="#fff" stroke="#a9cfca" fill-rule="evenodd"/><path d="M${a.map(Math.round).join(' ')}L${b.map(Math.round).join(' ')}" stroke="#067865" stroke-width="1.6" stroke-dasharray="4 4"/><circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="4.5" fill="#067865"/><circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="5.5" fill="#f86534"/>${near ? '' : `<text x="${a[0].toFixed(1)}" y="${(a[1] + 17).toFixed(1)}" text-anchor="middle" font-size="11">Chennai</text>`}</g><rect width="${iw}" height="${ih}" rx="14" fill="none" stroke="#fff" stroke-width="4"/></g></svg>`;
}
