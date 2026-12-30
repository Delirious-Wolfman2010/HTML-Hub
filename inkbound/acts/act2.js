// act 2: underground cave / catacombs
// added breakable cracked floors here so the slam ability actually has a point
window.INKBOUND_ACTS = window.INKBOUND_ACTS || {};
window.INKBOUND_ACTS.act2 = {
    act: 2,
    roman: "ACT II",
    subtitle: "The Inkwell Depths & Sunken Catacombs",
    platforms: [
        // upper inkwell
        { x: 4500, y: 420, w: 480, h: 55, style: "inkstone" },
        { id: "crack1", x: 4980, y: 420, w: 160, h: 28, style: "cracked" },
        { x: 5140, y: 420, w: 640, h: 55, style: "inkstone" },
        { x: 5460, y: 285, w: 210, h: 26, style: "inkstone" },
        { x: 4560, y: 780, w: 700, h: 42, style: "inkstone" },
        { id: "crack_catacomb", x: 5260, y: 780, w: 150, h: 28, style: "cracked" },
        { x: 5410, y: 780, w: 350, h: 42, style: "inkstone" },
        { x: 4800, y: 655, w: 165, h: 24, style: "bamboo" },
        { x: 5215, y: 655, w: 165, h: 24, style: "bamboo" },
        { x: 4990, y: 540, w: 140, h: 24, style: "bamboo" },

        // deep catacombs (y=1060 is super deep down, hope the camera follows properly)
        { x: 4680, y: 1060, w: 1080, h: 160, style: "inkstone" },
        { x: 4860, y: 945, w: 175, h: 24, style: "bamboo" },
        { x: 5150, y: 915, w: 175, h: 24, style: "parchment" },
        { x: 5440, y: 955, w: 165, h: 24, style: "bamboo" },

        // sanctuary exit
        { x: 5895, y: 355, w: 205, h: 28, style: "bamboo" },
        { x: 6195, y: 300, w: 565, h: 450, style: "parchment" }
    ],
    movingPlatforms: [],
    updrafts: [
        // elevator updrafts so u dont get softlocked at the bottom
        { x: 5000, y: 360, w: 120, h: 420 },
        { x: 5625, y: 730, w: 120, h: 330 }
    ],
    shrines: [
        { id: 1, x: 6420, y: 300 }
    ],
    scrolls: [],
    goldSeals: [
        { id: 5, x: 4650, y: 350 }, { id: 6, x: 4680, y: 720 },
        { id: 7, x: 5580, y: 720 }, { id: 8, x: 4770, y: 1005 }, { id: 9, x: 5235, y: 860 }
    ],
    enemies: [
        { type: "spiky", x: 4610, y: 402, minX: 4520, maxX: 4700, vx: 1.7, alive: true, flatTimer: 0 },
        { type: "blot", x: 4920, y: 762, minX: 4640, maxX: 5210, vx: 2.1, alive: true, flatTimer: 0 },
        { type: "spiky", x: 5120, y: 1042, minX: 4860, maxX: 5520, vx: 2.0, alive: true, flatTimer: 0 }
    ],
    npcs: [
        { key: "spirit1", type: "frog", x: 4895, y: 420, dir: 1, talked: false },
        { key: "elder1", type: "crane", x: 6310, y: 300, dir: -1, talked: false }
    ]
};
