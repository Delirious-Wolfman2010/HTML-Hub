// sim.js - headless Node.js wrapper that runs the actual browser game inside a vm sandbox
// stubbing canvas + Web Audio took forever but gives 100% deterministic frame-exact physics
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const INKBOUND_DIR = path.resolve(__dirname, "..");
const indexHtml = fs.readFileSync(path.join(INKBOUND_DIR, "index.html"), "utf8");
const scriptFiles = [...indexHtml.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
    .map(m => m[1])
    .filter(src => !src.startsWith("replay_"));

// boots all game scripts in an isolated vm context with mocked DOM, canvas, and Web Audio
function createFullGameContext() {
    const keyListeners = [];
    const store = {};
    const noop = () => {};
    const mockCtx = new Proxy({
        canvas: { width: 1020, height: 600 },
        fillStyle: "#000",
        strokeStyle: "#000",
        lineWidth: 1,
        font: "12px sans-serif",
        textAlign: "left",
        textBaseline: "alphabetic",
        globalAlpha: 1,
        shadowColor: "transparent",
        shadowBlur: 0,
        createLinearGradient: () => ({ addColorStop: noop }),
        createRadialGradient: () => ({ addColorStop: noop }),
        createPattern: () => ({}),
        measureText: t => ({ width: String(t || "").length * 7 }),
        getImageData: () => ({ data: new Uint8ClampedArray(4) })
    }, {
        get(target, prop) {
            return prop in target ? target[prop] : noop;
        },
        set(target, prop, val) {
            target[prop] = val;
            return true;
        }
    });

    const makeEl = () => ({
        width: 1020,
        height: 600,
        textContent: "",
        innerHTML: "",
        value: "",
        style: {},
        dataset: {},
        classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
        addEventListener: noop,
        removeEventListener: noop,
        querySelectorAll: () => [],
        querySelector: () => makeEl(),
        appendChild: noop, click: noop, focus: noop, select: noop, remove: noop,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1020, height: 600 }),
        getContext: () => mockCtx
    });

    const mockAudioCtx = {
        state: "suspended",
        currentTime: 0,
        sampleRate: 44100,
        destination: {},
        resume: () => Promise.resolve(),
        createOscillator: () => ({
            type: "sine",
            frequency: { value: 440, setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop },
            connect: noop,
            start: noop,
            stop: noop
        }),
        createGain: () => ({
            gain: { value: 1, setValueAtTime: noop, exponentialRampToValueAtTime: noop, linearRampToValueAtTime: noop },
            connect: noop
        }),
        createBiquadFilter: () => ({
            type: "lowpass",
            frequency: { value: 1000, setValueAtTime: noop },
            Q: { value: 1 },
            connect: noop
        }),
        createBuffer: (ch, len, sr) => ({ getChannelData: () => new Float32Array(len || 1) }),
        createBufferSource: () => ({ buffer: null, loop: false, connect: noop, start: noop, stop: noop })
    };

    const sandbox = {
        console,
        // lock Math.random() so particle/enemy behavior never drifts between replays
        Math: Object.create(Math, { random: { value: () => 0.99 } }),
        Date: Object.assign(function(...a) { return a.length ? new Date(...a) : new Date(1700000000000 + Math.floor(sandbox.__simFrame * (1000 / 60))); }, { now: () => 1700000000000 + Math.floor(sandbox.__simFrame * (1000 / 60)), UTC: Date.UTC, parse: Date.parse }),
        performance: { now: () => Date.now() },
        Array,
        Object,
        String,
        Number,
        Boolean,
        JSON,
        Set,
        Map,
        Promise,
        Float32Array,
        Uint8ClampedArray,
        isNaN,
        parseInt,
        parseFloat,
        encodeURIComponent,
        decodeURIComponent,
        setTimeout: () => 0,
        clearTimeout: noop,
        setInterval: () => 0,
        clearInterval: noop,
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: noop,
        AudioContext: function() { return mockAudioCtx; },
        webkitAudioContext: function() { return mockAudioCtx; },
        Image: function() { return { src: "", onload: null, complete: false }; },
        navigator: { getGamepads: () => [], userAgent: "node-headless" },
        localStorage: {
            getItem: k => (k in store ? store[k] : null),
            setItem: (k, v) => { store[k] = String(v); },
            removeItem: k => { delete store[k]; }
        },
        document: {
            hidden: false,
            body: makeEl(),
            documentElement: makeEl(),
            getElementById: () => makeEl(),
            querySelector: () => makeEl(),
            querySelectorAll: () => [],
            createElement: () => makeEl(),
            addEventListener: noop
        },
        window: {
            innerWidth: 1020,
            innerHeight: 600,
            devicePixelRatio: 1,
            matchMedia: () => ({ matches: false, addEventListener: noop }),
            AudioContext: function() { return mockAudioCtx; },
            webkitAudioContext: function() { return mockAudioCtx; },
            addEventListener: (ev, fn) => { if (ev === "keydown") keyListeners.push(fn); },
            removeEventListener: noop
        }
    };
    sandbox.window.window = sandbox.window;
    sandbox.self = sandbox.window;
    sandbox.globalThis = sandbox;

    vm.createContext(sandbox);
    for (const file of scriptFiles) {
        const fullPath = path.join(INKBOUND_DIR, file);
        if (fs.existsSync(fullPath)) {
            const code = fs.readFileSync(fullPath, "utf8");
            vm.runInContext(code, sandbox, { filename: file });
        }
    }
    sandbox.__simFrame = 0;
    sandbox.__loadedFiles = scriptFiles;
    sandbox.__keyListeners = keyListeners;

    // expose fast state snapshot/restore hooks inside the sandbox for tree search
    vm.runInContext(`
        this.__API = {
            loadedFiles: __loadedFiles,
            getState() {
                return {
                    player: { ...player },
                    saveData: {
                        ...saveData,
                        achievements: [...saveData.achievements],
                        killedBy: [...saveData.killedBy],
                        seals: [...saveData.seals],
                        brokenFloors: [...saveData.brokenFloors]
                    },
                    lifetimeStats: {
                        ...lifetimeStats,
                        killedBy: [...lifetimeStats.killedBy]
                    },
                    persistentAchievements: [...persistentAchievements],
                    movingPlatforms: movingPlatforms.map(mp => ({ ...mp })),
                    platforms: platforms.map(pl => ({ broken: !!pl.broken, breakTimer: pl.breakTimer || 0 })),
                    shrines: shrines.map(sh => !!sh.lit),
                    goldSeals: goldSeals.map(gs => !!gs.collected),
                    scrolls: scrolls.map(sc => !!sc.collected),
                    enemies: enemies.map(e => ({ ...e })),
                    boss: { ...boss },
                    rematchCooldown,
                    konamiIdx,
                    __simFrame: globalThis.__simFrame,
                    showCredits,
                    isPlaying
                };
            },
            setState(s) {
                Object.assign(player, s.player);
                Object.assign(saveData, s.saveData, {
                    achievements: [...s.saveData.achievements],
                    killedBy: [...s.saveData.killedBy],
                    seals: [...s.saveData.seals],
                    brokenFloors: [...s.saveData.brokenFloors]
                });
                Object.assign(lifetimeStats, s.lifetimeStats, {
                    killedBy: [...s.lifetimeStats.killedBy]
                });
                persistentAchievements.length = 0;
                persistentAchievements.push(...s.persistentAchievements);
                for (let i = 0; i < movingPlatforms.length; i++) {
                    Object.assign(movingPlatforms[i], s.movingPlatforms[i]);
                }
                if (s.platforms) for (let i = 0; i < platforms.length; i++) { platforms[i].broken = s.platforms[i].broken; platforms[i].breakTimer = s.platforms[i].breakTimer; }
                if (s.shrines) for (let i = 0; i < shrines.length; i++) shrines[i].lit = s.shrines[i];
                if (s.goldSeals) for (let i = 0; i < goldSeals.length; i++) goldSeals[i].collected = s.goldSeals[i];
                if (s.scrolls) for (let i = 0; i < scrolls.length; i++) scrolls[i].collected = s.scrolls[i];
                enemies = s.enemies.map(e => ({ ...e }));
                boss = { ...s.boss };
                rematchCooldown = s.rematchCooldown;
                konamiIdx = s.konamiIdx || 0;
                globalThis.__simFrame = s.__simFrame || 0;
                showCredits = s.showCredits;
                isPlaying = s.isPlaying;
            },
            resetRun() {
                for (const k in keys) keys[k] = false;
                persistentAchievements.length = 0;
                Object.assign(lifetimeStats, { jumps: 0, kills: 0, shogunRespawns: 0, killedBy: [] });
                Object.assign(saveData, cloneObj(DEFAULT_SAVE));
                Object.assign(player, {
                    x: saveData.spawnX, y: saveData.spawnY, vx: 0, vy: 0, w: 30, h: 42,
                    hp: 3, maxHp: 3, invuln: 0, facing: 1, flipScale: 1, squashX: 1, squashY: 1,
                    grounded: false, coyoteTimer: 0, gliding: false, slamming: false,
                    dashTimer: 0, dashCooldown: 0, runCycle: 0, idleTimer: 0, goldenRobe: false
                });
                enemies = cloneObj(initialEnemies);
                for (const pl of platforms) { pl.broken = false; pl.breakTimer = 0; }
                for (const sh of shrines) sh.lit = false;
                for (const gs of goldSeals) gs.collected = false;
                for (const sc of scrolls) sc.collected = false;
                movingPlatforms[0].x = 7100; movingPlatforms[0].dir = 1; movingPlatforms[0].dx = 0;
                movingPlatforms[1].x = 7760; movingPlatforms[1].dir = 1; movingPlatforms[1].dx = 0;
                boss = { x: 10520, y: -255, vx: -2.2, vy: 0, hp: 5, maxHp: 5, facing: -1, hurtTimer: 0, attackTimer: 90, minX: 10120, maxX: 10760, groundY: -255, isRematch: false };
                rematchCooldown = 0;
                konamiIdx = 0;
                globalThis.__simFrame = 0;
                showCredits = false;
                isPlaying = true;
                particles.length = 0;
                flyingCranes.length = 0;
            },
            pressKey(code) {
                const ev = { code, repeat: false, preventDefault() {}, stopImmediatePropagation() {} };
                for (const fn of __keyListeners) fn(ev);
                keys[code] = false;
            },
            stepInputs(left, right, jumpJust, jumpRel, dashJust, slamJust, respawnJust) {
                if (showCredits) showCredits = false;
                isPlaying = true;
                keys["ArrowLeft"] = left;
                keys["ArrowRight"] = right;
                if (respawnJust) { respawnAtShrine(true); return; }
                if (dashJust) triggerDashAction();
                if (jumpJust) triggerJumpPress();
                if (jumpRel) triggerJumpRelease();
                if (slamJust) triggerSlamAction();
                update();
                particles.length = 0;
            },
            world: { platforms, movingPlatforms, shrines, goldSeals, scrolls, updrafts, initialEnemies }
        };
    `, sandbox);
    return sandbox.__API;
}

const SHARED_API = createFullGameContext();
const WORLD = SHARED_API.world;

class InkboundSim {
    constructor() {
        this.api = SHARED_API;
        this.reset();
    }

    reset() {
        this.api.resetRun();
        this.prevJumpHeld = false;
        this.prevDashHeld = false;
        this.prevSlamHeld = false;
        this.prevRespawnHeld = false;
        this.prevUpHeld = false;
        this.prevDownHeld = false;
        this.prevBHeld = false;
        this.prevAHeld = false;
        this.frame = 0;
        this._syncRefs();
    }

    _syncRefs() {
        const st = this.api.getState();
        this.player = st.player;
        this.saveData = st.saveData;
        this.movingPlatforms = st.movingPlatforms;
        this.enemies = st.enemies;
        this.boss = st.boss;
        this._raw = st;
    }

    cloneState() {
        this._syncRefs();
        return {
            raw: this.api.getState(),
            prevJumpHeld: this.prevJumpHeld,
            prevDashHeld: this.prevDashHeld,
            prevSlamHeld: this.prevSlamHeld,
            prevRespawnHeld: this.prevRespawnHeld,
            prevUpHeld: this.prevUpHeld,
            prevDownHeld: this.prevDownHeld,
            prevBHeld: this.prevBHeld,
            prevAHeld: this.prevAHeld,
            frame: this.frame
        };
    }

    restoreState(s) {
        this.api.setState(s.raw);
        this.prevJumpHeld = s.prevJumpHeld;
        this.prevDashHeld = s.prevDashHeld;
        this.prevSlamHeld = s.prevSlamHeld;
        this.prevRespawnHeld = s.prevRespawnHeld;
        this.prevUpHeld = s.prevUpHeld;
        this.prevDownHeld = s.prevDownHeld;
        this.prevBHeld = s.prevBHeld;
        this.prevAHeld = s.prevAHeld;
        this.frame = s.frame;
        this._syncRefs();
    }

    // 10-bit input mask: 1=Left, 2=Right, 4=Jump, 8=Dash, 16=Slam, 32=Respawn(R), 64=Up, 128=Down, 256=B, 512=A
    step(mask) {
        const left = (mask & 1) !== 0;
        const right = (mask & 2) !== 0;
        const jump = (mask & 4) !== 0;
        const dash = (mask & 8) !== 0;
        const slam = (mask & 16) !== 0;
        const respawn = (mask & 32) !== 0;
        const up = (mask & 64) !== 0;
        const down = (mask & 128) !== 0;
        const keyB = (mask & 256) !== 0;
        const keyA = (mask & 512) !== 0;

        if (this._raw) this.api.setState(this._raw);

        if (up && !this.prevUpHeld) this.api.pressKey("ArrowUp");
        if (down && !this.prevDownHeld) this.api.pressKey("ArrowDown");
        if (left && !this.prevLeftHeld) this.api.pressKey("ArrowLeft");
        if (right && !this.prevRightHeld) this.api.pressKey("ArrowRight");
        if (keyB && !this.prevBHeld) this.api.pressKey("KeyB");
        if (keyA && !this.prevAHeld) this.api.pressKey("KeyA");

        this.prevUpHeld = up;
        this.prevDownHeld = down;
        this.prevLeftHeld = left;
        this.prevRightHeld = right;
        this.prevBHeld = keyB;
        this.prevAHeld = keyA;

        const jumpJust = jump && !this.prevJumpHeld;
        const jumpRel = !jump && this.prevJumpHeld;
        const dashJust = dash && !this.prevDashHeld;
        const slamJust = slam && !this.prevSlamHeld;
        const respawnJust = respawn && !this.prevRespawnHeld;

        this.prevJumpHeld = jump;
        this.prevDashHeld = dash;
        this.prevSlamHeld = slam;
        this.prevRespawnHeld = respawn;

        this.api.stepInputs(left, right, jumpJust, jumpRel, dashJust, slamJust, respawnJust);
        this.frame++;
        this._syncRefs();
    }
}

module.exports = { InkboundSim, WORLD };
