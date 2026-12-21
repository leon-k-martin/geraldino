import { playerSource } from '../services.js';
import { schemas } from './schema.js';
import { createForm, openEditor, listHeader, orderButtons, valuesOf } from './editor.js';

const nested = document.getElementById('nested');
const detailForm = createForm('detail');
detailForm.querySelector('.primary').textContent = 'Übernehmen';
nested.append(detailForm);
function closeDetail() {
  nested.close();
  detailForm.querySelector('.fields').replaceChildren();
}
const rowData = new WeakMap();
const text = (node, selector) => node.querySelector(selector)?.textContent || '';
const template = id => document.getElementById(id).content.firstElementChild.cloneNode(true);

export function readRelease(article) {
  if (!article) return;
  const data = { image: article.querySelector('img')?.getAttribute('src') };
  for (const [name, field] of Object.entries(schemas.records.fields)) {
    if (field.selector) data[name] = text(article, field.selector);
  }
  data.service = Array.from(article.querySelectorAll('.services a'), link => ({
    name: link.textContent, url: link.href
  }));
  const tracks = Array.from(article.querySelectorAll('li'));
  data.startSong = tracks.findIndex(row => row.hasAttribute('data-start'));
  data.song = tracks.map(row => ({
    name: text(row, 'span'), duration: text(row, 'time'), url: row.querySelector('a')?.href || '',
    creditText: text(row, 'small')
  }));
  return data;
}

// The marker belongs to the row, so renaming or moving it keeps the selection.
function startPicker(list, title) {
  const label = document.createElement('label');
  label.className = 'start-song';
  const select = document.createElement('select');
  const hint = document.createElement('small');
  label.append(title, select, hint);
  list.before(label);
  select.oninput = () => {
    list.querySelector('[data-start]')?.removeAttribute('data-start');
    if (select.value) list.children[select.value].setAttribute('data-start', '');
  };
  function update() {
    select.replaceChildren(new Option('Automatisch', ''));
    let playable = 0;
    Array.from(list.children).forEach((row, i) => {
      const { name, url } = rowData.get(row);
      const option = new Option((i + 1) + '. ' + name, i);
      if (playerSource(url)?.track) playable++;
      else {
        option.disabled = true;
        option.textContent += url ? ' · kein abspielbarer Lied-Link' : ' · Link fehlt';
        row.removeAttribute('data-start');
      }
      option.selected = row.hasAttribute('data-start');
      select.add(option);
    });
    select.disabled = !playable;
    hint.textContent = playable ? 'Die Dienstsymbole öffnen weiterhin den gewählten Musikdienst.' :
      'Füge einem Lied eine Hörprobe oder einen abspielbaren Link hinzu.';
  }
  return update;
}

function collection(kind, entries, startSong) {
  const section = template('collection');
  const list = section.querySelector('ol');
  const add = section.querySelector('button');
  list.dataset.rows = kind;
  add.onclick = () => edit();
  const title = schemas[kind].start;
  const refreshPicker = title ? startPicker(list, title) : null;
  const snapshot = () => JSON.stringify(Array.from(list.children, row =>
    [rowData.get(row), row.hasAttribute('data-start')]));
  function refresh() {
    listHeader(section, kind, list.childElementCount);
    refreshPicker?.();
  }
  function changed() {
    refresh();
    list.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function edit(row) {
    openEditor(detailForm, kind, {
      data: rowData.get(row),
      cancel: closeDetail,
      save() {
        const target = row || append();
        setRow(target, valuesOf(detailForm));
        finish(target);
      },
      remove() {
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        finish(next);
      }
    });
    function finish(target) {
      changed();
      closeDetail();
      (target?.firstElementChild || add).focus();
    }
  }
  function setRow(row, data) {
    rowData.set(row, data);
    row.querySelector('span').textContent = data.name;
    row.querySelector('small').textContent = data.duration || '';
  }
  function append() {
    const row = document.createElement('li');
    row.innerHTML = '<button type="button"><span></span><small></small></button>';
    row.firstElementChild.onclick = () => edit(row);
    orderButtons(row, changed);
    list.append(row);
    return row;
  }
  for (const data of entries) setRow(append(), data);
  if (title) list.children[startSong]?.setAttribute('data-start', '');
  refresh();
  const original = snapshot();
  section.oninput = () => section.toggleAttribute('data-modified', snapshot() !== original);
  return section;
}

export function addCollections(fields, album) {
  for (const kind of schemas.records.collections) {
    fields.append(collection(kind, album?.[kind] || [], album?.startSong));
  }
}

function setLink(link, href) {
  if (/^https?:\/\//i.test(href)) link.href = href;
  else link.replaceWith(...link.childNodes);
}

export function saveRelease(page, index, container, photo) {
  const catalog = page.querySelector('.catalog');
  const old = catalog.children[index];
  const article = template('entry');
  const values = valuesOf(container);
  for (const [name, field] of Object.entries(schemas.records.fields)) {
    if (!field.selector) continue;
    const target = article.querySelector(field.selector);
    target.textContent = values[name];
    if (!field.required && !target.textContent) target.remove();
  }
  if (!values.publisher) article.querySelector('[itemprop=publisher]').remove();
  const img = article.querySelector('img');
  if (photo) img.src = photo;
  else img.remove();

  const services = article.querySelector('.services');
  for (const row of container.querySelectorAll('[data-rows=service] li')) {
    const { name, url } = rowData.get(row);
    const link = document.createElement('a');
    link.setAttribute('itemprop', 'sameAs');
    link.textContent = name;
    setLink(link, url);
    if (link.hasAttribute('href')) services.append(link);
  }
  const list = article.querySelector('ol');
  for (const row of container.querySelectorAll('[data-rows=song] li')) {
    const { name, duration, url, creditText } = rowData.get(row);
    const track = template('recording');
    track.toggleAttribute('data-start', row.hasAttribute('data-start'));
    track.querySelector('span').textContent = name;
    setLink(track.querySelector('a'), url);
    const time = track.querySelector('time');
    if (duration) {
      const [m, s] = duration.split(':');
      time.dateTime = 'PT' + Number(m) + 'M' + Number(s) + 'S';
      time.textContent = duration;
    } else time.remove();
    const small = track.querySelector('small');
    if (creditText) small.textContent = creditText;
    else small.remove();
    list.append(track);
  }
  const year = values.datePublished;
  if (old && text(old, 'summary time') === year) old.replaceWith(article);
  else {
    old?.remove();
    const next = Array.from(catalog.children).find(row => text(row, 'summary time') < year);
    catalog.insertBefore(article, next || null);
  }
  return article;
}
