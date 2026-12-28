export const dateLabel = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
});
const localZone = new Intl.DateTimeFormat('en', {
  timeZone: 'Europe/Berlin', timeZoneName: 'longOffset'
});

export function displayDate(date) {
  return date.split('-').reverse().join('.');
}

function validDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}

export function parseDate(value) {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value) || /^(\d{2})(\d{2})(\d{4})$/.exec(value);
  const date = match ? [match[3], match[2].padStart(2, '0'), match[1].padStart(2, '0')].join('-') : value;
  return validDate(date) && !date.startsWith('0') ? date : '';
}

// A date without a published time must not imply a midnight show.
function startDate({ date, time }) {
  if (!time) return date;
  const local = date + 'T' + time;
  for (const offset of ['+01:00', '+02:00']) {
    const instant = new Date(local + offset);
    const zone = localZone.formatToParts(instant).find(part => part.type === 'timeZoneName');
    if (zone.value === 'GMT' + offset) return local + offset;
  }
  throw Error('Diese Uhrzeit entfällt wegen der Zeitumstellung.');
}

function key(event) {
  return event.date + (event.time || '');
}

export function sortedDates(events) {
  for (const event of events) {
    const { date, time, name, performers, city, venue, link, extra } = event;
    if (!city && !venue) {
      const error = Error('Bitte Stadt oder Veranstaltungsort angeben.');
      error.field = 'city';
      throw error;
    }
    if (!validDate(date) ||
        (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
        !name || !performers?.replace(/[,\s]/g, '')) {
      throw Error('Bitte Datum, Uhrzeit, Titel, Mitwirkende und Ort prüfen.');
    }
    for (const url of [link, extra]) {
      if (url && (!URL.canParse(url) || !/^https?:\/\//i.test(url))) {
        throw Error('Bitte einen gültigen Link mit https:// oder http:// eintragen.');
      }
    }
  }
  return events.sort((a, b) => key(a).localeCompare(key(b)));
}

export function readEvents(doc) {
  return sortedDates(Array.from(doc.querySelectorAll('#termine time[itemprop=startDate]'), time => {
    const row = time.closest('li');
    const text = selector => row.querySelector(selector)?.textContent || '';
    const start = time.dateTime;
    return {
      date: start.slice(0, 10), time: start.slice(11, 16),
      photos: Array.from(row.querySelectorAll('.event-photos img'), img => img.getAttribute('src')),
      name: text('.event-name'), performers: text('.performers'),
      city: text('.date-where'), venue: text('.date-venue'),
      address: text('.address'), phone: text('.phone'), note: text('.date-note'),
      link: row.querySelector('.link')?.href || '', extra: row.querySelector('.extra')?.href || ''
    };
  }));
}

function rowFor(event) {
  const row = document.createElement('li');
  row.setAttribute('itemscope', '');
  row.setAttribute('itemtype', 'https://schema.org/MusicEvent');
  // Static structure only. All editorial text goes through textContent.
  row.innerHTML = `
    <div class="when"><time itemprop="startDate"></time></div>
    <div class="event-data">
      <strong class="event-name" itemprop="name"></strong>
      <div class="performers"></div>
      <div itemprop="location" itemscope itemtype="https://schema.org/Place">
        <span class="date-venue" itemprop="name"></span>
        <span itemprop="address" itemscope itemtype="https://schema.org/PostalAddress"><b class="date-where" itemprop="addressLocality"></b><span class="address" itemprop="streetAddress"></span></span>
        <a class="phone" itemprop="telephone"></a>
      </div>
      <div class="date-note" itemprop="description"></div>
    </div>`;
  const time = row.querySelector('time');
  time.dateTime = startDate(event);
  time.textContent = dateLabel.format(new Date(event.date));
  if (event.time) time.append(document.createElement('br'), ' ' + event.time + ' Uhr');
  const artists = row.querySelector('.performers');
  for (const name of event.performers.split(',').map(value => value.trim()).filter(Boolean)) {
    if (artists.childElementCount) artists.append(', ');
    const artist = document.createElement('span');
    artist.setAttribute('itemprop', 'performer');
    artist.setAttribute('itemscope', '');
    artist.setAttribute('itemtype', name.includes(' und ') ? 'https://schema.org/MusicGroup' : 'https://schema.org/Person');
    const label = document.createElement('span');
    label.setAttribute('itemprop', 'name');
    label.textContent = name;
    artist.append(label);
    artists.append(artist);
  }
  const fill = (selector, value) => {
    const element = row.querySelector(selector);
    if (!value) return element.remove();
    element.textContent = value;
    return element;
  };
  const title = fill('.event-name', event.name);
  const city = fill('.date-where', event.city);
  const venue = fill('.date-venue', event.venue);
  // A single destination always belongs on the title. Keep both editor fields intact.
  if (event.link) linkText(title, 'link', event.link);
  if (event.extra) linkText(event.link ? (venue || city) : title, 'extra', event.extra);
  fill('.address', event.address);
  if (!event.city && !event.address) row.querySelector('[itemprop=address]').remove();
  fill('.date-note', event.note);
  if (event.photos?.length) {
    const photos = document.createElement('div');
    photos.className = 'event-photos';
    event.photos.forEach((path, i) => {
      const link = document.createElement('a');
      link.href = path;
      link.target = '_blank';
      link.rel = 'noopener';
      const img = document.createElement('img');
      img.setAttribute('itemprop', 'image');
      img.alt = event.name + ' · Foto ' + (i + 1);
      img.loading = 'lazy';
      img.src = path;
      link.append(img);
      photos.append(link);
    });
    row.querySelector('.event-data').append(photos);
  }
  const phone = fill('.phone', event.phone);
  if (event.phone) phone.href = 'tel:' + event.phone.replace(/[^+0-9]/g, '');
  return row;
}

function linkText(element, field, url) {
  const anchor = document.createElement('a');
  anchor.className = field;
  anchor.setAttribute('itemprop', 'url');
  anchor.href = url;
  anchor.textContent = element.textContent;
  element.replaceChildren(anchor);
}

export function renderDates(list, events) {
  list.replaceChildren();
  for (const [index, event] of events.entries()) {
    const previous = events[index - 1];
    // Reuse the visible venue and billing for consecutive shows with different start times.
    if (previous?.time && event.time && previous.time !== event.time &&
        Object.keys(previous).every(field => field === 'time' || String(previous[field] || '') === String(event[field] || ''))) {
      const row = list.lastElementChild;
      const data = row.querySelector('.event-data');
      data.id = 'show-' + list.childElementCount;
      const repeat = document.createElement('span');
      repeat.setAttribute('itemscope', '');
      repeat.setAttribute('itemtype', row.getAttribute('itemtype'));
      repeat.setAttribute('itemref', data.id);
      const time = document.createElement('time');
      time.setAttribute('itemprop', 'startDate');
      time.dateTime = startDate(event);
      time.textContent = event.time + ' Uhr';
      repeat.append(time);
      row.querySelector('.when').append(' · ', repeat);
    } else list.append(rowFor(event));
  }
}
