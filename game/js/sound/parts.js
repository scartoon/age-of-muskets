// Parts that plug into the sound without changing it: classes made with the Sound object once the player has started a battle
// (browsers allow no sound before a click). All methods are optional:
//   frame(sim, view, speed, real)    every picture. speed 0: paused
//   on = { kind(event, ctx) }        what to do when something happens in the battle (js/events.js). ctx: { sim, view, speed, sound }
// Add a part by importing it here. It is then found as sound.parts[name].
export const SOUND_PARTS = {};
