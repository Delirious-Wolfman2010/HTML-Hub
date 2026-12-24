(function () {
    const ROBE_COLORS = ['#b8332a', '#24527a', '#2e6f40', '#d49b35', '#5e3c78', '#1f1914', '#d87058', '#3c7a89'];
    const SCARF_COLORS = ['#f0b840', '#b8332a', '#fdf8ee', '#1f1914', '#4ca6a8', '#7fb069', '#e07a9a', '#8c5383'];
    const HEADWEAR_IDS = ['none', 'kabuto', 'kasa', 'crane', 'fox', 'crown', 'dragon', 'oni'];
    const EYE_IDS = ['determined', 'fierce', 'calm', 'star'];
    const TRAIL_IDS = ['sakura', 'ink', 'gold', 'spark'];
    const ARENA_IDS = ['crimson_dojo', 'floating_pagodas', 'bamboo_bridge'];
    const PUBLIC_SLOTS = Array.from({ length: 12 }, (_, i) => `inkbound-origami-duel-global-slot-${i + 1}`);
    const ICE_SERVERS = [
        { urls: 'stun:stun.l.' + 'google.com' + ':19302' },
        { urls: 'stun:stun.' + 'cloudflare.com' + ':3478' },
        { urls: 'turn:openrelay.' + 'metered.ca' + ':80', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.' + 'metered.ca' + ':443', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.' + 'metered.ca' + ':443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
    ];

    const DEFAULT_PROFILES = {
        mode: 'online',
        arena: 'crimson_dojo',
        p1: { name: 'Player 1', robe: '#b8332a', scarf: '#f0b840', headwear: 'kabuto', eyes: 'determined', trail: 'sakura' },
        p2: { name: 'Player 2', robe: '#24527a', scarf: '#fdf8ee', headwear: 'kasa', eyes: 'fierce', trail: 'ink' }
    };

    const savedRaw = localStorage.getItem('inkbound_duel_profiles');
    let duelConfig = Object.assign(JSON.parse(JSON.stringify(DEFAULT_PROFILES)), JSON.parse(savedRaw || '{}'));
    if (!['online', 'bot', 'local'].includes(duelConfig.mode)) duelConfig.mode = 'online';

    function saveDuelConfig() {
        localStorage.setItem('inkbound_duel_profiles', JSON.stringify(duelConfig));
    }

    function getLang() {
        return (typeof currentLang !== 'undefined' && currentLang) || localStorage.getItem('inkbound_lang') || 'en';
    }

    function dt() {
        const fallback = {
            menuBtn: '⚔️ Origami Duel', title: 'ORIGAMI DUEL — ARENA', exit: 'Exit Arena',
            mode: 'Mode', modeLocal: '2P Local', modeBot: '1P vs. Ink Bot', arena: 'Arena',
            p1Badge: 'PLAYER 1 (WASD + E Dash)', p2Badge: 'PLAYER 2 (Arrows + Shift Dash)',
            botBadge: 'INK BOT (AI)', robe: 'Robe', scarf: 'Scarf', hat: 'Hat', eyes: 'Eyes', trail: 'Trail',
            startBtn: 'Start Best-of-5 Duel', customizeBtn: 'Customize Fighters', rematchBtn: 'Rematch',
            roundWord: 'ROUND', fightWord: 'FIGHT!', roundWin: 'WINS ROUND!', matchWin: 'WINS THE DUEL!',
            headwear: { none: 'None', kabuto: 'Kabuto Helm', kasa: 'Ronin Kasa', crane: 'Paper Crane', fox: 'Kitsune Ears', crown: 'Origami Crown', dragon: 'Paper Dragon', oni: 'Oni Mask' },
            eyeStyles: { determined: 'Determined', fierce: 'Fierce', calm: 'Zen', star: 'Star' },
            trails: { sakura: 'Sakura Petals', ink: 'Sumi Brush', gold: 'Gold Leaf', spark: 'Storm Spark' },
            arenas: { crimson_dojo: 'Crimson Dojo', floating_pagodas: 'Floating Pagodas', bamboo_bridge: 'Bamboo Bridge' }
        };
        const lang = getLang();
        const loc = (typeof DUEL_I18N !== 'undefined' && (DUEL_I18N[lang] || DUEL_I18N.en)) || {};
        return Object.assign({}, fallback, loc, {
            roundWord: loc.roundWord || fallback.roundWord,
            fightWord: loc.fightWord || fallback.fightWord,
            roundWin: loc.roundWin || fallback.roundWin,
            matchWin: loc.matchWin || fallback.matchWin,
            headwear: Object.assign({}, fallback.headwear, loc.headwear || {}),
            eyeStyles: Object.assign({}, fallback.eyeStyles, loc.eyeStyles || {}),
            trails: Object.assign({}, fallback.trails, loc.trails || {}),
            arenas: Object.assign({}, fallback.arenas, loc.arenas || {})
        });
    }

    function sfx(name) {
        if (typeof playSfx === 'function') playSfx(name);
    }

    // --- Persistent Pre-Generated Arenas + Dual-Transport (Guaranteed WSS Relay + Auto P2P Upgrade) ---
    const myPeerId = 'ib_' + Math.random().toString(36).slice(2, 10);
    let peer = null, conn = null, netRole = null, activeTransport = null; // 'p2p' | 'relay'
    let remoteProfile = null, remoteInput = { left: false, right: false, jump: false, slam: false, dash: false };
    let netState = null, pingMs = null, pingTimer = null, searchCancelled = false, waitingLabel = '';
    let mqttClient = null, currentRoomTopic = null, relaySeq = 0, roomHeartbeat = null, remoteLastSeen = 0;

    function loadScriptOnce(urls) {
        return new Promise((resolve, reject) => {
            let idx = 0;
            const tryNext = () => {
                if (idx >= urls.length) { reject(new Error('Network library blocked')); return; }
                const s = document.createElement('script');
                s.src = urls[idx++];
                s.onload = () => resolve();
                s.onerror = () => tryNext();
                document.head.appendChild(s);
            };
            tryNext();
        });
    }

    async function loadPeerJS() {
        if (window.Peer) return window.Peer;
        await loadScriptOnce([
            'https://' + 'unpkg.com' + '/peerjs@1.5.4/dist/peerjs.min.js',
            'https://' + 'cdn.jsdelivr.net' + '/npm/peerjs@1.5.4/dist/peerjs.min.js'
        ]);
        return window.Peer;
    }

    async function loadMqttJS() {
        if (window.mqtt) return window.mqtt;
        await loadScriptOnce([
            'https://' + 'unpkg.com' + '/mqtt@5.10.1/dist/mqtt.min.js',
            'https://' + 'cdn.jsdelivr.net' + '/npm/mqtt@5.10.1/dist/mqtt.min.js'
        ]);
        return window.mqtt;
    }

    function setOnlineStatus(msg, isError) {
        const el = document.getElementById('duel-online-status');
        if (!el) return;
        el.textContent = msg;
        el.style.color = isError ? '#ff8a80' : '#f0b840';
    }

    function cleanupNet(keepStatus) {
        searchCancelled = true;
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        if (roomHeartbeat) { clearInterval(roomHeartbeat); roomHeartbeat = null; }
        if (conn) { try { conn.close(); } catch (e) {} conn = null; }
        if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
        if (mqttClient) { try { mqttClient.end(true); } catch (e) {} mqttClient = null; }
        netRole = null;
        activeTransport = null;
        remoteProfile = null;
        netState = null;
        pingMs = null;
        waitingLabel = '';
        currentRoomTopic = null;
        remoteLastSeen = 0;
        if (!keepStatus) setOnlineStatus('Ready — drop straight into a live Global Arena or Private Room!');
    }

    // Connect to the primary shared TLS WSS broker (EMQX port 8084, deterministic so US & EU always meet)
    async function connectSharedRelay() {
        const mqttLib = await loadMqttJS();
        const brokers = [
            'wss://' + 'broker.emqx.io' + ':8084/mqtt',
            'wss://' + 'test.mosquitto.org' + ':8081/mqtt'
        ];
        for (const url of brokers) {
            const client = await new Promise(resolve => {
                let done = false;
                const c = mqttLib.connect(url, {
                    clientId: myPeerId + '_' + Date.now().toString(36),
                    clean: true,
                    connectTimeout: 7000,
                    reconnectPeriod: 1500
                });
                const t = setTimeout(() => { if (!done) { done = true; try { c.end(true); } catch (e) {} resolve(null); } }, 7500);
                c.on('connect', () => { if (!done) { done = true; clearTimeout(t); resolve(c); } });
                c.on('error', () => { if (!done) { done = true; clearTimeout(t); try { c.end(true); } catch (e) {} resolve(null); } });
            });
            if (client) return client;
        }
        throw new Error('Could not reach global WSS relay — check internet/firewall.');
    }

    // Drop immediately into a persistent pre-generated arena!
    // Uses 100% guaranteed WSS Relay immediately, and auto-upgrades BOTH players to Direct P2P WebRTC if supported!
    async function enterPersistentArena(roomKey, arenaTitle) {
        cleanupNet(true);
        searchCancelled = false;
        currentRoomTopic = `inkbound/origami-duel/live/${roomKey}`;
        setOnlineStatus(`Entering ${arenaTitle}...`);

        let client;
        try {
            client = await connectSharedRelay();
        } catch (e) {
            setOnlineStatus(e.message, true);
            return;
        }
        if (searchCancelled) { try { client.end(true); } catch (e) {} return; }

        mqttClient = client;
        activeTransport = 'relay';
        netRole = 'host'; // Solo warmup until a peer announces itself
        waitingLabel = `${arenaTitle} — WARMUP (Waiting for player 2...)`;

        const busTopic = `${currentRoomTopic}/bus`;
        let opponentId = null;
        let matchStarted = false;
        let p2pAttempted = false;

        // Unified channel over WSS Relay
        const relayChan = {
            open: true,
            send(obj) {
                if (!this.open || !mqttClient || !mqttClient.connected) return;
                mqttClient.publish(busTopic, JSON.stringify({ from: myPeerId, _s: ++relaySeq, d: obj }), { qos: 0 });
            },
            close() { this.open = false; }
        };
        conn = relayChan;

        const electRolesAndStart = (otherId, otherProfile) => {
            if (opponentId && opponentId !== otherId) return;
            opponentId = otherId;
            remoteLastSeen = performance.now();
            remoteProfile = otherProfile || DEFAULT_PROFILES.p2;
            // Deterministic role election: lexicographically smaller ID is Host (authoritative physics)
            const amHost = myPeerId < otherId;
            netRole = amHost ? 'host' : 'guest';
            if (!matchStarted) {
                matchStarted = true;
                waitingLabel = '';
                const badge = activeTransport === 'p2p' ? '⚡ Direct P2P' : '🛡️ Guaranteed Relay';
                setOnlineStatus(`Matched (${badge}) with ${remoteProfile.name} in ${arenaTitle}!`);
                startMatch();
                if (!p2pAttempted) {
                    p2pAttempted = true;
                    tryBackgroundP2PUpgrade(otherId);
                }
            }
        };

        // Background Direct P2P WebRTC upgrade (if both routers support it, upgrades seamlessly without dropping game!)
        const tryBackgroundP2PUpgrade = async (otherId) => {
            try {
                const PeerCls = await loadPeerJS();
                if (!PeerCls || searchCancelled) return;
                const amCaller = myPeerId < otherId;
                const myRtcId = `ib-rtc-${roomKey}-${myPeerId}`;
                const targetRtcId = `ib-rtc-${roomKey}-${otherId}`;
                const fastIce = [
                    { urls: 'stun:google.com' },
                    { urls: 'stun:google.com' },
                    { urls: 'stun:google.com' },
                    { urls: 'stun:cloudflare.com' }
                ];
                const p = new PeerCls(myRtcId, { pingInterval: 3000, config: { iceServers: fastIce } });
                peer = p;
                const bindP2P = (dc) => {
                    if (!dc) return;
                    dc.on('open', () => {
                        if (!opponentId || searchCancelled) { try { dc.close(); } catch (e) {} return; }
                        try { dc.send({ type: 'p2p_ping', t: performance.now() }); } catch (e) {}
                    });
                    dc.on('data', msg => {
                        if (msg && msg.type === 'p2p_ping') {
                            try { dc.send({ type: 'p2p_pong', t: msg.t }); } catch (e) {}
                            if (activeTransport !== 'p2p') {
                                conn = dc;
                                activeTransport = 'p2p';
                                setOnlineStatus(`Upgraded to ⚡ Direct P2P with ${remoteProfile ? remoteProfile.name : 'Opponent'}!`);
                            }
                            return;
                        }
                        if (msg && msg.type === 'p2p_pong') {
                            conn = dc;
                            activeTransport = 'p2p';
                            pingMs = Math.max(1, Math.round(performance.now() - msg.t));
                            setOnlineStatus(`Upgraded to ⚡ Direct P2P (${pingMs}ms) with ${remoteProfile ? remoteProfile.name : 'Opponent'}!`);
                            return;
                        }
                        handleIncomingMsg(msg);
                    });
                    dc.on('close', () => {
                        if (opponentId && mqttClient && mqttClient.connected) {
                            conn = relayChan;
                            activeTransport = 'relay';
                        }
                    });
                };
                p.on('connection', incoming => bindP2P(incoming));
                if (amCaller) {
                    [500, 1500, 3000, 5000].forEach(delay => {
                        setTimeout(() => {
                            if (!peer || searchCancelled || activeTransport === 'p2p') return;
                            try {
                                const dc = p.connect(targetRtcId, { reliable: false });
                                bindP2P(dc);
                            } catch (e) {}
                        }, delay);
                    });
                }
            } catch (e) {}
        };

        const handleIncomingMsg = (msg) => {
            if (!msg || typeof msg !== 'object') return;
            remoteLastSeen = performance.now();
            if (msg.type === 'presence') {
                electRolesAndStart(msg.id, msg.profile);
            } else if (msg.type === 'guest_pose' && netRole === 'host' && duelState && msg.pose) {
                const f2 = duelState.fighters[1];
                f2._tx = msg.pose.x; f2._ty = msg.pose.y;
                f2._vx = msg.pose.vx || 0; f2._vy = msg.pose.vy || 0;
                f2.facing = msg.pose.facing; f2.dashTimer = msg.pose.dashTimer; f2.slamming = msg.pose.slamming;
            } else if (msg.type === 'guest_hit' && netRole === 'host' && duelState) {
                damageFighter(duelState.fighters[0], duelState.fighters[1], msg.dir || -1);
            } else if (msg.type === 'guest_fall' && netRole === 'host' && duelState) {
                damageFighter(duelState.fighters[1], duelState.fighters[0], 1);
            } else if (msg.type === 'input' && netRole === 'host') {
                remoteInput = msg.input || remoteInput;
            } else if (msg.type === 'state' && netRole === 'guest') {
                netState = msg.state;
            } else if (msg.type === 'ping') {
                if (conn && conn.open) conn.send({ type: 'pong', t: msg.t });
            } else if (msg.type === 'pong') {
                pingMs = Math.max(1, Math.round(performance.now() - msg.t));
            } else if (msg.type === 'rematch' && netRole === 'host') {
                startMatch();
            }
        };

        client.subscribe(busTopic, { qos: 0 });
        client.on('message', (topic, payload) => {
            if (topic !== busTopic) return;
            try {
                const pkt = JSON.parse(payload.toString());
                if (!pkt || pkt.from === myPeerId || !pkt.d) return;
                if (pkt.d.type === 'presence') {
                    electRolesAndStart(pkt.from, pkt.d.profile);
                } else if (opponentId && pkt.from === opponentId) {
                    handleIncomingMsg(pkt.d);
                }
            } catch (e) {}
        });

        // Broadcast presence every 1s so anyone already in or entering the arena matches within 1 second!
        const sendPresence = () => {
            if (!mqttClient || !mqttClient.connected) return;
            mqttClient.publish(busTopic, JSON.stringify({
                from: myPeerId,
                _s: ++relaySeq,
                d: { type: 'presence', id: myPeerId, profile: duelConfig.p1 }
            }), { qos: 0 });
            if (opponentId && remoteLastSeen > 0 && performance.now() - remoteLastSeen > 9000) {
                opponentId = null;
                matchStarted = false;
                netRole = 'host';
                waitingLabel = `${arenaTitle} — WARMUP (Opponent left, waiting...)`;
                setOnlineStatus('Opponent left — waiting in arena for next challenger...');
            }
        };
        sendPresence();
        roomHeartbeat = setInterval(sendPresence, 1000);

        pingTimer = setInterval(() => {
            if (opponentId && conn && conn.open) conn.send({ type: 'ping', t: performance.now() });
        }, 2000);

        launchArenaView();
    }

    async function startGlobalQuickMatch() {
        await enterPersistentArena('global-arena-1', 'GLOBAL ARENA #1');
    }

    async function createPrivateRoom() {
        const code = String(Math.floor(1000 + Math.random() * 9000));
        const inputEl = document.getElementById('duel-room-code');
        if (inputEl) inputEl.value = code;
        await enterPersistentArena(`room-${code}`, `ROOM ${code} (Share Code: ${code})`);
    }

    async function joinPrivateRoom() {
        const raw = (document.getElementById('duel-room-code')?.value || '').trim().replace(/[^0-9A-Za-z]/g, '').toUpperCase();
        if (!raw) { setOnlineStatus('Enter a 4-digit room code first.', true); return; }
        await enterPersistentArena(`room-${raw}`, `ROOM ${raw}`);
    }

    // --- Build Full-Screen UI ---
    const modal = document.createElement('div');
    modal.id = 'duel-modal';
    modal.className = 'duel-fullscreen hidden';
    modal.innerHTML = `
        <div id="duel-setup-view">
            <div class="duel-topbar">
                <h2 id="duel-title">⚔️ ORIGAMI DUEL — ARENA</h2>
                <button id="btn-close-duel" type="button" class="duel-mini-btn">✕ Exit Arena</button>
            </div>
            <div class="duel-mode-bar">
                <label class="duel-pill-group">
                    <span id="duel-mode-label">Mode:</span>
                    <select id="duel-mode">
                        <option value="online">🌐 Online Multiplayer (Global)</option>
                        <option value="bot">🤖 1P vs. Ink Bot</option>
                        <option value="local">👥 2P Local Keyboard</option>
                    </select>
                </label>
                <label class="duel-pill-group">
                    <span id="duel-arena-label">Arena:</span>
                    <select id="duel-arena"></select>
                </label>
            </div>
            <div id="duel-online-box" class="duel-online-box">
                <div class="duel-online-actions">
                    <button id="btn-duel-quickmatch" type="button" class="duel-mini-btn">🌐 Find Online Match</button>
                    <button id="btn-duel-create-room" type="button" class="duel-mini-btn">Create Room</button>
                    <input id="duel-room-code" class="duel-code-input" type="text" maxlength="6" placeholder="CODE">
                    <button id="btn-duel-join-room" type="button" class="duel-mini-btn">Join Room</button>
                </div>
                <div id="duel-online-status" class="duel-online-status">Ready for global matchmaking (US / EU / Worldwide)</div>
            </div>
            <div id="duel-grid" class="duel-grid">
                <div class="duel-card" id="duel-card-p1">
                    <div id="duel-p1-badge" class="duel-card-badge" style="background:#b8332a;">YOUR FIGHTER</div>
                    <div class="duel-card-body">
                        <div class="duel-preview-wrap"><canvas id="duel-preview-1" width="104" height="104"></canvas></div>
                        <div class="duel-fields">
                            <input id="duel-p1-name" class="duel-name-input" type="text" maxlength="16" placeholder="Fighter Name">
                            <div class="duel-swatch-row"><span class="duel-swatch-label" id="duel-p1-robe-lbl">Robe</span><div id="duel-p1-robes" style="display:flex;gap:4px;flex-wrap:wrap;"></div></div>
                            <div class="duel-swatch-row"><span class="duel-swatch-label" id="duel-p1-scarf-lbl">Scarf</span><div id="duel-p1-scarves" style="display:flex;gap:4px;flex-wrap:wrap;"></div></div>
                            <div class="duel-selects-row">
                                <label><span id="duel-p1-hat-lbl">Hat</span><select id="duel-p1-hat"></select></label>
                                <label><span id="duel-p1-eyes-lbl">Eyes</span><select id="duel-p1-eyes"></select></label>
                                <label><span id="duel-p1-trail-lbl">Trail</span><select id="duel-p1-trail"></select></label>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="duel-card" id="duel-card-p2">
                    <div id="duel-p2-badge" class="duel-card-badge" style="background:#24527a;">PLAYER 2</div>
                    <div class="duel-card-body">
                        <div class="duel-preview-wrap"><canvas id="duel-preview-2" width="104" height="104"></canvas></div>
                        <div class="duel-fields">
                            <input id="duel-p2-name" class="duel-name-input" type="text" maxlength="16" placeholder="Player 2 Name">
                            <div class="duel-swatch-row"><span class="duel-swatch-label" id="duel-p2-robe-lbl">Robe</span><div id="duel-p2-robes" style="display:flex;gap:4px;flex-wrap:wrap;"></div></div>
                            <div class="duel-swatch-row"><span class="duel-swatch-label" id="duel-p2-scarf-lbl">Scarf</span><div id="duel-p2-scarves" style="display:flex;gap:4px;flex-wrap:wrap;"></div></div>
                            <div class="duel-selects-row">
                                <label><span id="duel-p2-hat-lbl">Hat</span><select id="duel-p2-hat"></select></label>
                                <label><span id="duel-p2-eyes-lbl">Eyes</span><select id="duel-p2-eyes"></select></label>
                                <label><span id="duel-p2-trail-lbl">Trail</span><select id="duel-p2-trail"></select></label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="duel-launch-row">
                <button id="btn-start-duel" type="button" class="btn-main">⚔️ Start Best-of-5 Duel</button>
            </div>
        </div>
        <div id="duel-arena-view" class="hidden">
            <div class="duel-arena-hud">
                <div class="duel-hud-side">
                    <span id="duel-hud-p1-name">Player 1</span>
                    <span id="duel-hud-p1-hp" class="duel-hearts">♥♥♥</span>
                    <span id="duel-hud-p1-wins" class="duel-wins">☆☆☆</span>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                    <span id="duel-round-label" style="color:#f0b840;font-weight:800;">ROUND 1</span>
                    <span id="duel-ping-label" style="color:#9be7a8;font-size:0.78rem;"></span>
                </div>
                <div class="duel-hud-side">
                    <span id="duel-hud-p2-wins" class="duel-wins">☆☆☆</span>
                    <span id="duel-hud-p2-hp" class="duel-hearts">♥♥♥</span>
                    <span id="duel-hud-p2-name">Player 2</span>
                </div>
                <div class="duel-arena-actions">
                    <button id="btn-duel-rematch" type="button" class="duel-mini-btn">Rematch</button>
                    <button id="btn-duel-customize" type="button" class="duel-mini-btn">Lobby</button>
                    <button id="btn-exit-arena-live" type="button" class="duel-mini-btn">✕</button>
                </div>
            </div>
            <canvas id="duel-canvas" width="1280" height="720"></canvas>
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
        </div>
    `;
    document.body.appendChild(modal);

    function syncModeUI() {
        const isOnline = duelConfig.mode === 'online';
        const isBot = duelConfig.mode === 'bot';
        document.getElementById('duel-online-box').classList.toggle('duel-hidden', !isOnline);
        document.getElementById('duel-card-p2').classList.toggle('duel-hidden', isOnline);
        document.getElementById('duel-grid').classList.toggle('single-col', isOnline);
        document.getElementById('btn-start-duel').classList.toggle('duel-hidden', isOnline);
        const t = dt();
        document.getElementById('duel-p1-badge').textContent = isOnline ? 'YOUR FIGHTER (WASD / Arrows + E/Shift Dash)' : t.p1Badge;
        document.getElementById('duel-p2-badge').textContent = isBot ? t.botBadge : t.p2Badge;
    }

    function applyDuelTranslations() {
        const t = dt();
        const menuBtn = document.getElementById('btn-duel');
        if (menuBtn) menuBtn.textContent = t.menuBtn;
        document.getElementById('duel-title').textContent = `⚔️ ${t.title}`;
        document.getElementById('btn-close-duel').textContent = `✕ ${t.exit}`;
        document.getElementById('duel-mode-label').textContent = `${t.mode}:`;
        document.getElementById('duel-arena-label').textContent = `${t.arena}:`;
        const modeSel = document.getElementById('duel-mode');
        modeSel.options[0].textContent = '🌐 Online Multiplayer (Global)';
        modeSel.options[1].textContent = t.modeBot;
        modeSel.options[2].textContent = t.modeLocal;

        const arenaSel = document.getElementById('duel-arena');
        arenaSel.innerHTML = '';
        ARENA_IDS.forEach(id => {
            const opt = document.createElement('option');
            opt.value = id; opt.textContent = (t.arenas && t.arenas[id]) || id;
            arenaSel.appendChild(opt);
        });
        arenaSel.value = duelConfig.arena;

        ['p1', 'p2'].forEach(key => {
            document.getElementById(`duel-${key}-robe-lbl`).textContent = t.robe;
            document.getElementById(`duel-${key}-scarf-lbl`).textContent = t.scarf;
            document.getElementById(`duel-${key}-hat-lbl`).textContent = t.hat;
            document.getElementById(`duel-${key}-eyes-lbl`).textContent = t.eyes;
            document.getElementById(`duel-${key}-trail-lbl`).textContent = t.trail;

            const hatSel = document.getElementById(`duel-${key}-hat`);
            hatSel.innerHTML = '';
            HEADWEAR_IDS.forEach(id => { const o = document.createElement('option'); o.value = id; o.textContent = (t.headwear && t.headwear[id]) || id; hatSel.appendChild(o); });
            hatSel.value = duelConfig[key].headwear;

            const eyeSel = document.getElementById(`duel-${key}-eyes`);
            eyeSel.innerHTML = '';
            EYE_IDS.forEach(id => { const o = document.createElement('option'); o.value = id; o.textContent = (t.eyeStyles && t.eyeStyles[id]) || id; eyeSel.appendChild(o); });
            eyeSel.value = duelConfig[key].eyes;

            const trSel = document.getElementById(`duel-${key}-trail`);
            trSel.innerHTML = '';
            TRAIL_IDS.forEach(id => { const o = document.createElement('option'); o.value = id; o.textContent = (t.trails && t.trails[id]) || id; trSel.appendChild(o); });
            trSel.value = duelConfig[key].trail;
        });

        document.getElementById('btn-start-duel').textContent = `⚔️ ${t.startBtn}`;
        document.getElementById('btn-duel-customize').textContent = t.customizeBtn;
        document.getElementById('btn-duel-rematch').textContent = t.rematchBtn;
        syncModeUI();
    }

    function buildSwatches(containerId, colors, currentVal, onPick) {
        const wrap = document.getElementById(containerId);
        wrap.innerHTML = '';
        colors.forEach(col => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'duel-swatch' + (col === currentVal ? ' active' : '');
            btn.style.background = col;
            btn.onclick = () => {
                sfx('fold');
                wrap.querySelectorAll('.duel-swatch').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                onPick(col);
                saveDuelConfig();
            };
            wrap.appendChild(btn);
        });
    }

    function bindSetupControls() {
        document.getElementById('duel-mode').value = duelConfig.mode;
        document.getElementById('duel-mode').onchange = e => {
            sfx('fold');
            duelConfig.mode = e.target.value;
            if (duelConfig.mode !== 'online') cleanupNet();
            saveDuelConfig();
            syncModeUI();
        };
        document.getElementById('duel-arena').onchange = e => {
            sfx('fold');
            duelConfig.arena = e.target.value;
            saveDuelConfig();
        };
        ['p1', 'p2'].forEach(key => {
            const nameInput = document.getElementById(`duel-${key}-name`);
            nameInput.value = duelConfig[key].name;
            nameInput.oninput = e => { duelConfig[key].name = e.target.value.trim() || (key === 'p1' ? 'Player 1' : 'Player 2'); saveDuelConfig(); };
            buildSwatches(`duel-${key}-robes`, ROBE_COLORS, duelConfig[key].robe, c => { duelConfig[key].robe = c; });
            buildSwatches(`duel-${key}-scarves`, SCARF_COLORS, duelConfig[key].scarf, c => { duelConfig[key].scarf = c; });
            document.getElementById(`duel-${key}-hat`).onchange = e => { sfx('fold'); duelConfig[key].headwear = e.target.value; saveDuelConfig(); };
            document.getElementById(`duel-${key}-eyes`).onchange = e => { sfx('fold'); duelConfig[key].eyes = e.target.value; saveDuelConfig(); };
            document.getElementById(`duel-${key}-trail`).onchange = e => { sfx('fold'); duelConfig[key].trail = e.target.value; saveDuelConfig(); };
        });
    }

    function drawSamurai(ctx, x, y, w, h, facing, profile, anim, invuln, slamming, dashing) {
        ctx.save();
        if (invuln > 0 && Math.floor(invuln / 4) % 2 === 1) ctx.globalAlpha = 0.45;
        ctx.translate(x + w / 2, y + h / 2);
        const bob = Math.sin(anim) * 1.8;
        ctx.scale(facing * (slamming ? 0.84 : dashing ? 1.16 : 1), slamming ? 1.18 : dashing ? 0.86 : 1);

        ctx.fillStyle = profile.robe;
        ctx.strokeStyle = '#1f1914';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-13, -3 + bob); ctx.lineTo(13, -3 + bob); ctx.lineTo(17, 21); ctx.lineTo(-17, 21);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-6, -3 + bob); ctx.lineTo(2, 12 + bob); ctx.moveTo(6, -3 + bob); ctx.lineTo(-1, 12 + bob);
        ctx.stroke();

        ctx.fillStyle = profile.scarf;
        ctx.fillRect(-13, -5 + bob, 26, 6);
        ctx.strokeRect(-13, -5 + bob, 26, 6);
        const tailWave = Math.sin(anim * 1.6) * 4;
        ctx.beginPath();
        ctx.moveTo(-12, -2 + bob); ctx.lineTo(-22 - (dashing ? 8 : 0), 3 + bob + tailWave);
        ctx.lineTo(-19 - (dashing ? 8 : 0), 9 + bob + tailWave); ctx.lineTo(-10, 2 + bob);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = '#fdf8ee';
        ctx.fillRect(-11, -22 + bob, 22, 17);
        ctx.strokeRect(-11, -22 + bob, 22, 17);

        ctx.fillStyle = '#1f1914';
        if (profile.eyes === 'fierce') {
            ctx.fillRect(1, -16 + bob, 4, 4); ctx.fillRect(7, -16 + bob, 4, 4);
            ctx.beginPath(); ctx.moveTo(0, -18 + bob); ctx.lineTo(6, -15 + bob); ctx.moveTo(12, -18 + bob); ctx.lineTo(6, -15 + bob); ctx.stroke();
        } else if (profile.eyes === 'calm') {
            ctx.beginPath(); ctx.moveTo(1, -14 + bob); ctx.lineTo(5, -14 + bob); ctx.moveTo(7, -14 + bob); ctx.lineTo(11, -14 + bob); ctx.stroke();
        } else if (profile.eyes === 'star') {
            ctx.fillStyle = '#d49b35';
            ctx.beginPath(); ctx.arc(4, -14 + bob, 2.7, 0, Math.PI * 2); ctx.arc(9.5, -14 + bob, 2.7, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillRect(2, -16 + bob, 3.2, 4.2); ctx.fillRect(8, -16 + bob, 3.2, 4.2);
        }

        const hw = profile.headwear;
        if (hw === 'kabuto') {
            ctx.fillStyle = profile.robe;
            ctx.beginPath(); ctx.moveTo(-15, -21 + bob); ctx.lineTo(0, -31 + bob); ctx.lineTo(15, -21 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#f0b840'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(0, -28 + bob); ctx.lineTo(-9, -37 + bob); ctx.moveTo(0, -28 + bob); ctx.lineTo(9, -37 + bob); ctx.stroke();
        } else if (hw === 'kasa') {
            ctx.fillStyle = '#d4b475';
            ctx.beginPath(); ctx.moveTo(-22, -20 + bob); ctx.lineTo(0, -33 + bob); ctx.lineTo(22, -20 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (hw === 'crane') {
            ctx.fillStyle = '#fdf8ee';
            ctx.beginPath(); ctx.moveTo(-10, -22 + bob); ctx.lineTo(0, -36 + bob); ctx.lineTo(12, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(6, -28 + bob); ctx.lineTo(17, -33 + bob); ctx.lineTo(9, -24 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (hw === 'fox') {
            ctx.fillStyle = '#fdf8ee';
            ctx.beginPath(); ctx.moveTo(-10, -22 + bob); ctx.lineTo(-7, -35 + bob); ctx.lineTo(-1, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(1, -22 + bob); ctx.lineTo(7, -35 + bob); ctx.lineTo(10, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (hw === 'crown') {
            ctx.fillStyle = '#f0b840';
            ctx.beginPath(); ctx.moveTo(-11, -22 + bob); ctx.lineTo(-11, -32 + bob); ctx.lineTo(-5, -26 + bob); ctx.lineTo(0, -34 + bob); ctx.lineTo(5, -26 + bob); ctx.lineTo(11, -32 + bob); ctx.lineTo(11, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (hw === 'dragon') {
            ctx.fillStyle = '#2e6f40';
            ctx.beginPath(); ctx.moveTo(-13, -21 + bob); ctx.lineTo(-4, -34 + bob); ctx.lineTo(8, -32 + bob); ctx.lineTo(15, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#f0b840'; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(-6, -32 + bob); ctx.lineTo(-13, -40 + bob); ctx.moveTo(2, -32 + bob); ctx.lineTo(-3, -40 + bob); ctx.stroke();
        } else if (hw === 'oni') {
            ctx.fillStyle = '#b8332a';
            ctx.beginPath(); ctx.moveTo(-12, -22 + bob); ctx.lineTo(0, -30 + bob); ctx.lineTo(12, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fdf8ee';
            ctx.beginPath(); ctx.moveTo(-8, -26 + bob); ctx.lineTo(-11, -37 + bob); ctx.lineTo(-3, -27 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(8, -26 + bob); ctx.lineTo(11, -37 + bob); ctx.lineTo(3, -27 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    let previewRaf = null;
    function renderPreviews() {
        if (modal.classList.contains('hidden') || document.getElementById('duel-setup-view').classList.contains('hidden')) {
            previewRaf = null; return;
        }
        const t = performance.now() * 0.005;
        ['1', '2'].forEach((n, idx) => {
            const c = document.getElementById(`duel-preview-${n}`);
            if (!c) return;
            const cx = c.getContext('2d');
            cx.clearRect(0, 0, c.width, c.height);
            cx.save();
            cx.translate(c.width / 2, c.height / 2 + 12);
            cx.scale(1.45, 1.45);
            drawSamurai(cx, -15, -21, 30, 42, idx === 0 ? 1 : -1, duelConfig[`p${n}`], t + idx, 0, false, false);
            cx.restore();
        });
        previewRaf = requestAnimationFrame(renderPreviews);
    }

    // --- Arena Simulation (1280x720 Logical Full-Screen World) ---
    const W = 1280, H = 720;
    const ARENAS = {
        crimson_dojo: {
            bgTop: '#f5ecd9', bgBot: '#e0cca8', accent: '#b8332a', hazard: 'ink_drops',
            platforms: [
                { x: 90, y: 610, w: 1100, h: 36 },
                { x: 220, y: 465, w: 260, h: 20 },
                { x: 800, y: 465, w: 260, h: 20 },
                { x: 500, y: 330, w: 280, h: 20 }
            ]
        },
        floating_pagodas: {
            bgTop: '#e8eef5', bgBot: '#c6d6e6', accent: '#24527a', hazard: 'updraft',
            platforms: [
                { x: 110, y: 580, w: 320, h: 24 },
                { x: 850, y: 580, w: 320, h: 24 },
                { x: 470, y: 470, w: 340, h: 22 },
                { x: 220, y: 335, w: 220, h: 18 },
                { x: 840, y: 335, w: 220, h: 18 },
                { x: 530, y: 220, w: 220, h: 18 }
            ]
        },
        bamboo_bridge: {
            bgTop: '#edf3e6', bgBot: '#cde0be', accent: '#2e6f40', hazard: 'wind_gust',
            platforms: [
                { x: 80, y: 575, w: 250, h: 26 },
                { x: 390, y: 545, w: 500, h: 20 },
                { x: 950, y: 575, w: 250, h: 26 },
                { x: 310, y: 390, w: 210, h: 18 },
                { x: 760, y: 390, w: 210, h: 18 }
            ]
        }
    };

    const keysDown = new Set();
    window.addEventListener('keydown', e => {
        if (!modal.classList.contains('hidden')) {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
            keysDown.add(e.code);
        }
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

    let duelRunning = false, duelState = null, duelParticles = [], duelHazards = [], hazardTimer = 0, duelBanner = '', duelBannerTimer = 0;

    function spawnDuelParticles(x, y, color, count, trailStyle) {
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.4 + Math.random() * 4.4;
            let c = color;
            if (trailStyle === 'sakura') c = i % 2 === 0 ? '#f4a6b8' : '#ffdbe4';
            else if (trailStyle === 'ink') c = i % 2 === 0 ? '#1f1914' : '#4a4038';
            else if (trailStyle === 'gold') c = i % 2 === 0 ? '#f0b840' : '#fff1a8';
            else if (trailStyle === 'spark') c = i % 2 === 0 ? '#5ce1e6' : '#f0b840';
            duelParticles.push({
                x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.2,
                size: 3 + Math.random() * 4, color: c, life: 22 + Math.random() * 16, maxLife: 38, style: trailStyle || 'default'
            });
        }
    }

    function createFighter(idx, x, y, facing) {
        return { idx, x, y, w: 30, h: 42, vx: 0, vy: 0, facing, grounded: false, jumps: 0, hp: 3, wins: 0, invuln: 0, dashTimer: 0, dashCd: 0, slamming: false, anim: 0 };
    }

    function getActiveProfiles() {
        if (duelConfig.mode === 'online') {
            if (netRole === 'guest') {
                const hostProf = (netState && netState.p1) || remoteProfile || DEFAULT_PROFILES.p1;
                return { p1: hostProf, p2: duelConfig.p1 };
            }
            return { p1: duelConfig.p1, p2: remoteProfile || DEFAULT_PROFILES.p2 };
        }
        return { p1: duelConfig.p1, p2: duelConfig.p2 };
    }

    function resetRound() {
        const f1 = duelState.fighters[0], f2 = duelState.fighters[1];
        f1.x = 240; f1.y = 480; f1.vx = 0; f1.vy = 0; f1.facing = 1; f1.hp = 3; f1.invuln = 45; f1.dashTimer = 0; f1.slamming = false;
        f2.x = 1010; f2.y = 480; f2.vx = 0; f2.vy = 0; f2.facing = -1; f2.hp = 3; f2.invuln = 45; f2.dashTimer = 0; f2.slamming = false;
        duelHazards = [];
        hazardTimer = 60;
        const t = dt();
        duelBanner = waitingLabel || `${t.roundWord} ${duelState.round} — ${t.fightWord}`;
        duelBannerTimer = waitingLabel ? 160 : 95;
        updateDuelHud();
    }

    function updateDuelHud() {
        if (!duelState) return;
        const t = dt();
        const profs = getActiveProfiles();
        const f1 = duelState.fighters[0], f2 = duelState.fighters[1];
        document.getElementById('duel-hud-p1-name').textContent = profs.p1.name;
        document.getElementById('duel-hud-p2-name').textContent = waitingLabel ? 'Waiting...' : (duelConfig.mode === 'bot' ? `${profs.p2.name} (AI)` : profs.p2.name);
        document.getElementById('duel-hud-p1-hp').textContent = '♥'.repeat(Math.max(0, f1.hp)) + '♡'.repeat(Math.max(0, 3 - f1.hp));
        document.getElementById('duel-hud-p2-hp').textContent = '♥'.repeat(Math.max(0, f2.hp)) + '♡'.repeat(Math.max(0, 3 - f2.hp));
        document.getElementById('duel-hud-p1-wins').textContent = '★'.repeat(f1.wins) + '☆'.repeat(Math.max(0, 3 - f1.wins));
        document.getElementById('duel-hud-p2-wins').textContent = '★'.repeat(f2.wins) + '☆'.repeat(Math.max(0, 3 - f2.wins));
        document.getElementById('duel-round-label').textContent = waitingLabel || `${t.roundWord} ${duelState.round}`;
        document.getElementById('duel-ping-label').textContent = (duelConfig.mode === 'online' && pingMs) ? `${activeTransport === 'relay' ? '🛡️ Relay' : '⚡ P2P'} ${pingMs}ms` : '';
    }

    function readLocalSoloInput() {
        return {
            left: keysDown.has('KeyA') || keysDown.has('ArrowLeft'),
            right: keysDown.has('KeyD') || keysDown.has('ArrowRight'),
            jump: keysDown.has('KeyW') || keysDown.has('ArrowUp') || keysDown.has('Space'),
            slam: keysDown.has('KeyS') || keysDown.has('ArrowDown'),
            dash: keysDown.has('KeyE') || keysDown.has('KeyQ') || keysDown.has('ShiftLeft') || keysDown.has('ShiftRight')
        };
    }

    function getBotInput(bot, target) {
        const dx = target.x - bot.x, dy = target.y - bot.y;
        return {
            left: dx < -38 || bot.x > W - 130,
            right: dx > 38 || bot.x < 130,
            jump: (dy < -55 && bot.grounded) || (bot.y > 600),
            slam: Math.abs(dx) < 55 && dy > 70 && !bot.grounded,
            dash: Math.abs(dx) < 165 && Math.abs(dy) < 42 && bot.dashCd <= 0 && Math.random() < 0.08
        };
    }

    function damageFighter(victim, attacker, knockDir) {
        if (waitingLabel || victim.invuln > 0 || duelState.matchOver) return;
        victim.hp -= 1;
        victim.invuln = 55;
        victim.vx = knockDir * 10.5;
        victim.vy = -7.5;
        victim.slamming = false;
        sfx('hurt');
        spawnDuelParticles(victim.x + 15, victim.y + 20, '#b8332a', 18);
        updateDuelHud();

        if (victim.hp <= 0) {
            attacker.wins += 1;
            sfx('shrine');
            const t = dt();
            const profs = getActiveProfiles();
            const winnerName = attacker.idx === 0 ? profs.p1.name : profs.p2.name;
            updateDuelHud();
            if (attacker.wins >= 3) {
                duelState.matchOver = true;
                duelBanner = `🏆 ${winnerName} ${t.matchWin}`;
                duelBannerTimer = 999999;
            } else {
                duelBanner = `${winnerName} ${t.roundWin}`;
                duelBannerTimer = 90;
                duelState.round += 1;
                setTimeout(() => { if (duelRunning && !duelState.matchOver) resetRound(); }, 1350);
            }
        }
    }

    function stepSimulation() {
        const arena = ARENAS[duelConfig.arena] || ARENAS.crimson_dojo;
        const f1 = duelState.fighters[0], f2 = duelState.fighters[1];
        const profs = getActiveProfiles();

        let in1, in2;
        if (duelConfig.mode === 'online') {
            if (netRole === 'guest') {
                in1 = remoteInput;
                in2 = readLocalSoloInput();
            } else {
                in1 = readLocalSoloInput();
                in2 = remoteInput;
            }
        } else if (duelConfig.mode === 'bot') {
            in1 = readLocalSoloInput();
            in2 = getBotInput(f2, f1);
        } else {
            in1 = { left: keysDown.has('KeyA'), right: keysDown.has('KeyD'), jump: keysDown.has('KeyW'), slam: keysDown.has('KeyS'), dash: keysDown.has('KeyE') || keysDown.has('KeyQ') };
            in2 = { left: keysDown.has('ArrowLeft'), right: keysDown.has('ArrowRight'), jump: keysDown.has('ArrowUp'), slam: keysDown.has('ArrowDown'), dash: keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || keysDown.has('Slash') };
        }

        if (arena.hazard === 'ink_drops') {
            hazardTimer--;
            if (hazardTimer <= 0) {
                hazardTimer = 70 + Math.floor(Math.random() * 55);
                duelHazards.push({ type: 'ink', x: 140 + Math.random() * (W - 280), y: 20, vy: 5.5, r: 12 });
            }
            for (let i = duelHazards.length - 1; i >= 0; i--) {
                const hz = duelHazards[i];
                hz.y += hz.vy;
                [f1, f2].forEach(f => {
                    if (Math.hypot((f.x + 15) - hz.x, (f.y + 20) - hz.y) < hz.r + 16) {
                        damageFighter(f, f === f1 ? f2 : f1, f.x + 15 < hz.x ? -1 : 1);
                        hz.y = H + 100;
                    }
                });
                if (hz.y > H) { spawnDuelParticles(hz.x, H - 40, '#1f1914', 6, 'ink'); duelHazards.splice(i, 1); }
            }
        } else if (arena.hazard === 'wind_gust') {
            hazardTimer += 0.03;
        }

        const simList = waitingLabel ? [f1] : (duelConfig.mode === 'online' ? (netRole === 'guest' ? [f2] : [f1]) : [f1, f2]);
        simList.forEach(f => {
            const idx = f.idx;
            const inp = idx === 0 ? in1 : in2;
            const prof = idx === 0 ? profs.p1 : profs.p2;
            if (f.invuln > 0) f.invuln--;
            if (f.dashCd > 0) f.dashCd--;

            if (f.dashTimer > 0) {
                f.dashTimer--;
                f.vx = f.facing * 15;
                f.vy = 0;
                if (f.dashTimer % 2 === 0) spawnDuelParticles(f.x + 15, f.y + 21, prof.scarf, 3, prof.trail);
            } else {
                const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
                if (move !== 0) { f.facing = move; f.anim += 0.25; }
                f.vx += (move * 5.8 - f.vx) * 0.26;
                if (arena.hazard === 'wind_gust') f.vx += Math.sin(hazardTimer) * 0.35;

                if (inp.jump && !f._prevJump && (f.grounded || f.jumps < 2)) {
                    f.vy = -12.6; f.grounded = false; f.jumps++; sfx('jump');
                    spawnDuelParticles(f.x + 15, f.y + f.h, '#fdf8ee', 6);
                }
                if (inp.slam && !f.grounded && !f.slamming) { f.slamming = true; f.vy = 17.5; sfx('slam'); }
                if (inp.dash && f.dashCd <= 0) {
                    f.dashTimer = 11; f.dashCd = 42; f.slamming = false; sfx('dash');
                    spawnDuelParticles(f.x + 15, f.y + 21, prof.scarf, 12, prof.trail);
                }
                f.vy = Math.min(19, f.vy + 0.62);
                if (arena.hazard === 'updraft' && Math.abs((f.x + 15) - W / 2) < 95 && f.y > 160) f.vy -= 1.05;
            }
            f._prevJump = inp.jump;

            const prevBottom = f.y + f.h;
            f.x += f.vx; f.y += f.vy; f.grounded = false;

            for (const p of arena.platforms) {
                if (f.vy >= 0 && prevBottom <= p.y + 14 && f.y + f.h >= p.y && f.x + f.w > p.x && f.x < p.x + p.w) {
                    f.y = p.y - f.h;
                    if (f.slamming) {
                        f.slamming = false; sfx('slam');
                        spawnDuelParticles(f.x + 15, p.y, '#d49b35', 14);
                        const other = idx === 0 ? f2 : f1;
                        if (Math.abs((other.x + 15) - (f.x + 15)) < 115 && Math.abs(other.y - f.y) < 55) {
                            if (duelConfig.mode === 'online' && netRole === 'guest') {
                                if (conn && conn.open) conn.send({ type: 'guest_hit', dir: other.x >= f.x ? 1 : -1 });
                            } else {
                                damageFighter(other, f, other.x >= f.x ? 1 : -1);
                            }
                        }
                    }
                    f.vy = 0; f.grounded = true; f.jumps = 0;
                }
            }

            if (f.y > H + 60) {
                if (duelConfig.mode === 'online' && netRole === 'guest') {
                    if (conn && conn.open) conn.send({ type: 'guest_fall' });
                    f.x = 970; f.y = 220; f.vx = 0; f.vy = 0;
                } else {
                    damageFighter(f, idx === 0 ? f2 : f1, f.x < W / 2 ? 1 : -1);
                    if (f.hp > 0) { f.x = idx === 0 ? 280 : 970; f.y = 220; f.vx = 0; f.vy = 0; }
                }
            }
            f.x = Math.max(20, Math.min(W - f.w - 20, f.x));
        });

        // Smooth 60fps velocity-predicted interpolation for the remote fighter in online mode
        if (duelConfig.mode === 'online' && !waitingLabel) {
            const remoteF = netRole === 'guest' ? f1 : f2;
            if (typeof remoteF._tx === 'number') {
                remoteF._tx = Math.max(20, Math.min(W - remoteF.w - 20, remoteF._tx + (remoteF._vx || 0) * 0.75));
                remoteF._ty += (remoteF._vy || 0) * 0.45;
                const dist = Math.hypot(remoteF._tx - remoteF.x, remoteF._ty - remoteF.y);
                if (dist > 210) { remoteF.x = remoteF._tx; remoteF.y = remoteF._ty; }
                else { remoteF.x += (remoteF._tx - remoteF.x) * 0.55; remoteF.y += (remoteF._ty - remoteF.y) * 0.55; }
                if (Math.abs(remoteF._tx - remoteF.x) > 1.0 || Math.abs(remoteF._vx || 0) > 0.6) remoteF.anim += 0.25;
            }
        }

        const overlapX = Math.abs((f1.x + 15) - (f2.x + 15)) < 38;
        const overlapY = Math.abs((f1.y + 21) - (f2.y + 21)) < 42;
        if (overlapX && overlapY) {
            if (duelConfig.mode === 'online' && netRole === 'guest') {
                // Guest confirms its own dash/slam hits on f1 immediately and notifies Host
                if (!duelState.matchOver && f1.invuln <= 0) {
                    if (f2.dashTimer > 0 && f1.dashTimer <= 0) {
                        f1.invuln = 55; sfx('hurt');
                        spawnDuelParticles(f1.x + 15, f1.y + 20, '#b8332a', 18);
                        if (conn && conn.open) conn.send({ type: 'guest_hit', dir: f2.facing });
                    } else if (f2.slamming && f2.y < f1.y) {
                        f1.invuln = 55; sfx('hurt');
                        spawnDuelParticles(f1.x + 15, f1.y + 20, '#b8332a', 18);
                        if (conn && conn.open) conn.send({ type: 'guest_hit', dir: f2.x < f1.x ? 1 : -1 });
                    }
                }
            } else if (duelConfig.mode === 'online' && netRole === 'host') {
                // Host confirms its own dash/slam hits on f2 (Guest confirms f2's hits)
                if (f1.dashTimer > 0 && f2.dashTimer <= 0) damageFighter(f2, f1, f1.facing);
                else if (f1.slamming && f1.y < f2.y) damageFighter(f2, f1, f1.x < f2.x ? 1 : -1);
            } else {
                if (f1.dashTimer > 0 && f2.dashTimer <= 0) damageFighter(f2, f1, f1.facing);
                else if (f2.dashTimer > 0 && f1.dashTimer <= 0) damageFighter(f1, f2, f2.facing);
                else if (f1.slamming && f1.y < f2.y) damageFighter(f2, f1, f1.x < f2.x ? 1 : -1);
                else if (f2.slamming && f2.y < f1.y) damageFighter(f1, f2, f2.x < f1.x ? 1 : -1);
            }
        }
    }

    function renderDuelFrame() {
        const c = document.getElementById('duel-canvas');
        if (!c) return;
        const cx = c.getContext('2d');
        const arena = ARENAS[duelConfig.arena] || ARENAS.crimson_dojo;
        const profs = getActiveProfiles();
        const f1 = duelState.fighters[0], f2 = duelState.fighters[1];

        const grad = cx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, arena.bgTop); grad.addColorStop(1, arena.bgBot);
        cx.fillStyle = grad; cx.fillRect(0, 0, W, H);

        cx.fillStyle = arena.accent; cx.globalAlpha = 0.14;
        cx.beginPath(); cx.arc(W / 2, H * 0.42, 165, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;

        if (arena.hazard === 'updraft') {
            cx.fillStyle = 'rgba(92, 225, 230, 0.14)';
            cx.fillRect(W / 2 - 90, 140, 180, H - 140);
        }

        for (const p of arena.platforms) {
            cx.fillStyle = '#fdf8ee'; cx.fillRect(p.x, p.y, p.w, p.h);
            cx.fillStyle = arena.accent; cx.fillRect(p.x, p.y, p.w, 6);
            cx.strokeStyle = '#1f1914'; cx.lineWidth = 2.5; cx.strokeRect(p.x, p.y, p.w, p.h);
        }

        for (const hz of duelHazards) {
            cx.fillStyle = '#1f1914';
            cx.beginPath(); cx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); cx.fill();
        }

        drawSamurai(cx, f1.x, f1.y, f1.w, f1.h, f1.facing, profs.p1, f1.anim, f1.invuln, f1.slamming, f1.dashTimer > 0);
        if (!waitingLabel) drawSamurai(cx, f2.x, f2.y, f2.w, f2.h, f2.facing, profs.p2, f2.anim, f2.invuln, f2.slamming, f2.dashTimer > 0);

        for (let i = duelParticles.length - 1; i >= 0; i--) {
            const pt = duelParticles[i];
            pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life--;
            if (pt.life <= 0) { duelParticles.splice(i, 1); continue; }
            cx.globalAlpha = pt.life / pt.maxLife;
            cx.fillStyle = pt.color;
            cx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }
        cx.globalAlpha = 1;

        if (duelBannerTimer > 0 && duelBanner) {
            duelBannerTimer--;
            cx.fillStyle = 'rgba(31, 25, 20, 0.86)';
            cx.fillRect(W / 2 - 280, H / 2 - 38, 560, 76);
            cx.strokeStyle = '#f0b840'; cx.lineWidth = 3;
            cx.strokeRect(W / 2 - 280, H / 2 - 38, 560, 76);
            cx.fillStyle = '#fffaf0'; cx.font = 'bold 28px sans-serif'; cx.textAlign = 'center';
            cx.fillText(duelBanner, W / 2, H / 2 + 10);
        }
    }

    let lastNetSend = 0, lastGuestHp = 3;
    function duelLoop(now = performance.now()) {
        if (!duelRunning) return;
        stepSimulation();
        if (duelConfig.mode === 'online') {
            const f0 = duelState.fighters[0], f1 = duelState.fighters[1];
            if (netRole === 'guest') {
                if (netState) {
                    f0._tx = netState.f0.x; f0._ty = netState.f0.y;
                    f0._vx = netState.f0.vx || 0; f0._vy = netState.f0.vy || 0;
                    f0.facing = netState.f0.facing; f0.hp = netState.f0.hp; f0.wins = netState.f0.wins;
                    f0.dashTimer = netState.f0.dashTimer; f0.slamming = netState.f0.slamming; f0.invuln = netState.f0.invuln;
                    // Apply authoritative HP/wins/knockback from host to f1 without rubber-banding normal movement
                    if (netState.f1.hp < lastGuestHp) {
                        f1.x = netState.f1.x; f1.y = netState.f1.y;
                        f1.vx = netState.f1.vx; f1.vy = netState.f1.vy;
                        f1.invuln = 48;
                        sfx('hurt');
                    } else if (netState.round !== duelState.round) {
                        f1.x = netState.f1.x; f1.y = netState.f1.y; f1.vx = 0; f1.vy = 0;
                        f1.invuln = 45;
                    }
                    lastGuestHp = netState.f1.hp;
                    f1.hp = netState.f1.hp; f1.wins = netState.f1.wins;
                    duelState.round = netState.round;
                    duelState.matchOver = netState.matchOver;
                    if (netState.banner && netState.banner !== duelBanner) {
                        duelBanner = netState.banner;
                        duelBannerTimer = netState.bannerTimer || 90;
                    }
                    updateDuelHud();
                }
                if (conn && conn.open && now - lastNetSend >= 16) {
                    lastNetSend = now;
                    conn.send({
                        type: 'guest_pose',
                        pose: { x: Math.round(f1.x), y: Math.round(f1.y), vx: +f1.vx.toFixed(1), vy: +f1.vy.toFixed(1), facing: f1.facing, dashTimer: f1.dashTimer, slamming: f1.slamming }
                    });
                }
            } else if (netRole === 'host' && conn && conn.open && now - lastNetSend >= 16) {
                lastNetSend = now;
                const profs = getActiveProfiles();
                conn.send({
                    type: 'state',
                    state: {
                        p1: profs.p1,
                        p2: profs.p2,
                        f0: { x: Math.round(f0.x), y: Math.round(f0.y), vx: +f0.vx.toFixed(1), vy: +f0.vy.toFixed(1), facing: f0.facing, hp: f0.hp, wins: f0.wins, dashTimer: f0.dashTimer, slamming: f0.slamming, invuln: f0.invuln },
                        f1: { x: Math.round(f1.x), y: Math.round(f1.y), vx: +f1.vx.toFixed(1), vy: +f1.vy.toFixed(1), hp: f1.hp, wins: f1.wins, invuln: f1.invuln },
                        round: duelState.round,
                        matchOver: duelState.matchOver,
                        banner: duelBanner,
                        bannerTimer: duelBannerTimer
                    }
                });
            }
        }
        renderDuelFrame();
        requestAnimationFrame(duelLoop);
    }

    function startMatch() {
        duelParticles = [];
        duelState = {
            round: 1,
            matchOver: false,
            fighters: [createFighter(0, 240, 480, 1), createFighter(1, 1010, 480, -1)]
        };
        resetRound();
        if (!duelRunning) {
            duelRunning = true;
            requestAnimationFrame(duelLoop);
        }
    }

    function launchArenaView() {
        sfx('shrine');
        document.getElementById('duel-setup-view').classList.add('hidden');
        document.getElementById('duel-arena-view').classList.remove('hidden');
        startMatch();
    }

    function openDuelModal() {
        sfx('fold');
        applyDuelTranslations();
        bindSetupControls();
        document.getElementById('duel-arena-view').classList.add('hidden');
        document.getElementById('duel-setup-view').classList.remove('hidden');
        duelRunning = false;
        modal.classList.remove('hidden');
        if (!previewRaf) renderPreviews();
    }

    function closeDuelModal() {
        sfx('fold');
        duelRunning = false;
        cleanupNet();
        modal.classList.add('hidden');
    }

    document.getElementById('btn-close-duel').onclick = closeDuelModal;
    document.getElementById('btn-exit-arena-live').onclick = closeDuelModal;
    document.getElementById('btn-start-duel').onclick = launchArenaView;
    document.getElementById('btn-duel-rematch').onclick = () => {
        sfx('shrine');
        if (duelConfig.mode === 'online' && netRole === 'guest') {
            if (conn && conn.open) conn.send({ type: 'rematch' });
        } else {
            startMatch();
        }
    };
    document.getElementById('btn-duel-customize').onclick = () => {
        sfx('fold');
duelRunning = false;
cleanupNet();
document.getElementById('duel-arena-view').classList.add('hidden');
document.getElementById('duel-setup-view').classList.remove('hidden');
if (!previewRaf) renderPreviews();
};
document.getElementById('btn-duel-quickmatch').onclick = () => { sfx('fold'); startGlobalQuickMatch(); };
document.getElementById('btn-duel-create-room').onclick = () => { sfx('fold'); createPrivateRoom(); };
document.getElementById('btn-duel-join-room').onclick = () => { sfx('fold'); joinPrivateRoom(); };
const launchBtn = document.getElementById('btn-duel');
if (launchBtn) launchBtn.onclick = openDuelModal;
document.querySelectorAll('.lang-btn').forEach(btn => {
btn.addEventListener('click', () => setTimeout(applyDuelTranslations, 10));
});
applyDuelTranslations();
if (new URLSearchParams(window.location.search).get('mode') === 'duel') setTimeout(openDuelModal, 80);
})();
