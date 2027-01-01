(() => {
  const ICONS = ['🦊', '🐙', '🦉', '🐉', '🦋', '🐢', '🦈', '🦚', '🚀', '🪐', '⚡', '💎'];
  const SIZES = { easy: 6, classic: 8, hard: 12 };
  const BEST_KEY = 'htmlhub_memory_best_v1';

  let sizeKey = 'classic';
  let flipped = [], matchedCount = 0, moves = 0, seconds = 0;
  let lockBoard = false, timerId = null, focusedEl = null;

  let audioCtx = null;
  function playTone(freq, type = 'sine', dur = 0.09, gainVal = 0.06, delay = 0) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch {}
  }

  const $ = id => document.getElementById(id);
  const boardEl = $('board'), matchesEl = $('matches-val'), movesEl = $('moves-val');
  const timeEl = $('time-val'), bestEl = $('best-val');
  const winModal = $('win-modal'), modalBadge = $('modal-badge'), modalSub = $('modal-sub');

  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; }
  }
  function saveBest(key, score) {
    const data = loadBest();
    if (!data[key] || score < data[key]) {
      data[key] = score;
      localStorage.setItem(BEST_KEY, JSON.stringify(data));
      return true;
    }
    return false;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function startTimer() {
    if (timerId) return;
    timerId = setInterval(() => {
      seconds++;
      timeEl.textContent = formatTime(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function updateHUD() {
    const pairs = SIZES[sizeKey];
    matchesEl.textContent = `${matchedCount} / ${pairs}`;
    movesEl.textContent = moves;
    timeEl.textContent = formatTime(seconds);
    const best = loadBest()[sizeKey];
    bestEl.textContent = best ? `${best} moves` : '—';
  }

  function initGame() {
    stopTimer();
    winModal.style.display = 'none';
    flipped = [];
    matchedCount = 0;
    moves = 0;
    seconds = 0;
    lockBoard = false;

    const pairs = SIZES[sizeKey];
    const pool = ICONS.slice(0, pairs);
    const deck = [...pool, ...pool];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    boardEl.className = `board ${sizeKey}`;
    boardEl.innerHTML = '';

    deck.forEach(symbol => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.symbol = symbol;
      tile.setAttribute('data-nav', '');
      tile.setAttribute('aria-label', 'Memory tile');
      tile.innerHTML = `<div class="tile-inner"><div class="tile-face tile-back"></div><div class="tile-face tile-front">${symbol}</div></div>`;
      tile.addEventListener('click', () => onTileClick(tile));
      boardEl.appendChild(tile);
    });

    updateHUD();
    focusDefault();
  }

  function onTileClick(tile) {
    if (lockBoard || tile.classList.contains('flipped') || tile.classList.contains('matched')) return;
    startTimer();
    tile.classList.add('flipped');
    playTone(420, 'triangle', 0.07, 0.05);
    flipped.push(tile);

    if (flipped.length < 2) return;

    moves++;
    updateHUD();
    const [a, b] = flipped;
    if (a.dataset.symbol === b.dataset.symbol) {
      playTone(523.25, 'sine', 0.12, 0.07, 0.04); playTone(659.25, 'sine', 0.16, 0.07, 0.11);
      a.classList.add('matched');
      b.classList.add('matched');
      flipped = [];
      matchedCount++;
      updateHUD();

      if (matchedCount === SIZES[sizeKey]) {
        stopTimer();
        const isRecord = saveBest(sizeKey, moves);
        updateHUD();
        setTimeout(() => {
          playTone(523.25, 'triangle', 0.14, 0.07, 0); playTone(659.25, 'triangle', 0.14, 0.07, 0.09); playTone(783.99, 'triangle', 0.24, 0.08, 0.18);
          modalBadge.textContent = isRecord ? 'NEW BEST RECORD!' : 'BOARD CLEARED';
          modalSub.textContent = `Completed in ${moves} moves · ${formatTime(seconds)}`;
          winModal.style.display = 'flex';
          setFocus($('play-again-btn'));
        }, 420);
      }
    } else {
      playTone(220, 'sawtooth', 0.12, 0.035, 0.05);
      lockBoard = true;
      setTimeout(() => {
        a.classList.remove('flipped');
        b.classList.remove('flipped');
        flipped = [];
        lockBoard = false;
      }, 680);
    }
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      sizeKey = btn.dataset.size;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      initGame();
    });
  });

  $('new-game-btn').addEventListener('click', initGame);
  $('play-again-btn').addEventListener('click', initGame);

  // Spatial Arrow Key + Space/Enter + Pointer navigation
  const getNavItems = () => {
    if (winModal.style.display !== 'none') return [$('play-again-btn')];
    return Array.from(document.querySelectorAll('[data-nav]')).filter(el => !el.disabled && el.getBoundingClientRect().width > 0);
  };
  function setFocus(el) {
    if (focusedEl) focusedEl.classList.remove('kb-focus');
    focusedEl = el;
    if (focusedEl) focusedEl.classList.add('kb-focus');
  }
  function focusDefault() {
    const firstTile = boardEl.querySelector('.tile');
    setFocus(firstTile || getNavItems()[0] || null);
  }
  function moveFocus(dir) {
    const items = getNavItems();
    if (!items.length) return;
    if (!focusedEl || !items.includes(focusedEl)) { setFocus(items[0]); return; }
    const cur = focusedEl.getBoundingClientRect();
    const cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of items) {
      if (el === focusedEl) continue;
      const r = el.getBoundingClientRect();
      const dx = (r.left + r.width / 2) - cx, dy = (r.top + r.height / 2) - cy;
      let primary = 0, ortho = 0;
      if (dir === 'ArrowRight') { if (dx <= 4) continue; primary = dx; ortho = Math.abs(dy); }
      if (dir === 'ArrowLeft')  { if (dx >= -4) continue; primary = -dx; ortho = Math.abs(dy); }
      if (dir === 'ArrowDown')  { if (dy <= 4) continue; primary = dy; ortho = Math.abs(dx); }
      if (dir === 'ArrowUp')    { if (dy >= -4) continue; primary = -dy; ortho = Math.abs(dx); }
      const score = primary + ortho * 2.4;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) setFocus(best);
  }

  document.addEventListener('pointermove', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav && !nav.disabled && getNavItems().includes(nav)) setFocus(nav);
  });
  document.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); moveFocus(e.key); }
    else if ((e.key === ' ' || e.key === 'Enter') && focusedEl) { e.preventDefault(); focusedEl.click(); }
  });

  initGame();
})();
