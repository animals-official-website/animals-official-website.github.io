import { artists } from './content.js';

const canvas = document.querySelector('#room-lasers');
const context = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const brand = document.querySelector('.master-brand');
const logo = brand.querySelector('.stage-logo img');
const headline = brand.querySelector('#headline');
const openingDuration = 3000;
const traceStart = .28;
const traceDuration = 1.40;
const traceStagger = .022;
const beamFadeDuration = .20;
const colorHold = .24;
const logoWidth = 1459;
const logoHeight = 408;
// Regions and centerlines measured in the official PNG's pixel coordinates.
const glyphs = [
  { left: 0, right: 269, brush: 56, path: 'M70 236 L149 159 L226 236' },
  { left: 269, right: 494, brush: 49, path: 'M302 235 V158 L449 230 V153' },
  { left: 494, right: 581, brush: 40, path: 'M541 153 V236' },
  { left: 581, right: 814, brush: 48, path: 'M625 236 V158 L705 224 L786 158 V236' },
  { left: 814, right: 1051, brush: 58, path: 'M854 236 L933 159 L1010 236' },
  { left: 1051, right: 1220, brush: 44, path: 'M1084 153 V230 H1197' },
  { left: 1220, right: logoWidth, brush: 44, path: 'M1400 156 H1270 C1241 156 1241 192 1270 192 H1371 C1405 192 1405 231 1371 231 H1242' },
];

function svgElement(name, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function createLogoTrace() {
  const overlay = svgElement('svg', {
    class: 'logo-trace', viewBox: `0 0 ${logoWidth} ${logoHeight}`, 'aria-hidden': 'true',
  });
  const defs = svgElement('defs', {});
  overlay.append(defs);
  const traces = glyphs.map(({ left, right, brush, path }, index) => {
    const clipId = `opening-glyph-${index}`;
    const maskId = `opening-mask-${index}`;
    const filterId = `opening-tint-${index}`;
    const clip = svgElement('clipPath', { id: clipId });
    clip.append(svgElement('rect', { x: left, y: 0, width: right - left, height: logoHeight }));

    const mask = svgElement('mask', {
      id: maskId, maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse',
      x: left, y: 0, width: right - left, height: logoHeight,
    });
    // Rounded caps reach the PNG’s terminal corners as the same path advances.
    const centerline = svgElement('path', {
      d: path, fill: 'none', stroke: '#fff', 'stroke-width': 0,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      visibility: 'hidden',
    });
    mask.append(centerline);

    const filter = svgElement('filter', {
      id: filterId, 'color-interpolation-filters': 'sRGB',
      x: '0%', y: '0%', width: '100%', height: '100%',
    });
    const color = artists[index].color.slice(1);
    const components = [0, 2, 4].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255);
    const matrix = components.map(component => `${component * .2126} ${component * .7152} ${component * .0722} 0 0`);
    filter.append(svgElement('feColorMatrix', { type: 'matrix', values: [...matrix, '0 0 0 1 0'].join(' ') }));
    defs.append(clip, mask, filter);

    overlay.append(svgElement('image', {
      href: logo.currentSrc || logo.src, width: logoWidth, height: logoHeight,
      'clip-path': `url(#${clipId})`, mask: `url(#${maskId})`, filter: `url(#${filterId})`,
    }));
    return { path: centerline, brush };
  });
  logo.after(overlay);
  return { overlay, traces: traces.map(trace => ({ ...trace, length: trace.path.getTotalLength() })) };
}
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

function igniteHeadline() {
  const copy = headline.textContent;
  const lettering = document.createElement('span');
  lettering.setAttribute('aria-hidden', 'true');
  const bulbs = [];
  for (const character of copy) {
    if (character === ' ') {
      lettering.append(character);
      continue;
    }
    const bulb = document.createElement('span');
    bulb.className = 'neon-letter';
    bulb.textContent = character;
    lettering.append(bulb);
    bulbs.push(bulb);
  }

  // Shuffle the timing assignments while keeping the text in reading order.
  for (let i = bulbs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bulbs[i], bulbs[j]] = [bulbs[j], bulbs[i]];
  }
  bulbs.forEach((bulb, i) => {
    const delay = i / (bulbs.length - 1) * 820 + between(0, 12);
    bulb.style.setProperty('--neon-delay', delay + 'ms');
    bulb.style.setProperty('--neon-duration', between(105, 145) + 'ms');
  });
  headline.setAttribute('aria-label', copy);
  headline.replaceChildren(lettering);
  headline.classList.add('neon-igniting');
  headline.removeAttribute('data-neon-waiting');
}

headline.addEventListener('animationend', event => {
  if (event.target === headline && event.animationName === 'headline-neon-settle') {
    headline.classList.remove('neon-igniting');
  }
});

if (!context) headline.removeAttribute('data-neon-waiting');

if (context) {
  let width, height, scaleX, scaleY, extent, frame;
  let previous = -Infinity;
  let openingStart;
  let openingFinished = false;
  let booted = false;
  let logoTrace;

  function strokeBeam(x, y, endX, endY, color, intensity, core) {
    if (intensity <= 0 || ![x, y, endX, endY].every(Number.isFinite)) return;
    if (Math.hypot(endX - x, endY - y) < .1) return;

    const line = new Path2D();
    line.moveTo(x, y);
    line.lineTo(endX, endY);
    context.strokeStyle = color;
    context.globalAlpha = intensity * .10;
    context.lineWidth = core * 4.9;
    context.stroke(line);
    context.globalAlpha = intensity * .24;
    context.lineWidth = core * 2.6;
    context.stroke(line);
    context.globalAlpha = intensity;
    context.lineWidth = core;
    context.stroke(line);
  }

  function drawFan(x, y, angle, opening, color, intensity) {
    if (intensity <= 0) return;
    const far = extent * .72;
    const ax = Math.cos(angle - opening) * far;
    const ay = Math.sin(angle - opening) * far;
    const bx = Math.cos(angle + opening) * far;
    const by = Math.sin(angle + opening) * far;
    const middleX = Math.cos(angle) * far;
    const middleY = Math.sin(angle) * far;
    const projection = ((ax + bx) * middleX + (ay + by) * middleY) / (2 * far * far);
    const strips = 16;
    context.fillStyle = color;

    // Solid-color slices keep the transparent end in the same hue and avoid
    // handing animated, oversize gradient fills to the Canvas compositor.
    for (let i = 0; i < strips; i++) {
      const inner = i / strips;
      const outer = (i + 1) / strips;
      const center = (inner + outer) * .5;
      const projected = center * projection;
      const strip = new Path2D();
      strip.moveTo(x + ax * inner, y + ay * inner);
      strip.lineTo(x + ax * outer, y + ay * outer);
      strip.lineTo(x + bx * outer, y + by * outer);
      strip.lineTo(x + bx * inner, y + by * inner);
      strip.closePath();
      context.globalAlpha = intensity * (1 - projected);
      context.fill(strip);
    }
  }

  function startFrame() {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
    context.strokeStyle = '#000';
    context.fillStyle = '#000';
    context.lineWidth = 1;
    context.lineCap = 'butt';
    context.beginPath();
  }

  function finishOpening() {
    if (openingFinished) return;
    openingFinished = true;
    if (brand.hasAttribute('data-opening')) brand.dataset.openingComplete = '';
    brand.removeAttribute('data-opening');
    headline.removeAttribute('data-neon-waiting');
    logoTrace?.overlay.remove();
    logoTrace = undefined;
    for (const name of ['--logo-white', '--logo-peak']) {
      brand.style.removeProperty(name);
    }
  }

  function strokeOpeningBeam(x, y, tipX, tipY, color, intensity) {
    const dx = tipX - x;
    const dy = tipY - y;
    const length = Math.hypot(dx, dy);
    if (!Number.isFinite(length) || length < .1 || intensity <= 0) return;

    const tipLength = Math.min(14, length * .4);
    const taperX = tipX - dx / length * tipLength;
    const taperY = tipY - dy / length * tipLength;
    const core = 2.3;
    strokeBeam(x, y, taperX, taperY, color, intensity, core);

    // End each glow layer in the same point, without a Canvas gradient.
    context.fillStyle = color;
    for (const [widthFactor, opacity] of [[4.9, .10], [2.6, .24], [1, 1]]) {
      const radius = core * widthFactor / 2;
      const normalX = -dy / length * radius;
      const normalY = dx / length * radius;
      const tip = new Path2D();
      tip.moveTo(taperX + normalX, taperY + normalY);
      tip.lineTo(tipX, tipY);
      tip.lineTo(taperX - normalX, taperY - normalY);
      tip.closePath();
      context.globalAlpha = intensity * opacity;
      context.fill(tip);
    }
  }

  function drawOpening(elapsed, seconds) {
    const lastBeamOff = traceStart + traceDuration + (glyphs.length - 1) * traceStagger + beamFadeDuration;
    const whiteStart = lastBeamOff + colorHold;
    const white = ease((elapsed - whiteStart) / .44);
    const glow = ease((elapsed - lastBeamOff + .07) / .19) * (1 - ease((elapsed - whiteStart) / .44));
    const release = ease((elapsed - 2.54) / .46);
    brand.style.setProperty('--logo-white', white);
    brand.style.setProperty('--logo-peak', glow);
    if (white === 1 && headline.hasAttribute('data-neon-waiting')) igniteHeadline();

    draw(seconds, false, release);

    const bounds = logo.getBoundingClientRect();
    const visible = bounds.bottom >= 0 && bounds.top <= height;

    fixtures.forEach((fixture, index) => {
      const { fromRight, color } = fixture;
      const { path, brush, length } = logoTrace.traces[index];
      const localTime = elapsed - index * traceStagger;
      const traced = ease((localTime - traceStart) / traceDuration);
      const distance = traced * length;
      path.setAttribute('visibility', traced > 0 ? 'visible' : 'hidden');
      path.setAttribute('stroke-width', brush * ease(traced / .12));
      path.setAttribute('stroke-dasharray', `${distance} ${length + brush}`);

      const fade = ease((localTime - traceStart - traceDuration) / beamFadeDuration);
      const intensity = .65 * ease(localTime / .3) * (1 - fade);
      if (!visible || intensity <= 0) return;
      const x = fromRight ? width : 0;
      const y = fixture.height * height;
      // During its fade, the tip eases back a short distance along the letter.
      const point = path.getPointAtLength(distance - fade * 9);
      const targetX = bounds.left + bounds.width * point.x / logoWidth;
      const targetY = bounds.top + bounds.height * point.y / logoHeight;
      const converge = ease(localTime / traceStart);
      const aimX = x + (targetX - x) * converge;
      const aimY = y + (targetY - y) * converge;
      strokeOpeningBeam(x, y, aimX, aimY, color, intensity);
    });
  }

  function draw(seconds, still = false, gain = 1) {
    startFrame();
    if (width <= 0 || height <= 0) return;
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
        drawFan(x, y, toward + tilt, opening, color, envelope * fan * .042 * gain);
      }

      for (let lane = -2; lane <= 2; lane++) {
        const outerLane = Math.abs(lane) === 2;
        const strength = lane === 0 ? 1 : ease(outerLane ? (fan - .80) / .20 : (fan - .16) / .72);
        if (strength <= .02) continue;
        const angle = toward + tilt + lane * opening;
        strokeBeam(x, y, x + Math.cos(angle) * extent, y + Math.sin(angle) * extent,
          color, intensity * strength, lane === 0 ? 3.1 : 2);
      }
    });

    if (!still) {
      for (const particle of particles) {
        const { x, y, depth, phase, color } = particle;
        const drift = seconds * (.015 + depth * .023) + phase;
        const perspective = (Math.sin(drift * .8) + 1) / 2;
        const px = (x + Math.cos(drift) * depth * .14) * width;
        const py = (y + Math.sin(drift * .73) * depth * .17) * height;
        const dot = new Path2D();
        dot.arc(px, py, .38 + depth * perspective * .75, 0, Math.PI * 2);
        context.globalAlpha = (.08 + perspective * .22) * depth * gain;
        context.fillStyle = color;
        context.fill(dot);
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
          if (headline.hasAttribute('data-neon-waiting')) igniteHeadline();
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
      headline.classList.remove('neon-igniting');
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
    const pixelsWide = Math.max(1, Math.round(width * density));
    const pixelsHigh = Math.max(1, Math.round(height * density));
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    scaleX = pixelsWide / Math.max(1, width);
    scaleY = pixelsHigh / Math.max(1, height);
    sync();
  }

  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', sync);
  if (motion.addEventListener) motion.addEventListener('change', sync);
  else motion.addListener(sync);
  function beginOpening() {
    if (motion.matches || document.hidden || !logo.naturalWidth) {
      finishOpening();
      return;
    }
    logoTrace?.overlay.remove();
    headline.classList.remove('neon-igniting');
    headline.setAttribute('data-neon-waiting', '');
    brand.removeAttribute('data-opening-complete');
    brand.style.removeProperty('--logo-white');
    brand.style.removeProperty('--logo-peak');
    logoTrace = createLogoTrace();
    openingStart = undefined;
    openingFinished = false;
    brand.dataset.opening = '';
  }

  window.addEventListener('animals:replay-opening', () => {
    if (!booted || motion.matches || document.hidden) return;
    beginOpening();
    sync();
  });

  function boot() {
    booted = true;
    beginOpening();
    resize();
  }

  function bootWhenLogoReady() {
    if (logo.complete) boot();
    else {
      logo.addEventListener('load', boot, { once: true });
      logo.addEventListener('error', boot, { once: true });
    }
  }

  if (document.documentElement.hasAttribute('data-home-start')) {
    window.addEventListener('animals:home-ready', bootWhenLogoReady, { once: true });
  } else {
    bootWhenLogoReady();
  }
}
