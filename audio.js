const storageKey = 'animals.fx';
let settings = { enabled: false, level: 35 };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) {
    settings.enabled = saved.enabled === true;
    if (Number.isFinite(saved.level)) settings.level = Math.min(100, Math.max(0, saved.level));
  }
} catch {
  // Audio settings are still usable for the current visit.
}

let player;
let context;
let volume;
let playRequest = 0;

export function getSettings() {
  return { ...settings };
}

export function updateSettings(next) {
  settings = { ...settings, ...next };
  if (!settings.enabled || settings.level === 0) {
    playRequest++;
    player?.pause();
  }
  if (volume) volume.gain.value = settings.level / 100;
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Session-only settings. */ }
}

export function playCall(path, onPlaying) {
  const request = ++playRequest;
  player?.pause();
  if (!settings.enabled || settings.level === 0 || !path) return;

  try {
    if (!player) {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      context = new AudioEngine();
      const audio = new Audio();
      const source = context.createMediaElementSource(audio);
      volume = context.createGain();
      source.connect(volume);
      volume.connect(context.destination);
      player = audio;
    }

    if (context.state !== 'running') void context.resume().catch(() => {});
    volume.gain.value = settings.level / 100;
    const url = new URL(path, document.baseURI).href;
    if (player.src !== url) player.src = url;
    player.currentTime = 0;
    // Both resume and play run inside the user's gesture for mobile browsers.
    void player.play().then(() => {
      if (request === playRequest && !player.paused) onPlaying?.();
    }).catch(() => {});
  } catch {
    // Audio failure leaves artist navigation usable.
  }
}
