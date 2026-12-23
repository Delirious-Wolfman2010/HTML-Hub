(function () {
    const ROBE_COLORS = [
        { id: 'crimson', fill: '#b8332a', shade: '#87211a' },
        { id: 'cobalt',  fill: '#2b5b84', shade: '#1c3e5c' },
        { id: 'jade',    fill: '#2e7d5b', shade: '#1e543d' },
        { id: 'gold',    fill: '#d49b35', shade: '#9e701e' },
        { id: 'plum',    fill: '#7a3b69', shade: '#522546' },
        { id: 'ink',     fill: '#2b241f', shade: '#171310' },
        { id: 'ivory',   fill: '#f4ece0', shade: '#cbbda6' },
        { id: 'sunset',  fill: '#d96528', shade: '#9e4314' }
    ];
    const TRIM_COLORS = [
        { id: 'gold', fill: '#f0b840' }, { id: 'crimson', fill: '#d63c31' },
        { id: 'ivory', fill: '#fffaf0' }, { id: 'ink', fill: '#1f1914' },
        { id: 'cyan', fill: '#48a9c5' }, { id: 'jade', fill: '#46a87a' },
        { id: 'violet', fill: '#9b6bc2' }, { id: 'coral', fill: '#eb7a8c' }
    ];
    const HAT_IDS = ['none', 'kabuto', 'kasa', 'crane', 'kitsune', 'crown', 'dragon', 'oni'];
    const EYE_IDS = ['determined', 'fierce', 'calm', 'star'];
    const TRAIL_IDS = ['petals', 'ink', 'gold', 'lightning'];
    const ARENAS = [
        {
            id: 'dojo', bgTop: '#f5ebd8', bgBot: '#e3d0b1',
            platforms: [
                { x: 60, y: 410, w: 780, h: 28 }, { x: 140, y: 300, w: 190, h: 16 },
                { x: 570, y: 300, w: 190, h: 16 }, { x: 345, y: 205, w: 210, h: 16 }
            ]
        },
        {
            id: 'pagoda', bgTop: '#e8eef5', bgBot: '#cbd7e6',
            platforms: [
                { x: 90, y: 415, w: 260, h: 24 }, { x: 550, y: 415, w: 260, h: 24 },
                { x: 330, y: 325, w: 240, h: 16 }, { x: 120, y: 225, w: 180, h: 16 },
                { x: 600, y: 225, w: 180, h: 16 }, { x: 375, y: 145, w: 150, h: 14 }
            ]
        },
        {
            id: 'bridge', bgTop: '#eaf2e6', bgBot: '#cddbc6',
            platforms: [
                { x: 40, y: 405, w: 820, h: 26 }, { x: 220, y: 285, w: 150, h: 16 },
                { x: 530, y: 285, w: 150, h: 16 }, { x: 385, y: 180, w: 130, h: 15 }
            ]
        }
    ];

    const DEFAULT_PROFILES = {
        mode: '2p', arena: 'dojo',
        p1: { name: 'Player 1', robe: 'crimson', trim: 'gold', hat: 'kabuto', eyes: 'determined', trail: 'petals' },
        p2: { name: 'Player 2', robe: 'cobalt',  trim: 'ivory', hat: 'kasa',   eyes: 'fierce',     trail: 'ink' }
    };
    const savedRawDuel = localStorage.getItem('inkbound_duel_profiles');
    let duelConfig = Object.assign(JSON.parse(JSON.stringify(DEFAULT_PROFILES)), JSON.parse(savedRawDuel || '{}'));
    if (!savedRawDuel && ('ontouchstart' in window || window.innerWidth <= 820)) duelConfig.mode = 'bot';
    duelConfig.p1 = Object.assign({}, DEFAULT_PROFILES.p1, duelConfig.p1 || {});
    duelConfig.p2 = Object.assign({}, DEFAULT_PROFILES.p2, duelConfig.p2 || {});
    const saveDuelConfig = () => localStorage.setItem('inkbound_duel_profiles', JSON.stringify(duelConfig));
    const sfx = name => { if (typeof playSfx === 'function') try { playSfx(name); } catch (_) {} };
    const getRobe = id => ROBE_COLORS.find(c => c.id === id) || ROBE_COLORS[0];
    const getTrim = id => TRIM_COLORS.find(c => c.id === id) || TRIM_COLORS[0];
    function dt() {
        const lang = (typeof currentLang !== 'undefined' && currentLang) || 'en';
        return (typeof DUEL_I18N !== 'undefined' && (DUEL_I18N[lang] || DUEL_I18N.en)) || {
            menuBtn: "⚔️ Origami Duel (2P)", title: "⚔️ ORIGAMI DUEL — 2P ARENA", exit: "✕ Exit Arena",
            mode: "Mode:", mode2p: "2 Players (Local)", modeBot: "1P vs. Ink Bot", arena: "Arena:",
            arenas: { dojo: "Crimson Dojo", pagoda: "Floating Pagodas", bridge: "Bamboo Bridge" },
            p1Badge: "PLAYER 1 (WASD + E Dash)", p2Badge: "PLAYER 2 (Arrows + Shift Dash)", botBadge: "INK BOT (AI Rival)",
            robe: "Robe", scarf: "Scarf", trail: "Trail", hat: "Hat", eyes: "Eyes",
            hats: { none: "None", kabuto: "Kabuto Helm", kasa: "Ronin Kasa", crane: "Paper Crane", kitsune: "Kitsune Ears", crown: "Origami Crown", dragon: "Paper Dragon", oni: "Oni Mask" },
            eyeTypes: { determined: "Determined", fierce: "Fierce", calm: "Calm", star: "Starlight" },
            trails: { petals: "Sakura Petals", ink: "Sumi Brush", gold: "Gold Leaf", lightning: "Storm Spark" },
            startBtn: "Start Best-of-5 Duel", customizeBtn: "Customize Fighters", rematchBtn: "Rematch",
            roundFmt: "ROUND {r} • FIRST TO 3", matchComplete: "MATCH COMPLETE",
            fightFmt: "ROUND {r} — FIGHT!", roundWinFmt: "{name} TAKES ROUND {r}!", matchWinFmt: "👑 {name} WINS THE DUEL!"
        };
    }

    function drawOrigamiFighter(ctx, opts) {
        const { x, y, facing = 1, profile, vx = 0, vy = 0, dashTimer = 0, slamActive = false, hurtTimer = 0, shield = false, speedBoost = 0, scale = 1 } = opts;
        const robe = getRobe(profile.robe), trim = getTrim(profile.trim);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        if (hurtTimer > 0 && Math.floor(hurtTimer / 3) % 2 === 0) ctx.globalAlpha = 0.55;
        if (shield) {
            ctx.save(); ctx.strokeStyle = '#f0b840'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.arc(0, -24, 34, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        if (speedBoost > 0) {
            ctx.save(); ctx.strokeStyle = '#48a9c5'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-facing * 24, -36); ctx.lineTo(-facing * 42, -36);
            ctx.moveTo(-facing * 20, -20); ctx.lineTo(-facing * 38, -20); ctx.stroke(); ctx.restore();
        }
        ctx.rotate(dashTimer > 0 ? facing * 0.28 : Math.max(-0.16, Math.min(0.16, vx * 0.025)));
        ctx.scale(slamActive ? 0.88 : (vy < -3 ? 0.94 : 1), slamActive ? 1.16 : (vy < -3 ? 1.08 : 1));

        const wave = Math.sin(performance.now() * 0.012) * 4;
        ctx.fillStyle = trim.fill; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-facing * 6, -31); ctx.lineTo(-facing * 26, -28 + wave);
        ctx.lineTo(-facing * 22, -20 + wave * 0.6); ctx.lineTo(-facing * 5, -24); ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = robe.shade;
        ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-17, 0); ctx.lineTo(17, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = robe.fill;
        ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(-14, -2); ctx.lineTo(facing * 4, -2); ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = trim.fill;
        ctx.beginPath(); ctx.moveTo(-11, -33); ctx.lineTo(11, -33); ctx.lineTo(9, -26); ctx.lineTo(-9, -26); ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.moveTo(-12, -33); ctx.lineTo(-10, -52); ctx.lineTo(0, -56); ctx.lineTo(10, -52); ctx.lineTo(12, -33); ctx.closePath(); ctx.fill(); ctx.stroke();

        const eyeX = facing * 4;
        ctx.fillStyle = '#1f1914'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.8;
        if (profile.eyes === 'fierce') {
            ctx.beginPath(); ctx.moveTo(eyeX - 5, -45); ctx.lineTo(eyeX - 1, -43); ctx.moveTo(eyeX + 6, -45); ctx.lineTo(eyeX + 2, -43); ctx.stroke();
            ctx.fillRect(eyeX - 4, -42, 2.5, 2.5); ctx.fillRect(eyeX + 2.5, -42, 2.5, 2.5);
        } else if (profile.eyes === 'calm') {
            ctx.beginPath(); ctx.arc(eyeX - 3, -42, 2.2, 0, Math.PI); ctx.arc(eyeX + 3.5, -42, 2.2, 0, Math.PI); ctx.stroke();
        } else if (profile.eyes === 'star') {
            ctx.fillStyle = trim.fill;
            ctx.beginPath(); ctx.arc(eyeX - 3, -42.5, 2.6, 0, Math.PI * 2); ctx.arc(eyeX + 3.5, -42.5, 2.6, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillRect(eyeX - 4, -44, 2.6, 4); ctx.fillRect(eyeX + 2.5, -44, 2.6, 4);
        }

        ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.8;
        if (profile.hat === 'kabuto') {
            ctx.fillStyle = robe.shade;
            ctx.beginPath(); ctx.moveTo(-15, -50); ctx.lineTo(0, -63); ctx.lineTo(15, -50); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = trim.fill;
            ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(-7, -67); ctx.lineTo(0, -61); ctx.lineTo(7, -67); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (profile.hat === 'kasa') {
            ctx.fillStyle = '#e5c687';
            ctx.beginPath(); ctx.moveTo(-22, -50); ctx.lineTo(0, -64); ctx.lineTo(22, -50); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (profile.hat === 'crane') {
            ctx.fillStyle = trim.fill;
            ctx.beginPath(); ctx.moveTo(-10, -55); ctx.lineTo(-16, -66); ctx.lineTo(-3, -59); ctx.lineTo(4, -70); ctx.lineTo(9, -58); ctx.lineTo(18, -62); ctx.lineTo(10, -54); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (profile.hat === 'kitsune') {
            ctx.fillStyle = '#fffaf0';
            ctx.beginPath(); ctx.moveTo(-11, -52); ctx.lineTo(-9, -66); ctx.lineTo(-2, -55); ctx.moveTo(2, -55); ctx.lineTo(9, -66); ctx.lineTo(11, -52); ctx.fill(); ctx.stroke();
        } else if (profile.hat === 'crown') {
            ctx.fillStyle = '#f0b840';
            ctx.beginPath(); ctx.moveTo(-10, -54); ctx.lineTo(-11, -65); ctx.lineTo(-4, -59); ctx.lineTo(0, -67); ctx.lineTo(4, -59); ctx.lineTo(11, -65); ctx.lineTo(10, -54); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (profile.hat === 'dragon') {
            ctx.fillStyle = robe.fill;
            ctx.beginPath(); ctx.moveTo(-13, -51); ctx.lineTo(-16, -66); ctx.lineTo(-6, -58); ctx.lineTo(0, -68); ctx.lineTo(6, -58); ctx.lineTo(16, -66); ctx.lineTo(13, -51); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = trim.fill; ctx.beginPath(); ctx.moveTo(-4, -56); ctx.lineTo(0, -63); ctx.lineTo(4, -56); ctx.closePath(); ctx.fill();
        } else if (profile.hat === 'oni') {
            ctx.fillStyle = '#b8332a';
            ctx.beginPath(); ctx.moveTo(-13, -49); ctx.lineTo(-11, -58); ctx.lineTo(11, -58); ctx.lineTo(13, -49); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f0b840';
            ctx.beginPath(); ctx.moveTo(-9, -58); ctx.lineTo(-13, -69); ctx.lineTo(-4, -58); ctx.moveTo(9, -58); ctx.lineTo(13, -69); ctx.lineTo(4, -58); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    const modal = document.createElement('div');
    modal.id = 'duel-modal';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
        <div class="modal-panel duel-panel">
            <div class="duel-header">
                <h2 id="duel-modal-title">⚔️ ORIGAMI DUEL — 2P ARENA</h2>
                <button id="btn-close-duel" class="btn-secondary" style="padding:6px 14px;font-size:0.9rem;">✕ Exit Arena</button>
            </div>
            <div id="duel-setup-view">
                <div class="duel-top-controls">
                    <label class="duel-pill-group"><span id="duel-lbl-mode">Mode:</span>
                        <select id="duel-mode-select"><option value="2p">2 Players (Local)</option><option value="bot">1P vs. Ink Bot</option></select>
                    </label>
                    <label class="duel-pill-group"><span id="duel-lbl-arena">Arena:</span>
                        <select id="duel-arena-select">${ARENAS.map(a => `<option value="${a.id}">${a.id}</option>`).join('')}</select>
                    </label>
                </div>
                <div class="duel-customizers">
                    ${['p1', 'p2'].map(pk => `
                    <div class="duel-fighter-card" data-player="${pk}">
                        <div class="duel-card-badge ${pk}" id="duel-${pk}-badge"></div>
                        <canvas id="duel-preview-${pk}" width="140" height="104"></canvas>
                        <input type="text" id="duel-name-${pk}" maxlength="16">
                        <div class="duel-field"><span class="duel-lbl-robe">Robe</span><div class="duel-swatches" id="duel-robe-${pk}"></div></div>
                        <div class="duel-field"><span class="duel-lbl-scarf">Scarf</span><div class="duel-swatches" id="duel-trim-${pk}"></div></div>
                        <div class="duel-field-row">
                            <label><span class="duel-lbl-hat">Hat</span> <select id="duel-hat-${pk}">${HAT_IDS.map(h => `<option value="${h}">${h}</option>`).join('')}</select></label>
                            <label><span class="duel-lbl-eyes">Eyes</span> <select id="duel-eyes-${pk}">${EYE_IDS.map(e => `<option value="${e}">${e}</option>`).join('')}</select></label>
                            <label><span class="duel-lbl-trail">Trail</span> <select id="duel-trail-${pk}">${TRAIL_IDS.map(tr => `<option value="${tr}">${tr}</option>`).join('')}</select></label>
                        </div>
                    </div>`).join('')}
                </div>
                <div class="menu-actions" style="justify-content:center;margin-top:12px;">
                    <button id="btn-start-duel" class="btn-main">Start Best-of-5 Duel</button>
                </div>
            </div>
            <div id="duel-arena-view" class="hidden">
                <div class="duel-hud">
                    <div class="duel-hud-side p1"><span id="duel-hud-p1-name"></span><span id="duel-hud-p1-hp" class="duel-hearts"></span><span id="duel-hud-p1-wins" class="duel-wins"></span></div>
                    <div class="duel-hud-center" id="duel-round-label"></div>
                    <div class="duel-hud-side p2"><span id="duel-hud-p2-wins" class="duel-wins"></span><span id="duel-hud-p2-hp" class="duel-hearts"></span><span id="duel-hud-p2-name"></span></div>
                </div>
                <canvas id="duel-canvas" width="900" height="470"></canvas>
                <div class="duel-touch-bar" aria-label="Duel Touch Controls">
                    <div class="duel-touch-group">
                        <button type="button" class="duel-tbtn" data-key="KeyA">◀</button>
                        <button type="button" class="duel-tbtn" data-key="KeyD">▶</button>
                    </div>
                    <div class="duel-touch-group">
                        <button type="button" class="duel-tbtn" data-key="KeyS">SLAM</button>
                        <button type="button" class="duel-tbtn" data-key="KeyE">DASH</button>
                        <button type="button" class="duel-tbtn" data-key="KeyW">JUMP</button>
                    </div>
                </div>
                <div class="menu-actions" style="justify-content:center;margin-top:10px;gap:10px;">
                    <button id="btn-duel-customize" class="btn-secondary" style="padding:8px 16px;font-size:0.9rem;">Customize Fighters</button>
                    <button id="btn-duel-rematch" class="btn-main hidden" style="padding:8px 20px;font-size:0.95rem;">Rematch</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    function applyDuelTranslations() {
        const t = dt();
        const launchBtn = document.getElementById('btn-duel');
        if (launchBtn) launchBtn.textContent = t.menuBtn;
        document.getElementById('duel-modal-title').textContent = t.title;
        document.getElementById('btn-close-duel').textContent = t.exit;
        document.getElementById('duel-lbl-mode').textContent = t.mode;
        document.getElementById('duel-lbl-arena').textContent = t.arena;
        const modeSel = document.getElementById('duel-mode-select');
        modeSel.options[0].textContent = t.mode2p;
        modeSel.options[1].textContent = t.modeBot;
        const arenaSel = document.getElementById('duel-arena-select');
        Array.from(arenaSel.options).forEach(opt => { opt.textContent = t.arenas[opt.value] || opt.value; });
        document.getElementById('duel-p1-badge').textContent = t.p1Badge;
        document.getElementById('duel-p2-badge').textContent = duelConfig.mode === 'bot' ? t.botBadge : t.p2Badge;
        document.querySelectorAll('.duel-lbl-robe').forEach(el => el.textContent = t.robe);
        document.querySelectorAll('.duel-lbl-scarf').forEach(el => el.textContent = t.scarf);
        document.querySelectorAll('.duel-lbl-hat').forEach(el => el.textContent = t.hat);
        document.querySelectorAll('.duel-lbl-eyes').forEach(el => el.textContent = t.eyes);
        document.querySelectorAll('.duel-lbl-trail').forEach(el => el.textContent = t.trail);
        ['p1', 'p2'].forEach(pk => {
            Array.from(document.getElementById(`duel-hat-${pk}`).options).forEach(o => o.textContent = t.hats[o.value] || o.value);
            Array.from(document.getElementById(`duel-eyes-${pk}`).options).forEach(o => o.textContent = t.eyeTypes[o.value] || o.value);
            Array.from(document.getElementById(`duel-trail-${pk}`).options).forEach(o => o.textContent = t.trails[o.value] || o.value);
        });
        document.getElementById('btn-start-duel').textContent = t.startBtn;
        document.getElementById('btn-duel-customize').textContent = t.customizeBtn;
        document.getElementById('btn-duel-rematch').textContent = t.rematchBtn;
    }

    function buildSwatches(containerId, list, playerKey, propKey) {
        const el = document.getElementById(containerId);
        el.innerHTML = '';
        list.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'duel-swatch' + (duelConfig[playerKey][propKey] === item.id ? ' active' : '');
            btn.style.background = item.fill;
            btn.onclick = () => { sfx('fold'); duelConfig[playerKey][propKey] = item.id; saveDuelConfig(); syncCustomizerUI(); };
            el.appendChild(btn);
        });
    }

    function syncCustomizerUI() {
        applyDuelTranslations();
        document.getElementById('duel-mode-select').value = duelConfig.mode;
        document.getElementById('duel-arena-select').value = duelConfig.arena;
        ['p1', 'p2'].forEach(pk => {
            const prof = duelConfig[pk];
            document.getElementById(`duel-name-${pk}`).value = prof.name;
            document.getElementById(`duel-hat-${pk}`).value = prof.hat;
            document.getElementById(`duel-eyes-${pk}`).value = prof.eyes;
            document.getElementById(`duel-trail-${pk}`).value = prof.trail || 'petals';
            buildSwatches(`duel-robe-${pk}`, ROBE_COLORS, pk, 'robe');
            buildSwatches(`duel-trim-${pk}`, TRIM_COLORS, pk, 'trim');
        });
    }

    ['p1', 'p2'].forEach(pk => {
        document.getElementById(`duel-name-${pk}`).oninput = e => { duelConfig[pk].name = e.target.value.trim() || (pk === 'p1' ? 'Player 1' : 'Player 2'); saveDuelConfig(); };
        document.getElementById(`duel-hat-${pk}`).onchange = e => { sfx('fold'); duelConfig[pk].hat = e.target.value; saveDuelConfig(); };
        document.getElementById(`duel-eyes-${pk}`).onchange = e => { sfx('fold'); duelConfig[pk].eyes = e.target.value; saveDuelConfig(); };
        document.getElementById(`duel-trail-${pk}`).onchange = e => { sfx('fold'); duelConfig[pk].trail = e.target.value; saveDuelConfig(); };
    });
    document.getElementById('duel-mode-select').onchange = e => { sfx('fold'); duelConfig.mode = e.target.value; saveDuelConfig(); syncCustomizerUI(); };
    document.getElementById('duel-arena-select').onchange = e => { sfx('fold'); duelConfig.arena = e.target.value; saveDuelConfig(); };

    let previewRaf = null;
    function renderPreviews() {
        if (modal.classList.contains('hidden')) { previewRaf = null; return; }
        ['p1', 'p2'].forEach((pk, idx) => {
            const c = document.getElementById(`duel-preview-${pk}`);
            if (!c) return;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.fillStyle = '#dfd2bc'; ctx.beginPath(); ctx.ellipse(70, 92, 36, 7, 0, 0, Math.PI * 2); ctx.fill();
            drawOrigamiFighter(ctx, { x: 70, y: 90, facing: idx === 0 ? 1 : -1, profile: duelConfig[pk], scale: 1.2 });
        });
        previewRaf = requestAnimationFrame(renderPreviews);
    }

    const duelCanvas = document.getElementById('duel-canvas'), dCtx = duelCanvas.getContext('2d');
    const keysDown = new Set();
    let duelRunning = false, duelRaf = null, matchState = null;

    window.addEventListener('keydown', e => {
        if (modal.classList.contains('hidden')) return;
        keysDown.add(e.code);
        if (duelRunning && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => keysDown.delete(e.code));

    modal.querySelectorAll('.duel-tbtn').forEach(btn => {
        const code = btn.getAttribute('data-key');
        const press = e => { e.preventDefault(); keysDown.add(code); };
        const release = e => { e.preventDefault(); keysDown.delete(code); };
        btn.addEventListener('touchstart', press, { passive: false });
        btn.addEventListener('touchend', release, { passive: false });
        btn.addEventListener('touchcancel', release, { passive: false });
        btn.addEventListener('mousedown', press);
        btn.addEventListener('mouseup', release);
        btn.addEventListener('mouseleave', release);
    });


    function createFighter(idx, x, y) {
        const prof = idx === 0 ? duelConfig.p1 : duelConfig.p2;
        return {
            idx, name: prof.name || (idx === 0 ? 'Player 1' : 'Player 2'), profile: prof,
            x, y, vx: 0, vy: 0, facing: idx === 0 ? 1 : -1, hp: 3, maxHp: 3,
            onGround: false, jumpsLeft: 2, dashTimer: 0, dashCooldown: 0, slamActive: false,
            hurtTimer: 0, shield: false, speedBoost: 0, jumpPressed: false, dashPressed: false
        };
    }

    function startMatch() {
        const arena = ARENAS.find(a => a.id === duelConfig.arena) || ARENAS[0];
        matchState = {
            arena, round: 1, wins: [0, 0], roundBannerTimer: 90,
            roundBannerText: dt().fightFmt.replace('{r}', '1'),
            matchOver: false, particles: [], shockwaves: [], hazards: [], hazardTimer: 95,
            windPhase: 0, seal: null, sealTimer: 160
        };
        document.getElementById('btn-duel-rematch').classList.add('hidden');
        resetRound();
        duelRunning = true;
        if (!duelRaf) duelLoop();
    }

    function resetRound() {
        matchState.fighters = [createFighter(0, 190, 240), createFighter(1, 710, 240)];
        matchState.particles = []; matchState.shockwaves = []; matchState.hazards = [];
        matchState.seal = null; matchState.sealTimer = 150;
        updateDuelHud();
    }

    function updateDuelHud() {
        if (!matchState) return;
        const t = dt(), [f1, f2] = matchState.fighters;
        document.getElementById('duel-hud-p1-name').textContent = f1.name;
        document.getElementById('duel-hud-p2-name').textContent = f2.name;
        document.getElementById('duel-hud-p1-hp').textContent = '♥'.repeat(Math.max(0, f1.hp)) + '♡'.repeat(Math.max(0, f1.maxHp - f1.hp));
        document.getElementById('duel-hud-p2-hp').textContent = '♥'.repeat(Math.max(0, f2.hp)) + '♡'.repeat(Math.max(0, f2.maxHp - f2.hp));
        document.getElementById('duel-hud-p1-wins').textContent = '★'.repeat(matchState.wins[0]) + '☆'.repeat(3 - matchState.wins[0]);
        document.getElementById('duel-hud-p2-wins').textContent = '★'.repeat(matchState.wins[1]) + '☆'.repeat(3 - matchState.wins[1]);
        document.getElementById('duel-round-label').textContent = matchState.matchOver ? t.matchComplete : t.roundFmt.replace('{r}', String(matchState.round));
    }

    function spawnBurst(x, y, color, count = 16, shape = 'square') {
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
            const spd = 2 + Math.random() * 4.5;
            matchState.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.5, color, shape, life: 26 + Math.floor(Math.random() * 14) });
        }
    }

    function spawnDashTrail(f) {
        const tr = f.profile.trail || 'petals';
        const color = tr === 'petals' ? '#f49ac2' : (tr === 'gold' ? '#f0b840' : (tr === 'lightning' ? '#48c9f5' : '#1f1914'));
        const shape = tr === 'petals' ? 'petal' : (tr === 'lightning' ? 'spark' : 'square');
        matchState.particles.push({
            x: f.x - f.facing * 12 + (Math.random() - 0.5) * 10,
            y: f.y - 16 - Math.random() * 24,
            vx: -f.facing * (1.2 + Math.random() * 2),
            vy: (Math.random() - 0.5) * 1.6,
            color, shape, life: 18
        });
    }

    function damageFighter(victim, attacker, knockX, knockY) {
        if (victim.hurtTimer > 0 || matchState.matchOver || matchState.roundBannerTimer > 35) return;
        const t = dt();
        if (victim.shield) {
            victim.shield = false; victim.hurtTimer = 45; victim.vx = knockX * 0.8; victim.vy = -5;
            sfx('fold'); spawnBurst(victim.x, victim.y - 24, '#f0b840', 18); return;
        }
        victim.hp = Math.max(0, victim.hp - 1);
        victim.hurtTimer = 55; victim.vx = knockX; victim.vy = knockY;
        sfx('hurt'); spawnBurst(victim.x, victim.y - 24, getRobe(victim.profile.robe).fill, 22);
        updateDuelHud();

        if (victim.hp <= 0) {
            const winIdx = attacker.idx;
            matchState.wins[winIdx]++; sfx('seal'); updateDuelHud();
            if (matchState.wins[winIdx] >= 3) {
                matchState.matchOver = true;
                matchState.roundBannerText = t.matchWinFmt.replace('{name}', attacker.name.toUpperCase());
                matchState.roundBannerTimer = 999999;
                document.getElementById('btn-duel-rematch').classList.remove('hidden');
                updateDuelHud();
            } else {
                const wonRound = matchState.round;
                matchState.round++;
                matchState.roundBannerText = t.roundWinFmt.replace('{name}', attacker.name).replace('{r}', String(wonRound));
                matchState.roundBannerTimer = 85;
                setTimeout(() => { if (duelRunning && !matchState.matchOver) resetRound(); }, 950);
            }
        }
    }

    function getInputsFor(f, rival) {
        if (f.idx === 0) return { left: keysDown.has('KeyA'), right: keysDown.has('KeyD'), jump: keysDown.has('KeyW'), slam: keysDown.has('KeyS'), dash: keysDown.has('KeyE') || keysDown.has('KeyQ') };
        if (duelConfig.mode === 'bot') {
            const dx = rival.x - f.x, dy = rival.y - f.y, now = performance.now();
            return {
                left: dx < -28, right: dx > 28,
                jump: (dy < -55 && Math.sin(now * 0.015) > 0.3) || f.y > 410,
                slam: Math.abs(dx) < 42 && dy > 65 && !f.onGround,
                dash: Math.abs(dx) < 155 && Math.abs(dy) < 40 && Math.cos(now * 0.01) > 0.75
            };
        }
        return { left: keysDown.has('ArrowLeft'), right: keysDown.has('ArrowRight'), jump: keysDown.has('ArrowUp'), slam: keysDown.has('ArrowDown'), dash: keysDown.has('ShiftRight') || keysDown.has('ShiftLeft') || keysDown.has('Slash') };
    }

    function updateDuel() {
        if (!matchState) return;
        if (matchState.roundBannerTimer > 0 && !matchState.matchOver) matchState.roundBannerTimer--;
        matchState.windPhase += 0.025;

        // Arena-specific hazards
        if (!matchState.matchOver && matchState.roundBannerTimer <= 30) {
            if (matchState.arena.id === 'dojo') {
                matchState.hazardTimer--;
                if (matchState.hazardTimer <= 0) {
                    matchState.hazardTimer = 115;
                    matchState.hazards.push({ x: 120 + Math.random() * 660, y: 12, vy: 4.4, r: 9 });
                }
            }
            for (let i = matchState.hazards.length - 1; i >= 0; i--) {
                const hz = matchState.hazards[i];
                hz.y += hz.vy;
                matchState.fighters.forEach((f, idx) => {
                    if (Math.hypot(f.x - hz.x, (f.y - 26) - hz.y) < 26) {
                        damageFighter(f, matchState.fighters[1 - idx], f.x >= hz.x ? 6 : -6, -5.5);
                        hz.y = 999;
                    }
                });
                if (hz.y > 450) matchState.hazards.splice(i, 1);
            }
        }

        if (!matchState.seal && !matchState.matchOver) {
            matchState.sealTimer--;
            if (matchState.sealTimer <= 0) {
                const types = ['shield', 'speed', 'heal'];
                matchState.seal = { x: 220 + Math.random() * 460, y: 150 + Math.random() * 170, type: types[Math.floor(Math.random() * types.length)], bob: 0 };
            }
        }

        const [f1, f2] = matchState.fighters;
        matchState.fighters.forEach(f => {
            const rival = f.idx === 0 ? f2 : f1;
            const inp = getInputsFor(f, rival);
            if (f.hurtTimer > 0) f.hurtTimer--;
            if (f.dashCooldown > 0) f.dashCooldown--;
            if (f.speedBoost > 0) f.speedBoost--;

            // Pagoda central wind column updraft
            if (matchState.arena.id === 'pagoda' && Math.abs(f.x - 450) < 52 && f.y > 160 && f.y < 430) {
                f.vy -= 0.42;
            }
            // Bamboo Bridge gentle swaying crosswind
            const windPush = matchState.arena.id === 'bridge' ? Math.sin(matchState.windPhase) * 0.45 : 0;

            const moveSpd = f.speedBoost > 0 ? 6.6 : 5.0;
            if (f.dashTimer > 0) {
                f.dashTimer--;
                f.vx = f.facing * (f.speedBoost > 0 ? 14.5 : 12.2);
                f.vy = 0;
                spawnDashTrail(f);
            } else {
                if (inp.left) { f.vx = -moveSpd + windPush; f.facing = -1; }
                else if (inp.right) { f.vx = moveSpd + windPush; f.facing = 1; }
                else { f.vx = f.vx * 0.78 + windPush * 0.25; }

                if (inp.jump && !f.jumpPressed && f.jumpsLeft > 0) {
                    f.vy = -11.4; f.jumpsLeft--; f.onGround = false; f.slamActive = false;
                    sfx('jump'); spawnBurst(f.x, f.y, '#fffaf0', 7);
                }
                f.jumpPressed = inp.jump;

                if (inp.dash && !f.dashPressed && f.dashCooldown <= 0) {
                    f.dashTimer = 11; f.dashCooldown = f.speedBoost > 0 ? 32 : 48; f.slamActive = false;
                    sfx('dash'); spawnDashTrail(f);
                }
                f.dashPressed = inp.dash;

                if (inp.slam && !f.onGround && !f.slamActive && f.vy > -3) { f.slamActive = true; f.vy = 15.5; sfx('slam'); }
                f.vy = Math.min(17, f.vy + 0.56);
            }

            const prevY = f.y;
            f.x += f.vx; f.y += f.vy;
            if (f.x < 32) { f.x = 32; f.vx = 0; }
            if (f.x > 868) { f.x = 868; f.vx = 0; }

            f.onGround = false;
            for (const p of matchState.arena.platforms) {
                if (f.vy >= 0 && prevY <= p.y + 6 && f.y >= p.y && f.x >= p.x - 12 && f.x <= p.x + p.w + 12) {
                    f.y = p.y;
                    if (f.slamActive) {
                        f.slamActive = false; sfx('slam');
                        matchState.shockwaves.push({ x: f.x, y: p.y, r: 10, maxR: 115, owner: f.idx, color: getTrim(f.profile.trim).fill });
                    }
                    f.vy = 0; f.onGround = true; f.jumpsLeft = 2;
                }
            }

            if (f.y > 510) {
                f.x = f.idx === 0 ? 210 : 690; f.y = 140; f.vx = 0; f.vy = 0; f.slamActive = false;
                damageFighter(f, rival, 0, -4);
            }

            if (matchState.seal && Math.hypot(f.x - matchState.seal.x, (f.y - 24) - matchState.seal.y) < 36) {
                const st = matchState.seal.type;
                if (st === 'shield') f.shield = true;
                else if (st === 'speed') f.speedBoost = 420;
                else if (st === 'heal') { f.hp = Math.min(f.maxHp, f.hp + 1); updateDuelHud(); }
                sfx('seal'); spawnBurst(matchState.seal.x, matchState.seal.y, '#f5b041', 20);
                matchState.seal = null; matchState.sealTimer = 250;
            }
        });

        const dx = f2.x - f1.x, dy = f2.y - f1.y;
        if (Math.abs(dx) < 34 && Math.abs(dy) < 46) {
            if (f1.vy > 2 && f1.y < f2.y - 18) { f1.vy = -10.5; f1.jumpsLeft = 1; damageFighter(f2, f1, dx >= 0 ? 7 : -7, -6); }
            else if (f2.vy > 2 && f2.y < f1.y - 18) { f2.vy = -10.5; f2.jumpsLeft = 1; damageFighter(f1, f2, dx <= 0 ? 7 : -7, -6); }
            else if (f1.dashTimer > 0 && f2.dashTimer <= 0) damageFighter(f2, f1, f1.facing * 9.5, -6.5);
            else if (f2.dashTimer > 0 && f1.dashTimer <= 0) damageFighter(f1, f2, f2.facing * 9.5, -6.5);
        }

        for (let i = matchState.shockwaves.length - 1; i >= 0; i--) {
            const sw = matchState.shockwaves[i]; sw.r += 7.5;
            const target = sw.owner === 0 ? f2 : f1, attacker = sw.owner === 0 ? f1 : f2;
            if (Math.abs(target.x - sw.x) <= sw.r && Math.abs(target.y - sw.y) < 36) damageFighter(target, attacker, target.x >= sw.x ? 8 : -8, -7.5);
            if (sw.r >= sw.maxR) matchState.shockwaves.splice(i, 1);
        }

        for (let i = matchState.particles.length - 1; i >= 0; i--) {
            const pt = matchState.particles[i]; pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.14; pt.life--;
            if (pt.life <= 0) matchState.particles.splice(i, 1);
        }
    }

    function drawDuel() {
        if (!matchState) return;
        const { arena } = matchState;
        const grad = dCtx.createLinearGradient(0, 0, 0, duelCanvas.height);
        grad.addColorStop(0, arena.bgTop); grad.addColorStop(1, arena.bgBot);
        dCtx.fillStyle = grad; dCtx.fillRect(0, 0, duelCanvas.width, duelCanvas.height);

        dCtx.fillStyle = 'rgba(184, 51, 42, 0.12)';
        dCtx.beginPath(); dCtx.arc(450, 195, 115, 0, Math.PI * 2); dCtx.fill();

        // Pagoda center wind stream visual
        if (arena.id === 'pagoda') {
            dCtx.save();
            dCtx.strokeStyle = 'rgba(72, 169, 197, 0.35)';
            dCtx.lineWidth = 2;
            for (let i = 0; i < 4; i++) {
                const wx = 415 + i * 22;
                const wy = 420 - ((performance.now() * 0.18 + i * 70) % 250);
                dCtx.beginPath(); dCtx.moveTo(wx, wy); dCtx.lineTo(wx, wy - 36); dCtx.stroke();
            }
            dCtx.restore();
        }

        for (const p of arena.platforms) {
            dCtx.fillStyle = '#3b2e24'; dCtx.strokeStyle = '#1f1914'; dCtx.lineWidth = 2;
            dCtx.fillRect(p.x, p.y, p.w, p.h); dCtx.strokeRect(p.x, p.y, p.w, p.h);
            dCtx.fillStyle = '#b8332a'; dCtx.fillRect(p.x, p.y, p.w, 4);
        }

        // Dojo falling sumi ink droplets
        for (const hz of matchState.hazards) {
            dCtx.fillStyle = '#1f1914';
            dCtx.beginPath(); dCtx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
            dCtx.moveTo(hz.x - hz.r, hz.y); dCtx.lineTo(hz.x, hz.y - 18); dCtx.lineTo(hz.x + hz.r, hz.y);
            dCtx.fill();
        }

        if (matchState.seal) {
            const s = matchState.seal; s.bob += 0.08;
            const sy = s.y + Math.sin(s.bob) * 5;
            dCtx.save(); dCtx.translate(s.x, sy); dCtx.rotate(Math.sin(s.bob * 0.5) * 0.15);
            dCtx.fillStyle = '#f5b041'; dCtx.strokeStyle = '#1f1914'; dCtx.lineWidth = 2;
            dCtx.beginPath(); dCtx.moveTo(0, -16); dCtx.lineTo(16, 0); dCtx.lineTo(0, 16); dCtx.lineTo(-16, 0); dCtx.closePath(); dCtx.fill(); dCtx.stroke();
            dCtx.fillStyle = '#1f1914'; dCtx.font = 'bold 11px sans-serif'; dCtx.textAlign = 'center';
            dCtx.fillText(s.type === 'shield' ? '🛡' : (s.type === 'speed' ? '⚡' : '♥'), 0, 4);
            dCtx.restore();
        }

        for (const sw of matchState.shockwaves) {
            dCtx.save(); dCtx.strokeStyle = sw.color; dCtx.lineWidth = 3; dCtx.globalAlpha = 1 - sw.r / sw.maxR;
            dCtx.beginPath(); dCtx.arc(sw.x, sw.y, sw.r, Math.PI, 0, false); dCtx.stroke(); dCtx.restore();
        }

        matchState.fighters.forEach(f => {
            drawOrigamiFighter(dCtx, f);
            dCtx.save(); dCtx.font = 'bold 12px system-ui, sans-serif'; dCtx.textAlign = 'center';
            dCtx.fillStyle = f.idx === 0 ? '#87211a' : '#1c3e5c'; dCtx.fillText(f.name, f.x, f.y - 74); dCtx.restore();
        });

        for (const pt of matchState.particles) {
            dCtx.fillStyle = pt.color;
            if (pt.shape === 'petal') {
                dCtx.beginPath(); dCtx.ellipse(pt.x, pt.y, 5, 3, pt.life * 0.2, 0, Math.PI * 2); dCtx.fill();
            } else {
                dCtx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
            }
        }

        if (matchState.roundBannerTimer > 0) {
            dCtx.save(); dCtx.fillStyle = 'rgba(31, 25, 20, 0.78)'; dCtx.fillRect(190, 195, 520, 56);
            dCtx.strokeStyle = '#f0b840'; dCtx.lineWidth = 2; dCtx.strokeRect(190, 195, 520, 56);
            dCtx.fillStyle = '#fffaf0'; dCtx.font = 'bold 21px Georgia, serif'; dCtx.textAlign = 'center';
            dCtx.fillText(matchState.roundBannerText, 450, 230); dCtx.restore();
        }
    }

    function duelLoop() {
        if (!duelRunning) { duelRaf = null; return; }
        updateDuel(); drawDuel(); duelRaf = requestAnimationFrame(duelLoop);
    }

    function openDuelModal() {
        sfx('fold'); syncCustomizerUI();
        document.getElementById('duel-setup-view').classList.remove('hidden');
        document.getElementById('duel-arena-view').classList.add('hidden');
        duelRunning = false; modal.classList.remove('hidden');
        if (!previewRaf) renderPreviews();
    }

    document.getElementById('btn-close-duel').onclick = () => { sfx('fold'); duelRunning = false; modal.classList.add('hidden'); };
    document.getElementById('btn-start-duel').onclick = () => {
        sfx('shrine');
        document.getElementById('duel-setup-view').classList.add('hidden');
        document.getElementById('duel-arena-view').classList.remove('hidden');
        startMatch();
    };
    document.getElementById('btn-duel-rematch').onclick = () => { sfx('shrine'); startMatch(); };
    document.getElementById('btn-duel-customize').onclick = () => {
        sfx('fold'); duelRunning = false;
        document.getElementById('duel-arena-view').classList.add('hidden');
        document.getElementById('duel-setup-view').classList.remove('hidden');
        if (!previewRaf) renderPreviews();
    };

    const launchBtn = document.getElementById('btn-duel');
    if (launchBtn) launchBtn.onclick = openDuelModal;

    // Hook into main menu language switcher so the Duel button updates live
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(applyDuelTranslations, 10));
    });
    applyDuelTranslations();

    if (new URLSearchParams(window.location.search).get('mode') === 'duel') setTimeout(openDuelModal, 80);
})();
