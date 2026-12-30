(() => {
  const film = document.querySelector('.shell-film');
  const find = sel => film.querySelector(sel);
  const video = find('video'), watch = find('.watch'), note = find('.player-note');
  const nav = find('.film-nav'), scenes = Array.from(nav.querySelectorAll('button'));
  const compat = find('.compat'), still = find('.still'), canvas = find('.frames');
  const controls = find('.movie-controls'), toggle = find('.pause-play');
  const slider = find('input'), clock = find('.time'), sound = find('.sound');
  const ctx = canvas.getContext('2d');
  const duration = 12, fps = 15;
  let frames = false, requested = false, pending = 0, nativeReady = false;
  let blob, watchdog, source, audio, recording, muted = false;
  let position = 0, origin = 0, frameId = 0, last = -1, playing = false, sequence = 0;
  const sheets = new Map();

  function highlight(t) {
    const active = scenes.filter(b => Number(b.dataset.time) <= t).pop();
    scenes.forEach(b => {
      if (b === active) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }
  function prompt(text) {
    find('.watch b').textContent = text;
    watch.setAttribute('aria-label', text + ', 12 seconds');
    watch.hidden = false;
    watch.disabled = text === 'Loading…';
  }
  function stopSound() {
    if (source) { source.stop(); source.disconnect(); source = null; }
  }
  function syncSound() {
    stopSound();
    if (!playing || !recording || muted || position >= duration) return;
    source = audio.createBufferSource();
    source.buffer = recording;
    source.connect(audio.destination);
    source.start(0, position);
  }
  function unlockSound() {
    if (muted || sound.hidden) return;
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)();
        fetch('../assets/video/drive/engine.wav').then(r => r.arrayBuffer())
          .then(bytes => audio.decodeAudioData(bytes))
          .then(buffer => { recording = buffer; syncSound(); })
          .catch(() => { sound.hidden = true; });
      }
      audio.resume().catch(() => { sound.hidden = true; });
    } catch { sound.hidden = true; }
  }

  // Each sheet contains one second of the actual footage in three columns.
  // Keep only the current and nearby seconds decoded on memory-limited phones.
  function sheet(second) {
    if (!sheets.has(second)) {
      const image = new Image();
      const ready = new Promise(resolve => {
        const timeout = setTimeout(() => resolve(false), 12000);
        image.onload = () => { clearTimeout(timeout); resolve(true); };
        image.onerror = () => { clearTimeout(timeout); resolve(false); };
        image.src = '../assets/video/drive/sec-' + String(second).padStart(2,'0') + '.webp';
      });
      sheets.set(second, {image, ready});
    }
    return sheets.get(second);
  }
  function queue(second) {
    for (const key of sheets.keys()) if (key < second - 1 || key > second + 2) sheets.delete(key);
    for (let i = second; i < Math.min(second + 3, duration); ++i) sheet(i);
  }
  function draw() {
    const index = Math.min(duration * fps - 1, Math.floor(position * fps));
    if (index === last) return true;
    const second = Math.floor(index / fps), cell = index % fps;
    const img = sheet(second).image;
    if (!img.naturalWidth || !img.complete) return false;
    if (Math.floor(last / fps) !== second) {
      queue(second);
      clock.textContent = '0:' + String(second).padStart(2,'0');
    }
    ctx.drawImage(img, cell % 3 * 324, Math.floor(cell / 3) * 576, 324, 576, 0, 0, 324, 576);
    slider.value = position;
    highlight(position);
    last = index;
    return true;
  }
  function stop() {
    sequence++;
    requested = playing = false;
    cancelAnimationFrame(frameId);
    stopSound();
    clearTimeout(watchdog);
    video.pause();
    toggle.textContent = 'Play';
    if (watch.disabled) prompt('Play video');
  }
  function reset() {
    stop();
    pending = position = 0;
    last = -1;
    video.controls = false;
    if (!frames) video.load();
    canvas.hidden = controls.hidden = true;
    still.hidden = !frames;
    highlight(-1);
    prompt('Replay');
  }
  function update() {
    if (!playing) return;
    position = (performance.now() - origin) / 1000;
    if (position >= duration) return reset();
    if (!draw()) return playFrames(Math.floor(position), true);
    frameId = requestAnimationFrame(update);
  }
  async function playFrames(time, resume = true) {
    stop();
    const id = sequence;
    position = Math.min(time, duration - 1 / fps);
    const second = Math.floor(position);
    queue(second);
    if (!sheet(second).image.complete) prompt('Loading…');
    const loaded = await sheet(second).ready;
    if (id !== sequence) return;
    if (!loaded || !draw()) {
      sheets.delete(second);
      note.textContent = 'Couldn’t load this scene. Retry or open the full video below.';
      prompt('Retry');
      return;
    }
    note.textContent = '';
    watch.hidden = still.hidden = true;
    watch.disabled = false;
    canvas.hidden = controls.hidden = false;
    toggle.textContent = resume ? 'Pause' : 'Play';
    if (!resume) return;
    playing = true;
    origin = performance.now() - position * 1000;
    syncSound();
    frameId = requestAnimationFrame(update);
  }
  function useFrames(autostart = requested) {
    if (frames) return;
    frames = true;
    stop();
    video.hidden = compat.hidden = true;
    video.removeAttribute('src');
    video.load();
    if (blob) URL.revokeObjectURL(blob);
    still.hidden = false;
    note.textContent = '';
    prompt('Play video');
    sheet(0);
    if (autostart) playFrames(pending);
  }
  function play(time) {
    pending = time;
    if (frames) {
      unlockSound();
      return playFrames(time);
    }
    requested = true;
    if (!nativeReady) {
      prompt('Loading…');
      clearTimeout(watchdog);
      watchdog = setTimeout(() => useFrames(), 4500);
      return;
    }
    watch.disabled = false;
    watch.hidden = true;
    video.controls = true;
    if (time || video.readyState) video.currentTime = time;
    clearTimeout(watchdog);
    watchdog = setTimeout(() => useFrames(), 4500);
    video.play().catch(e => {
      if (frames || e.name === 'AbortError') return;
      clearTimeout(watchdog);
      if (e.name === 'NotAllowedError') prompt('Tap to play');
      else useFrames();
    });
  }
  async function prepareVideo() {
    if (location.protocol === 'file:') { nativeReady = true; return; }
    try {
      const response = await fetch(film.dataset.clip);
      if (!response.ok) throw Error('MP4 unavailable');
      const data = await response.arrayBuffer();
      if (frames) return;
      blob = URL.createObjectURL(new Blob([data], {type:'video/mp4'}));
      video.src = blob;
      video.preload = 'metadata';
      nativeReady = true;
      if (requested) play(pending);
    } catch { useFrames(); }
  }
  watch.addEventListener('click', () => play(pending));
  compat.addEventListener('click', () => { unlockSound(); useFrames(true); });
  scenes.forEach(b => b.addEventListener('click', () => play(Number(b.dataset.time))));
  toggle.addEventListener('click', () => playing ? stop() : play(position));
  canvas.addEventListener('click', () => toggle.click());
  let resumeAfterSeek = false;
  slider.addEventListener('input', () => {
    resumeAfterSeek ||= playing;
    playFrames(Number(slider.value), false);
  });
  slider.addEventListener('change', () => {
    if (resumeAfterSeek) play(Number(slider.value));
    resumeAfterSeek = false;
  });
  sound.addEventListener('click', () => {
    muted = !muted;
    sound.setAttribute('aria-pressed', String(!muted));
    sound.textContent = muted ? 'Sound off' : 'Sound on';
    unlockSound();
    syncSound();
  });
  video.addEventListener('playing', () => clearTimeout(watchdog));
  video.addEventListener('error', () => useFrames());
  video.addEventListener('ended', () => { if (!frames) reset(); });
  video.addEventListener('timeupdate', () => {
    if (!frames && !watch.hidden) return;
    if (!frames) { pending = video.currentTime; highlight(pending); }
  });
  document.querySelectorAll('.enlarge, .film-fallback').forEach(link => link.addEventListener('click', stop));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  video.controls = false;
  nav.hidden = false;
  prompt('Play video');
  if (matchMedia('(max-width: 900px), (pointer: coarse)').matches && location.protocol !== 'file:') {
    useFrames(false);
  } else {
    compat.hidden = false;
    prepareVideo();
  }
})();
