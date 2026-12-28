// Concerts stay on the programme through the day of the show, in local venue time.
const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });

export function today() {
  return berlin.format(new Date());
}

function concertDay(row) {
  return row.querySelector('time').dateTime.slice(0, 10);
}

export function updateCalendar(doc, day = today()) {
  const list = doc.getElementById('dates-list');
  const archive = doc.getElementById('past-dates');
  for (const row of Array.from(list.children)) {
    if (concertDay(row) < day) archive.append(row);
  }
  archive.parentElement.hidden = !archive.childElementCount;
  doc.getElementById('no-dates').hidden = !!list.childElementCount;
  return list;
}

// Navigation is derived from the same startDate values as the public programme.
export function showMonths(list, currentDay, initialMonth = currentDay.slice(0, 7)) {
  const section = list.parentElement;
  section.querySelector('.months')?.remove();
  const archive = section.querySelector('#archive');
  const shows = new Map();
  for (const row of section.querySelectorAll('#dates-list > li, #past-dates > li')) {
    const day = concertDay(row);
    if (!shows.has(day)) shows.set(day, []);
    shows.get(day).push(row);
  }
  if (!shows.size) return;
  const months = [...new Set([currentDay, ...shows.keys()].map(date => date.slice(0, 7)))].sort();
  const calendar = document.createElement('aside');
  calendar.className = 'months';
  calendar.setAttribute('aria-label', 'Konzertkalender');
  calendar.innerHTML = `
    <div class="month-bar">
      <button type="button" aria-label="Voriger Konzertmonat">‹</button>
      <strong aria-live="polite"></strong>
      <button type="button" aria-label="Nächster Konzertmonat">›</button>
    </div>
    <div class="weekdays" aria-hidden="true"><b>Mo</b><b>Di</b><b>Mi</b><b>Do</b><b>Fr</b><b>Sa</b><b>So</b></div>
    <div class="days"></div>
    <div class="month-key">Zum Termin <span>Heute</span></div>`;
  const [back, next] = calendar.querySelectorAll('button');
  const grid = calendar.querySelector('.days');
  const heading = calendar.querySelector('strong');
  let current = months.indexOf(initialMonth);
  function clearSelection() {
    grid.querySelector('[aria-pressed]')?.removeAttribute('aria-pressed');
    section.querySelector('li[aria-current]')?.removeAttribute('aria-current');
  }
  function render() {
    clearSelection();
    const month = months[current];
    const [year, number] = month.split('-').map(Number);
    const first = new Date(year, number - 1, 1);
    const last = new Date(year, number, 0).getDate();
    heading.textContent = first.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    back.disabled = current === 0;
    next.disabled = current === months.length - 1;
    grid.replaceChildren();
    for (let day = 1; day <= last; day++) {
      const date = month + '-' + String(day).padStart(2, '0');
      const rows = shows.get(date);
      const cell = document.createElement(rows ? 'button' : 'span');
      cell.textContent = day;
      if (date === currentDay) {
        cell.setAttribute('aria-current', 'date');
        cell.title = 'Heute';
      }
      if (day === 1) cell.style.gridColumnStart = (first.getDay() + 6) % 7 + 1;
      if (rows) {
        cell.type = 'button';
        const names = rows.map(row => row.querySelector('.event-name').textContent);
        const hint = rows.length > 1 ? ' · Erneut wählen für den nächsten Termin' : '';
        const label = names.join(', ') + hint;
        cell.setAttribute('aria-label', day + '. ' + heading.textContent + ' · ' + label);
        if (rows.length > 1 && date !== currentDay) cell.title = label;
        let index = 0;
        cell.onclick = () => {
          index = cell.hasAttribute('aria-pressed') ? (index + 1) % rows.length : 0;
          clearSelection();
          const row = rows[index];
          if (archive.contains(row)) archive.open = true;
          cell.setAttribute('aria-pressed', 'true');
          row.setAttribute('aria-current', 'true');
          row.tabIndex = -1;
          row.focus({ preventScroll: true });
          row.scrollIntoView({ block: 'nearest' });
        };
      }
      grid.append(cell);
    }
  }
  back.onclick = () => { current--; render(); };
  next.onclick = () => { current++; render(); };
  render();
  list.before(calendar);
}
