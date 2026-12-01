import { artists } from './content.js';

const canvas = document.querySelector('#room-lasers');
const context = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const brand = document.querySelector('.master-brand');
const logo = brand.querySelector('.stage-logo img');
const openingDuration = 3000;
const traceStart = .28;
const traceDuration = 1.40;
const traceStagger = .022;
const beamFadeDuration = .20;
const colorHold = .24;
const logoWidth = 1459;
const logoHeight = 408;
// Grayscale scan order for the official PNG. Each pixel is assigned a time
// from the nearest centerline, with tangent extension across the stroke caps.
const traceMap = 'assets/logo-trace-map.png';
// Regions and centerlines measured in the official PNG's pixel coordinates.
const glyphs = [
  { left: 0, right: 269, path: 'M70 236 L149 159 L226 236' },
  { left: 269, right: 494, path: 'M302 235 V158 L449 230 V153' },
  { left: 494, right: 581, path: 'M541 153 V236' },
  { left: 581, right: 814, path: 'M625 236 V158 L705 224 L786 158 V236' },
  { left: 814, right: 1051, path: 'M854 236 L933 159 L1010 236' },
  { left: 1051, right: 1220, path: 'M1084 153 V230 H1197' },
  { left: 1220, right: logoWidth, path: 'M1400 156 H1270 C1241 156 1241 192 1270 192 H1371 C1405 192 1405 231 1371 231 H1242' },
];

function svgElement(name, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function createLogoTrace(mapUrl) {
  const overlay = svgElement('svg', {
    class: 'logo-trace', viewBox: `0 0 ${logoWidth} ${logoHeight}`, 'aria-hidden': 'true',
  });
  const defs = svgElement('defs', {});
  overlay.append(defs);
  const traces = glyphs.map(({ left, right, path }, index) => {
    const clipId = `opening-glyph-${index}`;
    const maskId = `opening-mask-${index}`;
    const filterId = `opening-tint-${index}`;
    const clip = svgElement('clipPath', { id: clipId });
    clip.append(svgElement('rect', { x: left, y: 0, width: right - left, height: logoHeight }));

    const mask = svgElement('mask', {
      id: maskId, maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse',
      x: left, y: 0, width: right - left, height: logoHeight,
    });
    const centerline = svgElement('path', { d: path, fill: 'none' });
    const revealId = `opening-reveal-${index}`;
    const reveal = svgElement('filter', {
      id: revealId, 'color-interpolation-filters': 'sRGB',
      x: '0%', y: '0%', width: '100%', height: '100%',
    });
    const threshold = svgElement('feColorMatrix', { type: 'matrix' });
    reveal.append(threshold);
    mask.append(svgElement('image', {
      href: mapUrl, width: logoWidth, height: logoHeight, filter: `url(#${revealId})`,
    }));

    const filter = svgElement('filter', {
      id: filterId, 'color-interpolation-filters': 'sRGB',
      x: '0%', y: '0%', width: '100%', height: '100%',
    });
    const color = artists[index].color.slice(1);
    const components = [0, 2, 4].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255);
    const tint = svgElement('feColorMatrix', { type: 'matrix' });
    function setWhite(white) {
      const rows = components.map((component, row) => {
        const rgb = [.2126, .7152, .0722].map((luma, column) =>
          component * luma * (1 - white) + (row === column ? white : 0));
        return [...rgb, 0, 0].join(' ');
      });
      tint.setAttribute('values', [...rows, '0 0 0 1 0'].join(' '));
    }
    setWhite(0);
    filter.append(tint);
    defs.append(clip, centerline, reveal, mask, filter);

    overlay.append(svgElement('image', {
      href: logo.currentSrc || logo.src, width: logoWidth, height: logoHeight,
      'clip-path': `url(#${clipId})`, mask: `url(#${maskId})`, filter: `url(#${filterId})`,
    }));
    return { path: centerline, threshold, setWhite };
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

if (context) {
  let width, height, scaleX, scaleY, extent, frame;
  let previous = -Infinity;
  let openingStart;
  let openingFinished = false;
  let booted = false;
  let logoTrace;
  let previousWhite = 0;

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
    logoTrace?.overlay.remove();
    logoTrace = undefined;
    for (const name of ['--logo-peak', '--copy-reveal']) {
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
    if (white !== previousWhite) {
      for (const trace of logoTrace.traces) trace.setWhite(white);
      previousWhite = white;
    }
    brand.style.setProperty('--logo-peak', glow);
    brand.style.setProperty('--copy-reveal', ease((elapsed - 2.62) / .36));

    draw(seconds, false, release);

    const bounds = logo.getBoundingClientRect();
    const visible = bounds.bottom >= 0 && bounds.top <= height;

    fixtures.forEach((fixture, index) => {
      const { fromRight, color } = fixture;
      const { path, threshold, length } = logoTrace.traces[index];
      const localTime = elapsed - index * traceStagger;
      const traced = ease((localTime - traceStart) / traceDuration);
      const distance = traced * length;
      // A narrow alpha ramp avoids steps as the scan crosses each map value.
      // The same mask reaches full coverage continuously, with no completion swap.
      const thresholdAlpha = traced * 86;
      threshold.setAttribute('values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -85 0 0 0 ${thresholdAlpha}`);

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
  async function boot() {
    if (!motion.matches && !document.hidden && logo.naturalWidth) {
      const map = new Image();
      map.src = traceMap;
      try {
        await map.decode();
        if (!motion.matches && !document.hidden && !openingFinished) {
          logoTrace = createLogoTrace(map.src);
          brand.dataset.opening = '';
        } else {
          finishOpening();
        }
      } catch {
        finishOpening();
      }
    } else {
      finishOpening();
    }
    booted = true;
    resize();
  }

  if (logo.complete) boot();
  else {
    logo.addEventListener('load', boot, { once: true });
    logo.addEventListener('error', boot, { once: true });
  }
}
