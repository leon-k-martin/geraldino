// Offline browser test. Neither GitHub nor Spotify receives a request.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const site = 'https://geraldino.test';
// Start with an empty fixture even when the real site lists concerts.
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const changes = new Map([['index.html', {
  text: html.replace(/(id="dates-list">)[\s\S]*?<\/ul>/, '$1</ul>'), sha: 'start', tree: 'original-tree'
}]]);

// Keep unreferenced objects separate from the published site.
const objects = new Map();
let interrupt;
function github(route, request, url) {
  const path = url.pathname.slice('/repos/leon-k-martin/geraldino'.length);
  const current = changes.get('index.html');
  const reply = json => route.fulfill({ json });
  if (!path) return reply({ permissions: { push: true } });
  if (path === '/commits/main') return reply({ sha: current.sha, commit: { tree: { sha: current.tree } } });
  if (path === '/contents/index.html') {
    assert.equal(url.searchParams.get('ref'), current.sha);
    assert.equal(request.headers().accept, 'application/vnd.github.raw+json');
    return route.fulfill({ body: current.text });
  }
  if (path === '/git/ref/heads/main') return reply({ object: { sha: current.sha } });
  const body = request.postDataJSON();
  if (path === '/git/refs/heads/main') {
    assert.equal(request.method(), 'PATCH');
    assert.equal(body.force, false);
    const commit = objects.get(body.sha);
    if (commit.parents[0] !== current.sha) return route.fulfill({ status: 422 });
    const tree = objects.get(commit.tree);
    assert.equal(tree.base_tree, current.tree);
    for (const file of tree.tree) {
      assert.equal(file.type, 'blob');
      assert.equal(file.mode, '100644');
      if (file.path === 'index.html') changes.set(file.path, { text: file.content, sha: body.sha, tree: commit.tree });
      else {
        const blob = objects.get(file.sha);
        assert.equal(blob.encoding, 'base64');
        changes.set(file.path, { image: Buffer.from(blob.content, 'base64') });
      }
    }
    if (interrupt === 'response') return route.abort();
    return reply({ object: { sha: body.sha } });
  }
  assert.equal(request.method(), 'POST');
  assert(['/git/blobs','/git/trees','/git/commits'].includes(path));
  if (interrupt === path) return route.fulfill({ status: 503 });
  const sha = 'object-' + objects.size;
  objects.set(sha, body);
  return reply({ sha });
}

async function respond(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin === site || url.origin === 'http://localhost') {
    const name = url.pathname.slice(1) || 'index.html';
    const saved = changes.get(name);
    if (saved?.image) return route.fulfill({ body: saved.image, contentType: 'image/webp' });
    if (saved) return route.fulfill({ body: saved.text, contentType: 'text/html; charset=utf-8' });
    return route.fulfill({ path: path.join(root, name) });
  }
  if (['open.spotify.com','embed.tidal.com','embed.music.apple.com','www.youtube-nocookie.com'].includes(url.hostname)) {
    return route.fulfill({ contentType: 'text/html', body: '<body style="background:#222;color:white">Player (offline)</body>' });
  }
  if (url.origin !== 'https://api.github.com') return route.abort();
  assert(url.pathname.startsWith('/repos/leon-k-martin/geraldino'));
  if (request.headers().authorization !== 'Bearer test-only') return route.fulfill({ status: 401 });
  return github(route, request, url);
}

async function test(browser) {
  const page = await browser.newPage({ timezoneId: 'America/Los_Angeles' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  page.setDefaultTimeout(30000);
  await page.context().route('**/*', respond);
  // Check real markup before replacing the calendar with the empty test fixture.
  await page.route(site + '/tour.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await page.goto(site + '/tour.html');
  await page.waitForSelector('#top[data-section]');
  const total = await page.locator('#termine li').count();
  const starts = page.locator('#termine time[itemprop=startDate]');
  assert.equal(await starts.count(), await page.locator('#termine [itemtype="https://schema.org/MusicEvent"]').count());
  assert(await page.locator('#termine [itemref]').evaluateAll(nodes => nodes.every(node =>
    document.getElementById(node.getAttribute('itemref'))?.closest('li') === node.closest('li'))));
  assert.equal(await page.locator('a[href*="pandora.com"], a[href*="amazon."]').count(), 0);
  assert.equal(await page.locator('#termine li .event-name').count(), total);
  assert.equal(await page.locator('#termine li [itemprop=location]').count(), total);
  assert.equal(await page.locator('#termine li:has([itemprop=performer])').count(), total);
  async function resize(width, height) {
    await page.setViewportSize({ width, height });
    // Wait for the sticky header's ResizeObserver before following anchors.
    await page.waitForFunction(() => parseInt(getComputedStyle(document.documentElement).scrollPaddingTop) ===
      document.querySelector('#top').offsetHeight);
  }
  for (const width of [320, 390, 768, 1280]) {
    await resize(width, 850);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      document.getElementById('termine').scrollIntoView();
    });
    await page.waitForFunction(() => document.querySelector('#top').dataset.section !== 'musik');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, 'tour-' + width + '.png')});
  }
  if (await page.locator('.months').count()) {
    const today = page.locator('.days [aria-current=date]');
    assert.equal(await today.count(), 1);
    assert.equal(await today.getAttribute('title'), 'Heute');
    const next = page.locator('.month-bar button').last();
    if (await next.isEnabled()) {
      const first = await page.textContent('.month-bar strong');
      await next.click();
      assert.notEqual(await page.textContent('.month-bar strong'),first);
      assert.equal(await today.count(), 0);
      await page.locator('.month-bar button').first().click();
      assert.equal(await page.textContent('.month-bar strong'),first);
    }
    if (!await page.locator('.days button').count()) {
      const arrow = await next.isEnabled() ? next : page.locator('.month-bar button').first();
      await arrow.click();
    }
    await page.locator('.days button').first().click();
    assert.equal(await page.locator('#termine li[aria-current]:focus').count(), 1);
  }
  // A growing menu must leave room for the page and keep every link reachable.
  await page.evaluate(() => {
    const nav = document.querySelector('nav');
    for (const title of ['Bücher & Geschichten', 'Presse', 'Kinderliederfestival', 'Videos',
      'Unterrichtsmaterialien', 'Konzerte für Schulklassen', 'Aktuelles', 'Downloads']) {
      const link = document.createElement('a');
      link.textContent = title;
      link.href = '#termine';
      nav.append(link);
    }
  });
  for (const [width, height] of [[320,568], [667,320], [1280,900]]) {
    await resize(width, height);
    await page.locator('nav a').first().focus();
    await page.locator('nav a').last().focus();
    await page.keyboard.press('Enter');
    assert(await page.evaluate(() => {
      const nav = document.querySelector('nav').getBoundingClientRect();
      const last = document.querySelector('nav a:last-child').getBoundingClientRect();
      const header = document.querySelector('#top').offsetHeight;
      return header < innerHeight * .45 && document.documentElement.scrollWidth <= innerWidth &&
        last.top >= nav.top - 1 && last.bottom <= nav.bottom + 1 &&
        document.querySelector('#termine').getBoundingClientRect().top >= header - 1;
    }), 'Long menu at ' + width);
    if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, 'menu-' + width + '.png')});
  }
  const capture = async name => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png'), fullPage: true });
  };
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(site + '/index.html');
    await page.waitForSelector('.hero-img');
    await page.locator('.hero-img').evaluate(img => img.decode());
    assert.equal(await page.locator('.hero-img').getAttribute('alt'), 'Geraldino mit Ukulele');
    await page.waitForSelector('#no-dates');
    assert.equal(await page.locator('.months').count(), 0);
    assert.equal(await page.locator('iframe').count(), 0);
    const years = await page.locator('summary time').allTextContents();
    assert.deepEqual(years, years.slice().sort().reverse());
    assert.equal(new Set(await page.locator('summary strong').allTextContents()).size, years.length);
    await page.waitForFunction(() => [...document.querySelectorAll('.social-links svg, .services a:first-child svg')].every(i => i.getBBox().width > 0));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(async () => {
      for (const img of document.querySelectorAll('.catalog img')) img.loading = 'eager';
      await Promise.all([...document.images].map(img => img.decode()));
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
    });
    const headerColor = () => page.locator('#top').evaluate(el => getComputedStyle(el).backgroundColor);
    await page.waitForSelector('#top[data-section="hallo"]');
    const onYellow = await headerColor();
    await capture('home-' + width);
    if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, 'start-' + width + '.png')});
    await page.click('nav a[href="#musik"]');
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, name + '-' + width + '.png')});
    };
    await page.waitForSelector('#top[data-section="musik"]');
    assert.notEqual(await headerColor(), onYellow);
    const gaps = await page.locator('.catalog article:has(.services a)').evaluateAll(cards =>
      cards.map(card => card.querySelector('.services').getBoundingClientRect().top -
        card.querySelector('strong').getBoundingClientRect().bottom));
    assert(gaps.every(gap => gap >= 0 && gap <= 2), 'Service icons should sit just below each title');
    await page.mouse.move(0,0);
    await shot('music');
    const card = page.locator('.catalog article').first();
    await card.locator('summary').hover();
    await page.waitForTimeout(200);
    await shot('hover');
    await card.locator('summary').click();
    const frame = page.locator('#player iframe');
    const plays = async origin => {
      await frame.contentFrame().getByText('Player (offline)').waitFor();
      assert.equal(new URL(await frame.getAttribute('src')).origin, origin);
      assert.equal(await page.locator('iframe').count(), 1);
    };
    await plays('https://open.spotify.com');
    await shot('dock');
    await page.click('#notes summary');
    assert(await page.locator('#notes li').first().isVisible());
    await page.click('#player a[title=TIDAL]');
    await plays('https://embed.tidal.com');
    await page.click('#player a[title="Apple Music"]');
    await plays('https://embed.music.apple.com');
    await page.click('#expand');
    assert(await frame.isHidden());
    await page.click('#expand');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('iframe').count(), 0);
    await card.locator('a[title=Spotify]').click();
    await plays('https://open.spotify.com');
    await page.click('#close');
    await page.locator('article').filter({hasText:'Best of Geraldino'}).locator('summary').first().click();
    await page.waitForSelector('#player audio');
    await page.click('#close');
    await page.click('nav a[href="#kontakt"]');
    assert(page.url().endsWith('#kontakt'));
    assert.equal(await page.locator('nav a[href="#hallo"]').count(), 0);
    await page.click('#top a[href="/"] .logo');
    await page.waitForURL(site + '/');
    await page.waitForSelector('#top[data-section="hallo"]');
    assert.equal(await headerColor(), onYellow);
  }
  await page.goto(site + '/admin/index.html');
  await page.fill('#token', 'invalid');
  await page.click('#login button');
  await page.getByText('ungültig', { exact: false }).waitFor();
  await page.fill('#token', 'test-only');
  await page.click('#login button');
  await page.click('[data-view=pages]');
  const openPage = id => page.click('[data-index="' + id + '"], [data-setting="' + id + '"]');
  await openPage('hallo');
  assert.equal(await page.textContent('#editor h2'), 'Home');
  assert(await page.inputValue('#editor .fields textarea'));
  await capture('editor');
  await page.click('#editor .cancel');
  await openPage('ueber');
  const text = 'Grüße & <b>Text</b>\nWillkommen!';
  await page.fill('#editor .fields input', 'Über Geraldino');
  await page.fill('#editor .fields textarea', text);
  await page.click('#preview summary');
  await page.frameLocator('#preview iframe').locator('#bio-content p').waitFor();
  assert.equal(await page.frameLocator('#preview iframe').locator('#bio-content p').textContent(), text);
  await page.click('#preview summary');
  await page.click('#editor .primary:not(.add)');
  const saved = () => page.getByText('Auf GitHub gespeichert.').waitFor();
  await saved();
  await openPage('musik');
  await page.fill('#editor .fields textarea', 'Musik & Lieder');
  await page.click('#editor .primary:not(.add)');
  await saved();
  await page.click('[data-view=records]');
  await page.locator('#items button').first().click();
  await page.locator('[data-rows=song]').scrollIntoViewIfNeeded();
  await capture('webmaster-tracks');
  const firstSong = await page.textContent('[data-rows=song] li span');
  await page.fill('#editor .fields textarea', 'Bearbeitet');
  await page.click('#editor .primary:not(.add)');
  await saved();
  await page.locator('#items button').first().click();
  assert.equal(await page.textContent('[data-rows=song] li span'), firstSong);
  await page.click('#editor .cancel');
  await page.click('#create');
  await page.fill('#editor .fields input[type=number]', '2099');
  await page.fill('#editor .fields input', 'Testlied');
  await page.getByRole('button',{name:'Neuer Musikdienst'}).click();
  await page.fill('#nested input', 'Bandcamp');
  for (const host of ['music.amazon.de', 'www.pandora.com']) {
    await page.fill('#nested input[type=url]', 'https://' + host + '/albums/test');
    assert.equal(await page.locator('#nested input[type=url]').evaluate(el => el.checkValidity()), false);
  }
  await page.fill('#nested input[type=url]', 'https://example.org/song');
  await page.click('#nested .primary');
  await page.getByRole('button', {name:'Neues Lied'}).click();
  await page.fill('#nested input', 'Testtitel');
  await page.fill('#nested input[pattern]', '3:09');
  await page.click('#nested .primary');
  await page.click('#editor .primary:not(.add)');
  await saved();
  await page.locator('#items button').first().click();
  assert.equal(await page.textContent('[data-rows=service] li span'), 'Bandcamp');
  await page.fill('#editor .fields input[type=number]', '1990');
  assert.equal(await page.textContent('[data-rows=song] li span'), 'Testtitel');
  await page.click('#editor .primary:not(.add)');
  await saved();
  const moved = page.locator('#items tr').filter({ hasText: 'Testlied' });
  assert.match(await moved.textContent(), /1990/);
  assert(!await page.locator('#items tr').first().getByText('Testlied').count());
  await moved.click();
  await page.click('#editor .danger');
  await saved();
  await page.click('[data-view=pages]');
  const edit = async (group, selector, value) => {
    await openPage(group);
    await page.fill(selector, value);
    await page.click('#editor .primary:not(.add)');
    await saved();
  };
  await edit('kontakt', '#editor .fields input[type=email]', 'test@example.org');
  await edit('musik', '#editor .fields input[name^=nav]', 'Meine Musik');
  await edit('footer', '#editor .fields input[name="footer span"]', '© Test');
  await edit('info', '#editor .fields input[name=title]', 'Testtitel');
  await openPage('hallo');
  await page.setInputFiles('#editor .fields input[type=file]', path.join(root, 'static/img/geraldino_uku.jpg'));
  await page.waitForSelector('#editor img[src^="data:"]');
  const original = changes.get('index.html');
  interrupt = '/git/commits';
  await page.click('#editor .primary:not(.add)');
  await page.getByText('GitHub-Fehler 503', { exact: false }).waitFor();
  assert.equal(changes.size, 1);
  assert.equal(changes.get('index.html'), original);
  assert(await page.isVisible('#editor img[src^="data:"]'));
  interrupt = 'response';
  await page.click('#editor .primary:not(.add)');
  await saved();
  interrupt = undefined;
  assert.equal(changes.size, 2);
  assert(changes.get('index.html').text.includes([...changes.keys()][1]));
  await page.click('[data-view=dates]');
  await page.setViewportSize({ width: 320, height: 750 });
  for (const venue of ['Bühne & Hof', 'Saal']) {
    await page.click('#create');
    await page.fill('[name=date]', '2099-06-20');
    await page.fill('#editor .fields [name=name]', 'Familientag');
    await page.fill('[name=city]', 'Nürnberg');
    await page.fill('[name=time]', venue === 'Saal' ? '11:00' : '10:00');
    await page.fill('[name=phone]', '0911 123');
    await page.fill('[name=link]', 'https://example.org/');
    await page.fill('[name=extra]', 'https://example.com/');
    await page.fill('[name=venue]', venue);
    await page.click('#editor .primary:not(.add)');
    await saved();
  }
  await page.click('[data-view=pages]');
  await openPage('ueber');
  assert.equal(await page.inputValue('#editor .fields textarea'), text);
  await page.click('#editor .cancel');
  await page.click('[data-view=dates]');
  assert.equal(await page.locator('#items tr').count(), 2);
  const twoShows = changes.get('index.html').text;
  await page.locator('#items button').first().click();
  await page.fill('[name=date]', '2001-01-03');
  await page.fill('[name=city]', 'München');
  await page.click('#editor .primary:not(.add)');
  await saved();
  assert.equal(await page.locator('#items .past').count(), 1);
  assert.match(await page.locator('#items .past').first().textContent(), /03\.01\.2001/);
  await capture('events');
  await page.locator('#items .past button').click();
  await page.click('#editor .danger');
  await saved();
  assert.equal(await page.locator('#items tr').count(), 1);
  changes.get('index.html').sha = 'new-version';
  await page.locator('#items button').first().click();
  await page.fill('[name=city]', 'Entwurf');
  await page.click('#editor .primary:not(.add)');
  await page.getByText('Die Datei hat sich geändert', { exact: false }).waitFor();
  assert.equal(await page.inputValue('[name=city]'), 'Entwurf');
  await page.click('#editor .cancel');
  await page.click('#logout');
  await page.waitForSelector('#login');
  // June 20 in Berlin, still June 19 in the browser's Los Angeles time zone.
  await page.clock.setFixedTime(new Date('2099-06-19T22:15:00Z'));
  await page.goto(site + '/index.html');
  await page.waitForSelector('#dates-list li');
  assert.equal(await page.textContent('.days button[aria-current=date]'), '20');
  assert.equal(await page.textContent('#dates-list .date-where'), 'Nürnberg');
  assert.equal(await page.textContent('#bio-content p'), text);
  assert.equal(await page.textContent('#bio-content h1'), 'Über Geraldino');
  assert.equal(await page.textContent('#musik-content p'), 'Musik & Lieder');
  assert.equal(await page.textContent('#dates-list .date-venue'), 'Saal');
  assert.equal(await page.getAttribute('#dates-list time','datetime'), '2099-06-20T11:00+02:00');
  assert.equal(await page.getAttribute('#dates-list .phone','href'), 'tel:0911123');
  const titleLink = page.locator('#dates-list .event-name a');
  assert.equal(await titleLink.textContent(), 'Familientag');
  assert.equal(await titleLink.getAttribute('href'), 'https://example.org/');
  assert.equal(await page.getAttribute('#dates-list .date-venue a','href'), 'https://example.com/');
  for (const link of [titleLink,page.locator('#dates-list .date-venue a')]) {
    assert.equal(await link.evaluate(a => getComputedStyle(a).textDecorationLine), 'underline');
  }
  await titleLink.hover();
  assert.equal(await titleLink.evaluate(a => getComputedStyle(a).textDecorationStyle), 'wavy');
  assert.equal(await page.title(), 'Testtitel');
  assert.equal(await page.textContent('nav a[href="#musik"]'), 'Meine Musik');
  assert.equal(await page.textContent('footer span'), '© Test');
  assert.equal(await page.getAttribute('#kontakt a', 'href'), 'mailto:test@example.org');
  assert.match(await page.getAttribute('.hero-img', 'src'), /webp$/);
  await page.locator('.hero-img').evaluate(img => img.decode());
  assert.equal(await page.locator('#bio-content a, #bio-content b').count(), 0);
  assert(await page.isHidden('#no-dates'));
  await page.route('**/script.js', route => route.abort());
  await page.reload();
  assert.equal(await page.textContent('#bio-content p'), text);
  assert.equal(await page.textContent('#dates-list .date-where'), 'Nürnberg');
  await page.unroute('**/script.js');
  await page.route(site + '/two-shows.html', route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: twoShows }));
  await page.goto(site + '/two-shows.html');
  const shared = page.locator('.days button');
  const venue = page.locator('#termine li[aria-current] .date-venue');
  await shared.click();
  assert.equal(await venue.textContent(), 'Bühne & Hof');
  await shared.click();
  assert.equal(await venue.textContent(), 'Saal');
  await page.focus('#termine li[aria-current] a');
  assert.equal(await venue.textContent(), 'Saal');
  await page.clock.setFixedTime(new Date('2099-06-30T22:00:00Z'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await page.locator('#dates-list li').count(), 0);
  assert.equal(await page.locator('#past-dates li').count(), 2);
  assert.equal(await page.textContent('.month-bar strong'), 'Juli 2099');
  await page.click('.month-bar button:first-child');
  assert.equal(await page.textContent('.month-bar strong'), 'Juni 2099');
  await shared.press('Enter');
  assert(await page.isVisible('#archive[open] #past-dates'));
  assert.equal(await venue.textContent(), 'Bühne & Hof');
  await page.click('#archive summary');
  await shared.click();
  assert.equal(await page.locator('#past-dates li:focus .date-venue').textContent(), 'Saal');
  await page.click('.month-bar button:last-child');
  assert.equal(await venue.count(), 0);
  await page.goto('http://localhost/admin/index.html');
  await page.getByText('node server.mjs', {exact:false}).waitFor();
  assert(await page.isHidden('#login'));
  assert.equal(await page.locator('a[href*="motive"]').count(), 0);
  assert(!fs.existsSync(path.join(root, 'admin/motive.html')));
  assert.deepEqual(errors, []);
  console.log('Geraldino: public site, editor, calendar, conflicts and mobile checks passed.');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try { await test(browser); } finally { await browser.close(); }
})();
