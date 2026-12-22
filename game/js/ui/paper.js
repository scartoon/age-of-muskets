// Real-looking late 17th-century paper for the panels, drawn once per panel and then only shown, never redrawn while the game runs.
//   The wander of the edge (one wave about every 4 to 5 mm of the page) copies the cut edge of a leaf in Giffart's book, 1697.
//   Paper.ready(folder) -> Promise       loads paper.webp and ghost.webp
//   Paper.sheet(el, { r, ghost, state }) puts a sheet of paper behind an element: slightly wavy, soft, translucent edge, no two alike
//   Paper.frame(el, { r, state })        draws the inked border and the pressed rim of a copper plate over a picture
// state: '' or 'on' (chosen, ringed in red ink)
export const Paper = (() => {
  const M = 9,
    kept = new Map();
  let tile, ghost; // M: margin round the element for the edge and its shadow
  const load = src =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = src;
    });
  const rng = seed => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const hash = s => {
    let h = 7;
    for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 2147483646;
    return h + 1;
  };
  const canvas = (w, h) => {
    const c = document.createElement('canvas'),
      d = Math.min(2, Math.max(1, devicePixelRatio || 1));
    c.width = Math.round(w * d);
    c.height = Math.round(h * d);
    const x = c.getContext('2d');
    x.scale(d, d);
    return [c, x];
  };

  // Smooth noise round a closed outline: a slow wander plus a finer roughness.
  function wobble(R, len, waves) {
    const T = waves.map(([size, amp]) => {
      const n = Math.max(3, Math.round(len / size));
      return [Array.from({ length: n }, () => (R() - 0.5) * 2 * amp), n];
    });
    return t =>
      T.reduce((s, [v, n]) => {
        const p = t * n,
          i = Math.floor(p),
          f = p - i,
          k = f * f * (3 - 2 * f);
        return s + v[i % n] * (1 - k) + v[(i + 1) % n] * k;
      }, 0);
  }
  // A rounded rectangle whose sides and corners stray a little. Every corner has its own radius.
  function outline(R, x, y, w, h, r, waves, grow = 0) {
    const rad = [0, 0, 0, 0].map(() => r * (0.75 + R() * 0.5)),
      P = [],
      arc = (cx, cy, q, a) => {
        for (let i = 0; i <= 6; i++) {
          const b = a + ((i / 6) * Math.PI) / 2;
          P.push([cx + Math.cos(b) * q, cy + Math.sin(b) * q, Math.cos(b), Math.sin(b)]);
        }
      },
      side = (ax, ay, bx, by, nx, ny) => {
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2));
        for (let i = 1; i < n; i++) P.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, nx, ny]);
      };
    const [a, b, c, d] = rad;
    arc(x + a, y + a, a, Math.PI);
    side(x + a, y, x + w - b, y, 0, -1);
    arc(x + w - b, y + b, b, -Math.PI / 2);
    side(x + w, y + b, x + w, y + h - c, 1, 0);
    arc(x + w - c, y + h - c, c, 0);
    side(x + w - c, y + h, x + d, y + h, 0, 1);
    arc(x + d, y + h - d, d, Math.PI / 2);
    side(x, y + h - d, x, y + a, -1, 0);
    const f = wobble(R, 2 * (w + h), waves);
    return P.map(([px, py, nx, ny], i) => {
      const o = f(i / P.length) + grow;
      return [px + nx * o, py + ny * o];
    });
  }
  const trace = (x, P) => {
    x.beginPath();
    P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
    x.closePath();
  };
  // A line drawn with the burin: its weight swells and thins.
  function inkLine(x, R, P, width, colour) {
    const f = wobble(R, P.length * 2, [
      [26, 0.28],
      [6, 0.2],
    ]);
    x.strokeStyle = colour;
    x.lineCap = 'round';
    for (let i = 0; i < P.length; i++) {
      const q = P[(i + 1) % P.length];
      x.lineWidth = Math.max(0.4, width * (1 + f(i / P.length)));
      x.beginPath();
      x.moveTo(...P[i]);
      x.lineTo(...q);
      x.stroke();
    }
  }

  function makeSheet(w, h, seed, { r = 4, ghost: g = 0, state = '', rough = 1 }) {
    const R = rng(seed),
      W = w + 2 * M,
      H = h + 2 * M,
      waves = [
        [70, 0.7 * rough],
        [23, 0.95 * rough],
        [5, 0.34 * rough],
      ],
      [mask, m] = canvas(W, H),
      s0 = (R() * 1e6) | 0;
    // thin feathered rim, then the full sheet inside it, then a few loose fibres
    m.fillStyle = '#000';
    for (const [grow, a] of [
      [1.1, 0.3],
      [0.45, 0.45],
      [-0.35, 1],
    ]) {
      m.globalAlpha = a;
      trace(m, outline(rng(s0 + (grow > 0 ? (grow * 90) | 0 : 0)), M, M, w, h, r, waves, grow));
      m.fill();
    }
    m.globalAlpha = 0.55;
    m.lineWidth = 0.45;
    const E = outline(rng(s0), M, M, w, h, r, waves);
    for (let i = 0; i < (w + h) / 26; i++) {
      const p = E[(R() * E.length) | 0],
        a = R() * 6.3,
        l = 1 + R() * 1.8;
      m.beginPath();
      m.moveTo(...p);
      m.quadraticCurveTo(
        p[0] + Math.cos(a) * l,
        p[1] + Math.sin(a) * l,
        p[0] + Math.cos(a + 0.7) * l * 1.5,
        p[1] + Math.sin(a + 0.7) * l * 1.5,
      );
      m.stroke();
    }
    // paper colour and grain from the book, a different part of the sheet each time
    m.globalAlpha = 1;
    m.globalCompositeOperation = 'source-in';
    const p = m.createPattern(tile, 'repeat'),
      fx = R() < 0.5 ? -0.5 : 0.5,
      fy = R() < 0.5 ? -0.5 : 0.5;
    m.save();
    m.translate(-R() * 300, -R() * 160);
    m.scale(fx, fy);
    m.fillStyle = p;
    m.fillRect(-4000, -4000, 8000, 8000);
    m.restore();
    m.globalCompositeOperation = 'source-atop';
    if (state === 'on') {
      m.fillStyle = '#fffaf0a0';
      m.fillRect(0, 0, W, H);
    }
    if (g) {
      m.globalAlpha = g;
      const k = Math.max(w / 300, 0.55);
      m.drawImage(ghost, M + (R() - 0.7) * 40, M - R() * 330 * k, ghost.width * k * 0.75, ghost.height * k * 0.75);
      m.globalAlpha = 1;
    }
    for (let i = 0; i < (w * h) / 2600; i++) {
      m.fillStyle = R() < 0.6 ? '#8a6a3c99' : '#4f463899';
      m.save();
      m.translate(M + R() * w, M + R() * h);
      m.rotate(R() * 6.3);
      m.fillRect(0, 0, 0.5 + R() * 1.5, 0.45);
      m.restore();
    } // shives, the small brown bits in rag paper
    {
      const c = m.createLinearGradient(0, 0, W, H);
      c.addColorStop(0, '#fff8e414');
      c.addColorStop(1, '#5a431f1c');
      m.fillStyle = c;
      m.fillRect(0, 0, W, H);
    }
    m.lineJoin = 'round';
    for (const [lw, a] of [
      [7, 0.035],
      [3.4, 0.06],
      [1.3, 0.16],
    ]) {
      m.strokeStyle = `rgba(92,68,34,${a})`;
      m.lineWidth = lw;
      trace(m, E);
      m.stroke();
    } // the edge has been handled
    if (state === 'on')
      inkLine(
        m,
        R,
        outline(rng(s0 + 5), M + 3.2, M + 3.2, w - 6.4, h - 6.4, Math.max(2, r - 3), [
          [60, 0.5],
          [12, 0.25],
        ]),
        2.2,
        '#a8321f',
      );
    const [out, o] = canvas(W, H);
    o.shadowColor = '#0009';
    o.shadowBlur = 6 * (out.width / W);
    o.shadowOffsetY = 1.6 * (out.width / W);
    o.drawImage(mask, 0, 0, W, H);
    return out;
  }
  function makeFrame(w, h, seed, { r = 2.5, state = '' }) {
    const R = rng(seed),
      [out, x] = canvas(w, h),
      I = 4,
      on = state === 'on';
    // the copper plate pressed a shallow rim into the damp sheet: dark on one side, light on the other
    const rim = outline(R, 1.2, 1.2, w - 2.4, h - 2.4, r + 2, [
      [50, 0.35],
      [9, 0.15],
    ]);
    x.lineWidth = 1;
    x.strokeStyle = '#5a431f55';
    trace(x, rim);
    x.stroke();
    x.save();
    x.translate(0.8, 0.9);
    x.strokeStyle = '#fffdf4aa';
    trace(x, rim);
    x.stroke();
    x.restore();
    inkLine(
      x,
      R,
      outline(R, I, I, w - 2 * I, h - 2 * I, r, [
        [45, 0.4],
        [8, 0.2],
      ]),
      on ? 3 : 1.5,
      on ? '#a8321f' : '#2a1f15',
    );
    return out;
  }
  const get = (kind, make, w, h, id, o) => {
    const k = [kind, id, w, h, o.r, o.ghost, o.state, o.rough, devicePixelRatio].join();
    if (!kept.has(k)) {
      if (kept.size > 400) kept.clear();
      kept.set(k, make(w, h, hash(kind + id), o));
    }
    return kept.get(k);
  };
  function put(el, c, cls, css) {
    const old = [...el.children].find(n => n.classList.contains(cls));
    if (old === c) return;
    if (c.isConnected) {
      const d = c.cloneNode();
      d.getContext('2d').drawImage(c, 0, 0);
      c = d;
    }
    c.className = cls;
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = css;
    old ? old.replaceWith(c) : el.prepend(c);
  }
  return {
    ready: async dir => {
      [tile, ghost] = await Promise.all([load(dir + '/paper.webp'), load(dir + '/ghost.webp')]);
    },
    sheet(el, id, o = {}) {
      const w = el.offsetWidth,
        h = el.offsetHeight;
      if (!tile || !w) return;
      put(
        el,
        get('sheet', makeSheet, w, h, id, o),
        'sheet',
        `position:absolute;left:${-M - el.clientLeft}px;top:${-M - el.clientTop}px;width:${w + 2 * M}px;height:${h + 2 * M}px;z-index:-1;pointer-events:none`,
      );
    },
    frame(el, id, o = {}) {
      const w = el.offsetWidth,
        h = el.offsetHeight;
      if (!tile || !w) return;
      put(
        el,
        get('frame', makeFrame, w, h, id, o),
        'frame',
        `position:absolute;left:0;top:0;width:${w}px;height:${h}px;z-index:1;pointer-events:none`,
      );
    },
  };
})();
