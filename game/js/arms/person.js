// A general with aides and couriers. Not an arm: see makeGeneral in js/sim/unit.js.
export const PERSON = {
  label: 'General',
  picture: 'capt', // its card: an engraving in img/
  person: true,
  mounted: true,
  steadies: 75, // men within this many metres are steadier. Our estimate
  atHand: 28, // units this near hear an order without a courier
  couriers: 6,
  pace: 6, // metres a second
  handover: 2.5, // seconds a courier takes to salute and give his order. Our estimate
};
