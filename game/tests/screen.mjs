// Plays with mouse and keys as a player would, and checks what follows.   npm run test:screen
import assert from 'node:assert/strict';
import { COURIERS } from '../js/content/rules.js';
import { openGame } from './browser.mjs';

const { page, errors, tick, look, close } = await openGame();
const done = what => console.log('ok  ' + what);
const pressed = () => look(() => [...document.querySelectorAll('#orders button')].filter(b => b.getAttribute('aria-disabled') !== 'true' && !b.hidden).map(b => b.dataset.o)); // prettier-ignore
const on = (sel, i = 0) => look(([s, i]) => { const r = document.querySelectorAll(s)[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [sel, i]); // prettier-ignore
const ours = i => look(i => { const u = game.desk.mine()[i]; return { act: u.act, target: u.target?.short, pace: u.pace, mode: u.mode, x: u.dest?.x, z: u.dest?.z }; }, i); // prettier-ignore
const words = () => look(() => [...document.querySelectorAll('.tag em.on')].map(e => e.textContent));
const pause = ms => page.waitForTimeout(ms);

await page.click('#go');
await tick(0.1, 2);
assert.equal(await look(() => game.sim.N), 1980);
assert.equal(await look(() => document.querySelectorAll('.card').length), 7);
done('a battle starts, with a card for the general and each unit');

// the general is a unit like any other
await page.keyboard.press('g');
await tick();
assert.deepEqual(await pressed(), ['halt']);
await look(() => Object.assign(game.view.goal, { x: 0, z: -140, dist: 180, tilt: 0.1 }));
await tick(1, 4);
await page.mouse.click(500, 420, { button: 'right' });
assert.ok(await look(() => game.desk.general.dest && !game.sim.couriers.length && !game.desk.general.queue.length));
await tick();
done('the general rides at once where he is sent, without a courier');
await page.keyboard.press('x');
assert.ok(await look(() => !game.desk.general.dest));
done('and halts');

// a box over everything leaves the general out
await page.mouse.move(5, 70);
await page.mouse.down();
await page.mouse.move(1270, 470, { steps: 4 });
await page.mouse.up();
await tick();
assert.ok(await look(() => game.desk.sel.size > 1 && !game.desk.sel.has(game.desk.general)));
done('a box picks the troops and not the general');

if (COURIERS) {
  // orders by courier: the aide answers, a rider leaves, the unit answers when he arrives
  await page.keyboard.press('3');
  await page.keyboard.press('v');
  await tick();
  assert.ok(await look(() => document.querySelector('.tag.person em.on')));
  await look(() => game.setSpeed(4));
  await tick(0.1, 12);
  assert.ok((await look(() => document.querySelector('.tag.ride b').textContent)).startsWith('fire by volley'));
  await page.click('.tag.own .chip:not([hidden])');
  assert.ok(await look(() => game.camera.on === game.sim.couriers[0]));
  done('a courier shows his order, and a click follows him');
  await look(() => { const s = game.sim; while (s.couriers.some(c => c.out)) s.step(1 / 30); game.setSpeed(1); }); // prettier-ignore
  await tick(0.1, 3);
  assert.equal((await ours(2)).mode, 'volley');
  assert.ok((await words()).length >= 1);
  done('the unit obeys and answers when he arrives');

  await page.click('#mode');
} else {
  await page.keyboard.press('3');
  await tick();
  await page.keyboard.press('v');
  await tick(0.1, 2);
  assert.equal((await ours(2)).mode, 'volley');
  assert.ok((await words()).length >= 1);
  assert.ok(await look(() => !game.sim.couriers.length && !document.querySelector('.tag.ride')));
  assert.ok(await look(() => !/courier/i.test(document.querySelector('#hud').innerText)));
  done('a unit obeys and answers at once, and no courier shows');
}

// instant orders, and the mouse on the enemy
await look(() => Object.assign(game.view.goal, { x: 0, z: 0, yaw: 0, dist: 300, tilt: 0.1 }) && Object.assign(game.view.eye, game.view.goal)); // prettier-ignore
await tick();
const enemy = await on('.tag.foe', 1),
  field = [enemy[0], enemy[1] + 22];
await page.keyboard.press('5');
await page.mouse.click(...enemy, { button: 'right' });
assert.equal((await ours(4)).act, 'charge');
await page.keyboard.press('1');
await page.mouse.click(...enemy, { button: 'right' });
assert.equal((await ours(0)).act, 'attack');
await pause(450);
await page.mouse.click(...enemy, { button: 'right', clickCount: 2, delay: 15 });
assert.equal((await ours(0)).act, 'charge');
done('right-click on an enemy: horse charges, musketeers close to fire, twice sends them in');
await pause(450);
await page.keyboard.press('4');
await page.mouse.click(...field.map((v, i) => v + (i ? 60 : 0)), { button: 'right' });
assert.deepEqual([(await ours(3)).act, (await ours(3)).pace], ['move', 'walk']);
await page.mouse.click(...field.map((v, i) => v + (i ? 60 : 0)), { button: 'right' });
assert.equal((await ours(3)).pace, 'quick');
done('right-click on the ground marches, twice marches faster');

// the horse can be told to go for an enemy pointed out
await page.keyboard.press('6');
await page.keyboard.press('x');
await page.mouse.move(640, 480);
await tick(0.1, 2);
await page.keyboard.press('c');
assert.equal(await look(() => game.desk.aiming), 'charge');
await page.keyboard.press('Escape');
assert.equal(await look(() => game.desk.aiming), null);
done('C asks for an enemy, Escape calls it off');

// tooltips
await page.hover('#orders [data-o=volley]');
await pause(450);
await page.screenshot({ path: '/tmp/tip.png' });
assert.match(await look(() => document.querySelector('#tip').textContent), /^VolleyV.*Tirez/);
done('orders explain themselves');

// the enemy leaves the field: the end, and back to the menu
await look(() => {
  const s = game.sim;
  for (const u of s.units) if (u.side) for (let i = u.from; i < u.from + u.n0; i++) s.st[i] = 6; // gone
  for (let k = 0; k < 240; k++) s.step(1 / 30);
});
await tick(0.1, 3);
assert.ok(await look(() => !document.querySelector('#end').hidden && game.sim.over));
await page.screenshot({ path: '/tmp/end.png' });
await page.click('#again');
await tick();
assert.ok(await look(() => !document.querySelector('#menu').hidden && !game.playing));
done('the battle ends and the menu comes back');

assert.deepEqual(errors, []);
done('no errors');
await close();
