// Local Webmaster only. GitHub Pages serves the static site without this process.
import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

process.chdir(import.meta.dirname);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.ico': 'image/x-icon', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg'
};
const version = bytes => '"' + createHash('sha256').update(bytes).digest('hex') + '"';

async function save(req, res) {
  if (req.headers.origin !== 'http://' + req.headers.host ||
      req.headers['content-type'] !== 'application/json') return res.writeHead(403).end();
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 16_000_000) return res.writeHead(413).end();
    chunks.push(chunk);
  }
  const { html, photos } = JSON.parse(Buffer.concat(chunks).toString()) ?? {};
  if (!Array.isArray(photos) || typeof html !== 'string' || !html.startsWith('<!doctype html>\n<html lang="de" data-webmaster="3">') ||
      !html.includes('class="catalog"') || !html.includes('id="dates-list"') ||
      !html.endsWith('</html>\n')) return res.writeHead(400).end();

  // Check and replace synchronously so competing saves cannot both win.
  if (req.headers['if-match'] !== version(readFileSync('index.html'))) return res.writeHead(409).end();
  const tmp = '.index-' + randomUUID();
  const created = [];
  try {
    for (const photo of photos) {
      const match = /^static\/img\/[a-f0-9-]{36}\.(webp|png)$/.exec(photo.path);
      if (!match || !html.includes('src="' + photo.path + '"') ||
          !photo.preview?.startsWith('data:image/' + match[1] + ';base64,')) throw new SyntaxError('image');
      const image = Buffer.from(photo.preview.split(',')[1], 'base64');
      if (match[1] === 'webp' ? image.toString('ascii', 8, 12) !== 'WEBP' :
          image.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw new SyntaxError('image');
      writeFileSync(photo.path, image, { flag: 'wx' });
      created.push(photo.path);
    }
    writeFileSync(tmp, html, { flag: 'wx' });
    renameSync(tmp, 'index.html');
  } catch (error) {
    for (const file of created) unlinkSync(file);
    try { unlinkSync(tmp); } catch {}
    throw error;
  }
  res.writeHead(204, { ETag: version(html) }).end();
}

const server = createServer(async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    const port = server.address().port;
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return res.writeHead(403).end();
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'PUT' && path === '/index.html') return await save(req, res);
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    if (path === '/admin') return res.writeHead(302, { Location: '/admin/' }).end();
    const file = path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
    const type = types[extname(file)];
    if (!type || !/^(?:admin\/|static\/(?:covers|img)\/)?[\w.-]+$/.test(file)) {
      return res.writeHead(404).end();
    }
    const bytes = await readFile(file);
    if (file === 'index.html') {
      res.setHeader('ETag', version(bytes));
      res.setHeader('X-Webmaster', 'local');
    }
    res.writeHead(200, { 'Content-Type': type }).end(bytes);
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : error instanceof SyntaxError ? 400 : 500).end();
  }
});
server.listen(Number(process.env.PORT ?? 8010), '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + server.address().port + '/admin/'));
