// Exercise real local writes only inside a disposable copy.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'geraldino-test-'));

async function test(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let keepEditing = false;
  page.on('dialog', dialog => keepEditing ? dialog.dismiss() : dialog.accept());
  const capture = async name => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
    assert(await page.locator('#items tr:visible').evaluateAll(rows => rows.every(row => {
      const [date, title] = row.cells;
      return date.getBoundingClientRect().right <= title.getBoundingClientRect().left + 1;
    })), name + ' overlapping columns');
    if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, name + '.png')});
  };
  const rows = page.locator('#items tr');
  const save = async (id = '#editor .primary:not(.add)') => {
    await page.click(id);
    await page.getByText('Lokal gespeichert.').waitFor();
  };
  for (const address of [new URL('../', url).href, url]) {
    await page.goto(address);
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll(links =>
      links.map(link => new URL(link.href).pathname));
    assert(icons.includes('/favicon.ico') && icons.includes('/apple-touch-icon.png'));
    await page.evaluate(() => Promise.all([...document.querySelectorAll('link[rel$=icon]')].map(link => {
      const image = new Image();
      image.src = link.href;
      return image.decode();
    })));
  }
  await page.waitForSelector('#dashboard');
  const events = await rows.count();
  assert.equal((await page.request.get(new URL('motive.html', url).href)).status(),404);
  assert.equal((await page.request.get(new URL('../_archive/blumenvase.png', url).href)).status(),404);
  if (events) {
    // The preview must not reveal a plain document while its CSS is in flight.
    const stylesheet = new Promise(resolve => page.route('**/style.css', resolve, {times:1}));
    await rows.first().click();
    await page.click('#preview summary');
    const preview = page.frameLocator('#preview iframe');
    const pending = await stylesheet;
    assert.equal(await preview.locator('#termine').count(), 0);
    await pending.continue();
    await preview.locator('#termine .event-name').waitFor();
    assert.equal(await preview.locator('#termine h2').evaluate(el => getComputedStyle(el).color), 'rgb(204, 0, 0)');
    assert.equal(await preview.locator('body').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 207, 0)');
    assert.equal(await preview.locator('#dates-list li').evaluate(el => getComputedStyle(el).display), 'grid');
    await preview.locator('.days button').waitFor();
    await capture('event-preview');
    await page.click('#editor .cancel');
  }
  await capture('admin-tour');
  await page.click('[data-view=records]');
  const albums = await rows.count();
  await capture('admin-albums');
  // Existing content must survive a complete trip through the schema editors.
  const counts = await page.evaluate(async () => {
    const { readEvents, renderDates } = await import('./dates.js');
    const { saveRelease, readRelease, addCollections } = await import('./release.js');
    const { renderFields } = await import('./editor.js');
    const doc = new DOMParser().parseFromString(await (await fetch('../index.html')).text(), 'text/html');
    const metadata = node => JSON.stringify([...node.querySelectorAll('[itemprop],[itemtype]')].map(el =>
      [el.getAttribute('itemprop'), el.getAttribute('itemtype'), el.dateTime, el.getAttribute('href'),
        el.getAttribute('src'), el.hasAttribute('itemscope') ? '' : el.textContent]));
    const articles = [...doc.querySelectorAll('.catalog article')];
    const fields = document.createElement('div');
    for (const [i, article] of articles.entries()) {
      const original = metadata(article);
      const data = readRelease(article);
      renderFields(fields,'records',data);
      addCollections(fields,data);
      const selected = saveRelease(doc, i, fields, data.image);
      if (fields.querySelector(':invalid') || original !== metadata(selected)) {
        throw Error('Album: ' + article.querySelector('strong').textContent);
      }
    }
    const dates = readEvents(doc);
    renderDates(doc.querySelector('#dates-list'), dates);
    if (JSON.stringify(dates) !== JSON.stringify(readEvents(doc))) throw Error('Calendar changed');
    const example = { date: '2099-01-05', name: 'Konzert', performers: 'Geraldino', city: 'Fürth' };
    const list = doc.getElementById('dates-list');
    for (const [link, extra] of [['', ''], ['', 'https://second.test/'], ['https://first.test/', 'https://second.test/']]) {
      renderDates(list, [{ ...example, link, extra }]);
      const [saved] = readEvents(doc);
      if (saved.link !== link || saved.extra !== extra ||
          (list.querySelector('.event-name a')?.href || '') !== (link || extra) ||
          (list.querySelector('.date-where a')?.href || '') !== (link && extra)) throw Error('Event links changed');
    }
    return [dates.length, articles.length];
  });
  assert.deepEqual(counts, [events, albums]);
  // Albums and playlists open in the player but cannot identify a start song.
  await page.evaluate(async () => {
    const { playerSource } = await import('../services.js');
    const collections = [
      'https://open.spotify.com/album/1234567890123456789012',
      'https://open.spotify.com/playlist/1234567890123456789012',
      'https://tidal.com/browse/album/123',
      'https://music.apple.com/de/album/beispiel/123'
    ];
    const tracks = [
      'https://open.spotify.com/track/1234567890123456789012',
      'https://tidal.com/track/123',
      'https://music.apple.com/de/album/beispiel/123?i=456',
      'https://music.apple.com/de/song/beispiel/456',
      'https://youtu.be/12345678901',
      'https://example.org/song.mp3'
    ];
    for (const url of [...collections, ...tracks]) {
      if (playerSource(url)?.track !== tracks.includes(url)) throw Error('Wrong source type: ' + url);
    }
  });
  // The chosen track follows its row through reordering, editing and a reload.
  const songs = page.locator('[data-rows=song] li');
  const picker = page.locator('.start-song select');
  const mainSave = page.locator('#editor .actions .primary');
  if (albums) await rows.first().click();
  if (await songs.count() > 2 && await picker.locator('option[value="1"]:enabled').count()) {
    await songs.nth(1).getByLabel('Nach oben').click();
    assert(await mainSave.isEnabled());
    await songs.first().getByLabel('Nach unten').click();
    assert(await mainSave.isDisabled());
    await picker.selectOption('1');
    assert(await mainSave.isEnabled());
    await picker.selectOption('');
    assert(await mainSave.isDisabled());
    await picker.selectOption('1');
    await songs.nth(1).getByLabel('Nach unten').click();
    assert.equal(await picker.inputValue(), '2');
    await songs.nth(2).locator('span').click();
    await page.fill('#nested [name=name]','Mein Startlied');
    await page.click('#nested .primary');
    assert.equal(await picker.locator('option:checked').textContent(), '3. Mein Startlied');
    await picker.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await capture('start-editor');
    await save();
    await page.reload();
    await page.click('[data-view=records]');
    await rows.first().click();
    assert.equal(await picker.inputValue(), '2');
    await page.setViewportSize({width:320,height:780});
    await picker.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await capture('start-editor-small');
    await page.setViewportSize({width:1280,height:900});
    const listener = await context.newPage();
    await listener.route('**/*', route => route.request().url().startsWith(new URL(url).origin + '/') ?
      route.continue() : route.fulfill({ contentType:'text/html', body:'offline' }));
    await listener.goto(new URL('../#musik',url).href);
    const card = listener.locator('.catalog article').first();
    assert.equal(await card.locator('[data-start]').count(), 1);
    await card.locator('summary').click();
    assert.equal(await listener.locator('#notes [aria-current]').textContent(), 'Mein Startlied');
    assert.equal(await listener.locator('#media a').getAttribute('href'), await card.locator('[data-start] a').getAttribute('href'));
    const service = card.locator('[data-player]').first();
    if (await service.count()) {
      await service.click();
      assert.equal(await listener.locator('#media a').getAttribute('href'), await service.getAttribute('href'));
    }
    await listener.close();
    await songs.nth(2).locator('span').click();
    const songUrl = await page.inputValue('#nested [name=url]');
    await page.fill('#nested [name=url]', 'https://tidal.com/album/123');
    await page.click('#nested .primary');
    assert.equal(await picker.locator('option[value="2"]:disabled').count(),1);
    assert.equal(await picker.inputValue(), '');
    await songs.nth(2).locator('span').click();
    await page.fill('#nested [name=url]', songUrl);
    await page.click('#nested .primary');
    await picker.selectOption('2');
    await songs.nth(2).locator('span').click();
    await page.click('#nested .danger');
    assert.equal(await picker.inputValue(), '');
    assert.equal(await page.locator('[data-rows=song] [data-start]').count(), 0);
  }
  if (albums) await page.click('#editor .cancel');
  // A nested edit only belongs to the current album draft.
  if (albums) {
    await rows.first().click();
    const before = await page.locator('[data-rows=song] li').count();
    await page.getByRole('button',{name:'Neues Lied'}).click();
    await page.fill('#nested [name=name]','Unsaved');
    await page.click('#nested .primary');
    await page.click('#editor .cancel');
    await rows.first().click();
    assert.equal(await page.locator('[data-rows=song] li').count(),before);
    await page.click('#editor .cancel');
  }
  const stale = await browser.newPage();
  await stale.goto(url);
  await stale.waitForSelector('#dashboard');
  await page.click('#create');
  await page.fill('#editor .fields input', 'Testalbum Ä');
  await page.fill('[type=number]', '2099');
  await page.setInputFiles('[type=file]', path.join(dir,'static/img/geraldino_uku.jpg'));
  await page.waitForSelector('#editor .fields img[src^="data:"]');
  await page.getByRole('button', {name:'Neues Lied'}).click();
  await page.fill('#nested input', 'Testlied');
  await page.fill('#nested [pattern]', '2:05');
  await page.click('#nested .primary');
  assert(await picker.isDisabled());
  await page.click('.collection:has([data-rows=song]) .add');
  await page.fill('#nested input','Lied zwei');
  await page.click('#nested .primary');
  await page.locator('[data-rows=song] li').last().getByLabel('Nach oben').click();
  assert.equal(await page.textContent('[data-rows=song] li span'),'Lied zwei');
  await page.locator('[data-rows=song] li span').first().click();
  assert(await page.isDisabled('#nested .primary'));
  await page.fill('#nested input','Abgebrochen');
  keepEditing = true;
  await page.keyboard.press('Escape');
  assert(await page.isVisible('#nested'));
  assert.equal(await page.inputValue('#nested input'),'Abgebrochen');
  keepEditing = false;
  await page.click('#nested .cancel');
  assert.equal(await page.textContent('[data-rows=song] li span'),'Lied zwei');
  await page.locator('[data-rows=song] li span').first().click();
  await page.click('#nested .danger');
  await page.click('#preview summary');
  await page.frameLocator('#preview iframe').locator('.catalog article[itemscope] details[open]').waitFor();
  const box = await page.locator('#preview iframe').boundingBox();
  const editor = await page.locator('#editor').boundingBox();
  assert(box.x >= editor.x + editor.width && box.y + box.height <= 900);
  await capture('album-preview');
  await save();
  await page.reload();
  await page.click('[data-view=records]');
  assert.equal(await rows.count(), albums + 1);
  await page.fill('#search','Testlied');
  await page.locator('#items tr:visible').filter({hasText:'Testalbum Ä'}).click();
  assert.equal(await page.textContent('[data-rows=song] li span'), 'Testlied');
  await page.locator('#editor .fields img').evaluate(img => img.decode());
  await page.locator('[data-rows=song] li span').first().click();
  await page.fill('#nested input[type=url]', 'https://example.com/song');
  await page.locator('#nested input').last().fill('Testchor');
  await capture('song-modal');
  await page.keyboard.press('Control+s');
  await page.waitForSelector('#nested', {state:'hidden'});
  assert(await page.isVisible('#sheet'));
  await page.fill('#editor .fields textarea','Mit Cover');
  await page.keyboard.press('Meta+s');
  await page.getByText('Lokal gespeichert.').waitFor();
  assert.equal(await page.inputValue('#search'), 'Testlied');
  assert.equal(await page.locator('#items button:focus').textContent(),'Testalbum Ä');
  await stale.click('[data-view=pages]');
  await stale.click('[data-index=hallo]');
  await stale.fill('#editor .fields textarea', 'Mein Entwurf');
  await stale.click('#editor .primary:not(.add)');
  await stale.getByText('Die Datei hat sich geändert.', {exact:false}).waitFor();
  assert.equal(await stale.inputValue('#editor .fields textarea'),'Mein Entwurf');
  await stale.close();
  await page.setViewportSize({width:320,height:780});
  await capture('small-albums');
  await page.click('#create');
  assert(await picker.isDisabled());
  await page.setInputFiles('#editor [type=file]', path.join(dir,'static/img/geraldino_uku.jpg'));
  await page.getByText('Cover entfernen').click();
  assert(await mainSave.isDisabled());
  await capture('small-album');
  await page.click('.collection:has([data-rows=song]) .add');
  await capture('small-modal');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#nested',{state:'hidden'});
  await page.click('#editor .cancel');
  await page.click('[data-view=dates]');
  await capture('small-dates');
  await page.click('#create');
  await capture('small-date');
  const concertDate = page.locator('#editor [name=date]');
  for (const invalid of ['31.02.2027', '15.03.0027']) {
    await concertDate.fill(invalid);
    assert(await concertDate.evaluate(field => !field.validity.valid));
  }
  await concertDate.fill('15032027');
  await concertDate.press('Tab');
  assert.equal(await concertDate.inputValue(), '15.03.2027');
  await concertDate.fill('');
  await concertDate.pressSequentially('15.03.20');
  assert(await concertDate.evaluate(field => !field.validity.valid));
  await page.waitForTimeout(2600); // WebKit resets the native year segment after a pause.
  await concertDate.pressSequentially('27');
  assert.equal(await concertDate.inputValue(), '15.03.2027');
  assert(await concertDate.evaluate(field => field.validity.valid));
  await page.fill('[name=time]','11:30');
  await page.fill('[name=name]','Testkonzert');
  await page.click('#editor .primary:not(.add)');
  await page.waitForSelector('#status.error');
  assert.equal(await page.evaluate(() => document.activeElement.name), 'city');
  await capture('small-error');
  await page.fill('[name=city]','Fürth');
  const publicPage = await page.context().newPage();
  await publicPage.clock.setFixedTime(new Date('2027-03-15T08:00:00Z'));
  await publicPage.goto(new URL('../#termine',url).href);
  await page.bringToFront();
  await page.setInputFiles('#editor [type=file]', ['img/geraldino_uku.jpg','img/ger_footerBack.png'].map(file=>path.join(dir,'static',file)));
  await page.waitForSelector('.photos img:nth-of-type(1)');
  assert.equal(await page.locator('.photos img').count(),2);
  await page.setInputFiles('#editor [type=file]', {name:'kaputt.png',mimeType:'image/png',buffer:Buffer.from('bad')});
  await page.getByText('konnte nicht gelesen werden', {exact:false}).waitFor();
  assert.equal(await page.locator('.photos img').count(),2);
  await capture('small-photos');
  await save();
  await publicPage.getByText('Testkonzert',{exact:true}).waitFor();
  await publicPage.close();
  await page.reload();
  await page.waitForSelector('#dashboard');
  assert.equal(await rows.count(),events + 1);
  await page.fill('#search','furth Testkonzert');
  await page.locator('#items tr:visible').click();
  assert.equal(await concertDate.inputValue(), '15.03.2027');
  await capture('small-edit-date');
  assert.equal(await page.locator('.photos img').count(),2);
  await page.getByText('Foto 2 entfernen').click();
  await page.fill('[name=venue]','Testsaal');
  await page.click('#preview summary');
  await page.frameLocator('#preview iframe').getByText('Testsaal').waitFor();
  await page.frameLocator('#preview iframe').locator('.event-photos img').evaluate(img => img.decode());
  await page.locator('#sheet').evaluate(el => el.scrollTop = 0);
  await capture('small-preview');
  await save();
  assert.equal(await page.inputValue('#search'), 'furth Testkonzert');
  assert.equal(await page.locator('#items button:focus').textContent(),'Testkonzert');
  const site = await browser.newPage();
  await site.clock.setFixedTime(new Date('2027-03-15T08:00:00Z'));
  await site.goto(new URL('../',url).href);
  const album = site.locator('[itemtype$="/MusicAlbum"]').filter({hasText:'Testalbum Ä'});
  assert.equal(await album.locator('[itemtype$="/MusicRecording"] time').getAttribute('datetime'),'PT2M5S');
  assert.equal(await album.locator('details[open]').count(),0);
  assert.equal(await album.locator('[itemprop=creditText]').textContent(),'Testchor');
  assert.equal(await album.locator('p').textContent(),'Mit Cover');
  const event = site.locator('li[itemtype$="/MusicEvent"]').filter({hasText:'Testkonzert'});
  assert.equal(await event.locator('[itemprop=image]').count(),1);
  await event.locator('[itemprop=image]').evaluate(img => { img.loading = 'eager'; return img.decode(); });
  assert.equal(await event.locator('time').getAttribute('datetime'),'2027-03-15T11:30+01:00');
  assert.equal(await event.locator('[itemtype$="/Place"] [itemprop=name]').textContent(),'Testsaal');
  await page.click('[data-view=records]');
  await page.fill('#search','Mit Cover');
  await rows.filter({hasText:'Testalbum Ä'}).click();
  await page.getByText('Cover entfernen').click();
  await page.fill('#editor .fields textarea','Ohne Bild');
  await save();
  assert.equal(await page.inputValue('#search'), '');
  await rows.filter({hasText:'Testalbum Ä'}).click();
  assert.equal(await page.locator('#editor .cover img').count(),0);
  await page.click('#editor .cancel');
  for (const [view, name, total] of [['dates','Testkonzert',events],['records','Testalbum Ä',albums]]) {
    await page.click('[data-view='+view+']');
    await rows.filter({hasText:name}).click();
    await save('#editor .danger');
    assert.equal(await rows.count(),total);
  }
  await page.click('[data-view=pages]');
  const sectionOrder = () => page.locator('#items tr').evaluateAll(rows => rows.map(row => row.dataset.index));
  const initial = await sectionOrder();
  assert.equal(initial[0], 'hallo');
  await capture('pages-small');
  await page.click('#create');
  await page.fill('#editor [name=name]', 'Bücher & Geschichten');
  await page.fill('#editor [name=menu]', 'Bücher');
  await page.fill('#editor [name=description]', 'Lesung <b>mit Musik</b>');
  const link = page.locator('#editor [name=url]');
  const caption = page.locator('#editor [name=linkText]');
  const alt = page.locator('#editor [name=alt]');
  assert(await caption.isDisabled());
  assert(await alt.isDisabled());
  await alt.scrollIntoViewIfNeeded();
  await capture('new-section-small');
  await link.fill('https://example.org/');
  await caption.fill('Zur Lesung');
  await link.clear();
  assert(await caption.isDisabled());
  await link.fill('https://example.org/');
  assert.equal(await caption.inputValue(), 'Zur Lesung');
  await page.setInputFiles('#editor [type=file]', path.join(dir,'static/img/geraldino_uku.jpg'));
  await page.waitForSelector('#editor img[src^="data:"]');
  await page.fill('#editor [name=alt]', 'Porträt');
  await page.click('#preview summary');
  const custom = page.frameLocator('#preview iframe').locator('.custom');
  await custom.locator('img').evaluate(img => img.decode());
  assert.equal(await custom.locator('p').textContent(), 'Lesung <b>mit Musik</b>');
  assert.equal(await custom.locator('b').count(),0);
  await save();
  const id = (await sectionOrder()).at(-1);
  assert(id.startsWith('seite-'));
  await page.click('[data-setting=menu]');
  const movable = page.locator('[data-rows=pages] li');
  await movable.last().getByLabel('Nach oben').click();
  await movable.nth(-2).getByLabel('Nach unten').click();
  assert(await mainSave.isDisabled());
  await movable.last().getByLabel('Nach oben').click();
  await capture('order-small');
  await page.click('#editor .cancel');
  assert.equal((await sectionOrder()).at(-1),id);
  await page.setViewportSize({width:1280,height:900});
  await page.click('[data-setting=menu]');
  await movable.last().getByLabel('Nach oben').click();
  await page.click('#preview summary');
  await page.frameLocator('#preview iframe').getByText('Bücher').waitFor();
  await capture('order-preview');
  await save();
  assert.equal((await sectionOrder()).at(-2),id);
  await page.click('[data-index='+id+']');
  assert(await alt.isEnabled());
  assert(await caption.isEnabled());
  await capture('section-saved');
  await page.fill('#editor [name=name]','Neue Lesungen');
  await save();
  await page.reload();
  await page.click('[data-view=pages]');
  await capture('pages');
  await site.reload();
  assert.equal(await site.locator('#'+id+' h2').textContent(),'Neue Lesungen');
  assert.equal(await site.locator('#'+id+' img').getAttribute('alt'),'Porträt');
  assert.equal(await site.locator('#'+id+' a').getAttribute('href'),'https://example.org/');
  assert.equal(await site.locator('#'+id+' a').textContent(),'Zur Lesung');
  assert.deepEqual(await site.locator('body > section').evaluateAll(nodes=>nodes.map(n=>n.id)),await sectionOrder());
  assert.deepEqual(await site.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.hash.slice(1))),(await sectionOrder()).slice(1));
  await page.click('[data-index='+id+']');
  await page.getByRole('button', {name:'Bild entfernen'}).click();
  assert(await alt.isDisabled());
  await link.clear();
  await save();
  await site.reload();
  assert.equal(await site.locator('#'+id+' img, #'+id+' a').count(),0);
  await page.click('[data-index='+id+']');
  await save('#editor .danger');
  assert.deepEqual(await sectionOrder(),initial);
  await site.reload();
  assert.equal(await site.locator('#'+id+', nav a[href="#'+id+'"]').count(),0);
  await page.click('[data-index=termine]');
  assert(await page.isHidden('#editor .danger'));
  await page.click('#editor .cancel');
  assert.deepEqual(errors,[]);
  console.log('Local backend: '+albums+' albums and '+events+' events round-tripped. Upload, save, reload, edit, delete and conflict passed.');
}

(async () => {
  let server, browser;
  try {
    for (const file of ['admin','static','favicon.ico','apple-touch-icon.png','index.html','script.js','calendar.js','music.js','services.js','style.css','server.mjs']) {
      fs.cpSync(path.join(root,file),path.join(dir,file),{recursive:true});
    }
    server = spawn(process.execPath,['server.mjs'],{cwd:dir,env:{...process.env,PORT:'0'}});
    const [line] = await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => { throw Error('Local server exited before startup'); })
    ]);
    browser = await chromium.launch({channel:'chrome'});
    await test(browser,line.toString().trim());
  } finally {
    await browser?.close();
    server?.kill();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})();
