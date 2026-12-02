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

function resumeAudio() {
  try {
    // On platforms with Audio Session support, this explicit audition is media playback.
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Audio Session is optional and should not prevent playback.
  }

  if (!context) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    const engine = new AudioEngine();
    volume = engine.createGain();
    volume.connect(engine.destination);
    const split = engine.createChannelSplitter(2);
    volume.connect(split);
    meters = [0, 1].map(channel => {
      const analyser = engine.createAnalyser();
      analyser.fftSize = 256;
      split.connect(analyser, channel);
      return analyser;
    });
    context = engine;
  }
  // Called directly in a user gesture, before awaiting any asset reads.
  if (context.state !== 'running') return context.resume();
  return Promise.resolve();
}

export function unlockAudio() {
  try {
    return resumeAudio();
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

export function playCall(path, onPlaying, onError, peakGain = 1, offset = 0) {
  const request = ++playRequest;
  stopCall();
  if (!settings.enabled || !path) return false;

  const url = new URL(path, document.baseURI).href;

  function stillRequested() {
    return request === playRequest && settings.enabled;
  }

  async function playViaMedia() {
    if (!stillRequested()) return;
    try {
      mediaFallback ??= new Audio();
      mediaFallback.volume = peakGain;
      if (mediaFallback.src !== url) mediaFallback.src = url;
      if ('preservesPitch' in mediaFallback) mediaFallback.preservesPitch = false;
      else if ('webkitPreservesPitch' in mediaFallback) mediaFallback.webkitPreservesPitch = false;
      mediaFallback.playbackRate = playbackRate;
      mediaFallback.currentTime = offset;
      await mediaFallback.play();
      if (stillRequested()) onPlaying?.();
    } catch {
      if (stillRequested()) onError?.();
    }
  }

  function start(buffer) {
    if (!stillRequested()) return;
    const source = context.createBufferSource();
    try {
      source.buffer = buffer;
      volume.gain.value = peakGain;
      source.connect(volume);
      source.onended = () => {
        source.disconnect();
        if (active === source) active = undefined;
      };
      startedAt = context.currentTime;
      sourceOffset = Math.min(offset, buffer.duration);
      rateFrom = playbackRate;
      // The default rate already represents TEMPO 0%. Schedule only an offset.
      if (playbackRate !== 1) source.playbackRate.setValueAtTime(playbackRate, startedAt);
      source.start(startedAt, sourceOffset);
      active = source;
    } catch (error) {
      source.disconnect();
      throw error;
    }
  }

  function fallback() {
    if (!stillRequested()) return;
    stopCall();
    void playViaMedia();
  }

  function confirmRunning() {
    if (context.state !== 'running') throw new Error('Audio context did not resume');
  }

  const ready = decoded.get(url);
  let resumed;
  try {
    resumed = resumeAudio();
    if (!resumed) {
      fallback();
    } else if (ready) {
      // Queue the decoded source while the user gesture is still active.
      start(ready);
      if (context.state === 'running') onPlaying?.();
      else void resumed.then(() => {
        if (!stillRequested()) return;
        confirmRunning();
        onPlaying?.();
      }).catch(fallback);
    } else {
      void Promise.all([resumed, loadCall(url)]).then(([, buffer]) => {
        if (!stillRequested()) return;
        confirmRunning();
        start(buffer);
        onPlaying?.();
      }).catch(fallback);
    }
  } catch {
    // Suppress a late resume error if synchronous startup already failed.
    void resumed?.catch(() => {});
    fallback();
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
