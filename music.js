import { service, playerSource } from './services.js';

const catalog = document.querySelector('.catalog');
const player = document.getElementById('player');
const expand = document.getElementById('expand');
const services = player.querySelector('.services');
const media = document.getElementById('media');
const notes = document.getElementById('notes');
const panel = document.getElementById('panel');
let current;
let preferred;
let trigger;

function iconLink(link) {
  const { icon, src, audio } = service(link.href);
  const embed = src || audio;
  link.dataset.icon = icon;
  if (embed) link.dataset.player = '';
  const name = link.textContent.trim();
  link.title = embed ? name : name + ' ↗';
  link.setAttribute('aria-label', embed ? name + ' im Player' : name + ' in neuem Tab');
  link.target = '_blank';
  link.rel = 'noopener';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', 'static/img/services.svg#' + icon);
  svg.append(use);
  link.replaceChildren(svg);
}

function minimize(collapsed) {
  panel.hidden = collapsed;
  expand.setAttribute('aria-expanded', String(!collapsed));
  expand.title = collapsed ? 'Player öffnen' : 'Player verkleinern';
}

function stop() {
  media.querySelector('audio')?.pause();
  media.replaceChildren();
  player.querySelector('[aria-current]')?.removeAttribute('aria-current');
}

function play(link, auto = false) {
  const source = playerSource(link.href);
  if (!source) return false;
  stop();
  link.setAttribute('aria-current', 'true');
  if (source.src) {
    const frame = document.createElement('iframe');
    frame.title = link.title || link.textContent;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.height = source.height;
    frame.src = source.src;
    media.append(frame);
  } else {
    const audio = new Audio();
    audio.controls = true;
    audio.preload = 'none';
    audio.src = source.audio;
    audio.onerror = () => audio.replaceWith('Hörprobe nicht verfügbar.');
    media.append(audio);
    if (auto) audio.play().catch(() => { /* The native play control remains available. */ });
  }
  const direct = document.createElement('a');
  direct.href = link.href;
  direct.target = '_blank';
  direct.rel = 'noopener';
  direct.textContent = (link.title || link.textContent) + ' ↗';
  media.append(direct);
  return true;
}

function openPlayer(article, source) {
  trigger = source;
  const changed = current !== article;
  if (changed) {
    stop();
    current?.classList.remove('selected');
    current = article;
    article.classList.add('selected');
    expand.querySelector('span').textContent = article.querySelector('strong').textContent;
    services.replaceChildren(...article.querySelector('.services').cloneNode(true).children);
    const info = article.querySelector('.info').cloneNode(true);
    const list = info.querySelector('ol');
    if (list.childElementCount && services.querySelector('[data-player]')) {
      const songs = document.createElement('details');
      const heading = document.createElement('summary');
      heading.textContent = 'Titelliste (' + list.childElementCount + ')';
      list.replaceWith(songs);
      songs.append(heading, list);
    }
    notes.replaceChildren(info);
    panel.scrollTop = 0;
  }
  player.hidden = false;
  minimize(false);
  const links = Array.from(services.querySelectorAll('[data-player]'));
  const chosen = links.find(link => link.href === source.href);
  if (chosen) preferred = chosen.dataset.icon;
  if (changed || chosen) {
    const selected = notes.querySelector('[data-start] a');
    const start = playerSource(selected?.href)?.track && selected;
    const favorite = links.find(a => a.dataset.icon === preferred);
    const candidates = [chosen, start, favorite, ...links, ...notes.querySelectorAll('a')];
    const link = candidates.find(a => a && playerSource(a.href));
    if (link && !link.hasAttribute('aria-current')) play(link, link === chosen || link === start);
  }
  expand.focus({ preventScroll: true });
}

for (const link of catalog.querySelectorAll('.services a')) iconLink(link);
for (const summary of catalog.querySelectorAll('summary')) {
  const card = summary.closest('article');
  if (card.querySelector('[data-player], .info a')) summary.classList.add('playable');
  summary.setAttribute('aria-controls', 'player');
  summary.setAttribute('aria-label', summary.querySelector('strong').textContent + ' – Titel und Infos öffnen');
}

catalog.addEventListener('click', event => {
  const source = event.target.closest('summary, .services a');
  if (!source || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (source.href && !source.hasAttribute('data-player')) return;
  event.preventDefault();
  openPlayer(source.closest('article'), source);
});

player.addEventListener('click', event => {
  const link = event.target.closest('.services a, .info a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (link.hasAttribute('aria-current') && services.contains(link)) return event.preventDefault();
  if (!play(link, true)) return;
  event.preventDefault();
  if (services.contains(link)) preferred = link.dataset.icon;
  panel.scrollTop = 0;
});

function closePlayer() {
  stop();
  player.hidden = true;
  current.classList.remove('selected');
  current = null;
  trigger.focus({ preventScroll: true });
}

expand.onclick = () => minimize(expand.getAttribute('aria-expanded') === 'true');
document.getElementById('close').onclick = closePlayer;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !player.hidden) closePlayer();
});
