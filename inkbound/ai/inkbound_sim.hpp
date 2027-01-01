#pragma once
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include <algorithm>

struct Platform {
    int id; // 0=none, 1=crack1, 2=crack_catacomb, 3=crack2
    double x, y, w, h;
    bool cracked;
    bool celestial;
};

struct MovingPlatform {
    double x, y, w, h, startX, endX, speed;
    int dir;
    double dx;
};

struct Updraft { double x, y, w, h; };
struct Shrine { int id; double x, y; };
struct Scroll { int id; double x, y; }; // 0=glide, 1=dash, 2=slam
struct GoldSeal { int id; double x, y; };

struct Enemy {
    int type; // 0=blot, 1=spiky, 2=wasp
    double x, y, minX, maxX, vx;
    bool alive;
    int flatTimer;
};

struct Boss {
    double x, y, vx, vy;
    int hp, maxHp, facing, hurtTimer, attackTimer;
    double minX, maxX, groundY;
    bool isRematch;
};

struct Player {
    double x, y, vx, vy, w, h;
    int hp, maxHp, invuln, facing;
    bool grounded, gliding, slamming;
    int coyoteTimer, dashTimer, dashCooldown, idleTimer;
    bool goldenRobe;
};

// Achievement bitmask indices (0..19)
enum AchBit {
    ACH_FIRST_FOLD = 0, ACH_PAPER_CUT, ACH_PEST_CONTROL, ACH_FREQUENT_FLYER,
    ACH_HEAVY_METAL, ACH_NOW_YOU_SEE_ME, ACH_NO_GRAVITY, ACH_SEAL_TEAM,
    ACH_SHOGUN_SLAYER, ACH_VOID_TOURIST, ACH_INK_EXTERMINATOR, ACH_MASTER_SPEEDSTER,
    ACH_SECRET_KONAMI, ACH_SECRET_BOAT, ACH_SECRET_CRANE, ACH_SECRET_BONSAI,
    ACH_SECRET_SKY, ACH_SECRET_ALL_DEATHS, ACH_SECRET_SHOGUN_REMATCH, ACH_SECRET_THOUSAND_FOLDS
};

struct SimState {
    Player player;
    Boss boss;
    MovingPlatform mps[3];
    Enemy enemies[8];
    uint32_t sealsMask;       // bits 1..20
    uint8_t brokenMask;       // bit 1=crack1, 2=crack_catacomb, 4=crack2
    uint32_t achMask;         // bits 0..19
    uint8_t killedByMask;     // bit 0=blot, 1=spiky, 2=wasp, 3=boss
    double spawnX, spawnY;
    int activeShrine, shrinesLit;
    bool canGlide, canSlam, canDash, bossDefeated;
    int jumps, kills, damageTaken, deaths, shogunRespawns;
    int rematchCooldown, konamiIdx;
    int64_t simFrame;
    bool showCredits;
    bool prevJumpHeld, prevDashHeld, prevSlamHeld, prevRespawnHeld;
    bool prevUpHeld, prevDownHeld, prevLeftHeld, prevRightHeld, prevBHeld, prevAHeld;
    int frame;

    int sealCount() const { return __builtin_popcount(sealsMask >> 1); }
    int achCount() const { return __builtin_popcount(achMask); }
    bool hasSeal(int id) const { return (sealsMask & (1u << id)) != 0; }
    bool hasAch(int id) const { return (achMask & (1u << id)) != 0; }
};

static const Platform STATIC_PLATFORMS[] = {
    {0, -100, 460, 750, 420, false, false},
    {0, 765, 395, 210, 30, false, false},
    {0, 1085, 320, 225, 30, false, false},
    {0, 1410, 440, 640, 420, false, false},
    {0, 1510, 225, 175, 24, false, false},
    {0, 2180, 375, 245, 28, false, false},
    {0, 2540, 290, 205, 28, false, false},
    {0, 2855, 205, 300, 32, false, false},
    {0, 3680, 320, 310, 32, false, false},
    {0, 4095, 420, 405, 420, false, false},
    {0, 4500, 420, 480, 55, false, false},
    {1, 4980, 420, 160, 28, true, false},
    {0, 5140, 420, 640, 55, false, false},
    {0, 5460, 285, 210, 26, false, false},
    {0, 4560, 780, 700, 42, false, false},
    {2, 5260, 780, 150, 28, true, false},
    {0, 5410, 780, 350, 42, false, false},
    {0, 4800, 655, 165, 24, false, false},
    {0, 5215, 655, 165, 24, false, false},
    {0, 4990, 540, 140, 24, false, false},
    {0, 4680, 1060, 1080, 160, false, false},
    {0, 4860, 945, 175, 24, false, false},
    {0, 5150, 915, 175, 24, false, false},
    {0, 5440, 955, 165, 24, false, false},
    {0, 5895, 355, 205, 28, false, false},
    {0, 6195, 300, 565, 450, false, false},
    {0, 6485, 165, 170, 24, false, false},
    {0, 6770, 55, 245, 28, false, false},
    {0, 7545, -45, 265, 28, false, false},
    {0, 7955, -125, 315, 32, false, false},
    {0, 7110, -275, 195, 24, false, false},
    {0, 7520, -355, 215, 24, false, false},
    {0, 7940, -415, 245, 26, false, false},
    {0, 8420, -60, 520, 520, false, false},
    {0, 9075, -130, 205, 28, false, false},
    {3, 9340, -130, 160, 28, true, false},
    {0, 9340, 120, 160, 24, false, false},
    {0, 9170, 5, 130, 22, false, false},
    {0, 9500, -130, 320, 520, false, false},
    {0, 9945, -210, 895, 600, false, false},
    {0, 10045, -335, 145, 22, false, false},
    {0, 10565, -335, 145, 22, false, false},
    {0, 10940, -240, 240, 24, false, true},
    {0, 11280, -310, 260, 24, false, true},
    {0, 11640, -390, 280, 26, false, true},
    {0, 12020, -470, 680, 135, false, true},
    {0, 12020, -180, 680, 130, false, true},
    {0, 12660, -335, 40, 155, false, true},
    {0, 12180, -610, 360, 24, false, true}
};
static constexpr int NUM_STATIC_PLATFORMS = sizeof(STATIC_PLATFORMS) / sizeof(Platform);

static const Updraft UPDRAFTS[] = {
    {3260, 60, 140, 440},
    {3480, 20, 140, 460},
    {5000, 360, 120, 420},
    {5625, 730, 120, 330},
    {7355, -365, 130, 340},
    {8280, -260, 130, 360},
    {9355, -200, 130, 320}
};
static constexpr int NUM_UPDRAFTS = sizeof(UPDRAFTS) / sizeof(Updraft);

static const Shrine SHRINES[] = {{0, 240, 460}, {1, 6420, 300}, {2, 10020, -210}};
static const Scroll SCROLLS[] = {{0, 435, 405}, {1, 1190, 265}, {2, 1615, 385}};
static const GoldSeal GOLD_SEALS[] = {
    {1, 870, 335}, {2, 1595, 170}, {3, 2640, 230}, {4, 3325, 110}, {5, 4650, 350}, {6, 4680, 720}, {7, 5580, 720}, {8, 4770, 1005}, {9, 5235, 860}, {10, 6570, 235}, {11, 6890, -5}, {12, 7675, -105}, {13, 7205, -330}, {14, 7625, -410}, {15, 8060, -470}, {16, 8345, -220}, {17, 8890, -250}, {18, 9175, -190}, {19, 9420, 65}, {20, 10420, -285}
};

inline bool rectIntersect(double x1, double y1, double w1, double h1, double x2, double y2, double w2, double h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

inline void resetEnemies(SimState& s) {
    s.enemies[0] = {0, 1780, 422, 1650, 2010, 1.5, true, 0};
    s.enemies[1] = {1, 4610, 402, 4520, 4700, 1.7, true, 0};
    s.enemies[2] = {0, 4920, 762, 4640, 5210, 2.1, true, 0};
    s.enemies[3] = {1, 5120, 1042, 4860, 5520, 2, true, 0};
    s.enemies[4] = {2, 6920, -10, 6780, 7180, 2.2, true, 0};
    s.enemies[5] = {2, 7820, -440, 7540, 8140, 2.3, true, 0};
    s.enemies[6] = {1, 8720, -78, 8460, 8900, 2.2, true, 0};
    s.enemies[7] = {2, 9175, -195, 9085, 9265, 2.4, true, 0};
}

inline void resetSim(SimState& s) {
    std::memset(&s, 0, sizeof(SimState));
    s.activeShrine = -1;
    s.spawnX = 160; s.spawnY = 360;
    s.player = {160, 360, 0, 0, 30, 42, 3, 3, 0, 1, false, false, false, 0, 0, 0, 0, false};
    s.mps[0] = {7100, 20, 160, 24, 7080, 7340, 1.9, 1, 0};
    s.mps[1] = {7760, -385, 145, 22, 7745, 7915, 1.8, 1, 0};
    s.mps[2] = {8820, -190, 150, 24, 8780, 8975, 1.7, 1, 0};
    s.boss = {10520, -255, -2.2, 0, 5, 5, -1, 0, 90, 10120, 10760, -255, false};
    resetEnemies(s);
}

inline void unlockAch(SimState& s, int id) { s.achMask |= (1u << id); }

inline void respawnAtShrine(SimState& s, bool isManual) {
    if (!isManual) s.deaths++;
    s.player.x = s.spawnX;
    s.player.y = s.spawnY - 20;
    s.player.vx = 0; s.player.vy = 0;
    s.player.hp = s.player.maxHp; s.player.invuln = 40;
    s.player.gliding = false; s.player.slamming = false; s.player.dashTimer = 0;
    resetEnemies(s);
    if (!s.bossDefeated) {
        s.boss = {10520, -255, -2.2, 0, 5, 5, -1, 0, 90, 10120, 10760, -255, false};
    } else if (s.boss.isRematch) {
        s.boss.hp = 0;
    }
}

inline void damagePlayer(SimState& s, int knockDir, int sourceType) {
    if (s.player.invuln > 0 || s.player.dashTimer > 0) return;
    s.player.hp--;
    s.damageTaken++;
    s.player.invuln = 65;
    s.player.vy = -9;
    s.player.vx = knockDir * 7;
    s.player.gliding = false;
    s.player.slamming = false;
    if (s.player.hp <= 0) {
        if (sourceType >= 0 && sourceType <= 3) {
            s.killedByMask |= (1u << sourceType);
            if ((s.killedByMask & 0x0F) == 0x0F) unlockAch(s, ACH_SECRET_ALL_DEATHS);
        }
        respawnAtShrine(s, false);
    }
}

// Konami steps: Up(64), Up(64), Down(128), Down(128), Left(1), Right(2), Left(1), Right(2), B(256), A(512)
inline void handleKonamiKey(SimState& s, int keyBit) {
    static const int seq[10] = {64, 64, 128, 128, 1, 2, 1, 2, 256, 512};
    if (seq[s.konamiIdx] == keyBit) {
        s.konamiIdx++;
        if (s.konamiIdx == 10) {
            s.konamiIdx = 0;
            s.player.goldenRobe = !s.player.goldenRobe;
            unlockAch(s, ACH_SECRET_KONAMI);
        }
    } else {
        s.konamiIdx = (seq[0] == keyBit) ? 1 : 0;
    }
}

inline void stepSim(SimState& s, uint16_t mask) {
    const bool left = (mask & 1) != 0;
    const bool right = (mask & 2) != 0;
    const bool jump = (mask & 4) != 0;
    const bool dash = (mask & 8) != 0;
    const bool slam = (mask & 16) != 0;
    const bool respawn = (mask & 32) != 0;
    const bool up = (mask & 64) != 0;
    const bool down = (mask & 128) != 0;
    const bool keyB = (mask & 256) != 0;
    const bool keyA = (mask & 512) != 0;

    if (up && !s.prevUpHeld) handleKonamiKey(s, 64);
    if (down && !s.prevDownHeld) handleKonamiKey(s, 128);
    if (left && !s.prevLeftHeld) handleKonamiKey(s, 1);
    if (right && !s.prevRightHeld) handleKonamiKey(s, 2);
    if (keyB && !s.prevBHeld) handleKonamiKey(s, 256);
    if (keyA && !s.prevAHeld) handleKonamiKey(s, 512);

    s.prevUpHeld = up; s.prevDownHeld = down;
    s.prevLeftHeld = left; s.prevRightHeld = right;
    s.prevBHeld = keyB; s.prevAHeld = keyA;

    const bool jumpJust = jump && !s.prevJumpHeld;
    const bool jumpRel = !jump && s.prevJumpHeld;
    const bool dashJust = dash && !s.prevDashHeld;
    const bool slamJust = slam && !s.prevSlamHeld;
    const bool respawnJust = respawn && !s.prevRespawnHeld;

    s.prevJumpHeld = jump; s.prevDashHeld = dash;
    s.prevSlamHeld = slam; s.prevRespawnHeld = respawn;

    if (s.showCredits) s.showCredits = false;

    if (respawnJust) {
        respawnAtShrine(s, true);
        s.simFrame++; s.frame++;
        return;
    }

    Player& p = s.player;
    if (dashJust && s.canDash && p.dashCooldown <= 0 && !p.slamming) {
        p.dashTimer = 11; p.dashCooldown = 36; p.gliding = false;
        p.vy = 0; p.vx = p.facing * 16;
    }
    if (jumpJust) {
        const bool inCelestial = s.sealCount() >= 20 && p.x > 10850;
        if (p.coyoteTimer > 0 || inCelestial) {
            p.vy = -14.2; p.grounded = false; p.coyoteTimer = 0;
            s.jumps++;
            unlockAch(s, ACH_FIRST_FOLD);
            if (s.jumps >= 500) unlockAch(s, ACH_SECRET_THOUSAND_FOLDS);
        } else if (s.canGlide && !p.slamming && p.dashTimer <= 0 && p.vy > -2 && !p.gliding) {
            p.gliding = true;
        }
    }
    if (jumpRel) {
        if (p.vy < -5.5) p.vy *= 0.55;
        if (p.gliding) p.gliding = false;
    }
    if (slamJust && !p.grounded && s.canSlam && !p.slamming) {
        p.slamming = true; p.gliding = false; p.dashTimer = 0; p.vx = 0; p.vy = 21;
    }

    // update()
    if (p.invuln > 0) p.invuln--;
    if (p.dashCooldown > 0) p.dashCooldown--;

    for (int i = 0; i < 3; i++) {
        MovingPlatform& mp = s.mps[i];
        const double oldX = mp.x;
        mp.x += mp.speed * mp.dir;
        if (mp.x >= mp.endX) { mp.x = mp.endX; mp.dir = -1; }
        if (mp.x <= mp.startX) { mp.x = mp.startX; mp.dir = 1; }
        mp.dx = mp.x - oldX;
    }

    if (p.dashTimer > 0) {
        p.dashTimer--; p.vx = p.facing * 15.5; p.vy = 0;
    } else if (!p.slamming) {
        const double accel = p.gliding ? 0.48 : 0.88;
        const double maxSpd = p.gliding ? 7.0 : 5.8;
        if (left) {
            p.vx = std::max(p.vx - accel, -maxSpd);
            if (p.facing != -1) p.facing = -1;
        } else if (right) {
            p.vx = std::min(p.vx + accel, maxSpd);
            if (p.facing != 1) p.facing = 1;
        } else {
            p.vx *= p.grounded ? 0.78 : 0.92;
        }
    }

    if (p.dashTimer <= 0) {
        if (p.gliding) {
            p.vy = std::min(p.vy + 0.18, 1.7);
            for (int i = 0; i < NUM_UPDRAFTS; i++) {
                const Updraft& u = UPDRAFTS[i];
                if (p.x > u.x && p.x < u.x + u.w && p.y > u.y && p.y < u.y + u.h) p.vy = -8.2;
            }
        } else {
            p.vy = std::min(p.vy + 0.62, 22.0);
        }
    }

    const bool unlockedCelestial = s.sealCount() >= 20;
    p.x += p.vx;
    for (int i = 0; i < NUM_STATIC_PLATFORMS; i++) {
        const Platform& pl = STATIC_PLATFORMS[i];
        if (pl.celestial && !unlockedCelestial) continue;
        if (pl.id > 0 && (s.brokenMask & (1u << (pl.id - 1)))) continue;
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
            if (p.vx > 0) p.x = pl.x - p.w / 2;
            else if (p.vx < 0) p.x = pl.x + pl.w + p.w / 2;
            p.vx = 0; p.dashTimer = 0;
        }
    }
    for (int i = 0; i < 3; i++) {
        const MovingPlatform& mp = s.mps[i];
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, mp.x, mp.y, mp.w, mp.h)) {
            if (p.vx > 0) p.x = mp.x - p.w / 2;
            else if (p.vx < 0) p.x = mp.x + mp.w + p.w / 2;
            p.vx = 0; p.dashTimer = 0;
        }
    }

    p.grounded = false;
    p.y += p.vy;
    for (int i = 0; i < NUM_STATIC_PLATFORMS; i++) {
        const Platform& pl = STATIC_PLATFORMS[i];
        if (pl.celestial && !unlockedCelestial) continue;
        if (pl.id > 0 && (s.brokenMask & (1u << (pl.id - 1)))) continue;
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
            if (p.vy > 0) {
                if (p.slamming && pl.cracked) {
                    s.brokenMask |= (1u << (pl.id - 1));
                    continue;
                }
                p.y = pl.y - p.h / 2;
                p.vy = 0; p.grounded = true; p.gliding = false; p.slamming = false;
            } else if (p.vy < 0) {
                p.y = pl.y + pl.h + p.h / 2;
                p.vy = 0;
            }
        }
    }
    for (int i = 0; i < 3; i++) {
        const MovingPlatform& mp = s.mps[i];
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, mp.x, mp.y, mp.w, mp.h)) {
            if (p.vy > 0) {
                p.y = mp.y - p.h / 2;
                if (mp.dx != 0.0) p.x += mp.dx;
                p.vy = 0; p.grounded = true; p.gliding = false; p.slamming = false;
            } else if (p.vy < 0) {
                p.y = mp.y + mp.h + p.h / 2;
                p.vy = 0;
            }
        }
    }

    if (unlockedCelestial && p.vy >= 0) {
        const double nowMs = 1700000000000.0 + std::floor(s.simFrame * (1000.0 / 60.0));
        const double iy = -7800.0 + std::sin(nowMs * 0.004 * 1.4) * 6.0;
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 11050, iy, 2000, 32)) {
            p.y = iy - p.h / 2;
            unlockAch(s, ACH_SECRET_SKY);
            p.vy = 0; p.grounded = true; p.gliding = false; p.slamming = false;
        }
    }

    if (p.vy >= 0) {
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, -760, 520, 240, 28)) {
            p.y = 520 - p.h / 2;
            unlockAch(s, ACH_SECRET_BOAT);
            p.vy = 0; p.grounded = true; p.gliding = false; p.slamming = false;
        }
        if (rectIntersect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 9030, -820, 240, 26)) {
            p.y = -820 - p.h / 2;
            unlockAch(s, ACH_SECRET_BONSAI);
            p.vy = 0; p.grounded = true; p.gliding = false; p.slamming = false;
        }
    }

    if (p.grounded && std::abs(p.vx) < 0.15 && !p.slamming && !p.gliding) {
        p.idleTimer++;
        if (p.idleTimer == 480) unlockAch(s, ACH_SECRET_CRANE);
    } else {
        p.idleTimer = 0;
    }

    if (p.grounded) p.coyoteTimer = 8;
    else p.coyoteTimer = std::max(0, p.coyoteTimer - 1);

    for (int i = 0; i < 8; i++) {
        Enemy& en = s.enemies[i];
        if (!en.alive) { if (en.flatTimer > 0) en.flatTimer--; continue; }
        en.x += en.vx;
        if (en.x <= en.minX || en.x >= en.maxX) en.vx *= -1;
        if (std::hypot(p.x - en.x, p.y - en.y) < 32.0) {
            if (en.type != 1 && p.vy > 0 && p.y < en.y - 8) {
                en.alive = false; en.flatTimer = 45;
                s.kills++;
                unlockAch(s, ACH_PAPER_CUT);
                if (s.kills >= 5) unlockAch(s, ACH_PEST_CONTROL);
                if (s.kills >= 25) unlockAch(s, ACH_INK_EXTERMINATOR);
                p.vy = -12.5; p.slamming = false; p.gliding = false;
            } else {
                damagePlayer(s, p.x < en.x ? -1 : 1, en.type);
            }
        }
    }

    if (s.rematchCooldown > 0) s.rematchCooldown--;
    if (unlockedCelestial && s.boss.hp <= 0 && s.rematchCooldown <= 0) {
        if (std::hypot(p.x - 12520.0, p.y - (-205.0)) < 46.0) {
            p.x = 10160; p.y = -280; p.vx = 0; p.vy = 0; p.facing = 1;
            p.hp = p.maxHp; p.invuln = 45;
            p.gliding = false; p.slamming = false; p.dashTimer = 0;
            s.boss = {10520, -255, -2.2, 0, 5, 5, -1, 30, 90, 10120, 10760, -255, true};
            s.shogunRespawns++;
            if (s.shogunRespawns >= 3) unlockAch(s, ACH_SECRET_SHOGUN_REMATCH);
        }
    }

    const bool inBossRange = (p.x > 9850 && p.x < 10900);
    if (s.boss.hp > 0 && inBossRange) {
        Boss& b = s.boss;
        if (b.hurtTimer > 0) b.hurtTimer--;
        b.x += b.vx;
        if (b.x < b.minX) { b.x = b.minX; b.vx = std::abs(b.vx); }
        if (b.x > b.maxX) { b.x = b.maxX; b.vx = -std::abs(b.vx); }
        b.facing = b.vx >= 0 ? 1 : -1;

        b.attackTimer--;
        if (b.attackTimer <= 0) {
            b.attackTimer = 110; b.vy = -11;
            b.vx = (p.x < b.x ? -1 : 1) * (3.2 + (5 - b.hp) * 0.45);
        }
        b.vy += 0.55; b.y += b.vy;
        if (b.y >= b.groundY) { b.y = b.groundY; b.vy = 0; }

        if (std::hypot(p.x - b.x, p.y - b.y) < 54.0) {
            if (p.vy > 0 && p.y < b.y - 20 && b.hurtTimer <= 0) {
                b.hp--; b.hurtTimer = 45; p.vy = -14;
                p.slamming = false; p.gliding = false;
                if (b.hp <= 0) {
                    if (b.isRematch) s.rematchCooldown = 180;
                    s.bossDefeated = true;
                    unlockAch(s, ACH_SHOGUN_SLAYER);
                }
            } else if (b.hurtTimer <= 0) {
                damagePlayer(s, p.x < b.x ? -1 : 1, 3);
            }
        }
    }

    if (p.y > 1320) {
        unlockAch(s, ACH_VOID_TOURIST);
        respawnAtShrine(s, false);
    }

    for (int i = 0; i < 3; i++) {
        const Shrine& sh = SHRINES[i];
        if (std::hypot(p.x - sh.x, p.y - (sh.y - 30.0)) < 48.0 && s.activeShrine != sh.id) {
            s.activeShrine = sh.id;
            s.shrinesLit++;
            s.spawnX = sh.x; s.spawnY = sh.y - 30;
            p.hp = p.maxHp;
        }
    }

    for (int i = 0; i < 3; i++) {
        const Scroll& sc = SCROLLS[i];
        if (std::hypot(p.x - sc.x, p.y - sc.y) < 42.0) {
            if (sc.id == 0 && !s.canGlide) { s.canGlide = true; unlockAch(s, ACH_FREQUENT_FLYER); }
            else if (sc.id == 1 && !s.canDash) { s.canDash = true; unlockAch(s, ACH_NOW_YOU_SEE_ME); }
            else if (sc.id == 2 && !s.canSlam) { s.canSlam = true; unlockAch(s, ACH_HEAVY_METAL); }
            if (s.canGlide && s.canSlam && s.canDash) unlockAch(s, ACH_NO_GRAVITY);
        }
    }

    for (int i = 0; i < 20; i++) {
        const GoldSeal& seal = GOLD_SEALS[i];
        if (seal.id == 20 && s.boss.hp > 0) continue;
        if (!s.hasSeal(seal.id) && std::hypot(p.x - seal.x, p.y - seal.y) < 38.0) {
            s.sealsMask |= (1u << seal.id);
            if (s.sealCount() == 20) {
                unlockAch(s, ACH_SEAL_TEAM);
                const int finalMs = (int)std::llround((s.frame + 1) * (1000.0 / 60.0));
                if (finalMs > 0 && finalMs < 75000) unlockAch(s, ACH_MASTER_SPEEDSTER);
                if (s.bossDefeated) s.showCredits = true;
            }
        }
    }

    s.simFrame++; s.frame++;
}
