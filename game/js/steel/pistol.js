// A horseman's pistol, for Men.tool(). It lies along his right forearm (bone 17 runs from the elbow downwards). A holster pistol of the
// time was about half a metre long; the shape is ours.
import * as THREE from 'three';
import { S } from '../draw/looks.js';

const FOREARM = 17;
export const pistol = () => [
  [new THREE.CylinderGeometry(0.011, 0.014, 0.34, 6).translate(0, -0.52, 0.03), S.steel, FOREARM],
  [new THREE.BoxGeometry(0.026, 0.3, 0.034).translate(0, -0.45, 0.012), S.leather, FOREARM],
  [new THREE.CylinderGeometry(0.015, 0.022, 0.14, 6).rotateX(0.7).translate(0, -0.3, -0.035), S.leather, FOREARM],
  [new THREE.BoxGeometry(0.014, 0.05, 0.03).translate(-0.02, -0.35, 0.045), S.steel, FOREARM],
];
