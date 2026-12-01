// Each voice is [waveform, start Hz, end Hz, duration, gain, delay].
const sounds = {
  click: [['triangle', 1050, 580, .055, .35, 0]],
  open: [['sine', 280, 910, .15, .46, 0]],
  close: [['sine', 820, 240, .14, .46, 0]],
  select: [['triangle', 430, 720, .09, .32, 0]],
  navigate: [['sine', 190, 510, .19, .38, 0], ['triangle', 490, 285, .13, .19, .025]],
  artist: [['triangle', 330, 510, .13, .35, 0], ['sine', 660, 580, .10, .22, .025]],
  impact: [['sine', 110, 47, .20, .52, 0]],
};

const storageKey = 'animals.fx';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
let settings = { enabled: false, level: 35 };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) {
    settings.enabled = saved.enabled === true;
    if (Number.isFinite(saved.level)) settings.level = Math.min(100, Math.max(0, saved.level));
  }
} catch {
  // Audio still works for the current visit if storage is unavailable.
}
let context;
let master;
let generation = 0;
let active = [];

function stop() {
  generation++;
  if (active.length === 0) return;
  const now = context.currentTime;
  for (const { oscillator, envelope } of active) {
    if (envelope.gain.cancelAndHoldAtTime) {
      envelope.gain.cancelAndHoldAtTime(now);
      envelope.gain.linearRampToValueAtTime(0, now + .012);
    } else {
      envelope.gain.cancelScheduledValues(now);
      envelope.gain.setTargetAtTime(0, now, .003);
    }
    try { oscillator.stop(now + .013); } catch { /* A completed voice needs no stop. */ }
  }
  active = [];
}

export function getSettings() {
  return { ...settings };
}

export function updateSettings(next) {
  settings = { ...settings, ...next };
  if (!settings.enabled || settings.level === 0) stop();
  if (master) master.gain.setTargetAtTime(settings.level / 100 * .28, context.currentTime, .015);
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Session-only settings. */ }
}

export async function play(kind) {
  if (!AudioEngine || !settings.enabled || settings.level === 0) return;
  try {
    if (!context) {
      context = new AudioEngine();
      master = context.createGain();
      master.gain.value = settings.level / 100 * .28;
      master.connect(context.destination);
    }
    const request = ++generation;
    if (context.state !== 'running') await context.resume();
    if (request !== generation || !settings.enabled || !settings.level) return;

    stop();
    const start = context.currentTime + .014;
    for (const [type, first, last, duration, volume, delay] of sounds[kind]) {
      const time = start + delay;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(first, time);
      oscillator.frequency.exponentialRampToValueAtTime(last, time + duration);
      envelope.gain.setValueAtTime(.0001, time);
      envelope.gain.linearRampToValueAtTime(volume, time + .012);
      envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
      oscillator.connect(envelope);
      envelope.connect(master);
      const voice = { oscillator, envelope };
      active.push(voice);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
        active = active.filter(item => item !== voice);
      };
      oscillator.start(time);
      oscillator.stop(time + duration);
    }
  } catch {
    // Audio availability must not block navigation or controls.
  }
}
