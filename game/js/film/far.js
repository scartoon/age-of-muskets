// Whole armies seen from hundreds of metres and more: every man and horse drawn at his true size, but as a few flat shapes. The graphics
// card works out where each stands from his unit's line in a small table, so sixty thousand of them cost the processor next to nothing.
// Close to, Troops and Guns (js/field/) draw the same men properly; they stand in the same places, so the change hardly shows.
import * as THREE from 'three';
import { afar, dragoons, filesOf, FORM, formOf, onFoot } from '../afoot/rules.js';
import { ceil, floor, max, min } from '../core/maths.js';
import { sides, SUN, time } from '../draw/light.js';
import { FLAGS } from '../draw/flags.js';
import { LOOKS } from '../draw/looks.js';
import { CHANGE, closed, divisions, extent, SQUARE_GLSL, STAND_GLSL } from '../field/shape.js';
import { BEND_GLSL, braced, told } from '../field/brace.js';
import { block } from '../field/pikes.js';
import { SETTINGS } from '../field/troops.js';
import { wrap } from '../core/maths.js';
import { FACING, facing } from '../field/facing.js';
import { gaps, GAPS, packed, TUCK_GLSL } from '../field/gaps.js';

const COLUMNS = 6 + GAPS.most, // of the table, for each unit
  PIKE = 3.4, // how many times as tall as a musket on the shoulder a pike stands
  CREW = 8, // men by each gun
  GUNS = 10,
  GAP = 13; // metres between guns
// What each shape is painted with; 0 and 1 are the unit's own coat and facings, 9 and 10 its flag.
const PAINT = ['', '', '#8d8574', '#c79a7c', '#2a2420', '#5a3a22', '#3a2214', '#8c7038', '#6b4a2c', '', ''];

/** Boxes joined into one shape: [paint, x, y, z, width, height, depth, narrowing at the top, 1 if its top can be seen]. A man faces +z. */
function shape(boxes) {
  const P = [],
    N = [],
    K = [],
    I = [];
  for (const [paint, x, y, z, w, h, d, top = 1, lid = 1] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d),
      p = g.attributes.position,
      n = g.attributes.normal,
      from = K.length;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) > 0 ? top : 1;
      P.push(p.getX(i) * k + x, p.getY(i) + y, p.getZ(i) * k + z);
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      K.push(paint);
    }
    for (let i = 0; i < g.index.count; i++) {
      const side = floor(i / 6); // nobody sees them from below
      if (side !== 3 && (side !== 2 || lid)) I.push(g.index.getX(i) + from);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aPaint', new THREE.Float32BufferAttribute(K, 1));
  g.setIndex(I);
  return g;
}
const SHAPES = {
  footShade: () => shape([[0, 0, 0.88, 0, 0.42, 1.74, 0.3, 0.7, 0]]),
  horseShade: () =>
    shape([
      [6, 0, 0.95, 0.15, 0.4, 1.1, 1.9, 1, 0],
      [0, 0, 1.85, -0.05, 0.42, 1.2, 0.3, 0.7, 0],
    ]),
  foot: () =>
    shape([
      [2, 0, 0.3, 0, 0.26, 0.6, 0.2, 1, 0],
      [0, 0, 0.98, 0, 0.5, 0.86, 0.34, 0.8],
      [3, 0, 1.52, 0.02, 0.17, 0.22, 0.18, 1, 0],
      [4, 0, 1.66, 0, 0.36, 0.09, 0.36, 0.6],
      [5, -0.2, 1.42, 0.1, 0.05, 1.25, 0.05, 1, 0],
    ]),
  horse: () =>
    shape([
      [6, 0, 1.15, 0, 0.52, 0.62, 1.6],
      [6, 0, 1.62, 0.95, 0.24, 0.75, 0.42, 0.8],
      [6, 0, 1.92, 1.2, 0.2, 0.24, 0.55],
      [6, 0, 0.42, 0.62, 0.36, 0.86, 0.16, 1, 0],
      [6, 0, 0.42, -0.62, 0.36, 0.86, 0.16, 1, 0],
      [1, 0, 1.38, -0.15, 0.6, 0.28, 0.7],
      [0, 0, 1.85, -0.05, 0.48, 0.72, 0.32, 0.8],
      [3, 0, 2.31, -0.03, 0.17, 0.22, 0.18, 1, 0],
      [4, 0, 2.45, -0.05, 0.36, 0.09, 0.36, 0.6],
    ]),
  gun: () =>
    shape([
      [7, 0, 1.0, 0.45, 0.28, 0.28, 2.3],
      [8, 0, 0.62, -0.9, 0.42, 0.24, 2.5],
      [8, 0.72, 0.68, 0.1, 0.09, 1.36, 0.95],
      [8, 0.72, 0.68, 0.1, 0.09, 0.95, 1.36],
      [8, -0.72, 0.68, 0.1, 0.09, 1.36, 0.95],
      [8, -0.72, 0.68, 0.1, 0.09, 0.95, 1.36],
    ]),
  flag: () =>
    shape([
      [8, 0, 1.6, 0, 0.05, 3.2, 0.05],
      [9, 0.9, 2.42, 0, 1.7, 1.7, 0.03],
      [10, 0.9, 2.42, 0, 0.45, 1.7, 0.06],
    ]),
};

const name = (kind, shadow) => {
  const k = kind === 'crew' ? 'foot' : kind;
  return shadow && SHAPES[k + 'Shade'] ? k + 'Shade' : k;
};

export class Far {
  /** land: Land. units: the map's; their number must not grow afterwards. */
  constructor(land, scene, units, solid = null, things = () => []) {
    this.solid = solid; // Obstacles, and what else stands in the way: files break off before it as they do close by
    this.things = things;
    this.paint = PAINT.map(p => new THREE.Color(p || '#000'));
    this.view = { value: 1000 };
    this.shapes = new WeakMap();
    this.gaps = new WeakMap();
    this.ways = new WeakMap();
    this.land = land;
    this.scene = scene;
    this.ball = new THREE.Sphere();
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    const of = (...types) => units.filter(u => types.includes(u.type) || (types[0] === 'foot' && dragoons(u))),
      most = list => list.reduce((a, u) => max(a, u.men0), 1);
    this.kinds = [
      this.kind('foot', of('foot'), most(of('foot'))),
      this.kind('horse', of('horse'), most(of('horse'))),
      this.kind('crew', of('gun'), GUNS * CREW),
      this.kind('gun', of('gun'), GUNS),
      this.kind('flag', of('foot', 'horse'), 3),
    ];
  }

  /**
   * One shape for all units that have it, 'each' of them to a unit. The table has a row for each unit in view, and the first men drawn
   * belong to the first row, so units out of view cost nothing.
   */
  kind(kind, units, each) {
    const { land, scene } = this,
      table = new Float32Array(COLUMNS * 4 * max(1, units.length)),
      t = new THREE.DataTexture(table, COLUMNS, max(1, units.length), THREE.RGBAFormat, THREE.FloatType),
      c = new THREE.Color(),
      dress = new Map(
        units.map(u => {
          const look = LOOKS[u.type === 'gun' ? (u.side ? 'gunD' : 'gunF') : u.look] ?? LOOKS.navarre;
          return [u, [...c.set(look.coat).toArray(), ...c.set(look.facing).toArray()]];
        }),
      );
    const { file, rank } = SETTINGS[kind === 'horse' ? 'horse' : 'foot'];
    const place = `${land.glsl} ${STAND_GLSL} ${SQUARE_GLSL} ${BEND_GLSL} ${TUCK_GLSL} attribute float aPaint; uniform highp sampler2D uUnits; uniform float uT,uView; uniform vec2 uSides; flat varying vec3 vC; varying vec2 vAt;
        vec4 unit(int k){ return texelFetch(uUnits,ivec2(k,gl_InstanceID/${each}),0); } uniform vec3 uPaint[11]; uniform vec3 uSun;
        vec3 stand(vec3 p,inout vec3 n,bool shadow){ vec4 a=unit(0),b=unit(1),e=unit(2),f=unit(3),g=unit(4); float q=float(gl_InstanceID%${each}), seed=fract((q+1.)*.618034+f.w*7.13)*.998+.001, own=fract(seed*917.), loose=b.z==1.?1.:0., l,k, turn=0.;
          if(q>=b.w) return vec3(1e9);
          ${kind === 'horse' ? 'if(unit(5).x>.5&&(aPaint<.5||(aPaint>2.5&&aPaint<4.5))) return vec3(1e9); // their riders fight on foot' : ''}
          ${
            kind === 'foot'
              ? `vec4 pk=unit(5); float file_=mod(q,b.x), row_=floor(q/b.x); // the pikemen: in the middle, or round the outside of the square (js/field/pikes.js)
          if(aPaint>4.5&&pk.y>pk.x&&(b.z>1.5?row_==(floor(file_/ceil(b.x/4.-.001))==2.?b.y-1.:0.):file_>=pk.x&&file_<pk.y)){ if(loose>.5) return vec3(1e9); p.y=.1+(p.y-.795)*${PIKE}; p.x-=.1; }`
              : ''
          }
          ${
            kind === 'gun'
              ? `l=(q-${((GUNS - 1) / 2).toFixed(1)})*${GAP}.; k=0.;`
              : kind === 'flag'
                ? 'if(loose>.5) return vec3(1e9); l=(q-(b.w-1.)*.5)*2.6; k=0.;'
                : kind === 'crew'
                  ? `float gun=floor(q/${CREW}.); l=(gun-${((GUNS - 1) / 2).toFixed(1)})*${GAP}.+(seed-.5)*5.2; k=-(own-.35)*5.; float busy=uT*(.22+.3*own)+seed*40.; l+=sin(busy)*.9; k+=cos(busy*.8)*1.3; p.y*=1.-.35*smoothstep(.6,.9,sin(busy*1.7)); // to and fro, stooping now and then
                    `
                  : `vec2 spot=mix(inShape(q,b.x,g.y,b.y,${file.toFixed(2)},${rank.toFixed(2)}),inShape(q,b.x,g.x,b.y,${file.toFixed(2)},${rank.toFixed(2)}),clamp(g.z*1.4-own*.4,0.,1.)); l=spot.x+(seed-.5)*mix(.22,14.,loose); k=-spot.y-(own-.5)*mix(.24,34.,loose); if(b.z>1.5){ vec3 v=inSquare(q,b.x,b.y,${file.toFixed(2)},${rank.toFixed(2)},b.z-2.); l=v.x+(seed-.5)*.22; k=-v.y-(own-.5)*.24; turn=v.z; }${kind === 'foot' ? `else if(loose<.5){ vec2 at0=inShape(q,b.x,1.,b.y,${file.toFixed(2)},${rank.toFixed(2)}); if(pk.z!=0.){ if(g.x<1.5){ l=at0.x; k=-at0.y; } bend(q,b.x,b.y,${file.toFixed(2)},${rank.toFixed(2)},g.x,pk.zw,own,l,k,turn); if(g.x<1.5){ l+=(seed-.5)*.22; k-=(own-.5)*.24; } } }` : ''}`
          }
          ${kind === 'foot' || kind === 'horse' ? `if(g.x<1.5&&b.z<.5){ float L=l,K=k; for(int i=0;i<${GAPS.most};i++){ tuck(unit(6+i),${((SETTINGS[kind].ranks * SETTINGS[kind].rank) / 2).toFixed(2)},${file.toFixed(2)},${rank.toFixed(2)},l,k); if(l!=L||k!=K) break; } }` : ''}
          float h=a.z+turn+a.w+(own-.5)*mix(.12,1.2,loose), c=cos(h), s=sin(h), C=cos(a.z), S=sin(a.z); vec2 at=vec2(a.x-C*l+S*k,a.y+S*l+C*k); vAt=at;
          // seen from very far a man would be thinner than a point of the screen, and the line would flicker
          float large=clamp(length(vec3(at.x,groundY(at),at.y)-cameraPosition)*2.2/uView/1.75,1.,2.2); p*=(1.+(seed-.5)*.12)*large;
          ${kind === 'foot' || kind === 'horse' ? `p.y+=abs(sin(uT*(e.w>2.?9.:5.5)+seed*40.))*min(e.w,4.)*${kind === 'horse' ? '.06' : '.03'};` : ''}
          ${kind === 'flag' ? 'c=1.; s=0.; if(b.y<4.&&aPaint>8.5) p.xy=vec2(p.x*.36,3.2-(3.27-p.y)*.36);' : ''} // a standard of horse is small
          p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z); if(shadow){ p.xz-=uSun.xz/max(uSun.y,.25)*max(p.y,0.); p.y=.05*large; }
          int w=int(aPaint+.5); vC=w==0?e.rgb*(.75+.45*own):w==1?f.rgb:w==9?(q<.5?vec3(.82,.79,.7):f.rgb):w==10?vec3(.86,.84,.75):uPaint[w];
          if(w<2) vC=mix(vC,mix(vec3(.11,.27,.68),vec3(.74,.115,.055),g.w)*(.8+.35*own),.8*smoothstep(uSides.x,uSides.y,length(vec3(at.x,groundY(at),at.y)-cameraPosition))*(w==0?1.:.5));
          ${kind === 'horse' ? 'if(w==6){ float v=fract(seed*53.7); vC=v<.45?vec3(.13,.055,.022):v<.72?vec3(.02,.017,.015):v<.92?vec3(.24,.1,.04):vec3(.42,.4,.37); }' : ''}
          return vec3(at.x+p.x,groundY(at+p.xz*${kind === 'horse' ? '1.' : '0.'})+p.y,at.y+p.z); }`,
      uniforms = {
        ...land.uniforms,
        uUnits: { value: t },
        uPaint: { value: this.paint },
        uSun: { value: SUN },
        uT: time,
        uSides: sides,
        uView: this.view,
      },
      make = shadow => {
        const m = new THREE.MeshLambertMaterial(
          shadow ? { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } : {},
        );
        m.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, uniforms, { uCrops: { value: land.crops } });
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', `#include <common>\n${place}`)
            .replace(
              '#include <beginnormal_vertex>',
              `vec3 objectNormal=normal; vec3 stood=stand(position,objectNormal,${shadow});${shadow ? ' objectNormal=vec3(0.,1.,0.);' : ''}`,
            )
            .replace('#include <begin_vertex>', 'vec3 transformed=stood;');
          sh.fragmentShader = sh.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nflat varying vec3 vC; varying vec2 vAt; uniform sampler2D uCrops; uniform vec2 uSize;',
            )
            .replace(
              '#include <color_fragment>',
              shadow ? 'vec3 c=texture2D(uCrops,vAt/uSize+.5).rgb; diffuseColor.rgb=c*c*.42;' : 'diffuseColor.rgb=vC;',
            );
        };
        m.customProgramCacheKey = () => `far ${kind} ${shadow}`;
        const g = SHAPES[name(kind, shadow)](),
          mesh = new THREE.Mesh(g, m);
        mesh.frustumCulled = false;
        scene.add(mesh);
        return mesh;
      };
    return { kind, units, each, table, t, dress, meshes: [make(false), make(true)] };
  }

  /** Its divisions, those it had before, and since when. Men drawn close by have walked there already. */
  shape(u, now) {
    let s = this.shapes.get(u);
    if (!s) this.shapes.set(u, (s = { n: divisions(u), was: divisions(u), since: -1e9 }));
    const n = divisions(u, s.n);
    if (n !== s.n) Object.assign(s, { was: s.n, n, since: now });
    return s;
  }

  /** How far its men turn from the front of the unit because it goes obliquely: js/field/facing.js. */
  oblique(u, p, now) {
    let k = this.ways.get(u);
    if (!k || now < k.t || now - k.t > 8) this.ways.set(u, (k = { t: now, x: p.x, z: p.z, a: 0 }));
    const dt = now - k.t;
    if (dt < 0.2) return k.a;
    const x = p.x - k.x,
      z = p.z - k.z,
      v = Math.hypot(x, z) / dt,
      rear = u.fall ? Math.atan2(u.fall[0] - p.x, u.fall[1] - p.z) : u.about, // beaten, or faced about by order
      a =
        u.state === 'firing' || u.state === 'melee'
          ? 0
          : rear
            ? rear - p.h
            : facing(p.h, x, z, v, u.type === 'horse' ? FACING.horse : 4) - p.h;
    k.a = wrap(k.a + wrap(a - k.a) * min(1, dt * 2));
    Object.assign(k, { t: now, x: p.x, z: p.z });
    return k.a;
  }

  /** What the unit goes round just now, for the table: js/field/gaps.js. Looked up a few times a second. */
  passes(u, p, form, div, files, now, table, at) {
    let k = this.gaps.get(u);
    if (!k) this.gaps.set(u, (k = { t: -1e9, list: [] }));
    const line = this.solid && p === u && div === 1 && u.state !== 'broken' && !u.box && !braced(u, now);
    if (!line) k.list = [];
    else if (Math.abs(now - k.t) > 0.3) {
      k.t = now;
      const [wide, deep] = extent(files, 1, form),
        room = u.type === 'horse' ? 0.9 : 0.4,
        { blocks } = this.solid.near(u.x, u.z, u.h, wide, deep + 2, room, 0, { early: 45, things: this.things() });
      k.list = blocks.length ? packed(gaps(u, blocks, wide, deep, form, now)) : [];
    }
    table.fill(0, at, at + GAPS.most * 4);
    k.list.forEach((g, i) => table.set(g, at + i * 4));
  }

  /** now: seconds of battle. near(u): is this unit drawn properly? seen(u): may the player see it? view: screen points to the metre, one metre from the eye. */
  frame(cam, near, seen, view, now = 0, camp = () => false) {
    this.view.value = view;
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const { kind, units, each, table, t, dress, meshes } of this.kinds) {
      let n = 0;
      for (const u of units) {
        if (u.state === 'gone' || !(u.men > 0) || !seen(u)) continue;
        const off = afar(u, now), // dragoons fighting on foot: their horses wait elsewhere
          horses = off && kind === 'horse',
          p = horses ? u.afoot : (off?.line ?? u);
        if (horses ? !off.horses || camp(u) : near(u)) continue;
        if (kind === 'foot' && !off?.down && dragoons(u)) continue;
        this.ball.center.set(p.x, this.land.height(p.x, p.z), p.z);
        this.ball.radius = max(u.w, u.full ?? 0, u.afoot?.w ?? 0) / 2 + 25;
        if (!this.frustum.intersectsSphere(this.ball)) continue;
        const at = n++ * COLUMNS * 4,
          form = horses ? SETTINGS.horse : kind === 'foot' && off ? FORM : formOf(u, SETTINGS),
          d = dress.get(u);
        table[at] = p.x;
        table[at + 1] = p.z;
        table[at + 2] = p.h;
        table[at + 3] = form && kind !== 'flag' && !horses ? this.oblique(u, p, now) : 0;
        table[at + 4] = form ? max(2, horses || !onFoot(u) ? ceil(u.men0 / form.ranks) : filesOf(u, form)) : 1;
        table[at + 5] = form?.ranks ?? 1;
        const box = kind === 'foot' && u.state !== 'broken' ? closed(u, now) : 0;
        table[at + 6] = u.state === 'broken' ? 1 : box ? 2 + box : 0; // how far into square, if more than 2
        table[at + 7] =
          form && kind !== 'flag'
            ? u.men
            : kind === 'flag'
              ? FLAGS[u.type === 'foot' && !dragoons(u) ? (u.side ? 'dutch' : 'navarre') : u.side ? 'horseA' : 'horseF']
                  .count
              : each;
        table[at + 8] = d[0];
        table[at + 9] = d[1];
        table[at + 10] = d[2];
        table[at + 11] = u.speed || 0;
        table[at + 12] = d[3];
        table[at + 13] = d[4];
        table[at + 14] = d[5];
        table[at + 15] = u.seed;
        if (kind === 'horse') table[at + 20] = off?.down ? 1 : 0;
        if (kind === 'foot') {
          [table[at + 20], table[at + 21]] = block(u, table[at + 4]);
          [table[at + 22], table[at + 23]] = told(braced(u, now));
        }
        const s = this.shape(u, now);
        table[at + 16] = s.n;
        table[at + 17] = s.was;
        if (form && kind !== 'flag') this.passes(u, p, form, s.n, table[at + 4], now, table, at + 24);
        table[at + 19] = u.side;
        table[at + 18] = min(1, (now - s.since) / CHANGE);
      }
      if (n) t.needsUpdate = true;
      for (const m of meshes) {
        m.visible = n > 0;
        m.geometry.instanceCount = n * each;
      }
    }
  }
}
