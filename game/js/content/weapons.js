// Muskets. Cannon and other weapons go here too.
import { F } from './facts.js';

// Smoke is worked out from the powder burnt, never set by hand: grams burnt x share that turns to smoke x share that gets out
// of the barrel x light blocked per gram = square metres of light blocked. The troops' sight and the drawn puffs use the same figure.
// A new weapon or calibre only needs its ball, charge and priming here.
const gun = (name, ball, flint, charge = ball * F.chargeShare, priming = F.priming_g) => ({
  name,
  ball,
  flint,
  charge,
  priming,
  muzzle: charge * F.solids * F.airborne * F.extinction,
  pan: priming * F.solids * F.extinction,
  jet: F.jet * (charge / 11.5) ** 0.25,
});
export const GUNS = {
  french: [gun('matchlock musket', F.ballFrench, 0), gun('fusil', F.ballFrench, 1)],
  allied: [gun('matchlock musket', F.ballAllied, 0), gun('flintlock musket', F.ballAllied, 1)],
};
