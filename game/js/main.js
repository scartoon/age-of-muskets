// Ties it together: input, orders, the panels, and the loop.
import './packs.js';
import * as THREE from 'three';
import { Sim } from './sim.js';
import { Commander } from './ai.js';
import { View, QUALITY } from './render.js';
import { loadMen } from './models.js';
import { Sound } from './audio.js';
import { height } from './field.js';
import { startTips } from './tips.js';
import { REPLIES } from './replies.js';
import { FieldMusic, ScreenMusic, MARCH } from './music.js';
import { FACTS, F, SCENARIO, RANGES, WORDS, tongue } from './data.js';
const $ = s => document.querySelector(s), { hypot, atan2, sin, cos, min, max, PI, floor, abs, round } = Math;
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p?.append(e); return e; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('fleurus.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fleurus.' + k, JSON.stringify(v)); } catch { /* not kept */ } } };

let view, sim, side = 0, sel = new Set(), speed = 1, playing = false, tags = [], cards = [], fps = 60, slow = 0, auto = true, instant = false, orderMark = [], shotAcc = [], drag = null, hover = null, hoverT = 0, arming = false, mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }, dirtyUI = 0, follow = null;
const sound = new Sound(), keys = new Set(), GOLD = new THREE.Color('#f3d27a'), WHITE = new THREE.Color('#fff'), RED = new THREE.Color('#ff5a3c'), BLUE = new THREE.Color('#9cc4ff');
const mine = () => sim.units.filter(u => u.side === side), chosen = () => [...sel].filter(u => sim.up(u) && u.count);

// ---------- start ----------
function start(copies = 1) {
  sim = new Sim({ copies, instant }); sim.player = side; sim.ai = [new Commander(1 - side, 16)]; if (demo) sim.ai.push(new Commander(side, 12)); sel = new Set(); follow = null; view.begin(sim); $('#log').replaceChildren(); logged = 0; orderMark = [];
  const g = sim.generals[side], f = side ? PI : 0; Object.assign(view.goal, { x: g.x, z: g.z + (side ? -55 : 55), yaw: f, dist: 62, tilt: -.17 }); Object.assign(view.eye, view.goal);
  $('#tags').replaceChildren(); tags = sim.units.map(u => { const t = el('div', 'tag ' + (u.side === side ? 'own' : 'foe'), $('#tags')); t.innerHTML = '<b></b><i><u></u></i><s></s><em></em>'; if (u.side === side) t.onclick = e => pickUnit(u, e.shiftKey); else t.oncontextmenu = e => { e.preventDefault(); const now = performance.now(); if (sel.size) engage(u, now - (t.at || 0) < 380); t.at = now; }; return t; });
  $('#cards').replaceChildren(); cards = mine().slice(0, 12).map((u, i) => { const c = el('button', 'card', $('#cards')); c.innerHTML = `<span class="k">${i + 1}</span><b></b><span class="n"></span><span class="bar m"><i></i></span><span class="bar l"><i></i></span><span class="s"></span><span class="v"></span>`; c.querySelector('b').textContent = u.short; c.title = u.name; c.onclick = e => pickUnit(u, e.shiftKey); c.ondblclick = () => look(u.cx || u.x, u.cz || u.z, 45); return [c, u]; });
  $('#cards').classList.toggle('two', cards.length > 6); $('#menu').hidden = true; $('#end').hidden = true; $('#hud').hidden = false; playing = true; setSpeed(1); say(copies > 1 ? `Scale test: ${sim.N.toLocaleString('en')} men on the field` : `The ${side ? 'French' : 'Allied'} line is 250 m off. Your men hold their fire until you order otherwise.`);
}
function look(x, z, d) { view.goal.x = x; view.goal.z = z; if (d) view.goal.dist = d; }
function setSpeed(s) { speed = s; document.querySelectorAll('#speed button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === s)); }

// ---------- orders ----------
function pickUnit(u, add) { if (!add) sel.clear(); if (add && sel.has(u)) sel.delete(u); else { sel.add(u); answer(u); } dirtyUI = 0; }
// The unit's officer answers. Never the same words twice running, and quick clicking does not stack answers up.
let answered = 0; const lastSaid = {};
function answer(u) {
  const now = performance.now(); if (!u?.count || !sim.up(u) || now - answered < 350) return; const T = REPLIES[{ French: 'fr', German: 'de', Dutch: 'nl' }[tongue(u)]]; if (!T) return;
  const kind = u.look.endsWith('G') && T.grenadier ? 'grenadier' : u.type, all = T[kind] || T.musket || [], s = sim.stress(u), mood = s < .3 ? 'calm' : s < .65 ? 'tense' : 'desperate'; let L = all.filter(r => !r.mood || r.mood === mood); if (!L.length) return;
  const key = tongue(u) + kind; if (L.length > 1) L = L.filter(r => r.say + r.audio !== lastSaid[key]); const r = L[Math.random() * L.length | 0]; if (!r) return; lastSaid[key] = r.say + r.audio; answered = now;
  const t = tags[u.id].lastChild; t.textContent = r.say; t.title = r.means; t.className = 'on'; u.say = 1.8; if (r.audio) sound.reply(u, r.audio, view);
}
function command(o) {
  const L = chosen(); if (!L.length) { say('Select one of your units first.'); return; }
  let list = L; if (o.kind === 'fire' || o.kind === 'range' || o.kind === 'bayonet') list = L.filter(u => u.type === 'musket'); if (!list.length) { say('Only musketeers can take that order.'); return; }
  if (o.kind === 'square') list = L.filter(u => o.sq.units.includes(u)); if (o.kind === 'bayonet') say(o.fix ? 'Bayonets go into the barrels. They cannot fire once fixed.' : 'Taking the bayonets out takes longer than fixing them.');
  if (o.kind === 'fire' && o.mode !== 'hold' && list.some(u => u.bayWant)) say('They must take the bayonets out of the barrels before they can fire.');
  if (o.kind === 'charge' && list.some(u => u.type === 'musket')) say('Bayonets go into the barrels. They cannot fire once fixed.');
  sim.issue(list, o); dirtyUI = 0; const g = sim.generals[side]; if (!sim.instant && sim.couriers.length + g.queue.length > 6) say('All six couriers are out. The order waits for one to return.');
}
const ORDERS = {
  hold: () => command({ kind: 'fire', mode: 'hold', group: 'fire', label: 'hold your fire' }), volley: () => command({ kind: 'fire', mode: 'volley', group: 'fire', label: 'fire by volley' }), roll: () => command({ kind: 'fire', mode: 'roll', group: 'fire', label: side ? 'fire by platoons' : 'fire by ranks' }),
  bayonet: () => { const fix = !chosen().filter(u => u.type === 'musket').every(u => u.bayWant); command({ kind: 'bayonet', fix, group: 'bay', label: fix ? 'fix bayonets' : 'remove bayonets' }); },
  square: () => {
    const L = chosen().filter(u => u.type !== 'horse'); if (!L.length) { say('Only foot can form square.'); return; }
    if (L.some(u => u.sq)) { command({ kind: 'line', group: 'move', label: 'back into line' }); return; }
    const all = mine().filter(u => u.type !== 'horse' && sim.up(u) && u.count && u.act !== 'melee' && L.some(q => q === u || q.type !== u.type && hypot(q.cx - u.cx, q.cz - u.cz) < 75 || q.look === u.look && hypot(q.cx - u.cx, q.cz - u.cz) < 130)), sq = sim.planSquare(all); if (!sq) return;
    for (const u of all) sel.add(u); command({ kind: 'square', sq, group: 'move', label: 'form square' }); say(sq.P ? 'The whole battalion forms square around its pikes. It is helpless until the faces are closed.' : 'No pikes, so the bayonets must hold the horse off. These men cannot fire while they are fixed.');
  },
  charge: () => {                                           // at the enemy under the pointer, or the next one clicked. Twice takes the nearest in front
    if (!chosen().length) { say('Select one of your units first.'); return; } if (hover && hover.side !== side) { chargeAt(hover); return; }
    if (arming) { arming = false; command({ kind: 'charge', group: 'move', label: 'charge' }); return; } arming = true; say('Click the enemy to charge. Press C again to charge the nearest in front.');
  }, halt: () => command({ kind: 'halt', group: 'move', label: 'halt' }), back: () => command({ kind: 'back', group: 'move', label: 'fall back' }),
};
// Right-click on an enemy: musketeers close to firing range, horse and pikes go in with cold steel. A double click sends everyone in.
function engage(f, all) { const L = chosen(), go = (kind, list, label) => { if (!list.length) return; const keep = sel; sel = new Set(list); command({ kind, target: f, group: 'move', label: label + f.short }); sel = keep; }; go('charge', L.filter(u => all || u.type !== 'musket'), 'charge '); if (!all) go('attack', L.filter(u => u.type === 'musket'), 'engage '); if (!L.length) say('Select one of your units first.'); }
const chargeAt = u => { arming = false; command({ kind: 'charge', target: u, group: 'move', label: 'charge ' + u.short }); };
function lineUp(a, b, pace) {                               // drag out a line and share it between the selected units
  const L = chosen(); if (!L.length) return []; const W = hypot(b.x - a.x, b.z - a.z), f0 = side ? PI : 0; let dx = (b.x - a.x) / (W || 1), dz = (b.z - a.z) / (W || 1);
  if (W < 8) { const n = L.length, cx = L.reduce((s, u) => s + u.x, 0) / n, cz = L.reduce((s, u) => s + u.z, 0) / n; const far = hypot(a.x - cx, a.z - cz) > 40, h = L[0].h; return L.map(u => ({ u, x: a.x + (u.x - cx), z: a.z + (u.z - cz), h: far && n === 1 && abs(wrap(atan2(a.x - cx, a.z - cz) - h)) < 1.9 ? atan2(a.x - cx, a.z - cz) : u.h, pace })); }
  let h = atan2(-dz, dx) ; if (cos(h - f0) < 0) { h = wrap(h + PI); } const rx = -cos(h), rz = sin(h); if (dx * rx + dz * rz < 0) { [a, b] = [b, a]; }
  const bn = u => u.look.replace(/G$/, ''), order = [...L].sort((p, q) => (p.x * rx + p.z * rz) - (q.x * rx + q.z * rz)), tot = order.reduce((s, u) => s + u.files * u.T.fileW, 0), gapAt = i => i < order.length - 1 ? (order[i].type !== 'horse' && bn(order[i]) === bn(order[i + 1]) ? (order[i].look === order[i + 1].look ? .8 : 5) : F.battalionGap) : 0, k = max(.2, (W - order.reduce((s, _, i) => s + gapAt(i), 0)) / tot); let at = 0;
  return order.map((u, i) => { const files = max(ceil8(u), min(floor(u.count / 2), round(u.files * k))), w = files * u.T.fileW, o = { u, x: a.x + rx * (at + w / 2), z: a.z + rz * (at + w / 2), h, files, pace }; at += w + gapAt(i); return o; });
}
const ceil8 = u => Math.ceil(u.count / 8), wrap = a => Math.atan2(sin(a), cos(a));
function place(list) { if (!list.length) return; const m = new Map(list.map(o => [o.u, o])); command({ kind: 'move', group: 'move', label: 'march', each: u => { const { x, z, h, files, pace } = m.get(u); return { x, z, h, files, pace }; } }); }
const foeAt = p => { let b = null, bd = 9; for (const u of sim.units) if (u.side !== side && u.count && u.act !== 'gone') { const d = u.act === 'rout' ? hypot(u.cx - p.x, u.cz - p.z) - 14 : sim.near(p.x, p.z, u).d; if (d < bd) { bd = d; b = u; } } return b; };
const ownAt = p => { let b = null, bd = 5; for (const u of mine()) if (u.count && sim.up(u)) { const d = sim.near(p.x, p.z, u).d; if (d < bd) { bd = d; b = u; } } return b; };

// any part of the unit inside the box will do
function touches(u, x0, y0, x1, y1) { const W = sim.front(u), D = sim.deep(u), s = sin(u.h), c = cos(u.h); for (let i = 0; i <= 30; i++) for (let j = 0; j <= 2; j++) { const l = (i / 30 - .5) * W, b = j / 2 * D, x = u.x - c * l - s * b, z = u.z + s * l - c * b, q = view.project(x, height(x, z) + 1, z); if (q.ok && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1) return true; } return false; }
const cur = (d, x, y, f) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' fill='none' stroke-linecap='round' stroke-linejoin='round'><path d='${d}' stroke='#1a1712' stroke-width='5'/><path d='${d}' stroke='${f}' stroke-width='2.4'/></svg>`)}") ${x} ${y}, `;
const CURSOR = { march: cur('M15 26V6M8 13l7-8 7 8M8 26h14', 15, 26, '#f3d27a') + 'pointer', fire: cur('M15 4v6M15 20v6M4 15h6M20 15h6M15 8a7 7 0 1 0 .01 0', 15, 15, '#ff8a6a') + 'crosshair', charge: cur('M5 5l17 17M25 5L8 22M18 24l6-6M12 24l-6-6', 15, 14, '#ff5a3c') + 'crosshair', own: 'pointer', none: 'default' };
function hoverNow(dt) {
  if ((hoverT -= dt) > 0) return; hoverT = .07; const p = mouse.in && !drag && view.pick(mouse.x, mouse.y); hover = p ? foeAt(p) || ownAt(p) : null;
  const n = chosen().length, k = generalPicked ? 'march' : hover && hover.side === side && !arming ? 'own' : hover && hover.side !== side && n ? (arming ? 'charge' : 'fire') : arming ? 'charge' : n && p ? 'march' : 'none'; if (cv.dataset.cur !== k) { cv.dataset.cur = k; cv.style.cursor = CURSOR[k]; }
}
const turn = a => { view.goal.yaw += a; }, tilt = a => { view.goal.tilt += a; };

// ---------- input ----------
const cv = $('#view');
function bind() {
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { if (!playing) return; cv.setPointerCapture(e.pointerId); const b = e.button === 0 && e.ctrlKey ? 2 : e.button; drag = { b, x: e.clientX, y: e.clientY, x1: e.clientX, y1: e.clientY, g: view.pick(e.clientX, e.clientY), yaw: view.goal.yaw, tilt: view.goal.tilt, last: performance.now() }; document.activeElement?.blur?.(); });
  cv.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, in: true }; if (!drag) return; drag.x1 = e.clientX; drag.y1 = e.clientY; if (drag.b === 1 || drag.b === 0 && e.altKey) { view.goal.yaw = drag.yaw - (e.clientX - drag.x) * .005; view.goal.tilt = drag.tilt + (e.clientY - drag.y) * .003; } });
  cv.addEventListener('pointerleave', () => { mouse.in = false; });
  cv.addEventListener('pointercancel', () => { drag = null; $('#box').hidden = true; });
  cv.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag, far = hypot(e.clientX - d.x, e.clientY - d.y) > 6; drag = null; $('#box').hidden = true; const p = view.pick(e.clientX, e.clientY);
    if (arming && !far && p && d.b !== 1) { const f = foeAt(p); if (f) { chargeAt(f); return; } arming = false; say('No enemy there. The charge is called off.'); return; }
    if (d.b === 0 && !e.altKey) { if (far) { const [x0, x1] = [min(d.x, e.clientX), max(d.x, e.clientX)], [y0, y1] = [min(d.y, e.clientY), max(d.y, e.clientY)]; if (!e.shiftKey) sel.clear(); for (const u of mine()) if (sim.up(u) && u.count) { if (touches(u, x0, y0, x1, y1)) sel.add(u); } answer([...sel].find(u => u.type === 'musket') || [...sel][0]); } else if (p) { const u = ownAt(p); if (u) pickUnit(u, e.shiftKey); else if (!e.shiftKey) sel.clear(); } dirtyUI = 0; }
    if (d.b === 2 && p && d.g) { const now = performance.now(), dbl = now - (bind.t || 0) < 380 && !far; bind.t = now; if (generalPicked) { sim.generals[side].dest = p; return; } const f = !far && foeAt(p); if (f) engage(f, dbl); else place(lineUp(d.g, far ? p : d.g, dbl ? 'quick' : 'walk')); }
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!e.ctrlKey && abs(e.deltaX) > abs(e.deltaY) * 1.2) { turn(max(-60, min(60, e.deltaX)) * .0035); return; } const g = view.goal, k = Math.exp(max(-80, min(80, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * (e.ctrlKey ? .009 : .0016)); if (k < 1 && playing) { const p = view.pick(e.clientX, e.clientY); if (p && hypot(p.x - g.x, p.z - g.z) < g.dist * 3) { g.x += (p.x - g.x) * (1 - k) * 1.1; g.z += (p.z - g.z) * (1 - k) * 1.1; } } g.dist *= k; follow = null; }, { passive: false });
  addEventListener('keydown', e => {
    if (e.target.matches?.('input,select') || e.metaKey) return; if (!playing) return; const k = e.key.toLowerCase(); keys.add(k); const n = +k; if (e.ctrlKey && k !== 'a') return;
    if (n >= 1 && n <= 9) { const u = mine()[n - 1]; if (u) { const again = sel.has(u) && sel.size === 1; pickUnit(u, e.shiftKey); if (again) look(u.cx || u.x, u.cz || u.z); } }
    else if (k === ' ') { e.preventDefault(); setSpeed(speed ? 0 : last || 1); } else if (k === 'h') ORDERS.hold(); else if (k === 'v') ORDERS.volley(); else if (k === 'f') ORDERS.roll(); else if (k === 'c') ORDERS.charge(); else if (k === 'x') ORDERS.halt(); else if (k === 'b') ORDERS.back(); else if (k === 'n') ORDERS.bayonet(); else if (k === 'r') ORDERS.square(); else if (k === 'g') pickGeneral(!generalPicked);
    else if (k === 'a' && e.ctrlKey) { e.preventDefault(); mine().forEach(u => sim.up(u) && sel.add(u)); } else if (k === 'escape') { if (drag || arming) { drag = null; arming = false; $('#box').hidden = true; } else sel.clear(); pickGeneral(false); $('#notes').hidden = true; } else if (k === '+' || k === '=') setSpeed(min(8, (speed || .5) * 2)); else if (k === '-') setSpeed(max(1, speed / 2));
    if (speed) last = speed; if (k.startsWith('arrow')) e.preventDefault(); dirtyUI = 0;
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear()); addEventListener('resize', () => view.size());
  document.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => { ORDERS[b.dataset.o](); b.blur(); }; });
  $('#speed').onclick = e => { const v = e.target.dataset.v; if (v !== undefined) { setSpeed(+v); if (speed) last = speed; e.target.blur(); } };
  $('#range').onclick = e => { const v = +e.target.dataset.r; if (v) command({ kind: 'range', range: v, group: 'range', label: `open fire at ${v} m` }); };
  document.querySelectorAll('[data-cam]').forEach(b => { let t = 0; const go = () => { const c = b.dataset.cam; if (c === 'l' || c === 'r') turn(c === 'l' ? .035 : -.035); else if (c === 'u' || c === 'd') tilt(c === 'u' ? .015 : -.015); else view.goal.dist *= c === 'in' ? .97 : 1.03; }, stop = () => { clearInterval(t); t = 0; }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); go(); stop(); t = setInterval(go, 16); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop; b.onclick = e => { if (!e.detail) for (let i = 0; i < 8; i++) go(); }; });
  $('#gen').onclick = () => pickGeneral(!generalPicked); $('#mode').onclick = () => { instant = sim.instant = !instant; store.set('instant', instant); modeText(); };
  $('#mini').onclick = e => { const r = e.target.getBoundingClientRect(); const m = side ? -1 : 1; look(-m * ((e.clientX - r.left) / r.width - .5) * 700, m * (.5 - (e.clientY - r.top) / r.height) * 700); };
  $('#open').onclick = () => { $('#notes').hidden = !$('#notes').hidden; }; $('#open2').onclick = () => { $('#notes').hidden = false; }; $('#close').onclick = () => { $('#notes').hidden = true; };
  $('#quit').onclick = $('#again').onclick = () => { playing = false; $('#hud').hidden = true; $('#end').hidden = true; $('#menu').hidden = false; tunes.play('menu'); };
  { $('#go').onclick = () => { sound.start(); field ??= new FieldMusic(sound); tunes.hush(5); side = +(document.querySelector('[name=side]:checked')?.value || 0); instant = document.querySelector('[name=ord]:checked')?.value === 'instant'; store.set('instant', instant); modeText(); start(+$('#men').value); }; }
  startTips($('#tip'), $('#orders'), () => side);
  const q = $('#quality'); q.value = view.qName; q.onchange = () => { auto = false; view.scale = 1; view.setQuality(q.value); store.set('quality', q.value); }; $('#vol').oninput = e => sound.setVol(+e.target.value); $('#mus').oninput = e => tunes.setVol(+e.target.value);
  for (const k of ['click', 'keydown']) addEventListener(k, e => { if (!playing && !e.target.closest?.('#go')) tunes.play('menu'); });   // browsers keep music silent until the first click or key; Safari does not count pointerdown
  $('#enter').onclick = () => { $('#title').hidden = true; };
}
let last = 1, generalPicked = false, logged = 0;
const demo = location.hash === '#demo';
function pickGeneral(v) { generalPicked = v; $('#gen').setAttribute('aria-pressed', v); if (v) { sel.clear(); say('Right-click where the general should ride. Orders reach units sooner from close by, and men near him are steadier.'); } dirtyUI = 0; }
function modeText() { $('#mode').textContent = instant ? 'Orders: instant' : 'Orders: by courier'; if (sim) sim.instant = instant; const r = document.querySelector(`[name=ord][value=${instant ? 'instant' : 'courier'}]`); if (r) r.checked = true; }
let sayT = 0; function say(t) { $('#say').textContent = t; $('#say').classList.add('on'); sayT = 5; }

// ---------- panels ----------
const whom = e => e.short.replace(/^Pikes$/, 'the pikes').replace(/^(Left|Right) wing$/, m => 'the ' + m.toLowerCase()).replace(/ squadron$/, ' sqn');
const STATE = u => u.act === 'rout' ? 'Running' : u.act === 'gone' || !u.count ? 'Off the field' : u.act === 'melee' ? 'Hand to hand' : u.sq ? (sim.ready(u.sq) > .8 ? 'In square' : 'Forming square') : u.act === 'charge' ? (u.bay !== u.bayWant ? 'Fixing bayonets' : 'Charging' + (u.target ? ' ' + whom(u.target) : '')) : u.phase === 1 ? 'Presenting' : u.bay !== u.bayWant ? (u.bayWant ? 'Fixing bayonets' : 'Removing bayonets') : u.masked ? 'Friends in the way' : u.type === 'musket' && u.ammo < .5 ? 'Out of ammunition' : u.type === 'musket' && u.aim && u.obsc > .8 && u.mode !== 'hold' ? 'Firing into smoke' : u.act === 'attack' && u.target && u.dest ? 'Closing on ' + whom(u.target) : u.dest && u.act !== 'idle' ? (u.pace === 'walk' ? 'Marching' : 'Marching fast') : u.type === 'musket' && u.frac < .9 ? 'Loading' : u.bay ? 'Bayonets fixed' : u.levelled ? 'Pikes levelled' : 'Standing';
// How a unit's nerve stands, in one word, and what weighs on it. It breaks at 19 (sim.js, stepMorale).
const NERVE = u => u.act === 'rout' ? 'Running' : u.morale > 60 ? 'Steady' : u.morale > 40 ? 'Shaken' : 'Wavering';
const WHY = u => { const L = [], lost = 1 - u.count / u.n0; if (lost > .08) L.push(`${round(lost * 100)}% lost`); if (u.act === 'melee') L.push('hand to hand'); if (u.fatigue > .35) L.push('tired'); if (u.rallied) L.push('has run once'); if (!u.near && u.morale < 60) L.push('general far off'); return L.join(', '); };
function panels(dt) {
  if ((sayT -= dt) < 0) $('#say').classList.remove('on'); if ((dirtyUI -= dt) > 0) return; dirtyUI = .2;
  const t = sim.t | 0; $('#clock').textContent = `${floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; const total = s => sim.units.reduce((a, u) => a + (u.side === s && sim.up(u) ? u.count : 0), 0); $('#force').textContent = `${total(side)} of ours formed, about ${round(total(1 - side) / 50) * 50} of theirs`;
  for (const [c, u] of cards) { const up = sim.up(u) && u.count; c.setAttribute('aria-pressed', sel.has(u)); c.classList.toggle('off', !up); c.querySelector('.n').textContent = up ? u.count : `${u.lost} lost`; c.querySelector('.m i').style.width = u.morale + '%'; c.querySelector('.m').classList.toggle('low', u.morale < 45); const l = c.querySelector('.l'); l.style.visibility = u.type === 'musket' ? '' : 'hidden'; l.firstChild.style.width = u.frac * 100 + '%'; const p = up && sim.pending(u)[0]; c.querySelector('.s').textContent = p ? (p.courier ? `Courier ${max(1, round(p.eta))} s` : 'Writing order') : STATE(u); const v = c.querySelector('.v'), w = up ? NERVE(u) : ''; v.textContent = w === 'Shaken' || w === 'Wavering' ? w + (WHY(u) ? ': ' + WHY(u) : '') : w; v.className = 'v ' + w.toLowerCase(); c.classList.toggle('wait', !!p); }
  const L = chosen(), one = L.length === 1 && L[0], M = L.filter(u => u.type === 'musket'); $('#orders').classList.toggle('none', !L.length); document.querySelectorAll('[data-o]').forEach(b => { const o = b.dataset.o, f = ['hold', 'volley', 'roll'].includes(o); b.disabled = !L.length || (f || o === 'bayonet') && !M.length || o === 'square' && L.every(u => u.type === 'horse'); if (o === 'bayonet') b.firstChild.data = M.length && M.every(u => u.bayWant) ? 'Remove bayonets ' : 'Fix bayonets '; if (o === 'square') b.firstChild.data = L.some(u => u.sq) ? 'Back into line ' : 'Form square '; if (f) b.setAttribute('aria-pressed', M.length > 0 && M.every(u => u.mode === o)); }); document.querySelectorAll('[data-r]').forEach(b => { b.disabled = !M.length; b.setAttribute('aria-pressed', M.length > 0 && M.every(u => u.range === +b.dataset.r)); });
  const foe = hover && hover.side !== side && hover;
  $('#info').textContent = foe ? `Enemy: ${foe.name}. About ${max(10, round(foe.count / 20) * 20)} men${foe.act === 'rout' ? ', running' : foe.sq ? ', in square' : foe.bay ? ', bayonets fixed' : ''}. ${L.length ? 'Right-click to engage, C to charge.' : ''}` : generalPicked ? `The general. ${sim.generals[side].spare} of 6 couriers with him.` : one ? `${one.name}. ${one.count} of ${one.n0}, ${one.ranks} deep. ${one.type === 'musket' ? `${round(one.fusils * 100)}% flintlocks, ${max(0, one.ammo).toFixed(0)} rounds a man. ` : ''}${NERVE(one)}${WHY(one) ? ' (' + WHY(one) + ')' : ''}${one.near ? ', near the general' : ''}.${one.target?.count && (one.act === 'charge' || one.act === 'attack') ? ` ${one.act === 'charge' ? 'Charging' : 'Closing on'} ${one.target.name}.` : ''}` : L.length ? `${L.length} units, ${L.reduce((s, u) => s + u.count, 0)} men.` : 'Click a unit, or press 1 to 6.';
  while (logged < sim.log.length) { const l = sim.log[logged++], d = el('div', (l.side === side ? 'own ' : 'foe ') + l.kind, $('#log')); d.textContent = l.text + '.'; while ($('#log').children.length > 5) $('#log').firstChild.remove(); }
  mini(); $('#rate').textContent = `${round(fps)} fps\nbattle ${simMs.toFixed(1)} ms\ndrawing ${drawMs.toFixed(1)} ms\n${sim.N.toLocaleString('en')} men, ${view.shown.toLocaleString('en')} in view\n${view.qName} graphics${view.scale < 1 ? `, ${round(view.scale * 100)}% resolution` : ''}`; $('#perf').textContent = `${round(fps)} frames a second, ${view.shown} men drawn, ${view.qName} graphics`;
}
function mini() {
  const c = $('#mini'), x = c.getContext('2d'), W = c.width, k = W / 700, m = side ? -1 : 1, X = a => W / 2 - m * a * k, Z = b => W / 2 - m * b * k; x.fillStyle = '#4c5131'; x.fillRect(0, 0, W, W); x.fillStyle = 'rgba(235,232,220,.75)'; const G = sim.G; for (let j = 0; j < G; j += 2) for (let i = 0; i < G; i += 2) { const s = sim.smoke[j * G + i]; if (s > .02) { x.globalAlpha = min(.8, s * 5); x.fillRect(X((i - G / 2) * 6) - 2, Z((j - G / 2) * 6) - 2, 5, 5); } } x.globalAlpha = 1;
  for (const u of sim.units) if (u.count && u.act !== 'gone') { x.save(); x.translate(X(u.act === 'rout' ? u.cx : u.x), Z(u.act === 'rout' ? u.cz : u.z)); x.rotate(-u.h + (side ? 0 : PI) + PI); x.globalAlpha = u.act === 'rout' ? .4 : 1; x.fillStyle = sel.has(u) ? '#f3d27a' : u.side === side ? '#b9d3ff' : '#ff7a5c'; const w = max(4, sim.front(u) * k); x.fillRect(-w / 2, -2, w, max(3, sim.deep(u) * k)); x.restore(); }
  for (const q of sim.couriers) if (!q.dead && q.side === side) { x.fillStyle = '#fff'; x.beginPath(); x.arc(X(q.x), Z(q.z), 2.4, 0, 7); x.fill(); } const g = sim.generals[side]; x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(g.x), Z(g.z), 4, 0, 7); x.stroke(); const e = view.eye; x.beginPath(); x.moveTo(X(e.x), Z(e.z)); x.lineTo(X(e.x + sin(e.yaw) * 60), Z(e.z + cos(e.yaw) * 60)); x.stroke();
}
function marks() {
  const w = min(1.2, .12 + view.eye.dist * .0032), own = o => o.u.T;
  if (hover?.count && hover.act !== 'gone' && hover.act !== 'rout' && hover.act !== 'melee' && !sel.has(hover)) view.block(hover.x, hover.z, hover.h, sim.front(hover), sim.deep(hover), w * 1.1, hover.side === side ? BLUE : RED, .8, 0, 0);
  for (const u of sel) if (u.count && sim.up(u)) { if (u.act !== 'melee') view.block(u.x, u.z, u.h, sim.front(u), sim.deep(u), w, WHITE, .75, 0, 1); if (u.dest && u.act === 'move') view.block(u.dest.x, u.dest.z, u.dest.h, sim.front(u), sim.deep(u), w, WHITE, .4, 0, 1); 
    if (u.type === 'musket' && !u.bay && !u.sq && u.act !== 'melee') { const R = u.range, W = sim.front(u) / 2, s = sin(u.h), c = cos(u.h), P = (l, f) => [u.x - c * l + s * f, u.z + s * l + c * f]; view.line(...P(-W, R), ...P(W, R), w * .7, WHITE, .3, 1); } }
  for (const u of mine()) if (sim.up(u) && u.count) for (const p of sim.pending(u)) { const o = p.order; if (o.kind === 'square') view.block(o.sq.x + sin(o.sq.h) * o.sq.half, o.sq.z + cos(o.sq.h) * o.sq.half, o.sq.h, o.sq.half * 2, o.sq.half * 2, w, GOLD, .8, 1, 1); if (o.kind === 'move') view.block(o.x, o.z, o.h, (o.files || u.files) * u.T.fileW, sim.deep(u), w, GOLD, .8, 1, 1); if (p.courier && !p.courier.dead) view.line(p.courier.x, p.courier.z, u.x, u.z, w * .8, GOLD, .5, 1); }
  // whom each unit is going for: gold while the order is on its way, red once it is under way. A charge is drawn heavier than an advance to fire.
  const aimed = new Map(); for (const u of mine()) if (sim.up(u) && u.count && u.act !== 'melee') {
    const go = (e, charge, c) => { if (!e?.count || e.act === 'gone') return; const p = sim.near(u.x, u.z, e), d = hypot(p.x - u.x, p.z - u.z), lit = sel.has(u), a = lit ? .95 : .5, W = w * (charge ? 1.7 : .9); view.line(u.x, u.z, p.x, p.z, W, c, a * .8, charge ? 0 : 1);
      if (d > 8) { const h = atan2(p.x - u.x, p.z - u.z), t = min(9, d * .3); for (const k of [-.45, .45]) view.line(p.x, p.z, p.x - sin(h + k) * t, p.z - cos(h + k) * t, W, c, a); }
      const m = aimed.get(e); if (!m || lit && !m.lit || charge && !m.charge) aimed.set(e, { charge, c, a, lit, W }); };
    if (u.act === 'attack' || u.act === 'charge') go(u.target, u.act === 'charge', RED); for (const p of sim.pending(u)) if (p.order.kind === 'attack' || p.order.kind === 'charge') go(p.order.target, p.order.kind === 'charge', GOLD); }
  for (const [e, m] of aimed) if (e.act !== 'rout' && e.act !== 'melee') view.block(e.x, e.z, e.h, sim.front(e), sim.deep(e), m.W, m.c, m.a, m.charge ? 0 : 1, 0); target = aimed;
  if (generalPicked) { const g = sim.generals[side]; for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI, b = (k + 1) / 16 * 2 * PI; view.line(g.x + sin(a) * 75, g.z + cos(a) * 75, g.x + sin(b) * 75, g.z + cos(b) * 75, w, BLUE, .5); } }
  if (drag && drag.b === 2 && drag.g && !generalPicked && sel.size) { const p = view.pick(drag.x1, drag.y1); if (p && hypot(drag.x1 - drag.x, drag.y1 - drag.y) > 6) for (const o of lineUp(drag.g, p)) view.block(o.x, o.z, o.h, (o.files || o.u.files) * own(o).fileW, Math.ceil(o.u.count / (o.files || o.u.files)) * own(o).rankD, w * 1.2, GOLD, .95, 0, 1); }
  if (drag && drag.b === 0) { const b = $('#box'), W = abs(drag.x1 - drag.x), H = abs(drag.y1 - drag.y); if (hypot(W, H) > 6) { b.hidden = false; Object.assign(b.style, { left: min(drag.x, drag.x1) + 'px', top: min(drag.y, drag.y1) + 'px', width: W + 'px', height: H + 'px' }); } }
}
function labels(dt) {
  const c = view.cam.position; sim.units.forEach((u, i) => { const t = tags[i], on = u.count > 0 && u.act !== 'gone', x = u.cx ?? u.x, z = u.cz ?? u.z, p = on && view.project(x, height(x, z) + (u.type === 'horse' ? 4.6 : 3.6) + view.eye.dist * .012, z); if (!on || !p.ok) { t.style.display = 'none'; return; } if (u.sq && u.sq.units.find(q => q.sq === u.sq && q.count) !== u) { t.style.display = 'none'; return; } t.style.display = ''; t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
    // smoke hides the enemy from the general's eye as well
    if (u.side !== side) { u.seen = (u.seen ?? 1) + ((sim.throughSmoke(c.x, c.z, x, z) * (c.y < 40 ? 1 : .4) > .8 ? .12 : 1) - (u.seen ?? 1)) * min(1, dt * 2); t.style.opacity = u.seen; }
    if (dirtyUI > .19) { t.firstChild.textContent = (n => u.side === side ? n : '~' + max(10, round(n / 20) * 20))(u.sq ? u.sq.units.reduce((s, q) => s + (q.sq === u.sq ? q.count : 0), 0) : u.count); t.children[1].firstChild.style.width = u.morale + '%'; t.classList.toggle('sel', sel.has(u)); t.classList.toggle('run', u.act === 'rout'); const m = target.get(u); t.classList.toggle('aim', !!m); t.classList.toggle('hot', !!m?.charge); } // what the last few seconds cost
    if (u.lost > (u.told ??= 0)) { u.fresh = (u.freshT > 0 ? u.fresh : 0) + u.lost - u.told; u.told = u.lost; u.freshT = 4; t.children[2].textContent = `${u.fresh} down`; t.children[2].className = 'on'; } else if (u.freshT > 0 && (u.freshT -= dt) <= 0) t.children[2].className = '';
    if (u.say > 0 && (u.say -= dt) <= 0) t.lastChild.className = ''; });
}
// Drummers beat the march from their unit's place in the line; one corps of drums for each battalion on the move.
let field = null, drumT = 0; const tunes = new ScreenMusic(.4), LOOKS = { navarre: MARCH[0][0], dutch: MARCH[1][0] }, corps = u => LOOKS[u.look.replace(/G$/, '')];
function drums(real) {
  if (!field || (drumT -= real) > 0) return; drumT = .2; const L = [], seen = new Set();
  if (playing) for (const u of sim.units) { const t = u.count && corps(u), id = u.side + u.look.replace(/G$/, '') + (u.id / 6 | 0); if (t && u.act === 'move' && u.speed > .2 && !seen.has(id)) { seen.add(id); L.push({ id, x: u.cx, z: u.cz, tune: t }); } }
  field.update(L, view, !speed);
}
let target = new Map(); // enemies our units have been sent against
function word(e) { const w = WORDS[tongue(e.unit)][e.cmd]; if (!w) return; const t = tags[e.unit.id].lastChild; if (hypot(e.unit.x - view.eye.x, e.unit.z - view.eye.z) < 260) { t.textContent = w.say; t.title = w.means; t.className = 'on'; e.unit.say = 2.6; } const n = e.unit.words = (e.unit.words || 0) + 1; if (e.cmd === 'fire' || n < 4 || Math.random() < .55) sound.voice(e.unit, e.cmd, view, sim.stress(e.unit)); if (e.cmd === 'march' && !corps(e.unit)) sound.drum(e.x, e.z, view, 'march', speed || 1); }

// Two sources of smoke: the priming at the lock, by the firer's right cheek, then the charge at the muzzle of his own piece.
// Both places follow from how the present and kneeling postures hold a musket of 1.12 m from lock to muzzle, and from the man's
// own height, lean and turn (the same sums as placeMan in render.js).
function firer(e) {
  const f = k => { const v = sim.seed[e.i] * k; return v - floor(v) - .5; }, s = 1 + (sim.seed[e.i] - .5) * .12, h = e.h + f(97.1) * .16, g = height(e.x, e.z), low = e.low ? .4 : 0;
  return { h: h + .02, at: (x, y, z) => { y = (y - low) * s; x = x * s + y * f(61.7) * .045; z = z * s + y * f(83.3) * .05; return [e.x + cos(h) * x + sin(h) * z, g + y, e.z - sin(h) * x + cos(h) * z]; } };
}
function pan(e, m) { const p = m.at(-.13, 1.45, .42); view.puff(...p, m.h - PI / 2, sim.t, 2, e.gun.pan); view.puff(...p, m.h - PI / 2, sim.t, 3); }
function events() {
  const c = view.cam.position; let shots = []; for (const e of sim.events) {
    if (e.k === 'shot') { const m = firer(e); pan(e, m); view.shot(...m.at(-.078, 1.42, 1.53), m.h, sim.t + e.lag, e.gun.muzzle, e.gun.jet); shots.push(e); }
    else if (e.k === 'misfire') { if (e.pan) pan(e, firer(e)); sound.misfire(e, view, speed); } else if (e.k === 'cry') sound.amb?.cries?.hit(e); else if (e.k === 'steel') { if (!sound.amb?.fight?.ready && hypot(e.x - c.x, e.z - c.z) < 90) sound.at(sound.steel?.[Math.random() * 3 | 0], e.x, e.z, view, { gain: .22, rate: .8 + Math.random() * .5 }); } else if (e.k === 'word') word(e); else if (e.k === 'drum') sound.drum(e.x, e.z, view, 'charge', speed); else if (e.k === 'over') finish();
  } sim.events.length = 0;
  sound.volley(shots, view, speed);
}
function finish() {
  const w = sim.over.winner, S = s => sim.units.filter(u => u.side === s), dead = s => S(s).reduce((a, u) => a + u.lost, 0), n = s => S(s).reduce((a, u) => a + u.n0, 0); $('#end').hidden = false; tunes.play(w === side ? 'won' : 'lost'); $('#end h2').textContent = w === side ? 'The field is yours' : w < 0 ? 'Both lines are broken' : 'Your line is broken'; $('#endt').textContent = `It took ${floor(sim.t / 60)} minutes. Killed and wounded: ${dead(side)} of your ${n(side)}, ${dead(1 - side)} of their ${n(1 - side)}.`;
  $('#endu').replaceChildren(...mine().slice(0, 12).map(u => { const r = document.createElement('tr'); for (const v of [u.short, `${u.lost} of ${u.n0}`, u.kills]) el('td', '', r).textContent = v; return r; }));
}

// ---------- loop ----------
function moveCamera(dt) {
  const g = view.goal, k = (keys.has('shift') ? 2 : 1) * dt * max(7, g.dist * .75); let f = (keys.has('w') || keys.has('arrowup')) - (keys.has('s') || keys.has('arrowdown')), r = (keys.has('d') || keys.has('arrowright')) - (keys.has('a') && !keys.has('control') || keys.has('arrowleft')); const E = 3;
  if (document.fullscreenElement && mouse.in && !drag) { if (mouse.x < E) r--; if (mouse.x > innerWidth - E) r++; if (mouse.y < E) f++; if (mouse.y > innerHeight - E) f--; }
  if (f || r) follow = null; g.x += (sin(g.yaw) * f - cos(g.yaw) * r) * k; g.z += (cos(g.yaw) * f + sin(g.yaw) * r) * k; g.yaw += ((keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0)) * dt * 1.4; if (keys.has('r')) g.tilt += dt * .5; if (keys.has('t')) g.tilt -= dt * .5;
}
let before = 0, owed = 0, simMs = 0, drawMs = 0; const TICK = 1 / 30, ticks = { n: 0 };
function tick(real, dt) {
  // The battle advances in fixed ticks however fast the picture is drawn; the drawing glides between the last two ticks.
  const t0 = performance.now();
  if (playing && speed) { owed = min(owed + min(real, .1) * speed, .4 * Math.max(1, speed / 2)); let n = 0; while (owed >= TICK) { view.remember(sim); sim.step(TICK); owed -= TICK; n++; } if (n) { events(); ticks.n += n; } view.alpha = owed / TICK; } else if (!playing) { view.goal.yaw = 2.35 + .12 * sin(view.clock = (view.clock || 0) + real * .05); }
  const t1 = performance.now(); if (playing) { moveCamera(real); hoverNow(real); marks(); } view.frame(sim, dt, min(real, .1)); if (playing) { panels(real); labels(real); } sound.frame(sim, view, playing ? speed : 0); drums(real);
  simMs += (t1 - t0 - simMs) * .05; drawMs += (performance.now() - t1 - drawMs) * .05;
}
function loop(now) {
  requestAnimationFrame(loop); const real = min(.25, (now - before) / 1000 || .016); before = now; if (document.hidden) return; fps += (1 / max(real, .004) - fps) * .04; tick(real, real);
  // step the graphics down, never the battle, when the laptop cannot keep up
  if (auto && playing) { slow = fps < 27 ? slow + real : 0; if (slow > 5 && view.qName === 'low' && view.scale > .55) { view.scale = max(.55, view.scale - .15); view.setQuality('low'); slow = 2; }
    if (slow > 5 && view.qName !== 'low') { const n = view.qName === 'high' ? 'medium' : 'low'; view.setQuality(n); $('#quality').value = n; slow = 0; say('Graphics set to ' + n + ' to keep the frame rate up.'); } }
}
function notes() {
  const G = { good: 'Stated for about 1690', fair: 'Nearby date or worked out', guess: 'Our estimate' }; const fmt = f => f.v === true ? 'Yes' : f.unit === '' && f.v < 1 ? round(f.v * 100) + '%' : `${f.v} ${f.unit}`;
  $('#facts').replaceChildren(...Object.values(FACTS).map(f => { const r = document.createElement('tr'); for (const v of [f.label, fmt(f), f.src]) el('td', '', r).textContent = v; const b = el('span', 'c ' + f.confidence); b.textContent = G[f.confidence]; r.lastChild.prepend(b); return r; }));
  $('#words').replaceChildren(...Object.entries(WORDS).flatMap(([t, W]) => Object.values(W).map(w => { const r = document.createElement('tr'); for (const v of [w.say, `${w.means} (${t})`, w.src]) el('td', '', r).textContent = v; return r; })));
}
async function boot() {
  instant = !!store.get('instant'); $('#load').textContent = 'Raising the regiments';
  await new Promise(r => setTimeout(r, 30));
  try { await loadMen(); view = new View(cv); } catch (e) { $('#title').hidden = true; $('#load').textContent = 'This browser could not start 3D graphics (WebGL 2). Try a current Chrome, Edge, Firefox or Safari on a computer. ' + e.message; return; }
  const q = store.get('quality'); auto = !q; view.setQuality(QUALITY[q] ? q : 'medium'); sim = new Sim(); view.begin(sim); Object.assign(view.goal, { x: -46, z: -121, yaw: 2.35, dist: 9, tilt: -.06 }); Object.assign(view.eye, view.goal);
  notes(); bind(); modeText(); $('#load').hidden = true; $('#start').hidden = false; $('#enter').disabled = false; $('#enter').textContent = 'Enter'; if (demo || window.STOP) $('#title').hidden = true; navigator.gpu?.requestAdapter().then(a => { $('#gpu').textContent = a ? 'WebGPU is available in this page.' : 'WebGPU is not available in this page.'; }).catch(() => {}); if (!navigator.gpu) $('#gpu').textContent = 'WebGPU is not available in this page.';
  window.game = { get sim() { return sim; }, view, tick, start, setSpeed, get sel() { return sel; }, command, ORDERS, lineUp, place, sound, events, Commander, set side(v) { side = v; }, set instant(v) { instant = v; modeText(); } };
  if (!window.STOP) requestAnimationFrame(loop);
}
boot();
