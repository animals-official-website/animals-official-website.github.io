import { artists } from './content.js';

const canvas = document.querySelector('#room-lasers');
const context = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const between = (min, max) => min + Math.random() * (max - min);

// Each color has its own fixture, with independent sweep and fan timing.
const fixtures = artists.map(({ color }, index) => ({
  color,
  fromRight: index % 2 !== 0,
  height: .12 + index * .125,
  phase: between(0, Math.PI * 2),
  rate: between(.24, .58),
  travel: between(.15, .43),
  fanRate: between(.27, .71),
  spread: between(.041, .11),
}));

const particles = Array.from({ length: 28 }, (_, index) => ({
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
      const drift = Math.sin(seconds * rate + phase);
      const wobble = Math.sin(seconds * (rate * .53) + phase);
      const xShift = wobble * width * .22;
      const x = (fromRight ? width + 12 : -12) + xShift;
      const y = (fixture.height + drift * .16) * height;
      const toward = fromRight ? Math.PI : 0;
      const tilt = (index % 3 - 1) * .34 + drift * travel;
      const fan = still ? 0 : (Math.sin(seconds * fanRate + phase * 2) + 1) / 2;
      const intensity = still ? .22 : .33 + .21 * Math.sin(seconds * (rate + .18) + phase);
      if (index % 2 === 0) {
        const angle = toward + tilt + wobble * .30;
        const far = extent * .72;
        const edge = .12 + .05 * (wobble + 1);
        const coreX = x + Math.cos(angle) * far;
        const coreY = y + Math.sin(angle) * far;
        const beam = context.createLinearGradient(x,y,coreX,coreY);
        beam.addColorStop(0,color);
        beam.addColorStop(1,'transparent');
        context.beginPath();
        context.moveTo(x,y);
        context.lineTo(x + Math.cos(angle-edge) * far,y + Math.sin(angle-edge) * far);
        context.lineTo(x + Math.cos(angle+edge) * far,y + Math.sin(angle+edge) * far);
        context.closePath();
        context.fillStyle = beam;
        context.globalAlpha = still ? .027 : .035 + fan * .035;
        context.fill();
      }
      context.strokeStyle = color;

      for (let lane = -2; lane <= 2; lane++) {
        const strength = lane === 0 ? 1 : Math.max(0, fan * 1.75 - Math.abs(lane) * .40);
        if (strength <= .02) continue;
        const angle = toward + tilt + lane * spread * (.78 + fan * .30);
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
        const drift = seconds * (.025 + depth * .034) + phase;
        const perspective = (Math.sin(drift * .8) + 1) / 2;
        const px = (x + Math.cos(drift) * depth * .14) * width;
        const py = (y + Math.sin(drift * .73) * depth * .17) * height;
        context.beginPath();
        context.arc(px, py, .43 + depth * perspective, 0, Math.PI * 2);
        context.globalAlpha = (.12 + perspective * .35) * depth;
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
