import { addField } from './fields.js';
import { orderButtons, searchable, valuesOf } from './editor.js';

// Each field edits one element in the public HTML. Text is always plain text.
export const groups = {
  hallo: ['Home',
    ['Überschrift', '#hallo h1'],
    ['Begrüßung', '#hallo-content p', 'textarea'],
    ['Bildbeschreibung', '#hallo img', 'alt'],
    ['Porträt', '#hallo img', 'file'],
  ],
  musik: ['Musik',
    ['Überschrift', '#musik h1'],
    ['Einleitung', '#musik-content p', 'textarea'],
  ],
  termine: ['Termine',
    ['Überschrift', '#termine h2'],
    ['Hinweis ohne anstehende Termine', '#no-dates'],
    ['Archivüberschrift', '#termine summary']
  ],
  ueber: ['Über mich',
    ['Überschrift', '#ueber h1'],
    ['Biografie', '#bio-content p', 'textarea']
  ],
  kontakt: ['Kontakt',
    ['Überschrift', '#kontakt h2'],
    ['Einleitung', '#kontakt p', 'textarea'],
    ['E-Mail für Buchungen', '#kontakt a', 'email']
  ],
  menu: ['Reihenfolge'],
  logo: ['Logo',
    ['Logo-Beschreibung', 'header img', 'alt'],
    ['Logo', 'header img', 'file'],
  ],
  footer: ['Fußzeile und soziale Medien',
    ['Copyright', 'footer span'],
    ...['Wikipedia', 'Instagram', 'Facebook'].map(name =>
      [name, 'header [title="' + name + '"]', 'url']),
    ['Link zur Redaktion', 'footer a[href="admin/"]']
  ],
  info: ['Seitentitel und Beschreibung',
    ['Titel im Browser', 'title'],
    ['Beschreibung für Suchmaschinen', 'meta[name="description"]', 'content']
  ]
};

const attributes = { alt: 'alt', content: 'content', url: 'href' };

function makeFields(container, page, group) {
  container.replaceChildren();
  const definitions = groups[group].slice(1);
  const menu = 'nav a[href="#' + group + '"]';
  if (page.querySelector(menu)) definitions.push(['Menüname', menu]);
  for (const [label, selector, kind = 'text'] of definitions) {
    const target = page.querySelector(selector);
    if (!target) throw Error('Seitenfeld fehlt: ' + label);
    const type = ['alt', 'content'].includes(kind) ? 'text' : kind;
    const attr = type === 'file' ? 'src' : attributes[kind];
    const current = attr ? target.getAttribute(attr) : target.textContent;
    const required = type !== 'file';
    const field = addField(container, selector, { label, type, required }, current);
    if (type === 'textarea') field.rows = 6;
    field.dataset.kind = kind;
  }
}

function applyFields(page, fields, image) {
  for (const field of fields) {
    const type = field.dataset.kind;
    const target = page.querySelector(field.name);
    if (type === 'file') {
      if (image && image !== target.getAttribute('src')) {
        target.setAttribute('src', image);
        target.removeAttribute('width');
        target.removeAttribute('height');
      }
      continue;
    }
    const value = field.value.trim();
    if (field.value === field.defaultValue) continue;
    if (attributes[type]) target.setAttribute(attributes[type], value);
    else target.textContent = value;
    if (type === 'email') target.setAttribute('href', 'mailto:' + value);
  }
}

export function menuLinks(page) {
  return Array.from(page.querySelectorAll('header nav a'));
}

function orderList(container, page) {
  const links = menuLinks(page);
  const list = document.createElement('ol');
  list.dataset.rows = 'pages';
  list.className = 'collection';
  const order = () => Array.from(list.children, row => row.dataset.id).join(' ');
  for (const link of links) {
    const row = document.createElement('li');
    row.dataset.id = link.hash.slice(1);
    const label = document.createElement('span');
    label.tabIndex = -1;
    label.textContent = link.textContent;
    row.append(label);
    orderButtons(row, () => {
      list.toggleAttribute('data-modified', order() !== initial);
      list.dispatchEvent(new Event('input', { bubbles: true }));
    });
    list.append(row);
  }
  const initial = order();
  container.prepend(list);
}

function applyOrder(page, container) {
  const links = new Map(menuLinks(page).map(link => [link.hash.slice(1), link]));
  const nav = page.querySelector('nav');
  const footer = page.querySelector('footer');
  for (const row of container.querySelectorAll('[data-id]')) {
    const id = row.dataset.id;
    nav.append(links.get(id));
    footer.before(page.getElementById(id));
  }
}

export function pageEditor(page, id) {
  if (Object.hasOwn(groups, id)) {
    return {
      title: groups[id][0],
      hint: id === 'menu' ? 'Die Pfeile ändern Menü und Seitenreihenfolge gemeinsam. Home bleibt oben.' : '',
      render(fields) {
        makeFields(fields, page, id);
        if (id === 'menu') orderList(fields, page);
      }
    };
  }
  if (!id) return {};
  const section = page.getElementById(id);
  const image = section.querySelector('img');
  const link = section.querySelector('a');
  return {
    data: {
      name: section.querySelector('h2').textContent,
      menu: page.querySelector('nav a[href="#' + id + '"]').textContent,
      description: section.querySelector('p').textContent,
      url: link?.href, linkText: link?.textContent,
      image: image?.getAttribute('src'), alt: image?.alt
    }
  };
}

function newId(page, name) {
  const slug = searchable(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'neu';
  const base = 'seite-' + slug;
  let id = base;
  for (let i = 2; page.getElementById(id); i++) id = base + '-' + i;
  return id;
}

export function savePage(page, id, container, image, remove) {
  if (Object.hasOwn(groups, id)) {
    applyFields(page, container.querySelectorAll('input, textarea'), image);
    if (id === 'menu') applyOrder(page, container);
    return id;
  }
  const section = id ? page.getElementById(id) : page.createElement('section');
  const link = id ? page.querySelector('nav a[href="#' + id + '"]') : page.createElement('a');
  if (remove) {
    section.remove();
    link.remove();
    return;
  }
  const values = valuesOf(container);
  if (!id) {
    id = newId(page, values.menu || values.name);
    link.setAttribute('href', '#' + id);
    section.id = id;
    section.className = 'section custom';
    page.querySelector('nav').append(link);
    page.querySelector('footer').before(section);
  }
  link.textContent = values.menu || values.name;
  section.innerHTML = '<div class="section-inner"><h2></h2><p></p><img><a></a></div>';
  section.querySelector('h2').textContent = values.name;
  section.querySelector('p').textContent = values.description;
  const img = section.querySelector('img');
  if (image) {
    img.src = image;
    img.alt = values.alt;
    img.loading = 'lazy';
  } else img.remove();
  const action = section.querySelector('a');
  if (values.url) {
    action.href = values.url;
    action.textContent = values.linkText || 'Mehr erfahren';
  } else action.remove();
  return id;
}
