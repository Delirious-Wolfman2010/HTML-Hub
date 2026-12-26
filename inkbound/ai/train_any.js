const fs = require("fs");
const vm = require("vm");
const { InkboundSim, WORLD, planSegment, mutateActions } = require("./planner_core");

const OUT_FILE = __dirname + "/../replay_any.js";

function buildAnyGoals() {
    const seal = id => WORLD.goldSeals.find(s => s.id === id);
    const scroll = id => WORLD.scrolls.find(s => s.id === id);
    const crack = id => WORLD.platforms.find(p => p.id === id);
    const c1 = crack("crack1"), c2 = crack("crack2");

    return [
        { name: "Seal 1", check: s => s.saveData.seals.includes(1), tx: seal(1).x, ty: seal(1).y, budget: 650 },
        { name: "Meadows Ledge", check: s => s.player.grounded && s.player.y < 320 && s.player.x > 1050 && s.player.x < 1280, tx: 1210, ty: 309, budget: 650 },
        { name: "Seal 2", check: s => s.saveData.seals.includes(2), tx: seal(2).x, ty: seal(2).y, budget: 650 },
        { name: "Seal 3", check: s => s.saveData.seals.includes(3), tx: seal(3).x, ty: seal(3).y, budget: 650 },
        { name: "Glide Scroll", check: s => s.saveData.canGlide, tx: scroll("glide").x, ty: scroll("glide").y, budget: 650 },
        { name: "Seal 4", check: s => s.saveData.seals.includes(4), tx: seal(4).x, ty: seal(4).y, budget: 650 },
        { name: "Seal 5", check: s => s.saveData.seals.includes(5), tx: seal(5).x, ty: seal(5).y, budget: 650 },
        { name: "Slam Scroll", check: s => s.saveData.canSlam, tx: scroll("slam").x, ty: scroll("slam").y, budget: 650 },
        { name: "Break Crack1", check: s => s.saveData.brokenFloors.includes("crack1"), tx: c1.x + c1.w / 2, ty: c1.y, crack: c1, budget: 650 },
        { name: "Seal 6", check: s => s.saveData.seals.includes(6), tx: seal(6).x, ty: seal(6).y, budget: 650 },
        { name: "Seal 7", check: s => s.saveData.seals.includes(7), tx: seal(7).x, ty: seal(7).y, budget: 650 },
        { name: "Exit Cavern 1", check: s => s.player.y < 380, tx: 5060, ty: 350, budget: 650 },
        { name: "Seal 8", check: s => s.saveData.seals.includes(8), tx: seal(8).x, ty: seal(8).y, budget: 650 },
        { name: "Bamboo Step 1", check: s => s.player.y < 155 && s.player.x > 6485 && s.player.x < 6660, tx: 6610, ty: 145, budget: 650 },
        { name: "Bamboo Step 2", check: s => s.player.y < 62 && s.player.x > 6755, tx: 6890, ty: 38, budget: 750 },
        { name: "Seal 9", check: s => s.saveData.seals.includes(9), tx: seal(9).x, ty: seal(9).y, budget: 650 },
        { name: "Cloud Peak Mid", check: s => s.player.x > 7200 && s.player.y < 15, tx: 7270, ty: -15, budget: 650 },
        { name: "Seal 10", check: s => s.saveData.seals.includes(10), tx: seal(10).x, ty: seal(10).y, budget: 800 },
        { name: "Dash Scroll", check: s => s.saveData.canDash, tx: scroll("dash").x, ty: scroll("dash").y, budget: 650 },
        { name: "Seal 11", check: s => s.saveData.seals.includes(11), tx: seal(11).x, ty: seal(11).y, budget: 650 },
        { name: "Seal 12", check: s => s.saveData.seals.includes(12), tx: seal(12).x, ty: seal(12).y, budget: 650 },
        { name: "Seal 13", check: s => s.saveData.seals.includes(13), tx: seal(13).x, ty: seal(13).y, budget: 650 },
        { name: "Break Crack2", check: s => s.saveData.brokenFloors.includes("crack2"), tx: c2.x + c2.w / 2, ty: c2.y, crack: c2, budget: 650 },
        { name: "Seal 14", check: s => s.saveData.seals.includes(14), tx: seal(14).x, ty: seal(14).y, budget: 650 },
        { name: "Exit Cavern 2", check: s => s.player.y < -190, tx: 9420, ty: -210, budget: 650 },
        { name: "Enter Arena", check: s => s.player.x > 9960 && s.player.grounded, tx: 10020, ty: -231, budget: 650 },
        { name: "Defeat Ink Shogun", check: s => s.boss.hp <= 0, tx: 10520, ty: -255, bossFight: true, budget: 1100 },
        { name: "Seal 15 (15/15)", check: s => s.saveData.seals.includes(15), tx: seal(15).x, ty: seal(15).y, budget: 650 }
    ];
}

function evaluateAny(actions) {
    const sim = new InkboundSim();
    for (let i = 0; i < actions.length; i++) {
        sim.step(actions[i]);
        if (sim.saveData.seals.length === 15) {
            return { ok: true, frames: i + 1, timeMs: Math.round(sim.saveData.runTimeMs), sim, actions: actions.slice(0, i + 1) };
        }
    }
    return { ok: false };
}

function saveBest(res) {
    const out = {
        completed: true,
        frames: res.frames,
        timeMs: res.timeMs,
        seals: res.sim.saveData.seals.length,
        achievements: res.sim.saveData.achievements.length,
        actions: res.actions
    };
    const tmp = OUT_FILE + ".tmp";
    fs.writeFileSync(tmp, "window.TAS_BOT_RUN = " + JSON.stringify(out) + ";\n");
    fs.renameSync(tmp, OUT_FILE);
}

function loadSeed() {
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

let running = true;
process.on("SIGINT", () => {
    console.log("\n[Any% Trainer] Caught ^C — latest record safely saved to inkbound/replay_any.js.");
    running = false;
    process.exit(0);
});

(async function main() {
    const GOALS = buildAnyGoals();
    let best = loadSeed();

    console.log("[Any% Trainer] Running high-speed 6-restart RRT sprint build to beat previous seed...");
    const sim = new InkboundSim();
    const acts = [];
    let freshOk = true;
    for (const g of GOALS) {
        const seg = planSegment(sim.cloneState(), g, 2500, null, 6) || planSegment(sim.cloneState(), g, 8000, null, 15);
        if (!seg) { console.log("  [ANY% INIT MISS]", g.name); freshOk = false; break; }
        console.log(`  [ANY% INIT] ${g.name.padEnd(20)} | +${String(seg.acts.length).padStart(4)}f | Total: ${acts.length + seg.acts.length}f`);
        sim.restoreState(seg.snap);
        acts.push(...seg.acts);
    }
    if (freshOk) {
        const freshRes = evaluateAny(acts);
        if (freshRes.ok && (!best || !best.ok || freshRes.frames < best.frames)) {
            best = freshRes;
            saveBest(best);
            console.log(`[Any% Trainer] New Speed-Sprint Seed: ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)!`);
        }
    }

    if (!best || !best.ok) {
        console.error("Failed to build initial Any% route.");
        process.exit(1);
    }

    console.log(`\n[Any% Trainer] Grinding! Current Best: ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s) | Press ^C to stop.\n`);
    let gen = 0, lastLog = Date.now(), lastGen = 0;

    while (running) {
        gen++;
        if (gen % 12 === 0) {
            await new Promise(r => setImmediate(r));
            const sim = new InkboundSim();
            const checkpoints = [{ gIdx: -1, frame: 0, snap: sim.cloneState() }];
            let gIdx = 0;
            for (let f = 0; f < best.actions.length && gIdx < GOALS.length; f++) {
                sim.step(best.actions[f]);
                while (gIdx < GOALS.length && GOALS[gIdx].check(sim)) {
                    checkpoints.push({ gIdx, frame: f + 1, snap: sim.cloneState() });
                    gIdx++;
                }
            }
            if (checkpoints.length > 2) {
                const startIdx = Math.floor(Math.random() * (checkpoints.length - 1));
                const spanGoals = Math.random() < 0.45 ? 2 : 1;
                const endIdx = Math.min(checkpoints.length - 1, startIdx + spanGoals);
                const startCp = checkpoints[startIdx];
                const endCp = checkpoints[endIdx];
                const oldLen = endCp.frame - startCp.frame;
                if (oldLen > 12 && endIdx > startIdx) {
                    let curSnap = startCp.snap;
                    let newActs = [];
                    let ok = true;
                    for (let k = startCp.gIdx + 1; k <= endCp.gIdx; k++) {
                        const remBudget = (oldLen - 1) - newActs.length;
                        if (remBudget <= 5) { ok = false; break; }
                        const seg = planSegment(curSnap, GOALS[k], 1400, remBudget, 3);
                        if (!seg) { ok = false; break; }
                        curSnap = seg.snap;
                        newActs.push(...seg.acts);
                    }
                    if (ok && newActs.length < oldLen) {
                        const spliced = best.actions.slice(0, startCp.frame).concat(newActs, best.actions.slice(endCp.frame));
                        const res = evaluateAny(spliced);
                        if (res.ok && res.frames < best.frames) {
                            best = res;
                            saveBest(best);
                            console.log(`  [NEW BEST - RRT] Gen ${gen} | ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)`);
                        }
                    }
                }
            }
        } else {
            let cand = mutateActions(best.actions);
            if (Math.random() < 0.4) cand = mutateActions(cand);
            if (cand.length <= best.frames) {
                const res = evaluateAny(cand);
                if (res.ok && res.frames < best.frames) {
                    best = res;
                    saveBest(best);
                    console.log(`  [NEW BEST - MUT] Gen ${gen} | ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)`);
                }
            }
        }

        if (Date.now() - lastLog > 5000) {
            const gps = Math.round((gen - lastGen) / ((Date.now() - lastLog) / 1000));
            lastLog = Date.now();
            lastGen = gen;
            console.log(`  ... [Any%] Gen ${gen} (${gps}/s) | Best: ${best.frames}f (${(best.timeMs / 1000).toFixed(3)}s)`);
        }
    }
})();
