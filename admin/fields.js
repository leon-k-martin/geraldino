import { addPhotos, photosOf } from './photos.js';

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
    container.append(wrapper);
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
