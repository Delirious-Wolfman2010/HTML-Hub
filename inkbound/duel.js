(function () {
    const ROBE_COLORS = [
        { id: 'crimson', name: 'Crimson', fill: '#b8332a', shade: '#87211a' },
        { id: 'cobalt',  name: 'Cobalt',  fill: '#2b5b84', shade: '#1c3e5c' },
        { id: 'jade',    name: 'Jade',    fill: '#2e7d5b', shade: '#1e543d' },
        { id: 'gold',    name: 'Gold',    fill: '#d49b35', shade: '#9e701e' },
        { id: 'plum',    name: 'Plum',    fill: '#7a3b69', shade: '#522546' },
        { id: 'ink',     name: 'Shadow',  fill: '#2b241f', shade: '#171310' },
        { id: 'ivory',   name: 'Ivory',   fill: '#f4ece0', shade: '#cbbda6' },
        { id: 'sunset',  name: 'Persimmon', fill: '#d96528', shade: '#9e4314' }
    ];

    const TRIM_COLORS = [
        { id: 'gold',    name: 'Gold',    fill: '#f0b840' },
        { id: 'crimson', name: 'Crimson', fill: '#d63c31' },
        { id: 'ivory',   name: 'Ivory',   fill: '#fffaf0' },
        { id: 'ink',     name: 'Sumi Ink',fill: '#1f1914' },
        { id: 'cyan',    name: 'Sky',     fill: '#48a9c5' },
        { id: 'jade',    name: 'Bamboo',  fill: '#46a87a' },
        { id: 'violet',  name: 'Wisteria',fill: '#9b6bc2' },
        { id: 'coral',   name: 'Blossom', fill: '#eb7a8c' }
    ];

    const HATS = [
        { id: 'none',    label: 'None' },
        { id: 'kabuto',  label: 'Kabuto Helm' },
        { id: 'kasa',    label: 'Ronin Kasa' },
        { id: 'crane',   label: 'Paper Crane' },
        { id: 'kitsune', label: 'Kitsune Ears' },
        { id: 'crown',   label: 'Origami Crown' }
    ];

    const EYES = [
        { id: 'determined', label: 'Determined' },
        { id: 'fierce',     label: 'Fierce' },
        { id: 'calm',       label: 'Calm' },
        { id: 'star',       label: 'Starlight' }
    ];

    const ARENAS = [
        {
            id: 'dojo',
            name: 'Crimson Dojo',
            bgTop: '#f5ebd8',
            bgBot: '#e3d0b1',
            platforms: [
                { x: 60,  y: 410, w: 780, h: 28 },
                { x: 140, y: 300, w: 190, h: 16 },
                { x: 570, y: 300, w: 190, h: 16 },
                { x: 345, y: 205, w: 210, h: 16 }
            ]
        },
        {
            id: 'pagoda',
            name: 'Floating Pagodas',
            bgTop: '#e8eef5',
            bgBot: '#cbd7e6',
            platforms: [
                { x: 90,  y: 415, w: 260, h: 24 },
                { x: 550, y: 415, w: 260, h: 24 },
                { x: 330, y: 325, w: 240, h: 16 },
                { x: 120, y: 225, w: 180, h: 16 },
                { x: 600, y: 225, w: 180, h: 16 },
                { x: 375, y: 145, w: 150, h: 14 }
            ]
        },
        {
            id: 'bridge',
            name: 'Bamboo Bridge',
            bgTop: '#eaf2e6',
            bgBot: '#cddbc6',
            platforms: [
                { x: 40,  y: 405, w: 820, h: 26 },
                { x: 220, y: 285, w: 150, h: 16 },
                { x: 530, y: 285, w: 150, h: 16 },
                { x: 385, y: 180, w: 130, h: 15 }
            ]
        }
    ];

    const DEFAULT_PROFILES = {
        mode: '2p',
        arena: 'dojo',
        p1: { name: 'Player 1', robe: 'crimson', trim: 'gold', hat: 'kabuto', eyes: 'determined' },
        p2: { name: 'Player 2', robe: 'cobalt',  trim: 'ivory', hat: 'kasa',   eyes: 'fierce' }
    };

    let duelConfig = Object.assign(
        JSON.parse(JSON.stringify(DEFAULT_PROFILES)),
        JSON.parse(localStorage.getItem('inkbound_duel_profiles') || '{}')
    );
    duelConfig.p1 = Object.assign({}, DEFAULT_PROFILES.p1, duelConfig.p1 || {});
    duelConfig.p2 = Object.assign({}, DEFAULT_PROFILES.p2, duelConfig.p2 || {});

    function saveDuelConfig() {
        localStorage.setItem('inkbound_duel_profiles', JSON.stringify(duelConfig));
    }

    function sfx(name) {
        if (typeof playSfx === 'function') {
            try { playSfx(name); } catch (_) {}
        }
    }

    function getRobe(id) { return ROBE_COLORS.find(c => c.id === id) || ROBE_COLORS[0]; }
    function getTrim(id) { return TRIM_COLORS.find(c => c.id === id) || TRIM_COLORS[0]; }

    function drawOrigamiFighter(ctx, opts) {
        const {
            x, y, facing = 1, profile, vx = 0, vy = 0,
            dashTimer = 0, slamActive = false, hurtTimer = 0,
            shield = false, speedBoost = 0, scale = 1
        } = opts;

        const robe = getRobe(profile.robe);
        const trim = getTrim(profile.trim);

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        if (hurtTimer > 0 && Math.floor(hurtTimer / 3) % 2 === 0) {
            ctx.globalAlpha = 0.55;
        }

        // Paper Shield aura
        if (shield) {
            ctx.save();
            ctx.strokeStyle = '#f0b840';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            ctx.arc(0, -24, 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Gale speed aura
        if (speedBoost > 0) {
            ctx.save();
            ctx.strokeStyle = '#48a9c5';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-facing * 24, -36);
            ctx.lineTo(-facing * 42, -36);
            ctx.moveTo(-facing * 20, -20);
            ctx.lineTo(-facing * 38, -20);
            ctx.stroke();
            ctx.restore();
        }

        const tilt = dashTimer > 0 ? facing * 0.28 : Math.max(-0.16, Math.min(0.16, vx * 0.025));
        const stretchY = slamActive ? 1.16 : (vy < -3 ? 1.08 : 1);
        const stretchX = slamActive ? 0.88 : (vy < -3 ? 0.94 : 1);

        ctx.rotate(tilt);
        ctx.scale(stretchX, stretchY);

        // Flowing origami scarf tail
        const wave = Math.sin(performance.now() * 0.012) * 4;
        ctx.fillStyle = trim.fill;
        ctx.strokeStyle = '#1f1914';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-facing * 6, -31);
        ctx.lineTo(-facing * 26, -28 + wave);
        ctx.lineTo(-facing * 22, -20 + wave * 0.6);
        ctx.lineTo(-facing * 5, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Folded Origami Cloak / Body (layered triangles)
        ctx.fillStyle = robe.shade;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(-17, 0);
        ctx.lineTo(17, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = robe.fill;
        ctx.beginPath();
        ctx.moveTo(0, -35);
        ctx.lineTo(-14, -2);
        ctx.lineTo(facing * 4, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Scarf collar
        ctx.fillStyle = trim.fill;
        ctx.beginPath();
        ctx.moveTo(-11, -33);
        ctx.lineTo(11, -33);
        ctx.lineTo(9, -26);
        ctx.lineTo(-9, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Origami Folded Head
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.moveTo(-12, -33);
        ctx.lineTo(-10, -52);
        ctx.lineTo(0, -56);
        ctx.lineTo(10, -52);
        ctx.lineTo(12, -33);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Diagonal paper crease line
        ctx.strokeStyle = 'rgba(31,25,20,0.22)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-10, -52);
        ctx.lineTo(11, -35);
        ctx.stroke();

        // Eyes
        const eyeX = facing * 4;
        ctx.fillStyle = '#1f1914';
        ctx.strokeStyle = '#1f1914';
        ctx.lineWidth = 1.8;
        if (profile.eyes === 'fierce') {
            ctx.beginPath();
            ctx.moveTo(eyeX - 5, -45);
            ctx.lineTo(eyeX - 1, -43);
            ctx.moveTo(eyeX + 6, -45);
            ctx.lineTo(eyeX + 2, -43);
            ctx.stroke();
            ctx.fillRect(eyeX - 4, -42, 2.5, 2.5);
            ctx.fillRect(eyeX + 2.5, -42, 2.5, 2.5);
        } else if (profile.eyes === 'calm') {
            ctx.beginPath();
            ctx.arc(eyeX - 3, -42, 2.2, 0, Math.PI, false);
            ctx.arc(eyeX + 3.5, -42, 2.2, 0, Math.PI, false);
            ctx.stroke();
        } else if (profile.eyes === 'star') {
            ctx.fillStyle = trim.fill;
            ctx.beginPath();
            ctx.arc(eyeX - 3, -42.5, 2.6, 0, Math.PI * 2);
            ctx.arc(eyeX + 3.5, -42.5, 2.6, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(eyeX - 4, -44, 2.6, 4);
            ctx.fillRect(eyeX + 2.5, -44, 2.6, 4);
        }

        // Headwear
        ctx.strokeStyle = '#1f1914';
        ctx.lineWidth = 1.8;
        if (profile.hat === 'kabuto') {
            ctx.fillStyle = robe.shade;
            ctx.beginPath();
            ctx.moveTo(-15, -50);
            ctx.lineTo(0, -63);
            ctx.lineTo(15, -50);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Gold crescent crest
            ctx.fillStyle = trim.fill;
            ctx.beginPath();
            ctx.moveTo(0, -56);
            ctx.lineTo(-7, -67);
            ctx.lineTo(0, -61);
            ctx.lineTo(7, -67);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (profile.hat === 'kasa') {
            ctx.fillStyle = '#e5c687';
            ctx.beginPath();
            ctx.moveTo(-22, -50);
            ctx.lineTo(0, -64);
            ctx.lineTo(22, -50);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (profile.hat === 'crane') {
            ctx.fillStyle = trim.fill;
            ctx.beginPath();
            ctx.moveTo(-10, -55);
            ctx.lineTo(-16, -66);
            ctx.lineTo(-3, -59);
            ctx.lineTo(4, -70);
            ctx.lineTo(9, -58);
            ctx.lineTo(18, -62);
            ctx.lineTo(10, -54);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (profile.hat === 'kitsune') {
            ctx.fillStyle = '#fffaf0';
            ctx.beginPath();
            ctx.moveTo(-11, -52);
            ctx.lineTo(-9, -66);
            ctx.lineTo(-2, -55);
            ctx.moveTo(2, -55);
            ctx.lineTo(9, -66);
            ctx.lineTo(11, -52);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = trim.fill;
            ctx.beginPath();
            ctx.moveTo(-9, -54);
            ctx.lineTo(-8, -62);
            ctx.lineTo(-4, -55);
            ctx.moveTo(4, -55);
            ctx.lineTo(8, -62);
            ctx.lineTo(9, -54);
            ctx.fill();
        } else if (profile.hat === 'crown') {
            ctx.fillStyle = '#f0b840';
            ctx.beginPath();
            ctx.moveTo(-10, -54);
            ctx.lineTo(-11, -65);
            ctx.lineTo(-4, -59);
            ctx.lineTo(0, -67);
            ctx.lineTo(4, -59);
            ctx.lineTo(11, -65);
            ctx.lineTo(10, -54);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        ctx.restore();
    }

    // Build Modal HTML
    const modal = document.createElement('div');
    modal.id = 'duel-modal';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
        <div class="modal-panel duel-panel">
            <div class="duel-header">
                <h2>⚔️ ORIGAMI DUEL — 2P ARENA</h2>
                <button id="btn-close-duel" class="btn-secondary" style="padding:6px 14px;font-size:0.9rem;">✕ Exit Arena</button>
            </div>

            <div id="duel-setup-view">
                <div class="duel-top-controls">
                    <label class="duel-pill-group">
                        <span>Mode:</span>
                        <select id="duel-mode-select">
                            <option value="2p">2 Players (Local)</option>
                            <option value="bot">1P vs. Ink Bot</option>
                        </select>
                    </label>
                    <label class="duel-pill-group">
                        <span>Arena:</span>
                        <select id="duel-arena-select">
                            ${ARENAS.map(a => `<option value="${a.id}">${a.name}</option>`).join('')}
                        </select>
                    </label>
                </div>

                <div class="duel-customizers">
                    <div class="duel-fighter-card" data-player="p1">
                        <div class="duel-card-badge p1">PLAYER 1 (WASD + E Dash)</div>
                        <canvas id="duel-preview-p1" width="140" height="110"></canvas>
                        <input type="text" id="duel-name-p1" maxlength="16" placeholder="Player 1 Name">
                        <div class="duel-field">
                            <span>Robe</span>
                            <div class="duel-swatches" id="duel-robe-p1"></div>
                        </div>
                        <div class="duel-field">
                            <span>Scarf</span>
                            <div class="duel-swatches" id="duel-trim-p1"></div>
                        </div>
                        <div class="duel-field-row">
                            <label>Hat <select id="duel-hat-p1">${HATS.map(h => `<option value="${h.id}">${h.label}</option>`).join('')}</select></label>
                            <label>Eyes <select id="duel-eyes-p1">${EYES.map(e => `<option value="${e.id}">${e.label}</option>`).join('')}</select></label>
                        </div>
                    </div>

                    <div class="duel-fighter-card" data-player="p2">
                        <div class="duel-card-badge p2" id="duel-p2-badge">PLAYER 2 (Arrows + Shift Dash)</div>
                        <canvas id="duel-preview-p2" width="140" height="110"></canvas>
                        <input type="text" id="duel-name-p2" maxlength="16" placeholder="Player 2 Name">
                        <div class="duel-field">
                            <span>Robe</span>
                            <div class="duel-swatches" id="duel-robe-p2"></div>
                        </div>
                        <div class="duel-field">
                            <span>Scarf</span>
                            <div class="duel-swatches" id="duel-trim-p2"></div>
                        </div>
                        <div class="duel-field-row">
                            <label>Hat <select id="duel-hat-p2">${HATS.map(h => `<option value="${h.id}">${h.label}</option>`).join('')}</select></label>
                            <label>Eyes <select id="duel-eyes-p2">${EYES.map(e => `<option value="${e.id}">${e.label}</option>`).join('')}</select></label>
                        </div>
                    </div>
                </div>

                <div class="duel-controls-legend">
                    <span><strong>P1:</strong> A/D Move • W Jump • S Slam • E Dash</span>
                    <span><strong>P2:</strong> ◀/▶ Move • ▲ Jump • ▼ Slam • Shift Dash</span>
                </div>

                <div class="menu-actions" style="justify-content:center;margin-top:12px;">
                    <button id="btn-start-duel" class="btn-main">Start Best-of-5 Duel</button>
                </div>
            </div>

            <div id="duel-arena-view" class="hidden">
                <div class="duel-hud">
                    <div class="duel-hud-side p1">
                        <span id="duel-hud-p1-name">Player 1</span>
                        <span id="duel-hud-p1-hp" class="duel-hearts">♥♥♥</span>
                        <span id="duel-hud-p1-wins" class="duel-wins">○○○</span>
                    </div>
                    <div class="duel-hud-center" id="duel-round-label">ROUND 1</div>
                    <div class="duel-hud-side p2">
                        <span id="duel-hud-p2-wins" class="duel-wins">○○○</span>
                        <span id="duel-hud-p2-hp" class="duel-hearts">♥♥♥</span>
                        <span id="duel-hud-p2-name">Player 2</span>
                    </div>
                </div>
                <canvas id="duel-canvas" width="900" height="470"></canvas>
                <div class="menu-actions" style="justify-content:center;margin-top:10px;gap:10px;">
                    <button id="btn-duel-customize" class="btn-secondary" style="padding:8px 16px;font-size:0.9rem;">Customize Fighters</button>
                    <button id="btn-duel-rematch" class="btn-main hidden" style="padding:8px 20px;font-size:0.95rem;">Rematch</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    function buildSwatches(containerId, list, playerKey, propKey) {
        const el = document.getElementById(containerId);
        el.innerHTML = '';
        list.forEach(item => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'duel-swatch' + (duelConfig[playerKey][propKey] === item.id ? ' active' : '');
            btn.style.background = item.fill;
            btn.title = item.name;
            btn.onclick = () => {
                sfx('fold');
                duelConfig[playerKey][propKey] = item.id;
                saveDuelConfig();
                syncCustomizerUI();
            };
            el.appendChild(btn);
        });
    }

    function syncCustomizerUI() {
        document.getElementById('duel-mode-select').value = duelConfig.mode;
        document.getElementById('duel-arena-select').value = duelConfig.arena;
        document.getElementById('duel-p2-badge').textContent =
            duelConfig.mode === 'bot' ? 'INK BOT (AI Rival)' : 'PLAYER 2 (Arrows + Shift Dash)';

        ['p1', 'p2'].forEach(pk => {
            const prof = duelConfig[pk];
            document.getElementById(`duel-name-${pk}`).value = prof.name;
            document.getElementById(`duel-hat-${pk}`).value = prof.hat;
            document.getElementById(`duel-eyes-${pk}`).value = prof.eyes;
            buildSwatches(`duel-robe-${pk}`, ROBE_COLORS, pk, 'robe');
            buildSwatches(`duel-trim-${pk}`, TRIM_COLORS, pk, 'trim');
        });
    }

    ['p1', 'p2'].forEach(pk => {
        document.getElementById(`duel-name-${pk}`).oninput = e => {
            duelConfig[pk].name = e.target.value.trim() || (pk === 'p1' ? 'Player 1' : 'Player 2');
            saveDuelConfig();
        };
        document.getElementById(`duel-hat-${pk}`).onchange = e => {
            sfx('fold');
            duelConfig[pk].hat = e.target.value;
            saveDuelConfig();
        };
        document.getElementById(`duel-eyes-${pk}`).onchange = e => {
            sfx('fold');
            duelConfig[pk].eyes = e.target.value;
            saveDuelConfig();
        };
    });

    document.getElementById('duel-mode-select').onchange = e => {
        sfx('fold');
        duelConfig.mode = e.target.value;
        saveDuelConfig();
        syncCustomizerUI();
    };
    document.getElementById('duel-arena-select').onchange = e => {
        sfx('fold');
        duelConfig.arena = e.target.value;
        saveDuelConfig();
    };

    // Animated character previews in customizer
    let previewRaf = null;
    function renderPreviews() {
        if (modal.classList.contains('hidden')) {
            previewRaf = null;
            return;
        }
        ['p1', 'p2'].forEach((pk, idx) => {
            const c = document.getElementById(`duel-preview-${pk}`);
            if (!c) return;
            const ctx = c.getContext('2d');
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.fillStyle = '#dfd2bc';
            ctx.beginPath();
            ctx.ellipse(70, 96, 36, 7, 0, 0, Math.PI * 2);
            ctx.fill();
            drawOrigamiFighter(ctx, {
                x: 70, y: 94, facing: idx === 0 ? 1 : -1,
                profile: duelConfig[pk], scale: 1.25
            });
        });
        previewRaf = requestAnimationFrame(renderPreviews);
    }

    // Arena Combat Engine
    const duelCanvas = document.getElementById('duel-canvas');
    const dCtx = duelCanvas.getContext('2d');
    const keysDown = new Set();
    let duelRunning = false;
    let duelRaf = null;
    let matchState = null;

    window.addEventListener('keydown', e => {
        if (modal.classList.contains('hidden')) return;
        keysDown.add(e.code);
        if (duelRunning && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
            e.preventDefault();
        }
    });
    window.addEventListener('keyup', e => keysDown.delete(e.code));

    function createFighter(idx, x, y) {
        const prof = idx === 0 ? duelConfig.p1 : duelConfig.p2;
        return {
            idx,
            name: prof.name || (idx === 0 ? 'Player 1' : 'Player 2'),
            profile: prof,
            x, y, vx: 0, vy: 0,
            facing: idx === 0 ? 1 : -1,
            hp: 3, maxHp: 3,
            onGround: false,
            jumpsLeft: 2,
            dashTimer: 0,
            dashCooldown: 0,
            slamActive: false,
            hurtTimer: 0,
            shield: false,
            speedBoost: 0,
            jumpPressed: false,
            dashPressed: false
        };
    }

    function startMatch() {
        const arena = ARENAS.find(a => a.id === duelConfig.arena) || ARENAS[0];
        matchState = {
            arena,
            round: 1,
            wins: [0, 0],
            roundBannerTimer: 90,
            roundBannerText: 'ROUND 1 — FIGHT!',
            matchOver: false,
            particles: [],
            shockwaves: [],
            seal: null,
            sealTimer: 180
        };
        document.getElementById('btn-duel-rematch').classList.add('hidden');
        resetRound();
        duelRunning = true;
        if (!duelRaf) duelLoop();
    }

    function resetRound() {
        matchState.fighters = [
            createFighter(0, 190, 240),
            createFighter(1, 710, 240)
        ];
        matchState.particles = [];
        matchState.shockwaves = [];
        matchState.seal = null;
        matchState.sealTimer = 160;
        updateDuelHud();
    }

    function updateDuelHud() {
        if (!matchState) return;
        const [f1, f2] = matchState.fighters;
        document.getElementById('duel-hud-p1-name').textContent = f1.name;
        document.getElementById('duel-hud-p2-name').textContent = f2.name;
        document.getElementById('duel-hud-p1-hp').textContent = '♥'.repeat(Math.max(0, f1.hp)) + '♡'.repeat(Math.max(0, f1.maxHp - f1.hp));
        document.getElementById('duel-hud-p2-hp').textContent = '♥'.repeat(Math.max(0, f2.hp)) + '♡'.repeat(Math.max(0, f2.maxHp - f2.hp));
        document.getElementById('duel-hud-p1-wins').textContent = '★'.repeat(matchState.wins[0]) + '☆'.repeat(3 - matchState.wins[0]);
        document.getElementById('duel-hud-p2-wins').textContent = '★'.repeat(matchState.wins[1]) + '☆'.repeat(3 - matchState.wins[1]);
        document.getElementById('duel-round-label').textContent = matchState.matchOver
            ? 'MATCH COMPLETE'
            : `ROUND ${matchState.round} • FIRST TO 3`;
    }

    function spawnBurst(x, y, color, count = 16) {
        for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
            const spd = 2 + Math.random() * 4.5;
            matchState.particles.push({
                x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.5,
                color, life: 28 + Math.floor(Math.random() * 14)
            });
        }
    }

    function damageFighter(victim, attacker, knockX, knockY) {
        if (victim.hurtTimer > 0 || matchState.matchOver || matchState.roundBannerTimer > 35) return;
        if (victim.shield) {
            victim.shield = false;
            victim.hurtTimer = 45;
            victim.vx = knockX * 0.8;
            victim.vy = -5;
            sfx('fold');
            spawnBurst(victim.x, victim.y - 24, '#f0b840', 18);
            return;
        }
        victim.hp = Math.max(0, victim.hp - 1);
        victim.hurtTimer = 55;
        victim.vx = knockX;
        victim.vy = knockY;
        sfx('hurt');
        spawnBurst(victim.x, victim.y - 24, getRobe(victim.profile.robe).fill, 22);
        updateDuelHud();

        if (victim.hp <= 0) {
            const winIdx = attacker.idx;
            matchState.wins[winIdx]++;
            sfx('seal');
            updateDuelHud();
            if (matchState.wins[winIdx] >= 3) {
                matchState.matchOver = true;
                matchState.roundBannerText = `👑 ${attacker.name.toUpperCase()} WINS THE DUEL!`;
                matchState.roundBannerTimer = 999999;
                document.getElementById('btn-duel-rematch').classList.remove('hidden');
                updateDuelHud();
            } else {
                matchState.round++;
                matchState.roundBannerText = `${attacker.name} TAKES ROUND ${matchState.round - 1}!`;
                matchState.roundBannerTimer = 85;
                setTimeout(() => {
                    if (duelRunning && !matchState.matchOver) resetRound();
                }, 950);
            }
        }
    }

    function getInputsFor(fighter, rival) {
        if (fighter.idx === 0) {
            return {
                left: keysDown.has('KeyA'),
                right: keysDown.has('KeyD'),
                jump: keysDown.has('KeyW'),
                slam: keysDown.has('KeyS'),
                dash: keysDown.has('KeyE') || keysDown.has('KeyQ')
            };
        }
        if (duelConfig.mode === 'bot') {
            const dx = rival.x - fighter.x;
            const dy = rival.y - fighter.y;
            const t = performance.now();
            return {
                left: dx < -28,
                right: dx > 28,
                jump: (dy < -55 && Math.sin(t * 0.015) > 0.3) || (fighter.y > 410),
                slam: Math.abs(dx) < 42 && dy > 65 && !fighter.onGround,
                dash: Math.abs(dx) < 155 && Math.abs(dy) < 40 && Math.cos(t * 0.01) > 0.75
            };
        }
        return {
            left: keysDown.has('ArrowLeft'),
            right: keysDown.has('ArrowRight'),
            jump: keysDown.has('ArrowUp'),
            slam: keysDown.has('ArrowDown'),
            dash: keysDown.has('ShiftRight') || keysDown.has('ShiftLeft') || keysDown.has('Slash')
        };
    }

    function updateDuel() {
        if (!matchState) return;
        if (matchState.roundBannerTimer > 0 && !matchState.matchOver) {
            matchState.roundBannerTimer--;
        }

        // Floating Gold Seal powerup spawner
        if (!matchState.seal && !matchState.matchOver) {
            matchState.sealTimer--;
            if (matchState.sealTimer <= 0) {
                const types = ['shield', 'speed', 'heal'];
                const type = types[Math.floor(Math.random() * types.length)];
                matchState.seal = {
                    x: 220 + Math.random() * 460,
                    y: 150 + Math.random() * 170,
                    type,
                    bob: 0
                };
            }
        }

        const [f1, f2] = matchState.fighters;
        matchState.fighters.forEach(f => {
            const rival = f.idx === 0 ? f2 : f1;
            const inp = getInputsFor(f, rival);

            if (f.hurtTimer > 0) f.hurtTimer--;
            if (f.dashCooldown > 0) f.dashCooldown--;
            if (f.speedBoost > 0) f.speedBoost--;

            const moveSpd = f.speedBoost > 0 ? 6.6 : 5.0;

            if (f.dashTimer > 0) {
                f.dashTimer--;
                f.vx = f.facing * (f.speedBoost > 0 ? 14.5 : 12.2);
                f.vy = 0;
            } else {
                if (inp.left) { f.vx = -moveSpd; f.facing = -1; }
                else if (inp.right) { f.vx = moveSpd; f.facing = 1; }
                else { f.vx *= 0.78; }

                if (inp.jump && !f.jumpPressed && f.jumpsLeft > 0) {
                    f.vy = -11.4;
                    f.jumpsLeft--;
                    f.onGround = false;
                    f.slamActive = false;
                    sfx('jump');
                    spawnBurst(f.x, f.y, '#fffaf0', 7);
                }
                f.jumpPressed = inp.jump;

                if (inp.dash && !f.dashPressed && f.dashCooldown <= 0) {
                    f.dashTimer = 11;
                    f.dashCooldown = f.speedBoost > 0 ? 32 : 48;
                    f.slamActive = false;
                    sfx('dash');
                    spawnBurst(f.x, f.y - 24, getTrim(f.profile.trim).fill, 10);
                }
                f.dashPressed = inp.dash;

                if (inp.slam && !f.onGround && !f.slamActive && f.vy > -3) {
                    f.slamActive = true;
                    f.vy = 15.5;
                    sfx('slam');
                }

                f.vy = Math.min(17, f.vy + 0.56);
            }

            const prevY = f.y;
            f.x += f.vx;
            f.y += f.vy;

            if (f.x < 32) { f.x = 32; f.vx = 0; }
            if (f.x > 868) { f.x = 868; f.vx = 0; }

            f.onGround = false;
            for (const p of matchState.arena.platforms) {
                if (f.vy >= 0 && prevY <= p.y + 6 && f.y >= p.y && f.x >= p.x - 12 && f.x <= p.x + p.w + 12) {
                    f.y = p.y;
                    if (f.slamActive) {
                        f.slamActive = false;
                        sfx('slam');
                        matchState.shockwaves.push({ x: f.x, y: p.y, r: 10, maxR: 115, owner: f.idx, color: getTrim(f.profile.trim).fill });
                    }
                    f.vy = 0;
                    f.onGround = true;
                    f.jumpsLeft = 2;
                }
            }

            // Ring-out bottom pit respawn with 1 damage
            if (f.y > 510) {
                f.x = f.idx === 0 ? 210 : 690;
                f.y = 140;
                f.vx = 0;
                f.vy = 0;
                f.slamActive = false;
                damageFighter(f, rival, 0, -4);
            }

            // Gold Seal pickup
            if (matchState.seal && Math.hypot(f.x - matchState.seal.x, (f.y - 24) - matchState.seal.y) < 36) {
                const st = matchState.seal.type;
                if (st === 'shield') f.shield = true;
                else if (st === 'speed') f.speedBoost = 420;
                else if (st === 'heal') { f.hp = Math.min(f.maxHp, f.hp + 1); updateDuelHud(); }
                sfx('seal');
                spawnBurst(matchState.seal.x, matchState.seal.y, '#f5b041', 20);
                matchState.seal = null;
                matchState.sealTimer = 260;
            }
        });

        // Fighter-vs-Fighter collisions (Head Stomp & Gale-Dash Tackle)
        const dx = f2.x - f1.x;
        const dy = f2.y - f1.y;
        if (Math.abs(dx) < 34 && Math.abs(dy) < 46) {
            if (f1.vy > 2 && f1.y < f2.y - 18) {
                f1.vy = -10.5;
                f1.jumpsLeft = 1;
                damageFighter(f2, f1, dx >= 0 ? 7 : -7, -6);
            } else if (f2.vy > 2 && f2.y < f1.y - 18) {
                f2.vy = -10.5;
                f2.jumpsLeft = 1;
                damageFighter(f1, f2, dx <= 0 ? 7 : -7, -6);
            } else if (f1.dashTimer > 0 && f2.dashTimer <= 0) {
                damageFighter(f2, f1, f1.facing * 9.5, -6.5);
            } else if (f2.dashTimer > 0 && f1.dashTimer <= 0) {
                damageFighter(f1, f2, f2.facing * 9.5, -6.5);
            }
        }

        // Ground-Slam Shockwaves
        for (let i = matchState.shockwaves.length - 1; i >= 0; i--) {
            const sw = matchState.shockwaves[i];
            sw.r += 7.5;
            const target = sw.owner === 0 ? f2 : f1;
            const attacker = sw.owner === 0 ? f1 : f2;
            if (Math.abs(target.x - sw.x) <= sw.r && Math.abs(target.y - sw.y) < 36) {
                damageFighter(target, attacker, target.x >= sw.x ? 8 : -8, -7.5);
            }
            if (sw.r >= sw.maxR) matchState.shockwaves.splice(i, 1);
        }

        // Particles
        for (let i = matchState.particles.length - 1; i >= 0; i--) {
            const pt = matchState.particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.18;
            pt.life--;
            if (pt.life <= 0) matchState.particles.splice(i, 1);
        }
    }

    function drawDuel() {
        if (!matchState) return;
        const { arena } = matchState;
        const grad = dCtx.createLinearGradient(0, 0, 0, duelCanvas.height);
        grad.addColorStop(0, arena.bgTop);
        grad.addColorStop(1, arena.bgBot);
        dCtx.fillStyle = grad;
        dCtx.fillRect(0, 0, duelCanvas.width, duelCanvas.height);

        // Decorative giant ink sun
        dCtx.fillStyle = 'rgba(184, 51, 42, 0.12)';
        dCtx.beginPath();
        dCtx.arc(450, 195, 115, 0, Math.PI * 2);
        dCtx.fill();

        // Platforms
        for (const p of arena.platforms) {
            dCtx.fillStyle = '#3b2e24';
            dCtx.strokeStyle = '#1f1914';
            dCtx.lineWidth = 2;
            dCtx.fillRect(p.x, p.y, p.w, p.h);
            dCtx.strokeRect(p.x, p.y, p.w, p.h);
            dCtx.fillStyle = '#b8332a';
            dCtx.fillRect(p.x, p.y, p.w, 4);
        }

        // Floating Gold Seal Power-up
        if (matchState.seal) {
            const s = matchState.seal;
            s.bob += 0.08;
            const sy = s.y + Math.sin(s.bob) * 5;
            dCtx.save();
            dCtx.translate(s.x, sy);
            dCtx.rotate(Math.sin(s.bob * 0.5) * 0.15);
            dCtx.fillStyle = '#f5b041';
            dCtx.strokeStyle = '#1f1914';
            dCtx.lineWidth = 2;
            dCtx.beginPath();
            dCtx.moveTo(0, -16);
            dCtx.lineTo(16, 0);
            dCtx.lineTo(0, 16);
            dCtx.lineTo(-16, 0);
            dCtx.closePath();
            dCtx.fill();
            dCtx.stroke();
            dCtx.fillStyle = '#1f1914';
            dCtx.font = 'bold 11px sans-serif';
            dCtx.textAlign = 'center';
            dCtx.fillText(s.type === 'shield' ? '🛡' : (s.type === 'speed' ? '⚡' : '♥'), 0, 4);
            dCtx.restore();
        }

        // Shockwaves
        for (const sw of matchState.shockwaves) {
            dCtx.save();
            dCtx.strokeStyle = sw.color;
            dCtx.lineWidth = 3;
            dCtx.globalAlpha = 1 - sw.r / sw.maxR;
            dCtx.beginPath();
            dCtx.arc(sw.x, sw.y, sw.r, Math.PI, 0, false);
            dCtx.stroke();
            dCtx.restore();
        }

        // Fighters + Floating Nameplates
        matchState.fighters.forEach(f => {
            drawOrigamiFighter(dCtx, f);
            dCtx.save();
            dCtx.font = 'bold 12px system-ui, sans-serif';
            dCtx.textAlign = 'center';
            dCtx.fillStyle = f.idx === 0 ? '#87211a' : '#1c3e5c';
            dCtx.fillText(f.name, f.x, f.y - 72);
            dCtx.restore();
        });

        // Particles
        for (const pt of matchState.particles) {
            dCtx.fillStyle = pt.color;
            dCtx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        }

        // Round / Victory Banner
        if (matchState.roundBannerTimer > 0) {
            dCtx.save();
            dCtx.fillStyle = 'rgba(31, 25, 20, 0.78)';
            dCtx.fillRect(190, 195, 520, 56);
            dCtx.strokeStyle = '#f0b840';
            dCtx.lineWidth = 2;
            dCtx.strokeRect(190, 195, 520, 56);
            dCtx.fillStyle = '#fffaf0';
            dCtx.font = 'bold 22px Georgia, serif';
            dCtx.textAlign = 'center';
            dCtx.fillText(matchState.roundBannerText, 450, 230);
            dCtx.restore();
        }
    }

    function duelLoop() {
        if (!duelRunning) {
            duelRaf = null;
            return;
        }
        updateDuel();
        drawDuel();
        duelRaf = requestAnimationFrame(duelLoop);
    }

    function openDuelModal() {
        sfx('fold');
        syncCustomizerUI();
        document.getElementById('duel-setup-view').classList.remove('hidden');
        document.getElementById('duel-arena-view').classList.add('hidden');
        duelRunning = false;
        modal.classList.remove('hidden');
        if (!previewRaf) renderPreviews();
    }

    function closeDuelModal() {
        sfx('fold');
        duelRunning = false;
        modal.classList.add('hidden');
    }

    document.getElementById('btn-close-duel').onclick = closeDuelModal;
    document.getElementById('btn-start-duel').onclick = () => {
        sfx('shrine');
        document.getElementById('duel-setup-view').classList.add('hidden');
        document.getElementById('duel-arena-view').classList.remove('hidden');
        startMatch();
    };
    document.getElementById('btn-duel-rematch').onclick = () => {
        sfx('shrine');
        startMatch();
    };
    document.getElementById('btn-duel-customize').onclick = () => {
        sfx('fold');
        duelRunning = false;
        document.getElementById('duel-arena-view').classList.add('hidden');
        document.getElementById('duel-setup-view').classList.remove('hidden');
        if (!previewRaf) renderPreviews();
    };

    const launchBtn = document.getElementById('btn-duel');
    if (launchBtn) launchBtn.onclick = openDuelModal;

    if (new URLSearchParams(window.location.search).get('mode') === 'duel') {
        setTimeout(openDuelModal, 80);
    }
})();
