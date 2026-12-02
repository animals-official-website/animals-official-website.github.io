import { artists, events, news, gallery, links } from './content.js';
import { getSettings, updateSettings, preloadCalls, unlockAudio, playCall, getCallBuffer, readCallSignal, setCallRate, playNavigationLaser, warmNavigationAudio, playBackspin } from './audio.js';

const find = selector => document.querySelector(selector);
const menuButton = find('.menu-toggle');
const navigation = find('#navigation');
const fxButton = find('#fx-toggle');
const deckToggle = find('#deck-fx');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function fire(element) {
  element.classList.remove('firing');
  requestAnimationFrame(() => {
    element.classList.add('firing');
    setTimeout(() => element.classList.remove('firing'), 170);
  });
}

function syncFx() {
  const { enabled } = getSettings();
  deckToggle.checked = enabled;
  fxButton.setAttribute('aria-pressed', enabled);
  find('#fx-state').textContent = enabled ? 'ON' : 'OFF';
  find('.fx').dataset.enabled = enabled;
}

function setSound(enabled) {
  updateSettings({ enabled });
  if (enabled) void unlockAudio()?.catch(() => {});
  syncFx();
  fire(fxButton);
}

function setMenu(open) {
  navigation.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
}

menuButton.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  if (open) warmNavigationAudio();
  setMenu(open);
  fire(menuButton);
});
fxButton.addEventListener('click', () => setSound(!getSettings().enabled));
deckToggle.addEventListener('change', () => setSound(deckToggle.checked));
syncFx();

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !navigation.classList.contains('open')) return;
  setMenu(false);
  menuButton.focus();
  fire(menuButton);
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('#navigation, .menu-toggle')) setMenu(false);
});

const sections = [...document.querySelectorAll('main section')];
const navLinks = [...navigation.querySelectorAll('a')];
const laserSections = navLinks.map(link => link.hash.slice(1));
const headerHome = find('.header .logo[href="#home"]');

function isLaserLink(link) {
  return link && (navigation.contains(link) || link === headerHome);
}

document.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  // Warm on a mouse press, but play only on activation so canceled taps/drags stay silent.
  if (isLaserLink(event.target.closest('a'))) warmNavigationAudio();
});

function playMenuDirection(destination) {
  const to = laserSections.indexOf(destination.id);
  if (to < 0 || !getSettings().enabled) return;
  const current = currentSection();
  if (current === destination) return;
  const from = laserSections.indexOf(current.id);
  const delta = from < 0 ? destination.getBoundingClientRect().top - find('.header').getBoundingClientRect().height : to - from;
  if (delta) playNavigationLaser(delta > 0 ? 'right' : 'left');
}

function markCurrent(id) {
  for (const link of navLinks) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!link.getAttribute('href').startsWith('#')) {
    fire(link);
    return;
  }
  const destination = sections.find(section => '#' + section.id === link.hash);
  if (!destination) return;
  if (isLaserLink(link)) playMenuDirection(destination);
  const wasOpen = navigation.classList.contains('open');
  setMenu(false);
  if (wasOpen && navigation.contains(link)) {
    destination.tabIndex = -1;
    destination.focus({ preventScroll: true });
  }
  markCurrent(destination.id);
  fire(link);
});

if ('IntersectionObserver' in window) {
  const entryObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        target.classList.add('arrived');
        entryObserver.unobserve(target);
      }
    }
  }, { threshold: .12 });
  for (const section of sections.slice(1)) entryObserver.observe(section);
}

let scrollScheduled = false;
function currentSection() {
  const headerHeight = find('.header').getBoundingClientRect().height;
  const threshold = headerHeight + Math.min(innerHeight * .24, 160);
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= threshold) current = section;
  }
  if (Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1) current = sections.at(-1);
  return current;
}
function updateCurrent() {
  markCurrent(currentSection().id);
  scrollScheduled = false;
}
addEventListener('scroll', () => {
  if (!scrollScheduled) requestAnimationFrame(updateCurrent);
  scrollScheduled = true;
}, { passive: true });
addEventListener('resize', updateCurrent);
updateCurrent();

const backToTop = find('#back-to-top');
const topReturnDuration = 580;
let topFrame;
let returningToTop = false;

function showTopControl() {
  const visible = returningToTop || scrollY > 100;
  backToTop.classList.toggle('visible', visible);
  backToTop.tabIndex = visible ? 0 : -1;
}

function stopTopReturn() {
  cancelAnimationFrame(topFrame);
  returningToTop = false;
  document.documentElement.removeAttribute('data-top-return');
  backToTop.classList.remove('backspinning');
  showTopControl();
}

function returnToTop() {
  if (returningToTop || scrollY <= 0) return;
  playBackspin();
  returningToTop = true;
  document.documentElement.setAttribute('data-top-return', '');
  backToTop.classList.add('backspinning');
  let startY;
  let start;
  let previousY;

  function move(now) {
    // A touch activation can settle focus scrolling before the first frame.
    startY ??= scrollY;
    start ??= now;
    if (previousY !== undefined && Math.abs(scrollY - previousY) > 3) {
      stopTopReturn();
      return;
    }
    const progress = motion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / topReturnDuration));
    scrollTo(0, startY * Math.pow(1 - progress, 3));
    previousY = scrollY;
    if (progress < 1) {
      topFrame = requestAnimationFrame(move);
      return;
    }
    if (scrollY === 0) {
      if (document.activeElement === backToTop) {
        const home = find('#home');
        home.tabIndex = -1;
        home.focus({ preventScroll: true });
      }
      dispatchEvent(new Event('animals:replay-opening'));
    }
    stopTopReturn();
  }

  if (motion.matches) move(performance.now());
  else topFrame = requestAnimationFrame(move);
}

backToTop.addEventListener('click', returnToTop);
backToTop.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' && event.button === 0) warmNavigationAudio();
});
addEventListener('scroll', showTopControl, { passive: true });
addEventListener('pageshow', showTopControl);
addEventListener('wheel', () => {
  if (returningToTop) stopTopReturn();
}, { passive: true, capture: true });
document.addEventListener('pointerdown', event => {
  if (returningToTop && !backToTop.contains(event.target)) stopTopReturn();
}, { passive: true });
document.addEventListener('keydown', event => {
  const scrollingKey = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Escape'].includes(event.key);
  if (returningToTop && (scrollingKey || (event.key === ' ' && event.target !== backToTop))) stopTopReturn();
});
showTopControl();

const artistSection = find('#artists');
const panel = find('#artist-panel');
const artistName = find('#artist-name');
const artistLabel = find('#artist-label');
const artistBio = find('#artist-bio');
const jog = find('.deck-jog');
const jogRotor = find('.deck-jog-rotor');
const jogTicks = find('.deck-jog-ticks');
const tempoFader = find('#tempo-fader');
const tempoValue = find('#tempo-value');
const horizontalTempo = matchMedia('(max-width: 580px)');

function syncTempoOrientation() {
  tempoFader.setAttribute('aria-orientation', horizontalTempo.matches ? 'horizontal' : 'vertical');
}

syncTempoOrientation();
horizontalTempo.addEventListener?.('change', syncTempoOrientation);
let jogRate = 1;
let jogRateFrame;

function syncTempo() {
  const percent = tempoFader.valueAsNumber;
  const value = (percent > 0 ? '+' : '') + percent + '%';
  tempoValue.textContent = value;
  tempoFader.setAttribute('aria-valuetext', value);
  setCallRate(1 + percent / 100);
  const rate = percent < 0 ? Math.pow(0.15, -percent / 50) : Math.pow(6, percent / 50);
  cancelAnimationFrame(jogRateFrame);
  const startRate = jogRate;
  const start = performance.now();
  const idle = jogTicks.getAnimations().find(animation => animation.animationName === 'deck-jog-idle');
  if (!idle) {
    jogRate = rate;
    return;
  }
  function ramp(now) {
    const fraction = Math.min(1, Math.max(0, (now - start) / 160));
    jogRate = fraction === 1 ? rate : startRate + (rate - startRate) * fraction;
    idle.updatePlaybackRate(jogRate);
    if (fraction < 1) jogRateFrame = requestAnimationFrame(ramp);
  }
  jogRateFrame = requestAnimationFrame(ramp);
}

tempoFader.value = 0;
tempoFader.addEventListener('input', syncTempo);
tempoFader.addEventListener('keydown', event => {
  if (horizontalTempo.matches || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
  event.preventDefault();
  if (event.key === 'ArrowUp') tempoFader.stepDown();
  else tempoFader.stepUp();
  syncTempo();
});
find('#tempo-reset').addEventListener('click', () => {
  tempoFader.value = 0;
  syncTempo();
});

const artistDisc = find('#artist-disc');
const audioStatus = find('#artist-audio-status');
const artistArt = find('#artist-art');
let artRequest = 0;
const artistStageLabel = find('#artist-stage-label');
const signal = find('#signal-wave');
const waveform = find('#live-wave');
const waveHead = find('#wave-head');
const signalTime = find('#signal-time');
const meterChannels = [...document.querySelectorAll('.meter-channel')];
const samples = new Float32Array(256);
const levels = new Float32Array(2);
let meterFrame;
let drawnBuffer;
let seekPosition = null;
let dragPosition = null;
let seekPointer = null;
let displayedPosition = 0;

function renderPosition(progress, showHead) {
  displayedPosition = progress;
  const duration = drawnBuffer?.duration ?? 0;
  const seconds = Math.floor(duration * progress);
  const time = '00:' + String(seconds).padStart(2, '0');
  if (signalTime.textContent !== time) signalTime.textContent = time;
  const percent = progress * 100;
  if (showHead) {
    // Leave one SVG user unit inside the right edge at the end of the track.
    waveHead.setAttribute('x', percent + '%');
    waveHead.setAttribute('transform', progress === 1 ? 'translate(-1 0)' : '');
  }
  signal.classList.toggle('show-head', showHead);
  const value = String(Math.round(percent));
  if (signal.getAttribute('aria-valuenow') !== value) signal.setAttribute('aria-valuenow', value);
}

function seekFromPointer(event) {
  const bounds = signal.getBoundingClientRect();
  return Math.max(0, Math.min(1, (event.clientX - bounds.left - signal.clientLeft) / signal.clientWidth));
}

function commitSeek(position) {
  seekPosition = position;
  renderPosition(position, true);
  if (getSettings().enabled) audition(selected, position);
}

signal.addEventListener('pointerdown', event => {
  if (!drawnBuffer || seekPointer !== null || event.button !== 0) return;
  seekPointer = event.pointerId;
  signal.setPointerCapture(seekPointer);
  dragPosition = seekFromPointer(event);
  renderPosition(dragPosition, true);
});
signal.addEventListener('pointermove', event => {
  if (event.pointerId !== seekPointer) return;
  dragPosition = seekFromPointer(event);
  renderPosition(dragPosition, true);
});
signal.addEventListener('pointerup', event => {
  if (event.pointerId !== seekPointer) return;
  seekPointer = dragPosition = null;
  commitSeek(seekFromPointer(event));
});
function cancelSeek(event) {
  if (event.pointerId !== seekPointer) return;
  seekPointer = dragPosition = null;
  const progress = readCallSignal(samples, levels);
  renderPosition(seekPosition ?? progress ?? 0, seekPosition !== null || progress !== null);
}
signal.addEventListener('pointercancel', cancelSeek);
signal.addEventListener('lostpointercapture', cancelSeek);
signal.addEventListener('keydown', event => {
  if (!drawnBuffer) return;
  const targets = { Home: 0, End: 1, ArrowLeft: displayedPosition - .05, ArrowRight: displayedPosition + .05,
    ArrowDown: displayedPosition - .05, ArrowUp: displayedPosition + .05 };
  const position = targets[event.key];
  if (typeof position !== 'number') return;
  event.preventDefault();
  commitSeek(Math.max(0, Math.min(1, position)));
});

function drawWaveform() {
  const buffer = getCallBuffer(artists[selected]?.sound);
  if (drawnBuffer === buffer) return;
  drawnBuffer = buffer;
  waveform.toggleAttribute('hidden', !buffer);
  signal.classList.toggle('decoded', Boolean(buffer));
  signal.setAttribute('aria-disabled', !buffer);
  if (!buffer) return;

  const data = buffer.getChannelData(0);
  const paths = ['', '', ''];
  const columns = 260;
  const span = Math.floor(data.length / columns);
  for (let i = 0; i < columns; i++) {
    let low = 0;
    let change = 0;
    let peak = 0;
    let previous = 0;
    for (let offset = 0; offset < span; offset += 4) {
      const sample = data[i * span + offset];
      peak = Math.max(peak, Math.abs(sample));
      low += Math.abs(sample);
      change += Math.abs(sample - previous);
      previous = sample;
    }
    const height = Math.max(1, Math.min(33, Math.sqrt(peak) * 39));
    const layer = change > low * .85 ? 2 : change > low * .34 ? 1 : 0;
    paths[layer] += `M${i * 2 + 1} ${36 - Math.round(height)}v${2 * Math.round(height)}`;
  }

  waveform.replaceChildren(...paths.map((definition, index) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', definition);
    path.setAttribute('class', ['wave-low', 'wave-mid', 'wave-high'][index]);
    return path;
  }));
}

function renderMeter(progress) {
  const preview = dragPosition ?? seekPosition;
  renderPosition(preview ?? progress ?? 0, preview !== null || progress !== null);
  for (const [index, meter] of meterChannels.entries()) {
    const segments = progress === null ? 0 : Math.ceil(levels[index] * 15);
    meter.style.setProperty('--level', segments / 15 * 100 + '%');
  }
  jog.classList.toggle('playing', progress !== null);
  if (progress !== null) jog.style.setProperty('--play-position', progress * 100);
  jog.style.setProperty('--signal-energy', progress === null ? 0 : Math.max(levels[0], levels[1]));
  panel.classList.toggle('on-air', progress !== null);
}

function updateMeter() {
  const progress = readCallSignal(samples, levels);
  renderMeter(progress);
  meterFrame = progress === null ? undefined : requestAnimationFrame(updateMeter);
}

function audition(index, position = null) {
  if (position === null) {
    seekPosition = dragPosition = seekPointer = null;
  }
  cancelAnimationFrame(meterFrame);
  meterFrame = undefined;
  renderMeter(null);
  audioStatus.textContent = '';
  const artist = artists[index];
  const requested = playCall(artist?.sound, () => {
    seekPosition = null;
    if (meterFrame === undefined) meterFrame = requestAnimationFrame(updateMeter);
    requestAnimationFrame(drawWaveform);
  }, () => {
    audioStatus.textContent = '音声を再生できませんでした。もう一度押してください。';
  }, artist?.peakGain, position === null ? 0 : drawnBuffer.duration * position);
  if (!requested && !getSettings().enabled) {
    audioStatus.textContent = '鳴き声を聴くにはSOUNDをオンにしてください。';
  }
}

const artistTabs = find('#artist-tabs');
const tabs = artists.map(artist => {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = 'pad';
  tab.id = 'artist-' + artist.id;
  tab.textContent = artist.symbol;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  tab.style.setProperty('--cue', artist.color);
  artistTabs.append(tab);
  return tab;
});
let selected = -1;
let deckAnimations = [];
let imageReveal;
let scrambleTimer;
let scrambleEnd;
const scrambleDuration = 330;
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
const scrambleGlyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&!?+*';

const artistTitle = artistName.parentElement;

function fitArtistName() {
  const width = artistTitle.getBoundingClientRect().width;
  if (width <= 0) return;
  artistName.style.removeProperty('font-size');
  const range = document.createRange();
  range.selectNodeContents(artistName);
  const naturalWidth = range.getBoundingClientRect().width;
  if (naturalWidth <= width) return;

  const baseSize = parseFloat(getComputedStyle(artistTitle).fontSize);
  let size = baseSize * (width - .5) / naturalWidth;
  artistName.style.fontSize = size + 'px';
  // Font rounding can differ between sizes; verify the result using the rendered text.
  const fittedWidth = range.getBoundingClientRect().width;
  if (fittedWidth > width) {
    size *= (width - .5) / fittedWidth;
    artistName.style.fontSize = size + 'px';
  }
}

if ('ResizeObserver' in window) {
  let previousWidth;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === previousWidth) return;
    previousWidth = entry.contentRect.width;
    fitArtistName();
  }).observe(artistTitle);
}
addEventListener('resize', fitArtistName);
document.fonts?.ready.then(fitArtistName);

function finishScramble() {
  clearInterval(scrambleTimer);
  clearTimeout(scrambleEnd);
  if (artistLabel.firstElementChild) artistLabel.textContent = artistLabel.textContent;
  // Retain the DJ glyph runs so the final frame keeps its measured width.
  for (const letter of artistName.children) {
    letter.removeAttribute('data-glyph');
    letter.removeAttribute('class');
  }
}

function scrambleArtist(symbol, name) {
  finishScramble();
  artistLabel.textContent = symbol;
  artistName.textContent = name;
  artistName.setAttribute('aria-label', name);
  if (motion.matches) return;

  const labels = [[artistLabel, symbol], [artistName, name]].map(([title, text]) => {
    const characters = segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
    const letters = characters.map(character => {
      const letter = document.createElement('span');
      letter.className = 'scramble-letter';
      letter.textContent = character;
      return letter;
    });
    title.replaceChildren(...letters);
    return letters;
  });

  const start = performance.now();
  function update() {
    const progress = (performance.now() - start) / scrambleDuration;
    if (progress >= 1) {
      finishScramble();
      return;
    }
    for (const letters of labels) {
      const fixed = Math.floor(letters.length * progress);
      letters.forEach((letter, index) => {
        if (index < fixed || !letter.textContent.trim()) delete letter.dataset.glyph;
        else letter.dataset.glyph = scrambleGlyphs[Math.floor(Math.random() * scrambleGlyphs.length)];
      });
    }
  }
  update();
  scrambleTimer = setInterval(update, 25);
  scrambleEnd = setTimeout(finishScramble, scrambleDuration);
}

function animateSelection(angle) {
  const easing = 'cubic-bezier(.19,1,.22,1)';
  const from = `rotate(${angle}rad)`;
  jogRotor.style.transform = from;
  deckAnimations = [
    jogRotor.animate([{ transform: from }, { transform: `rotate(${angle + 2 * Math.PI}rad)` }], { duration: 560, easing }),
    artistBio.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 105, duration: 435, easing: 'ease-out', fill: 'backwards' }),
  ];
}

function selectArtist(index, animate = true) {
  if (selected === index) return;
  selected = index;
  requestAnimationFrame(drawWaveform);
  let angle = 0;
  const animateDeck = animate && !motion.matches;
  if (animateDeck) {
    const transform = getComputedStyle(jogRotor).transform;
    if (transform !== 'none') {
      const matrix = new DOMMatrixReadOnly(transform);
      angle = Math.atan2(matrix.b, matrix.a);
    }
  }
  for (const animation of deckAnimations) animation.cancel();
  imageReveal?.cancel();
  if (animateDeck) animateSelection(angle);
  const artist = artists[index];
  const tab = tabs[index];
  for (const item of tabs) {
    item.tabIndex = item === tab ? 0 : -1;
    item.setAttribute('aria-selected', item === tab);
  }
  panel.setAttribute('aria-labelledby', tab.id);
  artistSection.style.setProperty('--cue', artist.color);
  document.documentElement.style.setProperty('--stage-tone', artist.color);
  artistStageLabel.textContent = artist.symbol;
  artistStageLabel.hidden = Boolean(artist.image);
  artistArt.hidden = !artist.image;
  const request = ++artRequest;
  if (artist.image) {
    const nextImage = new Image();
    nextImage.src = artist.image;
    nextImage.decode().then(() => {
      if (request !== artRequest) return;
      artistArt.src = nextImage.src;
      if (animate && !motion.matches) {
        imageReveal = artistArt.animate([
          { opacity: .28, transform: 'scale(.94)', filter: 'blur(6px)' },
          { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' },
        ], { duration: 510, easing: 'cubic-bezier(.19,1,.22,1)' });
      }
    }).catch(() => {
      if (request !== artRequest) return;
      artistStageLabel.hidden = false;
      artistArt.hidden = true;
    });
  }
  artistDisc.setAttribute('aria-label', artist.symbol + 'の鳴き声を再生');
  signalTime.textContent = '00:00';
  const availability = artist.sound ? '' : '鳴き声音源は準備中';
  artistBio.textContent = [artist.bio, availability].filter(Boolean).join(' · ');
  const multiline = artistBio.textContent.includes('\n');
  artistBio.parentElement.classList.toggle('has-long-bio', multiline);
  scrambleArtist(artist.symbol, 'DJ - ' + artist.name);
  fitArtistName();
  if (multiline) {
    artistBio.tabIndex = 0;
    artistBio.scrollTop = 0;
  } else {
    artistBio.removeAttribute('tabindex');
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    audition(index);
    selectArtist(index);
    fire(tab);
  });
  tab.addEventListener('keydown', event => {
    const destinations = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    const next = destinations[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    tabs[next].focus();
    audition(next);
    selectArtist(next);
  });
});
motion.addEventListener?.('change', event => {
  syncTempo();
  if (!event.matches) return;
  finishScramble();
  for (const animation of deckAnimations) animation.cancel();
  imageReveal?.cancel();
});
if (tabs.length) selectArtist(0, false);
preloadCalls(artists.map(artist => artist.sound), drawWaveform);
artistDisc.addEventListener('click', () => audition(selected));
artistName.addEventListener('click', () => {
  fire(artistName);
  audition(selected);
});

function renderList(selector, entries, pending = '') {
  if (!entries.length) return;
  const rows = entries.map(({ title, date, description, url }) => {
    const row = document.createElement('li');
    if (date) {
      const time = document.createElement('time');
      time.dateTime = date;
      time.textContent = date;
      row.append(time);
    }
    let href;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') href = parsed.href;
    } catch { /* An unpublished URL has no link. */ }
    if (href) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = title + ' ↗';
      row.append(link);
    } else {
      row.append(title + pending);
    }
    if (description) {
      const body = document.createElement('p');
      body.textContent = description;
      row.append(body);
    }
    return row;
  });
  find(selector).replaceChildren(...rows);
}
renderList('#event-list', events);
renderList('#news-list', news);
renderList('#link-list', links, ' — URL公開準備中');

for (const { src, alt, caption } of gallery) {
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.src = src;
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  const label = document.createElement('figcaption');
  label.textContent = caption;
  figure.append(image, label);
  find('#gallery-list').append(figure);
}
