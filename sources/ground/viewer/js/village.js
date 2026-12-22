// Houses, farms, churches, the castle and the mill. Footprints come from the 1770s survey. Farm and house forms follow the Albums de Croy (Hainaut, about 1600)
// and 17th-century farms surviving in the villages next to the field; which plot had which kind of building is our guess.
export function buildVillages(THREE, G) {
  const buf = () => ({ P: [], N: [], C: [], M: [] }), main = buf(), cells = new Map(); let B = main; const { sin, cos, PI } = Math;
  let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];
  const KIND = {}, tint = (hex, k = 1, id = KIND[hex] || 0) => { const c = new THREE.Color(hex), a = [c.r * k, c.g * k, c.b * k]; a.id = id; return a; };
  const DAUB = ['#bf9f68', '#b5935c', '#c9ae7c', '#ae8f5e'], LIME = ['#d9cfb6', '#cfc3a6', '#c9b993', '#ddd6c2'], BRICK = ['#8f6350', '#835a49', '#94705c'], THATCH = ['#7f6d4b', '#6f6043', '#8b7850'], TILE = ['#7d4c3a', '#6f4636', '#5f463c'], STONE = '#9a9282', SLATE = '#474c55';
  // surface kinds, drawn in the shader: 1 plaster, 2 brick, 3 thatch, 4 tile, 5 stone, 6 slate, 7 plaster with timbers, 8 wattle, 9 hay
  for (const [i, l] of [[1, LIME], [1, DAUB], [2, BRICK], [3, THATCH], [4, TILE], [5, [STONE, '#a39a86']], [6, [SLATE]]]) for (const h of l) KIND[h] = i;
  const extra = (x, z, f) => { const k = Math.floor(x / 700) + ',' + Math.floor(z / 700); if (!cells.has(k)) cells.set(k, Object.assign(buf(), { x: (Math.floor(x / 700) + .5) * 700, z: (Math.floor(z / 700) + .5) * 700 })); const o = B; B = cells.get(k); f(); B = o; };
  // a local frame: origin on the ground, turned about the vertical
  const at = (x, y, z, turn) => { const c = cos(turn), n = sin(turn); return p => [x + p[0] * c + p[2] * n, y + p[1], z - p[0] * n + p[2] * c]; };
  const tri = (a, b, c, col, o = a, e = b) => {                             // o and e fix the pattern's origin and its level direction
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let i = 0; i < 3; i++) n[i] /= l;
    const t = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], m = Math.hypot(...t) || 1; for (let i = 0; i < 3; i++) t[i] /= m; const w = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    for (const p of [a, b, c]) { const d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; B.P.push(...p); B.N.push(...n); B.C.push(col[0], col[1], col[2]); B.M.push(d[0] * t[0] + d[1] * t[1] + d[2] * t[2], Math.abs(d[0] * w[0] + d[1] * w[1] + d[2] * w[2]), col.id || 0); } };
  const quad = (f, a, b, c, d, col) => { [a, b, c, d] = [a, b, c, d].map(f); tri(a, b, c, col, a, b); tri(a, c, d, col, a, b); };
  const box = (f, x, y, z, w, h, d, col) => { const a = x - w / 2, b = x + w / 2, e = z - d / 2, g = z + d / 2, t = y + h; quad(f, [a, y, g], [b, y, g], [b, t, g], [a, t, g], col); quad(f, [b, y, e], [a, y, e], [a, t, e], [b, t, e], col); quad(f, [b, y, g], [b, y, e], [b, t, e], [b, t, g], col); quad(f, [a, y, e], [a, y, g], [a, t, g], [a, t, e], col); quad(f, [a, t, g], [b, t, g], [b, t, e], [a, t, e], col); };
  // ridge runs along z
  const roof = (f, x, y, z, w, h, d, col, hip = 0, gable = col) => { const a = x - w / 2, b = x + w / 2, e = z - d / 2, g = z + d / 2, r1 = [x, y + h, e + hip], r2 = [x, y + h, g - hip]; quad(f, [b, y, g], [b, y, e], r1, r2, col); quad(f, [a, y, e], [a, y, g], r2, r1, col); tri(...[[a, y, g], [b, y, g], r2].map(f), hip ? col : gable); tri(...[[b, y, e], [a, y, e], r1].map(f), hip ? col : gable); quad(f, [a, y, e], [b, y, e], [b, y, g], [a, y, g], [col[0] * .3, col[1] * .3, col[2] * .3]); };
  const cone = (f, x, y, z, r, h, n, col) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 * PI, b = (i + 1.5) / n * 2 * PI; tri(f([x + sin(a) * r, y, z + cos(a) * r]), f([x + sin(b) * r, y, z + cos(b) * r]), f([x, y + h, z]), col); } };
  const drum = (f, x, y, z, r, r2, h, n, col) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; quad(f, [x + sin(a) * r, y, z + cos(a) * r], [x + sin(b) * r, y, z + cos(b) * r], [x + sin(b) * r2, y + h, z + cos(b) * r2], [x + sin(a) * r2, y + h, z + cos(a) * r2], col); } };
  const low = (x, z, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => G.height(x + a, z + b)));

  let pickShutter = tint('#5d6b58');
  // a steep roof with the ridge along z, eaves that kick outwards, and ends that are plain gables (hip 0) or clipped by a half-hip
  function steep(f, x, y, z, w, H, d, col, hip, gable, h0) {
    const e = z - d / 2, g = z + d / 2, o = hip ? .45 : .2, k = hip ? .58 : 1, half = q => q < .14 ? w / 2 + .5 - (w * .09 + .5) * q / .14 : w * .41 * (1 - q) / .86, rows = [0, .14, k], c = hip ? H * (1 - k) * .75 : 0;
    for (const s of [-1, 1]) for (let i = 0; i < (hip ? 3 : 2); i++) { const q = rows[i], r = i === 2 ? 1 : rows[i + 1], a = x + s * half(q), b = x + s * half(r), t = i === 2 ? c : 0, y0 = y - .12 + H * q, y1 = y - .12 + H * r; quad(f, [a, y0, s > 0 ? g + o : e - o], [a, y0, s > 0 ? e - o : g + o], [b, y1, s > 0 ? e - o + t : g + o - t], [b, y1, s > 0 ? g + o - t : e - o + t], col); }
    for (const s of [-1, 1]) { const q = s > 0 ? g : e, A = f([x - w / 2, y - h0, q]), Z = f([x + w / 2, y - h0, q]), P = (r, m) => f([x + s * m * half(r), y - .12 + H * r, q]);
      tri(P(0, -.9), P(0, .9), P(.14, 1), gable, A, Z); tri(P(0, -.9), P(.14, 1), P(.14, -1), gable, A, Z); tri(P(.14, -1), P(.14, 1), P(k, 1), gable, A, Z); if (hip) { tri(P(.14, -1), P(k, 1), P(k, -1), gable, A, Z); const v = q + s * o, y1 = y - .12 + H * k; tri(f([x - s * half(k), y1, v]), f([x + s * half(k), y1, v]), f([x, y - .12 + H, v - s * c]), col); } }
    quad(f, [x - w / 2 - .5, y - .13, e - o], [x + w / 2 + .5, y - .13, e - o], [x + w / 2 + .5, y - .13, g + o], [x - w / 2 - .5, y - .13, g + o], [col[0] * .3, col[1] * .3, col[2] * .3]);
  }
  // One building, ridge along z. o: use 'home' | 'stable' | 'barn', yard side (-1, 1, or 0 for both), hip, stacks (chimney places from -.5 to .5), dormers, floors
  function wing(f, x, z, w, d, h, wall, top, pitch, o = {}) {
    if (typeof o === 'number') o = { stacks: o ? [.28] : [] };
    const { use = 'home', yard = 0, hip = 0, stacks = [], dormers = 0, floors = 1 } = o, H = w * pitch, dark = tint('#2a241e'), wood = tint('#5a4632'), stone = tint(STONE), sh = pickShutter, hard = wall.id === 2 || wall.id === 5, trim = hard ? stone : wood, X = (q, fn) => { const p = f([x, 0, q]); extra(p[0], p[2], fn); };
    box(f, x, -1.2, z, w, h + 1.2, d, wall); steep(f, x, h, z, w, H, d, top, hip, wall, h + 1.2);
    if (hard) box(f, x, -1.2, z, w + .16, 1.8, d + .16, stone);
    const hole = (e, y, q, a, b, kind) => { const s = x + e * (w / 2 + .09); box(f, x + e * w / 2, y, q, .22, b, a, dark); X(q, () => {
      box(f, s, y + b, q, .16, hard ? .2 : .14, a + .4, trim); if (y > .1) box(f, s, y - .12, q, .2, .12, a + .3, trim); for (const k of [-1, 1]) box(f, s, y, q + k * (a / 2 + .07), .14, b, .14, trim);
      if (kind === 'window') { box(f, s, y, q, .1, b, .07, trim); box(f, s, y + b * .58, q, .1, .07, a, trim); if (!hard) for (const k of [-1, 1]) box(f, s + e * .02, y, q + k * (a / 2 + .36), .06, b, .44, sh); }
      if (kind === 'door') { box(f, s - e * .03, 0, q, .08, b * .52, a, sh); box(f, s + e * .25, -.3, q, .6, .4, a + .5, stone); }
      if (kind === 'cart') { box(f, s - e * .02, 0, q - a / 4, .08, b, a / 2 - .06, wood); for (const v of [.6, b - .7]) box(f, s + e * .04, v, q - a / 4, .06, .16, a / 2 - .1, tint('#46362a')); box(f, s + e * 1.1, -.45, q, 2.4, .5, a + .4, tint('#a08c69')); } }); };
    for (const e of [-1, 1]) { const open = !yard || yard === e;
      if (use === 'home') { const n = Math.max(2, Math.round(d / 3)), door = Math.floor(n * (.35 + R() * .4)); for (let i = 0; i < n; i++) { const q = z - d / 2 + (i + .5) * d / n; if (i === door && open) hole(e, 0, q, 1.05, 2, 'door'); else if (open || i % 2) hole(e, Math.min(1, h * .4), q, open ? .95 : .55, open ? Math.min(1.3, h * .4) : .6, open ? 'window' : ''); if (floors > 1 && (open || i % 2)) hole(e, h * .6, q, .9, 1.15, 'window'); } }
      else if (use === 'stable') { const n = Math.max(1, Math.round(d / 4.6)); for (let i = 0; i < n; i++) { const q = z - d / 2 + (i + .5) * d / n; if (open) { hole(e, 0, q - .5, 1.25, 1.95, 'door'); hole(e, 1.3, q + 1.2, .5, .5, ''); } else hole(e, 1.6, q, .3, .6, ''); } }
      else { hole(e, 0, z + d * (R() - .5) * .2, 3, Math.min(3.5, h - .25), 'cart'); for (const k of [-.38, .38]) hole(e, h * .45, z + d * k, .22, .9, ''); } }
    for (const s of [-1, 1]) { const q = z + s * (d / 2 + .03); box(f, x, h + H * .16, q, .8, .95, .12, dark); X(z, () => { box(f, x, h + H * .16 - .1, q + s * .06, 1.05, .1, .1, trim); box(f, x, h + H * .16 + .95, q + s * .06, 1.05, .12, .1, trim); if (hard && !hip) for (const k of [-1, 1]) { const y0 = h + H * .14 - .1, y1 = h + H, v = q + s * .24, a = x + k * w * .41; quad(f, [a, y0, v], [x, y1, v], [x, y1 + .3, v], [a, y0 + .34, v], stone); quad(f, [a, y0 + .34, v], [x, y1 + .3, v], [x, y1 + .3, v - s * .4], [a, y0 + .34, v - s * .4], stone); } }); }
    for (let i = 0; i < dormers; i++) { const e = yard || 1, q = z + ((i + .5) / dormers - .5) * d * .8, l = w * .3, g = p => f([x + e * p[2], p[1], q - e * p[0]]); box(g, 0, h - .1, w / 2 - .25 - l / 2, 1.35, 1.75, l, wall); roof(g, 0, h + 1.62, w / 2 - .15 - l * .75, 1.6, 1.15, l * 1.5, top, 0, wall); box(g, 0, h + .35, w / 2 - .24, .75, 1.05, .1, dark); }
    X(z, () => { const l = d - (hip ? H * .55 : 0); box(f, x, h + H - .3, z, top.id === 3 ? .7 : .34, .32, l, Object.assign(top.map(v => v * .75), { id: top.id === 3 ? 3 : 4 })); });
    for (const s of stacks) box(f, x + .1, h + H * .62, z + d * s, .75, H * .38 + 1.15, 1.05, tint('#7a5747', 1, 2));
  }
  // village houses: one low storey of daub or timber frame under a steep thatch, often with a lower byre built on
  const house = (x, z, w, d, turn, town) => { pickShutter = tint(pick(['#5d6b58', '#6a4c39', '#5b6470', '#73654a']), .9); const brick = R() < (town ? .45 : .12), tile = R() < (town ? .7 : .1), f = at(x, low(x, z, 5), z, turn), wall = timber(tint(pick(brick ? BRICK : R() < .62 ? DAUB : LIME), .85 + R() * .2)), top = tint(pick(tile ? TILE : THATCH), .85 + R() * .3), pitch = tile ? .85 : .98, h = (town && R() < .6 ? 4.6 : 2.35) + R() * .4, hip = R() < (tile ? .25 : .55), k = R() < .5 ? 1 : -1;
    if (!town && d > 11.5) { const a = d * (.52 + R() * .12), b = d - a; wing(f, 0, -k * b / 2, w, a, h, wall, top, pitch, { hip, stacks: [k * .3] }); wing(f, 0, k * (a / 2 - .1), w * .86, b, h * .84, wall.id === 2 ? wall : timber(tint(pick(DAUB), .8 + R() * .2)), tint(pick(THATCH), .8 + R() * .3), .9, { use: 'stable', yard: R() < .5 ? 1 : -1, hip: R() < .5 }); }
    else wing(f, 0, 0, w, d, h, wall, top, pitch, { hip, stacks: [k * .28], floors: h > 4 ? 2 : 1, dormers: town && R() < .4 ? 1 : 0 });
    if (!town) extra(x, z, () => { const f = at(x, low(x, z, 7), z, turn); if (R() < .6) fence(f, w / 2 + 1, -d / 2, w / 2 + 6 + R() * 4, d / 2 + 2); if (R() < .3) { const a = -w / 2 - 4; drum(f, a, -.5, 1, 1.9, 1.5, 1, 9, tint('#4a3a22', 1, 9)); cone(f, a, .5, 1, 1.5, .5, 9, tint('#57452a', 1, 9)); } }); };
  const timber = c => { if (c.id === 1 && R() < .5) c.id = 7; return c; };
  const fence = (f, x0, z0, x1, z1) => { for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const p = f([x0 + (x1 - x0) * i / 4, 0, z0 + (z1 - z0) * j / 4]); if (G.classAt(p[0], p[2]) === 7 || G.brookDistance(p[0], p[2]) < 5) return; } const c = tint('#9a8560', 1, 8); box(f, (x0 + x1) / 2, -.5, z0, x1 - x0, 1.6, .08, c); box(f, (x0 + x1) / 2, -.5, z1, x1 - x0, 1.6, .08, c); const m = (z0 + z1) / 2; box(f, x1, -.5, (z0 + m - 1) / 2, .08, 1.6, m - 1 - z0, c); box(f, x1, -.5, (z1 + m + 1) / 2, .08, 1.6, z1 - m - 1, c); };
  const rick = (x, z, s) => { const f = at(x, G.height(x, z), z, 0), c = tint('#a58f55', .85 + R() * .25, 9); if (G.classAt(x, z) === 7) return; drum(f, 0, -.3, 0, 2.3 * s, 2.7 * s, 2.6 * s, 12, c); cone(f, 0, 2.3 * s, 0, 3 * s, 2.8 * s, 12, c); };
  // Separate buildings of different heights round a yard, as in the painted view of the Cattoire farm at Blicquy: the dwelling across the back,
  // a big barn on one side, stables and sheds on the other, and a hedge, paling or wall in front. The richest get a brick gate tower.
  function farm(x, z, w, d, turn) {
    const f = at(x, low(x, z, w / 2.5), z, turn), m = R() < .5 ? 1 : -1, big = w * d > 900, rich = R() < (big ? .6 : .22), side = q => f([q[2], q[1], -q[0]]), t = Math.min(7.4, w * .27, d * .3), bt = Math.min(9, w * .31);
    const hard = rich ? (R() < .3 ? tint(pick(LIME), 1.02) : tint(pick(BRICK), .9 + R() * .2)) : timber(tint(pick(DAUB), .9 + R() * .2)), soft = () => { const c = tint(pick(R() < .7 ? DAUB : LIME), .85 + R() * .2); c.id = R() < .65 ? 7 : 1; return c; }, straw = () => tint(pick(THATCH), .8 + R() * .3), tile = rich && R() < .65, top = tile ? tint(pick(TILE), .9 + R() * .25) : straw(), out = rich && R() < .6;
    pickShutter = tint(pick(['#5d6b58', '#6a4c39', '#5b6470', '#73654a']), .9);
    // dwelling: low as in the Hainaut views, two storeys only on some of the richest, like the survivors at Mellet and Frasnes
    const span = w - 1, L1 = Math.min(span * (.5 + R() * .12), 21), L2 = Math.min(span - L1 - 2, 6 + R() * 7), floors = rich && big && R() < .4 ? 2 : 1, h = floors > 1 ? 5.6 : 2.9 + R() * .4, c = m * (span / 2 - L1 / 2) * (.3 + R() * .5);
    wing(side, d / 2 - t / 2, -c, t, L1, h, hard, top, tile ? .9 : 1, { yard: -1, floors, stacks: [-.3, .22], dormers: rich ? 2 : 0, hip: !rich && R() < .6 });
    const c2 = c - m * (L1 / 2 + L2 / 2 - .1); if (L2 > 4 && Math.abs(c2) + L2 / 2 < w / 2 + 1) wing(side, d / 2 - t / 2 + .2, -c2, t * .86, L2, Math.min(h * .82, 2.7), out ? hard : soft(), tile && out ? top : straw(), .9, { use: 'stable', yard: -1, hip: !out && R() < .5 });
    // the two sides: a barn, and stables in two or three steps
    const z0 = -d / 2 + t + 2.2, len = d / 2 - z0, B1 = Math.min(len, 12 + R() * 9, d * .7), bw = rich && R() < .45, xb = m * (w / 2 - bt / 2), zb = z0 + (len - B1) * R();
    if (B1 > 7) wing(f, xb, zb + B1 / 2, bt, B1, 3.9 + R() * .7, bw ? hard : soft(), straw(), 1.02, { use: 'barn', hip: R() < .7 });
    let q = z0 + R() * 2; const end = d / 2 - .5; for (let i = 0; i < 3 && end - q > 5; i++) { const l = Math.min(end - q, 6 + R() * 7), k = t * (.78 + R() * .18), th = tile && out ? top : straw(); wing(f, -m * (w / 2 - k / 2), q + l / 2, k, l, 2.3 + R() * 1.1, out ? hard : soft(), th, .9 + R() * .12, { use: 'stable', yard: m, hip: R() < .4 }); q += l + (R() < .35 ? 2.5 + R() * 2 : -.1); }
    // the front
    const fw = w - t - bt, fx = m * (t - bt) / 2, fz = d / 2 - .5; if (fw < 6) return;
    const wallTo = (e, from, h, thick, col, sunk) => { const a = fx + e * from, b = e * (w / 2 - .4); if ((b - a) * e > .3) box(f, (a + b) / 2, -sunk, fz, Math.abs(b - a), h, thick, col); };
    if (rich && big && R() < .55) { const st = tint(STONE), sl = tint(R() < .5 ? SLATE : TILE[1]), T = tint(pick(BRICK)); box(f, fx, -1, fz, 5, 7.6, 5, T); box(f, fx, -1, fz, 5.16, 1.6, 5.16, st); cone(f, fx, 6.5, fz, 3.95, 5, 4, sl);
      box(f, fx, 0, fz, 2.9, 3, 5.3, tint('#241f1a')); for (const e of [-1, 1]) { box(f, fx, 3, fz + e * 2.55, 3.5, .35, .2, st); for (const k of [-1, 1]) box(f, fx + k * 1.6, 0, fz + e * 2.55, .35, 3, .2, st); for (let i = -2; i <= 2; i++) box(f, fx + i * .55, 5.2, fz + e * 2.5, .2, .26, .1, tint('#241f1a')); wallTo(e, 2.5, 3.6, .5, T, 1); }
      if (R() < .3) { const cx = m * (w / 2 + .5); drum(f, -cx, -1.5, fz, 2.2, 2.1, 7.5, 12, T); cone(f, -cx, 6, fz, 2.75, 4.2, 12, tint(SLATE)); } }
    else { const wood = tint('#5a4632'); for (const e of [-1, 1]) { box(f, fx + e * 1.9, -.6, fz, .3, 3.6, .3, wood); if (rich) wallTo(e, 2, 3, .45, hard, 1); else wallTo(e, 2, 1.7, .1, tint('#9a8560', 1, 8), .5); } box(f, fx, 2.9, fz, 4.4, .3, .34, wood); }
    extra(x, z, () => { const c = tint('#54432a', 1, 9), a = -m * w * .08; drum(f, a, -.4, d * .06, 2.5, 2, 1, 9, c); cone(f, a, .55, d * .06, 2.05, .45, 9, c); });
  }
  function ricks(x, z, w) { extra(x, z, () => { for (let i = 0, n = 1 + Math.floor(R() * 3); i < n; i++) { const a = R() * 6.28, d = w * .75 + 5 + R() * 9; rick(x + cos(a) * d, z + sin(a) * d, .8 + R() * .4); } }); }
  function church(x, z, big) {                                            // tower at the west end, choir to the east
    const f = at(x, low(x, z, 12), z, PI / 2), k = big ? 1.35 : 1, st = tint(STONE), sl = tint(SLATE), dk = tint('#23211f');
    box(f, 0, -1.5, 0, 9 * k, 9 * k, 20 * k, st); roof(f, 0, 7.5 * k, 0, 9.8 * k, 7 * k, 20.6 * k, sl); box(f, 0, -1.5, 13 * k, 6.5 * k, 7.5 * k, 7 * k, st); roof(f, 0, 6 * k, 13 * k, 7.2 * k, 5 * k, 7.6 * k, sl, 2.5);
    box(f, 0, -1.5, -12.5 * k, 6.4 * k, 18 * k, 6.4 * k, st); cone(f, 0, 16.5 * k, -12.5 * k, 5 * k, 14 * k, 4, sl);
    for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) box(f, e * 4.5 * k, 2.4 * k, (-7 + i * 4.6) * k, .14, 3.4 * k, 1.2 * k, dk); box(f, e * 3.2 * k, 12 * k, -12.5 * k, .14, 2.4 * k, 1.5 * k, dk); }
  }
  // haycocks: the hay harvest runs through late June and early July
  for (let i = 0; i < 14000; i++) { const x = (R() - .5) * (G.W - 60), z = (R() - .5) * (G.H - 60); if (G.classAt(x, z) !== 4 || G.brookDistance(x, z) < 12) continue; if (Math.sin(x * .006 + 1) + Math.sin(z * .0071) < .3) continue; extra(x, z, () => { const f = at(x, G.height(x, z), z, 0), c = tint('#94894a', .8 + R() * .3, 9), s = .7 + R() * .4; drum(f, 0, -.2, 0, 1.1 * s, .9 * s, 1 * s, 8, c); cone(f, 0, .8 * s, 0, .92 * s, .7 * s, 8, c); }); }
  // small bridges where the mapped roads cross a brook
  for (const [x, z, turn] of G.crossings) { const f = at(x, G.height(x, z), z, turn), st = tint(STONE), dk = tint('#1d1a16'); box(f, 0, -.35, 0, 4.6, .55, 11, st); for (const e of [-1, 1]) { box(f, e * 2.35, -1.3, 0, .4, 2.1, 9, st); box(f, e * 2.57, -1.3, 0, .06, .85, 2.2, dk); } box(f, 0, .16, 0, 4.2, .06, 11.6, tint('#a08c69')); }
  const churches = G.places.filter(p => p.church), [CX, CZ] = G.castle; let castle = null;
  for (const [x, z, w, d, turn, yard] of G.buildings) {
    const dc = Math.hypot(x - CX, z - CZ);
    if (yard) { if (dc < 70 && (!castle || w * d > castle[2] * castle[3])) castle = [x, z, w, d, turn]; else { farm(x, z, w, d, turn); ricks(x, z, Math.max(w, d)); } }
    else { if (churches.some(p => Math.hypot(p.at[0] - x, p.at[1] - z) < 17)) continue; const n = Math.ceil(d / 19), l = d / n, near = Math.hypot(x - G.places[0].at[0], z - G.places[0].at[1]) < 420; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * l; house(x + sin(turn) * o, z + cos(turn) * o, Math.min(w, 7.6), l - (n > 1 ? 1.6 : 0), turn, near); } }
  }
  for (const p of churches) church(p.at[0], p.at[1], p.name === 'Fleurus');
  { const [x, z, w, d, turn] = castle || [CX, CZ, 40, 40, .7], f = at(x, low(x, z, 20), z, turn), st = tint('#a39a86'), sl = tint(SLATE), W = Math.max(w, 36), D = Math.max(d, 36);
    for (const e of [-1, 1]) { wing(f, e * (W / 2 - 4), 0, 8, D, 7, st, sl, .75, 1); for (const g of [-1, 1]) { drum(f, e * W / 2, -2, g * D / 2, 4, 3.8, 13, 14, st); cone(f, e * W / 2, 11, g * D / 2, 4.7, 7, 14, sl); } } wing(q => f([q[2], q[1], -q[0]]), -D / 2 + 4, 0, 8, W - 14, 8, st, sl, .75, 1); box(f, 0, -2, D / 2, W - 6, 6.5, 1.2, st); box(f, 0, 0, D / 2, 3.4, 3.6, 1.5, tint('#2a241e')); }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const solid = b => { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', b.P], ['normal', b.N], ['color', b.C], ['aM', b.M]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m; };
  const mesh = solid(main), extras = [...cells.values()].map(b => { const m = solid(b); m.userData = { x: b.x, z: b.z }; m.visible = false; return m; }); mesh.frustumCulled = false;

  // stone tower mill
  const mill = new THREE.Group(), L = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), [mx, mz] = G.mills[0].at, sails = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.6, 13, 18), L('#a59c88')); body.position.y = 5.5; const cap = new THREE.Mesh(new THREE.ConeGeometry(4, 4, 18), L('#5d5140')); cap.position.y = 14; sails.position.set(0, 12.8, 4.4);
  for (let k = 0; k < 4; k++) { const h = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(.25, 10.5, .2), L('#4b4034')), c = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 8.4), L('#d3c8ae')); a.position.y = 5.2; c.position.set(1, 6, 0); h.add(a, c); h.rotation.z = k * PI / 2; sails.add(h); }
  mill.add(body, cap, sails); mill.position.set(mx, G.height(mx, mz), mz); mill.rotation.y = -2.2; mill.traverse(o => { o.castShadow = true; });
  return { mesh, extras, material, mill, sails, triangles: main.P.length / 9 };
}
