// The battle seen from the field: the command map's battle and its real ground, drawn as in the 3D game. Nothing is commanded here.
// The map makes one Film and calls draw() for each picture; how to use it is in README.md.
import * as THREE from 'three';
import { PI, abs, cos, max, min, round, sin } from '../core/maths.js';
import { Flags } from '../draw/flags.js';
import { HAZE, sides, SUN, time, wind } from '../draw/light.js';
import { Men } from '../draw/men.js';
import { Picture } from '../draw/picture.js';
import { QUALITY } from '../draw/quality.js';
import { Sky } from '../draw/sky.js';
import { Smoke } from '../draw/smoke.js';
import { Between } from '../field/between.js';
import { Guns } from '../field/guns.js';
import { Obstacles } from '../field/obstacles.js';
import { Troops } from '../field/troops.js';
import { Blood } from './blood.js';
import { Far } from './far.js';
import { Growth } from './growth.js';
import { Land } from './land.js';
import { Slip } from './slip.js';
import { Town } from './town.js';
import { Glints } from './glints.js';
import { Dust } from '../alive/dust.js';
import { Train } from '../alive/train.js';
import { Vapour } from './vapour.js';

export const FILM = {
  reach: 340, // metres from the eye within which every man goes through his own drill
  dead: 700, // metres within which the fallen are drawn
  sides: [120, 330], // metres over which coats pass from their true colours to blue for the French, red for the Allies
  air: 1 / 4600, // how fast things pale with distance. The game's 1 / 740 hid that there was no country beyond the field
  clouds: 3, // how many times as fast as the wind on the ground they go
  latitude: 50.5, // for the sun: degrees north
  declination: 23.1, // of the sun on the day, 1 July
  wait: 2, // seconds between looks at the battle while the map covers the field
};

/** Where the sun stood, by local solar time in seconds since midnight. x east, z south. */
export function sunAt(t, to = new THREE.Vector3()) {
  const D = PI / 180,
    H = (t / 3600 - 12) * 15 * D,
    a = FILM.latitude * D,
    d = FILM.declination * D;
  return to
    .set(-cos(d) * sin(H), sin(a) * sin(d) + cos(a) * cos(d) * cos(H), sin(a) * cos(d) * cos(H) - cos(a) * sin(d))
    .normalize();
}

export class Film {
  /** canvas; G: the ground from the map's loadGround(); B: its Battle. loadMen() must have finished. */
  constructor(canvas, G, B) {
    this.B = B;
    this.scale = this.alpha = 1;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.autoClear = false;
    this.r.toneMapping = THREE.NoToneMapping;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HAZE.clone().multiplyScalar(0.92), FILM.air);
    this.cam = new THREE.PerspectiveCamera(36, 1, 1, 30000);
    this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
    sunAt(B.t, SUN);
    sides.value.set(...FILM.sides);
    this.lights();

    this.land = new Land(G);
    this.height = this.land.height;
    B.wear = this.land.wear; // the map draws the worn ground too
    this.scene.add(this.land.mesh, ...this.land.tufts);
    this.sky = new Sky(this);
    this.sky.material.uniforms.uLow.value = 0.09; // one sees further here than in the game
    this.solid = new Obstacles(); // what nobody can go through
    this.growth = new Growth(this.land, this.scene, this.solid);
    this.town = new Town(this.land, this.scene, this.solid);
    this.smoke = new Smoke(this);
    this.smoke.begin();
    this.vapour = new Vapour(B.smoke, this.land);
    this.men = new Men(this.scene, this.height);
    this.men.begin(f =>
      f === 'pike' ? 3000 : f === 'draft' ? 200 : f === 'loose' ? 1100 : f === 'horse' ? 5000 : 14000,
    );
    this.troops = new Troops(this.men, this.smoke, this.height, {
      reach: FILM.reach,
      dead: FILM.dead,
      solid: this.solid,
      flags: new Flags(this),
      grenades: () => B.grenades?.thrown, // who throws grenades, and where to
      earth: (x, z, t) => this.balls?.burst(x, z, t),
    });
    this.blood = this.troops.set.blood = new Blood(this);
    this.dust = new Dust(this); // behind troops on the march
    this.train = new Train(this); // the baggage behind each army
    this.guns = new Guns(this.troops, this.scene, { reach: FILM.reach });
    this.between = new Between(this.troops, this.scene, B); // officers, messengers, carts
    this.glints = new Glints(B, this.smoke.fire, this.height, u => this.troops.has(u) || this.guns.has(u));
    this.far = new Far(this.land, this.scene, B.units, this.solid, () => this.troops.things);
    this.picture = new Picture(this);
    this.slip = new Slip(this); // who is that?
    this.last = B.t;
    this.setQuality('high');
    // losses and trodden corn go on while the map covers the field
    setInterval(() => {
      if (performance.now() - (this.drawn ?? 0) > FILM.wait * 900) this.unseen();
    }, FILM.wait * 1000);
  }

  lights() {
    this.scene.add(new THREE.HemisphereLight('#c4d4e6', '#6f6a45', 1.55));
    const s = (this.sun = new THREE.DirectionalLight('#ffe9c6', 3.6));
    s.castShadow = true;
    s.shadow.bias = -0.00012;
    s.shadow.normalBias = 0.05;
    s.shadow.camera.near = 1;
    s.shadow.camera.far = 1600;
    this.scene.add(s, s.target);
  }

  /** 'low', 'medium' or 'high', as in the game. */
  setQuality(name) {
    const q = (this.q = { ...QUALITY[name], smoke: min(0.5, QUALITY[name].smoke) });
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.land.quality(q);
    this.size();
  }

  size(w = this.w ?? innerWidth, h = this.h ?? innerHeight) {
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(min(devicePixelRatio || 1, this.q.ratio, 1.6));
    this.r.setSize(w, h, false);
    this.picture.size();
    this.vapour.u.uDepth.value = this.picture.rt.depthTexture;
  }

  /** The battle goes on behind the map. */
  unseen() {
    this.slip.hide();
    this.troops.frame(this.B.units, this.B.t, 0, { x: 1e6, y: 0, z: 1e6 });
    this.guns.clear();
    this.land.trample(this.B.units, this.B.t);
    this.last = this.B.t;
  }

  /** c: camera() from the map's ground.js. d: metres from the eye to the place looked at. seen(u): may the player see this unit? */
  draw(c, d, seen = () => true) {
    if (typeof seen !== 'function') seen = () => true;
    const { B, cam, men, land, smoke } = this,
      now = performance.now(),
      real = min(0.1, (now - (this.drawn ?? now)) / 1000),
      dt = max(0, B.t - this.last),
      eye = cam.position;
    this.drawn = now;
    this.last = B.t;
    time.value += real;
    wind.value.set(B.smoke.wind.x, B.smoke.wind.z);
    sunAt(B.t, SUN);
    this.sun.intensity = 3.6 * min(1.3, 0.66 / max(0.1, SUN.y)); // the eye gets used to a high sun: the ground stays as bright as in the game

    cam.near = min(12, max(0.3, d * 0.012));
    cam.aspect = this.w / this.h;
    cam.fov = (Math.atan(c.h / 2 / c.k) * 360) / PI;
    cam.updateProjectionMatrix();
    eye.set(...c.eye);
    cam.matrixWorld
      .makeBasis(new THREE.Vector3(...c.r), new THREE.Vector3(...c.u), new THREE.Vector3(...c.f).negate())
      .setPosition(eye);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.quaternion.setFromRotationMatrix(cam.matrixWorld);

    const yaw = Math.atan2(c.f[0] || c.u[0], -c.f[2] || -c.u[2]),
      up = eye.y - this.height(eye.x, eye.z),
      air = this.scene.fog.density;
    this.shadows(yaw, d);
    land.trample(B.units, B.t);
    land.follow(cam, yaw, up);
    this.growth.frame(eye);
    this.town.frame(real);
    men.start(cam, this.q.lod);
    this.troops.move(B.units, B.t, dt, eye, seen);
    this.guns.move(B.units, B.t, dt, eye, seen);
    this.between.move(B.units, B.t, dt, eye);
    this.troops.settle(dt);
    this.troops.show(eye, dt);
    this.guns.show(dt);
    this.balls?.frame(); // cannonballs in the air and the earth they throw up: the map gives them (balls.js)
    this.blood.frame(dt);
    this.between.show();
    this.train.frame(B.train, B.units, B.t, eye);
    this.dust.frame(B.units, B.t, eye);
    men.done();
    this.far.frame(
      cam,
      u => this.troops.has(u) || this.guns.has(u),
      seen,
      (this.h / 2 / Math.tan((cam.fov * PI) / 360)) * this.r.getPixelRatio(),
      B.t,
      u => this.troops.afoot.has(u),
    );
    this.vapour.frame(c, cam, B.t, 18 + min(1, max(0, (d - 400) / 1800)) * 14, air);
    const v = this.vapour.u,
      f = this.picture.fin.uniforms;
    f.uSheet.value = v.uS.value;
    f.uSheetAt.value.set(v.uO.value.x, v.uO.value.y, v.uL.value, v.uMix.value);
    f.uDrift.value.set(B.smoke.wind.x, B.smoke.wind.z).multiplyScalar(B.t * FILM.clouds);
    f.uEyeAt.value.copy(eye);
    f.uAir.value = air;
    const s = smoke.mesh.material.uniforms;
    s.uNF.value.set(cam.near, cam.far);
    s.uAir.value = air;
    this.glints.frame(eye);
    smoke.frame({ t: B.t });
    this.picture.draw();
    this.slip.frame(c, d, seen);
  }

  /** Shadows are sharpest close by, so their reach follows the eye. */
  shadows(yaw, d) {
    const { sun, cam } = this,
      c = sun.shadow.camera,
      R = min(520, max(this.q.shadowRange * 0.22, d * 0.75)),
      step = R / 40,
      e = cam.position,
      ahead = R * 0.8;
    if (abs(c.right - R) > R * 0.04) {
      c.left = c.bottom = -R;
      c.right = c.top = R;
      c.updateProjectionMatrix();
    }
    const x = round((e.x + sin(yaw) * ahead) / step) * step,
      z = round((e.z - cos(yaw) * ahead) / step) * step;
    sun.target.position.set(x, this.height(x, z), z);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 800);
  }
}
