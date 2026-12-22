// The ground itself. Pure functions, shared by the simulation (slopes, sight) and the renderer.
export const FIELD = 460; // half-width of the playable field, metres
// Low hills: centre x, z, radius x, z, height. The far ones only close the view.
const HILLS = [
  [-40, -205, 330, 85, 8],
  [60, 215, 300, 90, 9],
  [-190, 20, 110, 90, 5.5],
  [230, -40, 120, 110, 4.5],
  [-620, 500, 330, 330, 30],
  [640, 620, 380, 300, 36],
  [30, 960, 520, 260, 34],
  [-700, -520, 330, 330, 22],
  [760, -420, 300, 380, 26],
  [0, -900, 600, 240, 24],
];
export function height(x, z) {
  let y = 1.3 * Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.017) + 0.5 * Math.sin(x * 0.05 - z * 0.043);
  for (const [cx, cz, rx, rz, h] of HILLS) {
    const a = (x - cx) / rx,
      b = (z - cz) / rz;
    y += h * Math.exp(-(a * a + b * b));
  }
  return y;
}

// The same height read from a table, for drawing thousands of men every frame. Within 1 cm of height(); beyond the table it asks height().
const STEP = 2,
  HALF = 520,
  ROW = (HALF * 2) / STEP + 1;
let table = null;
export function drawnHeight(x, z) {
  if (!table) {
    table = new Float32Array(ROW * ROW);
    for (let j = 0; j < ROW; j++)
      for (let i = 0; i < ROW; i++) table[j * ROW + i] = height(i * STEP - HALF, j * STEP - HALF);
  }
  const u = (x + HALF) / STEP,
    v = (z + HALF) / STEP;
  if (!(u >= 0 && v >= 0 && u < ROW - 1 && v < ROW - 1)) return height(x, z);
  const i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * ROW + i;
  return (table[k] * (1 - a) + table[k + 1] * a) * (1 - b) + (table[k + ROW] * (1 - a) + table[k + ROW + 1] * a) * b;
}

const g = n => {
  const s = String(n);
  return /[.e]/.test(s) ? s : s + '.';
};
export const HEIGHT_GLSL = `float groundY(vec2 p){ float y = 1.3*sin(p.x*.021+1.3)*cos(p.y*.017)+.5*sin(p.x*.05-p.y*.043); vec2 q;
${HILLS.map(([cx, cz, rx, rz, h]) => `q=(p-vec2(${g(cx)},${g(cz)}))/vec2(${g(rx)},${g(rz)}); y+=${g(h)}*exp(-dot(q,q));`).join('\n')} return y; }`;
export const slope = (x, z, h) => (height(x + Math.sin(h) * 4, z + Math.cos(h) * 4) - height(x, z)) / 4;
export function groundBlocks(ax, az, bx, bz) {
  // does a rise hide b from a?
  const ya = height(ax, az) + 1.7,
    yb = height(bx, bz) + 1.6;
  for (let k = 1; k < 8; k++) {
    const f = k / 8;
    if (height(ax + (bx - ax) * f, az + (bz - az) * f) > ya + (yb - ya) * f + 0.3) return true;
  }
  return false;
}

// Open-field farming: blocks of long narrow strips. Returns [crop, shade]; crop 0 pasture, 1 ripening wheat, 2 fallow, 3 green crop, 4 track.
const rand = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function cropAt(x, z) {
  const road = 210 + 40 * Math.sin(z * 0.008) + z * 0.12;
  if (Math.abs(x - road) < 3.2) return [4, 0.5];
  const u = x * 0.94 + z * 0.34,
    v = -x * 0.34 + z * 0.94,
    i = Math.floor(u / 175),
    j = Math.floor(v / 130),
    r = rand(i, j);
  if (r < 0.2) return [0, r * 5];
  const along = r < 0.6 ? u - i * 175 : v - j * 130,
    k = Math.floor(along / 19),
    e = along / 19 - k,
    q = rand(i * 17 + k, j * 5 + 3);
  if (e < 0.045) return [0, 0.2]; // grass balk between strips
  return [q < 0.5 ? 1 : q < 0.66 ? 2 : q < 0.84 ? 3 : 0, rand(k + i, j + 9)];
}

// What stands on the ground, in metres from the middle of the field: x to the French left, z towards the Allies.
// Invented for now. Replace HILLS, height(), cropAt() and this list to put the real ground in; nothing else needs to change.
export const PLACES = {
  woods: [
    [-350, 90, 60, 90],
    [330, 235, 55, 70],
    [-300, -290, 45, 50],
    [390, -190, 60, 70],
  ], // x, z, radius, trees
  hedges: [
    [-280, -60, -250, 120],
    [-420, 210, -120, 330],
    [120, 290, 420, 330],
    [290, -150, 340, 60],
    [-160, -330, 160, -345],
  ], // from x, z to x, z
  villages: [
    [300, -330, 18, 1],
    [-330, 340, 15, 1],
  ], // x, z, houses, church
  farms: [
    [-255, -150, 1, 7, 15, 3.4, '#cfc4ab', '#7d6a48'],
    [-268, -166, 2.5, 6, 11, 3, '#a5614a', '#7a3b2a'],
  ], // x, z, turn, width, length, wall height, wall, roof
  mill: [-215, 262],
};
