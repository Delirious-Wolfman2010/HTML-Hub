// act 3: sky pagoda / negative y coordinates go brrrrr
// reminder: negative y means UP in canvas. i forgot this 3 times and put platforms underground
window.INKBOUND_ACTS = window.INKBOUND_ACTS || {};
window.INKBOUND_ACTS.act3 = {
    act: 3,
    roman: "ACT III",
    subtitle: "Cloud-Scroll Peaks & High Pagoda Sky-Gauntlet",
    platforms: [
        { x: 6485, y: 165, w: 170, h: 24, style: "bamboo" },
        { x: 6770, y: 55, w: 245, h: 28, style: "parchment" },
        { x: 7545, y: -45, w: 265, h: 28, style: "parchment" },
        { x: 7955, y: -125, w: 315, h: 32, style: "bamboo" },
        // high pagoda path (extra hard jumps for the gold seals)
        { x: 7110, y: -275, w: 195, h: 24, style: "parchment" },
        { x: 7520, y: -355, w: 215, h: 24, style: "bamboo" },
        { x: 7940, y: -415, w: 245, h: 26, style: "parchment" }
    ],
    movingPlatforms: [
        { x: 7100, y: 20, w: 160, h: 24, startX: 7080, endX: 7340, speed: 1.9, dir: 1, dx: 0, style: "bamboo" },
        { x: 7760, y: -385, w: 145, h: 22, startX: 7745, endX: 7915, speed: 1.8, dir: 1, dx: 0, style: "parchment" }
    ],
    updrafts: [
        { x: 7355, y: -365, w: 130, h: 340 },
        { x: 8280, y: -260, w: 130, h: 360 }
    ],
    shrines: [],
    scrolls: [],
    goldSeals: [
        { id: 10, x: 6570, y: 235 }, { id: 11, x: 6890, y: -5 }, { id: 12, x: 7675, y: -105 },
        { id: 13, x: 7205, y: -330 }, { id: 14, x: 7625, y: -410 }, { id: 15, x: 8060, y: -470 }
    ],
    enemies: [
        // paper wasps are annoying af, nerfed their speed from 3.0 to 2.2
        { type: "wasp", x: 6920, y: -10, minX: 6780, maxX: 7180, vx: 2.2, alive: true, flatTimer: 0 },
        { type: "wasp", x: 7820, y: -440, minX: 7540, maxX: 8140, vx: 2.3, alive: true, flatTimer: 0 }
    ],
    npcs: []
};
