// What each command does, shown when the pointer rests on it or it has the keyboard's focus.
// name and text may depend on the side: the French roll their fire by ranks, the Allies by platoons.
export const TIPS = {
  hold: ['Hold fire', () => 'The men stay loaded and wait. Badly frightened men may fire without the order.'],
  volley: ['Volley', () => 'The front three ranks fire all at once, then the whole unit reloads, which takes about a minute. One hard blow, best saved for close range, but the unit is nearly helpless while it loads. Ranks further back cannot fire over the men in front. It fires again each time almost every man is ready.'],
  roll: ['Rolling fire', side => side ? 'Six platoons along the line fire in turn, so there are always some men loaded and the enemy gets no rest. Each burst is smaller than a volley. This was the Dutch way.' : 'One rank fires at a time. The ranks in front kneel, the rear rank fires over them and reloads, then the next one stands and fires. Nobody changes places, and there are always some men loaded and the enemy gets no rest. Each burst is smaller than a volley. This was the French way.'],
  charge: ['Charge', () => 'Close in and fight hand to hand. Double right-click an enemy, or point at it and press C. Cavalry and pikemen charge on a single right-click. Musketeers fix bayonets first and cannot fire after that. Works best on men who are shaken or have just fired.'],
  bayonet: ['Fix or remove bayonets', () => 'These are plug bayonets: the handle goes into the barrel, so the men cannot fire while they are fixed. Fixing takes about 6 seconds, taking them out about 10.'],
  square: ['Square', () => 'The battalion forms a hollow square with a front on every side, so cavalry will not charge into it. It takes over half a minute, and cavalry that catch it halfway will break it. It cannot march. Press again to go back into line.'],
  halt: ['Halt', () => 'Stop where you are and straighten the line. Calls off a march or a charge.'],
  back: ['Fall back', () => 'Turn and march 90 metres to the rear at a quick step. Leaving a hand-to-hand fight this way costs a lot of courage.'],
  r30: ['Open fire at 30 metres', () => 'Wait until they are very close. The most hits, but you take their fire first and have no time for a second volley.'],
  r60: ['Open fire at 60 metres', () => 'A middle course, about as far as aimed fire was thought to be worth it.'],
  r100: ['Open fire at 100 metres', () => 'More time to reload before they reach you, but few balls hit at this distance and the smoke hides them sooner.'],
  gen: ['Move the general', () => 'Click here, then on the ground. Couriers set out from the general, so orders arrive sooner when he is close to the units.'],
};
const WHY = { fire: 'Select musketeers to use this.', square: 'Select foot soldiers to use this.', any: 'Select a unit first.' };

export function startTips(box, area, side) {
  const all = [...area.querySelectorAll('button')], keyOf = b => b.dataset.o || (b.dataset.r ? 'r' + b.dataset.r : b.id); let shown = null, timer = 0;
  const hide = () => { clearTimeout(timer); shown = null; box.hidden = true; };
  const show = b => {
    const k = keyOf(b), t = TIPS[k]; if (!t) return; box.replaceChildren(); const add = (tag, s) => { const e = document.createElement(tag); e.textContent = s; box.append(e); }; add('b', t[0]); add('p', t[1](side()));
    if (b.disabled) add('i', area.classList.contains('none') ? WHY.any : k === 'square' ? WHY.square : WHY.fire);
    box.hidden = false; const r = b.getBoundingClientRect(), w = box.offsetWidth; box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; box.style.top = Math.max(8, r.top - box.offsetHeight - 8) + 'px';
  };
  const want = (b, wait) => { if (b === shown) return; const open = !box.hidden; hide(); if (!b) return; shown = b; timer = setTimeout(() => show(b), open ? 0 : wait); };
  // Greyed-out buttons get no pointer events of their own, so look the button up by its place.
  area.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') want(all.find(b => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) || null, 350); });
  area.addEventListener('pointerleave', hide); area.addEventListener('pointerdown', hide); area.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) want(e.target.closest('button'), 0); }); area.addEventListener('focusout', hide);
  addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
}
