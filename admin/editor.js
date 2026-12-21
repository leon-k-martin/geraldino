import { schemas } from './schema.js';
import { addField, updateDependencies, validateField } from './fields.js';

export function searchable(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss');
}

export function listHeader(section, kind, count) {
  const { title, create } = schemas[kind];
  const button = section.querySelector('.add');
  section.querySelector('h2, h3').textContent = title + ' (' + count + ')';
  button.textContent = '+';
  button.title = create;
  button.setAttribute('aria-label', create);
}

export function valuesOf(container) {
  return Object.fromEntries([...container.querySelectorAll('input[name]:enabled:not([type=file]), textarea[name]:enabled')]
    .map(field => [field.name, field.value.trim()]));
}

export function changed(form) {
  return !!form.querySelector('[data-modified]') || [...form.elements].some(field =>
    !field.disabled && field.matches('input:not([type=file]), textarea') && field.value !== field.defaultValue);
}

function discard(form) {
  return !changed(form) || confirm('Ungespeicherte Änderungen verwerfen?');
}

export function createForm(id, onChange) {
  const form = document.getElementById('form').content.firstElementChild.cloneNode(true);
  form.id = id;
  const primary = form.querySelector('.primary');
  form.oninput = ({ target }) => {
    if (target.type === 'file') return; // Wait for the image to decode.
    if (target.matches('input, textarea')) validateField(target);
    updateDependencies(form);
    primary.disabled = !changed(form);
    onChange?.();
  };
  return form;
}

export function renderFields(fields, kind, data) {
  fields.replaceChildren();
  for (const [name, definition] of Object.entries(schemas[kind].fields)) {
    addField(fields, name, definition, data?.[name]);
  }
}

export function orderButtons(row, changed) {
  const order = document.getElementById('order').content.firstElementChild.cloneNode(true);
  order.firstElementChild.onclick = () => move(row, row.previousElementSibling);
  order.lastElementChild.onclick = () => move(row.nextElementSibling, row);
  function move(before, after) {
    row.parentElement.insertBefore(before, after);
    changed();
    row.firstElementChild.focus();
  }
  row.append(order);
}

export function openEditor(form, kind, { data, save, remove, cancel, setup, render = renderFields, title, hint }) {
  const dialog = form.closest('dialog');
  const fields = form.querySelector('.fields');
  const schema = schemas[kind];
  const heading = title || (data ? schema.edit : schema.create);
  dialog.setAttribute('aria-label', heading);
  form.querySelector('h2').textContent = heading;
  form.querySelector('.hint').textContent = hint ?? schema.hint;
  form.querySelector('.actions .primary').disabled = true;
  render(fields, kind, data);
  setup?.(fields);
  updateDependencies(form);
  const destroy = form.querySelector('.danger');
  destroy.hidden = !data || !remove;
  destroy.onclick = destroy.hidden ? null : () => {
    const label = [data.name, data.date, data.time].filter(Boolean).join(' · ');
    if (confirm('„' + label + '“ wirklich löschen?')) remove();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (changed(form)) save();
  };
  function dismiss(event) {
    event.preventDefault();
    if (!dialog.inert && discard(form)) cancel();
  }
  form.querySelector('.cancel').onclick = dismiss;
  dialog.oncancel = dismiss;
  dialog.showModal();
  dialog.scrollTop = 0;
  fields.querySelector('input:not([type=file]), textarea, .order button:last-child')?.focus({ preventScroll: true });
}

document.addEventListener('keydown', event => {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
  const form = document.querySelector('dialog[open] form');
  if (!form) return;
  event.preventDefault();
  if (!event.repeat && !form.closest('[inert]') && changed(form)) form.requestSubmit();
});
