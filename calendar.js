// Concerts stay on the programme through the day of the show, in local venue time.
const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });

export function today() {
  return berlin.format(new Date());
}

export function updateCalendar(doc, day = today()) {
  const list = doc.getElementById('dates-list');
  const archive = doc.getElementById('past-dates');
  for (const row of Array.from(list.children)) {
    if (row.querySelector('time').dateTime.slice(0, 10) < day) archive.append(row);
  }
  archive.parentElement.hidden = !archive.childElementCount;
  doc.getElementById('no-dates').hidden = !!list.childElementCount;
  return list;
}

// Navigation is derived from the same startDate values as the public programme.
export function showMonths(list, currentDay, initialMonth) {
  list.parentElement.querySelector('.months')?.remove();
  const shows = new Map();
  for (const row of list.children) {
    const day = row.querySelector('time').dateTime.slice(0, 10);
    if (!shows.has(day)) shows.set(day, row);
  }
  if (!shows.size) return;
  const months = [...new Set([currentDay, ...shows.keys()].map(date => date.slice(0, 7)))];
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
  let current = Math.max(0, months.indexOf(initialMonth));
  function render() {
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
      const row = shows.get(date);
      const cell = document.createElement(row ? 'button' : 'span');
      cell.textContent = day;
      if (date === currentDay) {
        cell.setAttribute('aria-current', 'date');
        cell.title = 'Heute';
      }
      if (day === 1) cell.style.gridColumnStart = (first.getDay() + 6) % 7 + 1;
      if (row) {
        cell.type = 'button';
        cell.setAttribute('aria-label', day + '. ' + heading.textContent + ' · ' + row.querySelector('.event-name').textContent);
        cell.onclick = () => {
          row.tabIndex = -1;
          row.focus({ preventScroll: true });
          row.scrollIntoView({ block: 'center' });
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
