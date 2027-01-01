(() => {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const DENOMS = [100, 50, 25, 10];
  const SAVE_KEY = 'htmlhub_blackjack_chips_v2';
  const START_CHIPS = () => ({ 100: 5, 50: 4, 25: 8, 10: 10 }); // $1,000 Monopoly-style start

  function loadBankChips() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (saved && DENOMS.every(d => typeof saved[d] === 'number' && saved[d] >= 0)) return saved;
    } catch {}
    return START_CHIPS();
  }

  let bankChips = loadBankChips();
  let playerPotChips = [];
  let dealerPotChips = [];
  let shoe = [], dealer = [], hands = [], activeIdx = 0;
  let phase = 'betting', busy = false, focusedEl = null;

  const totalBank = () => DENOMS.reduce((sum, d) => sum + bankChips[d] * d, 0);
  function addAmountToBankChips(amount) {
    let rem = Math.max(0, Math.floor(amount));
    for (const d of DENOMS) {
      const c = Math.floor(rem / d);
      bankChips[d] += c;
      rem -= c * d;
    }
  }

    let bjCtx = null;
  function bjTone(freq, type = 'triangle', dur = 0.07, vol = 0.05, delay = 0) {
    try {
      bjCtx = bjCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (bjCtx.state === 'suspended') bjCtx.resume();
      const t = bjCtx.currentTime + delay;
      const o = bjCtx.createOscillator(), g = bjCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bjCtx.destination); o.start(t); o.stop(t + dur);
    } catch {}
  }

  const $ = id => document.getElementById(id);
  const bankEl = $('bank-val'), betEl = $('bet-val'), bannerEl = $('banner');
  const dealerCardsEl = $('dealer-cards'), dealerScoreEl = $('dealer-score');
  const playerHandsEl = $('player-hands'), playerScoreEl = $('player-score');
  const betRow = $('bet-row'), playRow = $('play-row'), shoeDock = $('shoe-dock');
  const bankDock = $('bank-chips-dock'), dealerRack = $('dealer-rack');
  const potCircle = $('pot-circle'), potStacks = $('pot-stacks'), potTag = $('pot-tag');
  const modal = $('result-modal'), modalBadge = $('modal-badge'), modalTitle = $('modal-title'), modalSub = $('modal-sub');

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const saveBank = () => localStorage.setItem(SAVE_KEY, JSON.stringify(bankChips));
  const sumChips = arr => arr.reduce((a, b) => a + b, 0);

  function amountToChips(amount) {
    let rem = Math.max(0, Math.floor(amount));
    const out = [];
    for (const d of DENOMS) {
      while (rem >= d) { out.push(d); rem -= d; }
    }
    return out;
  }

  function flyChip(denom, fromElOrRect, toElOrRect) {
    if (!fromElOrRect || !toElOrRect) return Promise.resolve();
    const r1 = typeof fromElOrRect.getBoundingClientRect === 'function' ? fromElOrRect.getBoundingClientRect() : fromElOrRect;
    const r2 = typeof toElOrRect.getBoundingClientRect === 'function' ? toElOrRect.getBoundingClientRect() : toElOrRect;
    const chip = document.createElement('div');
    chip.className = `stack-chip c${denom} flying-chip`;
    const x1 = r1.left + r1.width / 2 - 21;
    const y1 = r1.top + r1.height / 2 - 6;
    const x2 = r2.left + r2.width / 2 - 21;
    const y2 = r2.top + r2.height / 2 - 6;
    chip.style.left = `${x1}px`;
    chip.style.top = `${y1}px`;
    document.body.appendChild(chip);
    void chip.offsetWidth;
    chip.style.transform = `translate(${(x2 - x1).toFixed(1)}px, ${(y2 - y1).toFixed(1)}px) scale(1.08)`;
    return new Promise(res => setTimeout(() => { chip.remove(); res(); }, 430));
  }

  function buildShoe() {
    shoe = [];
    for (let d = 0; d < 6; d++) for (const s of SUITS) for (const r of RANKS) shoe.push({ r, s });
    for (let i = shoe.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
  }
  const drawCard = () => { if (shoe.length < 52) buildShoe(); return shoe.pop(); };
  const cardValue = r => r === 'A' ? 11 : (['K', 'Q', 'J'].includes(r) ? 10 : Number(r));

  function scoreHand(cards, onlyRevealed = false) {
    let total = 0, aces = 0;
    for (const c of cards) {
      if (onlyRevealed && !c.revealed) continue;
      total += cardValue(c.r);
      if (c.r === 'A') aces++;
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  function setBanner(text, cls = '') {
    bannerEl.textContent = text;
    bannerEl.className = 'banner' + (cls ? ' ' + cls : '');
  }

  function renderDealerRack() {
    dealerRack.innerHTML = '';
    for (const d of DENOMS) {
      const col = document.createElement('div');
      col.className = 'chip-col';
      for (let i = 0; i < 8; i++) {
        const disc = document.createElement('div');
        disc.className = `stack-chip c${d}`;
        col.appendChild(disc);
      }
      dealerRack.appendChild(col);
    }
  }

  function renderBankChips() {
    bankDock.innerHTML = '';
    for (const d of DENOMS) {
      const count = bankChips[d];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-col-btn';
      btn.dataset.denom = d;
      btn.setAttribute('data-nav', '');
      btn.disabled = busy || phase !== 'betting' || count <= 0;

      const col = document.createElement('div');
      col.className = 'chip-col';
      const visCount = Math.max(1, Math.min(12, count));
      for (let i = 0; i < visCount; i++) {
        const disc = document.createElement('div');
        disc.className = `stack-chip c${d}`;
        if (count === 0) disc.style.opacity = '0.2';
        col.appendChild(disc);
      }
      const lbl = document.createElement('span');
      lbl.className = 'chip-col-label';
      lbl.textContent = `$${d} (${count})`;
      btn.appendChild(col);
      btn.appendChild(lbl);

      btn.addEventListener('click', async () => {
        if (busy || phase !== 'betting' || bankChips[d] <= 0) return;
        const topChip = col.lastElementChild || btn;
        const fromRect = topChip.getBoundingClientRect();
        bankChips[d]--;
        playerPotChips.push(d);
        saveBank();
        renderControls();
        await flyChip(d, fromRect, potCircle);
      });
      bankDock.appendChild(btn);
    }
  }

  function renderPot() {
    const all = [...playerPotChips, ...dealerPotChips];
    const total = sumChips(all);
    const pTotal = sumChips(playerPotChips);
    potCircle.classList.toggle('active', total > 0);
    potStacks.innerHTML = '';

    for (const d of DENOMS) {
      const pCount = playerPotChips.filter(v => v === d).length;
      const dCount = dealerPotChips.filter(v => v === d).length;
      const count = pCount + dCount;
      if (!count) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pot-chip-btn';
      btn.disabled = busy || phase !== 'betting' || pCount === 0;
      if (!btn.disabled) btn.setAttribute('data-nav', '');

      const col = document.createElement('div');
      col.className = 'chip-col';
      for (let i = 0; i < Math.min(12, count); i++) {
        const disc = document.createElement('div');
        disc.className = `stack-chip c${d}`;
        col.appendChild(disc);
      }
      btn.appendChild(col);
      btn.addEventListener('click', async () => {
        if (busy || phase !== 'betting') return;
        const idx = playerPotChips.lastIndexOf(d);
        if (idx === -1) return;
        const fromRect = (col.lastElementChild || btn).getBoundingClientRect();
        playerPotChips.splice(idx, 1);
        bankChips[d]++;
        saveBank();
        renderControls();
        const targetCol = bankDock.querySelector(`[data-denom="${d}"] .chip-col`) || bankDock;
        await flyChip(d, fromRect, targetCol);
      });
      potStacks.appendChild(btn);
    }

    if (total === 0) potTag.textContent = 'BET';
    else if (dealerPotChips.length > 0) potTag.textContent = `POT $${total.toLocaleString()}`;
    else potTag.textContent = `YOUR BET $${pTotal.toLocaleString()}`;
  }

  function attachCardAmbience(slot, idx) {
    const tilt = ((idx % 2 === 0 ? 1 : -1) * (1.8 + (idx % 3) * 0.7)).toFixed(1);
    slot.style.setProperty('--tilt', `${tilt}deg`);
    const wrap = slot.querySelector('.card-hover-wrap');
    slot.addEventListener('pointermove', e => {
      const r = slot.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      wrap.style.transform = `translateY(-13px) rotate(${(nx * 5.5).toFixed(1)}deg) rotateX(${(-ny * 8).toFixed(1)}deg) scale(1.05)`;
    });
    slot.addEventListener('pointerleave', () => { wrap.style.transform = ''; });
    slot.addEventListener('click', () => {
      wrap.animate([{ transform: 'translateY(-14px) scale(1.07)' }, { transform: 'translateY(-4px) rotate(-3deg) scale(1.01)' }, { transform: '' }], { duration: 260, easing: 'ease-out' });
    });
  }

  function createCardSlot(card, idx) {
    const slot = document.createElement('div');
    slot.className = 'card-slot' + (card.revealed ? ' flipped' : '');
    slot.setAttribute('data-nav', '');
    const isRed = card.s === '♥' || card.s === '♦';
    slot.innerHTML = `<div class="card-hover-wrap"><div class="card-inner"><div class="card-face card-back"></div><div class="card-face card-front${isRed ? ' red' : ''}"><div class="corner"><span>${card.r}</span><span>${card.s}</span></div><div class="pip">${card.s}</div><div class="corner bot"><span>${card.r}</span><span>${card.s}</span></div></div></div></div>`;
    card.el = slot;
    attachCardAmbience(slot, idx);
    return slot;
  }

  function lerpFromShoe(slot, durationMs = 920) {
    return new Promise(resolve => {
      const dest = slot.getBoundingClientRect();
      const src = shoeDock.getBoundingClientRect();
      const startX = (src.left + src.width / 2) - (dest.left + dest.width / 2);
      const startY = (src.top + src.height / 2) - (dest.top + dest.height / 2);
      const startRot = -18 + Math.random() * 8;
      const t0 = performance.now();

      slot.style.zIndex = '30';
      slot.style.transform = `translate(${startX}px, ${startY}px) rotate(${startRot}deg) scale(0.84)`;

      function tick(now) {
        const raw = Math.min(1, (now - t0) / durationMs);
        const t = 1 - Math.pow(1 - raw, 5);
        slot.style.transform = `translate(${(startX * (1 - t)).toFixed(1)}px, ${(startY * (1 - t)).toFixed(1)}px) rotate(${(startRot * (1 - t)).toFixed(2)}deg) scale(${(0.84 + 0.16 * t).toFixed(3)})`;
        if (raw < 1) requestAnimationFrame(tick);
        else { slot.style.transform = ''; slot.style.zIndex = ''; resolve(); }
      }
      requestAnimationFrame(tick);
    });
  }

  async function revealCardSlow(card) {
    if (card.revealed) return;
    card.revealed = true;
    if (card.el) { void card.el.offsetWidth; card.el.classList.add('flipped'); }
    await sleep(740);
    updateScores();
  }

  function updateScores() {
    if (!dealer.length) dealerScoreEl.textContent = '—';
    else {
      const hiddenCount = dealer.filter(c => !c.revealed).length;
      const revScore = scoreHand(dealer, true);
      dealerScoreEl.textContent = hiddenCount ? (revScore ? `${revScore} + ?` : '?') : revScore;
    }
    if (!hands.length) playerScoreEl.textContent = '—';
    else if (hands.length === 1) playerScoreEl.textContent = scoreHand(hands[0].cards, true);
    else playerScoreEl.textContent = hands.map(h => scoreHand(h.cards, true)).join(' / ');

    document.querySelectorAll('.hand-sub-score').forEach((el, idx) => {
      if (hands[idx]) el.textContent = `Hand ${idx + 1}: ${scoreHand(hands[idx].cards, true)} ($${hands[idx].bet})`;
    });
  }

  function renderControls() {
    const potTotal = sumChips(playerPotChips) + sumChips(dealerPotChips);
    const curBank = totalBank();
    bankEl.textContent = `$${curBank.toLocaleString()}`;
    betEl.textContent = `$${potTotal.toLocaleString()}`;
    $('reset-btn').disabled = busy || phase !== 'betting' || (curBank + sumChips(playerPotChips)) <= 1000;

    renderBankChips();
    renderPot();

    betRow.style.display = phase === 'betting' ? 'flex' : 'none';
    playRow.style.display = phase === 'playing' ? 'flex' : 'none';

    if (phase === 'betting') {
      const pBet = sumChips(playerPotChips);
      $('clear-bet-btn').disabled = busy || pBet === 0;
      $('deal-btn').disabled = busy || pBet <= 0;
    } else if (phase === 'playing') {
      const h = hands[activeIdx];
      const can2 = !busy && h && h.cards.length === 2 && totalBank() >= h.bet;
      $('hit-btn').disabled = busy;
      $('stand-btn').disabled = busy;
      $('double-btn').disabled = !can2;
      $('split-btn').disabled = !(can2 && hands.length < 4 && cardValue(h.cards[0].r) === cardValue(h.cards[1].r));
    }
    syncFocus();
  }

  function rebuildTableDOM() {
    dealerCardsEl.innerHTML = '';
    dealer.forEach((c, i) => dealerCardsEl.appendChild(createCardSlot(c, i)));
    playerHandsEl.innerHTML = '';
    hands.forEach((h, idx) => {
      const box = document.createElement('div');
      box.className = 'hand-box' + (phase === 'playing' && idx === activeIdx ? ' active-hand' : '');
      const row = document.createElement('div');
      row.className = 'cards';
      h.cards.forEach((c, ci) => row.appendChild(createCardSlot(c, ci)));
      box.appendChild(row);
      if (hands.length > 1) {
        const sub = document.createElement('div');
        sub.className = 'zone-label hand-sub-score';
        box.appendChild(sub);
      }
      playerHandsEl.appendChild(box);
    });
    updateScores();
  }

  async function dealToTarget(targetArr, containerEl, faceUp = true, durMs = 920) {
    const raw = drawCard();
    const card = { r: raw.r, s: raw.s, revealed: false, el: null };
    targetArr.push(card);
    const slot = createCardSlot(card, targetArr.length - 1);
    containerEl.appendChild(slot);
    await lerpFromShoe(slot, durMs);
    if (faceUp) await revealCardSlow(card);
    else updateScores();
    return card;
  }

  async function dealerMatchChips(chipsToMatch) {
    for (const d of chipsToMatch) {
      await flyChip(d, dealerRack, potCircle);
      dealerPotChips.push(d);
      renderControls();
    }
  }

  async function sweepPot(outcome) {
    const allChips = [...playerPotChips, ...dealerPotChips];
    if (outcome === 'win') {
      for (const d of allChips.slice(0, 12)) {
        const target = bankDock.querySelector(`[data-denom="${d}"]`) || bankDock;
        flyChip(d, potCircle, target);
        await sleep(70);
      }
      await sleep(360);
    } else if (outcome === 'lose') {
      for (const d of allChips.slice(0, 12)) {
        flyChip(d, potCircle, dealerRack);
        await sleep(70);
      }
      await sleep(360);
    } else {
      for (const d of playerPotChips.slice(0, 8)) {
        const target = bankDock.querySelector(`[data-denom="${d}"]`) || bankDock;
        flyChip(d, potCircle, target);
        await sleep(60);
      }
      for (const d of dealerPotChips.slice(0, 8)) {
        flyChip(d, potCircle, dealerRack);
        await sleep(60);
      }
      await sleep(360);
    }
    playerPotChips = [];
    dealerPotChips = [];
  }

  async function startRound() {
    const initialBet = sumChips(playerPotChips);
    if (busy || initialBet <= 0) return;
    busy = true;
    modal.style.display = 'none';
    phase = 'dealing';
    renderControls();

    setBanner('Dealer matches your bet...');
    await dealerMatchChips([...playerPotChips]);

    dealer = [];
    hands = [{ cards: [], bet: initialBet }];
    activeIdx = 0;
    rebuildTableDOM();

    setBanner('Dealing cards...');
    const pRow = playerHandsEl.querySelector('.cards');
    await dealToTarget(hands[0].cards, pRow, true, 900);
    await dealToTarget(dealer, dealerCardsEl, true, 860);
    await dealToTarget(hands[0].cards, pRow, true, 920);
    await dealToTarget(dealer, dealerCardsEl, false, 880);

    const pBJ = scoreHand(hands[0].cards) === 21;
    const dBJ = scoreHand(dealer) === 21;
    if (pBJ || dBJ) {
      setBanner('Checking dealer hole card...');
      await sleep(400);
      await revealCardSlow(dealer[1]);
      await sleep(450);
      let title, cls, sub;
      if (pBJ && dBJ) {
        for (const d of playerPotChips) bankChips[d]++;
        await sweepPot('push');
        title = 'Tied — Push!'; cls = 'push';
        sub = 'Both you and the dealer hit Natural Blackjack.';
      } else if (pBJ) {
        const winTotal = Math.floor(initialBet * 2.5);
        const bonus = winTotal - initialBet * 2;
        if (bonus > 0) await dealerMatchChips(amountToChips(bonus));
        for (const d of [...playerPotChips, ...dealerPotChips]) bankChips[d]++;
        await sweepPot('win');
        title = 'Blackjack! You Won!'; cls = 'win';
        sub = `Natural 21 pays 3:2 (+$${(winTotal - initialBet).toLocaleString()}).`;
      } else {
        await sweepPot('lose');
        title = 'You Lost'; cls = 'lose';
        sub = `Dealer revealed Natural Blackjack (-$${initialBet.toLocaleString()}).`;
      }
      finishBankCheck();
      phase = 'betting'; busy = false; renderControls();
      showOutcomeModal(title, cls, sub);
      return;
    }

    phase = 'playing';
    busy = false;
    setBanner('Your turn — Hit, Stand, Double, or Split');
    renderControls();
    focusDefault();
  }

  async function advanceHand() {
    activeIdx++;
    if (activeIdx >= hands.length) {
      await runDealer();
    } else {
      rebuildTableDOM();
      const pRow = playerHandsEl.querySelectorAll('.cards')[activeIdx];
      if (hands[activeIdx].cards.length === 1) {
        setBanner(`Dealing second card to Hand ${activeIdx + 1}...`);
        await dealToTarget(hands[activeIdx].cards, pRow, true, 880);
        updateScores();
      }
      phase = 'playing';
      busy = false;
      setBanner(`Playing Hand ${activeIdx + 1} of ${hands.length}`);
      renderControls();
      focusDefault();
    }
  }

  async function hit() {
    if (busy || phase !== 'playing') return;
    busy = true; renderControls();
    setBanner('Dealing hit card...');
    const pRow = playerHandsEl.querySelectorAll('.cards')[activeIdx];
    await dealToTarget(hands[activeIdx].cards, pRow, true, 860);
    const sc = scoreHand(hands[activeIdx].cards);
    if (sc > 21) {
      setBanner(`Bust (${sc})!`, 'lose');
      await sleep(650);
      await advanceHand();
    } else if (sc === 21) {
      setBanner('21!', 'win');
      await sleep(500);
      await advanceHand();
    } else {
      busy = false;
      setBanner('Your turn — Hit or Stand');
      renderControls();
    }
  }

  async function stand() {
    if (busy || phase !== 'playing') return;
    busy = true; renderControls();
    await advanceHand();
  }

  async function doubleDown() {
    if (busy || phase !== 'playing') return;
    const h = hands[activeIdx];
    if (h.cards.length !== 2 || totalBank() < h.bet) return;
    busy = true;
    const extraChips = takeChipsFromBank(h.bet);
    h.bet *= 2;
    saveBank();
    renderControls();

    setBanner('Doubling down — matching chips...');
    for (const d of extraChips) {
      const src = bankDock.querySelector(`[data-denom="${d}"]`) || bankDock;
      await flyChip(d, src, potCircle);
      playerPotChips.push(d);
      renderControls();
    }
    await dealerMatchChips(extraChips);

    const pRow = playerHandsEl.querySelectorAll('.cards')[activeIdx];
    await dealToTarget(h.cards, pRow, true, 900);
    await sleep(550);
    await advanceHand();
  }

  async function splitHand() {
    if (busy || phase !== 'playing') return;
    const h = hands[activeIdx];
    if (h.cards.length !== 2 || totalBank() < h.bet || cardValue(h.cards[0].r) !== cardValue(h.cards[1].r)) return;
    busy = true;
    const extraChips = takeChipsFromBank(h.bet);
    saveBank();
    renderControls();

    setBanner('Splitting pair — adding second hand bet...');
    for (const d of extraChips) {
      const src = bankDock.querySelector(`[data-denom="${d}"]`) || bankDock;
      await flyChip(d, src, potCircle);
      playerPotChips.push(d);
      renderControls();
    }
    await dealerMatchChips(extraChips);

    const second = h.cards.pop();
    hands.splice(activeIdx + 1, 0, { cards: [second], bet: h.bet });
    rebuildTableDOM();
    renderControls();
    const pRow = playerHandsEl.querySelectorAll('.cards')[activeIdx];
    await dealToTarget(h.cards, pRow, true, 880);
    busy = false;
    setBanner(`Playing Hand ${activeIdx + 1} of ${hands.length}`);
    renderControls();
  }

  async function runDealer() {
    phase = 'dealer'; busy = true; rebuildTableDOM(); renderControls();
    setBanner('Dealer reveals hole card...');
    await sleep(400);
    await revealCardSlow(dealer[1]);
    await sleep(450);

    const allBust = hands.every(h => scoreHand(h.cards) > 21);
    if (!allBust) {
      while (scoreHand(dealer) < 17) {
        setBanner(`Dealer has ${scoreHand(dealer)} — drawing card...`);
        await dealToTarget(dealer, dealerCardsEl, true, 880);
        await sleep(400);
      }
    }

    const dTotal = scoreHand(dealer);
    let net = 0, payout = 0;
    for (const h of hands) {
      const pTotal = scoreHand(h.cards);
      if (pTotal > 21) net -= h.bet;
      else if (dTotal > 21 || pTotal > dTotal) { payout += h.bet * 2; net += h.bet; }
      else if (pTotal === dTotal) payout += h.bet;
      else net -= h.bet;
    }
    const pSummary = hands.map(h => scoreHand(h.cards)).join(' & ');
    const dSummary = dTotal > 21 ? `Dealer busted (${dTotal})` : `Dealer had ${dTotal}`;
    let title, cls, sub;
    if (net > 0) {
      for (const d of [...playerPotChips, ...dealerPotChips]) bankChips[d]++;
      setBanner('Sweeping winnings to your stack...', 'win');
      await sweepPot('win');
      title = 'You Won!'; cls = 'win';
      sub = `+$${net.toLocaleString()} · ${dSummary}, You had ${pSummary}`;
    } else if (net < 0) {
      setBanner('Dealer collects the pot...', 'lose');
      await sweepPot('lose');
      title = 'You Lost'; cls = 'lose';
      sub = `-$${Math.abs(net).toLocaleString()} · ${dSummary}, You had ${pSummary}`;
    } else {
      for (const d of playerPotChips) bankChips[d]++;
      setBanner('Push — returning chips...', 'push');
      await sweepPot('push');
      title = 'Tied — Push'; cls = 'push';
      sub = `Bet returned · ${dSummary}, You had ${pSummary}`;
    }

    finishBankCheck();
    phase = 'betting'; busy = false; renderControls();
    showOutcomeModal(title, cls, sub);
  }

  function showOutcomeModal(title, cls, sub) {
    modalBadge.textContent = cls === 'win' ? 'VICTORY' : (cls === 'lose' ? 'DEALER WINS' : 'PUSH');
    modalTitle.textContent = title;
    modalTitle.className = 'modal-title ' + cls;
    modalSub.textContent = sub;
    modal.style.display = 'flex';
    setFocus($('modal-next-btn'));
  }

  function takeChipsFromBank(amount) {
    let rem = amount;
    const taken = [];
    for (const d of DENOMS) {
      while (rem >= d && bankChips[d] > 0) { bankChips[d]--; taken.push(d); rem -= d; }
    }
    if (rem > 0) {
      // Break larger chips if exact change isn't sitting loose
      const leftover = totalBank() - rem;
      bankChips = { 100: 0, 50: 0, 25: 0, 10: 0 };
      addAmountToBankChips(leftover);
      taken.push(...amountToChips(rem));
    }
    return taken;
  }

  function finishBankCheck() {
    if (totalBank() < 10) { bankChips = START_CHIPS(); setBanner('Bankroll topped up to $1,000!', 'push'); }
    saveBank();
  }

  $('modal-next-btn').addEventListener('click', () => {
    modal.style.display = 'none';
    setBanner('Click your chips on the left to place a bet');
    renderControls();
    focusDefault();
  });
  $('clear-bet-btn').addEventListener('click', async () => {
    if (busy || phase !== 'betting' || !playerPotChips.length) return;
    busy = true;
    for (const d of playerPotChips) bankChips[d]++;
    saveBank();
    await sweepPot('push');
    busy = false;
    renderControls();
  });
  $('deal-btn').addEventListener('click', startRound);
  $('hit-btn').addEventListener('click', hit);
  $('stand-btn').addEventListener('click', stand);
  $('double-btn').addEventListener('click', doubleDown);
  $('split-btn').addEventListener('click', splitHand);
  $('reset-btn').addEventListener('click', () => {
    if (busy || phase !== 'betting' || (totalBank() + sumChips(playerPotChips)) <= 1000) return;
    modal.style.display = 'none';
    bankChips = START_CHIPS(); playerPotChips = []; dealerPotChips = []; dealer = []; hands = [];
    saveBank(); rebuildTableDOM(); setBanner('Bankroll reset to $1,000'); renderControls(); focusDefault();
  });

  const getNavItems = () => {
    if (modal.style.display !== 'none') return [$('modal-next-btn')];
    return Array.from(document.querySelectorAll('[data-nav]')).filter(el => !el.disabled && el.getBoundingClientRect().width > 0);
  };
  function setFocus(el) {
    if (focusedEl) focusedEl.classList.remove('kb-focus');
    focusedEl = el;
    if (focusedEl) focusedEl.classList.add('kb-focus');
  }
  const syncFocus = () => { if (!getNavItems().includes(focusedEl)) focusDefault(); };
  function focusDefault() {
    if (modal.style.display !== 'none') { setFocus($('modal-next-btn')); return; }
    const pref = phase === 'betting' ? (sumChips(playerPotChips) > 0 ? $('deal-btn') : bankDock.querySelector('[data-denom="25"]')) : $('hit-btn');
    const items = getNavItems();
    setFocus(items.includes(pref) ? pref : (items[0] || null));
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
    else if ((e.key === ' ' || e.key === 'Enter') && focusedEl && !focusedEl.disabled) { e.preventDefault(); focusedEl.click(); }
  });

  buildShoe(); renderDealerRack(); rebuildTableDOM(); renderControls(); focusDefault();
})();
