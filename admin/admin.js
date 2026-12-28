import { schemas } from './schema.js';
import { changed, createForm, openEditor, listHeader, searchable, valuesOf } from './editor.js';
import { readRelease, addCollections, saveRelease } from './release.js';
import { today, updateCalendar, showMonths } from '../calendar.js';
import { dateLabel, displayDate, parseDate, sortedDates, renderDates, readEvents } from './dates.js';
import { groups, menuLinks, pageEditor, savePage } from './pages.js';
import { signIn, publish, forgetToken } from './github.js';
import { photosOf, uploadPhotos } from './photos.js';
import { readLocal, saveLocal } from './local.js';

const get = id => document.getElementById(id);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const login = get('login');
const dashboard = get('dashboard');
const status = get('status');
const sheet = get('sheet');
const form = createForm('editor', update);
const container = form.querySelector('.fields');
const settings = get('settings');
const search = get('search');
const preview = get('preview');
const frame = preview.querySelector('iframe');
sheet.append(form);
const browse = get('browse');
const items = get('items');
const tabs = document.querySelectorAll('[data-view]');
let page, events, view, index, previewTimer;

for (const button of document.querySelectorAll('[data-setting]')) {
  const id = button.dataset.setting;
  button.textContent = groups[id][0];
  button.onclick = () => edit(id);
}

function report(message = '', error = false) {
  status.classList.toggle('error', error);
  status.textContent = message;
}
async function run(action) {
  sheet.inert = dashboard.inert = login.inert = true;
  report('Bitte warten …');
  let focus;
  try {
    focus = await action();
  } catch (error) {
    if (!page) forgetToken();
    report(error.message, true);
    if (error.field) focus = form.elements.namedItem(error.field);
  } finally {
    sheet.inert = dashboard.inert = login.inert = false;
    focus?.focus();
  }
}

function openSite(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (doc.documentElement.dataset.webmaster !== '3' || !doc.querySelector('.catalog') || !doc.getElementById('dates-list')) {
    throw Error('Die Website ist mit dieser Webmaster-Version nicht kompatibel.');
  }
  events = readEvents(doc);
  page = doc;
  login.hidden = true;
  dashboard.hidden = false;
  show('dates');
}

function filter() {
  const terms = searchable(search.value.trim()).split(/\s+/);
  let count = 0;
  for (const row of items.children) {
    row.hidden = !terms.every(term => row.dataset.search.includes(term));
    if (!row.hidden) count++;
  }
  get('empty').hidden = count > 0;
  listHeader(browse, view, count);
  return count;
}

function entry(i, title, when, details, image, keywords, past = false) {
  const row = items.insertRow();
  row.dataset.index = i;
  const first = row.insertCell();
  first.textContent = when;
  if (past) first.appendChild(document.createElement('small')).textContent = 'Archiv';
  const content = row.insertCell();
  const button = document.createElement('button');
  button.textContent = title;
  button.title = schemas[view].edit;
  if (image) {
    const thumb = new Image();
    thumb.src = '../' + image;
    thumb.loading = 'lazy';
    thumb.alt = '';
    button.prepend(thumb);
  }
  content.append(button);
  if (details != null) row.insertCell().textContent = details;
  row.dataset.search = searchable([title, when, details, keywords].join(' '));
  row.classList.toggle('past', past);
  row.onclick = () => {
    button.focus({ preventScroll: true });
    edit(i);
  };
}

function closeEditor() {
  clearTimeout(previewTimer);
  preview.open = false;
  frame.contentDocument?.body?.replaceChildren();
  sheet.close();
  get('mode').after(status);
  container.replaceChildren();
  report();
}

function show(next, selected) {
  if (view !== next) search.value = '';
  view = next;
  get('website').href = '../' + ({ dates: '#termine', records: '#musik' }[view] || '');
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.view === view);
  closeEditor();
  settings.hidden = view !== 'pages';
  document.querySelector('[data-setting=menu]').hidden = settings.hidden;
  items.replaceChildren();
  const schema = schemas[view];
  get('columns').replaceChildren();
  for (const title of schema.columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = title;
    get('columns').append(th);
  }
  search.placeholder = schema.search;
  if (view === 'pages') {
    entry('hallo', groups.hallo[0], 'Start');
    menuLinks(page).forEach((link, i) => {
      const id = link.hash.slice(1);
      const section = page.getElementById(id);
      entry(id, link.textContent, String(i + 1), null, null, section.querySelector('h1,h2').textContent);
    });
  } else if (view === 'dates') {
    const day = today();
    const rows = events.map((event, i) => ({ event, i, past: event.date < day }));
    rows.sort((a, b) => {
      if (a.past !== b.past) return a.past - b.past;
      return a.past ? b.i - a.i : a.i - b.i;
    });
    for (const { event, i, past } of rows) {
      const date = displayDate(event.date) + (event.time ? '\n' + event.time + ' Uhr' : '');
      const place = [event.city, event.venue].filter(Boolean).join(' · ');
      entry(i, event.name, date, place, event.photos[0], [event.date, dateLabel.format(new Date(event.date)), event.performers].join(' '), past);
    }
  } else {
    page.querySelectorAll('.catalog article').forEach((album, i) => {
      const year = album.querySelector('time').textContent;
      const title = album.querySelector('strong').textContent;
      const artist = album.querySelector('b').textContent;
      entry(i, title, year, artist, album.querySelector('img')?.getAttribute('src'), album.textContent);
    });
  }
  const count = filter();
  const saved = items.querySelector('[data-index="' + selected + '"]');
  if (search.value && (saved?.hidden || !count)) {
    search.value = '';
    filter();
  }
  if (saved) return saved.querySelector('button');
  window.scrollTo(0, 0);
}

function edit(i) {
  index = i;
  form.prepend(status);
  const options = view === 'pages' ? pageEditor(page, i) : {};
  if (view === 'dates') options.data = events[i];
  if (view === 'records') {
    options.data = readRelease(page.querySelector('.catalog').children[i]);
    options.setup = fields => addCollections(fields, options.data);
  }
  container.classList.toggle('grid', !options.render);
  openEditor(form, view, {
    ...options,
    save: () => run(save),
    remove: () => run(() => save(true)),
    cancel: closeEditor
  });
  update();
}

function draft({ remove = false, previewing = false } = {}) {
  let selected;
  const photos = photosOf(container);
  const paths = photos.map(photo => (previewing && photo.preview) || photo.path);
  const doc = page.cloneNode(true);
  if (view === 'pages') selected = savePage(doc, index, container, paths[0], remove);
  if (view === 'records') {
    const catalog = doc.querySelector('.catalog');
    if (remove) catalog.children[index].remove();
    else {
      const article = saveRelease(doc, index, container, paths[0]);
      selected = Array.from(catalog.children).indexOf(article);
      if (previewing) {
        article.querySelector('details').open = true;
        catalog.replaceChildren(article);
      }
    }
  }
  if (view === 'dates') {
    const next = events.slice();
    const values = { ...valuesOf(container), photos: paths };
    values.date = parseDate(values.date);
    if (remove) next.splice(index, 1);
    else next[index ?? next.length] = values;
    renderDates(doc.getElementById('dates-list'), sortedDates(previewing ? [values] : next));
    if (!remove) selected = next.indexOf(values);
    doc.getElementById('no-dates').hidden = next.length > 0;
  }
  return { doc, selected };
}

function showPreview() {
  if (!preview.open) return;
  if (!frame.srcdoc) {
    frame.srcdoc = frame.dataset.document;
    return;
  }
  const previewDoc = frame.contentDocument;
  if (previewDoc?.readyState !== 'complete') return;
  const body = previewDoc.body;
  if (!previewDoc.styleSheets.length) {
    body.textContent = 'Die Gestaltung konnte nicht geladen werden. Bitte die Verbindung prüfen.';
    return;
  }
  try {
    const { doc, selected } = draft({ previewing: true });
    const targets = { dates: '#termine', records: '#musik', menu: 'header, #hallo', logo: 'header, #hallo', footer: 'header, footer' };
    const target = targets[view === 'pages' ? selected : view] || '#' + selected;
    if (view === 'pages' && index === 'info') {
      const title = doc.createElement('h1');
      title.textContent = doc.title;
      body.replaceChildren(title, doc.querySelector('meta[name=description]').content);
      return;
    }
    if (target === '#termine') {
      const list = view === 'dates' ? doc.getElementById('dates-list') : updateCalendar(doc);
      const month = view === 'dates' ? list.querySelector('time').dateTime.slice(0, 7) : undefined;
      showMonths(list, today(), month);
    }
    doc.body.replaceChildren(...doc.querySelectorAll(target));
    doc.querySelectorAll('script, iframe').forEach(element => element.remove());
    for (const img of doc.images) img.src = new URL(img.getAttribute('src'), new URL('../', location.href));
    body.replaceChildren(...doc.body.children);
  } catch (error) {
    body.textContent = error.message;
  }
}

frame.onload = () => {
  // Keep the frame on the draft. Scripts and external players stay disabled.
  frame.contentDocument?.addEventListener('click', event => {
    if (event.target.closest('a')) event.preventDefault();
  });
  showPreview();
};

function update() {
  report();
  clearTimeout(previewTimer);
  if (preview.open) previewTimer = setTimeout(showPreview, 180);
}

async function save(remove = false) {
  const { doc, selected } = draft({ remove });
  const nextEvents = view === 'dates' ? readEvents(doc) : events;
  const html = '<!doctype html>\n' + doc.documentElement.outerHTML + '\n';
  const write = local ? saveLocal : publish;
  await write(html, remove ? [] : photosOf(container).filter(photo => photo.preview));
  page = doc;
  events = nextEvents;
  if (local && window.BroadcastChannel) {
    const channel = new BroadcastChannel('geraldino');
    channel.postMessage('saved');
    channel.close();
  }
  const saved = show(view, selected);
  report(local ? 'Lokal gespeichert.' : 'Auf GitHub gespeichert.');
  if (remove) return get('create');
  return saved || document.querySelector('[data-setting="' + selected + '"]');
}

for (const tab of tabs) {
  const name = tab.dataset.view;
  tab.textContent = schemas[name].title;
  tab.onclick = () => { if (name !== view) show(name); };
}
search.oninput = filter;
get('create').onclick = () => edit();
preview.ontoggle = showPreview;

form.onchange = ({ target }) => {
  if (target.files?.length) run(() => uploadPhotos(target));
};

login.onsubmit = event => {
  event.preventDefault();
  const value = get('token').value;
  login.reset();
  run(async () => {
    openSite(await signIn(value));
    try { localStorage.removeItem('geraldino_token'); } catch { /* Storage is disabled. */ }
  });
};
get('logout').onclick = () => {
  forgetToken();
  window.onbeforeunload = null;
  location.reload();
};
window.onbeforeunload = event => {
  if (Array.from(document.querySelectorAll('dialog[open] form')).some(changed)) {
    event.preventDefault();
    event.returnValue = true;
  }
};
window.onpagehide = forgetToken;
window.onpageshow = event => { if (event.persisted) location.reload(); };

if (local) {
  get('mode').textContent = 'Lokal · Änderungen werden im Projektordner gespeichert.';
  get('logout').hidden = true;
  run(async () => openSite(await readLocal()));
} else if (location.protocol === 'https:') {
  login.hidden = false;
  report();
} else report('Webmaster benötigt HTTPS oder localhost.', true);
