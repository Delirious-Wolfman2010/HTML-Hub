const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let masterGain = null;
let masterVolume = parseFloat(localStorage.getItem('inkbound_volume') ?? '0.8');
let bgmMuted = false;
let bgmStep = 0;
let bgmInterval = null;
const sfxLastTime = {};

function ensureAudio() {
    if (!audioCtx) {
        audioCtx = new AudioCtx({ latencyHint: "playback" });
        masterGain = audioCtx.createGain();
        masterGain.gain.value = masterVolume;
        masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function setMasterVolume(v) {
    masterVolume = Math.max(0, Math.min(1, v));
    localStorage.setItem('inkbound_volume', String(masterVolume));
    if (masterGain && audioCtx) masterGain.gain.setTargetAtTime(masterVolume, audioCtx.currentTime, 0.02);
}

function playNote(type, freq, startFreq, endFreq, dur, peakGain, delay = 0) {
    if (!audioCtx || !masterGain || masterVolume <= 0.001) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    if (freq !== null) {
        osc.frequency.setValueAtTime(freq, now);
    } else {
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.03, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch (e) {}
    };
    osc.start(now);
    osc.stop(now + dur + 0.02);
}

function startAmbientMusic() {
    if (bgmInterval) return;
    const scales = {
        calm: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
        depths: [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
        citadel: [220.00, 246.94, 261.63, 329.63, 349.23, 440.00, 493.88]
    };
    bgmInterval = setInterval(() => {
        if (!isPlaying || bgmMuted || masterVolume <= 0.001) return;
        try {
            ensureAudio();
            if (audioCtx.state !== 'running') return;
            let pool = scales.calm;
            if (typeof currentRegion !== 'undefined') {
                if (currentRegion === 'inkwell') pool = scales.depths;
                else if (currentRegion === 'citadel') pool = scales.citadel;
            }
            if (bgmStep % 2 === 0 || Math.random() < 0.4) {
                const freq = pool[Math.floor(Math.random() * pool.length)];
                playNote('sine', freq, null, null, 1.1, 0.032, 0);
            }
            if (bgmStep % 6 === 0) {
                playNote('triangle', pool[0] * 0.5, null, null, 2.2, 0.02, 0);
            }
            bgmStep++;
        } catch (e) {}
    }, 650);
}

function toggleMusic() {
    bgmMuted = !bgmMuted;
    playSfx('fold');
}

function playSfx(type) {
    try {
        const nowMs = performance.now();
        if (sfxLastTime[type] && nowMs - sfxLastTime[type] < 45) return;
        sfxLastTime[type] = nowMs;

        ensureAudio();
        if (audioCtx.state !== 'running') return;

        if (type === 'jump') {
            playNote('triangle', null, 220, 520, 0.14, 0.13);
        } else if (type === 'dash') {
            playNote('triangle', null, 620, 190, 0.16, 0.15);
        } else if (type === 'fold') {
            playNote('sawtooth', null, 760, 180, 0.06, 0.07);
        } else if (type === 'stomp') {
            playNote('square', null, 310, 660, 0.12, 0.14);
        } else if (type === 'hurt') {
            playNote('sawtooth', null, 190, 75, 0.25, 0.18);
        } else if (type === 'seal') {
            playNote('sine', 587.33, null, null, 0.16, 0.15, 0);
            playNote('sine', 880, null, null, 0.28, 0.15, 0.08);
        } else if (type === 'chime') {
            [1046.5, 1318.5, 1567.98, 2093.0].forEach((freq, i) => {
                playNote('sine', freq, null, null, 0.55, 0.08, i * 0.08);
            });
        } else if (type === 'shrine') {
            playNote('sine', null, 440, 659.25, 0.55, 0.16);
        } else if (type === 'slam') {
            playNote('square', null, 140, 42, 0.22, 0.2);
        } else if (type === 'npc') {
            playNote('triangle', 480 + Math.random() * 140, null, null, 0.045, 0.04);
        }
    } catch (e) {}
}
