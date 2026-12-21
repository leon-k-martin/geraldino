import { today, updateCalendar, showMonths } from './calendar.js';

let calendarDay;
function refreshCalendar() {
  const day = today();
  if (day === calendarDay) return;
  calendarDay = day;
  const list = updateCalendar(document, day);
  showMonths(list, day);
}

refreshCalendar();
setInterval(refreshCalendar, 60_000);
document.addEventListener('visibilitychange', refreshCalendar);

const header = document.querySelector('#top');
if (header) {
  // Sample the section at the left edge, clear of the floating music player.
  function updateHeader() {
    const below = document.elementFromPoint(0, header.offsetHeight + 1);
    const section = below?.closest('.section')?.id || '';
    if (header.dataset.section !== section) header.dataset.section = section;
  }

  window.addEventListener('scroll', updateHeader, { passive: true });
  function resizeHeader() {
    document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px');
    updateHeader();
  }
  resizeHeader();
  new ResizeObserver(resizeHeader).observe(header);
}

// The sticky header and album covers settle after the initial fragment navigation.
if (location.hash) window.addEventListener('load', () => {
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
});

// Keep an already-open local preview in sync after a Webmaster save.
if (['localhost', '127.0.0.1'].includes(location.hostname) && window.BroadcastChannel) {
  const channel = new BroadcastChannel('geraldino');
  channel.onmessage = event => { if (event.data === 'saved') location.reload(); };
}
