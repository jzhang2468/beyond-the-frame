import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createPaintingMatcher } from '../../source/cma-scanner/collection-matcher.js';

const source = new URL('../../source/cma-scanner/', import.meta.url);
const catalogue = JSON.parse(await readFile(new URL('catalogue.json', source), 'utf8'));
const descriptors = await readFile(new URL('descriptors.bin', source));
const matcher = createPaintingMatcher(catalogue.records, descriptors);
const completeArtwork = createPaintingMatcher(catalogue.records, descriptors, { maxDistance: 12.25, minMargin: 7.5 });

const resize = String.raw`
import struct, sys
from PIL import Image, ImageOps
with Image.open(sys.argv[1]) as source:
    image = ImageOps.exif_transpose(source).convert('RGBA')
    image.thumbnail((720, 720), Image.Resampling.LANCZOS)
    sys.stdout.buffer.write(struct.pack('>II', image.width, image.height))
    sys.stdout.buffer.write(image.tobytes())
`;

function readPhoto(url) {
  const bytes = execFileSync(process.env.CMA_PYTHON || 'python3', ['-c', resize, fileURLToPath(url)], { maxBuffer: 3_000_000 });
  return { width: bytes.readUInt32BE(0), height: bytes.readUInt32BE(4), data: bytes.subarray(8) };
}

function fullFrame(frame) {
  return completeArtwork.matchCrop(frame, { x: 0, y: 0, width: frame.width, height: frame.height });
}

function matchPhoto(url) {
  const frame = readPhoto(url);
  const initial = matcher.matchPhoto(frame);
  if (initial) return { ...initial, via: 'normal' };
  const fallback = fullFrame(frame);
  return Number.isFinite(fallback?.margin) ? { ...fallback, via: 'complete frame' } : null;
}

const fixtures = new URL('./fixtures/', import.meta.url);
const accessionCases = catalogue.records.flatMap(({ id }) => [
  [new URL(`artworks/${id}.jpg`, source), id],
  [new URL(`${id}-print.jpg`, fixtures), id],
  [new URL(`${id}-gallery.jpg`, fixtures), id],
]);
const negativeFiles = [
  ...['1944.485', '1947.196', '1953.155', '1958.20', '1958.21', '1958.31'].map(id => `${id}-out-of-index.jpg`),
  'aic-16568-water-lilies.jpg', 'aic-87088-water-lily-pond.jpg',
  'triptych-middle.jpg', 'triptych-right.jpg', 'gallery-monet-triptych.jpg',
  'only-aspect-5.jpg', 'plain-wall.jpg',
];
const cases = [
  ...accessionCases,
  [new URL('gallery-red-kerchief.jpg', fixtures), '1958.39'],
  ...negativeFiles.map(file => [new URL(file, fixtures), null]),
];

const results = cases.map(([url, expected]) => {
  const match = matchPhoto(url);
  return {
    file: url.pathname.split('/').at(-1),
    expected,
    actual: match?.record.id ?? null,
    via: match?.via,
    distance: match?.score?.toFixed(2),
  };
});
console.table(results);
for (const { actual, expected, file } of results) assert.equal(actual, expected, file);

const onlyMatch = fullFrame(readPhoto(new URL('only-aspect-5.jpg', fixtures)));
assert.equal(onlyMatch.record.id, '1960.81');
assert.equal(onlyMatch.margin, Infinity);
assert.ok(onlyMatch.score > 8.25 && onlyMatch.score < 12.25);
console.log(`Passed ${cases.length} recognition cases and the one-candidate rejection check.`);
