// 01 Squash and stretch: Paul's ball with an amount slider, material presets and a volume check.
// The rubber ball is Paul's CSS animation (css/pages/01.css). The bowling ball and water balloon
// move as they do in 3D (Paul: the bowling ball shouldn't bounce as high; the water balloon should
// wobble): drawn frame by frame from the motion both views share (js/core/bounce.js) and played
// with the Web Animations API, so the timeline scrubs them like the CSS ball.
import '../core/toggles.js';
import { MOTION, bounce, progress } from '../core/bounce.js';
import { setSlider } from '../core/sliders.js';
import { bindTimeline } from '../core/timeline.js';
import { bindView } from '../three/view.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), amount = $('amount'), note = $('materialNote');
const materials = [...$('materials').querySelectorAll('button')];
let view3d = null;   // the 3D view while it's showing (01-squash-3d.js)
let frames = 25;     // the 2D bounce's length; the 3D view has its own for each material
let look = 'rubber'; // the material the 2D ball moves as

const cssAnims = () => stage.getAnimations({ subtree: true });
const tl = bindTimeline({
  track: $('track'), head: $('head'), tc: $('tc'), play: $('play'),
  getAnims: () => view3d ? [view3d.clock] : cssAnims(), frames
});

// The bounce runs down-and-up (alternate), so one cycle is two durations.
// 0.5 s each way = 25 frames at 25 fps. Keys: contact (frame 0) and the top of the bounce.
// The bowling ball and water balloon have the 3D view's frame counts instead.
function setDuration(seconds) {
  stage.style.setProperty('--dur', seconds + 's');
  frames = look === 'rubber' ? Math.round(seconds * 2 * 25) : MOTION[look].frames;
  showTimeline();
}

// ----- Bowling ball and water balloon in 2D -----
// Paul's scene is 800 x 480 units: the ball is 160 across, the floor is at 408, and 1 unit is
// 1/4.8 cqh. Each frame (sampled twice per frame) gives the ball's height and shape: it widens
// by 1 / sqrt(sy), as the 3D ball does, so the two views match. The shadow narrows and fades as
// the ball rises, as Paul's does; the volume circle follows the ball but never dips below the floor.
const parts = { ball: stage.querySelector('.ball'), shadow: stage.querySelector('.shadow'), ghost: stage.querySelector('.ghost') };
let drawn = [];
const cq = units => (units / 4.8).toFixed(3) + 'cqh';
function drawBounce() {
  const n = MOTION[look].frames, steps = n * 2;
  const amt = stage.dataset.squash === 'off' ? 0 : amount.value / 100;
  const ball = [], shadow = [], ghost = [];
  for (let i = 0; i <= steps; i++) {
    const { sy, bottom } = bounce(progress(i / steps), amt, look);
    const sx = 1 / Math.sqrt(sy), lift = bottom * 160, centre = 408 - lift - 80 * sy, high = Math.min(1, lift / 248);
    ball.push({ top: cq(centre - 80), transform: `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` });
    shadow.push({ transform: `scaleX(${(sx * (1 - .8 * high)).toFixed(4)})`, opacity: (.8 - .6 * high).toFixed(3) });
    ghost.push({ top: cq(Math.min(centre - 80, 248)) });
  }
  const timing = { duration: n * 40, iterations: Infinity };
  return [parts.ball.animate(ball, timing), parts.shadow.animate(shadow, timing), parts.ghost.animate(ghost, timing)];
}
// Change what the 2D ball moves as (or redraw it), keeping its point in the bounce and its play state
function setLook2d(next) {
  const a = cssAnims()[0], old = frames * 40;
  const at = a ? ((a.currentTime % old) + old) % old / old : 0, running = a ? a.playState === 'running' : true;
  drawn.forEach(d => d.cancel()); drawn = [];
  look = next;
  stage.dataset.look = next;
  if (next !== 'rubber') drawn = drawBounce();
  return { at, running };
}
function resume({ at, running }) {
  const ms = at * frames * 40;
  cssAnims().forEach(a => { a.currentTime = ms; running ? a.play() : a.pause(); });
}
// The timeline shows the bounce of the view on screen
function showTimeline() {
  const n = view3d ? view3d.frames : frames;
  tl.setFrames(n);
  tl.setKeys([0, n / 2]);
}

const pressed = () => materials.find(b => b.getAttribute('aria-pressed') === 'true');
function showNote() {
  const b = pressed();
  if (b) note.textContent = `${b.textContent}: ${b.dataset.amount}% squash, ${view3d ? view3d.frames : frames} frames.`;
}

materials.forEach(b => b.addEventListener('click', () => {
  materials.forEach(x => x.setAttribute('aria-pressed', x === b));
  setSlider(amount, b.dataset.amount);
  view3d?.setLook(b.dataset.look);
  const place = setLook2d(b.dataset.look);
  setDuration(+b.dataset.dur);
  resume(place);
  showNote();
}));
// The amount and Off / On change the drawn bounce too
amount.addEventListener('input', () => { if (look !== 'rubber') resume(setLook2d(look)); });
stage.addEventListener('statechange', e => { if (e.detail.attr === 'squash' && look !== 'rubber') resume(setLook2d(look)); });

// Moving the slider by hand leaves the presets (the 3D ball keeps its surface)
amount.addEventListener('input', e => {
  if (!e.isTrusted) return;
  materials.forEach(x => x.setAttribute('aria-pressed', 'false'));
  note.textContent = `Your own: ${amount.value}% squash.`;
});

setDuration(0.5);

// ----- 2D / 3D: the timeline follows the clock of the view on screen -----
// The 2D ball is a CSS animation, and hiding the 2D stage throws it away, so its place and
// play state are noted just before the switch (a capture listener runs before toggles.js).
let before2d = null;
document.querySelector('.seg[data-attr="view"]').addEventListener('click', () => {
  if (view3d) return;
  const a = cssAnims()[0];
  before2d = a ? { t: a.currentTime, running: a.playState === 'running' } : null;
}, true);

bindView(() => import('./01-squash-3d.js'), {
  onSwitch(is3d, v) {
    if (is3d) {
      view3d = v;
      // The 3D ball keeps the material it last had (moving the slider by hand leaves it as it was)
      if (pressed()) v.setLook(pressed().dataset.look);
      // The same point in the bounce: the two views' loops can differ in length
      if (before2d) {
        v.clock.currentTime = (before2d.t % (frames * 40)) / frames * v.frames;
        before2d.running ? v.clock.play() : v.clock.pause();
      }
    } else {
      view3d = null;
      if (!v) return;
      // The 2D ball starts again from scratch: put it at the 3D ball's point in the bounce, and play state
      const t = (v.clock.currentTime % (v.frames * 40)) / v.frames * frames, running = v.clock.playState === 'running';
      v.clock.pause();
      cssAnims().forEach(a => { a.currentTime = t; running ? a.play() : a.pause(); });
    }
    showTimeline();
    showNote();
  }
});
