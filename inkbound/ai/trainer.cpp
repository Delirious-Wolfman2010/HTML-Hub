#include "inkbound_sim.hpp"
#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <functional>
#include <iostream>
#include <mutex>
#include <random>
#include <string>
#include <thread>
#include <vector>

struct Goal {
    std::string name;
    double tx, ty;
    int budget;
    bool allowDeath = false;
    bool noSlam = false;
    bool bossFight = false;
    bool hasCrack = false;
    double crackY = 0;
    std::string scripted;
    std::function<bool(const SimState&)> check;
};

struct SegmentResult {
    bool found = false;
    SimState snap;
    std::vector<uint16_t> acts;
    double bestDist = 1e18;
};

struct RrtNode {
    SimState snap;
    int parent;
    uint16_t mask;
    int len;
    int depth;
    double dist;
};

static double goalDistance(const SimState& sim, const Goal& goal) {
    if (goal.check(sim)) return 0.0;
    const Player& p = sim.player;
    if (goal.bossFight) {
        const Boss& b = sim.boss;
        return b.hp * 260.0 + std::hypot(b.x - p.x, (b.y - 45.0) - p.y);
    }
    const double dx = goal.tx - p.x;
    const double dy = goal.ty - p.y;
    double d = std::hypot(dx, dy);
    if (goal.hasCrack) {
        if (p.y > goal.crackY + 40.0) d += 600.0;
        else if (std::abs(dx) < 55.0 && p.y < goal.crackY - 30.0) d -= 40.0;
    }
    if (!goal.allowDeath && p.idleTimer > 6) {
        d += p.idleTimer * 45.0;
    }
    return d;
}

static uint16_t chooseSpeedMacro(const SimState& sim, const Goal& goal, std::mt19937& rng, int& dur) {
    std::uniform_real_distribution<double> uni(0.0, 1.0);
    const Player& p = sim.player;
    const double dx = goal.tx - p.x;
    const double dy = goal.ty - p.y;
    const uint16_t dir = dx >= 0.0 ? 2 : 1;
    const double r = uni(rng);

    if (goal.hasCrack && std::abs(dx) < 55.0 && p.y < goal.crackY - 35.0 && sim.canSlam && !p.grounded) {
        dur = 14;
        return 16;
    }
    if (sim.canGlide && !p.grounded && std::abs(dx) > 140.0 && p.vy > -1.0 && r < 0.72) {
        dur = 16;
        return dir | 4;
    }
    if (sim.canDash && p.dashCooldown <= 0 && std::abs(dx) > 90.0 && r < 0.45) {
        dur = 10;
        return dir | 8;
    }
    if (p.grounded && dy < -45.0 && r < 0.65) {
        dur = 20;
        return dir | 4;
    }
    if (p.grounded && (dy < -25.0 || std::abs(dx) > 120.0) && r < 0.45) {
        dur = sim.canGlide ? 22 : 18;
        return dir | 4;
    }

    uint16_t d = 0;
    if (std::abs(dx) < 10.0) {
        int pick = (int)(uni(rng) * 3.0);
        d = (pick == 0) ? 0 : (pick == 1 ? 1 : 2);
    } else {
        int pick = (int)(uni(rng) * 6.0);
        d = (pick < 4) ? dir : (pick == 4 ? 1 : 2);
    }
    const uint16_t j = uni(rng) < 0.45 ? 4 : 0;
    const uint16_t da = (sim.canDash && p.dashCooldown <= 0 && uni(rng) < 0.25) ? 8 : 0;
    const uint16_t sl = (!goal.noSlam && sim.canSlam && !p.grounded && dy > 40.0 && uni(rng) < 0.22) ? 16 : 0;
    dur = 8 + (int)(uni(rng) * 14.0);
    return d | j | da | sl;
}

static std::vector<uint16_t> buildActionsFromRrt(const std::vector<RrtNode>& nodes, int idx) {
    std::vector<int> chain;
    for (int cur = idx; cur > 0; cur = nodes[cur].parent) chain.push_back(cur);
    std::vector<uint16_t> out;
    for (int i = (int)chain.size() - 1; i >= 0; i--) {
        const RrtNode& n = nodes[chain[i]];
        for (int f = 0; f < n.len; f++) {
            uint16_t m = (f > 0 && (n.mask & 8)) ? (n.mask & ~8) : n.mask;
            out.push_back(m);
        }
    }
    return out;
}

static SegmentResult planSingleTree(const SimState& startSnap, const Goal& goal, int maxIters, int maxTotalFrames, uint64_t seed) {
    SegmentResult res;
    if (goal.check(startSnap)) {
        res.found = true;
        res.snap = startSnap;
        res.bestDist = 0.0;
        return res;
    }

    if (goal.bossFight) {
        SimState sim = startSnap;
        std::vector<uint16_t> acts;
        int jumpHold = 0;
        int limit = maxTotalFrames > 0 ? maxTotalFrames : (goal.budget > 0 ? goal.budget : 900);
        for (int f = 0; f < limit; f++) {
            const Player& p = sim.player;
            const Boss& b = sim.boss;
            if (p.grounded && b.hurtTimer <= 10) jumpHold = 20;
            const double aimX = b.hurtTimer > 12 ? (b.x > 10380.0 ? b.x - 160.0 : b.x + 160.0) : b.x + b.vx * 4.0;
            const double dx = aimX - p.x;
            const uint16_t dir = dx > 4.0 ? 2 : (dx < -4.0 ? 1 : 0);
            const bool wantJump = jumpHold > 0;
            if (jumpHold > 0) jumpHold--;
            const bool wantDash = std::abs(dx) > 150.0 && p.dashCooldown <= 0;
            const uint16_t mask = dir | (wantJump ? 4 : 0) | (wantDash ? 8 : 0);
            acts.push_back(mask);
            stepSim(sim, mask);
            if (goal.check(sim)) {
                res.found = true;
                res.snap = sim;
                res.acts = std::move(acts);
                res.bestDist = 0.0;
                return res;
            }
        }
        res.bestDist = goalDistance(sim, goal);
        return res;
    }

    std::mt19937 rng((uint32_t)(seed ^ (seed >> 32)));
    std::uniform_real_distribution<double> uni(0.0, 1.0);

    std::vector<RrtNode> nodes;
    nodes.reserve(maxIters + 1);
    const double initDist = goalDistance(startSnap, goal);
    nodes.push_back({startSnap, -1, 0, 0, 0, initDist});
    res.bestDist = initDist;
    int bestIdx = 0;

    const int startDeaths = startSnap.deaths;
    const int startDmg = startSnap.damageTaken;

    for (int it = 0; it < maxIters; it++) {
        int idx = 0;
        if (uni(rng) < 0.72) {
            idx = bestIdx;
            for (int k = 0; k < 4; k++) {
                int cand = (int)(rng() % nodes.size());
                if (nodes[cand].dist + nodes[cand].depth * 0.45 < nodes[idx].dist + nodes[idx].depth * 0.45) {
                    idx = cand;
                }
            }
        } else {
            idx = (int)(rng() % nodes.size());
        }

        const RrtNode& parent = nodes[idx];
        if (parent.depth >= goal.budget) continue;
        if (maxTotalFrames > 0 && parent.depth >= maxTotalFrames) continue;

        SimState sim = parent.snap;
        int dur = 10;
        const uint16_t mask = chooseSpeedMacro(sim, goal, rng, dur);
        bool solved = false;
        bool dead = false;
        int taken = 0;

        for (int f = 0; f < dur; f++) {
            const uint16_t m = (f > 0 && (mask & 8)) ? (mask & ~8) : mask;
            stepSim(sim, m);
            taken++;
            if (!goal.allowDeath && (sim.deaths > startDeaths || sim.damageTaken > startDmg)) {
                dead = true;
                break;
            }
            if (goal.check(sim)) {
                solved = true;
                break;
            }
        }
        if (dead) continue;

        const int newDepth = parent.depth + taken;
        if (maxTotalFrames > 0 && newDepth > maxTotalFrames) continue;

        const double newDist = solved ? 0.0 : goalDistance(sim, goal);
        if (newDist < res.bestDist) res.bestDist = newDist;
        const int newIdx = (int)nodes.size();
        nodes.push_back({sim, idx, mask, taken, newDepth, newDist});

        if (solved) {
            res.found = true;
            res.snap = sim;
            res.acts = buildActionsFromRrt(nodes, newIdx);
            res.bestDist = 0.0;
            return res;
        }

        if (newDist + newDepth * 0.35 < nodes[bestIdx].dist + nodes[bestIdx].depth * 0.35) {
            bestIdx = newIdx;
        }
    }
    return res;
}

static SegmentResult planSegmentParallel(const SimState& startSnap, const Goal& goal, int itersPerThread, int maxFrames, int numThreads, uint64_t baseSeed) {
    if (goal.check(startSnap)) {
        SegmentResult r{};
        r.found = true;
        r.snap = startSnap;
        r.bestDist = 0.0;
        return r;
    }
    std::vector<SegmentResult> results(numThreads);
    std::vector<std::thread> workers;
    for (int t = 0; t < numThreads; t++) {
        workers.emplace_back([&, t]() {
            results[t] = planSingleTree(startSnap, goal, itersPerThread, maxFrames, baseSeed + (uint64_t)t * 104729ULL);
        });
    }
    for (auto& w : workers) w.join();

    SegmentResult best;
    for (int t = 0; t < numThreads; t++) {
        if (results[t].found) {
            if (!best.found || results[t].acts.size() < best.acts.size()) {
                best = std::move(results[t]);
            }
        } else if (!best.found && results[t].bestDist < best.bestDist) {
            best.bestDist = results[t].bestDist;
        }
    }
    return best;
}

static SegmentResult runScriptedLeg(const SimState& startSnap, const Goal& goal, int numThreads, uint64_t seed) {
    SimState sim = startSnap;
    std::vector<uint16_t> acts;
    acts.reserve(goal.budget);

    bool bonsaiClimbed = false;
    int blotHopIdx = 0;
    std::vector<uint16_t> blotHopActs;

    for (int f = 0; f < goal.budget; f++) {
        if (goal.check(sim)) {
            SegmentResult r{};
            r.found = true;
            r.snap = sim;
            r.acts = std::move(acts);
            r.bestDist = 0.0;
            return r;
        }
        const Player& p = sim.player;
        uint16_t mask = 0;
        const std::string& mode = goal.scripted;

        if (mode == "bonsaiFly") {
            if (!bonsaiClimbed) {
                if (sim.hasAch(ACH_SECRET_SKY) && sim.hasAch(ACH_SECRET_THOUSAND_FOLDS)) bonsaiClimbed = true;
                else {
                    mask = p.x < 11215.0 ? 2 : (p.x > 11245.0 ? 1 : 0);
                    if (!sim.hasAch(ACH_SECRET_SKY)) {
                        if (p.y > -7840.0) {
                            if (p.x > 10860.0 && (f % 2 == 0)) mask |= 4;
                            else if ((p.grounded || p.coyoteTimer > 0) && (f % 2 == 0)) mask |= 4;
                        }
                        if (p.dashCooldown <= 0 && p.x < 11180.0) mask |= 8;
                    } else {
                        if (p.x > 10860.0 && (f % 2 == 0)) mask |= 4;
                    }
                }
            }
            if (bonsaiClimbed) {
                const double dx = 9150.0 - p.x;
                mask = std::abs(dx) > 12.0 ? (dx < 0 ? 1 : 2) : 0;
                if (p.grounded && (f % 2 == 0)) mask |= 4;
                else if (p.x > 9250.0 && p.y > -860.0 && (f % 2 == 0)) mask |= 4;
                if (p.dashCooldown <= 0 && p.x > 9400.0 && p.y > -1200.0) mask |= 8;
            }
        } else if (mode == "konami") {
            static const uint16_t seq[14] = {64, 0, 64, 0, 128, 0, 128, 0, 1, 2, 1, 2, 256, 512};
            mask = f < 14 ? seq[f] : 0;
        } else if (mode == "idleHold") {
            mask = 0;
        } else if (mode == "voidDip") {
            mask = 1;
        } else if (mode == "dieSpiky") {
            const Enemy& sp = sim.enemies[6];
            const double tx = sp.alive ? sp.x : 8720.0;
            mask = std::abs(tx - p.x) > 4.0 ? (p.x < tx ? 2 : 1) : 0;
            if (!p.grounded && p.vy > 0.5 && p.y < -100.0) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            if (p.dashCooldown <= 0 && std::abs(tx - p.x) > 160.0) mask |= 8;
        } else if (mode == "rematch3") {
            if (sim.boss.hp > 0) {
                const double tx = sim.boss.x;
                mask = std::abs(tx - p.x) > 4.0 ? (p.x < tx ? 2 : 1) : 0;
                if (p.dashCooldown <= 0 && std::abs(tx - p.x) > 140.0) mask |= 8;
            } else if (p.x < 10940.0) {
                mask = 2;
                if (p.grounded || (!p.grounded && p.vy > 0.5 && p.y < -250.0)) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
                if (p.dashCooldown <= 0) mask |= 8;
            } else if (p.y < -350.0 && p.x > 11960.0) {
                mask = 1;
            } else if (p.x <= 12015.0) {
                mask = 2;
                if (p.y > -235.0 && f % 6 == 0) mask |= 4;
            } else {
                mask = p.x < 12520.0 ? 2 : 1;
                if (p.y > -195.0 && f % 8 == 0) mask |= 4;
                if (p.dashCooldown <= 0 && p.x < 12380.0) mask |= 8;
            }
        } else if (mode == "dieWasp") {
            const Enemy* wasp = nullptr;
            for (int idx : {4, 5, 7}) {
                if (sim.enemies[idx].alive) {
                    if (!wasp || std::abs(sim.enemies[idx].x - p.x) < std::abs(wasp->x - p.x)) {
                        wasp = &sim.enemies[idx];
                    }
                }
            }
            const double tx = wasp ? wasp->x : 6920.0;
            const double ty = wasp ? wasp->y : -10.0;
            const double dx = tx - p.x;
            const double safeX = (std::abs(dx) < 85.0 && p.y < ty - 4.0) ? (dx >= 0 ? tx - 95.0 : tx + 95.0) : tx;
            mask = std::abs(safeX - p.x) > 4.0 ? (safeX < p.x ? 1 : 2) : 0;
            if ((std::abs(dx) > 130.0 || p.y >= ty - 40.0) && !p.grounded && p.vy > 0 && p.y < ty - 2.0) {
                mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            }
            if (p.grounded && p.y > ty + 14.0) mask |= 4;
            if (p.dashCooldown <= 0 && std::abs(safeX - p.x) > 160.0 && p.y >= ty - 6.0) mask |= 8;
        } else if (mode == "reachBlot") {
            mask = 2;
            if ((p.grounded || p.coyoteTimer > 0) && !sim.prevJumpHeld &&
                ((p.x >= 605.0 && p.x <= 660.0) ||
                 (p.x >= 930.0 && p.x <= 985.0) ||
                 (p.x >= 1265.0 && p.x <= 1320.0))) {
                mask |= 4;
            }
            if (!p.grounded && p.vy < 0.0 && sim.prevJumpHeld) {
                mask |= 4;
            } else if (!p.grounded && p.vy > 0.5 && p.x > 640.0 && p.x < 1430.0) {
                mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
            }
            if (p.dashCooldown <= 0 && !p.grounded && p.vy > -1.0 && p.x > 650.0 && p.x < 1390.0) mask |= 8;
        } else if (mode == "dieBlot") {
            auto hopBackToEastMeadow = [&]() -> bool {
                const double wps[7] = {380.0, 560.0, 760.0, 910.0, 1140.0, 1390.0, 1650.0};
                const double wys[7] = {430.0, 380.0, 380.0, 360.0, 350.0, 350.0, 420.0};
                uint64_t hSeed = seed + 4242ULL + (uint64_t)acts.size();
                for (int wi = 0; wi < 7; wi++) {
                    if (sim.player.x >= wps[wi]) continue;
                    double tx = wps[wi];
                    Goal hopGoal{"HopBack", tx, wys[wi], 220, false, false, false, false, 0, "",
                        [tx](const SimState& s) { return s.player.x >= tx && s.player.grounded; }};
                    bool ok = false;
                    for (int attempt = 0; attempt < 4; attempt++) {
                        SegmentResult hop = planSegmentParallel(sim, hopGoal, 4500, 220, numThreads, hSeed);
                        hSeed += 7919ULL;
                        if (hop.found) {
                            acts.insert(acts.end(), hop.acts.begin(), hop.acts.end());
                            sim = hop.snap;
                            ok = true;
                            break;
                        }
                    }
                    if (!ok) return false;
                }
                return true;
            };

            while (sim.kills < 25 && (int)acts.size() < goal.budget) {
                if (!sim.enemies[0].alive) {
                    uint16_t m = sim.prevRespawnHeld ? 0 : 32;
                    stepSim(sim, m);
                    acts.push_back(m);
                    continue;
                }
                if (sim.player.x < 1500.0) {
                    if (!hopBackToEastMeadow()) break;
                    continue;
                }
                double bx = sim.enemies[0].x;
                double by = sim.enemies[0].y;
                double dx = bx - sim.player.x;
                uint16_t m = 0;
                // Keep safely inside [1530, 1960] so we never fall into the x=2010 pit
                if (sim.player.x > 1955.0) {
                    m = 1;
                } else if (sim.player.x < 1530.0) {
                    m = 2;
                } else {
                    m = (dx >= 0.0) ? 2 : 1;
                }
                if (sim.player.grounded && std::abs(dx) < 130.0) {
                    m |= 4; // jump to stomp/slam blot
                } else if (!sim.player.grounded && sim.player.vy > 0.0 && std::abs(dx) < 42.0 && sim.player.y < by - 12.0 && sim.canSlam) {
                    m = 16; // slam straight down onto blot
                }
                stepSim(sim, m);
                acts.push_back(m);
            }

            if (sim.kills >= 25 && (sim.killedByMask & 1) == 0 && (int)acts.size() < goal.budget) {
                if (!sim.enemies[0].alive) {
                    if (sim.prevRespawnHeld) {
                        stepSim(sim, 0);
                        acts.push_back(0);
                    }
                    stepSim(sim, 32);
                    acts.push_back(32);
                }
                if (sim.player.x < 1500.0) {
                    hopBackToEastMeadow();
                }
                // Walk into Blot on ground; whenever knocked airborne (invuln > 0), steer away so we NEVER stomp-kill it!
                int walkLimit = 1800;
                while ((sim.killedByMask & 1) == 0 && walkLimit-- > 0 && (int)acts.size() < goal.budget) {
                    if (!sim.enemies[0].alive) {
                        if (sim.prevRespawnHeld) { stepSim(sim, 0); acts.push_back(0); }
                        stepSim(sim, 32);
                        acts.push_back(32);
                        if (!hopBackToEastMeadow()) break;
                        continue;
                    }
                    double bx = sim.enemies[0].x;
                    uint16_t m = 0;
                    if (sim.player.x > 1965.0) {
                        m = 1;
                    } else if (sim.player.x < 1525.0) {
                        m = 2;
                    } else if (!sim.player.grounded || sim.player.invuln > 0) {
                        // Knocked airborne by damagePlayer (vy = -9): steer away from Blot so we land beside it!
                        m = (sim.player.x < bx) ? 1 : 2;
                    } else {
                        // Grounded & vulnerable: walk horizontally straight into Blot
                        m = (sim.player.x < bx) ? 2 : 1;
                    }
                    stepSim(sim, m);
                    acts.push_back(m);
                }
            }
            break;
        } else if (mode == "boatWest") {
            if (p.x > 650.0) {
                mask = 1;
                if (p.grounded || p.coyoteTimer > 0) mask |= 4;
                if (p.dashCooldown <= 0) mask |= 8;
            } else if (p.x > -20.0) {
                mask = 1;
                if (p.dashCooldown <= 0 && p.x > 160.0) mask |= 8;
            } else {
                mask = 1;
                if (p.grounded && p.x < -40.0) mask |= 4;
                if (!p.grounded && p.vy > 0.5 && p.x > -660.0) mask |= (!p.gliding && sim.prevJumpHeld) ? 0 : 4;
                if (p.dashCooldown <= 0 && p.x < -120.0 && p.x > -480.0) mask |= 8;
            }
        }

        stepSim(sim, mask);
        acts.push_back(mask);
    }

    if (goal.scripted == "dieBlot" && !goal.check(sim)) {
        std::cout << "  [dieBlot debug] kills=" << sim.kills << " mask=" << sim.killedByMask
                  << " px=" << (int)sim.player.x << " py=" << (int)sim.player.y
                  << " blotAlive=" << sim.enemies[0].alive << " bx=" << (int)sim.enemies[0].x << "\n";
    }
    SegmentResult r{};
    r.found = goal.check(sim);
    r.snap = sim;
    r.acts = std::move(acts);
    r.bestDist = r.found ? 0.0 : std::hypot(sim.player.x - goal.tx, sim.player.y - goal.ty);
    return r;
}

static Goal makeSealGoal(int id, int budget = 360, bool noSlam = false) {
    const GoldSeal& s = GOLD_SEALS[id - 1];
    return Goal{
        "Seal #" + std::to_string(id), s.x, s.y, budget, false, noSlam, false, false, 0, "",
        [id](const SimState& sim) { return sim.hasSeal(id); }
    };
}

static std::vector<Goal> buildAnyGoals() {
    return {
        {"Glide Scroll", 435, 405, 160, false, false, false, false, 0, "", [](const SimState& s) { return s.canGlide; }},
        makeSealGoal(1, 240),
        {"Dash Scroll", 1190, 265, 260, false, false, false, false, 0, "", [](const SimState& s) { return s.canDash; }},
        makeSealGoal(2, 280),
        {"Slam Scroll", 1615, 385, 220, false, false, false, false, 0, "", [](const SimState& s) { return s.canSlam; }},
        {"Whispering Bamboo", 2300, 340, 300, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 2200 && s.player.y <= 390; }},
        makeSealGoal(3, 340),
        makeSealGoal(4, 340, true),

        {"Act I Bamboo Overlook", 3830, 290, 320, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 3750 && s.player.y <= 340; }},
        {"Act I End Gate", 4300, 390, 320, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 4200 && s.player.y <= 430; }},
        makeSealGoal(5, 360),
        {"Break crack1", 5060, 380, 360, false, false, false, true, 420, "", [](const SimState& s) { return (s.brokenMask & 1) != 0; }},
        makeSealGoal(6, 420),
        makeSealGoal(7, 420),
        {"Break crack_catacomb", 5335, 740, 360, false, false, false, true, 780, "", [](const SimState& s) { return (s.brokenMask & 2) != 0; }},
        makeSealGoal(8, 420),
        makeSealGoal(9, 420),
        {"Catacomb Updraft", 5680, 740, 480, false, false, false, false, 0, "", [](const SimState& s) { return s.player.y <= 760; }},
        {"Inkwell Upper", 5060, 390, 520, false, false, false, false, 0, "", [](const SimState& s) { return s.player.y <= 410; }},
        {"Inkwell Ledge", 5560, 250, 360, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 5470 && s.player.y <= 300; }},
        {"Upper Sanctuary", 6350, 270, 480, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 6220 && s.player.y <= 310; }},

        makeSealGoal(10, 360),
        {"Cloud Bamboo Step", 6570, 135, 320, false, false, false, false, 0, "", [](const SimState& s) { return s.player.y <= 175 && s.player.x >= 6480; }},
        makeSealGoal(11, 380),
        {"Pagoda Updraft", 7415, -240, 480, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 7330 && s.player.y <= -180; }},
        makeSealGoal(13, 420),
        makeSealGoal(14, 380),
        makeSealGoal(15, 380),
        makeSealGoal(12, 420),

        makeSealGoal(16, 460),
        makeSealGoal(17, 420),
        makeSealGoal(18, 360),
        {"Break crack2", 9420, -170, 360, false, false, false, true, -130, "", [](const SimState& s) { return (s.brokenMask & 4) != 0; }},
        makeSealGoal(19, 360),
        {"Enter Shogun Arena", 10180, -280, 520, false, false, false, false, 0, "", [](const SimState& s) { return s.player.x >= 10050 && s.player.y <= -240; }},
        {"Defeat Ink Shogun", 10520, -255, 950, false, false, true, false, 0, "", [](const SimState& s) { return s.bossDefeated; }},
        makeSealGoal(20, 480)
    };
}

static std::vector<Goal> build100CleanupGoals() {
    return {
        {"Sky Island + Jumps + Bonsai", 9150, -820, 4000, true, false, false, false, 0, "bonsaiFly",
         [](const SimState& s) { return s.hasAch(ACH_SECRET_BONSAI) && s.hasAch(ACH_SECRET_SKY) && s.hasAch(ACH_SECRET_THOUSAND_FOLDS); }},
        {"Die to Spiky", 8720, -78, 4000, true, false, false, false, 0, "dieSpiky",
         [](const SimState& s) { return (s.killedByMask & 2) != 0; }},
        {"3x Shogun Rematches + Death", 12520, -205, 4500, true, false, false, false, 0, "rematch3",
         [](const SimState& s) { return s.hasAch(ACH_SECRET_SHOGUN_REMATCH) && (s.killedByMask & 8) != 0; }},
        {"Die to Wasp", 6920, -10, 4000, true, false, false, false, 0, "dieWasp",
         [](const SimState& s) { return (s.killedByMask & 4) != 0; }},
        {"Return West 1 (Storm Ridge)", 8820, -190, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 8820, s.player.y - (-190)) < 140; }},
        {"Return West 2 (Sky Bridge)", 7760, -385, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 7760, s.player.y - (-385)) < 140; }},
        {"Drop to Cloud Peaks", 6880, 40, 4000, false, false, false, false, 0, "",
         [](const SimState& s) { return s.player.x >= 6780 && s.player.x <= 6990 && s.player.grounded; }},
        {"Light Shrine 1", 6420, 300, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return s.activeShrine == 1; }},
        {"Return Hop 1 (Inkwell)", 5450, 395, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 5450, s.player.y - 395) < 110; }},
        {"Return Hop 2 (Meadow Edge)", 4300, 395, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 4300, s.player.y - 395) < 110; }},
        {"Return Hop 2b (Bamboo Step)", 3650, 270, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 3650, s.player.y - 270) < 120; }},
        {"Return Hop 3 (Bamboo)", 2950, 180, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 2950, s.player.y - 180) < 110; }},
        {"Return Hop 4 (Act I Mid)", 2300, 340, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 2300, s.player.y - 340) < 90; }},
        {"Return Hop 5 (East Meadow)", 1650, 415, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return std::hypot(s.player.x - 1650, s.player.y - 415) < 90; }},
        {"Light Shrine 0", 240, 435, 4000, true, false, false, false, 0, "",
         [](const SimState& s) { return s.activeShrine == 0; }},
        {"Reach East Meadow Blot", 1650, 415, 600, false, false, false, false, 0, "reachBlot",
         [](const SimState& s) { return s.player.x >= 1520 && s.player.grounded; }},
        {"25 Kills + Die to Blot", 1780, 422, 26000, true, false, false, false, 0, "dieBlot",
         [](const SimState& s) { return s.kills >= 25 && (s.killedByMask & 1) != 0; }},
        {"Paper Boat Secret", -640, 520, 4000, true, false, false, false, 0, "boatWest",
         [](const SimState& s) { return s.hasAch(ACH_SECRET_BOAT); }},
        {"Void Tourist", -900, 1500, 4000, true, false, false, false, 0, "voidDip",
         [](const SimState& s) { return s.hasAch(ACH_VOID_TOURIST); }},
        {"Konami Code", 240, 430, 4000, true, false, false, false, 0, "konami",
         [](const SimState& s) { return s.hasAch(ACH_SECRET_KONAMI); }},
        {"Statue Mode (Crane)", 240, 430, 4000, true, false, false, false, 0, "idleHold",
         [](const SimState& s) { return s.hasAch(ACH_SECRET_CRANE); }}
    };
}

static bool isAnyComplete(const SimState& s) { return s.sealCount() == 20 && s.bossDefeated; }
static bool is100Complete(const SimState& s) {
    return s.sealCount() == 20 && s.bossDefeated && s.shrinesLit >= 3 && s.kills >= 25 && s.achCount() >= 20;
}

static bool evalActions(const std::vector<uint16_t>& acts, bool mode100, SimState* outState = nullptr) {
    SimState s;
    resetSim(s);
    for (uint16_t m : acts) stepSim(s, m);
    if (outState) *outState = s;
    return mode100 ? is100Complete(s) : isAnyComplete(s);
}

static std::vector<uint16_t> stripIdleFrames(const std::vector<uint16_t>& acts, bool mode100) {
    std::vector<uint16_t> cur = acts;
    bool improved = true;
    while (improved) {
        improved = false;
        int i = 0;
        while (i < (int)cur.size()) {
            if (cur[i] == 0) {
                int j = i;
                while (j < (int)cur.size() && cur[j] == 0) j++;
                if (j - i > 18) {
                    int keep = (mode100 && j - i >= 475) ? 482 : 6;
                    if (j - i > keep) {
                        std::vector<uint16_t> cand = cur;
                        cand.erase(cand.begin() + i + keep, cand.begin() + j);
                        if (evalActions(cand, mode100)) {
                            cur = std::move(cand);
                            improved = true;
                            continue;
                        }
                    }
                }
                i = j;
            } else {
                i++;
            }
        }
    }
    return cur;
}

static std::vector<uint16_t> loadReplayJson(const std::string& path) {
    std::ifstream ifs(path);
    if (!ifs) return {};
    std::string content((std::istreambuf_iterator<char>(ifs)), std::istreambuf_iterator<char>());
    auto pos = content.find("\"actions\"");
    if (pos == std::string::npos) return {};
    auto lb = content.find('[', pos);
    auto rb = content.find(']', lb);
    if (lb == std::string::npos || rb == std::string::npos) return {};
    std::vector<uint16_t> out;
    int val = 0;
    bool inNum = false;
    for (size_t i = lb + 1; i < rb; i++) {
        char c = content[i];
        if (c >= '0' && c <= '9') {
            val = val * 10 + (c - '0');
            inNum = true;
        } else if (inNum) {
            out.push_back((uint16_t)val);
            val = 0;
            inNum = false;
        }
    }
    if (inNum) out.push_back((uint16_t)val);
    return out;
}

static bool saveVerifiedReplay(const std::string& aiDir, bool mode100, const std::vector<uint16_t>& acts, const std::string& outFile) {
    const std::string tmpFile = aiDir + (mode100 ? "/.tmp_100.json" : "/.tmp_any.json");
    {
        std::ofstream ofs(tmpFile);
        ofs << '[';
        for (size_t i = 0; i < acts.size(); i++) {
            if (i) ofs << ',';
            ofs << acts[i];
        }
        ofs << ']';
    }
    const std::string cmd = "node \"" + aiDir + "/verify_replay.js\" " + (mode100 ? "100" : "any") + " \"" + tmpFile + "\" \"" + outFile + "\"";
    int rc = std::system(cmd.c_str());
    std::remove(tmpFile.c_str());
    return rc == 0;
}

static std::vector<uint16_t> mutateCandidate(const std::vector<uint16_t>& base, std::mt19937& rng, int maxIdx) {
    std::vector<uint16_t> cand = base;
    int len = std::min((int)cand.size(), maxIdx);
    if (len < 16) return cand;

    int op = (int)(rng() % 5);
    if (op == 0) {
        int del = std::min(1 + (int)(rng() % 8), len - 4);
        int idx = (int)(rng() % (len - del));
        cand.erase(cand.begin() + idx, cand.begin() + idx + del);
    } else if (op == 1) {
        int idx = 6 + (int)(rng() % std::max(1, len - 24));
        int w = std::min(4 + (int)(rng() % 15), len - idx - 6);
        if (w > 1) {
            int shift = -5 + (int)(rng() % 11);
            if (shift < 0 && idx + shift >= 0) {
                std::rotate(cand.begin() + idx + shift, cand.begin() + idx, cand.begin() + idx + w);
            } else if (shift > 0 && idx + w + shift <= len) {
                std::rotate(cand.begin() + idx, cand.begin() + idx + w, cand.begin() + idx + w + shift);
            }
        }
    } else if (op == 2) {
        int idx = (int)(rng() % (len - 6));
        int w = 1 + (int)(rng() % 5);
        for (int k = 0; k < w && idx + k < len; k++) {
            if (cand[idx + k] < 32) cand[idx + k] &= ~4;
        }
    } else if (op == 3) {
        int idx = (int)(rng() % (len - 10));
        int span = 1 + (int)(rng() % 8);
        static const uint16_t bits[5] = {1, 2, 4, 8, 16};
        uint16_t bit = bits[rng() % 5];
        int sub = (int)(rng() % 3);
        for (int k = 0; k < span && idx + k < len; k++) {
            if (cand[idx + k] >= 32) continue;
            if (sub == 0) cand[idx + k] |= bit;
            else if (sub == 1) cand[idx + k] &= ~bit;
            else cand[idx + k] ^= bit;
        }
    } else {
        for (int pass = 0; pass < 2 && (int)cand.size() > 20; pass++) {
            int curMax = std::min((int)cand.size(), maxIdx);
            if (curMax <= 6) break;
            int del = 1 + (int)(rng() % 4);
            int idx = (int)(rng() % (curMax - del));
            cand.erase(cand.begin() + idx, cand.begin() + idx + del);
        }
    }
    return cand;
}

int main(int argc, char** argv) {
    bool mode100 = false;
    bool fresh = false;
    std::string aiDir = ".";

    for (int i = 1; i < argc; i++) {
        std::string a = argv[i];
        if (a == "--100") mode100 = true;
        else if (a == "--any") mode100 = false;
        else if (a == "--fresh") fresh = true;
        else if (a == "--ai-dir" && i + 1 < argc) aiDir = argv[++i];
    }

    const int numThreads = std::min(8, std::max(2, (int)std::thread::hardware_concurrency()));
    const std::string outFile = aiDir + (mode100 ? "/../replay_100%.js" : "/../replay_any.js");
    const std::string anyFile = aiDir + "/../replay_any.js";
    const char* tag = mode100 ? "[C++17 100% Engine]" : "[C++17 Any% Engine]";

    std::cout << tag << " Launching native C++17 speedrun optimizer on " << numThreads << " threads...\n";

    std::vector<uint16_t> bestActs;
    if (!fresh) {
        auto existing = loadReplayJson(outFile);
        SimState checkSt;
        if (!existing.empty()) {
            if (evalActions(existing, mode100, &checkSt)) {
                bestActs = std::move(existing);
                std::cout << tag << " Loaded verified baseline (" << bestActs.size() << "f = "
                          << (bestActs.size() / 60.0) << "s)\n";
            } else {
                std::cout << tag << " Baseline check: frames=" << existing.size()
                          << " seals=" << checkSt.sealCount() << " boss=" << checkSt.bossDefeated
                          << " achs=" << checkSt.achCount() << "\n";
            }
        }
    }

    uint64_t attempt = 0;
    while (bestActs.empty()) {
        attempt++;
        std::vector<uint16_t> routeActs;
        SimState curSnap;
        resetSim(curSnap);

        if (mode100) {
            auto anyBase = loadReplayJson(anyFile);
            if (!anyBase.empty() && evalActions(anyBase, false, &curSnap)) {
                routeActs = anyBase;
                std::cout << tag << " Seeded Any% leg from replay_any.js (" << routeActs.size() << "f)\n";
            }
        }

        if (routeActs.empty()) {
            resetSim(curSnap);
            auto anyGoals = buildAnyGoals();
            bool ok = true;
            for (size_t g = 0; g < anyGoals.size(); g++) {
                const Goal& goal = anyGoals[g];
                SegmentResult seg = planSegmentParallel(curSnap, goal, 1600, goal.budget, numThreads, 1337ULL + attempt * 99991ULL + g * 9973ULL);
                if (!seg.found) {
                    seg = planSegmentParallel(curSnap, goal, 3200, (int)(goal.budget * 1.5), numThreads, 98765ULL + attempt * 77773ULL + g * 31337ULL);
                }
                if (!seg.found) {
                    std::cout << tag << " Missed Any% leg [" << goal.name << "] (closest=" << (int)seg.bestDist << "px), retrying...\n";
                    ok = false;
                    break;
                }
                routeActs.insert(routeActs.end(), seg.acts.begin(), seg.acts.end());
                curSnap = seg.snap;
                std::cout << tag << "   [Any% " << (g + 1) << "/" << anyGoals.size() << "] " << goal.name
                          << " +" << seg.acts.size() << "f (total " << routeActs.size() << "f)\n";
            }
            if (!ok || !evalActions(routeActs, false, &curSnap)) continue;
        }

        if (mode100) {
            auto cleanupGoals = build100CleanupGoals();
            bool ok = true;
            for (size_t g = 0; g < cleanupGoals.size(); g++) {
                const Goal& goal = cleanupGoals[g];
                SegmentResult seg;
                if (!goal.scripted.empty()) {
                    seg = runScriptedLeg(curSnap, goal, numThreads, 55555ULL + attempt * 65537ULL + g * 7919ULL);
                } else {
                    for (int tryIdx = 0; tryIdx < 8 && !seg.found; tryIdx++) {
                        int rollouts = 2000 + tryIdx * 1000;
                        seg = planSegmentParallel(curSnap, goal, rollouts, goal.budget, numThreads,
                                                  424242ULL + attempt * 8191ULL + g * 6151ULL + tryIdx * 104729ULL);
                    }
                }
                if (!seg.found) {
                    std::cout << tag << " Missed 100% leg [" << goal.name << "] (closest=" << (int)seg.bestDist << "px), retrying...\n";
                    ok = false;
                    break;
                }
                routeActs.insert(routeActs.end(), seg.acts.begin(), seg.acts.end());
                curSnap = seg.snap;
                std::cout << tag << "   [100% " << (g + 1) << "/" << cleanupGoals.size() << "] " << goal.name
                          << " +" << seg.acts.size() << "f (total " << routeActs.size() << "f | achs=" << curSnap.achCount() << "/20)\n";
            }
            if (!ok || !evalActions(routeActs, true)) continue;
        }

        bestActs = stripIdleFrames(routeActs, mode100);
        if (saveVerifiedReplay(aiDir, mode100, bestActs, outFile)) {
            std::cout << tag << " ★ SAVED VERIFIED INITIAL RUN: " << bestActs.size() << "f (" << (bestActs.size() / 60.0) << "s)\n";
        }
    }

    std::mutex bestMtx;
    std::atomic<uint64_t> evalCount{0};

    std::vector<std::thread> optThreads;
    for (int t = 0; t < numThreads; t++) {
        optThreads.emplace_back([&, t]() {
            std::mt19937 rng((uint32_t)(std::chrono::high_resolution_clock::now().time_since_epoch().count() + t * 2654435761ULL));
            while (true) {
                std::vector<uint16_t> localBest;
                {
                    std::lock_guard<std::mutex> lk(bestMtx);
                    localBest = bestActs;
                }
                int maxEditIdx = mode100 ? std::max(64, (int)localBest.size() - 485) : (int)localBest.size();
                std::vector<uint16_t> cand = mutateCandidate(localBest, rng, maxEditIdx);
                evalCount.fetch_add(1, std::memory_order_relaxed);

                if (cand.size() < localBest.size() && evalActions(cand, mode100)) {
                    std::lock_guard<std::mutex> lk(bestMtx);
                    if (cand.size() < bestActs.size() && evalActions(cand, mode100)) {
                        int saved = (int)bestActs.size() - (int)cand.size();
                        bestActs = std::move(cand);
                        if (saveVerifiedReplay(aiDir, mode100, bestActs, outFile)) {
                            std::cout << tag << " ★ NEW RECORD: " << bestActs.size() << "f ("
                                      << (bestActs.size() / 60.0) << "s, -" << saved << "f)\n";
                        }
                    }
                }
            }
        });
    }

    while (true) {
        std::this_thread::sleep_for(std::chrono::seconds(3));
        uint64_t n = evalCount.exchange(0);
        std::lock_guard<std::mutex> lk(bestMtx);
        std::cout << tag << " Speed: " << (n / 3) << " full-run sims/sec | Best: "
                  << bestActs.size() << "f (" << (bestActs.size() / 60.0) << "s)\n";
    }
    return 0;
}
