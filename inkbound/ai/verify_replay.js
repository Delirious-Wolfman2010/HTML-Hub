const fs = require("fs");
const { InkboundSim } = require("./sim");

const mode = process.argv[2]; // "any" or "100"
const inFile = process.argv[3];
const outFile = process.argv[4];

const actions = JSON.parse(fs.readFileSync(inFile, "utf8"));
const sim = new InkboundSim();
for (let i = 0; i < actions.length; i++) {
    sim.step(actions[i]);
}

const sd = sim.saveData;
const ok = mode === "100"
    ? (sd.seals.length === 20 && sd.bossDefeated && sd.shrinesLit >= 3 && sd.kills >= 25 && sd.achievements.length >= 20)
    : (sd.seals.length === 20 && sd.bossDefeated);

if (!ok) {
    process.stderr.write(`VERIFY_FAIL seals=${sd.seals.length} boss=${sd.bossDefeated} shrines=${sd.shrinesLit} kills=${sd.kills} achs=${sd.achievements.length}\n`);
    process.exit(1);
}

const payload = {
    category: mode === "100" ? "100% (20 Seals + 20 Achievements)" : "Any% (All 20 Seals + Shogun)",
    completed: true,
    frames: actions.length,
    timeMs: Math.round(actions.length * (1000 / 60)),
    seals: sd.seals.length,
    kills: sd.kills,
    achievements: sd.achievements.length,
    actions
};
fs.writeFileSync(outFile, `window.TAS_BOT_RUN = ${JSON.stringify(payload)};\n`);
process.stdout.write(`VERIFIED frames=${actions.length} ms=${payload.timeMs} achs=${sd.achievements.length}\n`);
