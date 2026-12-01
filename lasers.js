import { artists } from './content.js';

const canvas = document.querySelector('#room-lasers');
const context = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const between = (min, max) => min + Math.random() * (max - min);

const cueSpacing = 5.2;
const cueLength = 20.8;
const cueFade = 4.4;
const cycle = artists.length * cueSpacing;

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Each fixed fixture has an independent sweep and a staggered, soft-edged cue.
const fixtures = artists.map(({ color }, index) => ({
  color,
  fromRight: index % 2 !== 0,
  height: .12 + index * .125,
  phase: between(0, Math.PI * 2),
  rate: between(.12, .29),
  travel: between(.15, .43),
  fanRate: between(.135, .355),
  spread: between(.041, .11),
}));

const particles = Array.from({ length: 12 }, (_, index) => ({
  x: between(.05, .95), y: between(.03, .97), depth: between(.22, 1),
  phase: between(0, Math.PI * 2), color: fixtures[index % fixtures.length].color,
}));

if (context) {
  let width, height, extent, frame;
  let previous = -Infinity;

  function draw(seconds, still = false) {
    context.clearRect(0, 0, width, height);
    fixtures.forEach((fixture, index) => {
      const { fromRight, phase, rate, spread, travel, fanRate, color } = fixture;
      const cueTime = ((seconds + cueSpacing * 2 - index * cueSpacing) % cycle + cycle) % cycle;
      const envelope = ease(cueTime / cueFade) * ease((cueLength - cueTime) / cueFade);
      if (envelope === 0) return;

      const drift = Math.sin(seconds * rate + phase);
      const x = fromRight ? width : 0;
      const y = fixture.height * height;
      const toward = fromRight ? Math.PI : 0;
      const tilt = (index % 3 - 1) * .34 + drift * travel;
      const fan = still ? 0 : (Math.sin(seconds * fanRate + phase * 2) + 1) / 2;
      const intensity = (still ? .18 : .28 + .11 * Math.sin(seconds * rate + phase)) * envelope;
      const opening = spread * (.15 + fan * .85);
      if (!still && index % 2 === 0) {
        const angle = toward + tilt;
        const far = extent * .72;
        const beam = context.createLinearGradient(x, y, x + Math.cos(angle) * far, y + Math.sin(angle) * far);
        beam.addColorStop(0, color);
        beam.addColorStop(1, 'transparent');
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle - opening) * far, y + Math.sin(angle - opening) * far);
        context.lineTo(x + Math.cos(angle + opening) * far, y + Math.sin(angle + opening) * far);
        context.closePath();
        context.fillStyle = beam;
        context.globalAlpha = envelope * fan * .042;
        context.fill();
      }
      context.strokeStyle = color;

      for (let lane = -2; lane <= 2; lane++) {
        const outerLane = Math.abs(lane) === 2;
        const strength = lane === 0 ? 1 : ease(outerLane ? (fan - .80) / .20 : (fan - .16) / .72);
        if (strength <= .02) continue;
        const angle = toward + tilt + lane * opening;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle) * extent, y + Math.sin(angle) * extent);
        context.globalAlpha = intensity * strength * .22;
        context.lineWidth = 3.2;
        context.stroke();
        context.globalAlpha = intensity * strength;
        context.lineWidth = lane === 0 ? 1.25 : .8;
        context.stroke();
      }
    });

    if (!still) {
      for (const particle of particles) {
        const { x, y, depth, phase, color } = particle;
        const drift = seconds * (.015 + depth * .023) + phase;
        const perspective = (Math.sin(drift * .8) + 1) / 2;
        const px = (x + Math.cos(drift) * depth * .14) * width;
        const py = (y + Math.sin(drift * .73) * depth * .17) * height;
        context.beginPath();
        context.arc(px, py, .38 + depth * perspective * .75, 0, Math.PI * 2);
        context.globalAlpha = (.08 + perspective * .22) * depth;
        context.fillStyle = color;
        context.fill();
      }
    }
  }

  function tick(now) {
    if (now - previous >= 32) {
      draw(now / 1000);
      previous = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (motion.matches || document.hidden) {
      draw(0, true);
    } else {
      previous = -Infinity;
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    extent = Math.hypot(width, height) * 1.65;
    const density = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    sync();
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', sync);
  if (motion.addEventListener) motion.addEventListener('change', sync);
  else motion.addListener(sync);
  resize();
}
