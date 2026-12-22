// Light, wind and time, shared by everything that is drawn.
import * as THREE from 'three';

export const SUN = new THREE.Vector3(-0.62, 0.66, -0.36).normalize();
export const HAZE = new THREE.Color('#c3c8c0');
// Handed to shaders as they are, so changing the value here changes it everywhere.
export const time = { value: 0 };
export const wind = { value: new THREE.Vector2(1, 0) };
