// The villages, farms, churches, castle and mill of a whole battlefield, built as in the game's own village.
import { cos, max, min, sin, sqrt } from '../core/maths.js';
import { builder, windmill } from '../draw/village.js';

const WALLS = ['#cfc4ab', '#b9a98b', '#a5614a', '#d8d0bd'],
  THATCH = '#7d6a48',
  TILE = '#7a3b2a',
  SLATE = '#4a4c52',
  STONE = '#9a9182',
  BRICK = '#8f5641';

export class Town {
  constructor({ G, height }, scene) {
    const { house, box, mesh } = builder(height);
    let s = 11;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const [x, z, w, l, turn, yard] of G.buildings) {
      const put = (a, b, W, L) => {
        const wide = min(W, L);
        house(
          x + a * cos(turn) + b * sin(turn),
          z - a * sin(turn) + b * cos(turn),
          turn + (L >= W ? 0 : Math.PI / 2),
          wide,
          max(W, L),
          2.8 + R() * 1.4,
          WALLS[(R() * 4) | 0],
          R() < 0.6 ? THATCH : R() < 0.8 ? TILE : SLATE,
        );
      };
      // the outlines are of whole modern farms: barns and wings of a period size stand in their place
      if (yard) {
        put(0, -l / 2 + 5, min(w, 34), 9);
        put(-w / 2 + 5, 0, 9, min(l * 0.8, 34));
        put(w / 2 - 5, 0, 9, min(l * 0.8, 34));
      } else if (w > l) put(0, 0, min(w, 26), min(l, 9));
      else put(0, 0, min(w, 9), min(l, 26));
    }
    for (const p of G.places)
      if (p.church) house(...p.at, 0.35, 11, p.name === 'Fleurus' ? 32 : 24, 9, STONE, SLATE, 1);
    if (G.castle) {
      house(...G.castle, 0.2, 12, 34, 9, BRICK, SLATE);
      for (const [a, b] of [
        [-11, -20],
        [11, -20],
        [-11, 20],
        [11, 20],
      ]) {
        box(...G.castle, 0.2, 8, 13, 8, [a, 0, b], BRICK);
        box(...G.castle, 0.2, 8, 8, 8, [a, 13, b], SLATE, 1);
      }
    }
    scene.add(mesh());
    this.sails = G.mills.map(({ at: [x, z] }) => {
      const { group, sails } = windmill();
      group.position.set(x, height(x, z), z);
      group.scale.setScalar(sqrt(1.5));
      scene.add(group);
      return sails;
    });
  }

  frame(real) {
    for (const s of this.sails) s.rotation.z += real * 0.45;
  }
}
