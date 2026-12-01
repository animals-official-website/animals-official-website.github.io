// Each layer carries its own timing, spectrum, and amplitude contour.
// [start seconds, length seconds, gain, attack seconds, first Hz, last Hz]
const designs = {
  impact: {
    length: .105, peak: .82,
    body: [[0, .102, .68, .003, 115, 55], [0, .074, .38, .002, 245, 113]],
    air: [[0, .030, .38, .001, 1700, 690]],
  },
  menuOpen: {
    length: .098, peak: .58,
    body: [[0, .046, .26, .003, 230, 135]],
    air: [[0, .075, .57, .009, 720, 2600], [.041, .035, .24, .002, 2400, 1250]],
  },
  menuClose: {
    length: .085, peak: .54,
    body: [[.015, .063, .31, .005, 196, 94]],
    air: [[0, .057, .60, .003, 2450, 430]],
  },
  sweep: {
    length: .169, peak: .67,
    body: [[0, .141, .32, .035, 243, 108]],
    air: [[0, .165, .68, .068, 310, 2850], [.046, .117, .38, .035, 690, 4100]],
  },
  powerOn: {
    length: .186, peak: .73,
    body: [[0, .160, .64, .039, 56, 132], [.025, .145, .43, .045, 128, 252]],
    air: [[.012, .132, .43, .043, 480, 2280], [.093, .063, .41, .005, 2600, 1150]],
  },
  powerOff: {
    length: .155, peak: .70,
    body: [[0, .153, .65, .005, 106, 42], [0, .115, .42, .005, 230, 82]],
    air: [[0, .126, .53, .008, 1710, 250]],
  },
  cue: {
    length: .128, peak: .84,
    body: [[0, .125, .73, .003, 138, 52], [0, .096, .47, .002, 312, 125]],
    air: [[0, .046, .55, .001, 2900, 940], [.014, .058, .27, .004, 1130, 530]],
  },
};

const OfflineEngine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const sampleRate = 44100;
const floor = .0001;

function envelope(context, destination, start, end, attack, volume) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(floor, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(floor, end);
  gain.connect(destination);
  return gain;
}

function noiseBuffer(context, frames) {
  const buffer = context.createBuffer(1, frames, sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 137;
  for (let i = 0; i < frames; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 2147483648 - 1;
  }
  return buffer;
}

export async function renderCue(kind) {
  const { length, peak, body, air } = designs[kind];
  const frames = Math.ceil(length * sampleRate);
  const context = new OfflineEngine(1, frames, sampleRate);
  const toneFilter = context.createBiquadFilter();
  toneFilter.type = 'lowpass';
  toneFilter.frequency.value = 1800;
  toneFilter.connect(context.destination);

  // The triangle layer adds harmonics that carry the impact on small speakers.
  for (const [start, length, volume, attack, from, to] of body) {
    const end = start + length;
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, end);
    oscillator.connect(envelope(context, toneFilter, start, end, attack, volume));
    oscillator.start(start);
    oscillator.stop(end);
  }

  const noise = noiseBuffer(context, frames);
  for (const [start, length, volume, attack, from, to] of air) {
    const end = start + length;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    source.connect(filter);
    filter.connect(envelope(context, context.destination, start, end, attack, volume));
    source.start(start, start);
    source.stop(end);
  }

  // Leave predictable headroom before the user's master level is applied.
  const rendered = await context.startRendering();
  const samples = rendered.getChannelData(0);
  let measuredPeak = floor;
  for (const sample of samples) measuredPeak = Math.max(measuredPeak, Math.abs(sample));
  const scale = peak / measuredPeak;
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;
  return rendered;
}
