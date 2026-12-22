// The map in the corner, with our own side at the bottom, drawn like an engraved plan of the 1690s.
// drawPlan(canvas, ground, battle, look)
//   ground: { height(x, z), PLACES }           the game's own js/field.js fits as it is
//   battle: { // units: [{ x, z, h, w, d, n, side, mounted, picked }]
//       side, units, smoke, couriers, general, eye }   metres, z towards the Allies
//   look:   { size, dark, span }               size in CSS pixels, span = metres across, bare = no paper colour, so that the page behind shows
// The ground is drawn once per size and kept; only troops, smoke and riders are redrawn.
export const planCache = new Map();
export function drawPlan(cv, ground, b, { size = 220, dark = false, span = 640, round = false, bare = false } = {}) {
  const dpr = Math.min(2, devicePixelRatio || 1),
    W = size,
    k = W / span,
    m = b.side ? -1 : 1;
  const X = x => W / 2 - m * x * k,
    Z = z => W / 2 - m * z * k;
  const ink = dark ? '#efe6d2' : '#231c16',
    paper = dark ? '#2b2720' : '#ebe5d6';
  cv.width = cv.height = W * dpr;
  cv.style.width = cv.style.height = W + 'px';
  const c = cv.getContext('2d'),
    key = [W, dpr, dark, m, span, round, bare].join();
  if (!planCache.has(key)) planCache.set(key, base());
  c.clearRect(0, 0, W * dpr, W * dpr);
  c.drawImage(planCache.get(key), 0, 0);
  c.scale(dpr, dpr);

  // smoke: a soft grey wash, as an engraver's assistant would tint it
  c.fillStyle = dark ? '#d8d2c4' : '#8d867a';
  for (const [x, z, s] of b.smoke) {
    c.globalAlpha = Math.min(0.5, 0.12 + s * 0.9);
    c.beginPath();
    c.arc(X(x), Z(z), 5, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  b.units.forEach(u => {
    if (!u.n) return;
    const own = u.side === b.side,
      w = Math.max(9, u.w * k),
      h = u.mounted ? 8 : 6.5;
    c.save();
    c.translate(X(u.x), Z(u.z));
    c.rotate(-u.h + (m > 0 ? 0 : Math.PI));
    c.fillStyle = own ? '#5f86b8' : '#c4523c';
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = '#1d1712';
    c.lineWidth = 0.7;
    c.beginPath();
    if (u.mounted) {
      c.moveTo(-w / 2, h / 2);
      c.lineTo(w / 2, -h / 2);
    } // horse: one diagonal
    else
      for (let y = -h / 2 + 2; y < h / 2 - 0.5; y += 2) {
        c.moveTo(-w / 2, y);
        c.lineTo(w / 2, y);
      } // foot: ruled along the ranks, as in 1692
    c.stroke();
    const on = u.picked;
    c.lineWidth = on ? 2.2 : 1;
    if (on) c.strokeStyle = dark ? '#fff' : '#000';
    c.strokeRect(-w / 2 - (on ? 1.5 : 0), -h / 2 - (on ? 1.5 : 0), w + (on ? 3 : 0), h + (on ? 3 : 0));
    c.restore();
  });
  c.fillStyle = c.strokeStyle = ink;
  for (const [x, z] of b.couriers) {
    c.beginPath();
    c.arc(X(x), Z(z), 2.3, 0, 7);
    c.fill();
  }
  {
    const { x, z, picked } = b.general,
      px = X(x),
      pz = Z(z);
    c.lineWidth = picked ? 2.8 : 1.4;
    c.beginPath();
    c.arc(px, pz, 4.5, 0, 7);
    c.moveTo(px - 7, pz);
    c.lineTo(px + 7, pz);
    c.moveTo(px, pz - 7);
    c.lineTo(px, pz + 7);
    c.stroke();
  }
  if (b.eye) {
    const e = b.eye,
      ex = X(e.x),
      ez = Z(e.z),
      L = 46,
      r = a => [ex - m * Math.sin(e.yaw + a) * L, ez - m * Math.cos(e.yaw + a) * L];
    c.globalAlpha = 0.75;
    c.lineWidth = 1;
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(...r(-0.6));
    c.lineTo(ex, ez);
    c.lineTo(...r(0.6));
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
  }

  function base() {
    const o = document.createElement('canvas');
    o.width = o.height = W * dpr;
    const g = o.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = paper;
    if (!bare) g.fillRect(0, 0, W, W);
    g.strokeStyle = g.fillStyle = ink;
    g.lineCap = 'round';
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      P = ground.PLACES,
      inv = p => [((W / 2 - p[0]) / k) * m, ((W / 2 - p[1]) / k) * m];
    // hills: short strokes running downhill, denser and longer where it is steeper
    g.lineWidth = 0.6;
    for (let y = 3; y < W; y += 3.6)
      for (let x = 3; x < W; x += 3.6) {
        const p = [x + rnd() * 2.4, y + rnd() * 2.4],
          [wx, wz] = inv(p),
          sx = (ground.height(wx + 6, wz) - ground.height(wx - 6, wz)) / 12,
          sz = (ground.height(wx, wz + 6) - ground.height(wx, wz - 6)) / 12,
          s = Math.hypot(sx, sz);
        if (s < 0.052 + rnd() * 0.03) continue;
        const L = Math.min(5.5, s * 48),
          dx = (sx / s) * m * L,
          dz = (sz / s) * m * L;
        g.globalAlpha = Math.min(0.62, s * 5.5);
        g.beginPath();
        g.moveTo(...p);
        g.lineTo(p[0] + dx, p[1] + dz);
        g.stroke();
      }
    g.globalAlpha = 1;
    // the road, two fine lines
    for (const s of [-3.5, 3.5]) {
      g.lineWidth = 0.7;
      g.globalAlpha = 0.75;
      g.beginPath();
      for (let z = -span / 2; z <= span / 2; z += 12) {
        const x = 210 + 40 * Math.sin(z * 0.008) + z * 0.12 + (s / k) * 0.35;
        g[z === -span / 2 ? 'moveTo' : 'lineTo'](X(x), Z(z));
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    const tree = (x, y, r) => {
      g.fillStyle = paper;
      g.lineWidth = 0.7;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = ink;
      g.beginPath();
      g.arc(x, y, r, -0.7, 2.2);
      g.fill();
      g.beginPath();
      g.moveTo(x, y + r);
      g.lineTo(x, y + r + 1.6);
      g.stroke();
    };
    for (const [hx, hz, ix, iz] of P.hedges) {
      const n = (Math.hypot(ix - hx, iz - hz) * k) / 4.4;
      for (let i = 0; i <= n; i++)
        tree(X(hx + ((ix - hx) * i) / n) + rnd() - 0.5, Z(hz + ((iz - hz) * i) / n) + rnd() - 0.5, 1.1);
    }
    for (const [wx, wz, r, n] of P.woods) {
      const L = [];
      for (let i = 0; i < n * 0.5; i++) {
        const a = rnd() * 6.3,
          q = Math.sqrt(rnd()) * r;
        L.push([X(wx + Math.cos(a) * q), Z(wz + Math.sin(a) * q)]);
      }
      L.sort((a, b) => a[1] - b[1]).forEach(p => tree(...p, 2.3));
    }
    const house = (x, y, s) => {
      g.fillStyle = paper;
      g.lineWidth = 0.7;
      g.beginPath();
      g.rect(x, y, s * 1.5, s);
      g.fill();
      g.stroke();
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(x - 0.5, y);
      g.lineTo(x + s * 0.4, y - s * 0.7);
      g.lineTo(x + s * 1.1, y - s * 0.7);
      g.lineTo(x + s * 1.5 + 0.5, y);
      g.fill();
    };
    for (const [vx, vz, n] of P.villages) {
      for (let i = 0; i < n * 0.5; i++) house(X(vx) + (rnd() - 0.5) * 30, Z(vz) + (rnd() - 0.5) * 18, 3.4);
      const x = X(vx),
        y = Z(vz);
      g.fillStyle = ink;
      g.beginPath();
      g.moveTo(x - 2.4, y);
      g.lineTo(x, y - 13);
      g.lineTo(x + 2.4, y);
      g.fill();
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x, y - 17);
      g.lineTo(x, y - 12);
      g.moveTo(x - 1.7, y - 15.3);
      g.lineTo(x + 1.7, y - 15.3);
      g.stroke();
    }
    for (const f of P.farms) house(X(f[0]), Z(f[1]), 4);
    {
      const x = X(P.mill[0]),
        y = Z(P.mill[1]);
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x - 2, y + 4);
      g.lineTo(x, y - 3);
      g.lineTo(x + 2, y + 4);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(x - 5, y - 8);
      g.lineTo(x + 5, y + 2);
      g.moveTo(x + 5, y - 8);
      g.lineTo(x - 5, y + 2);
      g.stroke();
    }
    // compass, and a scale in toises (1 toise = 1.949 m)
    if (!round) {
      const x = W - 25,
        y = 32,
        R = 14;
      g.fillStyle = paper;
      g.beginPath();
      g.arc(x, y, R - 3, 0, 7);
      g.fill();
      g.lineWidth = 0.8;
      g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4,
          l = i % 2 ? R * 0.66 : R,
          up = m > 0 ? 0 : Math.PI;
        g.save();
        g.translate(x, y);
        g.rotate(a + up);
        g.beginPath();
        g.moveTo(0, -l);
        g.lineTo(2.6, -2.6);
        g.lineTo(0, 0);
        g.fillStyle = ink;
        g.fill();
        g.beginPath();
        g.moveTo(0, -l);
        g.lineTo(-2.6, -2.6);
        g.lineTo(0, 0);
        g.closePath();
        g.fillStyle = paper;
        g.fill();
        g.lineWidth = 0.5;
        g.stroke();
        g.restore();
      }
      g.fillStyle = ink;
      g.font = '13px "IM Fell DW Pica",serif';
      g.textAlign = 'center';
      g.fillText('N', x, m > 0 ? y - R - 2 : y + R + 11);
      const L = 194.9 * k,
        sx = 9,
        sy = W - 11;
      g.fillStyle = paper;
      g.fillRect(sx - 5, sy - 17, L + 12, 25);
      g.strokeStyle = ink;
      g.lineWidth = 0.8;
      g.strokeRect(sx, sy, L, 3.6);
      g.fillStyle = ink;
      g.fillRect(sx, sy, L / 4, 3.6);
      g.fillRect(sx + L / 2, sy, L / 4, 3.6);
      g.textAlign = 'left';
      g.font = 'italic 600 14px "EB Garamond",serif';
      g.fillText('100 toises', sx, sy - 4);
    }
    return o;
  }
}
