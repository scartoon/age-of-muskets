// Graphics levels. Only what is drawn changes: the battle itself is the same at every level.
//   ratio         screen points drawn for each point of the display, at most
//   shadow        size of the shadow map; shadowRange, how far shadows reach, metres
//   grass         tufts along one side of the square that follows the camera
//   lod           distances at which each man changes to the next entry of LEVELS in crowd.js, metres
//   samples       smoothing of edges;  smoke: resolution of the smoke, as a share of the picture's
//   trees         share of the trees that is drawn
export const QUALITY = {
  low: { ratio: 0.8, shadow: 1024, grass: 70, lod: [6, 22, 70], samples: 0, smoke: 0.4, trees: 0.55, shadowRange: 90 },
  medium: {
    ratio: 1.1,
    shadow: 2048,
    grass: 120,
    lod: [11, 38, 110],
    samples: 4,
    smoke: 0.5,
    trees: 1,
    shadowRange: 130,
  },
  high: { ratio: 2, shadow: 4096, grass: 170, lod: [18, 70, 190], samples: 4, smoke: 0.6, trees: 1, shadowRange: 170 },
};
