// world.js - glues all 4 act files together so i dont have to scroll past 500 lines of platform coords anymore
// flatMap is lowkey goated thank you mdn docs

const ALL_ACTS = [
    window.INKBOUND_ACTS.act1,
    window.INKBOUND_ACTS.act2,
    window.INKBOUND_ACTS.act3,
    window.INKBOUND_ACTS.act4
];

// flattening everything into giant arrays like a real game engine (trust)
const platforms = ALL_ACTS.flatMap(bro => bro.platforms);
const movingPlatforms = ALL_ACTS.flatMap(bro => bro.movingPlatforms);
const updrafts = ALL_ACTS.flatMap(bro => bro.updrafts);
const shrines = ALL_ACTS.flatMap(bro => bro.shrines);
const scrolls = ALL_ACTS.flatMap(bro => bro.scrolls);
const goldSeals = ALL_ACTS.flatMap(bro => bro.goldSeals);
const initialEnemies = ALL_ACTS.flatMap(bro => bro.enemies);
const npcs = ALL_ACTS.flatMap(bro => bro.npcs);

// i think i wrote this for debugging acts individually at 2am, keeping it just in case
function loadActWorld(actNum) {
    return window.INKBOUND_ACTS["act" + actNum] || null;
}
