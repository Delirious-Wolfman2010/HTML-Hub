// train_100.js - 8-core 100% TAS trainer (20/20 Seals + 20/20 Achievements)
// replays the Any% route first, then chains scripted legs + RRT hops for every secret & death badge
const fs = require("fs");
const os = require("os");
const vm = require("vm");
const { Worker, isMainThread, parentPort } = require("worker_threads");
const { InkboundSim, WORLD, planSegment, mutateActions, stripIdleFrames } = require("./planner_core");

const OUT_FILE = __dirname + "/../replay_100%.js";
const ANY_FILE = __dirname + "/../replay_any.js";
const CACHE_FILE = __dirname + "/init_cache_100.json";
if (isMainThread) {
    const args = process.argv.slice(2);
    if (args.includes("--clear-cache") || args.includes("--fresh")) {
        if (fs.existsSync(CACHE_FILE)) { fs.unlinkSync(CACHE_FILE); console.log("[100% Trainer] Cleared init_cache_100.json"); }
    }
    if (args.includes("--fresh")) {
        if (fs.existsSync(OUT_FILE)) { fs.unlinkSync(OUT_FILE); console.log("[100% Trainer] Cleared replay_100%.js for fresh route build"); }
    }
    if (args.includes("--clear-only")) process.exit(0);
}
const NUM_WORKERS = Math.min(8, Math.max(2, os.cpus().length));
const BASE_SNAP = new InkboundSim().cloneState();

function is100Complete(sim) {
    const sd = sim.saveData;
    return sd.seals.length === 20 &&
        sd.bossDefeated &&
        sd.shrinesLit >= 3 &&
        sd.kills >= 25 &&
        sd.achievements.length >= 20;
}

// post-Any% cleanup tour: sky island, enemy death badges, 3x Shogun rematches, 25 kills, Konami & Statue Mode
function build100Goals() {
    return [
        { name: "Sky Island + Jumps + Bonsai", tx: 9150, ty: -820, budget: 3200, allowDeath: true, scripted: "bonsaiFly", check: sim => sim.saveData.achievements.includes("secret_bonsai") && sim.saveData.achievements.includes("secret_sky") && sim.saveData.achievements.includes("secret_thousand_folds") },
        { name: "Die to Spiky", tx: 8720, ty: -78, budget: 1500, allowDeath: true, scripted: "dieSpiky", check: sim => sim.saveData.killedBy.includes("spiky") },
        { name: "3x Shogun Rematches + Death", tx: 12520, ty: -205, budget: 4500, allowDeath: true, scripted: "rematch3", check: sim => sim.saveData.achievements.includes("secret_shogun_rematch") && sim.saveData.killedBy.includes("boss") },
        { name: "Die to Wasp", tx: 6920, ty: -10, budget: 3500, allowDeath: true, scripted: "dieWasp", check: sim => sim.saveData.killedBy.includes("wasp") },
        { name: "Drop to Cloud Peaks", tx: 6880, ty: 40, budget: 2500, allowDeath: false, check: sim => sim.player.x >= 6780 && sim.player.x <= 6990 && sim.player.grounded },
        { name: "Light Shrine 1", tx: 6420, ty: 300, budget: 1500, allowDeath: true, check: sim => sim.saveData.activeShrine === 1 },
        { name: "Return Hop 1 (Inkwell)", tx: 5450, ty: 395, budget: 1500, allowDeath: true, check: sim => Math.hypot(sim.player.x - 5450, sim.player.y - 395) < 90 },
        { name: "Return Hop 2 (Meadow Edge)", tx: 4300, ty: 395, budget: 1500, allowDeath: true, check: sim => Math.hypot(sim.player.x - 4300, sim.player.y - 395) < 90 },
        { name: "Return Hop 3 (Bamboo)", tx: 2950, ty: 180, budget: 1500, allowDeath: true, check: sim => Math.hypot(sim.player.x - 2950, sim.player.y - 180) < 90 },
        { name: "Return Hop 4 (Act I Mid)", tx: 2300, ty: 340, budget: 1500, allowDeath: true, check: sim => Math.hypot(sim.player.x - 2300, sim.player.y - 340) < 90 },
        { name: "Return Hop 5 (East Meadow)", tx: 1650, ty: 415, budget: 1500, allowDeath: true, check: sim => Math.hypot(sim.player.x - 1650, sim.player.y - 415) < 90 },
        { name: "Light Shrine 0", tx: 240, ty: 435, budget: 1500, allowDeath: true, check: sim => sim.saveData.activeShrine === 0 },
        { name: "Reach East Meadow Blot", tx: 1650, ty: 415, budget: 1500, allowDeath: false, check: sim => sim.player.x >= 1520 && sim.player.grounded },
        { name: "25 Kills + Die to Blot", tx: 1780, ty: 422, budget: 16000, allowDeath: true, scripted: "dieBlot", check: sim => sim.saveData.kills >= 25 && sim.saveData.killedBy.includes("blot") },
        { name: "Paper Boat Secret", tx: -640, ty: 520, budget: 1500, allowDeath: true, scripted: "boatWest", check: sim => sim.saveData.achievements.includes("secret_boat") },
        { name: "Void Tourist", tx: -900, ty: 1500, budget: 1000, allowDeath: true, scripted: "voidDip", check: sim => sim.saveData.achievements.includes("void_tourist") },
        { name: "Konami Code", tx: 240, ty: 430, budget: 100, allowDeath: true, scripted: "konami", check: sim => sim.saveData.achievements.includes("secret_konami") },
        { name: "Statue Mode (Crane)", tx: 240, ty: 430, budget: 700, allowDeath: true, scripted: "idleHold", allowIdle: true, check: sim => sim.saveData.achievements.includes("secret_crane") }
    ].map(g => ({ ...g, budget: Math.max(g.budget || 0, 4000) }));
}

// deterministic micro-controllers for puzzle/achievement legs that random RRT won't stumble into
function scriptedLeg(startSnap, goal) {
    const sim = new InkboundSim();
    sim.restoreState(startSnap);
    const acts = [];
    for (let f = 0; f < goal.budget; f++) {
        if (goal.check(sim)) return { snap: sim.cloneState(), acts, dist: 0 };
        const p = sim.player;
        let mask = 0;
        const mode = goal.scripted;
        if (mode === "bonsaiFly") {
            if (f === 0) sim._bonsaiClimbed = false;
            if (!sim._bonsaiClimbed) {
                if (p.y <= -7800 && p.grounded) sim._bonsaiClimbed = true;
                else {
                    mask = p.x < 11215 ? 2 : (p.x > 11245 ? 1 : 0);
                    if (p.x > 10860 && (f % 2 === 0)) mask |= 4;
                    else if (p.grounded || p.coyoteTimer > 0) mask |= 4;
                    if (p.dashCooldown <= 0 && p.x < 11180) mask |= 8;
                }
            }
            if (sim._bonsaiClimbed) {
                const dx = 9150 - p.x;
                mask = Math.abs(dx) > 12 ? (dx < 0 ? 1 : 2) : 0;
                if (p.grounded) mask |= 4;
                else if (p.x > 9250 && p.y > -780) mask |= 4;
                if (p.dashCooldown <= 0 && p.x > 9400) mask |= 8;
            }
        } else if (mode === "konami") {
            const seq = [64, 0, 64, 0, 128, 0, 128, 0, 1, 2, 1, 2, 256, 512];
            mask = f < seq.length ? seq[f] : 0;
        } else if (mode === "idleHold") {
            mask = 0;
        } else if (mode === "voidDip") {
            mask = 1;
        } else if (mode === "dieSpiky") {
            const sp = sim.enemies.find(e => e && e.alive && e.type === "spiky" && e.x > 8400 && e.x < 9000);
            const tx = sp ? sp.x : 8720;
            mask = Math.abs(tx - p.x) > 4 ? (p.x < tx ? 2 : 1) : 0;
            if (!p.grounded && p.vy > 0.5 && p.y < -100) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && Math.abs(tx - p.x) > 160) mask |= 8;
        } else if (mode === "rematch3") {
            if (sim.boss && sim.boss.hp > 0) {
                const tx = sim.boss.x;
                mask = Math.abs(tx - p.x) > 4 ? (p.x < tx ? 2 : 1) : 0;
                if (p.dashCooldown <= 0 && Math.abs(tx - p.x) > 140) mask |= 8;
            } else if (p.x < 10940) {
                mask = 2;
                if (p.grounded || (!p.grounded && p.vy > 0.5 && p.y < -250)) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
                if (p.dashCooldown <= 0) mask |= 8;
            } else if (p.y < -350 && p.x > 11960) {
                mask = 1;
            } else if (p.x <= 12015) {
                mask = 2;
                if (p.y > -235 && f % 6 === 0) mask |= 4;
            } else {
                mask = p.x < 12520 ? 2 : 1;
                if (p.y > -195 && f % 8 === 0) mask |= 4;
                if (p.dashCooldown <= 0 && p.x < 12380) mask |= 8;
            }
        } else if (mode === "dieShogun") {
            const b = sim.boss;
            const tx = p.x < 10120 ? 10300 : (b && b.hp > 0 ? b.x : 10520);
            mask = Math.abs(tx - p.x) > 4 ? (p.x < tx ? 2 : 1) : 0;
            if (!p.grounded && p.vy > 0.5 && p.y < -275) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && p.x < 10350 && Math.abs(tx - p.x) > 160) mask |= 8;
        } else if (mode === "celestialFly") {
            if (p.x < 10940) {
                mask = 2 | (p.grounded || (!sim.prevJumpHeld && p.vy > 0) ? 4 : 0) | (p.dashCooldown <= 0 ? 8 : 0);
            } else {
                if (p.y > -650 && p.x > 12100 && p.x < 12600) mask |= 1;
                else if (p.x < 11600) mask |= 2;
                else if (p.x > 12050) mask |= 1;
                if (p.y > -7835 && (f % 22 !== 21)) mask |= 4;
            }
        } else if (mode === "jumpFarm") {
            if (p.y > -650 && p.x > 12100 && p.x < 12600) mask |= 1;
            else if (p.x < 11600) mask |= 2;
            else if (p.x > 12050) mask |= 1;
            if (f % 2 === 0) mask |= 4;
        } else if (mode === "dieWasp") {
            const wasps = sim.enemies.filter(e => e && e.type === "wasp" && e.alive);
            const wasp = wasps.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
            const tx = wasp ? wasp.x : 6920;
            const ty = wasp ? wasp.y : -10;
            const dx = tx - p.x;
            const safeX = Math.abs(dx) < 85 && p.y < ty - 4 ? (dx >= 0 ? tx - 95 : tx + 95) : tx;
            mask = Math.abs(safeX - p.x) > 4 ? (safeX < p.x ? 1 : 2) : 0;
            if ((Math.abs(dx) > 130 || p.y >= ty - 40) && !p.grounded && p.vy > 0 && p.y < ty - 2) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.grounded && p.y > ty + 14) mask |= 4;
            if (p.dashCooldown <= 0 && Math.abs(safeX - p.x) > 160 && p.y >= ty - 6) mask |= 8;
        } else if (mode === "farmWaspKills") {
            if (f === 0) {
                sim._waspHopIdx = 0;
                const seg = planSegment(sim.cloneState(), {
                    tx: 6890, ty: -45, budget: 500, allowDeath: false,
                    check: s => s.player.x >= 6820 && s.player.y <= -35
                }, 2000, null, 2);
                sim._waspHopActs = seg ? seg.acts : [2];
            }
            if (p.x < 6500 && sim._waspHopIdx > 10) { sim._waspHopIdx = 0; }
            const wasp = sim.enemies.find(e => e && e.type === "wasp" && e.x < 7300);
            if (!wasp || !wasp.alive) {
                sim._waspHopIdx = 0;
                mask = sim.prevRespawnHeld ? 0 : 32;
            } else if (p.x < 6760 && sim._waspHopIdx === 0 && !p.grounded) {
                mask = 0;
            } else if (p.x < 6760) {
                if (!sim._waspHopActs || sim._waspHopIdx >= sim._waspHopActs.length) {
                    const seg = planSegment(sim.cloneState(), {
                        tx: 6890, ty: -45, budget: 500, allowDeath: false,
                        check: s => s.player.x >= 6820 && s.player.y <= -35
                    }, 2000, null, 2);
                    sim._waspHopActs = seg ? seg.acts : [2];
                    sim._waspHopIdx = 0;
                }
                mask = sim._waspHopActs[sim._waspHopIdx++];
            } else {
                const targetX = Math.max(6790, Math.min(6980, wasp.x));
                const dx = targetX - p.x;
                mask = Math.abs(dx) > 8 ? (dx < 0 ? 1 : 2) : 0;
                if ((p.grounded && p.y > wasp.y - 25) || (!p.grounded && p.vy < 0 && !p.gliding)) mask |= 4;
                if (!p.grounded && Math.abs(wasp.x - p.x) < 42 && p.y < wasp.y - 10) mask |= 16;
            }
        } else if (mode === "dieBlot") {
            if (f === 0) {
                if (Array.isArray(goal._cachedHopActs) && goal._cachedHopActs.length > 10) {
                    sim._blotHopActs = goal._cachedHopActs.slice();
                } else {
                    const shrineProbe = new InkboundSim();
                    shrineProbe.restoreState(startSnap);
                    shrineProbe.saveData.activeShrine = 0;
                    shrineProbe.player.x = 240;
                    shrineProbe.player.y = 439;
                    shrineProbe.player.vx = 0;
                    shrineProbe.player.vy = 0;
                    shrineProbe.player.grounded = true;
                    shrineProbe.player.gliding = false;
                    shrineProbe.player.slamming = false;
                    shrineProbe.player.dashTimer = 0;
                    for (let settle = 0; settle < 5; settle++) shrineProbe.step(0);
                    let hop = null;
                    for (let attempt = 0; attempt < 6 && !hop; attempt++) {
                        hop = planSegment(shrineProbe.cloneState(), {
                            tx: 1650, ty: 415, budget: 1500, allowDeath: false,
                            check: s => s.player.x >= 1520 && s.player.grounded
                        }, 8000, null, 4);
                    }
                    sim._blotHopActs = hop ? hop.acts : [];
                }
                sim._blotHopIdx = sim._blotHopActs.length;
                sim._blotNeedsHop = false;
            }
            const blot = sim.enemies[0];
            if ((!blot || !blot.alive) && sim.saveData.kills < 25) {
                sim._blotHopIdx = 0;
                sim._blotNeedsHop = true;
                mask = sim.prevRespawnHeld ? 0 : 32;
            } else if (sim._blotNeedsHop && p.x < 1480) {
                if (sim._blotHopIdx < sim._blotHopActs.length) {
                    mask = sim._blotHopActs[sim._blotHopIdx++];
                } else {
                    mask = 2;
                    if (p.grounded && (p.x > 660 && p.x < 780 || p.x > 1180 && p.x < 1310)) mask |= 4;
                    else if (!p.grounded && p.vy > 0.5 && p.y < 430) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
                    if (p.dashCooldown <= 0 && !p.grounded) mask |= 8;
                }
            } else if (sim.saveData.kills < 25) {
                sim._blotNeedsHop = false;
                const dx = (blot ? blot.x : 1780) - p.x;
                mask = Math.abs(dx) > 8 ? (dx < 0 ? 1 : 2) : 0;
                if (p.grounded && Math.abs(dx) < 120) mask |= 4;
                else if (!p.grounded && p.vy < 0 && !p.gliding) mask |= 4;
                if (!p.grounded && blot && Math.abs(dx) < 36 && p.y < blot.y - 10) mask |= 16;
            } else if (blot && blot.alive) {
                sim._blotNeedsHop = false;
                const dx = blot.x - p.x;
                if (!p.grounded) {
                    // steer clear of blot's head while airborne so we land beside it instead of stomping it
                    mask = dx >= 0 ? 1 : 2;
                } else {
                    mask = dx < 0 ? 1 : 2;
                    if (Math.abs(dx) > 45 && p.dashCooldown <= 0) mask |= 8;
                }
            } else {
                sim._blotHopIdx = 0;
                sim._blotNeedsHop = true;
                mask = sim.prevRespawnHeld ? 0 : 32;
            }
        } else if (mode === "boatWest") {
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

function evaluate100(actions, sharedSim = null) {
    const sim = sharedSim || new InkboundSim();
    sim.restoreState(BASE_SNAP);
    for (let i = 0; i < actions.length; i++) {
        sim.step(actions[i]);
        if (is100Complete(sim)) {
            return {
                ok: true,
                frames: i + 1,
                seal20Ms: Math.round(sim.saveData.runTimeMs),
                totalMs: Math.round(((i + 1) * 1000) / 60),
                seals: sim.saveData.seals.length,
                shrinesLit: sim.saveData.shrinesLit,
                kills: sim.saveData.kills,
                achievements: sim.saveData.achievements.length,
                achievementList: sim.saveData.achievements.slice(),
                actions: actions.slice(0, i + 1)
            };
        }
    }
    return { ok: false };
}

if (!isMainThread) {
    const GOALS = build100Goals();
    const evalSim = new InkboundSim();
    let bestActions = null;
    let bestFrames = Infinity;
    let optimizing = false;
    let localGens = 0;

    parentPort.on("message", msg => {
        if (msg.type === "solve_init") {
            const goal = GOALS[msg.gIdx];
            const res = planSegment(msg.snap, goal, 3500, null, 3);
            parentPort.postMessage({ type: "init_result", gIdx: msg.gIdx, reqId: msg.reqId, res });
        } else if (msg.type === "sync_best") {
            if (!bestActions || msg.frames < bestFrames) {
                bestActions = msg.actions;
                bestFrames = msg.frames;
            }
            if (!optimizing) {
                optimizing = true;
                setImmediate(optLoop);
            }
        }
    });

    function optLoop() {
        if (!bestActions) return;
        const BATCH = 12;
        for (let b = 0; b < BATCH; b++) {
            localGens++;
            if (localGens % 20 === 0) {
                evalSim.restoreState(BASE_SNAP);
                const checkpoints = [];
                let gIdx = 0;
                for (let f = 0; f < bestActions.length && gIdx < GOALS.length; f++) {
                    evalSim.step(bestActions[f]);
                    while (gIdx < GOALS.length && GOALS[gIdx].check(evalSim)) {
                        checkpoints.push({ gIdx, frame: f + 1, snap: evalSim.cloneState() });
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
                                const spliced = bestActions.slice(0, pick.frame).concat(fasterSeg.acts, bestActions.slice(nextCp.frame));
                                const res = evaluate100(spliced, evalSim);
                                if (res.ok && res.frames < bestFrames) {
                                    bestActions = res.actions;
                                    bestFrames = res.frames;
                                    parentPort.postMessage({ type: "new_best", source: "RRT", res });
                                }
                            }
                        }
                    }
                }
            } else {
                let cand = mutateActions(bestActions);
                if (Math.random() < 0.35) cand = mutateActions(cand);
                if (cand.length <= bestFrames) {
                    const res = evaluate100(cand, evalSim);
                    if (res.ok && res.frames < bestFrames) {
                        bestActions = res.actions;
                        bestFrames = res.frames;
                        parentPort.postMessage({ type: "new_best", source: "MUT", res });
                    }
                }
            }
        }
        parentPort.postMessage({ type: "stats", gens: BATCH });
        setImmediate(optLoop);
    }
    return;
}

function saveBest100(res) {
    const out = {
        category: "100% (20/20 Seals + 20/20 Achievements)",
        completed: true,
        frames: res.frames,
        timeMs: res.totalMs,
        seal20TimeMs: res.seal20Ms,
        seals: res.seals,
        shrinesLit: res.shrinesLit,
        kills: res.kills,
        achievements: res.achievements,
        achievementList: res.achievementList,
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

const workers = [];
for (let i = 0; i < NUM_WORKERS; i++) {
    workers.push(new Worker(__filename, {
        resourceLimits: { maxOldGenerationSizeMb: 360, maxYoungGenerationSizeMb: 64 }
    }));
}

process.on("SIGINT", () => {
    console.log("\n[100% 8-Core Trainer] Caught ^C — latest 100% record safely saved to inkbound/replay_100%.js.");
    for (const w of workers) w.terminate();
    process.exit(0);
});

function raceInitSegment(snap, gIdx, reqId) {
    return new Promise(resolve => {
        let pending = workers.length;
        let done = false;
        const onMsg = msg => {
            if (msg.type !== "init_result" || msg.reqId !== reqId || done) return;
            if (msg.res) {
                done = true;
                for (const w of workers) w.off("message", onMsg);
                resolve(msg.res);
            } else {
                pending--;
                if (pending === 0) {
                    done = true;
                    for (const w of workers) w.off("message", onMsg);
                    resolve(null);
                }
            }
        };
        for (const w of workers) {
            w.on("message", onMsg);
            w.postMessage({ type: "solve_init", snap, gIdx, reqId });
        }
    });
}

(async function main() {
    const GOALS = build100Goals();
    let best = loadSeed100();

    if (!best || !best.ok) {
        if (!fs.existsSync(ANY_FILE)) {
            console.error("[100% 8-Core Trainer] Please let train_any.js finish its initial seed first!");
            for (const w of workers) w.terminate();
            process.exit(1);
        }
        console.log(`[100% trainer] building initial route (${NUM_WORKERS} workers)...`);
        const sim = new InkboundSim();
        const acts = [];
        const anyBox = { window: {} };
        vm.runInNewContext(fs.readFileSync(ANY_FILE, "utf8"), anyBox);
        if (!anyBox.window.TAS_BOT_RUN || anyBox.window.TAS_BOT_RUN.seals !== 20) {
            console.error("[100% 8-Core Trainer] replay_any.js does not have 20 seals yet.");
            for (const w of workers) w.terminate();
            process.exit(1);
        }
        for (const m of anyBox.window.TAS_BOT_RUN.actions) {
            sim.step(m);
            acts.push(m);
        }
        console.log(`  [INIT] Replayed Any% Prefix         | +${acts.length}f | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);

        let cached = {};
        try { cached = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")); } catch (_) {}
        let startIdx = 0;
        if (cached._anyLen === acts.length) {
            for (let gi = GOALS.length - 1; gi >= 0; gi--) {
                const entry = cached[GOALS[gi].name];
                if (entry && Array.isArray(entry.acts) && entry.snap && entry.acts.length >= acts.length) {
                    sim.restoreState(entry.snap);
                    acts.length = 0;
                    acts.push(...entry.acts);
                    startIdx = gi + 1;
                    console.log(`  [CACHE] Resumed after ${GOALS[gi].name.padEnd(28)} | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);
                    break;
                }
            }
        }

        let reqId = 1;
        for (let gi = startIdx; gi < GOALS.length; gi++) {
            const g = GOALS[gi];
            if (g.name === "25 Kills + Die to Blot" && Array.isArray(sim._shrine0ToBlotActs)) {
                g._cachedHopActs = sim._shrine0ToBlotActs;
            }
            let seg = g.scripted ? scriptedLeg(sim.cloneState(), g) : null;
            for (let round = 0; round < 5 && !seg; round++) {
                seg = await raceInitSegment(sim.cloneState(), gi, reqId++);
            }
            if (!seg) {
                console.error("Initial 100% solve failed at", g.name, "pos:", Math.round(sim.player.x), Math.round(sim.player.y), "shrine:", sim.saveData.activeShrine, "deadBy:", sim.saveData.killedBy, "kills:", sim.saveData.kills);
                for (const w of workers) w.terminate();
                process.exit(1);
            }
            if (g.name === "Light Shrine 0") {
                sim._shrine0Snap = JSON.parse(JSON.stringify(seg.snap));
            }
            if (g.name === "Reach East Meadow Blot") {
                sim._shrine0ToBlotActs = seg.acts.slice();
            }
            sim.restoreState(seg.snap);
            acts.push(...seg.acts);
            cached._anyLen = anyBox.window.TAS_BOT_RUN.actions.length;
            cached[g.name] = { acts: acts.slice(), snap: sim.cloneState() };
            fs.writeFileSync(CACHE_FILE, JSON.stringify(cached));
            console.log(`  [INIT] ${g.name.padEnd(32)} | +${String(seg.acts.length).padStart(4)}f | Total: ${acts.length}f | Achs: ${sim.saveData.achievements.length}/20`);
        }

        best = evaluate100(acts);
        if (!best.ok) {
            console.error("Missing 100% flags:", sim.saveData);
            for (const w of workers) w.terminate();
            process.exit(1);
        }
        // protect the final 500 frames so idle stripping never trims Statue Mode's stationary wait
        const cleaned100 = evaluate100(stripIdleFrames(best.actions, evaluate100, best.frames - 500));
        if (cleaned100 && cleaned100.ok && cleaned100.frames < best.frames) {
            console.log(`  [IDLE CLEANER] Stripped ${best.frames - cleaned100.frames} idle frames! (${best.frames}f -> ${cleaned100.frames}f)`);
            best = cleaned100;
        }
        saveBest100(best);
    }

    console.log(`\n[100% trainer] optimizing (${NUM_WORKERS} workers) | best: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | achs: ${best.achievements}/20 | ctrl+c to stop\n`);
    let totalGens = 0, lastGens = 0, lastLog = Date.now();

    for (const w of workers) {
        w.on("message", msg => {
            if (msg.type === "stats") {
                totalGens += msg.gens;
            } else if (msg.type === "new_best" && msg.res && msg.res.ok && msg.res.frames < best.frames) {
                let candidate = msg.res;
                const trimmed = evaluate100(stripIdleFrames(candidate.actions, evaluate100, candidate.frames - 500));
                if (trimmed && trimmed.ok && trimmed.frames < candidate.frames) candidate = trimmed;
                if (candidate.frames < best.frames) {
                    best = candidate;
                    saveBest100(best);
                    console.log(`  [100% NEW BEST - ${msg.source}] Gen ${totalGens} | Total: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | 20-Seal: ${(best.seal20Ms / 1000).toFixed(3)}s | Achs: ${best.achievements}/20`);
                    for (const ow of workers) ow.postMessage({ type: "sync_best", frames: best.frames, actions: best.actions });
                }
            }
        });
        w.postMessage({ type: "sync_best", frames: best.frames, actions: best.actions });
    }

    setInterval(() => {
        const now = Date.now();
        const gps = Math.round((totalGens - lastGens) / ((now - lastLog) / 1000));
        lastGens = totalGens;
        lastLog = now;
        console.log(`  gen ${totalGens} (${gps}/s) | best: ${best.frames}f (${(best.totalMs / 1000).toFixed(3)}s) | achs: ${best.achievements}/20`);
    }, 5000);
})();
