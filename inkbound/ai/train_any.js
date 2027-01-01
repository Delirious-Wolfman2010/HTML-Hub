// train_any.js - 8-core Any% TAS speedrun trainer (all 20 Gold Seals + Ink Shogun)
// seeds a valid run via parallel RRT segment racing, then mutates/splices frames continuously
const fs = require("fs");
const os = require("os");
const vm = require("vm");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");
const { InkboundSim, WORLD, planSegment, mutateActions, stripIdleFrames } = require("./planner_core");

const OUT_FILE = __dirname + "/../replay_any.js";
const CACHE_FILE = __dirname + "/init_cache_any.json";
if (isMainThread) {
    const args = process.argv.slice(2);
    if (args.includes("--clear-cache") || args.includes("--fresh")) {
        if (fs.existsSync(CACHE_FILE)) { fs.unlinkSync(CACHE_FILE); console.log("[Any% Trainer] Cleared init_cache_any.json"); }
    }
    if (args.includes("--fresh")) {
        if (fs.existsSync(OUT_FILE)) { fs.unlinkSync(OUT_FILE); console.log("[Any% Trainer] Cleared replay_any.js for fresh route build"); }
    }
    if (args.includes("--clear-only")) process.exit(0);
}
const NUM_WORKERS = Math.min(8, Math.max(2, os.cpus().length));

function sealGoal(id, extra = {}) {
    const s = WORLD.goldSeals.find(g => g.id === id);
    return {
        name: `Seal #${id}`,
        tx: s.x,
        ty: s.y,
        budget: extra.budget || 360,
        check: sim => sim.saveData.seals.includes(id),
        ...extra
    };
}

// ordered route across Acts I-IV (grabs Seals 13-15 up top before dropping for Seal 12)
function buildAnyGoals() {
    return [
        // Act I
        { name: "Glide Scroll", tx: 435, ty: 405, budget: 160, check: sim => sim.saveData.canGlide },
        sealGoal(1, { budget: 240 }),
        { name: "Dash Scroll", tx: 1190, ty: 265, budget: 260, check: sim => sim.saveData.canDash },
        sealGoal(2, { budget: 280 }),
        { name: "Slam Scroll", tx: 1615, ty: 385, budget: 220, check: sim => sim.saveData.canSlam },
        { name: "Whispering Bamboo", tx: 2300, ty: 340, budget: 300, check: sim => sim.player.x >= 2200 && sim.player.y <= 390 },
        sealGoal(3, { budget: 340 }),
        sealGoal(4, { budget: 340, noSlam: true }),

        // Act II
        { name: "Act I Bamboo Overlook", tx: 3830, ty: 290, budget: 320, check: sim => sim.player.x >= 3750 && sim.player.y <= 340 },
        { name: "Act I End Gate", tx: 4300, ty: 390, budget: 320, check: sim => sim.player.x >= 4200 && sim.player.y <= 430 },
        sealGoal(5, { budget: 360 }),
        { name: "Break crack1", tx: 5060, ty: 380, crack: { y: 420 }, budget: 360, check: sim => sim.saveData.brokenFloors.includes("crack1") },
        sealGoal(6, { budget: 420 }),
        sealGoal(7, { budget: 420 }),
        { name: "Break crack_catacomb", tx: 5335, ty: 740, crack: { y: 780 }, budget: 360, check: sim => sim.saveData.brokenFloors.includes("crack_catacomb") },
        sealGoal(8, { budget: 420 }),
        sealGoal(9, { budget: 420 }),
        { name: "Catacomb Updraft", tx: 5680, ty: 740, budget: 480, check: sim => sim.player.y <= 760 },
        { name: "Inkwell Upper", tx: 5060, ty: 390, budget: 520, check: sim => sim.player.y <= 410 },
        { name: "Inkwell Ledge", tx: 5560, ty: 250, budget: 360, check: sim => sim.player.x >= 5470 && sim.player.y <= 300 },
        { name: "Upper Sanctuary", tx: 6350, ty: 270, budget: 480, check: sim => sim.player.x >= 6220 && sim.player.y <= 310 },

        // Act III: Cloud-Scroll Peaks & High Pagoda Sky-Gauntlet
        sealGoal(10, { budget: 360 }),
        { name: "Cloud Bamboo Step", tx: 6570, ty: 135, budget: 320, check: sim => sim.player.y <= 175 && sim.player.x >= 6480 },
        sealGoal(11, { budget: 380 }),
        { name: "Pagoda Updraft", tx: 7415, ty: -240, budget: 480, check: sim => sim.player.x >= 7330 && sim.player.y <= -180 },
        sealGoal(13, { budget: 420 }),
        sealGoal(14, { budget: 380 }),
        sealGoal(15, { budget: 380 }),
        sealGoal(12, { budget: 420 }),

        // Act IV: Crimson Citadel & Ink Shogun
        sealGoal(16, { budget: 460 }),
        sealGoal(17, { budget: 420 }),
        sealGoal(18, { budget: 360 }),
        { name: "Break crack2", tx: 9420, ty: -170, crack: { y: -130 }, budget: 360, check: sim => sim.saveData.brokenFloors.includes("crack2") },
        sealGoal(19, { budget: 360 }),
        { name: "Enter Shogun Arena", tx: 10180, ty: -280, budget: 520, check: sim => sim.player.x >= 10050 && sim.player.y <= -240 },
        {
            name: "Defeat Ink Shogun",
            tx: 10520,
            ty: -255,
            budget: 950,
            bossFight: true,
            check: sim => sim.saveData.bossDefeated
        },
        sealGoal(20, { budget: 480 })
    ];
}

function isAnyComplete(sim) {
    return sim.saveData.seals.length === 20 && sim.saveData.bossDefeated;
}

const BASE_SNAP = new InkboundSim().cloneState();
function evaluateAny(actions, sharedSim = null) {
    const sim = sharedSim || new InkboundSim();
    sim.restoreState(BASE_SNAP);
    for (let i = 0; i < actions.length; i++) {
        sim.step(actions[i]);
        if (isAnyComplete(sim)) {
            return {
                ok: true,
                frames: i + 1,
                timeMs: Math.round(sim.saveData.runTimeMs),
                seals: sim.saveData.seals.length,
                kills: sim.saveData.kills,
                achievements: sim.saveData.achievements.length,
                actions: actions.slice(0, i + 1)
            };
        }
    }
    return { ok: false };
}

// worker loop: alternates random frame mutations with targeted RRT checkpoint re-planning
if (!isMainThread) {
    const GOALS = buildAnyGoals();
    const evalSim = new InkboundSim();
    let bestActions = null;
    let bestFrames = Infinity;
    let optimizing = false;
    let localGens = 0;

    parentPort.on("message", msg => {
        if (msg.type === "solve_init") {
            const goal = GOALS[msg.gIdx];
            const res = planSegment(msg.snap, goal, 3000, null, 2);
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
        const BATCH = 24;
        for (let b = 0; b < BATCH; b++) {
            localGens++;
            if (localGens % 18 === 0) {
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
                    if (nextGoal && nextCp) {
                        const oldLen = nextCp.frame - pick.frame;
                        if (oldLen > 12) {
                            const fasterSeg = planSegment(pick.snap, nextGoal, 900, oldLen - 1, 2);
                            if (fasterSeg && fasterSeg.acts.length < oldLen) {
                                const spliced = bestActions.slice(0, pick.frame).concat(fasterSeg.acts, bestActions.slice(nextCp.frame));
                                const res = evaluateAny(spliced, evalSim);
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
                    const res = evaluateAny(cand, evalSim);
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

// atomic write via temp file + rename so Ctrl+C never corrupts replay_any.js
function saveBestAny(res) {
    const out = {
        category: "Any% (All 20 Seals + Shogun)",
        completed: true,
        frames: res.frames,
        timeMs: res.timeMs,
        seals: res.seals,
        kills: res.kills,
        achievements: res.achievements,
        actions: res.actions
    };
    const tmp = OUT_FILE + ".tmp";
    fs.writeFileSync(tmp, "window.TAS_BOT_RUN = " + JSON.stringify(out) + ";\n");
    fs.renameSync(tmp, OUT_FILE);
}

function loadSeedAny() {
    if (!fs.existsSync(OUT_FILE)) return null;
    try {
        const box = { window: {} };
        vm.runInNewContext(fs.readFileSync(OUT_FILE, "utf8"), box);
        if (box.window.TAS_BOT_RUN && Array.isArray(box.window.TAS_BOT_RUN.actions)) {
            return evaluateAny(box.window.TAS_BOT_RUN.actions);
        }
    } catch (_) {}
    return null;
}

const workers = [];
for (let i = 0; i < NUM_WORKERS; i++) {
    workers.push(new Worker(__filename, {
        resourceLimits: { maxOldGenerationSizeMb: 420, maxYoungGenerationSizeMb: 64 }
    }));
}

let running = true;
process.on("SIGINT", () => {
    console.log("\n[Any% 8-Core Trainer] Caught ^C — latest record safely saved to inkbound/replay_any.js.");
    running = false;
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
    const GOALS = buildAnyGoals();
    let best = loadSeedAny();

    if (!best || !best.ok) {
        console.log(`[Any% 8-Core Trainer] Racing ${NUM_WORKERS} M1 cores across Acts I–IV (20 Seals + Ink Shogun)...`);
        const sim = new InkboundSim();
        const acts = [];
        let cached = {};
        try { cached = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")); } catch (_) {}

        let startIdx = 0;
        for (let gi = GOALS.length - 1; gi >= 0; gi--) {
            const entry = cached[GOALS[gi].name];
            if (entry && Array.isArray(entry.acts) && entry.snap) {
                sim.restoreState(entry.snap);
                acts.push(...entry.acts);
                startIdx = gi + 1;
                console.log(`  [CACHE] Resumed after ${GOALS[gi].name.padEnd(20)} | Total: ${acts.length}f`);
                break;
            }
        }

        let reqId = 1;
        for (let gi = startIdx; gi < GOALS.length; gi++) {
            const g = GOALS[gi];
            let seg = null;
            for (let round = 0; round < 6 && !seg; round++) {
                seg = await raceInitSegment(sim.cloneState(), gi, reqId++);
            }
            if (!seg) {
                console.error("Failed initial segment:", g.name, "at", Math.round(sim.player.x), Math.round(sim.player.y));
                for (const w of workers) w.terminate();
                process.exit(1);
            }
            sim.restoreState(seg.snap);
            acts.push(...seg.acts);
            cached[g.name] = { acts: acts.slice(), snap: sim.cloneState() };
            fs.writeFileSync(CACHE_FILE, JSON.stringify(cached));
            console.log(`  [INIT] ${g.name.padEnd(20)} | +${String(seg.acts.length).padStart(3)}f | Total: ${acts.length}f`);
        }

        best = evaluateAny(acts);
        if (!best || !best.ok) {
            console.error("Seed actions did not complete run.");
            for (const w of workers) w.terminate();
            process.exit(1);
        }
        const cleaned = evaluateAny(stripIdleFrames(best.actions, evaluateAny));
        if (cleaned && cleaned.ok && cleaned.frames < best.frames) {
            console.log(`  [IDLE CLEANER] Stripped ${best.frames - cleaned.frames} idle frames! (${best.frames}f -> ${cleaned.frames}f)`);
            best = cleaned;
        }
        saveBestAny(best);
    }

    console.log(`\n[Any% ${NUM_WORKERS}-Core Trainer] Optimizing! Record: ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s) | Press ^C to stop.\n`);
    let totalGens = 0;
    let lastGens = 0;
    let lastLog = Date.now();

    for (const w of workers) {
        w.on("message", msg => {
            if (msg.type === "stats") {
                totalGens += msg.gens;
            } else if (msg.type === "new_best" && msg.res && msg.res.ok && msg.res.frames < best.frames) {
                let candidate = msg.res;
                const trimmed = evaluateAny(stripIdleFrames(candidate.actions, evaluateAny));
                if (trimmed && trimmed.ok && trimmed.frames < candidate.frames) candidate = trimmed;
                if (candidate.frames < best.frames) {
                    best = candidate;
                    saveBestAny(best);
                    console.log(`  [Any% NEW BEST - ${msg.source}] Gen ${totalGens} | ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)`);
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
        console.log(`  ... [Any% ${NUM_WORKERS}-Core] Gen ${totalGens} (${gps}/s) | Best: ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)`);
    }, 5000);
})();
