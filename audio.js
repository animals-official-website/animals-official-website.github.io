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

let navigationBuffers;
let navigationVoice;
let fadingNavigationVoice;
let navigationLevel;
// HTMLAudio mixes outside the Web Audio ceiling, so keep extra headroom there.
const fallbackNavigationGain = .015;

function prepareNavigationBuffers() {
  const sampleRate = 48000;
  const body = Math.round(.340 * sampleRate);
  const length = Math.round(.490 * sampleRate);
  const delay = [Math.round(.048 * sampleRate), Math.round(.067 * sampleRate)];
  const OfflineEngine = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offline = typeof AudioBuffer !== 'function' && OfflineEngine ? new OfflineEngine(2, 1, sampleRate) : null;
  const makeBuffer = (frames = length) => offline
    ? offline.createBuffer(2, frames, sampleRate)
    : new AudioBuffer({ numberOfChannels: 2, length: frames, sampleRate });

  const buffers = { right: makeBuffer(), left: makeBuffer() };
  const channels = Object.values(buffers).map(buffer => [buffer.getChannelData(0), buffer.getChannelData(1)]);
  let phase = 0;
  for (let frame = 0; frame < body; frame++) {
    const time = frame / sampleRate;
    const progress = frame / (body - 1);
    const frequency = 2300 * Math.pow(130 / 2300, progress);
    phase += 2 * Math.PI * frequency / sampleRate;
    const envelope = Math.min(1, time / .008) * Math.pow(1 - progress, 1.8) * Math.min(1, (1 - progress) * 20);
    const sample = (Math.sin(phase + 2.4 * Math.sin(phase * 1.51)) * .7 + Math.sin(phase * 2) * .32) * envelope * .36;
    channels.forEach(([left, right], direction) => {
      const position = direction === 0 ? progress : 1 - progress;
      const l = sample * Math.cos(position * Math.PI / 2);
      const r = sample * Math.sin(position * Math.PI / 2);
      left[frame] += l;
      right[frame] += r;
      left[frame + delay[0]] += .16 * l;
      right[frame + delay[1]] += .16 * r;
    });
  }
  buffers.backspin = makeBuffer(Math.ceil(sampleRate * .58));
  const backLeft = buffers.backspin.getChannelData(0);
  const backRight = buffers.backspin.getChannelData(1);
  phase = 0;
  let cycle = 0;
  let low = 0;
  let seed = 12345;
  for (let frame = 0; frame < backLeft.length; frame++) {
    const time = frame / sampleRate;
    const progress = time / .58;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low = .82 * low + .18 * noise;
    const speed = 1.7 * Math.exp(-progress * 3.5) + .12;
    cycle += 2 * Math.PI * 24 * speed / sampleRate;
    phase += 2 * Math.PI * (460 * speed + 65) / sampleRate;
    const pulse = .16 + .84 * Math.pow(.5 + .5 * Math.sin(cycle), 2);
    const scratch = (.48 * (noise - low) + .3 * low + .23 * Math.sin(phase + .8 * Math.sin(phase * 1.43))) * pulse;
    const envelope = Math.min(1, time / .006) * Math.pow(1 - progress, 1.5) * Math.min(1, (1 - progress) * 30);
    const pan = (1 - progress) * Math.PI / 2;
    backLeft[frame] = scratch * envelope * Math.cos(pan) * .85;
    backRight[frame] = scratch * envelope * Math.sin(pan) * .85;
  }
  return buffers;
}

// Complete synthesis during module initialization so even an early click only queues a buffer.
try { navigationBuffers = prepareNavigationBuffers(); } catch { /* Web Audio is optional. */ }

// WaveShaper consumes the mix at half gain. Keep the existing soft ceiling ready
// before a user gesture opens the shared playback context.
const mixCurve = Float32Array.from({ length: 8193 }, (_, i) => {
  const sample = i / 2048 - 2;
  const magnitude = Math.abs(sample);
  if (magnitude <= .99) return sample;
  return Math.sign(sample) * (.99 + .009 * (1 - Math.exp(-((magnitude - .99) / .009))));
});

export function warmNavigationAudio() {
  if (!settings.enabled || !navigationBuffers || context?.state === 'running') return;
  void unlockAudio()?.catch(() => {});
}

function stopNavigation() {
  navigationVoice?.source.stop();
  fadingNavigationVoice?.source.stop();
  navigationVoice = fadingNavigationVoice = undefined;
}

export function playNavigationLaser(direction) {
  playNavigationEffect(direction);
}

export function playBackspin() {
  playNavigationEffect('backspin');
}

function playNavigationEffect(effect) {
  const buffer = navigationBuffers?.[effect];
  if (!settings.enabled || !buffer) return;
  try {
    warmNavigationAudio();
    if (!context) return;
    const now = context.currentTime;
    navigationLevel.gain.value = mediaFallback && !mediaFallback.paused ? fallbackNavigationGain : 1;
    fadingNavigationVoice?.source.stop();
    fadingNavigationVoice = navigationVoice;
    if (fadingNavigationVoice) {
      const { source, gain } = fadingNavigationVoice;
      gain.gain.setValueAtTime(1, now);
      gain.gain.linearRampToValueAtTime(0, now + .012);
      source.stop(now + .012);
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    const voice = { source, gain };
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(navigationLevel);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (navigationVoice === voice) navigationVoice = undefined;
      if (fadingNavigationVoice === voice) fadingNavigationVoice = undefined;
    };
    // Schedule within the click gesture, even when resume is still pending.
    source.start(now);
    navigationVoice = voice;
  } catch {
    // Navigation still works if Web Audio is unavailable.
  }
}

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
  if (navigationLevel) navigationLevel.gain.value = 1;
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
    const engine = new AudioEngine({ latencyHint: 'interactive' });
    const output = engine.createWaveShaper();
    output.curve = mixCurve;
    // WaveShaper's input domain is [-1, 1]; scale the mix into that domain first.
    const mix = engine.createGain();
    mix.gain.value = .5;
    mix.connect(output);
    output.connect(engine.destination);
    navigationLevel = engine.createGain();
    navigationLevel.connect(mix);
    volume = engine.createGain();
    volume.connect(mix);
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
    stopNavigation();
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
      if (!mediaFallback) {
        mediaFallback = new Audio();
        mediaFallback.addEventListener('ended', () => {
          if (navigationLevel) navigationLevel.gain.value = 1;
        });
      }
      mediaFallback.volume = peakGain;
      if (mediaFallback.src !== url) mediaFallback.src = url;
      if ('preservesPitch' in mediaFallback) mediaFallback.preservesPitch = false;
      else if ('webkitPreservesPitch' in mediaFallback) mediaFallback.webkitPreservesPitch = false;
      mediaFallback.playbackRate = playbackRate;
      mediaFallback.currentTime = offset;
      if (navigationLevel) navigationLevel.gain.value = fallbackNavigationGain;
      await mediaFallback.play();
      if (stillRequested()) onPlaying?.();
    } catch {
      if (stillRequested()) {
        if (navigationLevel) navigationLevel.gain.value = 1;
        onError?.();
      }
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
