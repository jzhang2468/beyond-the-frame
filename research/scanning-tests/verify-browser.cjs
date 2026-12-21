const assert = require('node:assert/strict');
const { createReadStream } = require('node:fs');
const { createServer } = require('node:http');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { records } = require('../../source/cma-scanner/catalogue.json');

const root = resolve(__dirname, '../..');
const index = join(root, 'index.html');
const fixture = name => join(__dirname, 'fixtures', name);
const dialog = page => page.getByRole('dialog', { name: 'Scan a painting' });

async function expectedResult(page, record) {
  await dialog(page).getByRole('heading', { name: record.title, exact: true }).waitFor();
  for (const [field, value] of Object.entries({
    artist: record.artist, date: record.date, medium: record.medium, accession: record.id,
  })) {
    assert.equal(await page.locator('#scanner-' + field).textContent(), value);
  }
  assert.match(await page.locator('#scanner-gallery').textContent(), /222/);
  assert.equal(await dialog(page).getByRole('link', { name: /View museum record/ }).getAttribute('href'), record.url);
}

async function dismiss(page) {
  await page.keyboard.press('Escape');
  await dialog(page).waitFor({ state: 'hidden' });
}

function serve(req, res) {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const mediaType = pathname.match(/^\/pages-media\/[a-f0-9]+\.(png|webp|jpg)$/)?.[1];
  if (pathname !== '/' && !mediaType) {
    res.writeHead(404).end();
    return;
  }
  const types = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };
  const stream = createReadStream(mediaType ? join(root, pathname.slice(1)) : index);
  stream.on('open', () => res.writeHead(200, { 'Content-Type': types[mediaType] || 'text/html; charset=utf-8' }));
  stream.on('error', () => res.writeHead(404).end());
  stream.pipe(res);
}

async function main() {
  const server = createServer(serve);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.PLAYWRIGHT_CHANNEL,
      args: [
        '--use-fake-device-for-media-stream',
        '--use-file-for-fake-video-capture=' + fixture('museum-camera.y4m'),
      ],
    });
    const errors = [];
    const offline = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', offline: true });
    const page = await offline.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const requests = [];
    page.on('request', request => requests.push(request.url()));
    const local = pathToFileURL(index).href;
    await page.goto(local + '#app-demo');
    await page.getByRole('button', { name: 'AR Scanning' }).click();
    const launch = page.getByRole('button', { name: 'Try the scanner' });
    await launch.click();
    await dialog(page).getByRole('button', { name: 'Try the sample image' }).click();
    await expectedResult(page, records[0]);
    assert(!requests.some(url => /^https?:/.test(url)), 'The offline recognition path made a network request.');
    await dismiss(page);
    assert(await launch.evaluate(button => button === document.activeElement), 'Closing the scanner restores focus.');

    await page.goto(local + '#scan');
    await dialog(page).waitFor();
    const upload = page.locator('#scanner-file');
    for (const record of records) {
      await upload.setInputFiles(join(root, 'source', 'cma-scanner', 'artworks', record.id + '.jpg'));
      await expectedResult(page, record);
      await dialog(page).getByRole('button', { name: 'Scan another painting' }).click();
    }
    await upload.setInputFiles(fixture('gallery-red-kerchief.jpg'));
    await expectedResult(page, records.find(record => record.id === '1958.39'));
    await dialog(page).getByRole('button', { name: 'Scan another painting' }).click();
    await upload.setInputFiles(fixture('1953.155-out-of-index.jpg'));
    await page.getByRole('status').filter({ hasText: /no reliable match/i }).waitFor();
    assert.equal(await page.locator('#scanner-result').isVisible(), false);
    await upload.setInputFiles({ name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a JPEG') });
    await page.getByRole('status').filter({ hasText: /open|valid|read|image file/i }).waitFor();
    assert.equal(await page.locator('#scanner-result').isVisible(), false);
    await dismiss(page);
    await page.waitForURL(/#app-demo$/);
    await offline.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['camera'], reducedMotion: 'reduce' });
    const camera = await mobile.newPage();
    camera.on('pageerror', error => errors.push(error.message));
    await camera.goto(origin + '/#scan');
    await dialog(camera).getByRole('button', { name: 'Start camera' }).click();
    await camera.waitForFunction(() => document.querySelector('#scanner-video').videoWidth > 0);
    const track = await camera.locator('#scanner-video').evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
    await dialog(camera).getByRole('button', { name: 'Capture & identify' }).click();
    await expectedResult(camera, records[0]);
    await camera.waitForFunction(track => track.readyState === 'ended', track);
    assert(await dialog(camera).evaluate(el => el.scrollWidth <= el.clientWidth), 'The mobile dialog overflows horizontally.');
    await mobile.close();

    const denied = await browser.newPage();
    denied.on('pageerror', error => errors.push(error.message));
    await denied.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await denied.goto(origin + '/#scan');
    await dialog(denied).getByRole('button', { name: 'Start camera' }).click();
    await denied.getByRole('status').filter({ hasText: /denied|blocked|permission/i }).waitFor();
    await dialog(denied).getByRole('button', { name: 'Try the sample image' }).click();
    await expectedResult(denied, records[0]);
    assert.deepEqual(errors, []);
    console.log('Passed offline sample, four collection uploads, independent gallery photo, rejection, invalid file, direct links, focus restoration, simulated camera capture and cleanup, permission fallback, and mobile layout.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
