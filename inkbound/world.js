const platforms = [
    // Region 1: The Folded Meadows
    { x: -100, y: 460, w: 750, h: 420, style: 'parchment' },
    { x: 765, y: 395, w: 210, h: 30, style: 'parchment' },
    { x: 1085, y: 320, w: 225, h: 30, style: 'parchment' },
    { x: 1410, y: 440, w: 500, h: 420, style: 'parchment' },
    { id: 'crack_tut', x: 1910, y: 440, w: 140, h: 26, style: 'cracked' },
    { x: 1910, y: 585, w: 165, h: 275, style: 'parchment' },
    { x: 1510, y: 225, w: 175, h: 24, style: 'bamboo' },

    // Region 2: Whispering Bamboo
    { x: 2180, y: 375, w: 245, h: 28, style: 'bamboo' },
    { x: 2540, y: 290, w: 205, h: 28, style: 'bamboo' },
    { x: 2855, y: 205, w: 300, h: 32, style: 'bamboo' },
    { x: 3680, y: 320, w: 310, h: 32, style: 'bamboo' },
    { x: 4095, y: 420, w: 405, h: 420, style: 'parchment' },

    // Region 3: The Inkwell Depths
    { x: 4500, y: 420, w: 480, h: 55, style: 'inkstone' },
    { id: 'crack1', x: 4980, y: 420, w: 160, h: 28, style: 'cracked' },
    { x: 5140, y: 420, w: 640, h: 55, style: 'inkstone' },
    { x: 5460, y: 285, w: 210, h: 26, style: 'inkstone' },
    { x: 4560, y: 780, w: 700, h: 42, style: 'inkstone' },
    { id: 'crack_catacomb', x: 5260, y: 780, w: 150, h: 28, style: 'cracked' },
    { x: 5410, y: 780, w: 350, h: 42, style: 'inkstone' },
    { x: 4800, y: 655, w: 165, h: 24, style: 'bamboo' },
    { x: 5215, y: 655, w: 165, h: 24, style: 'bamboo' },
    { x: 4990, y: 540, w: 140, h: 24, style: 'bamboo' },

    // Level Expansion A: The Sunken Paper Catacombs (Deep Sub-Level y=940..1080)
    { x: 4680, y: 1060, w: 1080, h: 160, style: 'inkstone' },
    { x: 4860, y: 945, w: 175, h: 24, style: 'bamboo' },
    { x: 5150, y: 915, w: 175, h: 24, style: 'parchment' },
    { x: 5440, y: 955, w: 165, h: 24, style: 'bamboo' },

    // Upper Inkwell Sanctuary
    { x: 5895, y: 355, w: 205, h: 28, style: 'bamboo' },
    { x: 6195, y: 300, w: 565, h: 450, style: 'parchment' },

    // Region 4: Cloud-Scroll Peaks + Level Expansion B: High Pagoda Sky-Gauntlet
    { x: 6485, y: 165, w: 170, h: 24, style: 'bamboo' },
    { x: 6770, y: 55, w: 245, h: 28, style: 'parchment' },
    { x: 7545, y: -45, w: 265, h: 28, style: 'parchment' },
    { x: 7955, y: -125, w: 315, h: 32, style: 'bamboo' },
    // High Pagoda Sky-Gauntlet upper sky route (y=-280..-410)
    { x: 7110, y: -275, w: 195, h: 24, style: 'parchment' },
    { x: 7520, y: -355, w: 215, h: 24, style: 'bamboo' },
    { x: 7940, y: -415, w: 245, h: 26, style: 'parchment' },

    // Region 5: The Crimson Citadel & Boss Arena
    { x: 8420, y: -60, w: 520, h: 520, style: 'crimson' },
    { x: 9075, y: -130, w: 205, h: 28, style: 'crimson' },
    { id: 'crack2', x: 9340, y: -130, w: 160, h: 28, style: 'cracked' },
    { x: 9340, y: 120, w: 160, h: 24, style: 'bamboo' },
    { x: 9170, y: 5, w: 130, h: 22, style: 'bamboo' },
    { x: 9500, y: -130, w: 320, h: 520, style: 'crimson' },
    { x: 9945, y: -210, w: 895, h: 600, style: 'crimson' },
    { x: 10045, y: -335, w: 145, h: 22, style: 'bamboo' },
    { x: 10565, y: -335, w: 145, h: 22, style: 'bamboo' },

    // Region 6: The Celestial Paper Realm (Unlocks when 20/20 Gold Seals are collected!)
    { celestial: true, x: 10940, y: -240, w: 240, h: 24, style: 'bamboo' },
    { celestial: true, x: 11280, y: -310, w: 260, h: 24, style: 'parchment' },
    { celestial: true, x: 11640, y: -390, w: 280, h: 26, style: 'bamboo' },
    { celestial: true, x: 12020, y: -470, w: 680, h: 135, style: 'parchment' },
    { celestial: true, x: 12020, y: -180, w: 680, h: 130, style: 'parchment' },
    { celestial: true, x: 12660, y: -335, w: 40, h: 155, style: 'parchment' },
    { celestial: true, x: 12180, y: -610, w: 360, h: 24, style: 'bamboo' }
];

const movingPlatforms = [
    { x: 7100, y: 20, w: 160, h: 24, startX: 7080, endX: 7340, speed: 1.9, dir: 1, dx: 0, style: 'bamboo' },
    { x: 7760, y: -385, w: 145, h: 22, startX: 7745, endX: 7915, speed: 1.8, dir: 1, dx: 0, style: 'parchment' },
    { x: 8820, y: -190, w: 150, h: 24, startX: 8780, endX: 8975, speed: 1.7, dir: 1, dx: 0, style: 'crimson' }
];

const updrafts = [
    { x: 3260, y: 60, w: 140, h: 440 },
    { x: 3480, y: 20, w: 140, h: 460 },
    { x: 5000, y: 360, w: 120, h: 420 },
    { x: 5625, y: 730, w: 120, h: 330 },
    { x: 7355, y: -365, w: 130, h: 340 },
    { x: 8280, y: -260, w: 130, h: 360 },
    { x: 9355, y: -200, w: 130, h: 320 }
];

// Focused save points: Start, Mid-Journey Sanctuary, and Boss Arena
const shrines = [
    { id: 0, x: 240, y: 460 },
    { id: 1, x: 6420, y: 300 },
    { id: 2, x: 10020, y: -210 }
];

// All 3 movement scrolls placed right at the start for immediate skill expression
const scrolls = [
    { id: 'glide', x: 435, y: 405, color: '#2b8a78' },
    { id: 'dash', x: 1190, y: 265, color: '#d49b35' },
    { id: 'slam', x: 1615, y: 385, color: '#b8332a' }
];

// 20 Gold Seals across all regions & new playable sub-levels (#20 is Boss Reward Seal)
const goldSeals = [
    { id: 1, x: 1985, y: 535 }, { id: 2, x: 1595, y: 170 }, { id: 3, x: 2640, y: 230 },
    { id: 4, x: 3325, y: 110 }, { id: 5, x: 4650, y: 350 }, { id: 6, x: 4680, y: 720 },
    { id: 7, x: 5580, y: 720 }, { id: 8, x: 4770, y: 1005 }, { id: 9, x: 5235, y: 860 },
    { id: 10, x: 6570, y: 235 }, { id: 11, x: 6890, y: -5 }, { id: 12, x: 7675, y: -105 },
    { id: 13, x: 7205, y: -330 }, { id: 14, x: 7625, y: -410 }, { id: 15, x: 8060, y: -470 },
    { id: 16, x: 8345, y: -220 }, { id: 17, x: 8890, y: -250 }, { id: 18, x: 9175, y: -190 },
    { id: 19, x: 9420, y: 65 }, { id: 20, x: 10420, y: -285 }
];

// Enemies spaced well clear of NPCs & dialogue zones
const initialEnemies = [
    { type: 'blot', x: 1780, y: 422, minX: 1650, maxX: 2010, vx: 1.5, alive: true, flatTimer: 0 },
    { type: 'spiky', x: 4610, y: 402, minX: 4520, maxX: 4700, vx: 1.7, alive: true, flatTimer: 0 },
    { type: 'blot', x: 4920, y: 762, minX: 4640, maxX: 5210, vx: 2.1, alive: true, flatTimer: 0 },
    { type: 'spiky', x: 5120, y: 1042, minX: 4860, maxX: 5520, vx: 2.0, alive: true, flatTimer: 0 },
    { type: 'wasp', x: 6920, y: -10, minX: 6780, maxX: 7180, vx: 2.2, alive: true, flatTimer: 0 },
    { type: 'wasp', x: 7820, y: -440, minX: 7540, maxX: 8140, vx: 2.3, alive: true, flatTimer: 0 },
    { type: 'spiky', x: 8720, y: -78, minX: 8460, maxX: 8900, vx: 2.2, alive: true, flatTimer: 0 },
    { type: 'wasp', x: 9175, y: -195, minX: 9085, maxX: 9265, vx: 2.4, alive: true, flatTimer: 0 }
];

// NPCs placed in safe, readable spots (including guard1 on the platform right before the boss!)
const npcs = [
    { key: 'crane1', type: 'crane', x: 530, y: 460, dir: -1, talked: false },
    { key: 'frog1', type: 'frog', x: 1455, y: 440, dir: 1, talked: false },
    { key: 'crane2', type: 'crane', x: 3050, y: 205, dir: 1, talked: false },
    { key: 'spirit1', type: 'frog', x: 4895, y: 420, dir: 1, talked: false },
    { key: 'elder1', type: 'crane', x: 6310, y: 300, dir: -1, talked: false },
    { key: 'guard1', type: 'crane', x: 9660, y: -130, dir: -1, talked: false }
];
