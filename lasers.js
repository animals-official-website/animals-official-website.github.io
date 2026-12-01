import { artists } from './content.js';

const canvas = document.querySelector('#room-lasers');
const context = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const brand = document.querySelector('.master-brand');
const logo = brand.querySelector('.stage-logo img');
const openingDuration = 2500;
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
  let openingStart;
  let openingFinished = false;
  let booted = false;

  function strokeBeam(color, intensity, core) {
    context.strokeStyle = color;
    context.globalAlpha = intensity * .10;
    context.lineWidth = core * 4.9;
    context.stroke();
    context.globalAlpha = intensity * .24;
    context.lineWidth = core * 2.6;
    context.stroke();
    context.globalAlpha = intensity;
    context.lineWidth = core;
    context.stroke();
  }

  function finishOpening() {
    if (openingFinished) return;
    openingFinished = true;
    if (brand.hasAttribute('data-opening')) brand.dataset.openingComplete = '';
    brand.removeAttribute('data-opening');
    for (const name of ['--logo-reveal', '--logo-trace', '--logo-peak', '--copy-reveal']) {
      brand.style.removeProperty(name);
    }
  }

  function drawOpening(elapsed, seconds) {
    const reveal = ease((elapsed - .28) / 1.37);
    const release = ease((elapsed - 1.88) / .62);
    const peak = ease((elapsed - 1.48) / .23) * (1 - ease((elapsed - 1.73) / .45));
    brand.style.setProperty('--logo-reveal', (reveal * 107) + '%');
    brand.style.setProperty('--logo-trace', ease((elapsed - .18) / .29) * (1 - ease((elapsed - 1.54) / .27)));
    brand.style.setProperty('--logo-peak', peak);
    brand.style.setProperty('--copy-reveal', ease((elapsed - 1.73) / .57));

    draw(seconds, false, release);

    const bounds = logo.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > height) return;

    fixtures.forEach((fixture, index) => {
      const { fromRight, color } = fixture;
      const intensity = .63 * ease((elapsed - index * .035) / .36) * (1 - release);
      if (intensity <= 0) return;
      const x = fromRight ? width : 0;
      const y = fixture.height * height;
      const scanX = bounds.left + bounds.width * Math.min(.962, .036 + reveal * .923 + (index - 3) * .009);
      const scanY = bounds.top + bounds.height * (.52 + (index - 3) * .026);
      const converge = ease((elapsed - index * .032) / .42);
      const aimX = x + (scanX - x) * converge;
      const aimY = y + (scanY - y) * converge;
      const beam = context.createLinearGradient(x, y, aimX, aimY);
      beam.addColorStop(0, color);
      beam.addColorStop(.87, color);
      beam.addColorStop(1, '#f6fbff');

      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(aimX, aimY);
      strokeBeam(beam, intensity, 2.3);
    });
  }

  function draw(seconds, still = false, gain = 1) {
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
      const intensity = (still ? .18 : .28 + .11 * Math.sin(seconds * rate + phase)) * envelope * gain;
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
        context.globalAlpha = envelope * fan * .042 * gain;
        context.fill();
      }

      for (let lane = -2; lane <= 2; lane++) {
        const outerLane = Math.abs(lane) === 2;
        const strength = lane === 0 ? 1 : ease(outerLane ? (fan - .80) / .20 : (fan - .16) / .72);
        if (strength <= .02) continue;
        const angle = toward + tilt + lane * opening;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle) * extent, y + Math.sin(angle) * extent);
        strokeBeam(color, intensity * strength, lane === 0 ? 3.1 : 2);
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
        context.globalAlpha = (.08 + perspective * .22) * depth * gain;
        context.fillStyle = color;
        context.fill();
      }
    }
  }

  function tick(now) {
    if (now - previous >= 32) {
      if (!openingFinished) {
        openingStart ??= now;
        const elapsed = now - openingStart;
        if (elapsed < openingDuration) drawOpening(elapsed / 1000, now / 1000);
        else {
          finishOpening();
          draw(now / 1000);
        }
      } else {
        draw(now / 1000);
      }
      previous = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (!booted) return;
    cancelAnimationFrame(frame);
    if (motion.matches || document.hidden) {
      finishOpening();
      draw(0, true);
    } else {
      previous = -Infinity;
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    if (!booted) return;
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
  function boot() {
    booted = true;
    if (!motion.matches && !document.hidden && logo.naturalWidth) brand.dataset.opening = '';
    else finishOpening();
    resize();
  }

  if (logo.complete) boot();
  else {
    logo.addEventListener('load', boot, { once: true });
    logo.addEventListener('error', boot, { once: true });
  }
}
