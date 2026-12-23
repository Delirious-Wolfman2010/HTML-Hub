const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let masterGain = null;
let masterVolume = parseFloat(localStorage.getItem('inkbound_volume') ?? '0.8');
let bgmMuted = false;
let bgmStep = 0;
let bgmInterval = null;

function ensureAudio() {
    if (!audioCtx) {
        audioCtx = new AudioCtx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
}
function setMasterVolume(v) {
    masterVolume = Math.max(0, Math.min(1, v));
    localStorage.setItem('inkbound_volume', String(masterVolume));
    if (masterGain) masterGain.gain.value = masterVolume;
}

function startAmbientMusic() {
    if (bgmInterval) return;
    const scales = {
        calm: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
        depths: [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
        citadel: [220.00, 246.94, 261.63, 329.63, 349.23, 440.00, 493.88]
    };
    bgmInterval = setInterval(() => {
        if (!isPlaying || bgmMuted) return;
        try {
            ensureAudio();
            const now = audioCtx.currentTime;
            let pool = scales.calm;
            if (typeof currentRegion !== 'undefined') {
                if (currentRegion === 'inkwell') pool = scales.depths;
                else if (currentRegion === 'citadel') pool = scales.citadel;
            }
            // Gentle koto pluck on beat
            if (bgmStep % 2 === 0 || Math.random() < 0.45) {
                const freq = pool[Math.floor(Math.random() * pool.length)];
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.001, now);
                gain.gain.linearRampToValueAtTime(0.032, now + 0.04);
                gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
                osc.connect(gain); gain.connect(masterGain);
                osc.start(now); osc.stop(now + 1.45);
            }
            // Warm low drone every 8 steps
            if (bgmStep % 8 === 0) {
                const pad = audioCtx.createOscillator();
                const pGain = audioCtx.createGain();
                pad.type = 'triangle';
                pad.frequency.setValueAtTime(pool[0] * 0.5, now);
                pGain.gain.setValueAtTime(0.001, now);
                pGain.gain.linearRampToValueAtTime(0.022, now + 0.6);
                pGain.gain.exponentialRampToValueAtTime(0.0008, now + 3.2);
                pad.connect(pGain); pGain.connect(masterGain);
                pad.start(now); pad.stop(now + 3.25);
            }
            bgmStep++;
        } catch (e) {}
    }, 440);
}

function toggleMusic() {
    bgmMuted = !bgmMuted;
    playSfx('fold');
}

function playSfx(type) {
    try {
        ensureAudio();
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        if (type === 'jump') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
            gain.gain.setValueAtTime(0.13, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.15);
        } else if (type === 'dash') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(620, now);
            osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.17);
        } else if (type === 'fold') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(760, now);
            osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
            gain.gain.setValueAtTime(0.07, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.065);
        } else if (type === 'stomp') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(310, now);
            osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.13);
        } else if (type === 'hurt') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(190, now);
            osc.frequency.linearRampToValueAtTime(75, now + 0.25);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.26);
        } else if (type === 'seal') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, now);
            osc.frequency.setValueAtTime(880, now + 0.08);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.35);
        } else if (type === 'chime') {
        [1046.5, 1318.5, 1567.98, 2093.0].forEach((freq, i) => {
            const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.08);
            gain.gain.setValueAtTime(0.001, now + i * 0.08);
            gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.65);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now + i * 0.08); osc.stop(now + i * 0.08 + 0.68);
        });
    } else if (type === 'shrine') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.7);
        } else if (type === 'slam') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.23);
        } else if (type === 'npc') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(480 + Math.random() * 140, now);
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
            osc.connect(gain); gain.connect(masterGain);
            osc.start(now); osc.stop(now + 0.045);
        }
    } catch (e) {}
}
