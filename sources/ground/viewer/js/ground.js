// The real ground of Fleurus, as plain data. No graphics here, so the battle simulation can use it too.
// Metres from the middle of the square (50.5 N, 4.54 E): x to the east, z to the south.
export const CLASS = { wheat: 0, rye: 1, fallow: 2, spring: 3, meadow: 4, orchard: 5, wood: 6, road: 7, water: 8 };

async function pixels(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(b, 0, 0); return { w: b.width, h: b.height, d: x.getImageData(0, 0, b.width, b.height).data };
}

function smooth(p, step) {
  const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } }
  out.push(p[p.length - 1]); return out;
}

export async function loadGround(base = 'data/') {
  const get = async (f, kind) => { const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r[kind](); };
  const [map, hp, cp, hb, troops] = await Promise.all([get('fleurus.json', 'json'), pixels(base + 'height.png'), pixels(base + 'cover.png'), get('hedges.json', 'json'), get('troops-1692.json', 'json')]);
  const [W, H] = map.size, cols = hp.w, rows = hp.h, heights = new Float32Array(cols * rows);
  for (let i = 0; i < heights.length; i++) heights[i] = (hp.d[i * 4] * 256 + hp.d[i * 4 + 1]) / 400 + 80;
  const cover = new Uint8Array(cp.w * cp.h), shade = new Uint8Array(cp.w * cp.h); for (let i = 0; i < cover.length; i++) { const v = cp.d[i * 4]; cover[i] = v >> 4; shade[i] = v & 15; }
  const dx = W / (cols - 1), dz = H / (rows - 1);
  // Farmyards are trodden earth, inside the mapped outline of each courtyard farm.
  for (const [x, z, w, d, turn, yard] of map.buildings) if (yard) { const c = Math.cos(turn), n = Math.sin(turn), r = Math.hypot(w, d) / 2; for (let j = Math.floor(((z - r) / H + .5) * cp.h); j <= ((z + r) / H + .5) * cp.h; j++) for (let i = Math.floor(((x - r) / W + .5) * cp.w); i <= ((x + r) / W + .5) * cp.w; i++) {
    const a = ((i + .5) / cp.w - .5) * W - x, b = ((j + .5) / cp.h - .5) * H - z, o = j * cp.w + i; if (Math.abs(a * c - b * n) < w / 2 - 1 && Math.abs(a * n + b * c) < d / 2 + 2 && cover[o] !== undefined && cover[o] !== 8) cover[o] = 7; } }
  // Brooks as smooth lines with a point about every 4 m, and the distance to the nearest one (up to 16 m).
  for (const b of map.streams) b.pts = smooth(b.pts, 4);
  const near = new Uint8Array(cp.w * cp.h).fill(255), sx = W / cp.w, sz = H / cp.h;
  for (const { pts } of map.streams) for (let k = 2; k < pts.length - 3; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, r = 18;
    for (let j = Math.max(0, Math.floor((Math.min(az, bz) - r + H / 2) / sz)); j <= Math.min(cp.h - 1, (Math.max(az, bz) + r + H / 2) / sz); j++) for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - r + W / 2) / sx)); i <= Math.min(cp.w - 1, (Math.max(ax, bx) + r + W / 2) / sx); i++) {
      const x = (i + .5) * sx - W / 2, z = (j + .5) * sz - H / 2, t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2; if ((k === 2 && t < 0) || (k === pts.length - 4 && t > 1)) continue;
      const u = Math.min(1, Math.max(0, t)), d = Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) * 16, o = j * cp.w + i; if (d < near[o]) near[o] = d;
    }
  }
  const brookDistance = (x, z) => { const i = Math.floor((x / W + .5) * cp.w), j = Math.floor((z / H + .5) * cp.h); return i < 0 || j < 0 || i >= cp.w || j >= cp.h ? 16 : near[j * cp.w + i] / 16; };
  // Where a mapped road crosses a brook: x, z, heading of the road.
  const crossings = []; for (const b of map.streams) for (const r of map.roads) for (let i = 1; i < b.pts.length; i++) for (let j = 1; j < r.pts.length; j++) {
    const [p, q, a, c] = [b.pts[i - 1], b.pts[i], r.pts[j - 1], r.pts[j]]; if (Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]) > 90) continue;
    const d1 = [q[0] - p[0], q[1] - p[1]], d2 = [c[0] - a[0], c[1] - a[1]], D = d1[0] * d2[1] - d1[1] * d2[0]; if (!D) continue; const t = ((a[0] - p[0]) * d2[1] - (a[1] - p[1]) * d2[0]) / D, u = ((a[0] - p[0]) * d1[1] - (a[1] - p[1]) * d1[0]) / D;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) { const x = p[0] + d1[0] * t, z = p[1] + d1[1] * t; if (!crossings.some(e => Math.hypot(e[0] - x, e[1] - z) < 25)) crossings.push([x, z, Math.atan2(d2[0], d2[1])]); }
  }
  // Same two triangles per cell as the drawn mesh, so nothing floats or sinks.
  const height = (x, z) => {
    const u = Math.min(Math.max((x + W / 2) / dx, 0), cols - 1.001), v = Math.min(Math.max((z + H / 2) / dz, 0), rows - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * cols + i;
    const h00 = heights[o], h10 = heights[o + 1], h01 = heights[o + cols], h11 = heights[o + cols + 1];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  };
  const classAt = (x, z) => {
    const i = Math.floor((x / W + .5) * cp.w), j = Math.floor((z / H + .5) * cp.h);
    return i < 0 || j < 0 || i >= cp.w || j >= cp.h ? 2 : cover[j * cp.w + i];
  };
  return { ...map, W, H, cols, rows, heights, dx, dz, cover, shade, cw: cp.w, ch: cp.h, hedges: hb, troops, height, classAt, near, brookDistance, crossings };
}
