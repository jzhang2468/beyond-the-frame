// Build the scanner data from official CC0 catalog records and reference images.
// Requires Node.js 22+ and Python 3 with Pillow. Set CMA_PYTHON to override python.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { describePainting, PAINTING_DESCRIPTOR_BYTES } from './collection-matcher.js';

const accessions = ['1960.81', '1958.39', '1993.236', '2023.38'];
const api = 'https://openaccess-api.clevelandart.org';
const gallery = '222 Impressionism & Post-Impressionism';
const artworkFolder = new URL('./artworks/', import.meta.url);

const prepareImage = String.raw`
import io
import struct
import sys
from PIL import Image, ImageCms, ImageOps

with Image.open(io.BytesIO(sys.stdin.buffer.read())) as image:
    image = ImageOps.exif_transpose(image)
    profile = image.info.get('icc_profile')
    if profile:
        image = ImageCms.profileToProfile(
            image,
            ImageCms.ImageCmsProfile(io.BytesIO(profile)),
            ImageCms.createProfile('sRGB'),
            outputMode='RGB',
        )
    else:
        image = image.convert('RGB')
    image.thumbnail((720, 720), Image.Resampling.LANCZOS)
    output = io.BytesIO()
    image.save(output, format='JPEG', quality=84, optimize=True, progressive=True)
    photo = output.getvalue()
    image = Image.open(io.BytesIO(photo)).convert('RGBA')
    sys.stdout.buffer.write(struct.pack('>III', image.width, image.height, len(photo)))
    sys.stdout.buffer.write(photo)
    sys.stdout.buffer.write(image.tobytes())
`;

async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Cleveland Museum of Art returned HTTP ${response.status} for ${url}.`);
  return response;
}

async function decodeReference(jpeg) {
  const python = process.env.CMA_PYTHON || 'python';
  const processImage = spawn(python, ['-c', prepareImage]);
  const chunks = [];
  const errors = [];
  processImage.stdout.on('data', chunk => chunks.push(chunk));
  processImage.stderr.on('data', chunk => errors.push(chunk));
  processImage.stdin.on('error', () => {});
  const finished = new Promise((resolve, reject) => {
    processImage.on('error', reject);
    processImage.on('close', code => {
      if (code !== 0) reject(new Error(`Image processing failed: ${Buffer.concat(errors)}`));
      else resolve(Buffer.concat(chunks));
    });
  });
  processImage.stdin.end(jpeg);
  const image = await finished;
  const width = image.readUInt32BE(0);
  const height = image.readUInt32BE(4);
  const dataStart = 12 + image.readUInt32BE(8);
  return {
    width,
    height,
    photo: image.subarray(12, dataStart),
    descriptor: describePainting({ data: image.subarray(dataStart), width, height }),
  };
}

async function indexRecord(id) {
  const apiUrl = `${api}/api/artworks/${id}`;
  const { data } = await (await request(apiUrl)).json();
  const imageUrl = data?.images?.web?.url;
  if (data?.accession_number !== id || data.type !== 'Painting' ||
    data.share_license_status !== 'CC0' || data.current_location !== gallery ||
    !imageUrl || new URL(imageUrl).hostname !== 'openaccess-cdn.clevelandart.org') {
    throw new Error(`Cleveland Museum of Art metadata for ${id} did not match the Gallery 222 prototype.`);
  }
  const { width, height, photo, descriptor } = await decodeReference(
    Buffer.from(await (await request(imageUrl)).arrayBuffer()),
  );
  const artist = data.creators.find(creator => creator.role === 'artist') || data.creators[0];
  if (!artist?.description || !data.title || !data.creation_date || !data.technique || !data.url) {
    throw new Error(`Cleveland Museum of Art metadata for ${id} is missing a required display field.`);
  }
  return {
    descriptor,
    photo,
    record: {
      id,
      title: data.title,
      artist: artist.description.replace(/\s+\([^()]+\)$/, ''),
      date: data.creation_date,
      medium: data.technique,
      gallery: data.current_location,
      description: data.description,
      credit: data.creditline,
      url: data.url.replace('://clevelandart.org/', '://www.clevelandart.org/'),
      image: `./artworks/${id}.jpg`,
      imageUrl,
      apiUrl,
      license: data.share_license_status,
      width,
      height,
    },
  };
}

const indexed = await Promise.all(accessions.map(indexRecord));
const catalogue = {
  source: 'The Cleveland Museum of Art Open Access',
  sourceUrl: `${api}/`,
  indexedAt: new Date().toISOString(),
  descriptorURL: './descriptors.bin',
  descriptorBytes: PAINTING_DESCRIPTOR_BYTES,
  records: indexed.map(({ record }) => record),
};
await mkdir(artworkFolder, { recursive: true });
await Promise.all([
  ...indexed.map(({ record, photo }) => writeFile(new URL(`${record.id}.jpg`, artworkFolder), photo)),
  writeFile(new URL(catalogue.descriptorURL, import.meta.url), Buffer.concat(indexed.map(({ descriptor }) => descriptor))),
]);
await writeFile(new URL('./catalogue.json', import.meta.url), JSON.stringify(catalogue, null, 2) + '\n');
console.log(`Indexed ${indexed.length} Gallery 222 paintings.`);
