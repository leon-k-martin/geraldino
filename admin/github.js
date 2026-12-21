const api = 'https://api.github.com/repos/leon-k-martin/geraldino';
const branch = 'main';
let token = '';
let head, baseTree;

async function request(path, { body, method = body ? 'POST' : 'GET', raw = false } = {}) {
  const response = await fetch(api + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(30000)
  });
  if (response.status === 401) throw Error('Der Token ist ungültig oder abgelaufen.');
  if (!response.ok) throw Error('GitHub-Fehler ' + response.status + '. Bitte Zugriffsrechte und Datei prüfen.');
  return raw ? response.text() : response.json();
}

export function forgetToken() {
  token = '';
  head = baseTree = undefined;
}

export async function signIn(value) {
  token = value.trim();
  if (!token) throw Error('Bitte Token eingeben.');
  const repo = await request('');
  if (!repo.permissions?.push) throw Error('Für dieses Konto fehlt der Schreibzugriff.');
  const latest = await request('/commits/' + branch);
  head = latest.sha;
  baseTree = latest.commit.tree.sha;
  if (!head || !baseTree) throw Error('GitHub-Version fehlt. Bitte erneut anmelden.');
  return request('/contents/index.html?ref=' + head, { raw: true });
}

async function create(type, body) {
  const { sha } = await request('/git/' + type, { body });
  if (!sha) throw Error('GitHub hat die Änderung nicht bestätigt.');
  return sha;
}

// Prepare one complete revision. Only the final fast-forward makes anything visible on main.
export async function publish(html, photos) {
  if (!head || !baseTree) throw Error('Bitte erneut anmelden.');
  const blob = { mode: '100644', type: 'blob' };
  const files = [{ ...blob, path: 'index.html', content: html }];
  for (const photo of photos) {
    const sha = await create('blobs', { content: photo.preview.split(',')[1], encoding: 'base64' });
    files.push({ ...blob, path: photo.path, sha });
  }
  const tree = await create('trees', { base_tree: baseTree, tree: files });
  const sha = await create('commits', { tree, parents: [head], message: 'Aktualisiere Website' });
  try {
    await request('/git/refs/heads/' + branch, { method: 'PATCH', body: { sha, force: false } });
  } catch (error) {
    // A lost response can mean the commit is already live.
    const current = await request('/git/ref/heads/' + branch);
    if (current.object.sha === head) throw error;
    if (current.object.sha !== sha) throw Error('Die Datei hat sich geändert. Entwurf kopieren und Seite neu laden.');
  }
  head = sha;
  baseTree = tree;
}
