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
    const unlockedCelestial = saveData.seals.length >= 15;
    for (const p of platforms) {
        if (p.celestial && !unlockedCelestial) continue;
        if (p.id && saveData.brokenFloors.includes(p.id)) continue;
        const px = mmX + 10 + ((p.x + 100) / 12900) * (mmW - 20);
        const py = mmY + 36 + ((p.y + 620) / 1720) * (mmH - 44);
        const pw = Math.max(2, (p.w / 12900) * (mmW - 20));
        const ph = Math.max(2, Math.min(8, (p.h / 1720) * (mmH - 44)));
        ctx.fillRect(px, py, pw, ph);
    }
    ctx.restore();

    if (boss.hp > 0 && player.x > 9850) {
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
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t.controls, w / 2, h - 18);

    if (bannerTimer > 0 && !showCredits) {
        ctx.save(); ctx.globalAlpha = Math.min(1, bannerTimer / 30);
        ctx.fillStyle = 'rgba(31, 25, 20, 0.92)'; ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 2.5;
        const bw = Math.min(w - 40, 720);
        ctx.beginPath(); ctx.roundRect(w / 2 - bw / 2, 84, bw, 46, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fdf8ee'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(bannerText, w / 2, 113); ctx.restore();
    }

    if (showCredits) {
        ctx.save();
        ctx.fillStyle = 'rgba(22, 16, 13, 0.88)';
        ctx.fillRect(0, 0, w, h);
        const cw = Math.min(w - 60, 680), ch = 415, cx = w / 2 - cw / 2, cy = h / 2 - ch / 2;
        ctx.fillStyle = '#fdf8ee'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b8332a'; ctx.font = 'bold 28px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(t.creditsTitle, w / 2, cy + 54);
        const finalScore = calculateFinalScore().toLocaleString();
        ctx.fillStyle = 'rgba(245, 176, 65, 0.22)'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(w / 2 - 170, cy + 72, 340, 42, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1f1914'; ctx.font = 'bold 20px Georgia, serif';
        ctx.fillText(`${t.scoreLabel || "Final Score"}: ${finalScore}`, w / 2, cy + 99);
        t.creditsLines.forEach((rawLine, idx) => {
            const line = rawLine.replace('{NAME}', heroName);
            if (idx === 0) { ctx.fillStyle = '#b8332a'; ctx.font = 'bold 20px Georgia, serif'; }
            else if (idx === 3) { ctx.fillStyle = '#b8332a'; ctx.font = 'bold 17px Georgia, serif'; }
            else if (idx === 5) { ctx.fillStyle = '#2b8a78'; ctx.font = 'bold 15px system-ui, sans-serif'; }
            else { ctx.fillStyle = '#2b2118'; ctx.font = '16px Georgia, serif'; }
            ctx.fillText(line, w / 2, cy + 150 + idx * 39);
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
    playSfx('shrine');
    startAmbientMusic();
    overlay.classList.add('hidden');
    isPlaying = true;
}

document.getElementById('btn-confirm-name').addEventListener('click', finishNameEntry);
nameInput.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finishNameEntry(); });

function loop() { update(); draw(); requestAnimationFrame(loop); }

document.getElementById('btn-play').addEventListener('click', () => {
    if (!saveData.heroName) { promptHeroName(); return; }
    playSfx('shrine'); startAmbientMusic(); overlay.classList.add('hidden'); isPlaying = true;
});

document.getElementById('btn-reset').addEventListener('click', () => {
    playSfx('fold');
    saveData = cloneObj(DEFAULT_SAVE);
    persistSave();
    enemies = cloneObj(initialEnemies);
    boss = { x: 10520, y: -255, vx: -2.2, vy: 0, hp: 5, maxHp: 5, facing: -1, hurtTimer: 0, attackTimer: 90 };
    showCredits = false;
    player.x = saveData.spawnX; player.y = saveData.spawnY; player.vx = 0; player.vy = 0; player.hp = player.maxHp;
    camera.x = player.x - canvas.width / 2;
    camera.y = player.y - canvas.height * 0.56;
    promptHeroName();
});

applyLanguage(currentLang);
loop();
