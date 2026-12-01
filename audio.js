import { renderCue } from './sound-design.js';

const storageKey = 'animals.fx';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const masterCeiling = .32;
const cues = {
  click: 'impact', select: 'impact', navigate: 'impact',
  open: 'menuOpen', close: 'menuClose',
  artist: 'sweep', cue: 'cue', powerOn: 'powerOn', powerOff: 'powerOff',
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
    const now = performance.now();
    const power = powerOff || kind === 'powerOn';
    if (!power && now - lastTrigger < 50) return;
    lastTrigger = now;
    const request = ++generation;

    // Resume during the gesture, before waiting for offline synthesis.
    const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
    const cue = cues[kind];
    if (!buffers.has(cue)) {
      const rendering = renderCue(cue).catch(error => {
        buffers.delete(cue);
        throw error;
      });
      buffers.set(cue, rendering);
    }
    const [, buffer] = await Promise.all([resumed, buffers.get(cue)]);
    if (request !== generation || settings.enabled === powerOff || settings.level === 0) return;

    release();
    const source = context.createBufferSource();
    const envelope = context.createGain();
    source.buffer = buffer;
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
