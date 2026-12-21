let version;

export async function readLocal() {
  const response = await fetch('../index.html', { cache: 'no-store' });
  if (response.headers.get('X-Webmaster') !== 'local') {
    throw Error('Zum lokalen Bearbeiten im Projektordner „node server.mjs“ starten und http://127.0.0.1:8010/admin/ öffnen.');
  }
  version = response.headers.get('ETag');
  return response.text();
}

export async function saveLocal(html, photos) {
  const response = await fetch('../index.html', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'If-Match': version },
    body: JSON.stringify({ html, photos })
  });
  if (response.status === 413) throw Error('Bitte weniger Fotos auf einmal speichern.');
  if (response.status === 409) throw Error('Die Datei hat sich geändert. Entwurf kopieren und Seite neu laden.');
  if (response.status !== 204) throw Error('Lokales Speichern fehlgeschlagen. Bitte den Server prüfen.');
  version = response.headers.get('ETag');
}
