const storageKey = 'animals.fx';
let settings = { enabled: true };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (typeof saved?.enabled === 'boolean') settings.enabled = saved.enabled;
  if (saved && Object.prototype.hasOwnProperty.call(saved, 'level')) {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  }
} catch {
  // Audio settings are still usable for the current visit.
}

let context;
let decoder;
let volume;
let meters;
let startedAt;
let sourceOffset;
let rateFrom;
let playbackRate = 1;
const rateRamp = .025;

let active;
let mediaFallback;
let playRequest = 0;
const decoded = new Map();
const pending = new Map();

function sourceRateAt(elapsed) {
  return rateFrom + (playbackRate - rateFrom) * Math.min(1, elapsed / rateRamp);
}

function sourcePositionAt(elapsed) {
  const rampTime = Math.min(rateRamp, elapsed);
  return sourceOffset + rampTime * (rateFrom + sourceRateAt(rampTime)) / 2
    + (elapsed - rampTime) * playbackRate;
}

export function setCallRate(rate) {
  if (rate === playbackRate) return;
  if (active) {
    const now = context.currentTime;
    const elapsed = now - startedAt;
    sourceOffset = sourcePositionAt(elapsed);
    rateFrom = sourceRateAt(elapsed);
    startedAt = now;
    active.playbackRate.cancelScheduledValues(now);
    active.playbackRate.setValueAtTime(rateFrom, now);
    active.playbackRate.linearRampToValueAtTime(rate, now + rateRamp);
  }
  playbackRate = rate;
  if (mediaFallback) mediaFallback.playbackRate = rate;
}

function stopCall() {
  mediaFallback?.pause();
  if (!active) return;
  const source = active;
  active = undefined;
  source.stop();
  source.disconnect();
}

function loadCall(url) {
  if (decoded.has(url)) return Promise.resolve(decoded.get(url));
  if (pending.has(url)) return pending.get(url);

  const task = (async () => {
    // Offline decoding requires neither a playback context nor a user gesture.
    const OfflineEngine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    decoder ??= OfflineEngine ? new OfflineEngine(1, 1, 48000) : context;
    if (!decoder) throw new Error('Audio decoding is unavailable');

    const response = await fetch(url, { priority: 'low' });
    if (!response.ok) throw new Error(`Audio request failed (${response.status})`);
    const bytes = await response.arrayBuffer();
    const buffer = await new Promise((resolve, reject) => {
      const decoding = decoder.decodeAudioData(bytes, resolve, reject);
      decoding?.catch(reject);
    });
    decoded.set(url, buffer);
    return buffer;
  })().finally(() => pending.delete(url));

  pending.set(url, task);
  return task;
}

export function preloadCalls(paths, onDecoded) {
  const urls = [...new Set(paths.filter(Boolean).map(path => new URL(path, document.baseURI).href))];
  function afterPaint(callback) {
    if (window.requestIdleCallback) window.requestIdleCallback(callback, { timeout: 1500 });
    else window.setTimeout(callback, 150);
  }
  function next() {
    const url = urls.shift();
    if (!url) return;
    afterPaint(() => {
      void loadCall(url).then(() => onDecoded?.()).catch(() => {
        // A failed preload can be retried when the artist is selected.
      }).finally(next);
    });
  }
  if (document.readyState === 'complete') next();
  else window.addEventListener('load', next, { once: true });
}

export function unlockAudio() {
  try {
    // On platforms with Audio Session support, this explicit audition is media playback.
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Audio Session is optional and should not prevent playback.
  }

  try {
    if (!context) {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      context = new AudioEngine();
      volume = context.createGain();
      volume.connect(context.destination);
      const split = context.createChannelSplitter(2);
      volume.connect(split);
      meters = [0, 1].map(channel => {
        const analyser = context.createAnalyser();
        analyser.fftSize = 256;
        split.connect(analyser, channel);
        return analyser;
      });
    }
    // Called directly in a user gesture, before awaiting any asset reads.
    if (context.state !== 'running') return context.resume();
    return Promise.resolve();
  } catch (error) {
    return Promise.reject(error);
  }
}

export function getSettings() {
  return { ...settings };
}

export function updateSettings(next) {
  settings = { ...settings, ...next };
  if (!settings.enabled) {
    playRequest++;
    stopCall();
  }
  try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Session-only settings. */ }
}

export function playCall(path, onPlaying, onError, peakGain = 1) {
  const request = ++playRequest;
  stopCall();
  if (!settings.enabled || !path) return false;

  const url = new URL(path, document.baseURI).href;
  const resumed = unlockAudio();

  function stillRequested() {
    return request === playRequest && settings.enabled;
  }

  async function playViaMedia() {
    if (!stillRequested()) return;
    try {
      mediaFallback ??= new Audio();
      mediaFallback.volume = peakGain;
      if (mediaFallback.src !== url) mediaFallback.src = url;
      mediaFallback.preservesPitch = false;
      if ('webkitPreservesPitch' in mediaFallback) mediaFallback.webkitPreservesPitch = false;
      mediaFallback.playbackRate = playbackRate;
      mediaFallback.currentTime = 0;
      await mediaFallback.play();
      if (stillRequested()) onPlaying?.();
    } catch {
      if (stillRequested()) onError?.();
    }
  }

  function start(buffer) {
    if (!stillRequested()) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    volume.gain.value = peakGain;
    source.connect(volume);
    source.onended = () => {
      source.disconnect();
      if (active === source) active = undefined;
    };
    startedAt = context.currentTime;
    sourceOffset = 0;
    rateFrom = playbackRate;
    source.playbackRate.value = playbackRate;
    source.start();
    active = source;
    onPlaying?.();
  }

  const ready = decoded.get(url);
  if (!resumed) {
    void playViaMedia();
  } else if (ready && context?.state === 'running') {
    try {
      start(ready);
    } catch {
      stopCall();
      void playViaMedia();
    }
  } else {
    void Promise.all([resumed, ready ?? loadCall(url)])
      .then(([, buffer]) => start(buffer))
      .catch(() => {
        if (!stillRequested()) return;
        stopCall();
        return playViaMedia();
      });
  }
  return true;
}

export function getCallBuffer(path) {
  return path ? decoded.get(new URL(path, document.baseURI).href) : undefined;
}

export function readCallSignal(samples, levels) {
  if (!active || context.state !== 'running') {
    if (mediaFallback && !mediaFallback.paused && Number.isFinite(mediaFallback.duration) && mediaFallback.duration > 0) {
      levels.fill(0);
      return Math.min(1, mediaFallback.currentTime / mediaFallback.duration);
    }
    return null;
  }

  for (let channel = 0; channel < meters.length; channel++) {
    meters[channel].getFloatTimeDomainData(samples);
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const db = 20 * Math.log10(peak);
    levels[channel] = Math.max(0, Math.min(1, (db + 48) / 48));
  }
  return Math.min(1, sourcePositionAt(context.currentTime - startedAt) / active.buffer.duration);
}
