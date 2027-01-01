(() => {
  const DIFFS = {
    beginner:     { rows: 9,  cols: 9,  mines: 10 },
    intermediate: { rows: 16, cols: 16, mines: 40 },
    expert:       { rows: 16, cols: 24, mines: 75 }
  };
  const BEST_KEY = 'htmlhub_minesweeper_best_v1';

  let diff = 'beginner', grid = [], firstClick = true, gameOver = false;
  let flagsUsed = 0, revealedCount = 0, seconds = 0, timerId = null, flagMode = false, focusedEl = null;
  let audioCtx = null;

  const $ = id => document.getElementById(id);
  const boardEl = $('board'), minesEl = $('mines-val'), timeEl = $('time-val'), bestEl = $('best-val');
  const flagBtn = $('flag-mode-btn'), endModal = $('end-modal');
  const modalBadge = $('modal-badge'), modalTitle = $('modal-title'), modalSub = $('modal-sub');

  function playTone(freq, type = 'sine', dur = 0.08, vol = 0.05, delay = 0) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + delay;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + dur);
    } catch {}
  }

  function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; } }
  function saveBest(key, sec) {
    const d = loadBest();
    if (!d[key] || sec < d[key]) { d[key] = sec; localStorage.setItem(BEST_KEY, JSON.stringify(d)); return true; }
    return false;
  }

  function startTimer() {
    if (timerId) return;
    timerId = setInterval(() => { seconds = Math.min(999, seconds + 1); timeEl.textContent = String(seconds).padStart(3, '0'); }, 1000);
  }
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

  function updateHUD() {
    const cfg = DIFFS[diff];
    minesEl.textContent = cfg.mines - flagsUsed;
    timeEl.textContent = String(seconds).padStart(3, '0');
    const b = loadBest()[diff];
    bestEl.textContent = b !== undefined ? `${b}s` : '—';
  }

  function neighbors(r, c) {
    const { rows, cols } = DIFFS[diff], out = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(grid[nr][nc]);
      }
    }
    return out;
  }

  function placeMines(safeR, safeC) {
    const { rows, cols, mines } = DIFFS[diff];
    const pool = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        pool.push(grid[r][c]);
      }
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    pool.slice(0, mines).forEach(cell => { cell.mine = true; });
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        grid[r][c].count = neighbors(r, c).filter(n => n.mine).length;
      }
    }
  }

  function renderCell(cell) {
    const el = cell.el;
    el.className = 'cell';
    if (el === focusedEl) el.classList.add('kb-focus');
    el.textContent = '';
    if (cell.revealed) {
      el.classList.add('revealed');
      if (cell.mine) { el.classList.add('mine'); if (cell.exploded) el.classList.add('exploded'); el.textContent = '💣'; }
      else if (cell.count > 0) { el.classList.add(`n${cell.count}`); el.textContent = cell.count; }
    } else if (cell.flagged) {
      el.classList.add('flagged');
      el.textContent = '🚩';
    }
  }

  function reveal(cell) {
    if (gameOver || cell.revealed || cell.flagged) return;
    if (firstClick) { firstClick = false; placeMines(cell.r, cell.c); startTimer(); }

    if (cell.mine) {
      cell.revealed = true; cell.exploded = true; gameOver = true; stopTimer();
      playTone(130, 'sawtooth', 0.35, 0.08);
      grid.flat().forEach(c => { if (c.mine) c.revealed = true; renderCell(c); });
      setTimeout(() => {
        modalBadge.textContent = 'MINE DETONATED'; modalBadge.className = 'modal-badge loss';
        modalTitle.textContent = 'Boom!'; modalTitle.className = 'modal-title loss';
        modalSub.textContent = `Hit a mine after ${seconds}s`;
        endModal.style.display = 'flex';
        setFocus($('play-again-btn'));
      }, 360);
      return;
    }

    const stack = [cell];
    while (stack.length) {
      const cur = stack.pop();
      if (cur.revealed || cur.flagged) continue;
      cur.revealed = true;
      revealedCount++;
      renderCell(cur);
      if (cur.count === 0) neighbors(cur.r, cur.c).forEach(n => { if (!n.revealed && !n.flagged) stack.push(n); });
    }
    playTone(460, 'sine', 0.05, 0.04);

    const { rows, cols, mines } = DIFFS[diff];
    if (revealedCount === rows * cols - mines) {
      gameOver = true; stopTimer();
      const rec = saveBest(diff, seconds);
      updateHUD();
      playTone(523.25, 'triangle', 0.14, 0.07, 0); playTone(659.25, 'triangle', 0.14, 0.07, 0.09); playTone(783.99, 'triangle', 0.24, 0.08, 0.18);
      setTimeout(() => {
        modalBadge.textContent = rec ? 'NEW BEST TIME!' : 'FIELD CLEARED'; modalBadge.className = 'modal-badge';
        modalTitle.textContent = 'You Win!'; modalTitle.className = 'modal-title';
        modalSub.textContent = `Cleared in ${seconds}s`;
        endModal.style.display = 'flex';
        setFocus($('play-again-btn'));
      }, 280);
    }
  }

  function toggleFlag(cell) {
    if (gameOver || cell.revealed) return;
    cell.flagged = !cell.flagged;
    flagsUsed += cell.flagged ? 1 : -1;
    playTone(cell.flagged ? 660 : 330, 'triangle', 0.06, 0.045);
    renderCell(cell);
    updateHUD();
  }

  function chord(cell) {
    if (gameOver || !cell.revealed || cell.count === 0) return;
    const adj = neighbors(cell.r, cell.c);
    if (adj.filter(n => n.flagged).length === cell.count) {
      adj.forEach(n => { if (!n.revealed && !n.flagged) reveal(n); });
    }
  }

  function initGame() {
    stopTimer();
    endModal.style.display = 'none';
    firstClick = true; gameOver = false; flagsUsed = 0; revealedCount = 0; seconds = 0;
    const { rows, cols } = DIFFS[diff];
    boardEl.className = `board ${diff}`;
    boardEl.innerHTML = '';
    grid = [];

    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'cell'; el.setAttribute('data-nav', '');
        const cell = { r, c, mine: false, revealed: false, flagged: false, exploded: false, count: 0, el };
        let pressTimer = null, longPressed = false;
        el.addEventListener('touchstart', () => {
          longPressed = false;
          pressTimer = setTimeout(() => { longPressed = true; toggleFlag(cell); }, 320);
        }, { passive: true });
        el.addEventListener('touchend', () => { if (pressTimer) clearTimeout(pressTimer); });
        el.addEventListener('touchmove', () => { if (pressTimer) clearTimeout(pressTimer); }, { passive: true });
        el.addEventListener('click', () => {
          if (longPressed) { longPressed = false; return; }
          if (cell.revealed) chord(cell);
          else if (flagMode) toggleFlag(cell);
          else reveal(cell);
        });
        el.addEventListener('contextmenu', e => { e.preventDefault(); toggleFlag(cell); });
        boardEl.appendChild(el);
        row.push(cell);
      }
      grid.push(row);
    }
    updateHUD();
    const mid = grid[Math.floor(rows / 2)][Math.floor(cols / 2)].el;
    setFocus(mid);
  }

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      diff = btn.dataset.diff;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      initGame();
    });
  });

  flagBtn.addEventListener('click', () => {
    flagMode = !flagMode;
    flagBtn.classList.toggle('active', flagMode);
    flagBtn.setAttribute('aria-pressed', String(flagMode));
    flagBtn.textContent = `🚩 Flag Mode: ${flagMode ? 'On' : 'Off'}`;
  });

  $('reset-btn').addEventListener('click', initGame);
  $('play-again-btn').addEventListener('click', initGame);

  const getNavItems = () => endModal.style.display !== 'none'
    ? [$('play-again-btn')]
    : Array.from(document.querySelectorAll('[data-nav]')).filter(el => !el.disabled && el.getBoundingClientRect().width > 0);

  function setFocus(el) {
    if (focusedEl) focusedEl.classList.remove('kb-focus');
    focusedEl = el;
    if (focusedEl) focusedEl.classList.add('kb-focus');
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
    else if ((e.key === 'f' || e.key === 'F') && focusedEl && focusedEl.classList.contains('cell')) {
      e.preventDefault();
      const idx = Array.from(boardEl.children).indexOf(focusedEl);
      const cols = DIFFS[diff].cols;
      if (idx >= 0) toggleFlag(grid[Math.floor(idx / cols)][idx % cols]);
    }
  });

  initGame();
})();
