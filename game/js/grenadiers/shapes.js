// What a grenadier has that other men have not. The pouch, the hatchet and the size of a grenade: README.md. Bones: 0 hips, HAND.right.
import * as THREE from 'three';
import { S } from '../draw/looks.js';
import { HAND } from '../draw/pose.js';

const { PI } = Math,
  box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** Radius of a hand grenade, metres. */
export const SIZE = 0.04;

/** The leather pouch for three grenades on his right hip, and the hatchet beside his sword. */
export const outfit = () => [
  [new THREE.SphereGeometry(0.1, 10, 7).scale(0.62, 1.05, 1).translate(-0.235, -0.1, -0.05), S.leather, 0],
  [
    new THREE.SphereGeometry(0.1, 10, 4, 0, 2 * PI, 0, PI / 2).scale(0.7, 1.1, 1.08).translate(-0.235, -0.1, -0.05),
    S.shoe,
    0,
  ], // its flap
  [box(0.012, 0.022, 0.022, -0.305, -0.1, -0.05), S.brass, 0],
  [new THREE.CylinderGeometry(0.012, 0.014, 0.42, 6).rotateX(0.25).translate(0.225, -0.1, 0.05), S.wood, 0],
  [box(0.013, 0.042, 0.095, 0.225, 0.075, 0.12), S.steel, 0],
];
/** In his hand: the iron ball with its wooden fuse. */
export const inHand = () => [
  [new THREE.IcosahedronGeometry(SIZE, 1).translate(0, 0, 0.035), S.shoe, HAND.right],
  [new THREE.CylinderGeometry(0.007, 0.01, 0.04, 6).rotateX(PI / 2).translate(0, 0, 0.09), S.wood, HAND.right],
];
