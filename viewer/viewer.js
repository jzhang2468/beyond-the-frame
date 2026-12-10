const sources = {
  cma: {
    id: 'cma', title: 'Cleveland Museum of Art · Collection record',
    url: 'https://www.clevelandart.org/art/1960.81',
    note: 'Title, date, medium, dimensions, and current collection.'
  },
  francis: {
    id: 'francis', title: 'Henry S. Francis · Museum Bulletin, pp. 196–198',
    url: 'https://archive.org/details/sim_bulletin-of-the-cleveland-museum-of-art_1960-10_47_8/page/196/mode/1up',
    note: 'Color, vigorous brushwork, paint layers, and the illusion of depth.'
  },
  yoder: {
    id: 'yoder', title: 'Dean Yoder & Marcia Steele · “Agapanthus” Exposed',
    url: 'https://www.clevelandart.org/articles/agapanthus-exposed',
    note: 'Cleveland conservators describe the X-radiograph and Monet’s revisions.'
  },
  schafer: {
    id: 'schafer', title: 'Mary Schafer & Johanna Bernstein · Fig. 14–15',
    url: 'https://archive.org/details/9780891780953/page/n60/mode/1up',
    note: 'The Cleveland panel’s lower-left area and its corresponding X-radiograph.'
  },
  kelly: {
    id: 'kelly', title: 'Simon Kelly · Agapanthus exhibition catalogue, p. 41',
    url: 'https://archive.org/details/9780891780953/page/n42/mode/1up',
    note: 'The effect of removing a foreground anchor for the viewer.'
  },
  diederen: {
    id: 'diederen', title: 'Roger Diederen · Cleveland collection catalogue, pp. 458–462',
    url: 'https://library.metmuseum.org/record=b1237173~S1',
    note: 'Catalogue entry on the Cleveland panel. Library record.'
  }
};

const topics = {
  brushwork: {
    number: '01', label: 'Brushwork', title: 'Marks that float',
    body: 'Follow the pale strokes across the upper cluster. A few broken, mostly horizontal marks suggest the edges of floating lilies. Curator Henry S. Francis described Monet’s handling as free and vigorous, built up in thick layers of paint.',
    sources: [sources.francis], x: '62%', y: '23%', zoom: '1.65'
  },
  color: {
    number: '02', label: 'Color & depth', title: 'Light in the water',
    body: 'Look from the shimmering violet above to the greens below. Francis read the shifting green tones as light penetrating the pond, with the plants along the bottom only loosely suggested. The change in color makes the water feel deep even without a horizon.',
    sources: [sources.francis, sources.cma], x: '53%', y: '73%', zoom: '1.43'
  },
  xray: {
    number: '03', label: 'Hidden agapanthus', title: 'A plant under the paint',
    body: 'X-radiographs revealed that Monet covered an agapanthus plant at the lower left. Broad strokes formed the original leaves, while dabs of dense paint marked the agapanthus flower heads. The museum uses X-rays to see these marks through the surface we see today.',
    sources: [sources.yoder, sources.schafer], x: '14%', y: '75%', zoom: '1.55'
  },
  composition: {
    number: '04', label: 'Composition', title: 'Where are you standing?',
    body: 'Simon Kelly argues that the original agapanthus placed the viewer on the pond bank. Painting over it removed a foreground anchor and flattened the pictorial space. Let your eye travel across the full width without a shoreline to tell you where the pond ends.',
    sources: [sources.kelly, sources.cma]
  }
};

const el = (id) => document.getElementById(id);
const artwork = el('artwork');
const stage = el('stage');
const embedded = new URLSearchParams(location.search).get('embed') === 'walkthrough';
if (embedded) {
  document.body.classList.add('embedded');
  document.querySelector('.viewer-actions').prepend(el('open-sources'));
}
el('device-preview').hidden = location.protocol !== 'file:';

const guide = el('guide');
const form = el('chat-form');
const question = el('question');
const guideStatus = el('guide-status');
const topicButtons = [...document.querySelectorAll('[data-topic]')];
const immersiveButtons = [...document.querySelectorAll('[data-immersive]')];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const messages = [];
let topicId = null;
let comparing = false;
let immersive = false;
let pending = false;
let useDeviceModel = false;
let deviceModule;

function linkFor(source) {
  // Only sourced HTTPS citations may be opened from a guide response.
  const verified = Object.values(sources).find((known) => known.url === source.url);
  const link = document.createElement('a');
  link.href = verified ? verified.url : new URL(source.url).href;
  link.textContent = source.title;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function validSources(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => {
    if (!entry || typeof entry.title !== 'string' || typeof entry.url !== 'string') return false;
    try { return new URL(entry.url).protocol === 'https:'; } catch { return false; }
  }).slice(0, 5);
}

function replaceChildrenWithLinks(container, entries) {
  container.replaceChildren(...validSources(entries).map(linkFor));
}

for (const source of Object.values(sources)) {
  const item = document.createElement('li');
  const note = document.createElement('p');
  note.textContent = source.note;
  item.append(linkFor(source), note);
  el('source-list').append(item);
}

function updateStage() {
  const topic = topics[topicId];
  const zoom = !comparing && Boolean(topic?.zoom);
  stage.classList.toggle('zoomed', zoom);
  el('canvas-stack').hidden = comparing;
  el('compare').hidden = !comparing;
  el('stage-label').textContent = comparing ? 'Lower-left detail' : zoom ? topic.label : 'Full canvas';
  if (zoom) {
    stage.style.setProperty('--zoom-x', topic.x);
    stage.style.setProperty('--zoom-y', topic.y);
    stage.style.setProperty('--zoom', topic.zoom);
  }
  const compareButton = el('compare-toggle');
  compareButton.hidden = topicId !== 'xray';
  compareButton.setAttribute('aria-pressed', String(comparing));
  compareButton.firstChild.nodeValue = comparing ? 'Return to painting ' : 'Compare surface and X-ray ';
}

function selectTopic(id, { updateHash = true, showReading = false } = {}) {
  topicId = Object.hasOwn(topics, id) ? id : null;
  const topic = topics[topicId];
  artwork.dataset.focus = topicId ?? 'overview';
  comparing = false;
  for (const button of topicButtons) button.setAttribute('aria-pressed', String(button.dataset.topic === topicId));
  el('reading-label').textContent = topic ? `${topic.number} / ${topic.label}` : 'Guided looking';
  el('reading-title').textContent = topic?.title ?? 'Look into the pond';
  el('reading-lead').textContent = topic?.body ?? 'Follow a detail on the canvas to see how Monet built the water, suggested depth, and painted over an entire plant.';
  const credit = el('reading-credit');
  credit.hidden = !topic;
  replaceChildrenWithLinks(credit, topic?.sources ?? []);
  updateStage();
  if (updateHash) history.replaceState(null, '', topicId ? `#artwork/${topicId}` : '#artwork');
  if (showReading) el('reading-label').scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
}

function renderRoute({ focusTitle = false } = {}) {
  const [view, focus] = location.hash.slice(1).split('/');
  const showArtwork = view === 'artwork' || (!view && new URLSearchParams(location.search).get('view') === 'artwork');
  const entering = showArtwork && artwork.hidden;
  el('arrival').hidden = showArtwork;
  artwork.hidden = !showArtwork;
  el('open-sources').hidden = !showArtwork;
  if (showArtwork) {
    selectTopic(focus, { updateHash: false });
    if (entering && focusTitle) el('artwork-title').focus({ preventScroll: true });
  } else if (immersive) {
    setImmersive(false);
  }
}

for (const button of topicButtons) {
  button.addEventListener('click', () => selectTopic(button.dataset.topic, {
    showReading: matchMedia('(max-width: 690px)').matches && button.classList.contains('hotspot')
  }));
}
el('reset').addEventListener('click', () => selectTopic(null));
el('compare-toggle').addEventListener('click', () => {
  comparing = !comparing;
  updateStage();
  if (matchMedia('(max-width: 690px)').matches) stage.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth' });
});
window.addEventListener('hashchange', () => renderRoute({ focusTitle: true }));
renderRoute();
if (new URLSearchParams(location.search).get('ask') === '1' && !artwork.hidden) guide.showModal();

function setImmersive(enabled) {
  immersive = enabled;
  document.body.classList.toggle('immersive', enabled);
  for (const button of immersiveButtons) button.setAttribute('aria-pressed', String(enabled));
  document.querySelector('[data-immersive-label]').textContent = enabled ? 'Exit immersive view' : 'Immersive view';
  if (!enabled) resetTilt();
}

function resetTilt() {
  stage.style.setProperty('--pitch', '0deg');
  stage.style.setProperty('--yaw', '0deg');
}

for (const button of immersiveButtons) {
  button.addEventListener('click', async () => {
    setImmersive(!immersive);
    if (!immersive && document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else if (immersive && document.fullscreenEnabled) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    if (immersive) stage.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
  });
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) setImmersive(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && immersive && !document.querySelector('dialog[open]')) setImmersive(false);
});
stage.addEventListener('pointermove', (event) => {
  if (!immersive || reduceMotion.matches || comparing || event.pointerType !== 'mouse') return;
  const area = stage.getBoundingClientRect();
  const dx = (event.clientX - area.left) / area.width - .5;
  const dy = (event.clientY - area.top) / area.height - .5;
  stage.style.setProperty('--pitch', `${(-dy * 6).toFixed(2)}deg`);
  stage.style.setProperty('--yaw', `${(dx * 8).toFixed(2)}deg`);
});
stage.addEventListener('pointerleave', resetTilt);

el('open-sources').addEventListener('click', () => el('source-sheet').showModal());
el('open-chat').addEventListener('click', () => guide.showModal());
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}

const deviceButton = el('enable-device-model');
deviceButton.addEventListener('click', async () => {
  if (useDeviceModel) {
    setDeviceMode(false);
    showStatus('On-device AI turned off.');
    return;
  }
  if (location.protocol === 'file:') {
    showStatus('The source guide is available here. Start the bundled preview server to use on-device AI.');
    return;
  }
  deviceButton.disabled = true;
  showStatus('Loading the on-device model…');
  try {
    const module = await getDeviceModule();
    const available = await module.loadOnDevice({onStatus: updateDeviceStatus});
    setDeviceMode(Boolean(available));
    showStatus(available ? 'On-device AI is ready for your questions.' : 'On-device AI is unavailable in this browser. The source guide is still available.');
  } catch {
    showStatus('On-device AI could not load. The source guide is still available.');
  } finally {
    deviceButton.disabled = false;
  }
});

function setDeviceMode(active) {
  useDeviceModel = active;
  deviceButton.setAttribute('aria-pressed', String(active));
  deviceButton.firstChild.nodeValue = active ? 'On-device AI enabled ' : 'Load on-device AI ';
}

function showStatus(value = '') {
  guideStatus.textContent = value;
  guideStatus.hidden = !value;
  guideStatus.parentElement.scrollTop = guideStatus.parentElement.scrollHeight;
}

function appendMessage(role, content, { mode, citations = [] } = {}) {
  const article = document.createElement('article');
  const copy = document.createElement('p');
  article.className = `${role}-message`;
  copy.textContent = content;
  if (role === 'assistant') {
    const label = document.createElement('span');
    label.className = 'answer-label';
    label.textContent = mode === 'model' ? 'AI guide' : 'From the source notes';
    article.append(label);
  }
  article.append(copy);
  const entries = validSources(citations);
  if (entries.length) {
    const sourceList = document.createElement('ul');
    sourceList.className = 'answer-sources';
    for (const source of entries) {
      const item = document.createElement('li');
      item.append(linkFor(source));
      sourceList.append(item);
    }
    article.append(sourceList);
  }
  el('history').append(article);
  article.scrollIntoView({ block: 'nearest' });
}

function sourceAnswer(prompt, focus) {
  const normalized = prompt.toLowerCase();
  let wanted = null;
  if (/x[\s-]?ray|agapanthus|hidden|paint over|under the paint|百子莲|透视|覆盖/.test(normalized)) wanted = 'xray';
  else if (/shore|composition|horizon|standing|bank|构图|岸|地平线/.test(normalized)) wanted = 'composition';
  else if (/colou?r|violet|green|deep|depth|reflection|shade|light|颜色|光|水深|色彩/.test(normalized)) wanted = 'color';
  else if (/brush|paint.*lil|thick|stroke|how.*paint|笔触|笔法|颜料/.test(normalized)) wanted = 'brushwork';
  else if (/\b(it|that|they|more|show me|explain|tell me|here)\b|这|那个|展开/.test(normalized) && focus) wanted = focus;
  if (wanted && topics[wanted]) {
    const topic = topics[wanted];
    return {answer: topic.body, sources: topic.sources, mode: 'source'};
  }
  return {
    answer: 'The reference notes cover this Cleveland panel’s brushwork, color and depth, hidden agapanthus, and composition. Pick a topic or use the source links to look further.',
    sources: [sources.cma, sources.francis, sources.kelly], mode: 'source'
  };
}

async function sourceFallback(input, content, focus) {
  if (location.protocol !== 'file:') {
    try {
      const notes = await import('./artwork-chat.mjs');
      return notes.sourceAnswer(notes.getContext(notes.readChatInput(input)));
    } catch {
      // The embedded notes remain usable if the full source module cannot load.
    }
  }
  return sourceAnswer(content, focus);
}

async function askServer(input) {
  const endpoint = document.querySelector('meta[name="artwork-chat-endpoint"]').content;
  if (!endpoint || location.protocol === 'file:') return null;
  const signal = AbortSignal.timeout(15000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
    const payload = await response.json();
    return typeof payload.answer === 'string' && ['model', 'source'].includes(payload.mode) ? payload : null;
  } catch {
    return null;
  }
}

async function askDevice(input) {
  try {
    const module = await getDeviceModule();
    return await module.answerOnDevice(input, {onStatus: updateDeviceStatus});
  } catch {
    return null;
  }
}

function getDeviceModule() {
  deviceModule ??= import('./on-device.js').catch((error) => {
    deviceModule = undefined;
    throw error;
  });
  return deviceModule;
}

function updateDeviceStatus(status) {
  if (status.phase === 'loading') {
    const progress = status.progress == null ? '' : ` ${Math.round(status.progress)}%`;
    showStatus(`Loading the on-device model…${progress}`);
  } else if (status.phase === 'generating') {
    showStatus('Looking at your question…');
  }
}

async function sendQuestion(text) {
  const content = text.trim().slice(0, 800);
  if (!content || pending) return;
  pending = true;
  const sendButton = form.querySelector('button');
  sendButton.disabled = true;
  question.value = '';
  messages.push({role: 'user', content});
  appendMessage('user', content);
  showStatus('Reading your question…');
  const focus = topicId;
  const input = {messages: messages.slice(-11), focus};
  let response;
  try {
    if (useDeviceModel) {
      response = await askDevice(input);
    } else {
      response = await askServer(input);
    }
    response ??= await sourceFallback(input, content, focus);
    messages.push({role: 'assistant', content: response.answer});
    appendMessage('assistant', response.answer, {mode: response.mode, citations: response.sources});
    showStatus(response.mode === 'source' && useDeviceModel ? 'On-device AI was unavailable. This answer uses the source notes.' : '');
  } finally {
    pending = false;
    sendButton.disabled = false;
    if (guide.open) question.focus({preventScroll: true});
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void sendQuestion(question.value);
});
question.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (question.value.trim() && !pending) form.requestSubmit();
  }
});
for (const button of el('suggestions').querySelectorAll('button')) {
  button.addEventListener('click', () => void sendQuestion(button.textContent));
}
