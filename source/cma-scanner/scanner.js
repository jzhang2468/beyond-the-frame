const artworkScanner = (() => {
  const dialog = document.querySelector('#artwork-scanner');
  const select = id => dialog.querySelector('#scanner-' + id);
  const preview = select('preview');
  const video = select('video');
  const reticle = select('reticle');
  const imageLabel = select('image-label');
  const cameraStart = select('start');
  const capture = select('capture');
  const cameraStop = select('stop');
  const upload = select('upload');
  const sampleButton = select('sample');
  const fileInput = select('file');
  const scope = select('scope');
  const status = select('status');
  const result = select('result');
  const resultTitle = select('result-title');
  const resetButton = select('reset');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently: true});
  const {records} = CMA_SCANNER_CATALOGUE;
  const sample = records.find(record => record.id === '1960.81');
  const bytes = Uint8Array.from(atob(CMA_SCANNER_DESCRIPTORS), char => char.charCodeAt(0));
  const matcher = createPaintingMatcher(records, bytes);
  const wholeFrameMatcher = createPaintingMatcher(records, bytes, { maxDistance: 12.25, minMargin: 7.5 });
  const noMatch = 'No reliable match. Try a closer, straight-on photo of a supported painting.';
  const aim = 'Hold one painting steady inside the frame.';
  let revision = 0;
  let stream;
  let timer;
  let objectUrl;

  scope.textContent = `This prototype recognizes ${records.length} paintings from the Cleveland collection. Images are processed on this device.`;
  select('artworks').replaceChildren(...records.map(record => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.textContent = record.title;
    link.href = record.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    return item;
  }));

  function setStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  function setMode(mode, message) {
    const activeCamera = mode === 'starting' || mode === 'camera';
    const matched = mode === 'matched';
    const busy = mode === 'processing';
    dialog.dataset.state = mode;
    select('inputs').hidden = matched;
    scope.hidden = matched;
    result.hidden = !matched;
    cameraStart.hidden = activeCamera;
    cameraStart.disabled = busy;
    capture.hidden = mode !== 'camera';
    cameraStop.hidden = !activeCamera;
    upload.hidden = activeCamera;
    upload.disabled = busy;
    sampleButton.hidden = activeCamera;
    sampleButton.disabled = busy || !sample;
    video.hidden = mode !== 'camera';
    reticle.hidden = mode !== 'camera';
    preview.hidden = mode === 'camera' || !preview.hasAttribute('src');
    setStatus(message);
  }

  function releaseCamera() {
    const oldStream = stream;
    stream = undefined;
    clearTimeout(timer);
    oldStream?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }

  function clearObjectUrl() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
  }

  function showLabel(message) {
    imageLabel.textContent = message;
    imageLabel.hidden = !message;
  }

  function showImage(url, alt, label) {
    preview.alt = alt;
    if (url) preview.src = url;
    else preview.removeAttribute('src');
    preview.hidden = !url;
    showLabel(label);
  }

  function showSample() {
    showImage(sample?.image, sample ? `${sample.title} by ${sample.artist}` : '', sample ? 'Sample painting' : '');
  }

  function reset(message = '', mode = 'ready') {
    revision += 1;
    releaseCamera();
    clearObjectUrl();
    fileInput.value = '';
    showSample();
    setMode(mode, message);
  }

  function stillCurrent(run) {
    return dialog.open && run === revision;
  }

  function showMatch(record) {
    revision += 1;
    releaseCamera();
    clearObjectUrl();
    showImage(record.image, `${record.title} by ${record.artist}`, 'Collection image');
    resultTitle.textContent = record.title;
    select('artist').textContent = record.artist;
    select('date').textContent = record.date;
    select('medium').textContent = record.medium;
    select('gallery').textContent = record.gallery || 'See museum record';
    select('accession').textContent = record.id;
    select('description').textContent = record.description;
    select('record').href = record.url;
    setMode('matched', 'Painting recognized');
    resultTitle.focus();
  }

  function readPixels(source, sourceWidth, sourceHeight) {
    if (sourceWidth < 20 || sourceHeight < 20) return null;
    const scale = Math.min(1, 720 / Math.max(sourceWidth, sourceHeight));
    const width = Math.round(sourceWidth * scale);
    const height = Math.round(sourceHeight * scale);
    if (width < 20 || height < 20) return null;
    canvas.width = width;
    canvas.height = height;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  }

  function cameraGuide(pixels) {
    const box = video.getBoundingClientRect();
    const guide = reticle.getBoundingClientRect();
    const scale = Math.min(box.width / pixels.width, box.height / pixels.height);
    const left = box.left + (box.width - pixels.width * scale) / 2;
    const top = box.top + (box.height - pixels.height * scale) / 2;
    return {x: (guide.left - left) / scale, y: (guide.top - top) / scale,
      width: guide.width / scale, height: guide.height / scale};
  }

  function matchWholeFrame(pixels) {
    // Allow more color variation only when the full image has a clear runner-up.
    const bounds = { x: 0, y: 0, width: pixels.width, height: pixels.height };
    const match = wholeFrameMatcher.matchCrop(pixels, bounds);
    return Number.isFinite(match?.margin) ? match : null;
  }

  async function checkPhoto(url, alt, label) {
    const run = ++revision;
    releaseCamera();
    showImage(url, alt, label);
    setMode('processing', 'Comparing the painting with the Cleveland collection…');
    try {
      await preview.decode();
      if (!stillCurrent(run)) return;
      const pixels = readPixels(preview, preview.naturalWidth, preview.naturalHeight);
      if (!pixels) {
        setMode('error', 'This image is too small. Choose a larger photo.');
        return;
      }
      const match = matcher.matchPhoto(pixels) || matchWholeFrame(pixels);
      if (match) showMatch(match.record);
      else setMode('unmatched', noMatch);
    } catch {
      if (stillCurrent(run)) reset('This photo could not be opened. Try a JPEG, PNG or WebP image.', 'error');
    }
  }

  function checkCamera(run, previous = null, startedAt = performance.now()) {
    if (!stillCurrent(run) || !stream) return;
    const pixels = readPixels(video, video.videoWidth, video.videoHeight);
    const match = pixels && (matcher.matchFrame(pixels, cameraGuide(pixels)) || matchWholeFrame(pixels));
    if (match && match.record.id === previous) {
      showMatch(match.record);
      return;
    }
    const prompt = match ? 'Hold steady to confirm the match…' : performance.now() - startedAt > 5500 ? noMatch : aim;
    setStatus(prompt);
    timer = setTimeout(() => checkCamera(run, match?.record.id, startedAt), 650);
  }

  function cameraError(error) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return 'Camera access was denied. Allow it in your browser or upload a photo.';
    }
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return 'No camera is available. Upload a photo or try the sample image.';
    }
    return 'The camera could not start. Try again or upload a photo.';
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      reset('Open the page over HTTPS or localhost to use the camera, or upload a photo here.', 'error');
      return;
    }
    const run = ++revision;
    clearObjectUrl();
    showSample();
    setMode('starting', 'Allow camera access to start scanning.');
    cameraStop.focus();
    timer = setTimeout(() => {
      if (stillCurrent(run)) {
        reset('Camera access timed out. Try again or upload a photo.', 'error');
        cameraStart.focus();
      }
    }, 30000);

    try {
      const openedStream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
      if (!stillCurrent(run)) {
        openedStream.getTracks().forEach(track => track.stop());
        return;
      }
      stream = openedStream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener('ended', () => {
          if (stillCurrent(run)) {
            reset('The camera stopped. Start it again or upload a photo.', 'error');
            cameraStart.focus();
          }
        }, {once: true});
      }
      video.srcObject = stream;
      showLabel('Live camera');
      setMode('camera', aim);
      await video.play();
      if (!stillCurrent(run)) return;
      clearTimeout(timer);
      checkCamera(run);
    } catch (error) {
      if (stillCurrent(run)) {
        reset(cameraError(error), 'error');
        cameraStart.focus();
      }
    }
  }

  select('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) reset();
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  window.addEventListener('pagehide', releaseCamera);
  cameraStart.addEventListener('click', startCamera);
  cameraStop.addEventListener('click', () => {
    reset('Camera stopped.');
    cameraStart.focus();
  });
  capture.addEventListener('click', () => {
    const pixels = readPixels(video, video.videoWidth, video.videoHeight);
    if (!pixels) {
      setStatus('Waiting for the first camera frame.');
      return;
    }
    const match = matcher.matchPhoto(pixels, cameraGuide(pixels)) || matchWholeFrame(pixels);
    if (match) showMatch(match.record);
    else setStatus(noMatch);
  });
  upload.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    clearObjectUrl();
    objectUrl = URL.createObjectURL(file);
    void checkPhoto(objectUrl, 'Your uploaded painting photo', 'Your photo');
  });
  sampleButton.addEventListener('click', () => {
    if (!sample) return;
    clearObjectUrl();
    void checkPhoto(sample.image, `${sample.title} by ${sample.artist}`, 'Sample painting');
  });
  resetButton.addEventListener('click', () => {
    reset();
    cameraStart.focus();
  });

  return {
    open() {
      if (dialog.open) return;
      reset();
      dialog.showModal();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
})();
