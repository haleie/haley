function setupEntrance() {
  const gate = document.querySelector('#entrance');
  const canvas = document.querySelector('#eraser');
  const dvd = document.querySelector('.cover-dvd');
  const site = document.querySelector('#site');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cover = new Image();
  const mark = new Image();
  const star = new Image();
  cover.src = 'assets/cover.webp';
  mark.src = 'assets/cover-mark.webp';
  star.src = 'assets/star.webp';
  let width, height, brush;
  let activePointer = null;
  let last = null;
  let unlocked = false;
  let count = 0;
  let animation = 0;
  let lastTime = 0;
  let x = 0, y = 0, vx = 126, vy = 92;
  const colors = ['none', 'sepia(.75) hue-rotate(78deg)', 'sepia(.95) hue-rotate(263deg)', 'sepia(.9) hue-rotate(160deg)'];
  let color = 0;
  const strokes = [];
  const cells = new Uint8Array(24 * 24);

  function erase(from, to) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = brush * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (from === to) {
      ctx.arc(to.x * width, to.y * height, brush, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(from.x * width, from.y * height);
      ctx.lineTo(to.x * width, to.y * height);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function paint() {
    if (gate.hidden) return;
    ({ width, height } = gate.getBoundingClientRect());
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    brush = Math.max(26, Math.min(78, Math.min(width, height) * .065));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    if (width / height < 1 && mark.naturalWidth && star.naturalWidth) {
      const markWidth = width * .88;
      const markHeight = markWidth * mark.naturalHeight / mark.naturalWidth;
      ctx.drawImage(mark, (width - markWidth) / 2, height * .43 - markHeight / 2, markWidth, markHeight);
      ctx.drawImage(star, width - 48, 25, 24, 24);
    } else if (cover.naturalWidth) {
      const fit = Math.min(width / cover.naturalWidth, height / cover.naturalHeight);
      const w = cover.naturalWidth * fit;
      const h = cover.naturalHeight * fit;
      ctx.drawImage(cover, (width - w) / 2, (height - h) / 2, w, h);
    }
    for (const [from, to] of strokes) erase(from, to);
  }

  function openCover() {
    if (location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
      renderView(false);
    }
    unlocked = false;
    activePointer = null;
    last = null;
    count = 0;
    cells.fill(0);
    strokes.length = 0;
    gate.hidden = false;
    gate.classList.remove('exiting');
    document.body.classList.add('cover-open');
    site.inert = true;
    paint();
    x = width * .67;
    y = height * .56;
    lastTime = 0;
    dvd.style.transform = `translate(${x}px,${y}px)`;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) animation = requestAnimationFrame(bounce);
  }

  function bounce(time) {
    const elapsed = lastTime ? Math.min((time - lastTime) / 1000, .04) : 0;
    lastTime = time;
    const right = Math.max(0, width - dvd.offsetWidth);
    const bottom = Math.max(0, height - dvd.offsetHeight);
    x += vx * elapsed;
    y += vy * elapsed;
    const hitX = (x >= right && vx > 0) || (x <= 0 && vx < 0);
    const hitY = (y >= bottom && vy > 0) || (y <= 0 && vy < 0);
    if (hitX) vx *= -1;
    if (hitY) vy *= -1;
    if (hitX || hitY) dvd.style.filter = colors[++color % colors.length];
    x = Math.max(0, Math.min(right, x));
    y = Math.max(0, Math.min(bottom, y));
    dvd.style.transform = `translate(${x}px,${y}px)`;
    animation = requestAnimationFrame(bounce);
  }

  function enter() {
    if (unlocked) return;
    unlocked = true;
    cancelAnimationFrame(animation);
    gate.classList.add('exiting');
    setTimeout(() => {
      if (activePointer !== null && canvas.hasPointerCapture(activePointer)) canvas.releasePointerCapture(activePointer);
      gate.hidden = true;
      site.inert = false;
      document.body.classList.remove('cover-open');
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.querySelector('#game-tv').focus({ preventScroll: true });
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
  }

  function updateCoverage(from, to) {
    const dx = (to.x - from.x) * width;
    const dy = (to.y - from.y) * height;
    const lengthSquared = dx * dx + dy * dy;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) continue;
      const x = ((i % 24 + .5) / 24 - from.x) * width;
      const y = ((Math.floor(i / 24) + .5) / 24 - from.y) * height;
      const t = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
      if (Math.hypot(x - t * dx, y - t * dy) <= brush) {
        cells[i] = 1;
        count++;
      }
    }
    if (count >= cells.length * .14) enter();
  }

  function scratch(event) {
    if (unlocked) return;
    const rect = gate.getBoundingClientRect();
    const to = { x: (event.clientX - rect.left) / width, y: (event.clientY - rect.top) / height };
    const from = last || to;
    strokes.push([from, to]);
    erase(from, to);
    updateCoverage(from, to);
    last = to;
  }

  canvas.addEventListener('pointerdown', event => {
    if (activePointer !== null || event.button !== 0 || unlocked) return;
    activePointer = event.pointerId;
    canvas.setPointerCapture(activePointer);
    scratch(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === activePointer) scratch(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (event.pointerId !== activePointer) return;
      activePointer = null;
      last = null;
    });
  }
  document.addEventListener('keydown', event => {
    if (!gate.hidden && event.key === 'Enter') enter();
  });
  document.querySelector('.entrance-key').addEventListener('click', enter);
  document.querySelector('[data-cover]').addEventListener('click', openCover);
  for (const image of [cover, mark, star]) image.addEventListener('load', paint);
  new ResizeObserver(paint).observe(gate);
  if (!location.hash) openCover();
}

function renderView(focus = true) {
  const views = [...document.querySelectorAll('[data-view]')];
  const target = views.find(view => `#${view.id}` === location.hash) || views[0];
  for (const view of views) view.hidden = view !== target;
  if (target.id !== 'works') document.querySelector('.tv-audio').pause();
  if (focus) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const heading = target.querySelector('h1,h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
}

function setupProjects() {
  const features = [...document.querySelectorAll('[data-feature]')];
  const panels = document.querySelectorAll('[data-feature-panel]');
  for (const button of features) {
    button.addEventListener('click', () => {
      for (const item of features) item.setAttribute('aria-pressed', String(item === button));
      for (const panel of panels) panel.hidden = panel.dataset.featurePanel !== button.dataset.feature;
    });
  }
  const compare = document.querySelector('.compare');
  const slider = compare.querySelector('input');
  slider.addEventListener('input', () => compare.style.setProperty('--position', `${slider.value}%`));

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('arrive');
      observer.unobserve(entry.target);
    }
  }, { threshold: .15 });
  for (const image of document.querySelectorAll('.project-image img')) observer.observe(image);
}

function setupTelevision() {
  const audio = document.querySelector('.tv-audio');
  const screen = document.querySelector('.tv-screen');
  const power = document.querySelector('.tv-power');
  const play = screen.querySelector('.tv-play');
  const loop = screen.querySelector('.tv-loop');
  const elapsed = screen.querySelector('.tv-elapsed');
  const duration = screen.querySelector('.tv-duration');
  const seek = screen.querySelector('.tv-seek');
  const status = screen.querySelector('.tv-error');
  let powered = true;
  audio.volume = .65;

  function time(value) {
    const whole = Math.floor(Number.isFinite(value) ? value : 0);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  function sync() {
    const playing = !audio.paused;
    play.textContent = playing ? 'Ⅱ' : '▶';
    play.setAttribute('aria-pressed', String(playing));
    play.setAttribute('aria-label', playing ? '暫停聖誕音樂' : '播放聖誕音樂');
    screen.classList.toggle('playing', playing);
    if (Number.isFinite(audio.duration)) seek.max = String(audio.duration);
    seek.value = String(audio.currentTime);
    elapsed.textContent = time(audio.currentTime);
    duration.textContent = time(audio.duration);
  }

  function start() {
    status.hidden = true;
    audio.play().catch(error => { if (error.name !== 'AbortError') status.hidden = false; });
  }

  for (const event of ['loadedmetadata', 'timeupdate', 'play', 'pause', 'ended']) audio.addEventListener(event, sync);
  play.addEventListener('click', () => audio.paused ? start() : audio.pause());
  screen.querySelector('.tv-replay').addEventListener('click', () => { audio.currentTime = 0; start(); });
  seek.addEventListener('input', () => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value); });
  loop.addEventListener('click', () => { audio.loop = !audio.loop; loop.setAttribute('aria-pressed', String(audio.loop)); });
  power.addEventListener('click', () => {
    powered = !powered;
    power.setAttribute('aria-pressed', String(powered));
    screen.classList.toggle('off', !powered);
    screen.inert = !powered;
    if (!powered) audio.pause();
  });
  sync();
}

function setupPoster() {
  const row = document.querySelector('.tear-row');
  const reset = document.querySelector('.tear-reset');

  function build() {
    row.replaceChildren();
    for (let i = 0; i < 6; i++) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'tear-tab';
      tab.setAttribute('aria-label', `撕下第 ${i + 1} 張票根`);
      tab.style.setProperty('--tab-x', `${i * 20}%`);
      row.append(tab);

      let origin = null;
      function tear() {
        tab.disabled = true;
        tab.classList.remove('dragging');
        tab.classList.add('detached');
      }

      tab.addEventListener('click', tear);
      tab.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        origin = { x: event.clientX, y: event.clientY };
        tab.setPointerCapture(event.pointerId);
      });
      tab.addEventListener('pointermove', event => {
        if (!origin) return;
        const dx = event.clientX - origin.x;
        const dy = event.clientY - origin.y;
        if (Math.hypot(dx,dy) < 4) return;
        tab.classList.add('dragging');
        tab.style.transform = `translate(${dx * .45}px, ${Math.max(0, dy)}px) rotate(${Math.max(-14, Math.min(14, dx * .25))}deg)`;
      });
      tab.addEventListener('pointerup', event => {
        if (origin && (event.pointerType === 'touch' || Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 15)) tear();
        origin = null;
      });
      tab.addEventListener('pointercancel', () => {
        origin = null;
        tab.classList.remove('dragging');
        tab.style.transform = '';
      });
    }
  }

  reset.addEventListener('click', build);
  build();
}

function setupMatch() {
  const board = document.querySelector('.match-board');
  const score = document.querySelector('#match-score');
  const artwork = ['sccd', 'on-bed', 'want-it', 'experience'];
  const labels = ['SCCD DEGREESHOW 2026', 'ON BED', 'I KNOW YOU WANT IT!', 'EXPERIENCE & VISUAL DESIGN'];
  let pending = null;
  let first = null;
  let matched = 0;

  function reset() {
    clearTimeout(pending);
    pending = null;
    first = null;
    matched = 0;
    score.value = '0 / 4';
    const cards = [0,1,2,3,0,1,2,3];
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    board.replaceChildren(...cards.map((number, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'match-card';
      card.dataset.number = number;
      card.setAttribute('aria-label', `牌 ${index + 1}`);
      card.addEventListener('click', () => flip(card));
      for (const [className, asset] of [['back','star'], ['face',artwork[number]]]) {
        const image = new Image();
        image.className = className;
        image.src = `assets/${asset}.webp`;
        image.alt = '';
        card.append(image);
      }
      return card;
    }));
  }

  function flip(card) {
    if (pending !== null || card === first || card.classList.contains('matched')) return;
    card.setAttribute('aria-label', labels[Number(card.dataset.number)]);
    card.classList.add('flipped');
    if (!first) { first = card; return; }
    const pair = [first, card];
    first = null;
    if (pair[0].dataset.number === pair[1].dataset.number) {
      for (const item of pair) item.classList.add('matched');
      score.value = `${++matched} / 4`;
      return;
    }
    pending = setTimeout(() => {
      for (const item of pair) {
        item.classList.remove('flipped');
        item.setAttribute('aria-label', `牌 ${[...board.children].indexOf(item) + 1}`);
      }
      pending = null;
    }, 690);
  }

  document.querySelector('.match-reset').addEventListener('click', reset);
  reset();
}

function setupGameLayout() {
  const games = document.querySelector('.games');
  const toggle = document.querySelector('.layout-switch');
  const panels = [...games.children];
  const key = 'haley-tv-catalog-layout-v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Storage may be unavailable. */ }

  function save() {
    const layout = { order: [...games.children].map(panel => panel.id), widths: {} };
    for (const panel of panels) layout.widths[panel.id] = panel.style.getPropertyValue('--game-width');
    try { localStorage.setItem(key, JSON.stringify(layout)); } catch { /* Layout is still applied now. */ }
  }

  function resize(panel, width) {
    panel.style.setProperty('--game-width', `${Math.max(33, Math.min(100, width))}%`);
  }

  for (const id of (Array.isArray(saved.order) ? saved.order : [])) {
    const panel = panels.find(item => item.id === id);
    if (panel) games.append(panel);
  }
  for (const panel of panels) {
    const value = parseFloat(saved.widths?.[panel.id]);
    if (Number.isFinite(value)) resize(panel, value);
  }

  toggle.addEventListener('click', () => {
    const edit = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(edit));
    panels.forEach(panel => { panel.querySelector('.game-editor').hidden = !edit; });
    if (!edit) save();
  });

  for (const panel of panels) {
    const other = panels.find(item => item !== panel);
    const move = panel.querySelector('.game-move');
    const scale = panel.querySelector('.game-resize');
    const widthPercent = () => panel.getBoundingClientRect().width / games.clientWidth * 100;
    let start = null;

    function swap() {
      if (games.firstElementChild === panel) games.insertBefore(other, panel);
      else games.insertBefore(panel, other);
      move.focus({ preventScroll: true });
      save();
    }

    move.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      start = { x: event.clientX, y: event.clientY };
      move.setPointerCapture(event.pointerId);
    });
    move.addEventListener('pointerup', event => {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 18) swap();
      start = null;
    });
    move.addEventListener('pointercancel', () => { start = null; });
    move.addEventListener('keydown', event => {
      if (event.key.startsWith('Arrow')) { event.preventDefault(); swap(); }
    });

    let sizing = null;
    scale.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      sizing = { x: event.clientX, percent: widthPercent() };
      scale.setPointerCapture(event.pointerId);
    });
    scale.addEventListener('pointermove', event => {
      if (sizing) resize(panel, sizing.percent + (event.clientX - sizing.x) / games.clientWidth * 100);
    });
    for (const type of ['pointerup', 'pointercancel']) scale.addEventListener(type, () => { sizing = null; save(); });
    scale.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      resize(panel, widthPercent() + (event.key === 'ArrowRight' ? 5 : -5));
      save();
    });
  }
}

renderView(false);
window.addEventListener('hashchange', () => renderView());
window.addEventListener('popstate', () => renderView());
const site = document.querySelector('#site');
let pendingTap = null;
let tapTimer = 0;

function navigate(link) {
  clearTimeout(tapTimer);
  const hash = link.getAttribute('href');
  if (location.hash !== hash) history.pushState(null, '', hash);
  renderView();
}

site.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  navigate(link);
});
site.addEventListener('pointerdown', event => {
  clearTimeout(tapTimer);
  pendingTap = null;
  const link = event.target.closest('a[href^="#"]');
  if (event.pointerType === 'touch' && link) {
    pendingTap = { link, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }
});
site.addEventListener('pointercancel', () => { pendingTap = null; });
site.addEventListener('pointerup', event => {
  const tap = pendingTap;
  pendingTap = null;
  if (!tap || tap.pointerId !== event.pointerId || tap.link !== event.target.closest('a[href^="#"]')) return;
  if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 13) return;
  tapTimer = setTimeout(() => {
    if (tap.link.getClientRects().length) navigate(tap.link);
  }, 340);
});
setupEntrance();
setupProjects();
setupTelevision();
setupPoster();
setupMatch();
setupGameLayout();
