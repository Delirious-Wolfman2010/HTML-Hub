// optimizer.js - early RRT pathfinder + brute-force frame trimmer for Any%
// built this before switching to macro-tree search in planner_core.js
const fs = require("fs");
const { InkboundSim, WORLD } = require("./sim");

function buildGoals() {
    const seal = id => WORLD.goldSeals.find(s => s.id === id);
    const scroll = id => WORLD.scrolls.find(s => s.id === id);
    const crack = id => WORLD.platforms.find(p => p.id === id);

    const c1 = crack("crack1");
    const c2 = crack("crack2");

    return [
        { name: "Seal 1", check: s => s.saveData.seals.includes(1), tx: seal(1).x, ty: seal(1).y, budget: 450 },
        { name: "Seal 2", check: s => s.saveData.seals.includes(2), tx: seal(2).x, ty: seal(2).y, budget: 600 },
        { name: "Seal 3", check: s => s.saveData.seals.includes(3), tx: seal(3).x, ty: seal(3).y, budget: 600 },
        { name: "Glide Scroll", check: s => s.saveData.canGlide, tx: scroll("glide").x, ty: scroll("glide").y, budget: 450 },
        { name: "Seal 4", check: s => s.saveData.seals.includes(4), tx: seal(4).x, ty: seal(4).y, budget: 500 },
        { name: "Seal 5", check: s => s.saveData.seals.includes(5), tx: seal(5).x, ty: seal(5).y, budget: 750 },
        { name: "Slam Scroll", check: s => s.saveData.canSlam, tx: scroll("slam").x, ty: scroll("slam").y, budget: 700 },
        { name: "Break Crack1", check: s => s.saveData.brokenFloors.includes("crack1"), tx: c1.x + c1.w / 2, ty: c1.y, crack: c1, budget: 700 },
        { name: "Seal 6", check: s => s.saveData.seals.includes(6), tx: seal(6).x, ty: seal(6).y, budget: 650 },
        { name: "Seal 7", check: s => s.saveData.seals.includes(7), tx: seal(7).x, ty: seal(7).y, budget: 650 },
        { name: "Exit Cavern 1", check: s => s.player.y < 380, tx: 5060, ty: 350, budget: 700 },
        { name: "Seal 8", check: s => s.saveData.seals.includes(8), tx: seal(8).x, ty: seal(8).y, budget: 1100 },
        { name: "Seal 9", check: s => s.saveData.seals.includes(9), tx: seal(9).x, ty: seal(9).y, budget: 650 },
        { name: "Seal 10", check: s => s.saveData.seals.includes(10), tx: seal(10).x, ty: seal(10).y, budget: 800 },
        { name: "Dash Scroll", check: s => s.saveData.canDash, tx: scroll("dash").x, ty: scroll("dash").y, budget: 550 },
        { name: "Seal 11", check: s => s.saveData.seals.includes(11), tx: seal(11).x, ty: seal(11).y, budget: 550 },
        { name: "Seal 12", check: s => s.saveData.seals.includes(12), tx: seal(12).x, ty: seal(12).y, budget: 700 },
        { name: "Seal 13", check: s => s.saveData.seals.includes(13), tx: seal(13).x, ty: seal(13).y, budget: 550 },
        { name: "Break Crack2", check: s => s.saveData.brokenFloors.includes("crack2"), tx: c2.x + c2.w / 2, ty: c2.y, crack: c2, budget: 700 },
        { name: "Seal 14", check: s => s.saveData.seals.includes(14), tx: seal(14).x, ty: seal(14).y, budget: 550 },
        { name: "Exit Cavern 2", check: s => s.player.y < -190, tx: 9420, ty: -210, budget: 700 },
        { name: "Defeat Ink Shogun", check: s => s.boss.hp <= 0, tx: 10520, ty: -255, budget: 2000 },
        { name: "Seal 15 (15/15)", check: s => s.saveData.seals.includes(15), tx: seal(15).x, ty: seal(15).y, budget: 500 }
    ];
}

// reactive controller that picks a 10-bit input mask toward the active sub-target
function steerStep(sim, goal, subTarget, cfg, f) {
    const p = sim.player, sd = sim.saveData;
    let tx = subTarget ? subTarget.x : goal.tx;
    let ty = subTarget ? subTarget.y : goal.ty;

    if (!subTarget && goal.crack) {
        tx = goal.crack.x + goal.crack.w / 2;
        ty = goal.crack.y - 70;
    } else if (!subTarget && goal.name === "Defeat Ink Shogun" && sim.boss.hp > 0) {
        const b = sim.boss;
        if (b.hurtTimer > 0) { tx = b.x < 10440 ? 10680 : 10180; ty = -230; }
        else { tx = b.x + b.vx * 8; ty = b.y - 75; }
    } else if (!subTarget && p.y > goal.ty + 110 && sd.canGlide) {
        // seek nearest updraft when climbing high vertically
        let bestU = null, bestD = Infinity;
        for (const u of WORLD.updrafts) {
            if (p.y >= u.y && p.y <= u.y + u.h + 40) {
                const ux = u.x + u.w / 2;
                const d = Math.abs(ux - p.x);
                if (d < 750 && d < bestD) { bestD = d; bestU = ux; }
            }
        }
        if (bestU !== null) tx = bestU;
    }

    const dx = tx - p.x, dy = ty - p.y, dir = dx >= 0 ? 1 : -1;
    let mask = 0;
    if (Math.abs(dx) > 6) mask |= dir > 0 ? 2 : 1;

    const unlockedCel = sd.seals.length >= 15;
    const plats = [...WORLD.platforms.filter(pl => !pl.celestial || unlockedCel), ...sim.movingPlatforms];
    let curPlat = null;
    for (const pl of plats) {
        if (pl.id && sd.brokenFloors.includes(pl.id)) continue;
        if (p.x >= pl.x - 16 && p.x <= pl.x + pl.w + 16 && Math.abs((p.y + p.h / 2) - pl.y) < 10) { curPlat = pl; break; }
    }
    const distToEdge = curPlat ? (dir > 0 ? (curPlat.x + curPlat.w) - p.x : p.x - curPlat.x) : 999;
    const enemyAhead = sim.enemies.some(e => e.alive && Math.abs(e.y - p.y) < 42 && (e.x - p.x) * dir > 0 && (e.x - p.x) * dir < 105);

    const inUpdraft = WORLD.updrafts.some(u => p.x > u.x && p.x < u.x + u.w && p.y > u.y && p.y < u.y + u.h);
    const wantJump = (p.grounded || p.coyoteTimer > 0) && (
        (curPlat && distToEdge <= cfg.edgeLead) ||
        (dy < cfg.jumpDy && Math.abs(dx) < cfg.aboveDx) ||
        enemyAhead ||
        (Math.abs(p.vx) < 0.2 && Math.abs(dx) > 20) ||
        (goal.crack && Math.abs(p.x - (goal.crack.x + goal.crack.w / 2)) < goal.crack.w * 0.45 && Math.abs(p.y - goal.crack.y) < 50)
    );
    const holdJump = !p.grounded && p.vy < -1.8 && (dy < 15 || Math.abs(dx) > 55);
    const wantGlide = (!cfg.noGlide || (inUpdraft && dy < -20)) && sd.canGlide && !p.grounded && p.vy > -1.5 && (dy < cfg.glideDy || Math.abs(dx) > cfg.glideDx || inUpdraft);

    if (wantJump || holdJump) mask |= 4;
    else if (wantGlide) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
    if (sd.canDash && p.dashCooldown <= 0 && !p.grounded && Math.abs(dx) > 95 && Math.abs(dy) < 95 && (f % cfg.dashMod === 0)) mask |= 8;
    if (sd.canSlam && !p.grounded && goal.crack) {
        const c = goal.crack;
        if (p.x > c.x + 8 && p.x < c.x + c.w - 8 && p.y < c.y - 22 && p.y > c.y - 180) mask |= 16;
    }
    return mask;
}

// novelty-guided RRT search: mixes greedy best-distance picks with least-visited grid cells
function planSegment(startSnap, goal, maxIters = 4000) {
    const sim = new InkboundSim();
    sim.restoreState(startSnap);
    const visits = new Map();
    const cellKey = (x, y) => Math.floor(x / 100) + "," + Math.floor(y / 80);
    visits.set(cellKey(sim.player.x, sim.player.y), 1);

    const scoreDist = (p) => Math.hypot(goal.tx - p.x, (goal.ty - p.y) * (p.y > goal.ty + 100 ? 3.5 : 1.2));
    const tree = [{ snap: sim.cloneState(), acts: [], dist: scoreDist(sim.player) }];
    let bestSolved = null;

    for (let iter = 0; iter < maxIters; iter++) {
        if (bestSolved && iter > 500) break;
        let parent = tree[0];
        if (iter > 0) {
            if (Math.random() < 0.45) {
                const sorted = [...tree].sort((a, b) => a.dist - b.dist);
                parent = sorted[Math.floor(Math.random() * Math.min(4, sorted.length))];
            } else {
                let bestNov = Infinity;
                for (let k = 0; k < 8; k++) {
                    const cand = tree[Math.floor(Math.random() * tree.length)];
                    const v = (visits.get(cellKey(cand.snap.player.x, cand.snap.player.y)) || 0) + Math.random() * 1.5;
                    if (v < bestNov) { bestNov = v; parent = cand; }
                }
            }
        }
        const limit = bestSolved ? Math.min(goal.budget, bestSolved.acts.length - 1) : goal.budget;
        if (parent.acts.length >= limit) continue;

        sim.restoreState(parent.snap);
        const startDeaths = parent.snap.saveData.deaths;
        const startDmg = parent.snap.saveData.damageTaken;

        const useSub = iter > 20 && Math.random() < 0.75;
        const subTarget = useSub ? {
            x: (Math.random() < 0.5 ? sim.player.x : (sim.player.x + goal.tx) * 0.5) + (Math.random() - 0.5) * 750,
            y: (Math.random() < 0.5 ? sim.player.y : (sim.player.y + goal.ty) * 0.5) + (Math.random() - 0.5) * 600
        } : null;

        const cfg = {
            noGlide: (goal.ty > sim.player.y + 80) && Math.random() < 0.7,
            edgeLead: 6 + Math.floor(Math.random() * 48),
            jumpDy: -14 - Math.floor(Math.random() * 42),
            aboveDx: 80 + Math.floor(Math.random() * 220),
            glideDy: -30 + Math.floor(Math.random() * 160),
            glideDx: 45 + Math.floor(Math.random() * 170),
            dashMod: 12 + Math.floor(Math.random() * 36)
        };

        const horizon = Math.min(useSub ? 150 : 320, limit - parent.acts.length);
        const seg = [];
        for (let f = 0; f < horizon; f++) {
            const act = steerStep(sim, goal, subTarget, cfg, parent.acts.length + f);
            seg.push(act);
            sim.step(act);
            if (sim.saveData.deaths > startDeaths) break;
            if (goal.check(sim)) {
                const fullActs = [...parent.acts, ...seg];
                if (!bestSolved || fullActs.length < bestSolved.acts.length) {
                    bestSolved = { snap: sim.cloneState(), acts: fullActs, dist: 0 };
                }
                break;
            }
        }

        if (!bestSolved && sim.saveData.deaths === startDeaths && sim.saveData.damageTaken <= startDmg) {
            const ck = cellKey(sim.player.x, sim.player.y);
            visits.set(ck, (visits.get(ck) || 0) + 1);
            tree.push({ snap: sim.cloneState(), acts: [...parent.acts, ...seg], dist: scoreDist(sim.player) });
            if (tree.length > 160) tree.splice(1 + Math.floor(Math.random() * 40), 1);
        }
    }
    return bestSolved;
}

// greedy sliding-window frame deletion: cuts 16->8->4->2->1 frame chunks if run still finishes
function optimizeActions(actions) {
    let best = [...actions];
    const verify = (seq) => {
        const s = new InkboundSim();
        for (let i = 0; i < seq.length; i++) {
            s.step(seq[i]);
            if (s.saveData.seals.length === 15) return { ok: true, len: i + 1, sim: s, acts: seq.slice(0, i + 1) };
        }
        return { ok: false };
    };

    for (const chunk of [16, 8, 4, 2, 1]) {
        let idx = 0;
        while (idx + chunk < best.length) {
            const cand = best.slice(0, idx).concat(best.slice(idx + chunk));
            const res = verify(cand);
            if (res.ok) {
                best = res.acts;
            } else {
                idx += Math.max(1, Math.floor(chunk / 2));
            }
        }
    }
    return verify(best);
}

function run() {
    const t0 = Date.now();
    const GOALS = buildGoals();
    const sim = new InkboundSim();
    const actions = [];

    for (const goal of GOALS) {
        const solved = planSegment(sim.cloneState(), goal, 4000);
        if (!solved) {
            console.log(`Failed at [${goal.name}] (pos: ${Math.round(sim.player.x)}, ${Math.round(sim.player.y)})`);
            break;
        }
        sim.restoreState(solved.snap);
        actions.push(...solved.acts);
        console.log(`  [OK] ${goal.name.padEnd(20)} | +${String(solved.acts.length).padStart(4)}f | Total: ${String(actions.length).padStart(5)}f (${(actions.length / 60).toFixed(2)}s) | Seals: ${sim.saveData.seals.length}/15`);
    }

    if (sim.saveData.seals.length === 15) {
        console.log("\nCompressing replay frames...");
        const opt = optimizeActions(actions);
        const finalActs = opt.ok ? opt.acts : actions;
        const finalSim = new InkboundSim();
        for (const a of finalActs) finalSim.step(a);

        const out = {
            completed: finalSim.saveData.seals.length === 15,
            frames: finalActs.length,
            timeMs: Math.round(finalSim.saveData.runTimeMs),
            seals: finalSim.saveData.seals.length,
            achievements: finalSim.saveData.achievements.length,
            actions: finalActs
        };
        fs.writeFileSync(__dirname + "/../replay_any.js", "window.TAS_BOT_RUN = " + JSON.stringify(out) + ";\n");
        console.log(`\nSaved to inkbound/replay_any.js in ${((Date.now() - t0) / 1000).toFixed(2)}s!`);
        console.log(`Frames: ${out.frames} | Time: ${(out.timeMs / 1000).toFixed(2)}s | Seals: ${out.seals}/15 | Achievements: ${out.achievements}`);
    }
}

run();
