import { artists, events, news, gallery, links } from './content.js';
import { getSettings, updateSettings, preloadCalls, unlockAudio, playCall } from './audio.js';

const find = selector => document.querySelector(selector);
const menuButton = find('.menu-toggle');
const navigation = find('#navigation');
const fxButton = find('#fx-toggle');
const fxPanel = find('#fx-panel');
const toggle = find('#fx-enabled');
const level = find('#fx-level');
const transition = find('.transition');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function fire(element) {
  element.classList.remove('firing');
  requestAnimationFrame(() => {
    element.classList.add('firing');
    setTimeout(() => element.classList.remove('firing'), 170);
  });
}

function syncFx() {
  const { enabled, level: volume } = getSettings();
  toggle.checked = enabled;
  level.value = volume;
  find('#fx-value').textContent = volume + '%';
  find('#fx-state').textContent = enabled ? 'ON' : 'OFF';
  find('.fx').dataset.enabled = enabled;
}

function setMenu(open) {
  navigation.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open);
}

function setFx(open) {
  fxPanel.hidden = !open;
  fxButton.setAttribute('aria-expanded', open);
}

menuButton.addEventListener('click', () => {
  const open = !navigation.classList.contains('open');
  setFx(false);
  setMenu(open);
  fire(menuButton);
});
fxButton.addEventListener('click', () => {
  const open = fxPanel.hidden;
  setMenu(false);
  setFx(open);
  fire(fxButton);
});
toggle.addEventListener('change', () => {
  updateSettings({ enabled: toggle.checked });
  if (toggle.checked) void unlockAudio()?.catch(() => {});
  syncFx();
  fire(fxButton);
});
level.addEventListener('input', () => {
  updateSettings({ level: level.valueAsNumber });
  syncFx();
});
level.addEventListener('change', () => fire(fxButton));
syncFx();

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (!fxPanel.hidden) {
    setFx(false);
    fxButton.focus();
    fire(fxButton);
  } else if (navigation.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
    fire(menuButton);
  }
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.fx')) setFx(false);
  if (!event.target.closest('#navigation, .menu-toggle')) setMenu(false);
});

const sections = [...document.querySelectorAll('main section')];
const navLinks = [...navigation.querySelectorAll('a')];
function markCurrent(id) {
  for (const link of navLinks) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let transitionTimer;
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (!link.getAttribute('href').startsWith('#')) {
    fire(link);
    return;
  }
  const destination = sections.find(section => '#' + section.id === link.hash);
  if (!destination) return;
  const wasOpen = navigation.classList.contains('open');
  setMenu(false);
  setFx(false);
  if (wasOpen && navigation.contains(link)) {
    destination.tabIndex = -1;
    destination.focus({ preventScroll: true });
  }
  markCurrent(destination.id);
  fire(link);
  if (!motion.matches) {
    clearTimeout(transitionTimer);
    transition.classList.remove('playing');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      transition.classList.add('playing');
      transitionTimer = setTimeout(() => transition.classList.remove('playing'), 540);
    }));
  }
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
function updateCurrent() {
  const headerHeight = find('.header').getBoundingClientRect().height;
  const threshold = headerHeight + Math.min(innerHeight * .24, 160);
  let current = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= threshold) current = section;
  }
  if (Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1) current = sections.at(-1);
  markCurrent(current.id);
  scrollScheduled = false;
}
addEventListener('scroll', () => {
  if (!scrollScheduled) requestAnimationFrame(updateCurrent);
  scrollScheduled = true;
}, { passive: true });
addEventListener('resize', updateCurrent);
updateCurrent();

const artistSection = find('#artists');
const panel = find('#artist-panel');
const artistName = find('#artist-name');
const artistArt = find('#artist-art');
const heroArt = find('#hero-art');
let artRequest = 0;
const artistStageLabel = find('#artist-stage-label');
const shockwave = find('.shockwave');
let burst;

function pulseStage() {
  if (motion.matches) return;
  burst?.cancel();
  burst = shockwave.animate([
    { opacity: .62, transform: 'scale(.46)' },
    { opacity: 0, transform: 'scale(1.20)' },
  ], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' });
}

function audition(index) {
  if (!playCall(artists[index]?.sound, pulseStage)) pulseStage();
}

const heroLogo = find('.stage-logo');
let logoRipple;
heroLogo.addEventListener('click', () => {
  if (motion.matches) return;
  logoRipple?.cancel();
  logoRipple = heroLogo.animate([
    { boxShadow: '0 0 0 0 color-mix(in srgb, var(--stage-tone), transparent 35%)' },
    { boxShadow: '0 0 0 22px transparent' },
  ], { duration: 580, easing: 'ease-out' });
});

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
let crossfade;
let outgoing;
const artistCopy = panel.firstElementChild;

function fadeArtist() {
  crossfade?.cancel();
  outgoing?.remove();
  const previous = artistCopy.cloneNode(true);
  previous.classList.add('artist-outgoing');
  previous.setAttribute('aria-hidden', 'true');
  previous.inert = true;
  previous.style.setProperty('--cue', artistSection.style.getPropertyValue('--cue'));
  for (const element of previous.querySelectorAll('[id]')) element.removeAttribute('id');
  panel.append(previous);
  outgoing = previous;
  const fade = { duration: 260, easing: 'ease-out' };
  previous.animate([{ opacity: 1 }, { opacity: 0 }], fade).onfinish = () => previous.remove();
  crossfade = artistCopy.animate([{ opacity: 0 }, { opacity: 1 }], fade);
}

function selectArtist(index, animate = true) {
  if (selected === index) return;
  selected = index;
  if (animate && !motion.matches && artistCopy.animate) fadeArtist();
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
      for (const image of [artistArt, heroArt]) {
        image.src = nextImage.src;
        if (animate && !motion.matches) {
          image.animate([{ opacity: .22 }, { opacity: 1 }], { duration: 430, easing: 'ease-out' });
        }
      }
    }).catch(() => {
      if (request !== artRequest) return;
      artistStageLabel.hidden = false;
      artistArt.hidden = true;
    });
  }
  find('#artist-label').textContent = artist.symbol;
  artistName.textContent = 'DJ - ' + artist.name;
  const availability = artist.sound ? '' : '鳴き声音源は準備中';
  find('#artist-bio').textContent = [artist.bio, availability].filter(Boolean).join(' · ');
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    selectArtist(index);
    fire(tab);
    audition(index);
  });
  tab.addEventListener('keydown', event => {
    const destinations = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    const next = destinations[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    tabs[next].focus();
    selectArtist(next);
    audition(next);
  });
});
if (tabs.length) selectArtist(0, false);
preloadCalls(artists.map(artist => artist.sound));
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
