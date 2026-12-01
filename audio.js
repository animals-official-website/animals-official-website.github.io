const storageKey = 'animals.fx';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const masterCeiling = .32;
const duration = { click: .046, artist: .104, powerOn: .094, powerOff: .086 };
const cues = {
  click: 'click', select: 'click', open: 'click', close: 'click', navigate: 'click',
  artist: 'artist', powerOn: 'powerOn', powerOff: 'powerOff',
};

let settings = { enabled: false, level: 35 };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) {
    settings.enabled = saved.enabled === true;
    if (Number.isFinite(saved.level)) settings.level = Math.min(100, Math.max(0, saved.level));
  }
} catch {
  // Audio controls remain usable when storage is unavailable.
}

let context;
let master;
let active;
let generation = 0;
let lastTrigger = -Infinity;
const buffers = new Map();

function createCue(kind) {
  const rate = context.sampleRate;
  const length = duration[kind];
  const buffer = context.createBuffer(1, Math.ceil(rate * length), rate);
  const samples = buffer.getChannelData(0);
  let seed = 137;
  let low = 0;
  let high = 0;
  let phase = 0;

  for (let i = 0; i < samples.length; i++) {
    const time = i / rate;
    const progress = time / length;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;

    // A filtered mechanical transient with a short, damped low resonance.
    const cutoff = kind === 'artist' ? 420 + 1020 * Math.sin(Math.PI * progress) : 950;
    low += (1 - Math.exp(-Math.PI * 2 * 210 / rate)) * (noise - low);
    high += (1 - Math.exp(-Math.PI * 2 * cutoff / rate)) * (noise - high);
    const texture = high - low;
    let sample;
    if (kind === 'artist') {
      const sweep = Math.sin(Math.PI * progress) ** 2;
      sample = texture * sweep * .83 + Math.sin(2 * Math.PI * 126 * time) * Math.exp(-time * 56) * .32;
    } else {
      const start = kind === 'powerOn' ? 58 : kind === 'powerOff' ? 126 : 184;
      const end = kind === 'powerOn' ? 132 : kind === 'powerOff' ? 48 : 106;
      phase += 2 * Math.PI * (start + (end - start) * progress) / rate;
      const body = kind === 'click' ? Math.exp(-time * 105) : Math.sin(Math.PI * progress) ** 2;
      const relay = Math.exp(-time * 155);
      sample = Math.sin(phase) * body * .56 + texture * relay * .72;
    }
    const edge = Math.min(1, time / .0015, (length - time) / .009);
    samples[i] = sample * edge;
  }
  return buffer;
}

function release() {
  if (!active) return;
  const { source, envelope, start } = active;
  active = undefined;
  const now = context.currentTime;
  const end = now < start ? now : now + .006;
  envelope.gain.setValueAtTime(1, now);
  envelope.gain.linearRampToValueAtTime(0, end);
  source.stop(end);
}

export function getSettings() {
  return { ...settings };
}

export function updateSettings(next) {
  settings = { ...settings, ...next };
  if (!settings.enabled || settings.level === 0) {
    generation++;
    release();
  }
  if (master) master.gain.setTargetAtTime(settings.level / 100 * masterCeiling, context.currentTime, .012);
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Session-only settings. */ }
}

export async function play(kind) {
  const powerOff = kind === 'powerOff';
  if (!AudioEngine || settings.enabled === powerOff || settings.level === 0) return;

  try {
    if (!context) {
      context = new AudioEngine();
      master = context.createGain();
      master.gain.value = settings.level / 100 * masterCeiling;
      master.connect(context.destination);
    }
    const request = ++generation;
    if (context.state !== 'running') await context.resume();
    if (request !== generation || settings.enabled === powerOff || settings.level === 0) return;

    const now = context.currentTime;
    const power = powerOff || kind === 'powerOn';
    if (!power && now - lastTrigger < .045) return;
    lastTrigger = now;
    release();

    const cue = cues[kind];
    if (!buffers.has(cue)) buffers.set(cue, createCue(cue));
    const source = context.createBufferSource();
    const envelope = context.createGain();
    source.buffer = buffers.get(cue);
    source.connect(envelope);
    envelope.connect(master);

    const start = context.currentTime + .007;
    const voice = { source, envelope, start };
    active = voice;
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
      if (active === voice) active = undefined;
    };
    source.start(start);
  } catch {
    // Audio availability must not block navigation or controls.
  }
}
