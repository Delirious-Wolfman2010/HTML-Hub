window.isTutorialLevel = false;
window.tutLaunchMainAfter = false;
let _mainWorldBackup = null;

const TUTORIAL_WORLD = {
    platforms: [
        // Act I: Movement & Jumping
        { x: -120, y: 460, w: 560, h: 420, style: "parchment" },
        { x: 515, y: 395, w: 185, h: 28, style: "parchment" },
        { x: 775, y: 330, w: 340, h: 550, style: "parchment" },

        // Act II: Wind-Dart Glider & Updraft Chasm
        { x: 1520, y: 350, w: 460, h: 530, style: "bamboo" },

        // Act III: Gale-Dash Gap
        { x: 2330, y: 350, w: 540, h: 530, style: "parchment" },

        // Act IV: Stone-Crease Slam & Cracked Floor Chamber
        { id: "tut_crack_1", x: 2870, y: 350, w: 150, h: 28, style: "cracked" },
        { x: 3020, y: 350, w: 460, h: 530, style: "parchment" },
        { x: 2830, y: 545, w: 230, h: 340, style: "inkstone" }
    ],
    movingPlatforms: [],
    updrafts: [
        { x: 1255, y: 90, w: 135, h: 430 }
    ],
    shrines: [
        { id: 0, x: 120, y: 460 },
        { id: 1, x: 1580, y: 350 },
        { id: 2, x: 2400, y: 350 }
    ],
    scrolls: [
        { id: "glide", x: 960, y: 275, color: "#2b8a78" },
        { id: "dash", x: 1840, y: 295, color: "#d49b35" },
        { id: "slam", x: 2560, y: 295, color: "#b8332a" }
    ],
    goldSeals: [
        { id: 1, x: 2945, y: 490 }
    ],
    enemies: [
        { type: "blot", x: 2720, y: 332, minX: 2630, maxX: 2835, vx: 1.4, alive: true, flatTimer: 0 }
    ],
    npcs: [],
    monuments: [
        {
            x: 240, y: 230, w: 360, h: 155, act: "ACT I • LORE",
            title: "THE GREAT UNFOLDING",
            lines: [
                "Long ago, the Folded Realm lived in harmony.",
                "Then the Ink Shogun spilled corrupting Void-Ink,",
                "scattering 20 Gold Seals across the lands."
            ]
        },
        {
            x: 1120, y: 125, w: 375, h: 155, act: "ACT II • WIND-DART GLIDE",
            title: "SOAR ON PAPER WINGS",
            lines: [
                "Claim the Jade Scroll to unlock the Glider.",
                "Jump and HOLD [JUMP] in mid-air to float",
                "across chasms and ride rising wind currents."
            ]
        },
        {
            x: 1940, y: 135, w: 375, h: 155, act: "ACT III • GALE-DASH",
            title: "ORIGAMI WIND-FALCON",
            lines: [
                "Claim the Amber Scroll to fold into a Falcon.",
                "Press [DASH] on ground or mid-air for a burst",
                "of horizontal speed across wide gaps."
            ]
        },
        {
            x: 2940, y: 135, w: 390, h: 155, act: "ACT IV • SLAM & TORII GATE",
            title: "CRUSH INK & ENTER THE REALM",
            lines: [
                "Press [SLAM] mid-air to crush Ink Blots and",
                "shatter cracked floors for hidden Gold Seals.",
                "Step through the Sacred Torii Gate ahead!"
            ]
        }
    ],
    portal: { x: 3330, y: 350 }
};

function _swapArray(target, nextItems) {
    target.length = 0;
    for (const item of nextItems) target.push(cloneObj(item));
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
    showBanner("PROLOGUE: THE FOLDED TRAINING GROUNDS", 220);
}

function exitTutorialLevel(completed = false) {
    if (!window.isTutorialLevel) return;
    window.isTutorialLevel = false;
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
        playSfx("shrine");
        showBanner("PROLOGUE COMPLETE • WELCOME TO THE FOLDED REALM!", 240);
    } else {
        isPlaying = false;
        overlay.classList.remove("hidden");
        playSfx("fold");
    }
}

function drawTutorialWorld(time) {
    if (!window.isTutorialLevel) return;
    const fmt = act => (keybinds[act] || []).map(c => c.replace("Key", "").replace("Arrow", "").replace("ShiftLeft", "SHIFT")).join("/");
    const tokenMap = {
        "[JUMP]": "[" + fmt("jump") + "]",
        "[DASH]": "[" + fmt("dash") + "]",
        "[SLAM]": "[" + fmt("slam") + "]"
    };

    for (const m of TUTORIAL_WORLD.monuments) {
        ctx.save();
        // Wooden scroll posts
        ctx.fillStyle = "#5c4332";
        ctx.fillRect(m.x + 28, m.y + m.h - 6, 10, 95);
        ctx.fillRect(m.x + m.w - 38, m.y + m.h - 6, 10, 95);

        // Hanging parchment tapestry
        ctx.fillStyle = "rgba(253, 248, 238, 0.94)";
        ctx.strokeStyle = "#d49b35";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(m.x, m.y, m.w, m.h, 10);
        ctx.fill();
        ctx.stroke();

        // Top & bottom wooden scroll rollers
        ctx.fillStyle = "#3b2b20";
        ctx.fillRect(m.x - 8, m.y - 5, m.w + 16, 10);
        ctx.fillRect(m.x - 8, m.y + m.h - 5, m.w + 16, 10);

        ctx.fillStyle = "#b8332a";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(m.act, m.x + m.w / 2, m.y + 24);

        ctx.fillStyle = "#1f1914";
        ctx.font = "bold 15px Georgia, serif";
        ctx.fillText(m.title, m.x + m.w / 2, m.y + 45);

        ctx.fillStyle = "#3b3026";
        ctx.font = "12.5px system-ui, sans-serif";
        m.lines.forEach((ln, idx) => {
            let txt = ln;
            for (const [k, v] of Object.entries(tokenMap)) txt = txt.replace(k, v);
            ctx.fillText(txt, m.x + m.w / 2, m.y + 72 + idx * 21);
        });
        ctx.restore();
    }

    // Sacred Torii Gate at the end of the Prologue
    const p = TUTORIAL_WORLD.portal;
    ctx.save();
    const pulse = 0.25 + Math.sin(time * 3.5) * 0.1;
    ctx.fillStyle = `rgba(245, 176, 65, ${pulse})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 68, 56, 0, Math.PI * 2);
    ctx.fill();

    // Torii pillars & crossbeams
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

    ctx.fillStyle = "#fdf8ee";
    ctx.font = "bold 12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("ENTER REALM →", p.x, p.y - 150);
    ctx.restore();
}
