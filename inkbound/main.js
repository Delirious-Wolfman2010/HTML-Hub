// main.js - HUD/minimap rendering, fixed-timestep loop, UI modals, touch controls, and leaderboard
function drawHudAndMinimap(w, h, inDepths, inCitadel) {
    const t = I18N[currentLang] || I18N.en;
    const heroName = (saveData.heroName && saveData.heroName.trim()) ? saveData.heroName.trim() : t.defaultHero;
    ctx.font = 'bold 16px system-ui, sans-serif';
    const sealText = `${heroName} • ${t.seals}: ${saveData.seals.length} / ${goldSeals.length}`;
    const badgeW = ctx.measureText(sealText).width + 64;
    ctx.fillStyle = 'rgba(253, 248, 238, 0.94)'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(22, 22, badgeW, 44, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5b041'; ctx.beginPath(); ctx.arc(46, 44, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8332a'; ctx.stroke();
    ctx.fillStyle = '#2b2118'; ctx.textAlign = 'left'; ctx.fillText(sealText, 66, 50);

    // speedrun timer & personal best pill beneath the top-left seal badge
    const runStr = formatSpeedrunTime(saveData.runTimeMs || 0);
    const pbStr = bestTimeMs > 0 ? `  •  PB ${formatSpeedrunTime(bestTimeMs)}` : '';
    const timerText = `⏱ ${runStr}${pbStr}`;
    ctx.font = 'bold 13px system-ui, monospace';
    const timerW = ctx.measureText(timerText).width + 26;
    ctx.fillStyle = 'rgba(253, 248, 238, 0.9)'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(22, 72, timerW, 28, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = saveData.runCompleted ? '#2b8a78' : '#1f1914';
    ctx.fillText(timerText, 35, 90);

    for (let i = 0; i < player.maxHp; i++) {
        ctx.save(); ctx.translate(w - 46 - i * 42, 42);
        ctx.fillStyle = i < player.hp ? '#b8332a' : 'rgba(140, 125, 112, 0.35)';
        ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(-14, -2); ctx.lineTo(-7, -12);
        ctx.lineTo(0, -5); ctx.lineTo(7, -12); ctx.lineTo(14, -2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }

    const mmW = 220, mmH = 78, mmX = w - mmW - 22, mmY = 72;
    ctx.save();
    ctx.fillStyle = 'rgba(246, 238, 222, 0.86)'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(mmX, mmY, mmW, mmH, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5c4b3b';
    const unlockedCelestial = saveData.seals.length >= 20;
    for (const p of platforms) {
        if (p.celestial && !unlockedCelestial) continue;
        if (p.id && saveData.brokenFloors.includes(p.id)) continue;
        const px = mmX + 10 + ((p.x + 100) / 12900) * (mmW - 20);
        const py = mmY + 36 + ((p.y + 620) / 1720) * (mmH - 44);
        const pw = Math.max(2, (p.w / 12900) * (mmW - 20));
        const ph = Math.max(2, Math.min(8, (p.h / 1720) * (mmH - 44)));
        ctx.fillRect(px, py, pw, ph);
    }
    const dotX = Math.max(mmX + 6, Math.min(mmX + mmW - 6, mmX + 10 + ((player.x + 100) / 12900) * (mmW - 20)));
    const dotY = Math.max(mmY + 6, Math.min(mmY + mmH - 6, mmY + 36 + ((player.y + 620) / 1720) * (mmH - 44)));
    const dotR = Math.max(2.6, ((player.w + player.h) * 0.5 / 12900) * (mmW - 20) * 4.5);
    ctx.fillStyle = '#b8332a'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // top-right FPS readout directly beneath the minimap
    const fpsW = 94, fpsH = 26, fpsX = w - fpsW - 22, fpsY = mmY + mmH + 8;
    ctx.save();
    ctx.fillStyle = 'rgba(253, 248, 238, 0.9)'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(fpsX, fpsY, fpsW, fpsH, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = currentFps >= 90 ? '#2b8a78' : currentFps >= 50 ? '#b7791f' : '#b8332a';
    ctx.font = 'bold 13px system-ui, monospace'; ctx.textAlign = 'center';
    ctx.fillText(`FPS: ${currentFps}`, fpsX + fpsW / 2, fpsY + 17);
    ctx.restore();

    const showBossHud = boss.hp > 0 && player.x >= 9920 && player.x <= 10950 && player.y <= 150;
    if (showBossHud) {
        const bw = 380, bx = w / 2 - bw / 2, by = 32;
        ctx.save();
        ctx.fillStyle = 'rgba(31, 25, 20, 0.9)'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, 36, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b8332a';
        ctx.fillRect(bx + 8, by + 18, ((bw - 16) * boss.hp) / boss.maxHp, 10);
        ctx.fillStyle = '#fdf8ee'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(t.bossName, w / 2, by + 14);
        ctx.restore();
    }

    ctx.fillStyle = (inDepths || inCitadel) ? 'rgba(255,250,240,0.75)' : 'rgba(43,33,24,0.82)';
    const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[currentLang]) || EXTRA_I18N.en;
    const fmt = act => (keybinds[act] || []).map(c => c.replace('Key', '').replace('Arrow', '')).join('/');
    const dynControls = `${ex.hud.move}: ${fmt('left')}/${fmt('right')} • ${ex.hud.jump}: ${fmt('jump')} • ${ex.hud.slam}: ${fmt('slam')} • ${ex.hud.dash}: ${fmt('dash')} • ${ex.hud.shrine}: ${fmt('respawn')} • ${ex.hud.music}: ${fmt('music')} • ${ex.hud.menu}: M`;
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(dynControls, w / 2, h - 18);

    if (bannerTimer > 0 && !showCredits) {
        ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer / 30);
        ctx.fillStyle = 'rgba(31, 25, 20, 0.92)'; ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 2.5;
        const bw = Math.min(w - 40, 720);
        ctx.beginPath(); ctx.roundRect(w / 2 - bw / 2, 84, bw, 46, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fdf8ee'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(bannerText, w / 2, 113); ctx.restore();
    }

    // prologue banner (legacy inline coach kept disabled in favor of the playable prologue level)
    if (window.isTutorialLevel) {
        ctx.save();
        ctx.fillStyle = "rgba(31, 25, 20, 0.9)"; ctx.strokeStyle = "#d49b35"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(w / 2 - 220, 18, 440, 34, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fdf8ee"; ctx.font = "bold 13px system-ui, sans-serif"; ctx.textAlign = "center";
        ctx.fillText("PLAYABLE PROLOGUE  •  Press [M] anytime to return to Menu", w / 2, 40);
        ctx.restore();
    } else if (false && !showCredits && !showBossHud && player.x < 2450 && !(saveData.tutGlided && saveData.tutDashed && saveData.tutSlammed)) {
        const jKey = (keybinds.jump || ['Space'])[0].replace('Key', '').replace('Arrow', '');
        const dKey = (keybinds.dash || ['ShiftLeft'])[0].replace('ShiftLeft', 'Shift').replace('Key', '');
        const sKey = (keybinds.slam || ['KeyS'])[0].replace('Key', '').replace('Arrow', '');
        let stepLabel = 'STEP 1/5';
        let coachMsg = `Walk right [A/D] & jump [${jKey}] to claim the Wind-Dart Glider Scroll ahead!`;
        if (saveData.canGlide && !saveData.tutGlided) {
            stepLabel = 'STEP 2/5';
            coachMsg = `Glider Unlocked! Jump [${jKey}] and HOLD [${jKey}] in mid-air to soar across the gap!`;
        } else if (saveData.tutGlided && !saveData.canDash) {
            stepLabel = 'STEP 3/5';
            coachMsg = `Great glide! Climb the parchment ledges ahead to claim the Gale-Dash Scroll!`;
        } else if (saveData.canDash && !saveData.tutDashed) {
            stepLabel = 'STEP 4/5';
            coachMsg = `Gale-Dash Unlocked! Press [${dKey}] to fold into a Wind-Falcon and burst across gaps!`;
        } else if (saveData.tutDashed && !saveData.canSlam) {
            stepLabel = 'STEP 5/5';
            coachMsg = `Continue right across the meadow to claim the Stone-Crease Slam Scroll!`;
        } else if (saveData.canSlam && !saveData.tutSlammed) {
            stepLabel = 'FINAL DRILL';
            coachMsg = `Slam Unlocked! Press [${sKey}] in mid-air to crush the Ink Blot ahead!`;
        }
        ctx.save();
        ctx.font = 'bold 13.5px system-ui, sans-serif';
        const fullCoach = `${stepLabel}  •  ${coachMsg}`;
        const cw = Math.min(w - 40, Math.max(420, ctx.measureText(fullCoach).width + 44));
        const cy = bannerTimer > 0 ? 138 : 22;
        ctx.fillStyle = 'rgba(253, 248, 238, 0.95)';
        ctx.strokeStyle = '#2b8a78';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(w / 2 - cw / 2, cy, cw, 38, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1f1914';
        ctx.textAlign = 'center';
        ctx.fillText(fullCoach, w / 2, cy + 24);
        ctx.restore();
    }

    if (showCredits) {
        ctx.save();
        ctx.fillStyle = 'rgba(22, 16, 13, 0.88)';
        ctx.fillRect(0, 0, w, h);
        const cw = Math.min(w - 48, 720), ch = 440, cx = w / 2 - cw / 2, cy = h / 2 - ch / 2;
        ctx.fillStyle = '#fdf8ee'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b8332a'; ctx.font = 'bold 28px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(t.creditsTitle, w / 2, cy + 50);
        const finalScore = calculateFinalScore().toLocaleString();
        const pbSuffix = bestTimeMs > 0 ? `  |  PB: ${formatSpeedrunTime(bestTimeMs)}` : '';
        const scoreLine = `${t.scoreLabel || "Final Score"}: ${finalScore}  •  Time: ${formatSpeedrunTime(saveData.runTimeMs || 0)}${pbSuffix}`;
        ctx.font = 'bold 16px Georgia, serif';
        const pillW = Math.min(cw - 48, Math.max(360, ctx.measureText(scoreLine).width + 44));
        ctx.fillStyle = 'rgba(245, 176, 65, 0.22)'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(w / 2 - pillW / 2, cy + 66, pillW, 40, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1f1914';
        ctx.fillText(scoreLine, w / 2, cy + 91);

        let curY = cy + 140;
        const textMaxW = cw - 72;
        t.creditsLines.forEach((rawLine, idx) => {
            const line = rawLine.replace('{NAME}', heroName);
            if (idx === 0) {
                ctx.fillStyle = '#b8332a'; ctx.font = 'bold 20px Georgia, serif';
                ctx.fillText(line, w / 2, curY);
                curY += 32;
            } else if (idx === t.creditsLines.length - 1) {
                ctx.fillStyle = '#2b8a78'; ctx.font = 'bold 16px system-ui, sans-serif';
                ctx.fillText(line, w / 2, cy + ch - 28);
            } else {
                ctx.fillStyle = idx === 1 ? '#2b2118' : '#4a3b2c';
                ctx.font = idx === 1 ? '15.5px Georgia, serif' : 'italic 15px Georgia, serif';
                const wrapped = wrapText(ctx, line, textMaxW);
                wrapped.forEach(wLine => {
                    ctx.fillText(wLine, w / 2, curY);
                    curY += 23;
                });
                curY += 12;
            }
        });
        ctx.restore();
    }
}

function drawParallaxPeaks(factor, baseY, amp, color, seed = 1.7, step = 180) {
    ctx.fillStyle = color;
    const startIdx = Math.floor((camera.x * factor) / step) - 1, count = Math.ceil(canvas.width / step) + 3;
    const pts = [];
    for (let i = 0; i <= count; i++) {
        const idx = startIdx + i, px = idx * step - camera.x * factor;
        const hash = Math.abs(Math.sin(idx * seed + seed * 3.1) * 0.65 + Math.cos(idx * (seed * 0.53)) * 0.35);
        const py = baseY - hash * amp - camera.y * (factor * 0.4);
        pts.push({ x: px, y: py });
    }
    ctx.beginPath(); ctx.moveTo(0, canvas.height);
    for (const pt of pts) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(canvas.width, canvas.height); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = 'rgba(255, 250, 240, 0.14)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < pts.length - 1; i++) {
        if (pts[i].y < pts[i - 1].y && pts[i].y < pts[i + 1].y) {
            ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[i].x + step * 0.18, canvas.height); ctx.stroke();
        }
    }
}

function wrapText(context, text, maxWidth) {
    const tokens = text.includes(' ') ? text.split(' ') : text.split('');
    const joiner = text.includes(' ') ? ' ' : '';
    const lines = []; let line = '';
    for (const token of tokens) {
        const testLine = line ? line + joiner + token : token;
        if (context.measureText(testLine).width > maxWidth && line) { lines.push(line); line = token; }
        else line = testLine;
    }
    if (line) lines.push(line);
    return lines;
}

const nameModal = document.getElementById('name-modal');
const nameInput = document.getElementById('hero-name-input');

function promptHeroName() {
    const t = I18N[currentLang] || I18N.en;
    document.getElementById('name-prompt-title').textContent = t.namePrompt;
    nameInput.placeholder = t.namePlaceholder;
    document.getElementById('btn-confirm-name').textContent = t.startJourney;
    nameInput.value = saveData.heroName || '';
    nameModal.classList.remove('hidden');
    setTimeout(() => nameInput.focus(), 50);
}

function finishNameEntry() {
    const t = I18N[currentLang] || I18N.en;
    saveData.heroName = (nameInput.value || '').trim() || t.defaultHero;
    persistSave();
    nameModal.classList.add('hidden');
    if (shouldShowFirstTimeLoreCutscene()) {
        openLoreCutscene(true);
        return;
    }
    playSfx('shrine');
    startAmbientMusic();
    overlay.classList.add('hidden');
    isPlaying = true;
}

document.getElementById('btn-confirm-name').addEventListener('click', finishNameEntry);
nameInput.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finishNameEntry(); });

const MAX_FPS = 120;
const FIXED_STEP_MS = 1000 / 60;
let lastFrameTime = performance.now();
let physicsAccum = 0;
let lastDrawTime = 0;
let lastDrawDuration = 0;
let skipBudget = 0;
let fpsFrames = 0;
let fpsLastSample = performance.now();
let currentFps = 60;

function loop(now = performance.now()) {
    requestAnimationFrame(loop);
    const frameDelta = Math.min(now - lastFrameTime, 100);
    lastFrameTime = now;

    if (!isPlaying && typeof pollGamepadInput === 'function') pollGamepadInput();

    // fixed 60Hz physics accumulator so movement and gravity stay identical across 60Hz/120Hz displays
    physicsAccum += frameDelta;
    let steps = 0;
    while (physicsAccum >= FIXED_STEP_MS && steps < 4) {
        update();
        physicsAccum -= FIXED_STEP_MS;
        steps++;
    }

    // cap rendering at 120 FPS and throttle redraws while the title overlay covers the canvas
    const sinceLastDraw = now - lastDrawTime;
    if (sinceLastDraw < (1000 / MAX_FPS) - 0.5) return;
    if (!isPlaying && !showCredits && sinceLastDraw < 66) return;

    draw();
    lastDrawTime = now;

    fpsFrames++;
    if (now - fpsLastSample >= 500) {
        currentFps = Math.min(MAX_FPS, Math.round((fpsFrames * 1000) / (now - fpsLastSample)));
        fpsFrames = 0;
        fpsLastSample = now;
    }
}

document.getElementById('btn-play').addEventListener('click', () => {
    if (!saveData.heroName) { promptHeroName(); return; }
    playSfx('shrine'); startAmbientMusic(); overlay.classList.add('hidden'); isPlaying = true; if (typeof triggerActBanner === "function") triggerActBanner(typeof getActForPosition === "function" ? getActForPosition(player.x, player.y) : 1);
});

let resetArmed = false, resetTimer = null;
function updateCrownBadge() {
    const crown = document.getElementById('crown-badge');
    if (!crown) return;
    const allAch = (saveData.achievements || []).length >= ACHIEVEMENTS.length;
    const allSeals = (saveData.seals || []).length >= goldSeals.length;
    crown.classList.toggle('hidden', !(allAch && allSeals));
}
updateCrownBadge();
setInterval(updateCrownBadge, 1500);

document.getElementById('btn-reset').addEventListener('click', () => {
    const btn = document.getElementById('btn-reset');
    if (!resetArmed) {
        resetArmed = true;
        btn.textContent = (I18N[currentLang].confirmReset || 'Confirm Reset?');
        btn.style.background = '#b8332a';
        btn.style.color = '#fffaf0';
        playSfx('fold');
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            resetArmed = false;
            btn.style.background = '';
            btn.style.color = '';
            applyLanguage(currentLang);
        }, 3500);
        return;
    }
    resetArmed = false;
    clearTimeout(resetTimer);
    btn.style.background = '';
    btn.style.color = '';
    applyLanguage(currentLang);
    playSfx('fold');
    saveData = cloneObj(DEFAULT_SAVE);
    saveData.achievements = [...persistentAchievements];
    persistSave();
    renderAchievementsUI();
    updateCrownBadge();
    enemies = cloneObj(initialEnemies);
    boss = { x: 10520, y: -255, vx: -2.2, vy: 0, hp: 5, maxHp: 5, facing: -1, hurtTimer: 0, attackTimer: 90 };
    showCredits = false;
    player.x = saveData.spawnX; player.y = saveData.spawnY; player.vx = 0; player.vy = 0; player.hp = player.maxHp;
    const vsM = (typeof getViewSize === 'function') ? getViewSize() : { w: canvas.width, h: canvas.height };
    camera.x = player.x - vsM.w / 2;
    camera.y = player.y - vsM.h * 0.56;
    promptHeroName();
});

const _origApplyLanguage = applyLanguage;
applyLanguage = function(lang) {
    if (typeof resetArmed !== "undefined" && resetArmed) {
        resetArmed = false;
        clearTimeout(resetTimer);
    }
    const rstBtn = document.getElementById("btn-reset");
    if (rstBtn) {
        rstBtn.style.background = "";
        rstBtn.style.color = "";
    }
    listeningAction = null;
    ["options-modal", "achievements-modal", "name-modal"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });
    _origApplyLanguage(lang);
    const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[lang]) || EXTRA_I18N.en;
    const optBtn = document.getElementById('btn-options'); if (optBtn) optBtn.textContent = ex.optionsBtn;
    const achBtn = document.getElementById('btn-achievements'); if (achBtn) achBtn.textContent = ex.achBtn;
    const optH2 = document.querySelector('#options-modal h2'); if (optH2) optH2.textContent = ex.optionsTitle;
    const volLbl = document.querySelector('label[for="volume-slider"]');
    if (volLbl) volLbl.innerHTML = `${ex.masterVol}: <span id="volume-val">${Math.round(masterVolume * 100)}%</span>`;
    const rstKeys = document.getElementById('btn-reset-keys'); if (rstKeys) rstKeys.textContent = ex.resetKeys;
    const clsOpt = document.getElementById('btn-close-options'); if (clsOpt) clsOpt.textContent = ex.done;
    const clsAch = document.getElementById('btn-close-ach'); if (clsAch) clsAch.textContent = ex.close;
    const achH2 = document.querySelector('#achievements-modal h2');
    if (achH2) achH2.innerHTML = `${ex.achBtn} <span id="ach-count" style="font-size: 1rem; color: #5c4b3b;"></span>`;
    const crown = document.getElementById('crown-badge'); if (crown) crown.textContent = ex.crownBadge;
};
applyLanguage(currentLang);
loop();

const optionsModal = document.getElementById('options-modal');
const achModal = document.getElementById('achievements-modal');
const volSlider = document.getElementById('volume-slider');
const volVal = document.getElementById('volume-val');

volSlider.value = Math.round(masterVolume * 100);
volVal.textContent = `${volSlider.value}%`;
volSlider.addEventListener('input', () => {
    const pct = parseInt(volSlider.value, 10);
    volVal.textContent = `${pct}%`;
    setMasterVolume(pct / 100);
});

const ACTION_LABELS = {
    left: 'Move Left', right: 'Move Right', jump: 'Jump / Glide',
    slam: 'Downward Slam', dash: 'Gale-Dash', respawn: 'Respawn at Shrine', music: 'Toggle Soundtrack'
};
var listeningAction = null;
var listeningGamepadAction = null;

function formatKeyCode(c) {
    return c.replace('Key', '').replace('Arrow', '');
}

function renderKeybindsUI() {
    const box = document.getElementById('keybinds-list');
    box.innerHTML = '';
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(p => p && p.connected) : [];
    const statusBanner = document.createElement('div');
    statusBanner.className = 'gp-status-bar';
    statusBanner.textContent = pads.length > 0
        ? `🎮 Controller Connected: ${pads[0].id.slice(0, 42)}`
        : '🎮 Gamepad Ready (Connect any Xbox / PlayStation / Switch controller & click a 🎮 button to rebind)';
    box.appendChild(statusBanner);

    Object.keys(ACTION_LABELS).forEach(act => {
        const row = document.createElement('div');
        row.className = 'kb-row';
        const label = document.createElement('span');
        label.className = 'kb-action-label';
        const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[currentLang]) || EXTRA_I18N.en;
        label.textContent = ex.actions[act] || ACTION_LABELS[act];

        const btnGroup = document.createElement('div');
        btnGroup.className = 'kb-btn-group';

        const btn = document.createElement('button');
        btn.className = 'kb-btn' + (listeningAction === act ? ' listening' : '');
        btn.title = 'Click to rebind Keyboard key';
        btn.textContent = listeningAction === act ? ex.pressKey : (keybinds[act] || []).map(formatKeyCode).join(' / ');
        btn.onclick = () => {
            playSfx('fold');
            listeningGamepadAction = null;
            listeningAction = act;
            renderKeybindsUI();
        };

        const gpBtn = document.createElement('button');
        gpBtn.className = 'kb-btn gp-btn' + (listeningGamepadAction === act ? ' listening' : '');
        gpBtn.title = 'Click to rebind Gamepad button';
        gpBtn.textContent = listeningGamepadAction === act
            ? '🎮 Press Button...'
            : '🎮 ' + (gpBinds[act] || []).map(formatGamepadBtn).join(' / ');
        gpBtn.onclick = () => {
            playSfx('fold');
            listeningAction = null;
            listeningGamepadAction = act;
            renderKeybindsUI();
        };

        btnGroup.appendChild(btn);
        btnGroup.appendChild(gpBtn);
        row.appendChild(label);
        row.appendChild(btnGroup);
        box.appendChild(row);
    });
}

window.addEventListener('keydown', e => {
    if (listeningGamepadAction && e.code === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        listeningGamepadAction = null;
        playSfx('fold');
        renderKeybindsUI();
        return;
    }
    if (!listeningAction) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return;
    if (e.code !== 'Escape') {
        keybinds[listeningAction] = [e.code];
        saveKeybinds();
    }
    listeningAction = null;
    playSfx('seal');
    renderKeybindsUI();
}, true);

window.addEventListener('gamepadconnected', () => {
    if (!optionsModal.classList.contains('hidden')) renderKeybindsUI();
});
window.addEventListener('gamepaddisconnected', () => {
    if (!optionsModal.classList.contains('hidden')) renderKeybindsUI();
});

document.getElementById('btn-options').onclick = () => { playSfx('fold'); listeningAction = null; listeningGamepadAction = null; renderKeybindsUI(); optionsModal.classList.remove('hidden'); };
document.getElementById('btn-close-options').onclick = () => { playSfx('fold'); listeningAction = null; listeningGamepadAction = null; optionsModal.classList.add('hidden'); };
document.getElementById('btn-reset-keys').onclick = () => {
    playSfx('fold');
    keybinds = cloneObj(DEFAULT_KEYBINDS);
    gpBinds = cloneObj(DEFAULT_GP_BINDS);
    saveKeybinds();
    saveGpBinds();
    listeningAction = null;
    listeningGamepadAction = null;
    renderKeybindsUI();
};

function renderAchievementsUI() {
    const unlocked = saveData.achievements || [];
    document.getElementById('ach-count').textContent = `(${unlocked.length} / ${ACHIEVEMENTS.length})`;
    const grid = document.getElementById('achievements-list');
    grid.innerHTML = '';
    ACHIEVEMENTS.forEach(a => {
        const isUnlocked = unlocked.includes(a.id);
        const card = document.createElement('div');
        card.className = 'ach-card' + (isUnlocked ? '' : (a.secret ? ' secret-locked' : ' locked'));
        const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[currentLang]) || EXTRA_I18N.en;
        const pair = (ex.ach && ex.ach[a.id]) || [a.title, a.desc];
        const tEl = document.createElement('div');
        tEl.className = 'ach-title';
        tEl.textContent = (!isUnlocked && a.secret) ? '???' : (isUnlocked ? `★ ${pair[0]}` : pair[0]);
        const dEl = document.createElement('div');
        dEl.className = 'ach-desc';
        dEl.textContent = (!isUnlocked && a.secret) ? '???' : pair[1];
        card.appendChild(tEl); card.appendChild(dEl); grid.appendChild(card);
    });
    const statsBox = document.getElementById('lifetime-stats-card');
    if (statsBox) {
        const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[currentLang]) || EXTRA_I18N.en;
        const st = ex.stats || { title: 'Lifetime Stats', jumps: 'Jumps', kills: 'Kills', rematches: 'Shogun Rematches', bestTime: 'Best Speedrun' };
        const ls = (typeof lifetimeStats !== 'undefined' && lifetimeStats) ? lifetimeStats : { jumps: 0, kills: 0, shogunRespawns: 0 };
        const bestStr = (typeof bestTimeMs !== 'undefined' && bestTimeMs > 0 && typeof formatSpeedrunTime === 'function')
            ? formatSpeedrunTime(bestTimeMs)
            : '--:--.--';
        statsBox.innerHTML = `
            <div class="lifetime-stats-title">${st.title}</div>
            <div class="lifetime-stats-grid">
                <div class="lifetime-stat-item">
                    <div class="lifetime-stat-val">${(ls.jumps || 0).toLocaleString()}</div>
                    <div class="lifetime-stat-lbl">${st.jumps}</div>
                </div>
                <div class="lifetime-stat-item">
                    <div class="lifetime-stat-val">${(ls.kills || 0).toLocaleString()}</div>
                    <div class="lifetime-stat-lbl">${st.kills}</div>
                </div>
                <div class="lifetime-stat-item">
                    <div class="lifetime-stat-val">${(ls.shogunRespawns || 0).toLocaleString()}</div>
                    <div class="lifetime-stat-lbl">${st.rematches}</div>
                </div>
                <div class="lifetime-stat-item">
                    <div class="lifetime-stat-val">${bestStr}</div>
                    <div class="lifetime-stat-lbl">${st.bestTime}</div>
                </div>
            </div>
        `;
    }
}

document.getElementById('btn-achievements').onclick = () => { playSfx('fold'); renderAchievementsUI(); achModal.classList.remove('hidden'); };
document.getElementById('btn-close-ach').onclick = () => { playSfx('fold'); achModal.classList.add('hidden'); };

// on-screen touch & pointer controls for mobile/tablet devices
(function initTouchControls() {
    const tc = document.getElementById('touch-controls');
    if (!tc) return;
    const isTouchCapable = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;
    if (isTouchCapable) tc.classList.add('touch-enabled');

    function bindHold(id, onDown, onUp) {
        const el = document.getElementById(id);
        if (!el) return;
        const start = e => { e.preventDefault(); el.classList.add('active'); onDown(); };
        const end = e => { e.preventDefault(); el.classList.remove('active'); if (onUp) onUp(); };
        el.addEventListener('touchstart', start, { passive: false });
        el.addEventListener('touchend', end, { passive: false });
        el.addEventListener('touchcancel', end, { passive: false });
        el.addEventListener('mousedown', start);
        el.addEventListener('mouseup', end);
        el.addEventListener('mouseleave', end);
    }

    bindHold('tc-left', () => { virtualInput.left = true; }, () => { virtualInput.left = false; });
    bindHold('tc-right', () => { virtualInput.right = true; }, () => { virtualInput.right = false; });
    bindHold('tc-jump', () => { if (isPlaying && !showCredits) triggerJumpPress(); }, () => { if (isPlaying) triggerJumpRelease(); });
    bindHold('tc-dash', () => { if (isPlaying && !showCredits) triggerDashAction(); });
    bindHold('tc-slam', () => { if (isPlaying && !showCredits) triggerSlamAction(); });
    bindHold('tc-shrine', () => { if (isPlaying && !showCredits) respawnAtShrine(true); });
    bindHold('tc-menu', () => {
        if (showCredits) {
            showCredits = false; playSfx('shrine');
            showBanner(I18N[currentLang].regions.celestial, 240);
        } else if (isPlaying) {
            isPlaying = false; overlay.classList.remove('hidden');
        }
    });
})();

// FNV-1a canvas + device fingerprint to deduplicate local leaderboard entries
const LB_STORAGE_KEY = 'inkbound_leaderboard_v1';
function getBrowserFingerprint() {
    if (window._cachedBrowserFp) return window._cachedBrowserFp;
    let canvasSig = 'no-canvas';
    try {
        const c = document.createElement('canvas');
        c.width = 220; c.height = 40;
        const g = c.getContext('2d');
        g.textBaseline = 'top';
        g.font = '14px Georgia, serif';
        g.fillStyle = '#b8332a';
        g.fillRect(10, 4, 90, 24);
        g.fillStyle = '#1f1914';
        g.fillText('INKBOUND-FP-2026', 14, 10);
        canvasSig = c.toDataURL();
    } catch (e) {}
    const raw = [
        navigator.userAgent || '',
        navigator.language || '',
        navigator.platform || '',
        String(navigator.hardwareConcurrency || 0),
        `${screen.width}x${screen.height}x${screen.colorDepth}`,
        Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        canvasSig
    ].join('|');
    let h = 0x811c9dc5;
    for (let i = 0; i < raw.length; i++) {
        h ^= raw.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
    window._cachedBrowserFp = `FP-${hex}`;
    return window._cachedBrowserFp;
}

function loadLeaderboardData() {
    const seed = [
        { fpId: 'FP-8A41C20E', name: 'Master Hokusai', seals: 20, kills: 14, bestMs: 74250, bossDefeated: true },
        { fpId: 'FP-3D90E71B', name: 'Lady Kaze', seals: 20, kills: 11, bestMs: 88910, bossDefeated: true },
        { fpId: 'FP-5F12B94A', name: 'Lord Sumi', seals: 16, kills: 9, bestMs: 0, bossDefeated: true },
        { fpId: 'FP-1C77D03F', name: 'Kitsune Fold', seals: 11, kills: 6, bestMs: 0, bossDefeated: false }
    ];
    try {
        const raw = localStorage.getItem(LB_STORAGE_KEY);
        if (!raw) {
            localStorage.setItem(LB_STORAGE_KEY, JSON.stringify(seed));
            return seed;
        }
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length ? parsed : seed;
    } catch (e) {
        return seed;
    }
}

function syncLeaderboardEntry() {
    if (typeof saveData === 'undefined' || !saveData) return;
    const fpId = getBrowserFingerprint();
    const list = loadLeaderboardData();
    const t = (typeof I18N !== 'undefined' && I18N[currentLang]) || { defaultHero: 'Crane' };
    const heroName = (saveData.heroName && saveData.heroName.trim()) ? saveData.heroName.trim() : t.defaultHero;
    const curSeals = Array.isArray(saveData.seals) ? saveData.seals.length : 0;
    const curKills = saveData.kills || 0;
    const completedMs = saveData.runCompleted ? Math.round(saveData.runTimeMs || 0) : (typeof bestTimeMs !== 'undefined' && bestTimeMs > 0 ? bestTimeMs : 0);

    const idx = list.findIndex(r => r.fpId === fpId);
    if (idx >= 0) {
        const prev = list[idx];
        prev.name = heroName;
        prev.seals = Math.max(prev.seals || 0, curSeals);
        prev.kills = Math.max(prev.kills || 0, curKills);
        prev.bossDefeated = !!(prev.bossDefeated || saveData.bossDefeated);
        if (completedMs > 0 && (!prev.bestMs || prev.bestMs <= 0 || completedMs < prev.bestMs)) {
            prev.bestMs = completedMs;
        }
    } else {
        list.push({
            fpId,
            name: heroName,
            seals: curSeals,
            kills: curKills,
            bestMs: completedMs,
            bossDefeated: !!saveData.bossDefeated
        });
    }
    try { localStorage.setItem(LB_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
}

function renderLeaderboardUI() {
    syncLeaderboardEntry();
    const fpId = getBrowserFingerprint();
    const idBar = document.getElementById('fp-identity-bar');
    if (idBar) {
        idBar.innerHTML = `<span>Browser Fingerprint Verified (1 entry per device):</span> <span class="fp-pill">${fpId}</span>`;
    }
    const list = loadLeaderboardData().slice().sort((a, b) => {
        if ((b.seals || 0) !== (a.seals || 0)) return (b.seals || 0) - (a.seals || 0);
        const aTime = a.bestMs > 0 ? a.bestMs : Number.MAX_SAFE_INTEGER;
        const bTime = b.bestMs > 0 ? b.bestMs : Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return (b.kills || 0) - (a.kills || 0);
    });
    const wrap = document.getElementById('leaderboard-list');
    if (!wrap) return;
    const rowsHtml = list.map((row, i) => {
        const isMe = row.fpId === fpId;
        const rankBadge = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const timeStr = (row.bestMs > 0 && typeof formatSpeedrunTime === 'function') ? formatSpeedrunTime(row.bestMs) : 'In Progress';
        const safeName = String(row.name || 'Crane').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
        return `<tr class="${isMe ? 'lb-row-me' : ''}">
            <td>${rankBadge}</td>
            <td>${safeName}${isMe ? '<span class="lb-you-tag">YOU</span>' : ''}</td>
            <td style="font-family:monospace;font-size:0.82rem;">${row.fpId}</td>
            <td>${row.seals || 0} / ${typeof goldSeals !== 'undefined' ? goldSeals.length : 20}</td>
            <td>${row.kills || 0}</td>
            <td style="font-family:monospace;">${timeStr}</td>
        </tr>`;
    }).join('');
    wrap.innerHTML = `<table class="lb-table">
        <thead><tr><th>Rank</th><th>Traveler</th><th>Device FP</th><th>Seals</th><th>Kills</th><th>20-Seal Time</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
    </table>`;
}

const lbModal = document.getElementById('leaderboard-modal');
const btnLb = document.getElementById('btn-leaderboard');
const btnCloseLb = document.getElementById('btn-close-lb');
const btnSyncLb = document.getElementById('btn-sync-lb');
if (btnLb && lbModal) btnLb.onclick = () => { playSfx('fold'); renderLeaderboardUI(); lbModal.classList.remove('hidden'); };
if (btnCloseLb && lbModal) btnCloseLb.onclick = () => { playSfx('fold'); lbModal.classList.add('hidden'); };
if (btnSyncLb) btnSyncLb.onclick = () => { playSfx('seal'); renderLeaderboardUI(); };
setInterval(() => { if (typeof isPlaying !== 'undefined' && isPlaying) syncLeaderboardEntry(); }, 5000);

// 4-act illustrated lore modal (delegates to the playable prologue level when tutorial.js is loaded)
const FP_INTRO_SEEN_KEY = 'inkbound_seen_fp_intro_v1';
let loreSlideIndex = 0;
let loreLaunchAfter = false;
let loreAnimFrame = null;

function shouldShowFirstTimeLoreCutscene() {
    const fpId = getBrowserFingerprint();
    try {
        const seen = JSON.parse(localStorage.getItem(FP_INTRO_SEEN_KEY) || '{}');
        return !seen[fpId];
    } catch (e) {
        return true;
    }
}

function markFingerprintLoreSeen() {
    const fpId = getBrowserFingerprint();
    try {
        const seen = JSON.parse(localStorage.getItem(FP_INTRO_SEEN_KEY) || '{}');
        seen[fpId] = Date.now();
        localStorage.setItem(FP_INTRO_SEEN_KEY, JSON.stringify(seen));
    } catch (e) {}
}

function getLoreSlides() {
    const hero = (typeof saveData !== 'undefined' && saveData.heroName && saveData.heroName.trim()) ? saveData.heroName.trim() : 'Traveler';
    return [
        {
            act: 'ACT I / IV  •  THE LORE OF INKBOUND',
            title: 'The Great Unfolding',
            body: `<p>Long ago, the ancient Scroll-Keepers folded the world from sacred <strong>Washi Parchment</strong> and living <strong>Sumi Ink</strong>—giving shape to Sunlit Meadows, Whispering Bamboo, and the Cloud Pagoda.</p>
                   <p style="margin-top:6px;">From the Crimson Citadel, <strong>The Ink Shogun</strong> unleashed a dark blot-tide to unmake every page, shattering the <strong>20 Gold Seals</strong> across six realms. Only a master origami traveler like <strong>${hero}</strong> can refold the world.</p>`
        },
        {
            act: 'ACT II / IV  •  QUEST & OBJECTIVES',
            title: 'Your Sacred Objectives',
            body: `<ul>
                <li><strong>Recover the 3 Ancient Scrolls:</strong> Scattered along the opening Sunlit Meadows trail so you gain full aerial mastery early.</li>
                <li><strong>Gather All 20 Gold Seals:</strong> Explore main regions and hidden sub-levels (<em>Sunken Paper Catacombs</em> &amp; <em>High Pagoda Sky-Gauntlet</em>).</li>
                <li><strong>Unravel The Ink Shogun:</strong> Storm the Crimson Citadel, claim the 20th Seal, and unlock the secret <strong>Celestial Paper Realm</strong>!</li>
            </ul>`
        },
        {
            act: 'ACT III / IV  •  CONTROLS & SHRINES',
            title: 'Way of the Folded Traveler',
            body: `<ul>
                <li><strong>Move &amp; Jump:</strong> <code>A / D</code> or <code>Arrow Keys</code> to run; <code>W / Up / Space</code> to jump (full Gamepad support included).</li>
                <li><strong>Combat &amp; Updrafts:</strong> Jump onto Ink Blots and Wasps to flatten them, and ride glowing wind columns upward.</li>
                <li><strong>3 Meditation Shrines:</strong> Touch lanterns at Start, Sanctuary, and Boss Gates to save—press <code>R</code> anytime to return safely.</li>
            </ul>`
        },
        {
            act: 'ACT IV / IV  •  THE THREE ANCIENT SCROLLS',
            title: 'Mastering Your Origami Skills',
            body: `<ul>
                <li><strong>1. Wind-Dart Glider (Jade Scroll):</strong> Jump and <strong>HOLD Jump</strong> in mid-air to unfold paper wings and ride wind updrafts.</li>
                <li><strong>2. Gale-Dash (Gold Scroll):</strong> Press <code>Shift</code> or <code>K</code> to fold into a supersonic Wind-Falcon and burst across chasms.</li>
                <li><strong>3. Stone-Crease Slam (Crimson Scroll):</strong> Press <code>S / Down</code> in mid-air to plummet like stone—shattering <strong>cracked ink floors</strong> and crushing armored Spikies!</li>
            </ul>`
        }
    ];
}

function drawLoreIllustration(slideIdx, now) {
    const c = document.getElementById('lore-canvas');
    if (!c) return;
    const g = c.getContext('2d');
    const w = c.width, h = c.height, t = now * 0.002;
    g.clearRect(0, 0, w, h);

    // warm parchment sky gradient
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (slideIdx === 0) { sky.addColorStop(0, '#f4ede0'); sky.addColorStop(1, '#dfd0b4'); }
    else if (slideIdx === 1) { sky.addColorStop(0, '#fbf5e8'); sky.addColorStop(1, '#edd9b4'); }
    else if (slideIdx === 2) { sky.addColorStop(0, '#eef3ec'); sky.addColorStop(1, '#d5e0d2'); }
    else { sky.addColorStop(0, '#f6efe2'); sky.addColorStop(1, '#e5d6bc'); }
    g.fillStyle = sky; g.fillRect(0, 0, w, h);

    // rising sun emblem
    g.fillStyle = slideIdx === 0 ? 'rgba(184, 51, 42, 0.72)' : 'rgba(245, 176, 65, 0.65)';
    g.beginPath(); g.arc(w * 0.78, 56, 36, 0, Math.PI * 2); g.fill();

    // distant folded paper mountains
    g.fillStyle = 'rgba(148, 134, 116, 0.42)';
    g.beginPath(); g.moveTo(0, h); g.lineTo(130, 88); g.lineTo(270, h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120, 106, 90, 0.52)';
    g.beginPath(); g.moveTo(190, h); g.lineTo(360, 74); g.lineTo(540, h); g.closePath(); g.fill();

    if (slideIdx === 0) {
        // act I: origami crane soaring over dark Shogun ink wave
        g.fillStyle = '#261b1c';
        g.beginPath();
        g.moveTo(0, h); g.lineTo(0, 148);
        for (let x = 0; x <= w; x += 30) g.lineTo(x, 146 + Math.sin(t * 2 + x * 0.03) * 6);
        g.lineTo(w, h); g.closePath(); g.fill();

        const cy = 78 + Math.sin(t * 2.4) * 8;
        g.save(); g.translate(230, cy); g.lineJoin = 'round';
        g.fillStyle = '#fffaf0'; g.strokeStyle = '#1f1914'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(36, -6); g.lineTo(-26, -18); g.lineTo(-10, 4); g.lineTo(-34, 16); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#b8332a';
        g.beginPath(); g.moveTo(12, -4); g.lineTo(-16, -28 + Math.sin(t * 5) * 6); g.lineTo(-6, 0); g.closePath(); g.fill(); g.stroke();
        g.restore();
    } else if (slideIdx === 1) {
        // act II: 3 golden seals preview
        [155, 310, 465].forEach((sx, i) => {
            const sy = 95 + Math.sin(t * 2.5 + i) * 7;
            g.save(); g.translate(sx, sy);
            g.fillStyle = 'rgba(245,176,65,0.28)'; g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#f5b041'; g.strokeStyle = '#b8332a'; g.lineWidth = 3;
            g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill(); g.stroke();
            g.fillStyle = '#1f1914'; g.font = 'bold 13px Georgia, serif'; g.textAlign = 'center';
            g.fillText(i === 2 ? '20/20' : `#${i + 1}`, 0, 5);
            g.restore();
        });
    } else if (slideIdx === 2) {
        // act III: lit meditation shrine & keycap badges
        g.fillStyle = '#3b2b20'; g.fillRect(175, 92, 10, 68); g.fillRect(156, 154, 48, 8);
        const sy = 76 + Math.sin(t * 2.2) * 4;
        g.fillStyle = 'rgba(245,176,65,0.34)'; g.beginPath(); g.arc(180, sy, 28, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f5b041'; g.strokeStyle = '#1f1914'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(180, sy - 18); g.lineTo(195, sy); g.lineTo(180, sy + 18); g.lineTo(165, sy); g.closePath(); g.fill(); g.stroke();

        const keys = [['A / D', 'Move'], ['SPACE', 'Jump'], ['R', 'Shrine']];
        keys.forEach(([k, lbl], idx) => {
            const kx = 290 + idx * 102;
            g.fillStyle = '#fffaf0'; g.strokeStyle = '#2b2118'; g.lineWidth = 2.2;
            g.beginPath(); g.roundRect(kx - 38, 72, 76, 36, 7); g.fill(); g.stroke();
            g.fillStyle = '#1f1914'; g.font = 'bold 13px monospace'; g.textAlign = 'center';
            g.fillText(k, kx, 95);
            g.font = 'bold 12px sans-serif'; g.fillStyle = '#3b2b20';
            g.fillText(lbl, kx, 126);
        });
    } else {
        // act IV: the 3 makimono scrolls side-by-side
        const items = [
            { x: 145, color: '#2b8a78', name: 'GLIDE' },
            { x: 310, color: '#d49b35', name: 'DASH' },
            { x: 475, color: '#b8332a', name: 'SLAM' }
        ];
        items.forEach((it, idx) => {
            const sy = 88 + Math.sin(t * 2.5 + idx) * 6;
            g.save(); g.translate(it.x, sy); g.rotate(-0.12);
            g.fillStyle = it.color; g.strokeStyle = '#1f1914'; g.lineWidth = 2;
            g.beginPath(); g.roundRect(-22, -16, 44, 32, 4); g.fill(); g.stroke();
            g.fillStyle = '#fffaf0'; g.fillRect(-17, -12, 34, 24);
            g.fillStyle = '#3b2516'; g.fillRect(-25, -19, 50, 6); g.fillRect(-25, 13, 50, 6);
            g.restore();
            g.fillStyle = '#1f1914'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
            g.fillText(it.name, it.x, 144);
        });
    }
}

function renderLoreSlide() {
    const slides = getLoreSlides();
    const s = slides[loreSlideIndex] || slides[0];
    document.getElementById('lore-act-tag').textContent = s.act;
    document.getElementById('lore-fp-tag').textContent = `NEW TRAVELER: ${getBrowserFingerprint()}`;
    document.getElementById('lore-title').textContent = s.title;
    document.getElementById('lore-body').innerHTML = s.body;
    const dots = document.getElementById('lore-dots');
    dots.innerHTML = slides.map((_, i) => `<span class="lore-dot ${i === loreSlideIndex ? 'active' : ''}"></span>`).join('');
    document.getElementById('btn-lore-prev').style.visibility = loreSlideIndex === 0 ? 'hidden' : 'visible';
    document.getElementById('btn-lore-next').textContent = loreSlideIndex === slides.length - 1 ? (loreLaunchAfter ? 'Enter Realm →' : 'Done ✓') : 'Next Act →';
}

function openLoreCutscene(launchAfter = false) {
    if (typeof startTutorialLevel === 'function') { startTutorialLevel(launchAfter); return; }
    const modal = document.getElementById('lore-cutscene-modal');
    if (!modal) return;
    loreSlideIndex = 0;
    loreLaunchAfter = launchAfter;
    renderLoreSlide();
    modal.classList.remove('hidden');
    cancelAnimationFrame(loreAnimFrame);
    const tick = now => {
        if (modal.classList.contains('hidden')) return;
        drawLoreIllustration(loreSlideIndex, now);
        loreAnimFrame = requestAnimationFrame(tick);
    };
    loreAnimFrame = requestAnimationFrame(tick);
}

function closeLoreCutscene() {
    const modal = document.getElementById('lore-cutscene-modal');
    if (modal) modal.classList.add('hidden');
    cancelAnimationFrame(loreAnimFrame);
    markFingerprintLoreSeen();
    if (loreLaunchAfter) {
        loreLaunchAfter = false;
        playSfx('shrine');
        startAmbientMusic();
        overlay.classList.add('hidden');
        isPlaying = true;
    }
}

const btnLoreMenu = document.getElementById('btn-lore-tutorial');
const btnLorePrev = document.getElementById('btn-lore-prev');
const btnLoreNext = document.getElementById('btn-lore-next');
const btnLoreSkip = document.getElementById('btn-lore-skip');
if (btnLoreMenu) btnLoreMenu.onclick = () => { playSfx('fold'); startTutorialLevel(false); };
if (btnLorePrev) btnLorePrev.onclick = () => { if (loreSlideIndex > 0) { playSfx('fold'); loreSlideIndex--; renderLoreSlide(); } };
if (btnLoreNext) btnLoreNext.onclick = () => {
    const total = getLoreSlides().length;
    if (loreSlideIndex < total - 1) { playSfx('fold'); loreSlideIndex++; renderLoreSlide(); }
    else closeLoreCutscene();
};
if (btnLoreSkip) btnLoreSkip.onclick = () => { playSfx('fold'); closeLoreCutscene(); };
window.addEventListener('keydown', e => {
    const modal = document.getElementById('lore-cutscene-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); btnLoreNext.click(); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); btnLorePrev.click(); }
    else if (e.code === 'Escape') { e.preventDefault(); closeLoreCutscene(); }
});

window.addEventListener("pointerdown", () => { if (isPlaying && window.tutPopup) dismissTutorialPopup(); }, true);
window.addEventListener("touchstart", () => { if (isPlaying && window.tutPopup) dismissTutorialPopup(); }, { capture: true, passive: true });
