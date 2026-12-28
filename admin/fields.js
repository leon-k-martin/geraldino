import { displayDate, parseDate } from './dates.js';
import { addPhotos, photosOf } from './photos.js';

// Keep typing independent of the native date control's year-entry timeout.
function dateField(label, field) {
  field.defaultValue = displayDate(field.defaultValue);
  function setDate(date) {
    const formatted = displayDate(date);
    if (field.value === formatted) return;
    field.value = formatted;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  field.onchange = () => {
    const date = parseDate(field.value.trim());
    if (date) setDate(date);
  };
  const picker = document.createElement('input');
  picker.type = 'date';
  if (!picker.showPicker) return label;
  const group = document.createElement('div');
  group.className = 'date-field';
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Datum im Kalender wählen');
  button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/></svg>';
  picker.tabIndex = -1;
  picker.setAttribute('aria-hidden', 'true');
  button.onclick = () => {
    picker.defaultValue = picker.value = parseDate(field.value.trim());
    picker.showPicker();
  };
  picker.oninput = event => {
    event.stopPropagation();
    picker.defaultValue = picker.value;
    setDate(picker.value);
  };
  group.append(label, button, picker);
  return group;
}

export function addField(container, name, definition, current) {
  const { label, type = 'text', value, selector, removable, requires, ...options } = definition;
  const wrapper = document.createElement('label');
  wrapper.textContent = label + (options.required ? ' *' : '');
  const field = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type === 'textarea') field.rows = 3;
  else field.type = type;
  Object.assign(field, { name, ...options });
  if (requires) {
    field.dataset.requires = requires;
    field.dataset.placeholder = field.placeholder;
  }
  if (type === 'file') container.append(addPhotos(wrapper, field, current, removable));
  else {
    field.defaultValue = current ?? value ?? '';
    wrapper.append(field);
    container.append(name === 'date' ? dateField(wrapper, field) : wrapper);
  }
  return field;
}

export function updateDependencies(form) {
  for (const field of form.querySelectorAll('[data-requires]')) {
    const source = form.elements.namedItem(field.dataset.requires);
    const photo = source.type === 'file';
    field.disabled = photo ? !photosOf(form).length : !source.value.trim();
    if (field.disabled) field.placeholder = photo ? 'Zuerst Bild auswählen' : 'Zuerst Link eingeben';
    else field.placeholder = field.dataset.placeholder || '';
  }
}

export function validateField(field) {
  const value = field.value.trim();
  if (field.type === 'file') return;
  let error = value || !field.required ? '' : 'Bitte dieses Feld ausfüllen.';
  if (field.name === 'date' && value && !parseDate(value)) error = 'Bitte ein gültiges Datum im Format TT.MM.JJJJ eingeben.';
  if (field.type === 'number' && !/^\d{4}$/.test(value)) error = 'Bitte ein vierstelliges Jahr eingeben.';
  if (field.type === 'url' && !field.validity.typeMismatch && value) {
    const url = new URL(value);
    if (field.closest('#nested') && /(^|\.)(pandora\.com|pandora\.app\.link|amazon\.[a-z.]+|amzn\.to|amzn\.eu|a\.co)$/.test(url.hostname)) {
      error = 'Dieser Dienst wird nicht unterstützt.';
    }
    if (!['http:', 'https:'].includes(url.protocol)) error = 'Bitte eine Webadresse eingeben.';
  }
  field.setCustomValidity(error);
}
