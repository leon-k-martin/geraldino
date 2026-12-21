const formats = ['image/jpeg', 'image/png', 'image/webp'];
const selections = new WeakMap();

export function photosOf(fields) {
  return selections.get(fields.querySelector('input[type=file]'))?.photos || [];
}

export function addPhotos(label, input, current, removable) {
  const wrapper = document.createElement('div');
  const list = document.createElement('div');
  const action = document.createElement('span');
  const title = label.textContent;
  wrapper.className = input.multiple ? 'photos' : 'cover';
  input.accept = formats.join(',');
  label.append(input, action);
  wrapper.append(label, list);
  const paths = input.multiple ? current || [] : current ? [current] : [];
  const selection = { photos: paths.map(path => ({ path })), render };
  selections.set(input, selection);

  function render(changed = false) {
    const { photos } = selection;
    action.textContent = input.multiple ? 'Fotos hinzufügen' : photos.length ? 'Bild ersetzen' : 'Bild auswählen';
    list.replaceChildren();
    photos.forEach((photo, i) => {
      const item = document.createElement('div');
      const image = new Image();
      image.alt = '';
      image.src = photo.preview || '../' + photo.path;
      item.append(image);
      list.append(item);
      if (!removable) return;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = (input.multiple ? 'Foto ' + (i + 1) : title) + ' entfernen';
      remove.onclick = () => {
        photos.splice(i, 1);
        render(true);
        input.focus();
      };
      item.append(remove);
    });
    if (changed) {
      wrapper.toggleAttribute('data-modified', photos.length !== paths.length || photos.some((p, i) => p.path !== paths[i]));
      wrapper.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  render();
  return wrapper;
}

export async function uploadPhotos(input) {
  const selection = selections.get(input);
  const files = Array.from(input.files);
  input.value = '';
  const next = input.multiple ? selection.photos.slice() : [];
  for (const file of files) next.push(await preparePhoto(file));
  selection.photos = next;
  selection.render(true);
  return input;
}

async function preparePhoto(file) {
  if (!formats.includes(file.type) || file.size > 10000000) {
    throw Error('Bitte JPG, PNG oder WebP bis 10 MB auswählen.');
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL('image/webp', .9);
    if (!preview.startsWith('data:image/')) throw Error();
    const extension = preview.startsWith('data:image/webp') ? 'webp' : 'png';
    return { preview, path: 'static/img/' + crypto.randomUUID() + '.' + extension };
  } catch {
    throw Error('„' + file.name + '“ konnte nicht gelesen werden. Bitte ein anderes Bild wählen.');
  } finally {
    bitmap?.close();
  }
}
