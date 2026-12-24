// Standing corn from about thirty metres to a mile: the top of each crop is drawn as a surface at its true height, so that a field has an edge,
// men stand in it to the chest, and lanes stay where troops have passed. Close by, the single stalks of land.js grow out of it.
// It is one mesh of five squares round the eye, each twice as coarse as the one inside it. Their points stay put on the land as the eye moves.
import * as THREE from 'three';
import { floor } from '../core/maths.js';
import { HEIGHTS } from './land.js';

const CELL = 1.5, // metres between points of the finest square
  SIDE = 128, // cells along one side of each square
  LEVELS = 5;

export class Corn {
  from = 0; // the finest square that is drawn: 1 on slow computers

  constructor(land) {
    this.levels = Array.from({ length: LEVELS }, (_, k) => {
      const cell = CELL * 2 ** k,
        at = { value: new THREE.Vector2() },
        hole = { value: new THREE.Vector4(1e7, 1e7, 0, 0) }, // the finer square inside it: middle and half its side
        mesh = new THREE.Mesh(grid(), this.surface(land, cell, at, hole));
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      land.mesh.add(mesh);
      return { cell, at, hole, mesh };
    });
  }

  surface(land, cell, at, hole) {
    return land.earth(false, (sh, NOISE, ROUGH, CRISP, colours) => {
      Object.assign(sh.uniforms, { uAt: at, uHole: hole });
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vW; varying float vTop; uniform sampler2D uCrops,uTread,uWays; uniform vec2 uAt; ${land.glsl} ${NOISE} ${CRISP} ${HEIGHTS}
          // the strips' edges wander in the same way as their colours do
          float standing(vec2 w){ vec2 uv=(w+(vec2(ns(w/19.),ns(w/19.+40.))-.5)*5.+(vec2(ns(w*.33),ns(w*.33+31.))-.5)*3.)/uSize+.5; float H=cropHeight(textureLod(uCrops,crisp(uv,.3),0.).a);
            vec4 wr=textureLod(uTread,(w+(vec2(ns(w*.31),ns(w*.31+20.))-.5)*7.+(vec2(ns(w*.9),ns(w*.9+20.))-.5)*2.)/uSize+.5,0.); vec2 way=textureLod(uWays,w/uSize+.5,0.).rg*24.; float n=ns(w*.6);
            return H*(1.-.9*smoothstep(.1,.6,wr.r+.3*(n-.5)))*(1.-.98*smoothstep(.12,.55,wr.g+.3*(n-.5)))*step(4.2,way.x)*step(4.,way.y); }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          'vec2 at=position.xz*' +
            cell.toFixed(2) +
            '+uAt; vec3 objectNormal=normalize(vec3(groundY(at-vec2(14.,0.))-groundY(at+vec2(14.,0.)),28.,groundY(at-vec2(0.,14.))-groundY(at+vec2(0.,14.))));',
        )
        .replace(
          '#include <begin_vertex>',
          `float H=standing(at), away=length(at-cameraPosition.xz); vTop=H; H*=smoothstep(14.,55.,away)*(.8+.14*ns(at*.9)+.06*ns(at*.13)); vec3 transformed=vec3(at.x,groundY(at)+H-.05,at.y); vW=transformed; vTop=H/max(vTop,.01)*step(.12,vTop);`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vW; varying float vTop; uniform sampler2D uCrops,uTread,uWays; uniform vec2 uSize,uPatch; uniform vec4 uHole; ${NOISE} ${ROUGH} ${CRISP} ${HEIGHTS}`,
        )
        .replace(
          '#include <color_fragment>',
          `if(vTop<.12||max(abs(vW.x-uHole.x),abs(vW.z-uHole.y))<uHole.z) discard; ${colours}
          if(cropHeight(cr.a)<.12) discard; // the field ends where its colour does, stalk by stalk, not along the squares of the mesh
          // darker down the side of a field, where one looks in between the stalks; ears catch the light on top
          float ear=ns(w*vec2(3.1,2.3))*.6+ns(w*9.)*.4; diffuseColor.rgb=c*mix(mix(.55,.86,smoothstep(60.,260.,d)),1.05,smoothstep(.1,.75,vTop))*mix(1.,.8+.4*ear,1.-smoothstep(120.,600.,d));`,
        );
    });
  }

  /** The squares follow the eye. up: metres above the ground. */
  follow(eye, up) {
    let inner = null;
    for (const [k, l] of this.levels.entries()) {
      const step = l.cell * 2,
        half = (l.cell * SIDE) / 2;
      l.at.value.set(floor(eye.x / step) * step, floor(eye.z / step) * step);
      if (inner) l.hole.value.set(inner.at.value.x, inner.at.value.y, (inner.cell * SIDE) / 2 - 0.2, 0);
      l.mesh.visible = up < 1200 && half > up * 0.6 && k >= this.from; // from high up the finest squares are not wanted
      inner = l.mesh.visible ? l : null;
      if (!inner) l.hole.value.set(1e7, 1e7, 0, 0);
    }
  }
}

const grid = () => new THREE.PlaneGeometry(SIDE, SIDE, SIDE, SIDE).rotateX(-Math.PI / 2);
