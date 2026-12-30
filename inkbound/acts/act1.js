// act 1: tutorial zone / meadows
// spent way too long tweaking jump heights on graph paper in algebra 2
window.INKBOUND_ACTS = window.INKBOUND_ACTS || {};
window.INKBOUND_ACTS.act1 = {
    act: 1,
    roman: "ACT I",
    subtitle: "The Folded Meadows & Whispering Bamboo",
    platforms: [
        // spawn area - made the floor super thick so player doesnt clip into the void
        { x: -100, y: 460, w: 750, h: 420, style: "parchment" },
        { x: 765, y: 395, w: 210, h: 30, style: "parchment" },
        { x: 1085, y: 320, w: 225, h: 30, style: "parchment" },
        { x: 1410, y: 440, w: 640, h: 420, style: "parchment" },
        { x: 1510, y: 225, w: 175, h: 24, style: "bamboo" },

        // bamboo parkour section (do NOT move x:2855 or the jump becomes frame-perfect)
        { x: 2180, y: 375, w: 245, h: 28, style: "bamboo" },
        { x: 2540, y: 290, w: 205, h: 28, style: "bamboo" },
        { x: 2855, y: 205, w: 300, h: 32, style: "bamboo" },
        { x: 3680, y: 320, w: 310, h: 32, style: "bamboo" },
        { x: 4095, y: 420, w: 405, h: 420, style: "parchment" }
    ],
    movingPlatforms: [],
    updrafts: [
        // wind tunnels so u can actually use the glide scroll
        { x: 3260, y: 60, w: 140, h: 440 },
        { x: 3480, y: 20, w: 140, h: 460 }
    ],
    shrines: [
        { id: 0, x: 240, y: 460 }
    ],
    scrolls: [
        // put all 3 movement abilities in act 1 cuz otherwise testing act 2 takes forever
        { id: "glide", x: 435, y: 405, color: "#2b8a78" },
        { id: "dash", x: 1190, y: 265, color: "#d49b35" },
        { id: "slam", x: 1615, y: 385, color: "#b8332a" }
    ],
    goldSeals: [
        { id: 1, x: 870, y: 335 }, { id: 2, x: 1595, y: 170 },
        { id: 3, x: 2640, y: 230 }, { id: 4, x: 3325, y: 110 }
    ],
    enemies: [
        // test dummy ink blot guy
        { type: "blot", x: 1780, y: 422, minX: 1650, maxX: 2010, vx: 1.5, alive: true, flatTimer: 0 }
    ],
    npcs: [
        { key: "crane1", type: "crane", x: 530, y: 460, dir: -1, talked: false },
        { key: "frog1", type: "frog", x: 1455, y: 440, dir: 1, talked: false },
        { key: "crane2", type: "crane", x: 3050, y: 205, dir: 1, talked: false }
    ]
};
