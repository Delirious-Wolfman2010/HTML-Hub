// act 4: final boss arena + secret 20/20 seals ending area
// my energy drink wore off an hour ago send help
window.INKBOUND_ACTS = window.INKBOUND_ACTS || {};
window.INKBOUND_ACTS.act4 = {
    act: 4,
    roman: "ACT IV",
    subtitle: "The Crimson Citadel & Celestial Paper Realm",
    platforms: [
        // citadel and shogun boss arena
        { x: 8420, y: -60, w: 520, h: 520, style: "crimson" },
        { x: 9075, y: -130, w: 205, h: 28, style: "crimson" },
        { id: "crack2", x: 9340, y: -130, w: 160, h: 28, style: "cracked" },
        { x: 9340, y: 120, w: 160, h: 24, style: "bamboo" },
        { x: 9170, y: 5, w: 130, h: 22, style: "bamboo" },
        { x: 9500, y: -130, w: 320, h: 520, style: "crimson" },
        { x: 9945, y: -210, w: 895, h: 600, style: "crimson" },
        { x: 10045, y: -335, w: 145, h: 22, style: "bamboo" },
        { x: 10565, y: -335, w: 145, h: 22, style: "bamboo" },

        // celestial paper realm (only spawns when u have all 20/20 seals!!)
        { celestial: true, x: 10940, y: -240, w: 240, h: 24, style: "bamboo" },
        { celestial: true, x: 11280, y: -310, w: 260, h: 24, style: "parchment" },
        { celestial: true, x: 11640, y: -390, w: 280, h: 26, style: "bamboo" },
        { celestial: true, x: 12020, y: -470, w: 680, h: 135, style: "parchment" },
        { celestial: true, x: 12020, y: -180, w: 680, h: 130, style: "parchment" },
        { celestial: true, x: 12660, y: -335, w: 40, h: 155, style: "parchment" },
        { celestial: true, x: 12180, y: -610, w: 360, h: 24, style: "bamboo" }
    ],
    movingPlatforms: [
        { x: 8820, y: -190, w: 150, h: 24, startX: 8780, endX: 8975, speed: 1.7, dir: 1, dx: 0, style: "crimson" }
    ],
    updrafts: [
        { x: 9355, y: -200, w: 130, h: 320 }
    ],
    shrines: [
        // final checkpoint right before the shogun so u dont rage quit
        { id: 2, x: 10020, y: -210 }
    ],
    scrolls: [],
    goldSeals: [
        { id: 16, x: 8345, y: -220 }, { id: 17, x: 8890, y: -250 }, { id: 18, x: 9175, y: -190 },
        { id: 19, x: 9420, y: 65 }, { id: 20, x: 10420, y: -285 }
    ],
    enemies: [
        { type: "spiky", x: 8720, y: -78, minX: 8460, maxX: 8900, vx: 2.2, alive: true, flatTimer: 0 },
        { type: "wasp", x: 9175, y: -195, minX: 9085, maxX: 9265, vx: 2.4, alive: true, flatTimer: 0 }
    ],
    npcs: [
        { key: "guard1", type: "crane", x: 9660, y: -130, dir: -1, talked: false }
    ]
};
