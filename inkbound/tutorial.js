// tutorial.js - swaps out the entire world array for a training course and then swaps it back
// lowkey proud of _mainWorldBackup even tho my ap csa teacher would yell at me for mutating globals

window.isTutorialLevel = false;
window.tutLaunchMainAfter = false;
window.tutPopup = null;
window.actTitleCard = null;
let _mainWorldBackup = null;

// --- COPIED FROM SEAN ANDERSON'S BIT TWIDDLING HACKS ---
// Fast integer log2 (not even needed here, just flexing)
function _fastLog2Int(v) {
    let r = (v > 0xFFFF) << 4; v >>>= r;
    let shift = (v > 0xFF) << 3; v >>>= shift; r |= shift;
    shift = (v > 0xF) << 2; v >>>= shift; r |= shift;
    shift = (v > 0x3) << 1; v >>>= shift; r |= shift;
    return r | (v >> 1);
}
// ------------------------------------------------------

const TUTORIAL_WORLD = {
    platforms: [
        // stage 1: movement + jump
        { x: -120, y: 460, w: 540, h: 420, style: "parchment" },
        { x: 495, y: 395, w: 185, h: 28, style: "parchment" },
        { x: 755, y: 330, w: 340, h: 550, style: "parchment" },

        // stage 2: glide + updraft
        { x: 1480, y: 350, w: 460, h: 530, style: "bamboo" },

        // stage 3: dash gap
        { x: 2290, y: 350, w: 520, h: 530, style: "parchment" },

        // stage 4: slam floor + secret alcove
        { id: "tut_crack_1", x: 2810, y: 350, w: 150, h: 28, style: "cracked" },
        { x: 2960, y: 350, w: 460, h: 530, style: "parchment" },
        { x: 2780, y: 445, w: 210, h: 435, style: "parchment" }
    ],
    movingPlatforms: [],
    updrafts: [
        { x: 1225, y: 90, w: 135, h: 430 }
    ],
    shrines: [
        { id: 0, x: 120, y: 460 },
        { id: 1, x: 1540, y: 350 },
        { id: 2, x: 2350, y: 350 }
    ],
    scrolls: [
        { id: "glide", x: 940, y: 275, color: "#2b8a78" },
        { id: "dash", x: 1800, y: 295, color: "#d49b35" },
        { id: "slam", x: 2510, y: 295, color: "#b8332a" }
    ],
    goldSeals: [
        { id: 1, x: 2885, y: 405 }
    ],
    enemies: [
        { type: "blot", x: 2670, y: 332, minX: 2580, maxX: 2780, vx: 1.4, alive: true, flatTimer: 0 }
    ],
    npcs: [],
    portal: { x: 3260, y: 350 }
};

// empties an array in-place so const references in game.js dont break
function _swapArray(target, nextItems) {
    target.length = 0;
    for (const bro of nextItems) target.push(cloneObj(bro));
}

function showTutorialPopup(tag, title, lines) {
    window.tutPopup = { tag, title, lines, openedAt: performance.now() };
}

function dismissTutorialPopup() {
    if (!window.tutPopup) return false;
    // 180ms cooldown so u dont accidentally mash spacebar and skip reading the controls
    if (performance.now() - window.tutPopup.openedAt < 180) return true;
    window.tutPopup = null;
    playSfx("fold");
    return true;
}

function getActForPosition(x, y) {
    if (x >= 8350) return 4;
    if (x >= 6350 && y < 220) return 3;
    if (x >= 4450) return 2;
    return 1;
}

function triggerActBanner(actNum, force = false) {
    if (window.isTutorialLevel) return;
    const actData = typeof loadActWorld === "function" ? loadActWorld(actNum) : null;
    if (!actData) return;
    saveData.seenActs = Array.isArray(saveData.seenActs) ? saveData.seenActs : [];
    if (!force && saveData.seenActs.includes(actNum)) return;
    saveData.seenActs.push(actNum);
    persistSave();
    // hollow knight style big dramatic title card
    window.actTitleCard = {
        roman: actData.roman,
        subtitle: actData.subtitle,
        startTime: performance.now(),
        fadeInMs: 500,
        holdMs: 2000,
        fadeOutMs: 600
    };
    playSfx("shrine");
}

function startTutorialLevel(launchMainAfter = false) {
    if (!_mainWorldBackup) {
        _mainWorldBackup = {
            saveData: cloneObj(saveData),
            platforms: cloneObj(platforms),
            movingPlatforms: cloneObj(movingPlatforms),
            updrafts: cloneObj(updrafts),
            shrines: cloneObj(shrines),
            scrolls: cloneObj(scrolls),
            goldSeals: cloneObj(goldSeals),
            enemies: cloneObj(enemies),
            npcs: cloneObj(npcs),
            boss: cloneObj(boss),
            currentRegion
        };
    }
    window.isTutorialLevel = true;
    window.tutLaunchMainAfter = Boolean(launchMainAfter);
    window.actTitleCard = null;

    _swapArray(platforms, TUTORIAL_WORLD.platforms);
    _swapArray(movingPlatforms, TUTORIAL_WORLD.movingPlatforms);
    _swapArray(updrafts, TUTORIAL_WORLD.updrafts);
    _swapArray(shrines, TUTORIAL_WORLD.shrines);
    _swapArray(scrolls, TUTORIAL_WORLD.scrolls);
    _swapArray(goldSeals, TUTORIAL_WORLD.goldSeals);
    _swapArray(enemies, TUTORIAL_WORLD.enemies);
    _swapArray(npcs, TUTORIAL_WORLD.npcs);

    Object.assign(saveData, cloneObj(DEFAULT_SAVE), {
        heroName: _mainWorldBackup.saveData.heroName || "Traveler",
        spawnX: 120,
        spawnY: 380,
        activeShrine: 0
    });

    boss.hp = 0;
    player.x = 120;
    player.y = 380;
    player.vx = 0;
    player.vy = 0;
    player.hp = player.maxHp;
    player.invuln = 0;
    player.gliding = false;
    player.slamming = false;
    player.dashTimer = 0;
    particles.length = 0;
    showCredits = false;
    currentRegion = "meadows";

    const vs = getViewSize();
    camera.x = player.x - vs.w / 2;
    camera.y = player.y - vs.h * 0.56;

    const modal = document.getElementById("lore-cutscene-modal");
    if (modal) modal.classList.add("hidden");
    overlay.classList.add("hidden");
    isPlaying = true;
    playSfx("shrine");
    startAmbientMusic();

    const fmt = act => (keybinds[act] || []).map(c => c.replace("Key", "").replace("Arrow", "").replace("ShiftLeft", "SHIFT")).join("/");
    showTutorialPopup(
        "TRAINING GROUNDS",
        "Basic Movement & Jumping",
        [
            "Long ago, the Ink Shogun scattered 20 Gold Seals across the Folded Realm.",
            `Move left and right with [${fmt("left")} / ${fmt("right")}], and leap across platforms with [${fmt("jump")}].`,
            "Follow the parchment trail ahead to discover the three ancient Origami Scrolls."
        ]
    );
}

function exitTutorialLevel(completed = false) {
    if (!window.isTutorialLevel) return;
    window.isTutorialLevel = false;
    window.tutPopup = null;
    const goMain = window.tutLaunchMainAfter || completed;
    window.tutLaunchMainAfter = false;

    if (typeof markFingerprintLoreSeen === "function") markFingerprintLoreSeen();

    if (_mainWorldBackup) {
        _swapArray(platforms, _mainWorldBackup.platforms);
        _swapArray(movingPlatforms, _mainWorldBackup.movingPlatforms);
        _swapArray(updrafts, _mainWorldBackup.updrafts);
        _swapArray(shrines, _mainWorldBackup.shrines);
        _swapArray(scrolls, _mainWorldBackup.scrolls);
        _swapArray(goldSeals, _mainWorldBackup.goldSeals);
        _swapArray(enemies, _mainWorldBackup.enemies);
        _swapArray(npcs, _mainWorldBackup.npcs);
        Object.assign(boss, _mainWorldBackup.boss);
        Object.assign(saveData, _mainWorldBackup.saveData);
        currentRegion = _mainWorldBackup.currentRegion || "meadows";
        _mainWorldBackup = null;
    }

    player.x = saveData.spawnX || 160;
    player.y = saveData.spawnY || 360;
    player.vx = 0;
    player.vy = 0;
    player.hp = player.maxHp;
    player.gliding = false;
    player.slamming = false;
    player.dashTimer = 0;
    particles.length = 0;

    const vs = getViewSize();
    camera.x = player.x - vs.w / 2;
    camera.y = player.y - vs.h * 0.56;

    if (goMain) {
        overlay.classList.add("hidden");
        isPlaying = true;
        const actNum = getActForPosition(player.x, player.y);
        triggerActBanner(actNum, true);
    } else {
        isPlaying = false;
        overlay.classList.remove("hidden");
        playSfx("fold");
    }
}

function drawTutorialWorld(time) {
    if (!window.isTutorialLevel) return;
    const p = TUTORIAL_WORLD.portal;
    ctx.save();
    const pulse = 0.24 + Math.sin(time * 3.5) * 0.1;
    ctx.fillStyle = `rgba(245, 176, 65, ${pulse})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 68, 54, 0, Math.PI * 2);
    ctx.fill();

    // torii gate portal at the end of tutorial
    ctx.fillStyle = "#b8332a";
    ctx.fillRect(p.x - 42, p.y - 125, 13, 125);
    ctx.fillRect(p.x + 29, p.y - 125, 13, 125);
    ctx.fillStyle = "#1f1914";
    ctx.fillRect(p.x - 46, p.y - 10, 21, 10);
    ctx.fillRect(p.x + 25, p.y - 10, 21, 10);
    ctx.fillStyle = "#b8332a";
    ctx.fillRect(p.x - 56, p.y - 134, 112, 13);
    ctx.fillStyle = "#1f1914";
    ctx.fillRect(p.x - 62, p.y - 140, 124, 7);
    ctx.fillStyle = "#b8332a";
    ctx.fillRect(p.x - 48, p.y - 104, 96, 9);

    ctx.fillStyle = "#2b2118";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("ENTER REALM →", p.x, p.y - 150);
    ctx.restore();
}

function drawTutorialAndActOverlays(w, h) {
    if (window.actTitleCard) {
        const card = window.actTitleCard;
        const elapsed = performance.now() - card.startTime;
        const totalMs = card.fadeInMs + card.holdMs + card.fadeOutMs;
        if (elapsed >= totalMs) {
            window.actTitleCard = null;
        } else {
            let alpha = 1;
            if (elapsed < card.fadeInMs) {
                alpha = Math.max(0, elapsed / card.fadeInMs);
            } else if (elapsed > card.fadeInMs + card.holdMs) {
                alpha = Math.max(0, 1 - (elapsed - card.fadeInMs - card.holdMs) / card.fadeOutMs);
            }

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "rgba(22, 17, 13, 0.90)";
            ctx.fillRect(0, 0, w, h);

            const cx = w / 2, cy = h / 2;
            const lineW = Math.min(460, w * 0.62);

            ctx.fillStyle = "#b8332a";
            ctx.strokeStyle = "#f5b041";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 88);
            ctx.lineTo(cx + 16, cy - 72);
            ctx.lineTo(cx, cy - 56);
            ctx.lineTo(cx - 16, cy - 72);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "#d49b35";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - lineW / 2, cy - 36);
            ctx.lineTo(cx + lineW / 2, cy - 36);
            ctx.moveTo(cx - lineW / 2, cy + 54);
            ctx.lineTo(cx + lineW / 2, cy + 54);
            ctx.stroke();

            ctx.fillStyle = "#fdf8ee";
            ctx.font = "bold 54px Georgia, serif";
            ctx.textAlign = "center";
            ctx.fillText(card.roman, cx, cy + 16);

            ctx.fillStyle = "#f5b041";
            ctx.font = "italic 19px Georgia, serif";
            ctx.fillText(card.subtitle, cx, cy + 42);
            ctx.restore();
        }
    }

    if (window.tutPopup) {
        const pop = window.tutPopup;
        ctx.save();
        ctx.fillStyle = "rgba(22, 17, 13, 0.68)";
        ctx.fillRect(0, 0, w, h);

        const pw = Math.min(w - 40, 610);
        const maxTextW = pw - 72;
        ctx.font = "15px system-ui, sans-serif";
        const wrappedLines = [];
        for (const para of pop.lines) {
            const words = para.split(" ");
            let cur = "";
            for (const word of words) {
                const test = cur ? cur + " " + word : word;
                if (ctx.measureText(test).width <= maxTextW) {
                    cur = test;
                } else {
                    if (cur) wrappedLines.push(cur);
                    cur = word;
                }
            }
            if (cur) wrappedLines.push(cur);
        }

        const ph = Math.max(230, 158 + wrappedLines.length * 25);
        const px = w / 2 - pw / 2;
        const py = h / 2 - ph / 2;

        ctx.fillStyle = "#fdf8ee";
        ctx.strokeStyle = "#d49b35";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#b8332a";
        ctx.font = "bold 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pop.tag, w / 2, py + 32);

        ctx.fillStyle = "#1f1914";
        ctx.font = "bold 24px Georgia, serif";
        ctx.fillText(pop.title, w / 2, py + 64);

        ctx.strokeStyle = "rgba(212, 155, 53, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + 36, py + 78);
        ctx.lineTo(px + pw - 36, py + 78);
        ctx.stroke();

        ctx.fillStyle = "#3b3026";
        ctx.font = "15px system-ui, sans-serif";
        wrappedLines.forEach((line, i) => {
            ctx.fillText(line, w / 2, py + 108 + i * 25);
        });

        const bw = 220, bh = 36, bx = w / 2 - bw / 2, by = py + ph - 50;
        ctx.fillStyle = "#b8332a";
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.fillStyle = "#fffaf0";
        ctx.font = "bold 13.5px system-ui, sans-serif";
        ctx.fillText("Continue  [Space / Enter]", w / 2, by + 23);
        ctx.restore();
    }
}

window.addEventListener("keydown", function tutPopupKeyCapture(e) {
    if (!window.tutPopup) return;
    if (e.code === "Space" || e.code === "Enter" || e.code === "Escape" || e.key === " " || e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (typeof keys !== "undefined") {
            keys["Space"] = false;
            keys["Enter"] = false;
        }
        dismissTutorialPopup();
    }
}, true);
