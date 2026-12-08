// How each material's ball bounces on 01 Squash and stretch, shared by the 2D and 3D views.
// (The 2D rubber ball is Paul's own CSS animation in css/pages/01.css; the bowling ball and water
// balloon are drawn from this in both views.)
//
// One bounce runs up then down. p is the progress through half of it: 0 = the flattest moment on
// the floor, 1 = the top. It only squashes while it touches the floor: its lowest point stays down
// for a short contact, it is flattest in the middle of it and leaves round. In the air it
// stretches with its speed.
//   rubber   the 2D ball's eased bounce (Paul: "the motion is good")
//   bowling  gravity: it speeds up into the floor and hits hard; a very short contact, a lower,
//            quicker bounce
//   water    gravity, a long contact as it spreads out, and a wobble that carries on in the air
import { evaluate } from './bezier.js';

const EASE = [.25, .1, .25, 1];
const ease = t => evaluate(EASE, Math.min(1, Math.max(0, t)));   // CSS "ease", as in the 2D keyframes
const smoothstep = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// How high the rubber ball's lowest point rises, in ball diameters: Paul's 2D ball rises 248 px and is 160 px across
export const RISE = 248 / 160;

// How each material moves. frames: one whole bounce. rise: how high, against the rubber ball.
// contact: frames on the floor either side of the flattest moment, at 100% (it shortens with the
// amount, so a ball with no squash just touches). wobble: how far the water balloon keeps
// changing shape in the air.
export const MOTION = {
  rubber:  { frames: 25, rise: 1,   curve: 'ease',    contact: 1.5, wobble: 0 },
  bowling: { frames: 18, rise: .45, curve: 'gravity', contact: 1,   wobble: 0 },
  water:   { frames: 34, rise: .7,  curve: 'gravity', contact: 4,   wobble: .08 }
};
const STRETCH = .15;                 // the most it stretches at speed, at 100% (the 2D ball's 1.15)

// Height in the air, q = 0 leaving the floor .. 1 at the top, and speed there (1 = fastest)
const CURVES = {
  ease:    { h: q => ease(q), v: q => (ease(q + .01) - ease(q - .01)) / .02 / 2.29 },   // 2.29: ease's steepest slope (measured)
  gravity: { h: q => 1 - (1 - q) * (1 - q), v: q => 1 - q }   // fast off the floor, hangs at the top
};

// The ball at progress p (0..1) and amount (0 .. 1.5), for one material: sy, how tall it is
// against round (the other directions are widened to keep its volume or area), and bottom, how
// high its lowest point is, in ball diameters.
export function bounce(p, amount, look = 'rubber') {
  const m = MOTION[look] || MOTION.rubber;
  const c = m.contact * Math.min(1, amount) / (m.frames / 2);   // contact, as a share of the half bounce
  if (p < c) {
    // On the floor: flattest at p = 0, back to round as it leaves at p = c
    return { sy: 1 - .5 * amount * Math.cos(Math.PI / 2 * p / c), bottom: 0 };
  }
  // In the air: stretched by its speed (building up just after it leaves), plus the water wobble
  const q = (p - c) / (1 - c), curve = CURVES[m.curve];
  const v = Math.max(0, Math.min(1, curve.v(Math.min(q, .99))));
  let sy = 1 + STRETCH * amount * v * smoothstep(q, 0, .15);
  // 1¾ wobbles on the way up, so at the top it is still wider than it is tall
  sy *= 1 + m.wobble * amount * Math.exp(-q * .5) * Math.sin(q * Math.PI * 3.5);
  return { sy, bottom: RISE * m.rise * curve.h(q) };
}

// Progress through the half bounce at time t (0..1 through the whole loop, up then down)
export const progress = t => t < .5 ? t * 2 : 2 - t * 2;
