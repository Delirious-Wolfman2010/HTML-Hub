const fs = require("fs");
const vm = require("vm");
const { InkboundSim, WORLD, planSegment, mutateActions } = require("./planner_core");

const OUT_FILE = __dirname + "/../replay_100%.js";
const ANY_FILE = __dirname + "/../replay_any.js";

// True 100%: ALL 20/20 Achievements + 15/15 Seals + 3/3 Scrolls + 9/9 Shrines + 25/25 Kills + All Secrets
function is100Complete(sim) {
    const sd = sim.saveData;
    return (
        sd.seals.length === 15 &&
        sd.bossDefeated &&
        sd.shrinesLit >= 9 &&
        sd.kills >= 25 &&
        sd.achievements.length >= 20
    );
}

function build100Goals() {
    const seal = id => WORLD.goldSeals.find(s => s.id === id);
    const scroll = id => WORLD.scrolls.find(s => s.id === id);
    const shrine = id => WORLD.shrines.find(s => s.id === id);
    const crack = id => WORLD.platforms.find(p => p.id === id);
    const c1 = crack("crack1"), c2 = crack("crack2");

    return [
        // Phase 1 already replayed from replay_any.js (2,033f / 33.883s)!
        { name: "Konami Code", check: s => s.saveData.achievements.includes("secret_konami"), tx: 10390, ty: -306, scripted: "konami", budget: 5 },

        // Phase 2: Defeat Shogun + Celestial Realm Secrets & Rematch x3
        { name: "Defeat Ink Shogun", check: s => s.saveData.bossDefeated, tx: 10520, ty: -255, bossFight: true, budget: 4000 },
        { name: "Celestial Sky Left", check: s => s.player.x > 11850 && s.player.y < -490, tx: 11920, ty: -520, budget: 4000 },
        { name: "Celestial Shrine 9", check: s => s.saveData.activeShrine === 9, tx: shrine(9).x, ty: shrine(9).y - 30, budget: 4000 },
        { name: "Shogun Rematch x3", check: s => s.saveData.achievements.includes("secret_shogun_rematch"), tx: shrine(9).x, ty: shrine(9).y - 30, scripted: "rematch3", budget: 90 },
        { name: "Secret Sky (-7800)", check: s => s.saveData.achievements.includes("secret_sky") && s.player.grounded && s.player.y < -7790, tx: 11920, ty: -7850, scripted: "celestialFly", budget: 1800 },
        { name: "Thousand Folds (500j)", check: s => s.saveData.achievements.includes("secret_thousand_folds"), tx: 12050, ty: -7825, scripted: "jumpFarm", budget: 2200 },
        { name: "Secret Bonsai", check: s => s.saveData.achievements.includes("secret_bonsai"), tx: 9150, ty: -845, scripted: "skyGlide", budget: 2000 },

        // Phase 3: Equal Opportunity Victim (4 death types) + 25/25 Kills + Secret Boat + Abyss + Crane
        { name: "Death 1: Shogun", check: s => s.saveData.killedBy.includes("boss"), tx: 10520, ty: -255, scripted: "dieShogun", allowDeath: true, budget: 1400 },
        { name: "Light All Shrines (8..1)", check: s => s.saveData.shrinesLit >= 9, tx: 1750, ty: 410, scripted: "lightAllShrines", budget: 3500 },
        { name: "Return Step Shrine 6", check: s => s.player.grounded && s.player.x > 7920 && s.player.x < 8230 && s.player.y < -115, tx: 8050, ty: -141, budget: 4000 },
        { name: "Return Peak 7660", check: s => s.player.grounded && s.player.x > 7520 && s.player.x < 7790 && s.player.y < -35, tx: 7600, ty: -61, budget: 4000 },
        { name: "Return Cloud Peak", check: s => s.player.grounded && s.player.x > 7160 && s.player.x < 7370 && s.player.y < 10, tx: 7240, ty: -11, budget: 4000 },
        { name: "Return Step Shrine 5", check: s => s.player.x < 6500 && s.player.y < 330, tx: 6420, ty: 270, budget: 4000 },
        { name: "Return Step Shrine 3", check: s => s.player.x < 4350 && s.player.y < 430, tx: 4280, ty: 390, budget: 4000 },
        { name: "Return Bamboo 3840", check: s => s.player.grounded && s.player.x > 3685 && s.player.x < 3995 && s.player.y < 320, tx: 3740, ty: 299, budget: 4000 },
        { name: "Return Bamboo Shrine 2", check: s => s.player.x < 3100 && s.player.y < 220, tx: 2940, ty: 185, budget: 4000 },
        { name: "Return Bamboo 2380", check: s => s.player.grounded && s.player.x > 2185 && s.player.x < 2555 && s.player.y < 360, tx: 2350, ty: 339, budget: 4000 },
        { name: "Reach Shrine 1", check: s => s.saveData.activeShrine === 1, tx: 1750, ty: 410, budget: 4000 },
        { name: "25 Kills + Death: Blot", check: s => s.saveData.kills >= 25 && s.saveData.killedBy.includes("blot"), tx: 1750, ty: 410, scripted: "farmBlotAndDie", allowDeath: true, budget: 40000 },
        { name: "Spiky Waypoint 1", check: s => s.player.x > 2520 && s.player.y < 300, tx: 2590, ty: 240, budget: 4000 },
        { name: "Spiky Waypoint 2", check: s => s.player.x > 3280 && s.player.y < 220, tx: 3325, ty: 110, budget: 4000 },
        { name: "Spiky Bamboo 3840", check: s => s.player.grounded && s.player.x > 3685 && s.player.x < 3995 && s.player.y < 320, tx: 3880, ty: 299, budget: 4000 },
        { name: "Spiky Waypoint 3", check: s => s.player.x > 4200 && s.player.y < 430, tx: 4280, ty: 390, budget: 4000 },
        { name: "Death 3: Spiky", check: s => s.saveData.killedBy.includes("spiky"), tx: 4750, ty: 402, scripted: "dieSpiky", allowDeath: true, budget: 650 },
        { name: "Drop Spiky WP1", check: s => s.player.x > 2520 && s.player.y < 300, tx: 2590, ty: 240, budget: 4000 },
        { name: "Drop Spiky WP2", check: s => s.player.x > 3280 && s.player.y < 220, tx: 3325, ty: 110, budget: 4000 },
        { name: "Drop Spiky Bamboo 3840", check: s => s.player.grounded && s.player.x > 3685 && s.player.x < 3995 && s.player.y < 320, tx: 3880, ty: 299, budget: 4000 },
        { name: "Drop Spiky WP3", check: s => s.player.x > 4200 && s.player.y < 430, tx: 4280, ty: 390, budget: 4000 },
        { name: "Reach Spiky 4750", check: s => s.player.grounded && s.player.x > 4520 && s.player.x < 4980 && s.player.y < 430, tx: 4700, ty: 399, budget: 4000 },
        { name: "Drop to 1HP (Spiky)", check: s => s.player.hp === 1 && s.player.x > 4500, scripted: "dropTo1HP", budget: 900 },
        { name: "Wasp Waypoint 2", check: s => s.player.x > 4200 && s.player.y < 430, tx: 4280, ty: 390, budget: 4000 },
        { name: "Wasp Inkwell Edge", check: s => s.player.grounded && s.player.x > 5650 && s.player.x < 5775 && s.player.y < 410, tx: 5730, ty: 399, budget: 4000 },
        { name: "Wasp Waypoint 3", check: s => s.player.x > 5885 && s.player.y < 355, tx: 5980, ty: 339, budget: 4000 },
        { name: "Wasp Step Shrine 5", check: s => s.saveData.activeShrine === 5, tx: 6420, ty: 270, budget: 4000 },
        { name: "Wasp Step Bamboo 1", check: s => s.player.grounded && s.player.y < 155 && s.player.x > 6485 && s.player.x < 6655, tx: 6570, ty: 145, budget: 4000 },
        { name: "Wasp Platform 6760", check: s => s.player.grounded && s.player.x > 6765 && s.player.x < 7015 && s.player.y < 60 && s.saveData.kills === 25, tx: 6900, ty: 39, budget: 4000 },
        { name: "Death 4: Wasp (All 4)", check: s => s.saveData.achievements.includes("secret_all_deaths"), tx: 6920, ty: -10, scripted: "dieWasp", allowDeath: true, budget: 1200 },
        { name: "Boat Step Shrine 3", check: s => s.player.x < 4350 && s.player.y < 430, tx: 4280, ty: 390, budget: 4000 },
        { name: "Boat Bamboo 3840", check: s => s.player.grounded && s.player.x > 3685 && s.player.x < 3995 && s.player.y < 320, tx: 3740, ty: 299, budget: 4000 },
        { name: "Boat Bamboo Shrine 2", check: s => s.player.x < 3100 && s.player.y < 220, tx: 2940, ty: 185, budget: 4000 },
        { name: "Boat Bamboo 2380", check: s => s.player.grounded && s.player.x > 2185 && s.player.x < 2555 && s.player.y < 360, tx: 2350, ty: 339, budget: 4000 },
        { name: "Boat Step Shrine 1", check: s => s.player.x < 1820 && s.player.y < 430, tx: 1750, ty: 410, budget: 4000 },
        { name: "Boat Step 1150", check: s => s.player.grounded && s.player.x > 1060 && s.player.x < 1260 && s.player.y < 320, tx: 1150, ty: 300, budget: 4000 },
        { name: "Boat Step 550", check: s => s.player.grounded && s.player.x > 430 && s.player.x < 650 && s.player.y < 460, tx: 550, ty: 430, budget: 12000 },
        { name: "Boat Step Shrine 0", check: s => s.player.grounded && s.player.x < 260 && s.player.y < 460, tx: 120, ty: 430, budget: 4000 },
        { name: "Secret Boat", check: s => s.saveData.achievements.includes("secret_boat"), tx: -640, ty: 495, scripted: "boatFromWasp", budget: 1200 },
        { name: "Secret Crane (Idle)", check: s => s.saveData.achievements.includes("secret_crane"), tx: -640, ty: 495, scripted: "idleHold", budget: 520 },
        { name: "Void Tourist (Abyss)", check: s => s.saveData.achievements.includes("void_tourist"), tx: -840, ty: 1200, scripted: "voidDip", budget: 250 }
    ];
}

function scriptedLeg(startSnap, goal) {
    const sim = new InkboundSim();
    sim.restoreState(startSnap);
    const acts = [];
    for (let f = 0; f < goal.budget; f++) {
        if (goal.check(sim)) return { snap: sim.cloneState(), acts, dist: 0 };
        const p = sim.player;
        let mask = 0;
        const mode = goal.scripted;
        if (mode === "konami") {
            const seq = [64, 0, 64, 0, 128, 0, 128, 0, 1, 2, 1, 2, 256, 512];
            mask = f < seq.length ? seq[f] : 0;
        } else if (mode === "rematch3") {
            // If teleported to Boss Arena (x < 11000), press R (bit 32) to warp back to Shrine 9
            if (p.x < 11000) {
                mask = sim.prevRespawnHeld ? 0 : 32;
            } else if (p.y < -350 && p.x > 11960) {
                // Walk left off top Celestial platform (x=12020..12700) to enter cavern at x=12020, y=-250
                mask = 1;
            } else if (p.x <= 12015) {
                // Drop to cavern entrance height y=-250 then dash/move right into (12520, -205)
                mask = 2;
                if (p.y > -235 && f % 6 === 0) mask |= 4;
            } else {
                // Inside cavern: move right to Rematch Shrine at (12520, -205)
                mask = p.x < 12520 ? 2 : 1;
                if (p.y > -205 && f % 8 === 0) mask |= 4;
                if (p.dashCooldown <= 0 && p.x < 12380) mask |= 8;
            }
        } else if (mode === "idleHold") {
            mask = 0;
        } else if (mode === "voidDip") {
            mask = 1;
        } else if (mode === "rWarp") {
            mask = sim.prevRespawnHeld ? 0 : 32;
        } else if (mode === "jumpFarm") {
            if (p.y > -650 && p.x > 12100 && p.x < 12600) mask |= 1;
            else if (p.x < 11600) mask |= 2;
            else if (p.x > 12050) mask |= 1;
            if (f % 2 === 0) mask |= 4;
        } else if (mode === "celestialFly") {
            if (p.y > -650 && p.x > 12100 && p.x < 12600) mask |= 1;
            else if (p.x < 11600) mask |= 2;
            else if (p.x > 12050) mask |= 1;
            if (p.y > -7835) {
                if (f % 22 !== 21) mask |= 4;
            }
        } else if (mode === "glideToShrine1") {
            const dx = 1750 - p.x;
            mask = Math.abs(dx) > 12 ? (dx < 0 ? 1 : 2) : 0;
            if ((p.grounded && (Math.abs(p.vx) < 0.8 || p.x < 4150)) || (!p.grounded && p.y > 410 && p.x < 2300 && p.vy > 0 && !sim.prevJumpHeld) || (p.x > 2900 && p.x < 3420 && p.y > 190 && !sim.prevJumpHeld)) mask |= 4;
            else if (!p.grounded && p.y > -80 && p.y < 450 && p.vy > 0.5 && !(p.x > 6400 && p.x < 6700 && p.y < 150)) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && Math.abs(dx) > 140 && p.x > 2100) mask |= 8;
            if (Math.abs(dx) < 40 && p.y > 260) mask = 0;
        } else if (mode === "skyGlide") {
            const dx = goal.tx - p.x;
            if (Math.abs(dx) > 10) mask |= dx < 0 ? 1 : 2;
            if (p.y > -1350 && p.y < goal.ty - 20 && p.vy > 0.5) {
                mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            }
            if (p.dashCooldown <= 0 && !p.grounded && Math.abs(dx) > 140 && p.y > -1400 && p.y < goal.ty + 20) mask |= 8;
        } else if (mode === "dieShogun") {
            const b = sim.boss;
            const tx = p.x < 10120 ? 10300 : (b && b.hp > 0 ? b.x : 10520);
            mask = p.x < tx ? 2 : 1;
            if (!p.grounded && p.vy > 0.5 && p.y < -275) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && p.x < 10350 && Math.abs(tx - p.x) > 160) mask |= 8;
                } else if (mode === "lightAllShrines") {
            const target = sim.saveData.shrinesLit < 8 ? { x: 10020, y: -240 } : { x: 1750, y: 410 };
            const dx = target.x - p.x;
            mask = Math.abs(dx) > 10 ? (dx < 0 ? 1 : 2) : 0;
            if (p.x > 10850 && p.y > -550 && (f % 22 !== 21)) mask |= 4;
            else if (p.grounded && p.y > target.y + 15) mask |= 4;
            else if (!p.grounded && p.vy > 0.5 && p.y < target.y - 20) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && Math.abs(dx) > 160) mask |= 8;
        } else if (mode === "farmBlotAndDie") {
            if (sim.saveData.activeShrine !== 1) {
                const dx = 1750 - p.x;
                mask = Math.abs(dx) > 12 ? (dx < 0 ? 1 : 2) : 0;
                if (p.x > 10850 && p.y > -550 && (f % 22 !== 21)) mask |= 4;
                else if (p.grounded && Math.abs(p.vx) < 0.8) mask |= 4;
                else if (!p.grounded && p.y < 430 && p.vy > 0.5) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
                if (p.dashCooldown <= 0 && Math.abs(dx) > 140) mask |= 8;
            } else {
                const blot = sim.enemies[0];
                if (sim.saveData.kills < 25) {
                    if (!blot || !blot.alive) {
                        mask = sim.prevRespawnHeld ? 0 : 32;
                    } else {
                        const dx = blot.x - p.x;
                        mask = Math.abs(dx) > 14 ? (dx < 0 ? 1 : 2) : 0;
                        if (p.grounded && Math.abs(dx) < 160) mask |= 4;
                        if (!p.grounded && Math.abs(dx) < 32 && p.y < blot.y - 18) mask |= 16;
                    }
                } else {
                    if (!blot || !blot.alive) mask = sim.prevRespawnHeld ? 0 : 32;
                    else mask = p.grounded ? (blot.x < p.x ? 1 : 2) : 0;
                }
            }
        } else if (mode === "dieSpiky") {
            const sp = sim.enemies[1];
            const tx = sp ? sp.x : 4750;
            mask = p.x < tx ? 2 : 1;
            if (p.grounded && p.x < 4090) mask |= 4;
            if (p.dashCooldown <= 0 && Math.abs(tx - p.x) > 150) mask |= 8;
        } else if (mode === "dropTo1HP") {
            if (p.x < 4500) {
                mask = 2 | (p.grounded || (!sim.prevJumpHeld && p.vy > 0) ? 4 : 0);
            } else {
                const e = sim.enemies.find(en => en && en.alive && en.type === "spiky" && Math.abs(en.x - 4750) < 300);
                const tx = e ? e.x : 4750;
                mask = Math.abs(tx - p.x) > 4 ? (p.x < tx ? 2 : 1) : 0;
            }
        } else if (mode === "dieWasp") {
            const wasp = sim.enemies.find(e => e && e.type === "wasp" && e.alive);
            if (p.y > 160) {
                const tx = p.y > 290 ? 6380 : 6545;
                const dx = tx - p.x;
                mask = (Math.abs(dx) > 8 ? (dx > 0 ? 2 : 1) : 0) | (p.grounded || (!sim.prevJumpHeld && p.vy > 0) ? 4 : 0);
            } else if (p.y > 55) {
                if (p.y < 35) {
                    mask = 2;
                } else {
                    const dx = 6725 - p.x;
                    mask = (Math.abs(dx) > 6 ? (dx > 0 ? 2 : 1) : 0) | (p.grounded || (!sim.prevJumpHeld && p.vy > 0) ? 4 : 0);
                }
            } else {
                const standX = 6830;
                if (Math.abs(standX - p.x) > 5) {
                    mask = p.x < standX ? 2 : 1;
                } else if (wasp && p.grounded && Math.abs(wasp.x - p.x) < 22) {
                    mask = 4;
                } else {
                    mask = 0;
                }
            }
        } else if (mode === "boatFromWasp") {
            const dx = -640 - p.x;
            mask = Math.abs(dx) > 10 ? (dx < 0 ? 1 : 2) : 0;
            if (p.grounded && p.x < -40) mask |= 4;
            else if (!p.grounded && p.vy > 0.5 && p.y < 470) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && Math.abs(dx) > 130 && p.x < 60) mask |= 8;
        }
        sim.step(mask);
        acts.push(mask);
        if (goal.check(sim)) return { snap: sim.cloneState(), acts, dist: 0 };
    }
    return null;
}

function evaluate100(actions) {
    const sim = new InkboundSim();
    for (let i = 0; i < actions.length; i++) {
        sim.step(actions[i]);
        if (is100Complete(sim)) {
            return {
                ok: true,
                frames: i + 1,
                seal15Ms: Math.round(sim.saveData.runTimeMs),
                totalMs: Math.round(((i + 1) * 1000) / 60),
                sim,
                actions: actions.slice(0, i + 1)
            };
        }
    }
    return { ok: false };
}

function saveBest100(res) {
    const out = {
        category: "100%",
        completed: true,
        frames: res.frames,
        timeMs: res.totalMs,
        seal15TimeMs: res.seal15Ms,
        seals: res.sim.saveData.seals.length,
        shrinesLit: res.sim.saveData.shrinesLit,
        kills: res.sim.saveData.kills,
        achievements: res.sim.saveData.achievements.length,
        achievementList: res.sim.saveData.achievements,
        actions: res.actions
    };
    const tmp = OUT_FILE + ".tmp";
    fs.writeFileSync(tmp, "window.TAS_BOT_100_RUN = " + JSON.stringify(out) + ";\n");
    fs.renameSync(tmp, OUT_FILE);
}

function loadSeed100() {
    if (!fs.existsSync(OUT_FILE)) return null;
    try {
        const box = { window: {} };
        vm.runInNewContext(fs.readFileSync(OUT_FILE, "utf8"), box);
        if (box.window.TAS_BOT_100_RUN && Array.isArray(box.window.TAS_BOT_100_RUN.actions)) {
            return evaluate100(box.window.TAS_BOT_100_RUN.actions);
        }
    } catch (_) {}
    return null;
}

let running = true;
process.on("SIGINT", () => {
    console.log("\n[100% Trainer] Caught ^C — latest 100% record safely saved to inkbound/replay_100%.js.");
    running = false;
    process.exit(0);
});

(async function main() {
    const GOALS = build100Goals().map(g => ({ ...g, budget: Math.max(g.budget || 0, 4000) }));
    let best = loadSeed100();
    if (!best || !best.ok) {
        console.log("[100% Trainer] Building initial 20/20 Achievement 100% route (15/15 Seals <45s + 3/3 Scrolls + 9/9 Shrines + 25/25 Kills + All 4 Deaths + Konami + Rematch x3 + Sky + 500 Jumps + Bonsai + Boat + Abyss + Crane)...");
        const sim = new InkboundSim();
        const acts = [];
        const anyBox = { window: {} };
        vm.runInNewContext(fs.readFileSync(__dirname + "/../replay_any.js", "utf8"), anyBox);
        for (const m of anyBox.window.TAS_BOT_RUN.actions) {
            sim.step(m);
            acts.push(m);
        }
        console.log(`  [INIT] Replayed Any% Prefix      | +${acts.length}f | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);
        const cachePath = __dirname + "/init_cache_100.json";
        let cached = {};
        try { cached = JSON.parse(fs.readFileSync(cachePath, "utf8")); } catch (_) {}
        let startIdx = 0;
        if (cached._anyLen === acts.length) for (let gi = GOALS.length - 1; gi >= 0; gi--) {
            const entry = cached[GOALS[gi].name];
            if (entry && Array.isArray(entry.acts) && entry.snap && entry.acts.length > 2481) {
                sim.restoreState(entry.snap);
                acts.length = 0; acts.push(...entry.acts);
                startIdx = gi + 1;
                console.log(`  [CACHE] Resumed after ${GOALS[gi].name.padEnd(26)} | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);
                break;
            }
        }
        for (let gi = startIdx; gi < GOALS.length; gi++) {
            const g = GOALS[gi];
            const seg = g.scripted
                ? (scriptedLeg(sim.cloneState(), g) || planSegment(sim.cloneState(), g, 2500, null, 3))
                : (planSegment(sim.cloneState(), g, 7000, null, 10) || planSegment(sim.cloneState(), g, 15000, null, 20));
            if (!seg) {
                console.error("Initial 100% solve failed at", g.name, "pos:", Math.round(sim.player.x), Math.round(sim.player.y), "facing:", sim.player.facing > 0 ? "R" : "L", "vx:", sim.player.vx.toFixed(1), "hp:", sim.player.hp, "grounded:", sim.player.grounded, "deadBy:", sim.saveData.killedBy, "kills:", sim.saveData.kills);
                process.exit(1);
            }
            sim.restoreState(seg.snap);
            acts.push(...seg.acts);
            cached._anyLen = anyBox.window.TAS_BOT_RUN.actions.length; cached[g.name] = { acts: acts.slice(), snap: sim.cloneState() };
            fs.writeFileSync(cachePath, JSON.stringify(cached));
            console.log(`  [INIT] ${g.name.padEnd(26)} | +${String(seg.acts.length).padStart(4)}f | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);
        }
        best = evaluate100(acts);
        if (!best.ok) {
            console.error("Missing 100% flags:", sim.saveData);
            process.exit(1);
        }
        saveBest100(best);
    }

    console.log(`\n[100% Trainer] Started! Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 15-Seal Split: ${(best.seal15Ms / 1000).toFixed(3)}s | Achs: ${best.sim.saveData.achievements.length}/20 | Press ^C to stop.\n`);
    let gen = 0, lastLog = Date.now(), lastGen = 0;
    let lastAnyMtime = fs.existsSync(ANY_FILE) ? fs.statSync(ANY_FILE).mtimeMs : 0;

    while (running) {
        gen++;
        if (gen % 60 === 0 && fs.existsSync(ANY_FILE)) {
            try {
                const mt = fs.statSync(ANY_FILE).mtimeMs;
                if (mt > lastAnyMtime) {
                    lastAnyMtime = mt;
                    const anyBox = { window: {} };
                    vm.runInNewContext(fs.readFileSync(ANY_FILE, "utf8"), anyBox);
                    const newAny = anyBox.window.TAS_BOT_RUN && anyBox.window.TAS_BOT_RUN.actions;
                    if (Array.isArray(newAny) && newAny.length > 0) {
                        const simCheck = new InkboundSim();
                        let splitIdx = -1;
                        for (let f = 0; f < best.actions.length; f++) {
                            simCheck.step(best.actions[f]);
                            if (simCheck.saveData.seals.length === 15 && splitIdx === -1) { splitIdx = f + 1; break; }
                        }
                        if (splitIdx > 0) {
                            const suffix = best.actions.slice(splitIdx);
                            let res = evaluate100(newAny.concat(suffix));
                            if (!res.ok) {
                                const simEnd = new InkboundSim();
                                for (const m of newAny) simEnd.step(m);
                                const bridge = planSegment(simEnd.cloneState(), GOALS[1], 3000, null, 6);
                                if (bridge) {
                                    let shogunEnd = -1;
                                    const simOld = new InkboundSim();
                                    for (let f = 0; f < best.actions.length; f++) {
                                        simOld.step(best.actions[f]);
                                        if (GOALS[1].check(simOld)) { shogunEnd = f + 1; break; }
                                    }
                                    if (shogunEnd > 0) res = evaluate100(newAny.concat(bridge.acts, best.actions.slice(shogunEnd)));
                                }
                            }
                            if (res.ok && res.frames < best.frames) {
                                best = res;
                                saveBest100(best);
                                console.log(`  [100% NEW BEST - ANY% SYNC] Gen ${gen} | Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 15-Seal: ${(best.seal15Ms / 1000).toFixed(3)}s | Achs: ${best.sim.saveData.achievements.length}/20`);
                            }
                        }
                    }
                }
            } catch (_) {}
        }
        if (gen % 15 === 0) {
            await new Promise(r => setImmediate(r));
            const sim = new InkboundSim();
            const checkpoints = [];
            let gIdx = 0;
            for (let f = 0; f < best.actions.length && gIdx < GOALS.length; f++) {
                sim.step(best.actions[f]);
                while (gIdx < GOALS.length && GOALS[gIdx].check(sim)) {
                    checkpoints.push({ gIdx, frame: f + 1, snap: sim.cloneState() });
                    gIdx++;
                }
            }
            if (checkpoints.length > 2) {
                const pick = checkpoints[Math.floor(Math.random() * (checkpoints.length - 1))];
                const nextGoal = GOALS[pick.gIdx + 1];
                const nextCp = checkpoints.find(c => c.gIdx === pick.gIdx + 1);
                if (nextGoal && nextCp && !nextGoal.scripted) {
                    const oldLen = nextCp.frame - pick.frame;
                    if (oldLen > 12) {
                        const fasterSeg = planSegment(pick.snap, nextGoal, 1100, oldLen - 1, 2);
                        if (fasterSeg && fasterSeg.acts.length < oldLen) {
                            const spliced = best.actions.slice(0, pick.frame).concat(fasterSeg.acts, best.actions.slice(nextCp.frame));
                            const res = evaluate100(spliced);
                            if (res.ok && res.frames < best.frames) {
                                best = res;
                                saveBest100(best);
                                console.log(`  [100% NEW BEST - RRT] Gen ${gen} | Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 15-Seal: ${(best.seal15Ms / 1000).toFixed(3)}s | Achs: ${best.sim.saveData.achievements.length}/20`);
                            }
                        }
                    }
                }
            }
        } else {
            let cand = mutateActions(best.actions);
            if (Math.random() < 0.35) cand = mutateActions(cand);
            if (cand.length <= best.frames) {
                const res = evaluate100(cand);
                if (res.ok && res.frames < best.frames) {
                    best = res;
                    saveBest100(best);
                    console.log(`  [100% NEW BEST - MUT] Gen ${gen} | Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 15-Seal: ${(best.seal15Ms / 1000).toFixed(3)}s | Achs: ${best.sim.saveData.achievements.length}/20`);
                }
            }
        }

        if (Date.now() - lastLog > 5000) {
            const gps = Math.round((gen - lastGen) / ((Date.now() - lastLog) / 1000));
            lastLog = Date.now();
            lastGen = gen;
            console.log(`  ... [100%] Gen ${gen} (${gps}/s) | Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 15-Seal: ${(best.seal15Ms / 1000).toFixed(3)}s | Achs: ${best.sim.saveData.achievements.length}/20`);
        }
    }
})();
