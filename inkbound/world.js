const ALL_ACTS = [
    window.INKBOUND_ACTS.act1,
    window.INKBOUND_ACTS.act2,
    window.INKBOUND_ACTS.act3,
    window.INKBOUND_ACTS.act4
];

const platforms = ALL_ACTS.flatMap(a => a.platforms);
const movingPlatforms = ALL_ACTS.flatMap(a => a.movingPlatforms);
const updrafts = ALL_ACTS.flatMap(a => a.updrafts);
const shrines = ALL_ACTS.flatMap(a => a.shrines);
const scrolls = ALL_ACTS.flatMap(a => a.scrolls);
const goldSeals = ALL_ACTS.flatMap(a => a.goldSeals);
const initialEnemies = ALL_ACTS.flatMap(a => a.enemies);
const npcs = ALL_ACTS.flatMap(a => a.npcs);

function loadActWorld(actNum) {
    return window.INKBOUND_ACTS["act" + actNum] || null;
}
