const COARSE_GRID = 7;
const FINE_GRID = COARSE_GRID * 2;
const COARSE_LENGTH = COARSE_GRID ** 2 * 3;
const FINE_LENGTH = FINE_GRID ** 2 * 3;
const HEADER_LENGTH = 1;
const FINE_START = HEADER_LENGTH + COARSE_LENGTH;
const SHORTLIST_SIZE = 6;
const COARSE_WEIGHT = COARSE_GRID ** 2 * 6;

export const PAINTING_DESCRIPTOR_BYTES = FINE_START + FINE_LENGTH;

function makeIntegralImage({data, width, height}) {
  if (!data || !Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 ||
    data.length !== width * height * 4) {
    throw new TypeError('A nonempty RGBA image is required.');
  }

  const stride = width + 1;
  const length = stride * (height + 1);
  const red = new Uint32Array(length);
  const green = new Uint32Array(length);
  const blue = new Uint32Array(length);
  for (let y = 0; y < height; y += 1) {
    let rowRed = 0;
    let rowGreen = 0;
    let rowBlue = 0;
    let pixel = y * width * 4;
    let cell = (y + 1) * stride + 1;
    for (let x = 0; x < width; x += 1) {
      rowRed += data[pixel];
      rowGreen += data[pixel + 1];
      rowBlue += data[pixel + 2];
      red[cell] = red[cell - stride] + rowRed;
      green[cell] = green[cell - stride] + rowGreen;
      blue[cell] = blue[cell - stride] + rowBlue;
      pixel += 4;
      cell += 1;
    }
  }
  return {red, green, blue, stride, width, height};
}

function meanCell(channel, topLeft, topRight, bottomLeft, bottomRight, size) {
  return (channel[bottomRight] - channel[bottomLeft] - channel[topRight] + channel[topLeft]) / size;
}

function quantize(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function cropDescriptor(image, crop) {
  const {red, green, blue, stride, width, height} = image;
  const pixels = new Float32Array(FINE_LENGTH);
  let sum = 0;
  let sumSquares = 0;
  for (let row = 0; row < FINE_GRID; row += 1) {
    const top = Math.min(height - 1, Math.round(crop.y + row * crop.height / FINE_GRID));
    const bottom = Math.max(top + 1, Math.round(crop.y + (row + 1) * crop.height / FINE_GRID));
    for (let col = 0; col < FINE_GRID; col += 1) {
      const left = Math.min(width - 1, Math.round(crop.x + col * crop.width / FINE_GRID));
      const right = Math.max(left + 1, Math.round(crop.x + (col + 1) * crop.width / FINE_GRID));
      const size = (bottom - top) * (right - left);
      const topLeft = top * stride + left;
      const topRight = top * stride + right;
      const bottomLeft = bottom * stride + left;
      const bottomRight = bottom * stride + right;
      const r = meanCell(red, topLeft, topRight, bottomLeft, bottomRight, size);
      const g = meanCell(green, topLeft, topRight, bottomLeft, bottomRight, size);
      const b = meanCell(blue, topLeft, topRight, bottomLeft, bottomRight, size);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const index = (row * FINE_GRID + col) * 3;
      pixels[index] = luma;
      pixels[index + 1] = 0.57 * (b - luma);
      pixels[index + 2] = 0.71 * (r - luma);
      sum += luma;
      sumSquares += luma * luma;
    }
  }

  const count = FINE_GRID ** 2;
  const average = sum / count;
  const deviation = Math.sqrt(Math.max(0, sumSquares / count - average ** 2));
  const lumaScale = 45 / (deviation + 14);
  const descriptor = new Uint8Array(PAINTING_DESCRIPTOR_BYTES);
  descriptor[0] = quantize(deviation * 2);
  for (let cell = 0; cell < FINE_LENGTH; cell += 3) {
    descriptor[FINE_START + cell] = quantize(128 + (pixels[cell] - average) * lumaScale);
    descriptor[FINE_START + cell + 1] = quantize(128 + pixels[cell + 1]);
    descriptor[FINE_START + cell + 2] = quantize(128 + pixels[cell + 2]);
  }
  for (let row = 0; row < COARSE_GRID; row += 1) {
    for (let col = 0; col < COARSE_GRID; col += 1) {
      const upper = FINE_START + (row * 2 * FINE_GRID + col * 2) * 3;
      const lower = upper + FINE_GRID * 3;
      const output = HEADER_LENGTH + (row * COARSE_GRID + col) * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        descriptor[output + channel] = Math.round((
          descriptor[upper + channel] + descriptor[upper + channel + 3] +
          descriptor[lower + channel] + descriptor[lower + channel + 3]
        ) / 4);
      }
    }
  }
  return descriptor;
}

export function describePainting(imageData) {
  const image = makeIntegralImage(imageData);
  return cropDescriptor(image, {x: 0, y: 0, width: image.width, height: image.height});
}

function asCrop(rect, image) {
  if (!rect || ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)) return null;
  const x = Math.min(image.width - 1, Math.max(0, Math.round(rect.x)));
  const y = Math.min(image.height - 1, Math.max(0, Math.round(rect.y)));
  const right = Math.min(image.width, Math.round(rect.x + rect.width));
  const bottom = Math.min(image.height, Math.round(rect.y + rect.height));
  if (right - x < FINE_GRID || bottom - y < FINE_GRID) return null;
  return {x, y, width: right - x, height: bottom - y};
}

function edgePeaks(image, vertical, firstHalf, slope = 0) {
  const length = vertical ? image.width : image.height;
  const cross = vertical ? image.height : image.width;
  const step = Math.max(1, Math.round(length * 0.006));
  const start = Math.max(step, Math.round(length * (firstHalf ? 0.015 : 0.61)));
  const end = Math.min(length - step - 1, Math.round(length * (firstHalf ? 0.39 : 0.985)));
  const peaks = [];
  for (let pos = start; pos <= end; pos += 1) {
    let strong = 0;
    let sum = 0;
    for (let i = 0; i < 40; i += 1) {
      const sample = Math.round(cross * (0.27 + i * 0.46 / 39));
      const at = Math.round(pos + slope * (sample - cross / 2));
      if (at < step || at + step >= length) continue;
      const center = vertical ? (sample * image.width + at) * 4 : (at * image.width + sample) * 4;
      const delta = (vertical ? 1 : image.width) * step * 4;
      const low = center - delta;
      const high = center + delta;
      const difference = (Math.abs(image.data[low] - image.data[high]) +
        Math.abs(image.data[low + 1] - image.data[high + 1]) +
        Math.abs(image.data[low + 2] - image.data[high + 2])) / 3;
      if (difference >= 12) strong += 1;
      sum += Math.min(difference, 52);
    }
    if (strong >= 19) peaks.push({pos, slope, score: sum * strong});
  }
  peaks.sort((a, b) => b.score - a.score);
  const first = peaks[0];
  if (!first) return [];
  const second = peaks.find(peak => Math.abs(first.pos - peak.pos) >= 0.045 * length);
  return second ? [first, second] : [first];
}

function frameCrops(imageData, guide) {
  const {width, height} = imageData;
  const options = new Map();
  function add(rect) {
    const crop = asCrop(rect, imageData);
    if (!crop) return;
    const key = [crop.x, crop.y, crop.width, crop.height].join(',');
    options.set(key, crop);
  }
  function centered(w, h) {
    add({x: (width - w) / 2, y: (height - h) / 2, width: w, height: h});
  }

  if (guide) add(guide);
  centered(width, height);
  for (const scale of [0.9, 0.78, 0.65]) centered(width * scale, height * scale);
  for (const aspect of [0.66, 0.86, 1, 1.2, 1.5, 1.8, 2.2]) {
    const fullWidth = Math.min(width, height * aspect);
    for (const scale of [0.92, 0.76, 0.62]) {
      const w = fullWidth * scale;
      centered(w, w / aspect);
    }
  }

  const left = edgePeaks(imageData, true, true);
  const right = edgePeaks(imageData, true, false);
  const top = edgePeaks(imageData, false, true);
  const bottom = edgePeaks(imageData, false, false);
  if (left.length && right.length && top.length && bottom.length) {
    for (const {pos: x} of left) {
      for (const {pos: r} of right) {
        for (const {pos: y} of top) {
          for (const {pos: b} of bottom) {
            add({x, y, width: r - x, height: b - y});
          }
        }
      }
    }
  }
  return options.values();
}

// A website page often has one flat background around small, off-center images.
function pageBackground({data, width, height}) {
  const counts = new Uint32Array(4096);
  const step = Math.max(1, Math.floor(Math.min(width, height) / 72));
  let samples = 0;
  let mode = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const offset = (y * width + x) * 4;
      const key = ((data[offset] >> 4) << 8) | (data[offset + 1] & 240) | (data[offset + 2] >> 4);
      counts[key] += 1;
      if (counts[key] > counts[mode]) mode = key;
      samples += 1;
    }
  }
  if (counts[mode] < samples * 0.16) return null;
  return [(mode >> 8) * 16 + 8, ((mode >> 4) & 15) * 16 + 8, (mode & 15) * 16 + 8];
}

function pageImageBounds(image) {
  const background = pageBackground(image);
  if (!background) return [];
  const {data, width, height} = image;
  const tileSize = Math.max(3, Math.round(Math.min(width, height) / 80));
  const columns = Math.ceil(width / tileSize);
  const rows = Math.ceil(height / tileSize);
  const tiles = new Array(columns * rows);

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const startX = col * tileSize;
      const startY = row * tileSize;
      const endX = Math.min(width, startX + tileSize);
      const endY = Math.min(height, startY + tileSize);
      let left = endX;
      let top = endY;
      let right = startX;
      let bottom = startY;
      let count = 0;
      for (let y = startY; y < endY; y += 1) {
        for (let x = startX; x < endX; x += 1) {
          const offset = (y * width + x) * 4;
          const distance = Math.max(
            Math.abs(data[offset] - background[0]),
            Math.abs(data[offset + 1] - background[1]),
            Math.abs(data[offset + 2] - background[2])
          );
          if (distance <= 29) continue;
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x + 1);
          bottom = Math.max(bottom, y + 1);
          count += 1;
        }
      }
      if (count >= tileSize ** 2 * 0.22) tiles[row * columns + col] = {left, top, right, bottom, count};
    }
  }

  const components = [];
  for (let index = 0; index < tiles.length; index += 1) {
    const first = tiles[index];
    if (!first) continue;
    const bounds = {...first, count: 0};
    const pending = [index];
    while (pending.length) {
      const current = pending.pop();
      const tile = tiles[current];
      if (!tile) continue;
      tiles[current] = null;
      bounds.left = Math.min(bounds.left, tile.left);
      bounds.top = Math.min(bounds.top, tile.top);
      bounds.right = Math.max(bounds.right, tile.right);
      bounds.bottom = Math.max(bounds.bottom, tile.bottom);
      bounds.count += tile.count;
      if (current % columns > 0) pending.push(current - 1);
      if (current % columns < columns - 1) pending.push(current + 1);
      if (current >= columns) pending.push(current - columns);
      if (current < tiles.length - columns) pending.push(current + columns);
    }
    const componentWidth = bounds.right - bounds.left;
    const componentHeight = bounds.bottom - bounds.top;
    const area = componentWidth * componentHeight;
    if (componentWidth < Math.max(28, width * 0.13) ||
      componentHeight < Math.max(28, height * 0.13) ||
      bounds.count < area * 0.35 || area >= width * height * 0.92) continue;
    components.push({x: bounds.left, y: bounds.top, width: componentWidth, height: componentHeight});
  }
  return components.sort((a, b) => b.width * b.height - a.width * a.height).slice(0, 8);
}

function pageCrops(image) {
  const proposals = new Map();
  for (const bounds of pageImageBounds(image)) {
    for (const scale of [-0.02, 0, 0.018, 0.035, 0.055, 0.075]) {
      const inset = Math.round(Math.min(bounds.width, bounds.height) * scale);
      const crop = asCrop({
        x: bounds.x + inset, y: bounds.y + inset,
        width: bounds.width - inset * 2, height: bounds.height - inset * 2
      }, image);
      if (crop) proposals.set([crop.x, crop.y, crop.width, crop.height].join(','), crop);
    }
  }
  return proposals.values();
}

function adjustedGuideCrops(image, guide) {
  const bounds = asCrop(guide || {x: 0, y: 0, width: image.width, height: image.height}, image);
  if (!bounds) return [];
  const proposals = new Map();
  const margins = [-0.02, 0, 0.02, 0.04, 0.06];
  const pairs = margins.flatMap(start => margins.map(end => [start, end]));
  for (const [left, right] of pairs) {
    for (const [top, bottom] of pairs) {
      const crop = asCrop({
        x: bounds.x + bounds.width * left,
        y: bounds.y + bounds.height * top,
        width: bounds.width * (1 - left - right),
        height: bounds.height * (1 - top - bottom)
      }, image);
      if (crop) proposals.set([crop.x, crop.y, crop.width, crop.height].join(','), crop);
    }
  }
  return proposals.values();
}

function bestEdge(image, vertical, firstHalf) {
  let best = null;
  for (const slope of [0, -0.04, 0.04, -0.08, 0.08, -0.12, 0.12, -0.16, 0.16]) {
    const edge = edgePeaks(image, vertical, firstHalf, slope)[0];
    if (edge && (!best || edge.score > best.score)) best = edge;
  }
  return best;
}

function findCorners(image) {
  const left = bestEdge(image, true, true);
  const right = bestEdge(image, true, false);
  const top = bestEdge(image, false, true);
  const bottom = bestEdge(image, false, false);
  if (!left || !right || !top || !bottom || Math.abs(left.slope - right.slope) > 0.18 ||
    Math.abs(top.slope - bottom.slope) > 0.18) return null;

  function intersection(vertical, horizontal) {
    const xBase = vertical.pos - vertical.slope * image.height / 2;
    const yBase = horizontal.pos - horizontal.slope * image.width / 2;
    const x = (xBase + vertical.slope * yBase) / (1 - vertical.slope * horizontal.slope);
    return [x, yBase + horizontal.slope * x];
  }
  const corners = [intersection(left, top), intersection(right, top),
    intersection(right, bottom), intersection(left, bottom)];
  if (corners.some(([x, y]) => x < 0 || y < 0 || x >= image.width - 1 || y >= image.height - 1)) return null;
  return corners;
}

// Map a roughly rectangular artwork back to a frontal view when wall edges are visible.
function rectifyPainting(image) {
  const corners = findCorners(image);
  if (!corners) return null;
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
  const horizontal = (Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x3, y2 - y3)) / 2;
  const vertical = (Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x0, y3 - y0)) / 2;
  if (horizontal < image.width * 0.23 || vertical < image.height * 0.23) return null;

  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < 1) return null;
  const perspectiveX = (dx3 * dy2 - dx2 * dy3) / determinant;
  const perspectiveY = (dx1 * dy3 - dx3 * dy1) / determinant;
  const alongX = [x1 - x0 + perspectiveX * x1, y1 - y0 + perspectiveX * y1];
  const alongY = [x3 - x0 + perspectiveY * x3, y3 - y0 + perspectiveY * y3];
  const scale = Math.min(1, 160 / Math.max(horizontal, vertical));
  const width = Math.max(FINE_GRID, Math.round(horizontal * scale));
  const height = Math.max(FINE_GRID, Math.round(vertical * scale));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const denominator = 1 + perspectiveX * u + perspectiveY * v;
      const sourceX = (x0 + alongX[0] * u + alongY[0] * v) / denominator;
      const sourceY = (y0 + alongX[1] * u + alongY[1] * v) / denominator;
      const column = Math.floor(sourceX);
      const row = Math.floor(sourceY);
      const offset = (row * image.width + column) * 4;
      const below = offset + image.width * 4;
      const dx = sourceX - column;
      const dy = sourceY - row;
      const output = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        const aboveColor = image.data[offset + channel] * (1 - dx) + image.data[offset + channel + 4] * dx;
        const belowColor = image.data[below + channel] * (1 - dx) + image.data[below + channel + 4] * dx;
        data[output + channel] = aboveColor * (1 - dy) + belowColor * dy;
      }
      data[output + 3] = 255;
    }
  }
  return {data, width, height};
}

function coarseDistance(reference, offset, descriptor, limit) {
  let distance = 0;
  for (let i = HEADER_LENGTH; i < FINE_START; i += 3) {
    distance += 4 * Math.abs(descriptor[i] - reference[offset + i]) +
      Math.abs(descriptor[i + 1] - reference[offset + i + 1]) +
      Math.abs(descriptor[i + 2] - reference[offset + i + 2]);
    if (distance > limit) return distance;
  }
  return distance;
}

function fineDistance(reference, offset, descriptor) {
  let distance = 0;
  let edges = 0;
  const stride = FINE_GRID * 3;
  for (let i = FINE_START; i < PAINTING_DESCRIPTOR_BYTES; i += 3) {
    const delta = descriptor[i] - reference[offset + i];
    distance += 4 * Math.abs(delta) +
      Math.abs(descriptor[i + 1] - reference[offset + i + 1]) +
      Math.abs(descriptor[i + 2] - reference[offset + i + 2]);
    if ((i - FINE_START) % stride) {
      edges += Math.abs(delta - (descriptor[i - 3] - reference[offset + i - 3]));
    }
    if (i - FINE_START >= stride) {
      edges += Math.abs(delta - (descriptor[i - stride] - reference[offset + i - stride]));
    }
  }
  const contrast = Math.abs(descriptor[0] - reference[offset]);
  return (distance + edges * 0.65) / (6 * FINE_GRID ** 2) + contrast * 0.025;
}

export function createPaintingMatcher(records, packedDescriptors, {
  maxDistance = 8.25,
  minMargin = 2.35
} = {}) {
  const references = packedDescriptors instanceof Uint8Array ? packedDescriptors : new Uint8Array(packedDescriptors);
  if (references.byteLength !== records.length * PAINTING_DESCRIPTOR_BYTES) {
    throw new Error('Painting reference list and descriptor file do not agree.');
  }
  const logAspect = records.map(record => record.width > 0 && record.height > 0
    ? Math.log(record.width / record.height)
    : null);

  function matchCrops(image, crops) {
    const matches = new Map();
    for (const crop of crops) {
      const descriptor = cropDescriptor(image, crop);
      if (descriptor[0] < 7) continue;
      const cropAspect = Math.log(crop.width / crop.height);
      const shortlist = [];
      for (let index = 0; index < records.length; index += 1) {
        const aspect = logAspect[index];
        const aspectError = aspect === null ? 0 : Math.abs(cropAspect - aspect);
        if (aspectError > 0.42) continue;
        const aspectPenalty = aspectError * 8;
        const last = shortlist.length === SHORTLIST_SIZE ? shortlist[SHORTLIST_SIZE - 1].coarse : Infinity;
        const offset = index * PAINTING_DESCRIPTOR_BYTES;
        const weightedAspectPenalty = aspectPenalty * COARSE_WEIGHT;
        const coarse = coarseDistance(references, offset, descriptor, last - weightedAspectPenalty) + weightedAspectPenalty;
        if (coarse >= last) continue;
        shortlist.push({index, coarse, aspectPenalty});
        shortlist.sort((a, b) => a.coarse - b.coarse);
        if (shortlist.length > SHORTLIST_SIZE) shortlist.pop();
      }
      for (const {index, aspectPenalty} of shortlist) {
        const record = records[index];
        const key = record.id ?? record.artworkId ?? index;
        const distance = fineDistance(references, index * PAINTING_DESCRIPTOR_BYTES, descriptor) + aspectPenalty;
        if (distance < (matches.get(key)?.distance ?? Infinity)) {
          matches.set(key, {record, distance});
        }
      }
    }

    const [first, second] = [...matches.values()].sort((a, b) => a.distance - b.distance);
    if (!first) return null;
    const margin = second ? second.distance - first.distance : Infinity;
    if (first.distance > maxDistance || margin < minMargin) return null;
    return {record: first.record, score: first.distance, margin};
  }

  function matchFrame(imageData, guide, image = makeIntegralImage(imageData)) {
    const match = matchCrops(image, frameCrops(imageData, guide));
    if (match) return match;
    const pageMatch = matchCrops(image, pageCrops(imageData));
    if (pageMatch) return pageMatch;
    const rectified = rectifyPainting(imageData);
    if (!rectified) return null;
    const {width, height} = rectified;
    return matchCrops(makeIntegralImage(rectified), [{x: 0, y: 0, width, height}]);
  }

  return {
    matchFrame(imageData, guide) {
      return matchFrame(imageData, guide);
    },
    matchPhoto(imageData, guide) {
      const image = makeIntegralImage(imageData);
      return matchFrame(imageData, guide, image) || matchCrops(image, adjustedGuideCrops(imageData, guide));
    },
    matchCrop(imageData, rect) {
      const crop = asCrop(rect, imageData);
      return crop ? matchCrops(makeIntegralImage(imageData), [crop]) : null;
    }
  };
}
