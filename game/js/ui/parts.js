// Parts that plug into the screen without changing it: classes made with the game (see js/main.js). All methods are optional:
//   begin()          a new battle
//   refresh()        five times a second: figures and words
//   frame(real)      every picture
//   leave()          the battle has ended, or the player leaves it
//   on = { kind(event) }     what to do when something happens in the battle (js/events.js)
// Add a part by importing it here. It is then found as game.parts[name].
import { FightingMusic } from '../sound/battle-music.js';

export const UI_PARTS = { music: FightingMusic };
