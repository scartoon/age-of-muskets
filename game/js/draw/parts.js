// Parts that plug into the picture without changing it: classes made with the view. All methods are optional:
//   begin(sim)              a new battle
//   quality(q)              the graphics level has changed (quality.js)
//   frame(sim, real, dt)    before each picture. real: seconds passed; dt: the same
//   on = { kind(event) }    what to do when something happens in the battle (js/events.js)
// Add a part by importing it here. It is then found as view.parts[name].
import { ImpactView } from '../impact/view.js';

export const DRAW_PARTS = { impacts: ImpactView };
