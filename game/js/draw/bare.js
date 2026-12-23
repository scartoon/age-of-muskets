// The models were made with their hats on for good: open below, and nothing but skin under them. For men who take them off, this adds
// the hair on top of the head and the lining of the hat, as two more parts in the store of js/draw/models.js.
const { sin, cos, PI, round } = Math;

/** A cap of an egg: points, normals and triangles. from the pole down to the angle 'low'. */
function dome([x, y, z], [a, b, c], low, tilt, rings, n) {
  const P = [],
    N = [],
    T = [],
    [k, s] = [cos(tilt), sin(tilt)],
    turn = (u, v, w) => [u, v * k - w * s, v * s + w * k];
  for (let r = 0; r <= rings; r++)
    for (let i = 0; i < n; i++) {
      const p = (r / rings) * low,
        q = (i / n) * 2 * PI,
        [u, v, w] = [sin(p) * sin(q), cos(p), sin(p) * cos(q)],
        at = turn(a * u, b * v, c * w),
        to = turn(u / a, v / b, w / c),
        l = Math.hypot(...to);
      P.push(at[0] + x, at[1] + y, at[2] + z);
      N.push(...to.map(e => round((e / l) * 127)), 0);
      if (r < rings) {
        const j = (i + 1) % n,
          [A, B] = [r * n + i, r * n + j];
        T.push(A, A + n, B, B, A + n, B + n);
      }
    }
  return { P, N, T };
}
/** The bottom of the crown, seen from below: a shallow bowl. */
function lining(n) {
  const P = [0, 0.215, 0.01],
    N = [0, -127, 0, 0],
    T = [];
  for (let i = 0; i < n; i++) {
    const q = (i / n) * 2 * PI;
    P.push(0.112 * sin(q), 0.158, 0.01 + 0.118 * cos(q));
    N.push(round(-60 * sin(q)), -110, round(-60 * cos(q)), 0);
    T.push(0, 1 + ((i + 1) % n), 1 + i);
  }
  return { P, N, T };
}

/** store: what men.json holds, with 'bin'. Adds the parts 'scalp' and 'lining' and gives them to every variant. */
export function bareHeads(store, { hair, leather }) {
  const extra = [],
    HEAD = 2;
  let at = store.bin.byteLength;
  const add = a => {
      const here = at;
      extra.push([here, new Uint8Array(a.buffer)]);
      at += (a.byteLength + 7) & ~7;
      return here;
    },
    part = ({ P, N, T }, slot) => {
      const n = P.length / 3,
        B = new Uint8Array(n * 4),
        K = new Uint8Array(n * 4).fill(180);
      for (let k = 0; k < n; k++) {
        B.set([HEAD, HEAD, 0, slot], k * 4);
        K[k * 4 + 3] = 255;
      }
      return [n, T.length, add(new Float32Array(P)), add(new Int8Array(N)), add(B), add(K), add(new Uint16Array(T))];
    },
    levels = store.parts.head0.length;
  at = (at + 7) & ~7;
  store.parts.scalp = [];
  store.parts.lining = [];
  for (let l = 0; l < levels; l++) {
    const n = [16, 10, 6, 5][l] ?? 5;
    store.parts.scalp.push(
      part(dome([0, 0.1, -0.008], [0.102, 0.137, 0.115], 1.5, -0.42, [5, 3, 2, 1][l] ?? 1, n), hair),
    );
    store.parts.lining.push(part(lining(n), leather));
  }
  const bin = new Uint8Array(at);
  bin.set(new Uint8Array(store.bin));
  for (const [here, bytes] of extra) bin.set(bytes, here);
  store.bin = bin.buffer;
  store.variants = store.variants.map(v => [...v, 'scalp', 'lining']);
}
