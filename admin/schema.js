// Fields are in display order. Selectors map the album fields to the public HTML.
const title = { label: 'Titel', required: true };
const url = { type: 'url', placeholder: 'https://…', pattern: 'https?://.+' };

export const schemas = {
  dates: {
    title: 'Termine', columns: ['Datum', 'Termin', 'Ort'], search: 'Titel, Ort oder Datum suchen',
    create: 'Neuer Termin', edit: 'Termin bearbeiten',
    hint: '* Pflichtfelder. Bitte Stadt oder Veranstaltungsort angeben.',
    fields: {
      date: { label: 'Datum', placeholder: 'TT.MM.JJJJ', inputMode: 'numeric', required: true },
      time: { label: 'Beginn (Ortszeit)', type: 'time' },
      name: title,
      performers: { label: 'Mitwirkende', required: true, value: 'Geraldino', placeholder: 'Mehrere mit Komma trennen' },
      city: { label: 'Stadt' },
      venue: { label: 'Veranstaltungsort' },
      address: { label: 'Adresse' },
      phone: { label: 'Telefon', type: 'tel' },
      note: { label: 'Hinweis', type: 'textarea' },
      link: { ...url, label: 'Link im Titel (Infos oder Tickets)' },
      extra: { ...url, label: 'Zweiter Link am Veranstaltungsort' },
      photos: { label: 'Fotos', type: 'file', removable: true, multiple: true }
    }
  },
  records: {
    title: 'Alben', columns: ['Jahr', 'Album', 'Interpret'], search: 'Album, Lied oder Jahr suchen',
    create: 'Neues Album', edit: 'Album bearbeiten',
    collections: ['service', 'song'],
    hint: '* Pflichtfelder. Cover, Links und Lieder kannst du später ergänzen.',
    fields: {
      name: { ...title, selector: 'strong' },
      datePublished: { label: 'Jahr', selector: 'summary time', type: 'number', min: 1900, max: 2099, required: true },
      byArtist: { label: 'Interpret', selector: 'b', value: 'Geraldino', required: true },
      image: { label: 'Cover', type: 'file', removable: true },
      description: { label: 'Beschreibung', selector: 'p', type: 'textarea' },
      genre: { label: 'Genre', selector: '[itemprop=genre]' },
      publisher: { label: 'Label', selector: '.facts [itemprop=name]' },
      identifier: { label: 'Katalognummer / EAN', selector: '[itemprop=identifier]' }
    }
  },
  pages: {
    title: 'Seiten', columns: ['Position', 'Seite'], search: 'Seiten durchsuchen',
    create: 'Neue Seite', edit: 'Seite bearbeiten',
    hint: 'Der Menüname erscheint oben auf der Website. * Pflichtfelder',
    fields: {
      name: { label: 'Überschrift', required: true },
      menu: { label: 'Menüname', placeholder: 'Wie Überschrift' },
      description: { label: 'Text', type: 'textarea', rows: 6, required: true },
      url: { ...url, label: 'Link' },
      linkText: { label: 'Linktext', requires: 'url', placeholder: 'Mehr erfahren' },
      image: { label: 'Bild', type: 'file', removable: true },
      alt: { label: 'Bildbeschreibung', requires: 'image' }
    }
  },
  song: {
    start: 'Startlied beim Klick aufs Cover',
    title: 'Titelliste', create: 'Neues Lied', edit: 'Lied bearbeiten',
    hint: 'Nach dem Übernehmen die Änderungen am Album speichern.',
    fields: {
      name: title,
      duration: { label: 'Dauer (m:ss)', placeholder: '3:15', pattern: '[0-9]+:[0-5][0-9]' },
      url: { ...url, label: 'Hörprobe oder Lied-Link' },
      creditText: { label: 'Mitwirkende' }
    }
  },
  service: {
    title: 'Musikdienste', create: 'Neuer Musikdienst', edit: 'Musikdienst bearbeiten',
    hint: 'Die ersten drei Links stehen am Cover. Alle Dienste erscheinen im Player.',
    fields: {
      name: { label: 'Dienst', required: true, placeholder: 'Spotify, Apple Music, …' },
      url: { ...url, label: 'Link', required: true }
    }
  }
};
