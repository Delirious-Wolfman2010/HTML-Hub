// planner.js - first standalone RRT prototype before adding frame compression
// kept around as a clean reference for how novelty-guided tree expansion works
const { InkboundSim, WORLD } = require("./sim");

// high-level goals only (RRT sub-goal sampling handles geometry & pits automatically)
const GOALS = [
    { name: "Seal 1", check: s => s.saveData.seals.includes(1), tx: 850, ty: 340, budget: 450 },
    { name: "Seal 2", check: s => s.saveData.seals.includes(2), tx: 1550, ty: 175, budget: 600 },
    { name: "Seal 3", check: s => s.saveData.seals.includes(3), tx: 2590, ty: 240, budget: 600 },
    { name: "Glide Scroll", check: s => s.saveData.canGlide, tx: 2950, ty: 155, budget: 450 },
    { name: "Seal 4", check: s => s.saveData.seals.includes(4), tx: 3325, ty: 110, budget: 500 },
    { name: "Seal 5", check: s => s.saveData.seals.includes(5), tx: 4650, ty: 350, budget: 750 },
    { name: "Slam Scroll", check: s => s.saveData.canSlam, tx: 5560, ty: 235, budget: 700 },
    { name: "Break Crack1", check: s => s.saveData.brokenFloors.includes("crack1"), tx: 5060, ty: 440, budget: 600 },
    { name: "Seal 6", check: s => s.saveData.seals.includes(6), tx: 4680, ty: 720, budget: 650 },
    { name: "Seal 7", check: s => s.saveData.seals.includes(7), tx: 5580, ty: 720, budget: 650 },
    { name: "Seal 8", check: s => s.saveData.seals.includes(8), tx: 6580, ty: 235, budget: 1100 },
    { name: "Seal 9", check: s => s.saveData.seals.includes(9), tx: 6890, ty: 0, budget: 650 },
    { name: "Seal 10", check: s => s.saveData.seals.includes(10), tx: 7660, ty: -100, budget: 800 },
    { name: "Dash Scroll", check: s => s.saveData.canDash, tx: 8160, ty: -175, budget: 550 },
    { name: "Seal 11", check: s => s.saveData.seals.includes(11), tx: 8345, ty: -220, budget: 550 },
    { name: "Seal 12", check: s => s.saveData.seals.includes(12), tx: 8890, ty: -250, budget: 700 },
    { name: "Seal 13", check: s => s.saveData.seals.includes(13), tx: 9150, ty: -190, budget: 550 },
    { name: "Break Crack2", check: s => s.saveData.brokenFloors.includes("crack2"), tx: 9420, ty: -100, budget: 600 },
    { name: "Seal 14", check: s => s.saveData.seals.includes(14), tx: 9420, ty: 65, budget: 550 },
    { name: "Defeat Ink Shogun", check: s => s.boss.hp <= 0, tx: 10520, ty: -255, budget: 1800 },
    { name: "Seal 15 (15/15)", check: s => s.saveData.seals.includes(15), tx: 10420, ty: -285, budget: 500 }
];

function steerStep(sim, goal, subTarget, cfg, f) {
    const p = sim.player, sd = sim.saveData;
    let tx = subTarget ? subTarget.x : goal.tx;
    let ty = subTarget ? subTarget.y : goal.ty;

    if (!subTarget && goal.name === "Defeat Ink Shogun" && sim.boss.hp > 0) {
        const b = sim.boss;
        if (b.hurtTimer > 0) { tx = b.x < 10440 ? 10680 : 10180; ty = -230; }
        else { tx = b.x + b.vx * 8; ty = b.y - 75; }
    }

    const dx = tx - p.x, dy = ty - p.y, dir = dx >= 0 ? 1 : -1;
    let mask = 0;
    if (Math.abs(dx) > 8) mask |= dir > 0 ? 2 : 1;

    const unlockedCel = sd.seals.length >= 15;
    const plats = [...WORLD.platforms.filter(pl => !pl.celestial || unlockedCel), ...sim.movingPlatforms];
    let curPlat = null;
    for (const pl of plats) {
        if (pl.id && sd.brokenFloors.includes(pl.id)) continue;
        if (p.x >= pl.x - 16 && p.x <= pl.x + pl.w + 16 && Math.abs((p.y + p.h / 2) - pl.y) < 10) { curPlat = pl; break; }
    }
    const distToEdge = curPlat ? (dir > 0 ? (curPlat.x + curPlat.w) - p.x : p.x - curPlat.x) : 999;
    const enemyAhead = sim.enemies.some(e => e.alive && Math.abs(e.y - p.y) < 42 && (e.x - p.x) * dir > 0 && (e.x - p.x) * dir < 105);

    const wantJump = (p.grounded || p.coyoteTimer > 0) && ((curPlat && distToEdge <= cfg.edgeLead) || (dy < cfg.jumpDy && Math.abs(dx) < cfg.aboveDx) || enemyAhead || (Math.abs(p.vx) < 0.2 && Math.abs(dx) > 20));
    const holdJump = !p.grounded && p.vy < -1.8 && (dy < 15 || Math.abs(dx) > 55);
    const wantGlide = !cfg.noGlide && sd.canGlide && !p.grounded && p.vy > -1.5 && (dy < cfg.glideDy || Math.abs(dx) > cfg.glideDx);

    if (wantJump || holdJump) mask |= 4;
    else if (wantGlide) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
    if (sd.canDash && p.dashCooldown <= 0 && !p.grounded && Math.abs(dx) > 110 && Math.abs(dy) < 95 && (f % cfg.dashMod === 0)) mask |= 8;
    if (sd.canSlam && !p.grounded && goal.name.includes("Crack") && Math.abs(dx) < 36 && p.y < ty - 25) mask |= 16;
    return mask;
}

function solveCourse() {
    const sim = new InkboundSim();
    const actions = [];
    const t0 = Date.now();

    for (const goal of GOALS) {
        const visits = new Map();
        const cellKey = (x, y) => Math.floor(x / 120) + "," + Math.floor(y / 90);
        visits.set(cellKey(sim.player.x, sim.player.y), 1);
        const tree = [{ snap: sim.cloneState(), acts: [], dist: Math.hypot(goal.tx - sim.player.x, (goal.ty - sim.player.y) * (sim.player.y > goal.ty + 120 ? 3.5 : 1.2)) }];
        let solvedNode = null;

        for (let iter = 0; iter < 1500 && !solvedNode; iter++) {
            // novelty-guided RRT: mixes least-visited grid cells (escapes pits) with goal proximity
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
            if (parent.acts.length >= goal.budget) continue;

            sim.restoreState(parent.snap);
            const startDeaths = parent.snap.saveData.deaths;
            const startDmg = parent.snap.saveData.damageTaken;

            // first 25 iters aim straight at goal; after that sample random sub-waypoints
            const useSub = iter > 25 && Math.random() < 0.75;
            const subTarget = useSub ? {
                x: (Math.random() < 0.5 ? sim.player.x : (sim.player.x + goal.tx) * 0.5) + (Math.random() - 0.5) * 700,
                y: (Math.random() < 0.5 ? sim.player.y : (sim.player.y + goal.ty) * 0.5) + (Math.random() - 0.5) * 550
            } : null;

            const cfg = {
                noGlide: (goal.ty > sim.player.y + 80) && Math.random() < 0.7,
                edgeLead: 8 + Math.floor(Math.random() * 44),
                jumpDy: -16 - Math.floor(Math.random() * 40),
                aboveDx: 90 + Math.floor(Math.random() * 210),
                glideDy: -30 + Math.floor(Math.random() * 160),
                glideDx: 45 + Math.floor(Math.random() * 170),
                dashMod: 20 + Math.floor(Math.random() * 45)
            };

            const horizon = Math.min(useSub ? 150 : 320, goal.budget - parent.acts.length);
            const seg = [];
            for (let f = 0; f < horizon; f++) {
                const act = steerStep(sim, goal, subTarget, cfg, parent.acts.length + f);
                seg.push(act);
                sim.step(act);
                if (sim.saveData.deaths > startDeaths) break;
                if (goal.check(sim)) {
                    solvedNode = { snap: sim.cloneState(), acts: [...parent.acts, ...seg], dist: 0 };
                    break;
                }
            }

            if (!solvedNode && sim.saveData.deaths === startDeaths && sim.saveData.damageTaken <= startDmg) {
                const ck = cellKey(sim.player.x, sim.player.y);
                visits.set(ck, (visits.get(ck) || 0) + 1);
                const d = Math.hypot(goal.tx - sim.player.x, (goal.ty - sim.player.y) * (sim.player.y > goal.ty + 120 ? 3.5 : 1.2));
                tree.push({ snap: sim.cloneState(), acts: [...parent.acts, ...seg], dist: d });
                if (tree.length > 140) tree.splice(1 + Math.floor(Math.random() * 40), 1);
            }
        }

        if (!solvedNode) {
            tree.sort((a, b) => a.dist - b.dist);
            const best = tree[0];
            console.log("Stopped at [" + goal.name + "] (best dist: " + Math.round(best.dist) + "px, pos: " + Math.round(best.snap.player.x) + ", " + Math.round(best.snap.player.y) + ")");
            actions.push(...best.acts);
            break;
        }
        sim.restoreState(solvedNode.snap);
        actions.push(...solvedNode.acts);
        console.log("  [OK] " + goal.name.padEnd(20) + " | +" + String(solvedNode.acts.length).padStart(4) + "f | Total: " + String(actions.length).padStart(5) + "f (" + (actions.length/60).toFixed(1) + "s) | Seals: " + sim.saveData.seals.length + "/15");
    }

    console.log("\nRRT Planner finished in " + ((Date.now() - t0)/1000).toFixed(2) + "s | Seals: " + sim.saveData.seals.length + "/15 | Frames: " + actions.length);
    return { sim, actions };
}

if (require.main === module) solveCourse();
module.exports = { solveCourse };
