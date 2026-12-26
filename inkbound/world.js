const platforms = [
    // Region 1: The Folded Meadows
    { x: -100, y: 460, w: 750, h: 420, style: 'parchment' },
    { x: 740, y: 400, w: 220, h: 30, style: 'parchment' },
    { x: 1040, y: 330, w: 240, h: 30, style: 'parchment' },
    { x: 1360, y: 440, w: 680, h: 420, style: 'parchment' },
    { x: 1460, y: 230, w: 180, h: 24, style: 'bamboo' },

    // Region 2: Whispering Bamboo
    { x: 2140, y: 380, w: 260, h: 28, style: 'bamboo' },
    { x: 2480, y: 300, w: 220, h: 28, style: 'bamboo' },
    { x: 2780, y: 210, w: 340, h: 32, style: 'bamboo' },
    { x: 3680, y: 320, w: 320, h: 32, style: 'bamboo' },
    { x: 4080, y: 420, w: 420, h: 420, style: 'parchment' },

    // Region 3: The Inkwell Depths
    { x: 4500, y: 420, w: 480, h: 55, style: 'inkstone' },
    { id: 'crack1', x: 4980, y: 420, w: 160, h: 28, style: 'cracked' },
    { x: 5140, y: 420, w: 640, h: 55, style: 'inkstone' },
    { x: 5450, y: 290, w: 220, h: 26, style: 'inkstone' },
    { x: 4560, y: 780, w: 1160, h: 320, style: 'inkstone' },
    { x: 4810, y: 660, w: 170, h: 24, style: 'bamboo' },
    { x: 5210, y: 660, w: 170, h: 24, style: 'bamboo' },
    { x: 4990, y: 545, w: 140, h: 24, style: 'bamboo' },

    // Upper Inkwell Sanctuary
    { x: 5880, y: 360, w: 220, h: 28, style: 'bamboo' },
    { x: 6180, y: 300, w: 580, h: 450, style: 'parchment' },

    // Region 4: Cloud-Scroll Peaks
    { x: 6480, y: 170, w: 180, h: 24, style: 'bamboo' },
    { x: 6760, y: 60, w: 260, h: 28, style: 'parchment' },
    { x: 7160, y: 10, w: 220, h: 24, style: 'bamboo' },
    { x: 7520, y: -40, w: 280, h: 28, style: 'parchment' },
    { x: 7920, y: -120, w: 340, h: 32, style: 'bamboo' },

    // Region 5: The Crimson Citadel & Boss Arena (With escape stepping ledge under crack2!)
    { x: 8420, y: -60, w: 520, h: 520, style: 'crimson' },
    { x: 9040, y: -130, w: 220, h: 28, style: 'crimson' },
    { id: 'crack2', x: 9340, y: -130, w: 160, h: 28, style: 'cracked' },
    { x: 9340, y: 120, w: 160, h: 24, style: 'bamboo' },
    { x: 9170, y: 5, w: 130, h: 22, style: 'bamboo' },
    { x: 9500, y: -130, w: 320, h: 520, style: 'crimson' },
    { x: 9920, y: -210, w: 920, h: 600, style: 'crimson' },
    { x: 10040, y: -330, w: 150, h: 22, style: 'bamboo' },
    { x: 10560, y: -330, w: 150, h: 22, style: 'bamboo' },

    // Region 6: The Celestial Paper Realm (Unlocks when 15/15 Gold Seals are collected!)
    { celestial: true, x: 10940, y: -240, w: 240, h: 24, style: 'bamboo' },
    { celestial: true, x: 11280, y: -310, w: 260, h: 24, style: 'parchment' },
    { celestial: true, x: 11640, y: -390, w: 280, h: 26, style: 'bamboo' },
    // Main Celestial Citadel block carved with a hidden wall entrance at x=12020 (y=-335 to -180)
    { celestial: true, x: 12020, y: -470, w: 680, h: 135, style: 'parchment' },
    { celestial: true, x: 12020, y: -180, w: 680, h: 130, style: 'parchment' },
    { celestial: true, x: 12660, y: -335, w: 40, h: 155, style: 'parchment' },
    { celestial: true, x: 12180, y: -610, w: 360, h: 24, style: 'bamboo' }
];

const movingPlatforms = [
    { x: 7100, y: 20, w: 160, h: 24, startX: 7080, endX: 7320, speed: 1.8, dir: 1, dx: 0, style: 'bamboo' },
    { x: 8820, y: -190, w: 150, h: 24, startX: 8780, endX: 8960, speed: 1.6, dir: 1, dx: 0, style: 'crimson' }
];

const updrafts = [
    { x: 3260, y: 60, w: 140, h: 440 },
    { x: 3480, y: 20, w: 140, h: 460 },
    { x: 5000, y: 360, w: 120, h: 420 },
    { x: 8280, y: -260, w: 130, h: 360 },
    { x: 9355, y: -200, w: 130, h: 320 }
];

const shrines = [
    { id: 0, x: 240, y: 460 }, { id: 1, x: 1750, y: 440 }, { id: 2, x: 2940, y: 210 },
    { id: 3, x: 4280, y: 420 }, { id: 4, x: 5300, y: 420 }, { id: 5, x: 6420, y: 300 },
    { id: 6, x: 8090, y: -120 }, { id: 7, x: 8650, y: -60 }, { id: 8, x: 10020, y: -210 },
    { id: 9, x: 12360, y: -470 }
];

const scrolls = [
    { id: 'glide', x: 2950, y: 155, color: '#2b8a78' },
    { id: 'slam', x: 5560, y: 235, color: '#b8332a' },
    { id: 'dash', x: 8160, y: -175, color: '#d49b35' }
];

const goldSeals = [
    { id: 1, x: 850, y: 340 }, { id: 2, x: 1550, y: 175 }, { id: 3, x: 2590, y: 240 },
    { id: 4, x: 3325, y: 110 }, { id: 5, x: 4650, y: 350 }, { id: 6, x: 4680, y: 720 },
    { id: 7, x: 5580, y: 720 }, { id: 8, x: 6580, y: 235 }, { id: 9, x: 6890, y: 0 },
    { id: 10, x: 7660, y: -100 }, { id: 11, x: 8345, y: -220 }, { id: 12, x: 8890, y: -250 },
    { id: 13, x: 9150, y: -190 }, { id: 14, x: 9420, y: 65 }, { id: 15, x: 10420, y: -285 }
];

const initialEnemies = [
    { type: 'blot', x: 1620, y: 422, minX: 1400, maxX: 1960, vx: 1.5, alive: true, flatTimer: 0 },
    { type: 'spiky', x: 4750, y: 402, minX: 4540, maxX: 4930, vx: 1.7, alive: true, flatTimer: 0 },
    { type: 'blot', x: 5100, y: 762, minX: 4640, maxX: 5640, vx: 2.1, alive: true, flatTimer: 0 },
    { type: 'wasp', x: 6920, y: -10, minX: 6780, maxX: 7180, vx: 2.2, alive: true, flatTimer: 0 },
    { type: 'spiky', x: 8720, y: -78, minX: 8460, maxX: 8900, vx: 2.2, alive: true, flatTimer: 0 },
    { type: 'wasp', x: 9660, y: -195, minX: 9520, maxX: 9800, vx: 2.5, alive: true, flatTimer: 0 }
];

const npcs = [
    { key: 'crane1', type: 'crane', x: 440, y: 460, dir: -1, talked: false },
    { key: 'frog1', type: 'frog', x: 1440, y: 440, dir: 1, talked: false },
    { key: 'crane2', type: 'crane', x: 3050, y: 210, dir: 1, talked: false },
    { key: 'spirit1', type: 'frog', x: 4840, y: 420, dir: 1, talked: false },
    { key: 'elder1', type: 'crane', x: 6320, y: 300, dir: -1, talked: false },
    { key: 'guard1', type: 'crane', x: 10120, y: -210, dir: -1, talked: false }
];
