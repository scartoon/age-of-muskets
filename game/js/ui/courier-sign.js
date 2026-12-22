// The courier sign: a mounted rider with a cocked hat, one solid shape so that it still reads at 16 px. Drawn for this game.
// courier(state, size) -> SVG text.   states: 'ready' beside the general   'wait' order being written   'way' riding out   'back' riding home   'lost' shot down, the horse runs on alone
const RIDER = {
  horse:
    'M12 34C8 33 5 35 1 40c4-1 6-1 8 0 1 0 2-1 3-2v3c-3 4-6 6-10 9l-1 6h3.500l1-3.500c5-2 9-5 12-9 7 1.200 13 1.200 19 0 3 3 7 4.500 12 4l3 4 3.200-1-3-6.500c-4-.5-7-2-9-4.500l1-1c4 2 9 2.500 14 1.500l2.500 3.500 3-1.500-3.500-5.500c-5 .5-9-.5-12.500-3 3-3 4-7 6-10l5 2.500 3-2.500-5-9.500-.5-4-3 3c-6 1-9 6-13 11-6 4-14 5-22 4-3-.5-5-.5-6 1.500zM14 43c2 5 6 7 11 9l-1 6h3.500L29 50.500c-4-2-7-4.500-8-8z',
  man: 'M28 31c-1-6 0-12 3-16l5-.5c3 3 4 6 3.500 9l6 1.500-1 2.800-8.500-1.300-1 4c3 1 5 3 5.500 5.500l-6 2zM28 17c-5 1-9 4-13 9 5-1 9 0 13 2zM32 11a3.600 3.600 0 0 0 7.200 0zM26 5.500c1.500 2 3 2.600 5.500 2.300 1.500-2.600 6.500-2.800 8.500 0 2 .1 3.500-.7 4.500-2.300 .8 3.200-1.500 6-5 6.200h-8c-3.500-.2-6-2.700-5.500-6.200z',
};
export const courierNames = {
  ready: 'Courier ready',
  wait: 'Courier waiting to leave',
  way: 'Courier on the way',
  back: 'Courier riding back',
  lost: 'Courier lost',
};
export function courier(state, size = 20) {
  const line = state === 'wait' || state === 'back',
    p = d =>
      `<path d="${d}" ${line ? `fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="${Math.max(2, 46 / size)}" stroke-linejoin="round"` : 'fill="currentColor"'}/>`;
  return `<svg class="courier ${state}" role="img" aria-label="${courierNames[state]}" width="${size}" height="${size * 0.92}" viewBox="-2 1 66 60"><g${state === 'back' ? ' transform="matrix(-1 0 0 1 62 0)"' : ''}>${p(RIDER.horse)}${state === 'lost' ? '' : p(RIDER.man)}</g>${state === 'lost' ? '<path d="M14 8 50 54M50 8 14 54" stroke="#a8321f" stroke-width="6.500" stroke-linecap="round"/>' : ''}</svg>`;
}
