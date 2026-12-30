// game.js - core state, save persistence, input handling, and 60fps physics/collision update loop
let currentLang = localStorage.getItem('inkbound_lang') || 'en';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
const overlay = document.getElementById('overlay');

function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }
function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
function getViewScale() {
    const w = canvas.width || window.innerWidth;
    const h = canvas.height || window.innerHeight;
    return Math.min(1, Math.max(0.44, Math.min(w / 1020, h / 600)));
}
function getViewSize() {
    const s = getViewScale();
    return { w: canvas.width / s, h: canvas.height / s, scale: s };
}

window.addEventListener('resize', resize);
resize();

function applyLanguage(lang) {
    if (!I18N[lang]) lang = 'en';
    currentLang = lang;
    localStorage.setItem('inkbound_lang', lang);
    const t = I18N[lang];
    document.getElementById('ui-subtitle').textContent = t.subtitle;
    document.getElementById('btn-play').textContent = t.play;
    document.getElementById('btn-reset').textContent = t.reset;
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
}

document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => { playSfx('fold'); applyLanguage(btn.dataset.lang); });
});

const DEFAULT_SAVE = { achievements: [], killedBy: [],  heroName: '', spawnX: 160, spawnY: 360, activeShrine: 0, canGlide: false, canSlam: false, canDash: false, tutGlided: false, tutDashed: false, tutSlammed: false, bossDefeated: false, seals: [], brokenFloors: [], jumps: 0, kills: 0, damageTaken: 0, deaths: 0, shrinesLit: 0, shogunRespawns: 0, runTimeMs: 0, runCompleted: false };
let bestTimeMs = parseInt(localStorage.getItem('inkbound_best_time') || '0', 10) || 0;
function formatSpeedrunTime(ms) {
    const totalCs = Math.floor(Math.max(0, ms) / 10);
    const cs = String(totalCs % 100).padStart(2, '0');
    const totalSec = Math.floor(totalCs / 100);
    const sec = String(totalSec % 60).padStart(2, '0');
    const min = String(Math.floor(totalSec / 60)).padStart(2, '0');
    return `${min}:${sec}.${cs}`;
}

// hydrate run save alongside separate lifetime stats so resetting a run keeps unlocked achievements
let saveData = Object.assign(cloneObj(DEFAULT_SAVE), JSON.parse(localStorage.getItem('inkbound_save') || '{}'));
let persistentAchievements = Array.from(new Set([
    ...(JSON.parse(localStorage.getItem('inkbound_achievements') || '[]') || []),
    ...(Array.isArray(saveData.achievements) ? saveData.achievements : [])
]));
saveData.achievements = [...persistentAchievements];
localStorage.setItem('inkbound_achievements', JSON.stringify(persistentAchievements));
const rawLifetime = JSON.parse(localStorage.getItem('inkbound_lifetime_stats') || '{}') || {};
let lifetimeStats = {
    jumps: Math.max(Number(rawLifetime.jumps) || 0, Number(saveData.jumps) || 0),
    kills: Math.max(Number(rawLifetime.kills) || 0, Number(saveData.kills) || 0),
    shogunRespawns: Math.max(Number(rawLifetime.shogunRespawns) || 0, Number(saveData.shogunRespawns) || 0),
    killedBy: Array.from(new Set([
        ...(Array.isArray(rawLifetime.killedBy) ? rawLifetime.killedBy : []),
        ...(Array.isArray(saveData.killedBy) ? saveData.killedBy : [])
    ]))
};
localStorage.setItem('inkbound_lifetime_stats', JSON.stringify(lifetimeStats));
if (Array.isArray(saveData.seals) && saveData.seals.length >= 20 && !saveData.runCompleted && !(saveData.runTimeMs > 0)) {
    saveData.runCompleted = true;
}
function persistSave() {
    if (window.isTutorialLevel) return;
    persistentAchievements = Array.from(new Set([
        ...persistentAchievements,
        ...(Array.isArray(saveData.achievements) ? saveData.achievements : [])
    ]));
    saveData.achievements = [...persistentAchievements];
    lifetimeStats.jumps = Math.max(lifetimeStats.jumps, Number(saveData.jumps) || 0);
    lifetimeStats.kills = Math.max(lifetimeStats.kills, Number(saveData.kills) || 0);
    lifetimeStats.shogunRespawns = Math.max(lifetimeStats.shogunRespawns, Number(saveData.shogunRespawns) || 0);
    lifetimeStats.killedBy = Array.from(new Set([
        ...lifetimeStats.killedBy,
        ...(Array.isArray(saveData.killedBy) ? saveData.killedBy : [])
    ]));
    localStorage.setItem('inkbound_achievements', JSON.stringify(persistentAchievements));
    localStorage.setItem('inkbound_lifetime_stats', JSON.stringify(lifetimeStats));
    localStorage.setItem('inkbound_save', JSON.stringify(saveData));
}
window.addEventListener('beforeunload', () => { if (isPlaying) persistSave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && isPlaying) persistSave(); });

let enemies = cloneObj(initialEnemies);
let boss = { x: 10520, y: -255, vx: -2.2, vy: 0, hp: saveData.bossDefeated ? 0 : 5, maxHp: 5, facing: -1, hurtTimer: 0, attackTimer: 90, minX: 10120, maxX: 10760, groundY: -255, isRematch: false };

const player = {
    x: saveData.spawnX, y: saveData.spawnY, vx: 0, vy: 0, w: 30, h: 42,
    hp: 3, maxHp: 3, invuln: 0, facing: 1, flipScale: 1, squashX: 1, squashY: 1,
    grounded: false, coyoteTimer: 0, gliding: false, slamming: false, dashTimer: 0, dashCooldown: 0, runCycle: 0, idleTimer: 0, goldenRobe: false
};

let particles = [], flyingCranes = [], rematchCooldown = 0, bannerText = '', bannerTimer = 0, shakeTimer = 0, shakeIntensity = 9, currentRegion = '', isPlaying = false, showCredits = false;
let camera = { x: player.x - getViewSize().w / 2, y: player.y - getViewSize().h / 2 };
const DEFAULT_KEYBINDS = {
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    jump: ['Space', 'KeyW', 'ArrowUp'],
    slam: ['KeyS', 'ArrowDown'],
    dash: ['KeyQ', 'KeyE'],
    respawn: ['KeyR'],
    music: ['KeyB']
};
let keybinds = Object.assign(cloneObj(DEFAULT_KEYBINDS), JSON.parse(localStorage.getItem('inkbound_keybinds') || '{}'));
function saveKeybinds() { localStorage.setItem('inkbound_keybinds', JSON.stringify(keybinds)); }

const DEFAULT_GP_BINDS = {
    left: [14],
    right: [15],
    jump: [0],
    slam: [2, 6],
    dash: [1, 7],
    respawn: [3],
    music: [8]
};
let gpBinds = Object.assign(cloneObj(DEFAULT_GP_BINDS), JSON.parse(localStorage.getItem('inkbound_gp_binds') || '{}'));
function saveGpBinds() { localStorage.setItem('inkbound_gp_binds', JSON.stringify(gpBinds)); }

const GP_BTN_NAMES = {
    0: 'A / Cross',
    1: 'B / Circle',
    2: 'X / Square',
    3: 'Y / Triangle',
    4: 'LB / L1',
    5: 'RB / R1',
    6: 'LT / L2',
    7: 'RT / R2',
    8: 'Select / Share',
    9: 'Start / Options',
    10: 'L3',
    11: 'R3',
    12: 'D-Pad Up',
    13: 'D-Pad Down',
    14: 'D-Pad Left',
    15: 'D-Pad Right',
    16: 'Home'
};
function formatGamepadBtn(idx) {
    return GP_BTN_NAMES[idx] || `Btn ${idx}`;
}
function isActionKey(action, code) { return (keybinds[action] || []).includes(code); }
function isActionHeld(action) { return (keybinds[action] || []).some(c => keys[c]); }

const ACHIEVEMENTS = [
    { id: 'first_fold', title: 'First Fold', desc: 'Take your very first leap into the paper world.', secret: false },
    { id: 'paper_cut', title: 'Paper Cut', desc: 'Squash your first ink blot enemy.', secret: false },
    { id: 'pest_control', title: 'Pest Control', desc: 'Flatten 5 ink creatures across the realm.', secret: false },
    { id: 'frequent_flyer', title: 'Frequent Flyer', desc: 'Unfurl the Origami Glider scroll.', secret: false },
    { id: 'heavy_metal', title: 'Heavy Metal Origami', desc: 'Master the Stone-Crease Slam scroll.', secret: false },
    { id: 'now_you_see_me', title: 'Now You See Me', desc: 'Learn the Gale-Dash technique.', secret: false },
    { id: 'no_gravity', title: 'Gravity? Never Heard of Her', desc: 'Collect all 3 ancient ability scrolls.', secret: false },
    { id: 'seal_team', title: 'Seal Team 20', desc: 'Gather all 20 Gold Seals hidden across the world.', secret: false },
    { id: 'shogun_slayer', title: 'Shogun’s Worst Nightmare', desc: 'Defeat the Ink Shogun in the Crimson Citadel.', secret: false },
    { id: 'void_tourist', title: 'Void Tourist', desc: 'Take an unplanned sightseeing trip into the abyss.', secret: false },
    { id: 'ink_exterminator', title: 'Ink Exterminator', desc: 'Flatten 25 ink creatures across the realm.', secret: false },
    { id: 'master_speedster', title: 'Origami Windrunner', desc: 'Complete a full 20-Seal run in under 60 seconds.', secret: false },
    { id: 'secret_konami', title: 'Up, Up, Down, Down...', desc: 'Enter the legendary code to don the Golden Master Robe.', secret: true },
    { id: 'secret_boat', title: 'Smooth Sailing', desc: 'Find the secret origami sailboat beyond the western cliff.', secret: true },
    { id: 'secret_crane', title: 'Statue Mode', desc: 'Stand completely still until a paper crane perches on your hood.', secret: true },
    { id: 'secret_bonsai', title: '404: Gravity Not Found', desc: 'Discover the secret bonsai pedestal high above the Citadel.', secret: true },
    { id: 'secret_sky', title: 'Sky-High Signature', desc: 'Ascend to the highest floating paper island in the Celestial Realm.', secret: true },
    { id: 'secret_all_deaths', title: 'Equal Opportunity Victim', desc: 'Get defeated by every enemy type in the realm (Blot, Spiky, Wasp, and the Ink Shogun).', secret: true },
    { id: 'secret_shogun_rematch', title: 'Glutton for Ink', desc: 'Respawn the Ink Shogun at least 3 times at the Celestial Rematch Shrine.', secret: true },
    { id: 'secret_thousand_folds', title: 'Thousand-Fold Pilgrim', desc: 'Perform 500 jumps across your folded paper journey.', secret: true }
];

const achQueue = [];
let achShowing = false;
function processAchQueue() {
    if (achShowing || achQueue.length === 0) return;
    const item = achQueue.shift();
    const el = document.getElementById('ach-toast');
    if (!el) return;
    achShowing = true;
    const ex = (typeof EXTRA_I18N !== 'undefined' && EXTRA_I18N[currentLang]) || EXTRA_I18N.en;
    const pair = (ex.ach && ex.ach[item.id]) || [item.title, item.desc];
    document.querySelector('.ach-toast-kicker').textContent = ex.achUnlocked;
    document.getElementById('ach-toast-title').textContent = pair[0];
    document.getElementById('ach-toast-desc').textContent = pair[1];
    el.classList.remove('hidden');
    setTimeout(() => {
        el.classList.add('hidden');
        setTimeout(() => { achShowing = false; processAchQueue(); }, 400);
    }, 3400);
}
function reconcileAchievementsSilently() {
    const earned = [];
    if ((lifetimeStats.jumps || 0) >= 1) earned.push("first_fold");
    if ((lifetimeStats.jumps || 0) >= 500) earned.push("secret_thousand_folds");
    if ((lifetimeStats.kills || 0) >= 1) earned.push("paper_cut");
    if ((lifetimeStats.kills || 0) >= 5) earned.push("pest_control");
    if ((lifetimeStats.kills || 0) >= 25) earned.push("ink_exterminator");
    if (saveData.canGlide) earned.push("frequent_flyer");
    if (saveData.canSlam) earned.push("heavy_metal");
    if (saveData.canDash) earned.push("now_you_see_me");
    if (saveData.canGlide && saveData.canSlam && saveData.canDash) earned.push("no_gravity");
    if (Array.isArray(saveData.seals) && saveData.seals.length >= 20) earned.push("seal_team");
    if (saveData.bossDefeated) earned.push("shogun_slayer");
    if ((lifetimeStats.shogunRespawns || 0) >= 3) earned.push("secret_shogun_rematch");
    if (bestTimeMs > 0 && bestTimeMs < 75000) earned.push("master_speedster");
    if (saveData.goldenRobe) earned.push("secret_konami");
    const kb = Array.isArray(lifetimeStats.killedBy) ? lifetimeStats.killedBy : [];
    if (["blot", "spiky", "wasp", "boss"].every(t => kb.includes(t))) earned.push("secret_all_deaths");

    let changed = false;
    for (const id of earned) {
        if (!persistentAchievements.includes(id)) {
            persistentAchievements.push(id);
            changed = true;
        }
    }
    if (changed) {
        saveData.achievements = [...persistentAchievements];
        localStorage.setItem("inkbound_achievements", JSON.stringify(persistentAchievements));
        if (!window.isTutorialLevel) {
            localStorage.setItem("inkbound_save", JSON.stringify(saveData));
        }
        if (typeof renderAchievementsUI === "function") renderAchievementsUI();
        if (typeof updateCrownBadge === "function") updateCrownBadge();
    }
}
reconcileAchievementsSilently();
document.addEventListener("visibilitychange", () => { if (!document.hidden) reconcileAchievementsSilently(); });

function unlockAchievement(id) {
    if (!saveData.achievements) saveData.achievements = [];
    if (persistentAchievements.includes(id) || saveData.achievements.includes(id)) return;
    const item = ACHIEVEMENTS.find(a => a.id === id);
    if (!item) return;
    persistentAchievements.push(id);
    saveData.achievements = [...persistentAchievements];
    persistSave();
    if (typeof renderAchievementsUI === 'function') renderAchievementsUI();
    if (typeof updateCrownBadge === 'function') updateCrownBadge();
    playSfx('seal');
    achQueue.push(item);
    processAchQueue();
}

const keys = {};
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
// konami state machine accepts either arrow keys or WASD for directions
const konamiSteps = [
    ['ArrowUp', 'KeyW'], ['ArrowUp', 'KeyW'],
    ['ArrowDown', 'KeyS'], ['ArrowDown', 'KeyS'],
    ['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD'],
    ['ArrowLeft', 'KeyA'], ['ArrowRight', 'KeyD'],
    ['KeyB'], ['KeyA']
];
let konamiIdx = 0;

function showBanner(text, duration = 200) { bannerText = text; bannerTimer = duration; }

function spawnParticles(x, y, color, count = 10, speed = 4) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2, spd = Math.random() * speed + 1;
        particles.push({
            x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 1.5,
            size: Math.random() * 6 + 3, rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 0.25, life: 35 + Math.random() * 20, color
        });
    }
}

function respawnAtShrine(isManual = false) {
    if (!isManual) { saveData.deaths = (saveData.deaths || 0) + 1; persistSave(); }
    playSfx('fold');
    player.x = saveData.spawnX; player.y = saveData.spawnY - 20;
    player.vx = 0; player.vy = 0; player.hp = player.maxHp; player.invuln = 40;
    player.gliding = false; player.slamming = false; player.dashTimer = 0;
    enemies = cloneObj(window.isTutorialLevel && typeof TUTORIAL_WORLD !== "undefined" ? TUTORIAL_WORLD.enemies : initialEnemies);
    if (!saveData.bossDefeated) boss = { x: 10520, y: -255, vx: -2.2, vy: 0, hp: 5, maxHp: 5, facing: -1, hurtTimer: 0, attackTimer: 90, minX: 10120, maxX: 10760, groundY: -255, isRematch: false };
    else if (boss.isRematch) boss.hp = 0;
    spawnParticles(player.x, player.y, '#fdf8ee', 18, 5);
}

const ALL_ENEMY_TYPES = ['blot', 'spiky', 'wasp', 'boss'];
function damagePlayer(knockDir, sourceType = null) {
    if (player.invuln > 0 || player.dashTimer > 0) return;
    player.hp--; saveData.damageTaken = (saveData.damageTaken || 0) + 1; persistSave(); player.invuln = 65; player.vy = -9; player.vx = knockDir * 7;
    player.gliding = false; player.slamming = false;
    playSfx('hurt');
    spawnParticles(player.x, player.y, '#b8332a', 14, 4);
    if (player.hp <= 0) {
        if (sourceType && ALL_ENEMY_TYPES.includes(sourceType)) {
            if (!saveData.killedBy) saveData.killedBy = [];
            let deathUpdated = false;
            if (!saveData.killedBy.includes(sourceType)) {
                saveData.killedBy.push(sourceType);
                deathUpdated = true;
            }
            if (!lifetimeStats.killedBy.includes(sourceType)) {
                lifetimeStats.killedBy.push(sourceType);
                deathUpdated = true;
            }
            if (deathUpdated) persistSave();
            if (ALL_ENEMY_TYPES.every(t => lifetimeStats.killedBy.includes(t))) {
                unlockAchievement('secret_all_deaths');
            }
        }
        respawnAtShrine();
    }
}

window.addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;

    // avoid toggling music when KeyB is pressed as the 9th step of the konami code
    const enteringKonamiB = (konamiIdx === 8 && e.code === 'KeyB');
    if (konamiSteps[konamiIdx].includes(e.code)) {
        konamiIdx++;
        if (konamiIdx === konamiSteps.length) {
            konamiIdx = 0;
            player.goldenRobe = !player.goldenRobe; unlockAchievement('secret_konami');
            saveData.secretBonus = (saveData.secretBonus || 0) + 500;
            persistSave();
            playSfx('chime');
            spawnParticles(player.x, player.y, '#f5b041', 36, 6.5);
        }
    } else {
        konamiIdx = konamiSteps[0].includes(e.code) ? 1 : 0;
    }
    if (!isPlaying) return;
    if (showCredits) {
        if (e.code === 'KeyR' || e.code === 'KeyM' || e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape' || isActionKey('respawn', e.code)) {
            showCredits = false; playSfx('shrine');
            showBanner(I18N[currentLang].regions.celestial, 240);
        }
        return;
    }
    if (e.code === 'KeyM') { isPlaying = false; overlay.classList.remove('hidden'); return; }
    if (isActionKey('respawn', e.code)) { respawnAtShrine(true); return; }
    if (isActionKey('music', e.code) && !enteringKonamiB) { toggleMusic(); return; }

    if (isActionKey('dash', e.code)) triggerDashAction();
    if (isActionKey('jump', e.code)) triggerJumpPress();
    if (isActionKey('slam', e.code)) triggerSlamAction();
});

function triggerDashAction() {
    if (!saveData.canDash || player.dashCooldown > 0 || player.slamming) return;
    player.dashTimer = 11; player.dashCooldown = 36; player.gliding = false;
    player.vy = 0; player.vx = player.facing * 16;
    player.squashX = 1.45; player.squashY = 0.68;
    playSfx('dash');
    spawnParticles(player.x, player.y, '#d49b35', 14, 4);
}

function triggerJumpPress() {
    const inCelestial = saveData.seals.length >= 20 && player.x > 10850;
    if (player.coyoteTimer > 0 || inCelestial) {
        player.vy = -14.2; player.grounded = false; player.coyoteTimer = 0; saveData.jumps = (saveData.jumps || 0) + 1; lifetimeStats.jumps = (lifetimeStats.jumps || 0) + 1; unlockAchievement('first_fold'); if (lifetimeStats.jumps >= 500) unlockAchievement('secret_thousand_folds');
        player.squashX = 0.72; player.squashY = 1.32;
        playSfx('jump');
        spawnParticles(player.x, player.y + player.h / 2, inCelestial ? '#f5b041' : '#e8dcc4', 8, 3);
    } else if (saveData.canGlide && !player.slamming && player.dashTimer <= 0 && player.vy > -2 && !player.gliding) {
        player.gliding = true; playSfx('fold');
        spawnParticles(player.x, player.y, '#ffffff', 8, 2.5);
    }
}

function triggerJumpRelease() {
    if (player.vy < -5.5) player.vy *= 0.55;
    if (player.gliding) { saveData.tutGlided = true; player.gliding = false; playSfx('fold'); }
}

function triggerSlamAction() {
    if (player.grounded || !saveData.canSlam || player.slamming) return;
    player.slamming = true; player.gliding = false; player.dashTimer = 0; player.vx = 0; player.vy = 21;
    player.squashX = 1.25; player.squashY = 0.75; playSfx('fold');
}

const virtualInput = { left: false, right: false };
const gpState = { left: false, right: false, jump: false, dash: false, slam: false, respawn: false, music: false, menu: false, prevButtons: [] };

function isGpActionHeld(action, pad) {
    const list = gpBinds[action] || [];
    return list.some(idx => !!(pad.buttons[idx] && pad.buttons[idx].pressed));
}

function pollGamepadInput() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    }
    if (!pad) {
        gpState.left = false; gpState.right = false;
        return;
    }

    // intercept gamepad button presses while the keybinds modal is waiting to rebind an action
    if (typeof listeningGamepadAction !== 'undefined' && listeningGamepadAction) {
        for (let i = 0; i < pad.buttons.length; i++) {
            const pressed = !!(pad.buttons[i] && pad.buttons[i].pressed);
            const wasPressed = !!gpState.prevButtons[i];
            if (pressed && !wasPressed) {
                gpBinds[listeningGamepadAction] = [i];
                saveGpBinds();
                listeningGamepadAction = null;
                playSfx('seal');
                if (typeof renderKeybindsUI === 'function') renderKeybindsUI();
                break;
            }
        }
        const prevButtons = gpState.prevButtons;
    gpState.prevButtons = pad.buttons.map(b => !!(b && b.pressed));

    // dismiss active tutorial popup when any gamepad button is pressed without blocking gameplay
    if (window.tutPopup && isPlaying) {
        for (let i = 0; i < pad.buttons.length; i++) {
            const pressed = !!(pad.buttons[i] && pad.buttons[i].pressed);
            if (pressed && !prevButtons[i]) {
                dismissTutorialPopup();
                break;
            }
        }
    }
        return;
    }
    const prevButtons = gpState.prevButtons;
    gpState.prevButtons = pad.buttons.map(b => !!(b && b.pressed));

    // dismiss active tutorial popup when any gamepad button is pressed without blocking gameplay
    if (window.tutPopup && isPlaying) {
        for (let i = 0; i < pad.buttons.length; i++) {
            const pressed = !!(pad.buttons[i] && pad.buttons[i].pressed);
            if (pressed && !prevButtons[i]) {
                dismissTutorialPopup();
                break;
            }
        }
    }

    const axX = pad.axes[0] || 0;
    const axY = pad.axes[1] || 0;
    const btn = idx => !!(pad.buttons[idx] && pad.buttons[idx].pressed);

    const menuNow = btn(9);
    if (menuNow && !gpState.menu) {
        if (showCredits) {
            showCredits = false; playSfx('shrine');
            showBanner(I18N[currentLang].regions.celestial, 240);
        } else if (isPlaying) {
            isPlaying = false; overlay.classList.remove('hidden');
        }
    }
    gpState.menu = menuNow;

    const jumpNow = isGpActionHeld('jump', pad);
    if (jumpNow && !gpState.jump) {
        if (showCredits) {
            showCredits = false; playSfx('shrine');
            showBanner(I18N[currentLang].regions.celestial, 240);
        } else if (isPlaying) {
            triggerJumpPress();
        }
    } else if (!jumpNow && gpState.jump && isPlaying) {
        triggerJumpRelease();
    }
    gpState.jump = jumpNow;

    if (!isPlaying || showCredits) return;

    gpState.left = axX < -0.28 || isGpActionHeld('left', pad);
    gpState.right = axX > 0.28 || isGpActionHeld('right', pad);

    const dashNow = isGpActionHeld('dash', pad);
    if (dashNow && !gpState.dash) triggerDashAction();
    gpState.dash = dashNow;

    const slamNow = isGpActionHeld('slam', pad) || (axY > 0.65 && !player.grounded);
    if (slamNow && !gpState.slam) triggerSlamAction();
    gpState.slam = slamNow;

    const respawnNow = isGpActionHeld('respawn', pad);
    if (respawnNow && !gpState.respawn) respawnAtShrine(true);
    gpState.respawn = respawnNow;

    const musicNow = isGpActionHeld('music', pad);
    if (musicNow && !gpState.music) toggleMusic();
    gpState.music = musicNow;
}

window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (isActionKey('jump', e.code)) triggerJumpRelease();
});

function rectIntersect(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

function update() {
    pollGamepadInput();
    if (!isPlaying) return;
    if (showCredits) {
        if (Math.random() < 0.35) {
            spawnParticles(player.x + (Math.random() - 0.5) * 600, player.y - 260, Math.random() < 0.5 ? '#f5b041' : '#b8332a', 3, 4);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.08; pt.rot += pt.vRot; pt.life--;
            if (pt.life <= 0) particles.splice(i, 1);
        }
        return;
    }

    if (player.invuln > 0) player.invuln--;
    if (player.dashCooldown > 0) player.dashCooldown--;

    for (const mp of movingPlatforms) {
        const oldX = mp.x; mp.x += mp.speed * mp.dir;
        if (mp.x >= mp.endX) { mp.x = mp.endX; mp.dir = -1; }
        if (mp.x <= mp.startX) { mp.x = mp.startX; mp.dir = 1; }
        mp.dx = mp.x - oldX;
    }

    if (!saveData.runCompleted && !window.isTutorialLevel) {
        saveData.runTimeMs = (saveData.runTimeMs || 0) + (1000 / 60);
        window._runSaveFrames = (window._runSaveFrames || 0) + 1;
        if (window._runSaveFrames >= 60) {
            window._runSaveFrames = 0;
            persistSave();
        }
    }
    const moveLeft = isActionHeld('left') || virtualInput.left || gpState.left;
    const moveRight = isActionHeld('right') || virtualInput.right || gpState.right;

    if (player.dashTimer > 0) { saveData.tutDashed = true;
        player.dashTimer--; player.vx = player.facing * 15.5; player.vy = 0;
        if (Math.random() < 0.6) spawnParticles(player.x, player.y, '#fffaf0', 1, 2);
    } else if (!player.slamming) {
        const accel = player.gliding ? 0.48 : 0.88;
        const maxSpd = player.gliding ? 7.0 : 5.8;
        if (moveLeft) {
            player.vx = Math.max(player.vx - accel, -maxSpd);
            if (player.facing !== -1) { player.facing = -1; playSfx('fold'); }
        } else if (moveRight) {
            player.vx = Math.min(player.vx + accel, maxSpd);
            if (player.facing !== 1) { player.facing = 1; playSfx('fold'); }
        } else player.vx *= player.grounded ? 0.78 : 0.92;
    }

    player.flipScale += (player.facing - player.flipScale) * 0.28;
    player.squashX += (1 - player.squashX) * 0.18;
    player.squashY += (1 - player.squashY) * 0.18;

    if (player.dashTimer <= 0) {
        if (player.gliding) {
            player.vy = Math.min(player.vy + 0.18, 1.7);
            for (const u of updrafts) {
                if (player.x > u.x && player.x < u.x + u.w && player.y > u.y && player.y < u.y + u.h) player.vy = -8.2;
            }
        } else player.vy = Math.min(player.vy + 0.62, 22);
    }

    // horizontal then vertical AABB collision resolution against static + moving platforms
    const unlockedCelestial = saveData.seals.length >= 20;
    const allPlatforms = [...platforms.filter(p => !p.celestial || unlockedCelestial), ...movingPlatforms];
    player.x += player.vx;
    for (const p of allPlatforms) {
        if (p.id && saveData.brokenFloors.includes(p.id)) continue;
        if (rectIntersect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, p.x, p.y, p.w, p.h)) {
            if (player.vx > 0) player.x = p.x - player.w / 2;
            else if (player.vx < 0) player.x = p.x + p.w + player.w / 2;
            player.vx = 0; player.dashTimer = 0;
        }
    }

    const wasGrounded = player.grounded;
    player.grounded = false;
    player.y += player.vy;

    for (const p of allPlatforms) {
        if (p.id && saveData.brokenFloors.includes(p.id)) continue;
        if (rectIntersect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, p.x, p.y, p.w, p.h)) {
            if (player.vy > 0) {
                if (player.slamming && p.style === 'cracked') {
                    saveData.brokenFloors.push(p.id); persistSave(); playSfx('slam'); shakeTimer = 10; shakeIntensity = 9;
                    spawnParticles(p.x + p.w / 2, p.y + 10, '#2b2623', 28, 7); continue;
                }
                player.y = p.y - player.h / 2;
                if (p.dx) player.x += p.dx;
                if (!wasGrounded) {
                    player.squashX = player.slamming ? 1.45 : 1.25;
                    player.squashY = player.slamming ? 0.6 : 0.78;
                    if (player.slamming) { saveData.tutSlammed = true; playSfx('slam'); shakeTimer = 10; shakeIntensity = 9; } else { shakeTimer = 3; shakeIntensity = 2; }
                    spawnParticles(player.x, p.y, '#dfd2b8', player.slamming ? 16 : 6, 3.5);
                }
                player.vy = 0; player.grounded = true; player.gliding = false; player.slamming = false;
            } else if (player.vy < 0) {
                player.y = p.y + p.h + player.h / 2; player.vy = 0;
            }
        }
    }

    if (unlockedCelestial && player.vy >= 0) {
        const iy = -7800 + Math.sin(Date.now() * 0.004 * 1.4) * 6;
        if (rectIntersect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, 11050, iy, 2000, 32)) {
            player.y = iy - player.h / 2;
            unlockAchievement('secret_sky');
            if (!wasGrounded) {
                player.squashX = 1.22; player.squashY = 0.8;
                playSfx('chime');
                spawnParticles(player.x, iy, '#f5b041', 14, 3.5);
            }
            player.vy = 0; player.grounded = true; player.gliding = false; player.slamming = false;
        }
    }

    if (player.vy >= 0) {
        // far-left paper boat secret (x: -760 to -520, y: 520)
        if (rectIntersect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, -760, 520, 240, 28)) {
            player.y = 520 - player.h / 2;
            unlockAchievement('secret_boat'); if (!wasGrounded) { playSfx('chime'); spawnParticles(player.x, 520, '#fffaf0', 12, 3); }
            player.vy = 0; player.grounded = true; player.gliding = false; player.slamming = false;
        }
        // high Crimson Citadel bonsai alcove (x: 9030 to 9270, y: -820)
        if (rectIntersect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, 9030, -820, 240, 26)) {
            player.y = -820 - player.h / 2;
            unlockAchievement('secret_bonsai'); if (!wasGrounded) { playSfx('chime'); spawnParticles(player.x, -820, '#f5b041', 12, 3); }
            player.vy = 0; player.grounded = true; player.gliding = false; player.slamming = false;
        }
    }

    // 8 seconds (480 frames) motionless unlocks Statue Mode; moving afterwards launches the perched crane
    if (player.grounded && Math.abs(player.vx) < 0.15 && !player.slamming && !player.gliding) {
        player.idleTimer = (player.idleTimer || 0) + 1;
        if (player.idleTimer === 480) {
            unlockAchievement('secret_crane');
            playSfx('chime');
            spawnParticles(player.x, player.y - 30, '#f5b041', 14, 3);
        }
    } else {
        if ((player.idleTimer || 0) >= 480) {
            const dir = player.facing || 1;
            flyingCranes.push({
                x: player.x,
                y: player.y - 31,
                vx: dir * 2.4 + (Math.random() - 0.5) * 0.8,
                vy: -3.1,
                dir,
                age: 0,
                maxAge: 150
            });
            playSfx('fold');
            spawnParticles(player.x, player.y - 32, '#ff7b59', 8, 2.5);
        }
        player.idleTimer = 0;
    }

    for (let i = flyingCranes.length - 1; i >= 0; i--) {
        const fc = flyingCranes[i];
        fc.age++;
        fc.x += fc.vx;
        fc.y += fc.vy + Math.sin(fc.age * 0.18) * 0.65;
        fc.vy *= 0.992;
        if (fc.age >= fc.maxAge) flyingCranes.splice(i, 1);
    }

    if (player.grounded) {
        player.coyoteTimer = 8;
        if (Math.abs(player.vx) > 0.6) {
            player.runCycle += 0.25;
            if (Math.random() < 0.25) spawnParticles(player.x, player.y + player.h / 2, '#e6d8be', 1, 1.5);
        } else player.runCycle = 0;
    } else player.coyoteTimer = Math.max(0, player.coyoteTimer - 1);

    for (const en of enemies) {
        if (!en.alive) { if (en.flatTimer > 0) en.flatTimer--; continue; }
        en.x += en.vx;
        if (en.x <= en.minX || en.x >= en.maxX) en.vx *= -1;
        if (Math.hypot(player.x - en.x, player.y - en.y) < 32) {
            if (en.type !== 'spiky' && player.vy > 0 && player.y < en.y - 8) {
                en.alive = false; en.flatTimer = 45; saveData.kills = (saveData.kills || 0) + 1; lifetimeStats.kills = (lifetimeStats.kills || 0) + 1; unlockAchievement('paper_cut'); if (lifetimeStats.kills >= 5) unlockAchievement('pest_control'); if (lifetimeStats.kills >= 25) unlockAchievement('ink_exterminator'); persistSave(); player.vy = -12.5;
                player.slamming = false; player.gliding = false;
                player.squashX = 0.75; player.squashY = 1.3; playSfx('stomp');
                spawnParticles(en.x, en.y, '#1f1914', 18, 5);
            } else damagePlayer(player.x < en.x ? -1 : 1, en.type);
        }
    }

    if (rematchCooldown > 0) rematchCooldown--;
    if (unlockedCelestial && boss.hp <= 0 && rematchCooldown <= 0) {
        if (Math.hypot(player.x - 12520, player.y - (-205)) < 46) {
            spawnParticles(12520, -225, '#b8332a', 28, 6);
            // teleport back to the Crimson Citadel arena and respawn the Ink Shogun at his throne
            player.x = 10160; player.y = -280;
            player.vx = 0; player.vy = 0; player.facing = 1;
            player.hp = player.maxHp; player.invuln = 45;
            player.gliding = false; player.slamming = false; player.dashTimer = 0;
            camera.x = player.x - canvas.width / 2;
            camera.y = player.y - canvas.height / 2;
            boss = {
                x: 10520, y: -255, vx: -2.2, vy: 0, hp: 5, maxHp: 5,
                facing: -1, hurtTimer: 30, attackTimer: 90,
                minX: 10120, maxX: 10760, groundY: -255, isRematch: true
            };
            saveData.shogunRespawns = (saveData.shogunRespawns || 0) + 1;
            lifetimeStats.shogunRespawns = (lifetimeStats.shogunRespawns || 0) + 1;
            persistSave();
            if (lifetimeStats.shogunRespawns >= 3) unlockAchievement('secret_shogun_rematch');
            playSfx('shrine');
            shakeTimer = 14; shakeIntensity = 10;
            spawnParticles(player.x, player.y, '#fdf8ee', 26, 6);
            spawnParticles(10520, -255, '#b8332a', 36, 7);
            showBanner((I18N[currentLang] || I18N.en).bossName + ' — REMATCH!', 180);
        }
    }

    const inBossRange = (player.x > 9850 && player.x < 10900);
    if (boss.hp > 0 && inBossRange) {
        const bMinX = boss.minX || 10120;
        const bMaxX = boss.maxX || 10760;
        const bGroundY = boss.groundY !== undefined ? boss.groundY : -255;
        if (boss.hurtTimer > 0) boss.hurtTimer--;
        boss.x += boss.vx;
        if (boss.x < bMinX) { boss.x = bMinX; boss.vx = Math.abs(boss.vx); }
        if (boss.x > bMaxX) { boss.x = bMaxX; boss.vx = -Math.abs(boss.vx); }
        boss.facing = boss.vx >= 0 ? 1 : -1;

        boss.attackTimer--;
        if (boss.attackTimer <= 0) {
            boss.attackTimer = 110; boss.vy = -11;
            boss.vx = (player.x < boss.x ? -1 : 1) * (3.2 + (5 - boss.hp) * 0.45);
            playSfx('slam'); shakeTimer = 10; shakeIntensity = 9;
        }
        boss.vy += 0.55; boss.y += boss.vy;
        if (boss.y >= bGroundY) { boss.y = bGroundY; boss.vy = 0; }

        if (Math.hypot(player.x - boss.x, player.y - boss.y) < 54) {
            if (player.vy > 0 && player.y < boss.y - 20 && boss.hurtTimer <= 0) {
                boss.hp--; boss.hurtTimer = 45; player.vy = -14;
                player.slamming = false; player.gliding = false;
                playSfx('stomp');
                spawnParticles(boss.x, boss.y - 30, '#f5b041', 24, 6);
                if (boss.hp <= 0) {
                    if (boss.isRematch) rematchCooldown = 180;
                    saveData.bossDefeated = true; unlockAchievement('shogun_slayer'); persistSave(); playSfx('shrine');
                    spawnParticles(boss.x, boss.y, '#b8332a', 45, 8);
                    showBanner(I18N[currentLang].bossDefeated, 260);
                }
            } else if (boss.hurtTimer <= 0) damagePlayer(player.x < boss.x ? -1 : 1, 'boss');
        }
    }

    if (window.isTutorialLevel && typeof TUTORIAL_WORLD !== 'undefined' && Math.hypot(player.x - TUTORIAL_WORLD.portal.x, player.y - (TUTORIAL_WORLD.portal.y - 45)) < 58) { exitTutorialLevel(true); return; }
    if (player.y > 1320) { if (!window.isTutorialLevel) unlockAchievement('void_tourist'); respawnAtShrine(); }

    let newRegion = 'meadows';
    if (player.x >= 10880) newRegion = 'celestial';
    else if (player.x >= 8350) newRegion = 'citadel';
    else if (player.x >= 6350 && player.y < 220) newRegion = 'cloud';
    else if (player.x >= 4450) newRegion = 'inkwell';
    else if (player.x >= 2050) newRegion = 'bamboo';
    if (newRegion !== currentRegion) {
        currentRegion = newRegion;
        if (newRegion === "inkwell") triggerActBanner(2);
        else if (newRegion === "cloud") triggerActBanner(3);
        else if (newRegion === "citadel") triggerActBanner(4);
        else showBanner(I18N[currentLang].regions[newRegion], 180);
    }

    for (const s of shrines) {
        if (Math.hypot(player.x - s.x, player.y - (s.y - 30)) < 48 && saveData.activeShrine !== s.id) {
            saveData.activeShrine = s.id; saveData.shrinesLit = (saveData.shrinesLit || 0) + 1; saveData.spawnX = s.x; saveData.spawnY = s.y - 30;
            player.hp = player.maxHp; persistSave(); playSfx('shrine');
            spawnParticles(s.x, s.y - 35, '#f2b705', 22, 5);
            showBanner(I18N[currentLang].saved, 140);
        }
    }

    for (const sc of scrolls) {
        if (Math.hypot(player.x - sc.x, player.y - sc.y) < 42) {
            if (sc.id === 'glide' && !saveData.canGlide) {
                saveData.canGlide = true; if (!window.isTutorialLevel) unlockAchievement('frequent_flyer'); persistSave(); playSfx('shrine');
                spawnParticles(sc.x, sc.y, '#2b8a78', 25, 5);
                if (window.isTutorialLevel) {
                    const jk = (keybinds.jump || ["Space"])[0].replace("Key", "").replace("Arrow", "");
                    showTutorialPopup("ABILITY UNLOCKED • 1 OF 3", "Wind-Dart Glider", ["Jump into the air with [" + jk + "], then HOLD [" + jk + "] to open your paper wings.", "Glide slowly across wide chasms and catch rising wind currents", "to soar high above obstacles!"]);
                } else showBanner(I18N[currentLang].abilities.glide, 280);
            } else if (sc.id === 'slam' && !saveData.canSlam) {
                saveData.canSlam = true; if (!window.isTutorialLevel) unlockAchievement('heavy_metal'); persistSave(); playSfx('shrine');
                spawnParticles(sc.x, sc.y, '#b8332a', 25, 5);
                if (window.isTutorialLevel) {
                    const sk = (keybinds.slam || ["KeyS"])[0].replace("Key", "").replace("Arrow", "");
                    showTutorialPopup("ABILITY UNLOCKED • 3 OF 3", "Stone-Crease Slam", ["While airborne, press [" + sk + "] to drop straight down like folded stone.", "Slamming crushes Ink Blots on impact and shatters cracked", "parchment floors to uncover hidden Gold Seals!"]);
                } else showBanner(I18N[currentLang].abilities.slam, 280);
            } else if (sc.id === 'dash' && !saveData.canDash) {
                saveData.canDash = true; if (!window.isTutorialLevel) unlockAchievement('now_you_see_me'); persistSave(); playSfx('shrine');
                spawnParticles(sc.x, sc.y, '#d49b35', 25, 5);
                if (window.isTutorialLevel) {
                    const dk = (keybinds.dash || ["KeyQ"])[0].replace("Key", "").replace("ShiftLeft", "SHIFT");
                    showTutorialPopup("ABILITY UNLOCKED • 2 OF 3", "Gale-Dash (Wind-Falcon)", ["Press [" + dk + "] on the ground or in mid-air to fold into a Wind-Falcon.", "You will burst forward horizontally with brief speed—", "combine Jump + Glide + Dash to cross huge gaps!"]);
                } else showBanner(I18N[currentLang].abilities.dash, 280);
            }
            if (saveData.canGlide && saveData.canSlam && saveData.canDash) {
                unlockAchievement('no_gravity');
            }
        }
    }

    for (const seal of goldSeals) {
        if (seal.id === 20 && boss.hp > 0) continue;
        if (!saveData.seals.includes(seal.id) && Math.hypot(player.x - seal.x, player.y - seal.y) < 38) {
            saveData.seals.push(seal.id); persistSave(); playSfx('seal');
            spawnParticles(seal.x, seal.y, '#f5b041', 26, 5.5);
            if (window.isTutorialLevel) { showBanner("PRACTICE SEAL COLLECTED! STEP INTO THE TORII GATE →", 180); } else if (saveData.seals.length === 20) {
                unlockAchievement('seal_team');
                if (!saveData.runCompleted) {
                    saveData.runCompleted = true;
                    const finalMs = Math.round(saveData.runTimeMs || 0);
                    if (finalMs > 0 && finalMs < 75000) unlockAchievement('master_speedster');
                    if (finalMs > 0 && (bestTimeMs === 0 || finalMs < bestTimeMs)) {
                        bestTimeMs = finalMs;
                        localStorage.setItem('inkbound_best_time', String(bestTimeMs));
                        if (typeof renderAchievementsUI === 'function') renderAchievementsUI();
                        showBanner(`NEW BEST TIME: ${formatSpeedrunTime(bestTimeMs)}!`, 260);
                    }
                    persistSave();
                }
                playSfx('shrine');
                showCredits = true;
            }
        }
    }

    for (const npc of npcs) {
        const near = Math.hypot(player.x - npc.x, player.y - (npc.y - 25)) < 155;
        if (near && !npc.talked) { npc.talked = true; playSfx('npc'); }
        else if (!near) npc.talked = false;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.12; pt.rot += pt.vRot; pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }
    if (bannerTimer > 0) bannerTimer--;

    const vs = getViewSize();
    camera.x += (player.x - vs.w / 2 - camera.x) * 0.1;
    camera.y += (player.y - vs.h * 0.56 - camera.y) * 0.1;
}

function calculateFinalScore() {
    const sealsPts = (saveData.seals ? saveData.seals.length : 0) * 250;
    const killsPts = (saveData.kills || 0) * 120;
    const bossPts = saveData.bossDefeated ? 1000 : 0;
    const scrollsPts = ((saveData.canGlide ? 1 : 0) + (saveData.canSlam ? 1 : 0) + (saveData.canDash ? 1 : 0)) * 150;
    const shrinesPts = (saveData.shrinesLit || 0) * 75;
    const jumpPts = (saveData.jumps || 0) * 1;
    const dmgPenalty = (saveData.damageTaken || 0) * 60;
    const deathPenalty = (saveData.deaths || 0) * 150;
    return Math.max(0, sealsPts + killsPts + bossPts + scrollsPts + shrinesPts + jumpPts + (saveData.secretBonus || 0) - dmgPenalty - deathPenalty);
}

function syncSaveAchievements() {
    if (!saveData) return;
    if (saveData.canGlide) unlockAchievement('frequent_flyer');
    if (saveData.canSlam) unlockAchievement('heavy_metal');
    if (saveData.canDash) unlockAchievement('now_you_see_me');
    if (saveData.canGlide && saveData.canSlam && saveData.canDash) unlockAchievement('no_gravity');
    if (Array.isArray(saveData.seals) && saveData.seals.length >= 20) unlockAchievement('seal_team');
    if (saveData.bossDefeated) unlockAchievement('shogun_slayer');
    if (lifetimeStats.jumps >= 500) unlockAchievement('secret_thousand_folds');
    if (lifetimeStats.kills >= 5) unlockAchievement('pest_control');
    if (lifetimeStats.kills >= 25) unlockAchievement('ink_exterminator');
    if (lifetimeStats.shogunRespawns >= 3) unlockAchievement('secret_shogun_rematch');
    if (ALL_ENEMY_TYPES.every(t => lifetimeStats.killedBy.includes(t))) unlockAchievement('secret_all_deaths');
}
setTimeout(syncSaveAchievements, 250);

canvas.addEventListener('pointerdown', () => {
    if (isPlaying && showCredits) {
        showCredits = false; playSfx('shrine');
        showBanner(I18N[currentLang].regions.celestial, 240);
    }
});

// capture-phase handler lets any confirmation key dismiss the victory scroll before triggering respawn/menu
function dismissVictoryCredits() {
    if (!showCredits) return false;
    showCredits = false;
    playSfx('shrine');
    const regName = (I18N[currentLang] && I18N[currentLang].regions && I18N[currentLang].regions.celestial) || 'Celestial Paper Realm';
    showBanner(regName, 240);
    return true;
}

window.addEventListener('keydown', e => {
    if (!isPlaying || !showCredits) return;
    if (e.code === 'KeyR' || e.code === 'KeyM' || e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape' || isActionKey('respawn', e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        dismissVictoryCredits();
    }
}, true);
