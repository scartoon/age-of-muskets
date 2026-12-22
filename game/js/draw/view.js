// The picture: camera and light, and the order in which everything is drawn. Each part of the scene has its own file.
import * as THREE from 'three';
import { FIELD, height, HEIGHT_GLSL } from '../content/ground.js';
import { abs, clamp, cos, exp, max, min, round, sin } from '../core/maths.js';
import { Crowd } from './crowd.js';
import { Flags } from './flags.js';
import { Ground } from './ground.js';
import { Hidden } from './hidden.js';
import { HAZE, SUN, time, wind } from './light.js';
import { Marks } from './marks.js';
import { DRAW_PARTS } from './parts.js';
import { Picture } from './picture.js';
import { Plants } from './plants.js';
import { QUALITY } from './quality.js';
import { Sky } from './sky.js';
import { Smoke } from './smoke.js';
import { Village } from './village.js';

const EDGE = 60; // the camera looks at nothing further out than this beyond the field, metres

export class View {
  constructor(canvas) {
    this.scale = 1; // cut below 1 when even the lowest graphics level is too slow
    this.alpha = 1; // how far the picture is between the last two ticks of the battle
    this.meter = null; // set to { time(name, fn) } to measure each step of a frame
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.autoClear = false;
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HAZE.clone().multiplyScalar(0.92), 0.00135);
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.3, 4000);
    this.eye = { x: 0, z: -175, yaw: 0, dist: 105, tilt: 0 }; // where the camera looks, and from how far
    this.goal = { ...this.eye }; // where it is gliding to
    this.height = height;
    this.land = { glsl: HEIGHT_GLSL, uniforms: {} }; // the ground's height, for shaders
    this.lights();

    // the scene, in the order in which it is made ready for each frame
    this.ground = new Ground(this);
    this.sky = new Sky(this);
    this.plants = new Plants(this);
    this.village = new Village(this);
    this.crowd = new Crowd(this);
    this.flags = new Flags(this);
    this.smoke = new Smoke(this);
    this.marks = new Marks(this);
    this.hidden = new Hidden(this);
    this.picture = new Picture(this);
    this.parts = Object.fromEntries(Object.entries(DRAW_PARTS).map(([name, Part]) => [name, new Part(this)]));
    this.steps = Object.entries({
      ground: this.ground,
      village: this.village,
      crowd: this.crowd,
      flags: this.flags,
      ...this.parts,
      smoke: this.smoke,
      marks: this.marks,
      hidden: this.hidden,
    });
    this.all = [this.sky, this.plants, this.picture, ...this.steps.map(([, p]) => p)];
  }

  lights() {
    this.scene.add(new THREE.HemisphereLight('#c4d4e6', '#6f6a45', 1.55));
    const s = (this.sun = new THREE.DirectionalLight('#ffe9c6', 3.6));
    s.castShadow = true;
    s.shadow.bias = -0.00012;
    s.shadow.normalBias = 0.05;
    this.scene.add(s, s.target);
  }

  setQuality(name) {
    const q = (this.q = QUALITY[name]);
    this.qName = name;
    this.r.setPixelRatio(min(devicePixelRatio || 1, q.ratio) * this.scale);
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    const c = this.sun.shadow.camera;
    c.near = 1;
    c.far = 700;
    this.shadowReach(q.shadowRange);
    for (const p of this.all) p.quality?.(q);
    this.size();
  }

  shadowReach(R) {
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -R;
    c.right = c.top = R;
    c.updateProjectionMatrix();
  }

  /** The window has changed size. */
  size() {
    const w = innerWidth,
      h = innerHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.picture.size();
  }

  // ---------- each battle, and each frame ----------
  begin(sim) {
    for (const p of this.all) p.begin?.(sim);
  }

  /** Call before each tick of the simulation, so that the drawing can glide from one to the next. */
  remember(sim) {
    this.crowd.remember(sim);
  }

  /** real: seconds since the last picture. dt: the same, for what goes on in the battle. */
  frame(sim, dt, real) {
    time.value += real;
    wind.value.set(sim.wind.x, sim.wind.z);
    this.camera(real);
    this.sunlight();
    const time_ = this.meter ? (name, fn) => this.meter.time(name, fn) : (name, fn) => fn();
    for (const [name, p] of this.steps) if (p.frame) time_(name, () => p.frame(sim, real, dt));
    time_('render', () => this.picture.draw());
    this.marks.wipe();
  }

  /** Shadows are sharpest close by, so their reach follows the camera. */
  sunlight() {
    const e = this.eye,
      R = this.q.shadowRange,
      near = min(1, max(0.22, e.dist / 130)),
      step = 2; // metres. Moving in steps keeps the edges of shadows from crawling
    if (abs(this.sun.shadow.camera.right - R * near) > R * 0.04) this.shadowReach(R * near);
    const x = round((e.x + sin(e.yaw) * R * 0.25 * near) / step) * step,
      z = round((e.z + cos(e.yaw) * R * 0.25 * near) / step) * step;
    this.sun.target.position.set(x, height(x, z), z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, 330);
  }

  // ---------- the camera ----------
  /** Glides towards the goal: a point on the ground, a direction and a distance. Closer in, the view drops to a man's height. */
  camera(dt) {
    const e = this.eye,
      g = this.goal,
      f = 1 - exp(-dt * 9),
      edge = FIELD + EDGE;
    g.dist = clamp(g.dist, 3.2, 620);
    g.x = clamp(g.x, -edge, edge);
    g.z = clamp(g.z, -edge, edge);
    g.tilt = clamp(g.tilt, -0.5, 0.6);
    for (const k of ['x', 'z', 'yaw', 'dist', 'tilt']) e[k] += (g[k] - e[k]) * f;
    const p = clamp(0.06 + 0.105 * Math.log2(e.dist / 3 + 1) + e.tilt, 0.03, 1.45),
      y = height(e.x, e.z) + 1.35,
      r = e.dist * cos(p),
      cx = e.x - sin(e.yaw) * r,
      cz = e.z - cos(e.yaw) * r;
    this.cam.position.set(cx, max(height(cx, cz) + 1.2, y + e.dist * sin(p)), cz);
    this.cam.lookAt(e.x, y, e.z);
    this.cam.updateMatrixWorld();
  }

  /** The point of the ground under a point of the screen. */
  pick(px, py) {
    const v = new THREE.Vector3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5)
        .unproject(this.cam)
        .sub(this.cam.position)
        .normalize(),
      o = this.cam.position;
    let t = 0;
    for (let i = 0; i < 400; i++) {
      const x = o.x + v.x * t,
        y = o.y + v.y * t,
        z = o.z + v.z * t,
        h = y - height(x, z);
      if (h < 0.05) return { x, z };
      t += max(0.05, h * (v.y < -0.3 ? 0.8 : 0.45));
      if (t > 2500) break;
    }
    return null;
  }

  /** Where on the screen a point of the field is. */
  project(x, y, z) {
    const v = (this.pv ??= new THREE.Vector3());
    v.set(x, y, z).project(this.cam);
    return {
      x: ((v.x + 1) / 2) * innerWidth,
      y: ((1 - v.y) / 2) * innerHeight,
      ok: v.z < 1 && abs(v.x) < 1.15 && abs(v.y) < 1.2,
    };
  }
}
