// planner_core.js - shared macro-tree search + genetic frame mutator used by train_any and train_100
// switching from per-frame branching to 8-22f action macros made the solver ~10x faster
const { InkboundSim, WORLD } = require("./sim");

function goalDistance(sim, goal) {
    if (goal.check(sim)) return 0;
    const p = sim.player;
    if (goal.bossFight) {
        const b = sim.boss;
        return b.hp * 260 + Math.hypot(b.x - p.x, (b.y - 45) - p.y);
    }
    const dx = goal.tx - p.x;
    const dy = goal.ty - p.y;
    let d = Math.hypot(dx, dy);
    if (goal.crack) {
        if (p.y > goal.crack.y + 40) d += 600;
        else if (Math.abs(dx) < 55 && p.y < goal.crack.y - 30) d -= 40;
    }
    if (!goal.allowIdle && p.idleTimer > 6) {
        d += p.idleTimer * 45;
    }
    return d;
}

// picks a multi-frame movement macro biased toward the target + boss stomp logic
function chooseSpeedMacro(sim, goal) {
    if (goal.bossFight) {
        const p = sim.player, b = sim.boss;
        const targetX = b.hurtTimer > 12 ? (b.x > 10380 ? 10020 : 10720) : b.x + b.vx * 6;
        const dx = targetX - p.x;
        const dir = dx > 12 ? 2 : (dx < -12 ? 1 : 0);
        if (b.hurtTimer <= 4 && Math.abs(b.x - p.x) < 42 && p.y < b.y - 35 && p.vy >= -2) {
            return { mask: dir | 16, dur: 4 };
        }
        if (p.grounded && (Math.abs(b.x - p.x) < 160 || p.y >= b.y - 25)) {
            return { mask: dir | 4, dur: 18 };
        }
        if (!p.grounded && p.vy > 1 && p.y > b.y - 90 && Math.abs(b.x - p.x) < 120) {
            return { mask: dir | 4, dur: 6 };
        }
        return { mask: dir | (Math.abs(dx) > 180 && p.dashCooldown <= 0 ? 8 : 0), dur: 5 };
    }
    const p = sim.player;
    const sd = sim.saveData;
    const dx = goal.tx - p.x;
    const dy = goal.ty - p.y;
    const dir = dx >= 0 ? 2 : 1;
    const r = Math.random();

    if (goal.crack && Math.abs(dx) < 55 && p.y < goal.crack.y - 35 && sd.canSlam && !p.grounded) {
        return { mask: 16, dur: 14 };
    }
    // glide across wide horizontal gaps
    if (sd.canGlide && !p.grounded && Math.abs(dx) > 140 && p.vy > -1 && r < 0.72) {
        return { mask: dir | 4, dur: 16 };
    }
    // high-speed dash sprint whenever cooldown is ready
    if (sd.canDash && p.dashCooldown <= 0 && Math.abs(dx) > 90 && r < 0.45) {
        return { mask: dir | 8, dur: 10 };
    }
    // full-height apex jump + glide toward target
    if (p.grounded && dy < -45 && r < 0.65) {
        return { mask: dir | 4, dur: 20 };
    }
    if (p.grounded && (dy < -25 || Math.abs(dx) > 120) && r < 0.45) {
        return { mask: dir | 4, dur: sd.canGlide ? 22 : 18 };
    }
    // boss stomp blitz
    if (goal.name === "Defeat Ink Shogun") {
        const b = sim.boss;
        const bDir = b.x >= p.x ? 2 : 1;
        if (Math.abs(b.x - p.x) < 60 && p.y < b.y - 25 && sd.canSlam && !p.grounded) {
            return { mask: bDir | 16, dur: 10 };
        }
        return { mask: bDir | (Math.random() < 0.55 ? 4 : 0) | (sd.canDash && p.dashCooldown <= 0 ? 8 : 0), dur: 12 };
    }

    const dirs = Math.abs(dx) < 10 ? [0, 1, 2] : [dir, dir, dir, dir, 1, 2];
    const d = dirs[Math.floor(Math.random() * dirs.length)];
    const j = Math.random() < 0.45 ? 4 : 0;
    const da = (sd.canDash && p.dashCooldown <= 0 && Math.random() < 0.25) ? 8 : 0;
    const sl = (!goal.noSlam && sd.canSlam && !p.grounded && dy > 40 && Math.random() < 0.22) ? 16 : 0;
    return { mask: d | j | da | sl, dur: 8 + Math.floor(Math.random() * 14) };
}

function planSingleTree(startSnap, goal, maxIters, maxTotalFrames) {
    const startSim = new InkboundSim();
    startSim.restoreState(startSnap);
    if (goal.check(startSim)) return { snap: startSnap, acts: [], dist: 0 };

    const startDeaths = startSim.saveData.deaths;
    const startDmg = startSim.saveData.damageTaken;

    const sim = new InkboundSim();
    const nodes = [{
        snap: startSnap,
        parent: -1,
        acts: [],
        depth: 0,
        dist: goalDistance(startSim, goal)
    }];
    let bestIdx = 0;

    for (let it = 0; it < maxIters; it++) {
        let idx;
        if (Math.random() < 0.72) {
            idx = bestIdx;
            for (let k = 0; k < 4; k++) {
                const cand = Math.floor(Math.random() * nodes.length);
                if (nodes[cand].dist + nodes[cand].depth * 0.45 < nodes[idx].dist + nodes[idx].depth * 0.45) idx = cand;
            }
        } else {
            idx = Math.floor(Math.random() * nodes.length);
        }

        const parent = nodes[idx];
        if (parent.depth >= goal.budget) continue;
        if (maxTotalFrames && parent.depth >= maxTotalFrames) continue;

        sim.restoreState(parent.snap);

        const macro = chooseSpeedMacro(sim, goal);
        const stepActs = [];
        let solved = false;
        let dead = false;

        for (let f = 0; f < macro.dur; f++) {
            const m = (f > 0 && (macro.mask & 8)) ? (macro.mask & ~8) : macro.mask;
            sim.step(m);
            stepActs.push(m);
            if (!goal.allowDeath && sim.saveData.deaths > startDeaths) { dead = true; break; }
            if (goal.noDamage && sim.saveData.damageTaken > startDmg) { dead = true; break; }
            if (goal.check(sim)) { solved = true; break; }
        }
        if (dead) continue;

        const newDepth = parent.depth + stepActs.length;
        if (maxTotalFrames && newDepth > maxTotalFrames) continue;

        const newDist = solved ? 0 : goalDistance(sim, goal);
        const newNode = { snap: sim.cloneState(), parent: idx, acts: stepActs, depth: newDepth, dist: newDist };
        const newIdx = nodes.push(newNode) - 1;

        if (solved) {
            const chain = [];
            let cur = newIdx;
            while (cur > 0) {
                chain.push(nodes[cur].acts);
                cur = nodes[cur].parent;
            }
            chain.reverse();
            return { snap: newNode.snap, acts: [].concat(...chain), dist: 0 };
        }

        if (newDist + newDepth * 0.35 < nodes[bestIdx].dist + nodes[bestIdx].depth * 0.35) {
            bestIdx = newIdx;
        }
    }
    return null;
}

function planSegment(startSnap, goal, maxIters = 1500, maxTotalFrames = null, restarts = 1) {
    if (goal.bossFight) {
        const sim = new InkboundSim();
        sim.restoreState(startSnap);
        const acts = [];
        let jumpHold = 0;
        const limit = maxTotalFrames || goal.budget || 900;
        for (let f = 0; f < limit; f++) {
            const p = sim.player, b = sim.boss;
            if (p.grounded && b.hurtTimer <= 10) jumpHold = 20;
            const aimX = b.hurtTimer > 12 ? (b.x > 10380 ? b.x - 160 : b.x + 160) : b.x + b.vx * 4;
            const dx = aimX - p.x;
            const dir = dx > 4 ? 2 : (dx < -4 ? 1 : 0);
            const wantJump = jumpHold > 0;
            if (jumpHold > 0) jumpHold--;
            const wantDash = Math.abs(dx) > 150 && p.dashCooldown <= 0;
            const mask = dir | (wantJump ? 4 : 0) | (wantDash ? 8 : 0);
            acts.push(mask);
            sim.step(mask);
            if (goal.check(sim)) return { acts, snap: sim.cloneState() };
        }
        return null;
    }
    let best = null;
    let cap = maxTotalFrames;
    for (let r = 0; r < restarts; r++) {
        const res = planSingleTree(startSnap, goal, maxIters, cap);
        if (res && (!best || res.acts.length < best.acts.length)) {
            best = res;
            cap = res.acts.length - 1;
        }
    }
    return best;
}

// evolutionary mutator: deletes slack frames, flips input bits, or injects dash/jump bursts
function mutateActions(actions) {
    const out = actions.slice();
    const len = out.length;
    if (len < 20) return out;
    const mode = Math.random();
    if (mode < 0.42) {
        // delete 1..6 frames to compress movement and dash timing
        const pos = Math.floor(Math.random() * (len - 8));
        const del = 1 + Math.floor(Math.random() * 6);
        out.splice(pos, Math.min(del, out.length - pos));
    } else if (mode < 0.80) {
        // flip a movement/jump/dash/slam bit over a short window
        const pos = Math.floor(Math.random() * (len - 10));
        const span = 1 + Math.floor(Math.random() * 10);
        const bit = [1, 2, 4, 8, 16][Math.floor(Math.random() * 5)];
        const op = Math.floor(Math.random() * 3);
        for (let i = pos; i < Math.min(len, pos + span); i++) {
            if (out[i] >= 32) continue; // preserve special respawn/konami inputs
            if (op === 0) out[i] |= bit;
            else if (op === 1) out[i] &= ~bit;
            else out[i] ^= bit;
        }
    } else {
        // replace a 4..14 frame window with an aggressive Dash+Right or Jump+Right burst
        const pos = Math.floor(Math.random() * (len - 16));
        const span = 4 + Math.floor(Math.random() * 10);
        const dir = Math.random() < 0.75 ? 2 : 1;
        const j = Math.random() < 0.5 ? 4 : 0;
        for (let i = pos; i < Math.min(len, pos + span); i++) {
            if (out[i] >= 32) continue;
            out[i] = dir | j | (i === pos ? 8 : 0);
        }
    }
    return out;
}

// strips runs of 3+ grounded stationary frames as long as the run stays valid
function stripIdleFrames(actions, evalFn, protectAfterFrame = Infinity) {
    let cur = actions.slice();
    let improved = true;
    while (improved) {
        improved = false;
        const sim = new InkboundSim();
        const idleRuns = [];
        let runStart = -1;
        for (let f = 0; f < cur.length && f < protectAfterFrame; f++) {
            sim.step(cur[f]);
            const isIdle = sim.player.grounded && Math.abs(sim.player.vx) < 0.25 && cur[f] < 32;
            if (isIdle) {
                if (runStart === -1) runStart = f;
            } else if (runStart !== -1) {
                if (f - runStart >= 3) idleRuns.push([runStart, f - runStart]);
                runStart = -1;
            }
        }
        if (runStart !== -1 && Math.min(cur.length, protectAfterFrame) - runStart >= 3) {
            idleRuns.push([runStart, Math.min(cur.length, protectAfterFrame) - runStart]);
        }
        for (let i = idleRuns.length - 1; i >= 0; i--) {
            const [pos, len] = idleRuns[i];
            for (const cut of [len, Math.ceil(len / 2), 3]) {
                if (cut > len) continue;
                const cand = cur.slice(0, pos).concat(cur.slice(pos + cut));
                const res = evalFn(cand);
                if (res && res.ok) {
                    cur = res.actions;
                    improved = true;
                    break;
                }
            }
            if (improved) break;
        }
    }
    return cur;
}

module.exports = { InkboundSim, WORLD, planSegment, mutateActions, stripIdleFrames };
