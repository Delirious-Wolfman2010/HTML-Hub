function draw() {
    const w = canvas.width, h = canvas.height;
    const viewScale = (typeof getViewScale === 'function') ? getViewScale() : 1;
    const viewW = w / viewScale, viewH = h / viewScale;
    const inCelestial = player.x >= 10880;
    const inDepths = !inCelestial && ((player.x >= 4450 && player.x < 6350) || player.y > 540);
    const inCitadel = !inCelestial && player.x >= 8350;

    const SKY_THEMES = {
        day: {
            top: [244, 237, 224], bot: [230, 218, 196], sun: [184, 78, 68, 0.55],
            p1: [192, 180, 160, 0.32], p2: [170, 158, 138, 0.38], p3: [148, 134, 116, 0.42], p4: [126, 112, 94, 0.40]
        },
        dep: {
            top: [34, 38, 48], bot: [56, 63, 76], sun: [252, 254, 255, 0.96],
            p1: [76, 82, 94, 0.34], p2: [62, 68, 78, 0.48], p3: [50, 55, 64, 0.62], p4: [38, 42, 50, 0.76]
        },
        cit: {
            top: [69, 44, 48], bot: [105, 70, 75], sun: [240, 185, 110, 0.58],
            p1: [95, 62, 66, 0.32], p2: [80, 50, 54, 0.46], p3: [66, 40, 44, 0.60], p4: [52, 30, 34, 0.74]
        },
        cel: {
            top: [251, 245, 232], bot: [239, 224, 194], sun: [245, 176, 65, 0.72],
            p1: [192, 180, 160, 0.32], p2: [170, 158, 138, 0.38], p3: [148, 134, 116, 0.42], p4: [126, 112, 94, 0.40]
        }
    };
    const themeKey = inCelestial ? 'cel' : inCitadel ? 'cit' : inDepths ? 'dep' : 'day';
    const targetTheme = SKY_THEMES[themeKey];
    if (!draw._skyCur) {
        draw._skyCur = JSON.parse(JSON.stringify(targetTheme));
    } else {
        const rate = 0.045;
        for (const k of ['top', 'bot', 'sun', 'p1', 'p2', 'p3', 'p4']) {
            for (let i = 0; i < targetTheme[k].length; i++) {
                draw._skyCur[k][i] += (targetTheme[k][i] - draw._skyCur[k][i]) * rate;
            }
        }
    }
    const scCur = draw._skyCur;
    const toRgb = a => `rgb(${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])})`;
    const toRgba = a => `rgba(${Math.round(a[0])},${Math.round(a[1])},${Math.round(a[2])},${a[3].toFixed(3)})`;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, toRgb(scCur.top));
    skyGrad.addColorStop(1, toRgb(scCur.bot));
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, w, h);

    const sunX = w * 0.72 - camera.x * 0.02, sunY = h * 0.23 - camera.y * 0.015;
    if (inDepths) {
        const moonHalo = ctx.createRadialGradient(sunX, sunY, 56, sunX, sunY, 175);
        moonHalo.addColorStop(0, "rgba(240, 248, 255, 0.34)");
        moonHalo.addColorStop(0.5, "rgba(210, 230, 255, 0.12)");
        moonHalo.addColorStop(1, "rgba(210, 230, 255, 0)");
        ctx.fillStyle = moonHalo;
        ctx.beginPath(); ctx.arc(sunX, sunY, 175, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = toRgba(scCur.sun);
    ctx.beginPath(); ctx.arc(sunX, sunY, 76, 0, Math.PI * 2); ctx.fill();

    drawParallaxPeaks(0.04, h * 0.62, 260, toRgba(scCur.p1), 1.1, 290);
    drawParallaxPeaks(0.10, h * 0.71, 185, toRgba(scCur.p2), 2.7, 210);
    drawParallaxPeaks(0.18, h * 0.80, 145, toRgba(scCur.p3), 4.3, 155);
    drawParallaxPeaks(0.28, h * 0.89, 95, toRgba(scCur.p4), 6.9, 115);

    ctx.save(); let sx = 0, sy = 0;
    if (typeof shakeTimer !== 'undefined' && shakeTimer > 0) { const mag = (typeof shakeIntensity !== 'undefined' ? shakeIntensity : 9); shakeTimer--; sx = (Math.random() - 0.5) * mag; sy = (Math.random() - 0.5) * mag; }
    ctx.scale(viewScale, viewScale);
    ctx.translate(-camera.x + sx, -camera.y + sy);
    const time = Date.now() * 0.004;

    const viewL = camera.x - 180, viewR = camera.x + viewW + 180;
    for (const u of updrafts) {
        if (u.x + u.w < viewL || u.x > viewR) continue;
        ctx.strokeStyle = 'rgba(43, 138, 120, 0.35)'; ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
            const wx = u.x + 22 + i * 28, offset = ((time * 120 + i * 90) % u.h);
            ctx.beginPath(); ctx.moveTo(wx + Math.sin(time + i) * 8, u.y + u.h - offset);
            ctx.lineTo(wx - Math.sin(time + i) * 8, u.y + u.h - offset - 45); ctx.stroke();
        }
    }

    // Crimson Citadel Grand Origami Tenshu Castle (moves 1:1 with the Citadel platform at x=9920..10840, base y=-210)
    if (9750 <= viewR && 10980 >= viewL) {
        ctx.save();
        const kx = 10380, by = -210;
        ctx.lineJoin = 'round';

        // Sloped stone foundation (Ishigaki) anchored behind the platform
        ctx.fillStyle = '#241415'; ctx.strokeStyle = '#140809'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(kx - 230, by); ctx.lineTo(kx - 195, by - 56);
        ctx.lineTo(kx + 195, by - 56); ctx.lineTo(kx + 230, by);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(212,155,53,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(kx - 212, by - 28); ctx.lineTo(kx + 212, by - 28); ctx.stroke();

        // Helper for each tiered keep story + upturned crimson/gold pagoda roof
        const drawCastleTier = (ty, wallW, wallH, roofW, roofH, windows) => {
            // Crimson & aged-parchment timber wall
            ctx.fillStyle = '#4a1516'; ctx.strokeStyle = '#1a0708'; ctx.lineWidth = 2.4;
            ctx.fillRect(kx - wallW / 2, ty - wallH, wallW, wallH);
            ctx.strokeRect(kx - wallW / 2, ty - wallH, wallW, wallH);

            // Parchment plaster panel & vertical timber beams
            ctx.fillStyle = 'rgba(253, 248, 238, 0.14)';
            ctx.fillRect(kx - wallW / 2 + 10, ty - wallH + 8, wallW - 20, wallH - 12);
            ctx.strokeStyle = '#240a0b'; ctx.lineWidth = 2;
            for (let bx = -wallW / 2 + 34; bx <= wallW / 2 - 34; bx += 34) {
                ctx.beginPath(); ctx.moveTo(kx + bx, ty - wallH); ctx.lineTo(kx + bx, ty); ctx.stroke();
            }

            // Warm glowing shoji lattice windows
            if (windows > 0) {
                const span = wallW - 44;
                for (let i = 0; i < windows; i++) {
                    const wx = windows === 1 ? kx : kx - span / 2 + (span / (windows - 1)) * i;
                    ctx.fillStyle = 'rgba(245, 176, 65, 0.55)';
                    ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 1.5;
                    ctx.fillRect(wx - 9, ty - wallH * 0.68, 18, 16);
                    ctx.strokeRect(wx - 9, ty - wallH * 0.68, 18, 16);
                }
            }

            // Sweeping upturned crimson origami roof with gold ridge trim
            const ry = ty - wallH;
            ctx.fillStyle = '#8f2422'; ctx.strokeStyle = '#1a0708'; ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(kx - roofW / 2, ry + 6);
            ctx.quadraticCurveTo(kx - wallW * 0.45, ry - roofH * 0.25, kx - wallW * 0.34, ry - roofH);
            ctx.lineTo(kx + wallW * 0.34, ry - roofH);
            ctx.quadraticCurveTo(kx + wallW * 0.45, ry - roofH * 0.25, kx + roofW / 2, ry + 6);
            ctx.quadraticCurveTo(kx, ry - 4, kx - roofW / 2, ry + 6);
            ctx.closePath(); ctx.fill(); ctx.stroke();

            // Gold eave & ridge trim
            ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(kx - roofW / 2 + 4, ry + 4);
            ctx.quadraticCurveTo(kx, ry - 5, kx + roofW / 2 - 4, ry + 4);
            ctx.stroke();
            ctx.fillStyle = '#d49b35';
            ctx.fillRect(kx - wallW * 0.35, ry - roofH - 3, wallW * 0.7, 5);
        };

        // 3 Castle Stories rising toward the golden moon
        drawCastleTier(by - 56, 310, 66, 390, 34, 5);
        drawCastleTier(by - 152, 224, 58, 294, 30, 3);
        drawCastleTier(by - 236, 144, 52, 206, 28, 2);

        // Twin golden Shachihoko finials on the top ridge
        const topY = by - 316;
        [-46, 46].forEach(dx => {
            const dir = dx < 0 ? -1 : 1;
            ctx.fillStyle = '#f5b041'; ctx.strokeStyle = '#1a0708'; ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(kx + dx, topY);
            ctx.lineTo(kx + dx + dir * 10, topY - 22);
            ctx.lineTo(kx + dx - dir * 4, topY - 14);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        });

        // Twin fluttering crimson war banners flanking the entrance
        const wave = Math.sin(time * 4.5) * 4;
        [-126, 126].forEach(bx => {
            ctx.fillStyle = '#b8332a'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(kx + bx - 11, by - 56);
            ctx.lineTo(kx + bx + 11, by - 56);
            ctx.lineTo(kx + bx + 11 + wave, by - 10);
            ctx.lineTo(kx + bx + wave, by - 2);
            ctx.lineTo(kx + bx - 11 + wave, by - 10);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        ctx.restore();
    }

    const unlockedCelestial = saveData.seals.length >= 20;
    for (let pi = 0; pi < platforms.length + movingPlatforms.length; pi++) {
        const p = pi < platforms.length ? platforms[pi] : movingPlatforms[pi - platforms.length];
        if (p.celestial && !unlockedCelestial) continue;
        if (p.x + p.w < viewL || p.x > viewR) continue;
        if (p.id && saveData.brokenFloors.includes(p.id)) continue;
        ctx.lineWidth = 2.5;
        if (p.style === 'parchment') {
            ctx.fillStyle = '#fdf8ee'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = p.celestial ? '#f5b041' : '#6b8e4e'; ctx.fillRect(p.x, p.y, p.w, 8);
            ctx.strokeStyle = '#3b3026'; ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.style === 'bamboo') {
            ctx.fillStyle = p.celestial ? '#f5b041' : '#c89d54'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#4a3519'; ctx.strokeRect(p.x, p.y, p.w, p.h);
            for (let bx = p.x + 40; bx < p.x + p.w - 20; bx += 65) {
                ctx.beginPath(); ctx.moveTo(bx, p.y); ctx.lineTo(bx, p.y + p.h); ctx.stroke();
            }
        } else if (p.style === 'inkstone') {
            ctx.fillStyle = '#2c2725'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#6e6259'; ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.style === 'crimson') {
            ctx.fillStyle = '#5c1916'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.fillStyle = '#d49b35'; ctx.fillRect(p.x, p.y, p.w, 6);
            ctx.strokeStyle = '#1f0807'; ctx.strokeRect(p.x, p.y, p.w, p.h);
        } else if (p.style === 'cracked') {
            ctx.fillStyle = '#4a3f3a'; ctx.fillRect(p.x, p.y, p.w, p.h);
            ctx.strokeStyle = '#b8332a'; ctx.strokeRect(p.x, p.y, p.w, p.h);
            ctx.beginPath(); ctx.moveTo(p.x + 25, p.y); ctx.lineTo(p.x + 55, p.y + 15);
            ctx.lineTo(p.x + 85, p.y + 6); ctx.lineTo(p.x + 125, p.y + p.h); ctx.stroke();
        }
    }

    for (const s of shrines) {
        if (s.id === 9 && !unlockedCelestial) continue;
        if (s.x < viewL || s.x > viewR) continue;
        const isLit = saveData.activeShrine === s.id;
        ctx.fillStyle = '#3b2b20'; ctx.fillRect(s.x - 4, s.y - 45, 8, 45); ctx.fillRect(s.x - 16, s.y - 6, 32, 6);
        ctx.save(); ctx.translate(s.x, s.y - 52 + Math.sin(time * 1.5 + s.id) * 3);
        if (isLit) { ctx.fillStyle = 'rgba(245, 176, 65, 0.26)'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = isLit ? '#f5b041' : '#8c7d70';
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 0); ctx.lineTo(0, 18); ctx.lineTo(-14, 0); ctx.closePath();
        ctx.fill(); ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }

    for (const sc of scrolls) {
        if (sc.x < viewL || sc.x > viewR) continue;
        if ((sc.id === 'glide' && saveData.canGlide) || (sc.id === 'slam' && saveData.canSlam) || (sc.id === 'dash' && saveData.canDash)) continue;
        const bobY = Math.sin(time * 2.4 + sc.x * 0.05) * 5;
        ctx.save();
        ctx.translate(sc.x, sc.y + bobY);

        // Soft elemental aura glow behind the scroll
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
        aura.addColorStop(0, sc.id === 'glide' ? 'rgba(43,138,120,0.34)' : sc.id === 'slam' ? 'rgba(184,51,42,0.34)' : 'rgba(212,155,53,0.36)');
        aura.addColorStop(1, 'rgba(255,250,240,0)');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();

        // Slight heroic tilt
        ctx.rotate(-0.14);
        ctx.lineJoin = 'round';

        // Backing silk brocade mat
        ctx.fillStyle = sc.color;
        ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(-18, -14, 36, 28, 3); ctx.fill(); ctx.stroke();

        // Inner cream washi parchment sheet with subtle fold shadow
        ctx.fillStyle = '#fffaf0';
        ctx.fillRect(-14, -11, 28, 22);
        ctx.fillStyle = '#efe3cc';
        ctx.fillRect(-14, 3, 28, 8);

        // Top & bottom wooden scroll rollers (jiku) with golden end-caps
        [-14, 14].forEach(ry => {
            ctx.fillStyle = '#3b2516'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.roundRect(-21, ry - 3, 42, 6, 2.5); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f5b041';
            ctx.fillRect(-23, ry - 2.5, 3.5, 5);
            ctx.fillRect(19.5, ry - 2.5, 3.5, 5);
        });

        // Custom Origami Ability Crest stamped in the center of the scroll
        ctx.fillStyle = sc.color; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.3;
        if (sc.id === 'glide') {
            // Folded Origami Paper Crane / Glider Wing emblem
            ctx.beginPath();
            ctx.moveTo(9, -2); ctx.lineTo(-8, -7); ctx.lineTo(-3, 0); ctx.lineTo(-8, 7);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (sc.id === 'slam') {
            // 4-Point Origami Shuriken Meteor emblem
            ctx.beginPath();
            ctx.moveTo(0, -8); ctx.lineTo(2.5, -2.5); ctx.lineTo(8, 0); ctx.lineTo(2.5, 2.5);
            ctx.lineTo(0, 8); ctx.lineTo(-2.5, 2.5); ctx.lineTo(-8, 0); ctx.lineTo(-2.5, -2.5);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
            // Swept Origami Gale-Dart Chevron emblem
            ctx.beginPath();
            ctx.moveTo(9, 0); ctx.lineTo(-6, -7); ctx.lineTo(-2, 0); ctx.lineTo(-6, 7);
            ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    for (const seal of goldSeals) {
        if (seal.x < viewL || seal.x > viewR) continue;
        if (seal.id === 20 && boss.hp > 0) continue;
        if (saveData.seals.includes(seal.id)) continue;
        ctx.save(); ctx.translate(seal.x, seal.y + Math.sin(time * 2 + seal.id) * 5);
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(time * 2.2 + seal.id))), 1);
        ctx.fillStyle = '#f5b041'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }

    // Secret 1: Far-Left Multi-Crease Origami Paper Sailboat (x = -640, y = 520)
    if (!window.isTutorialLevel && -800 <= viewR && -480 >= viewL) {
    ctx.save();
    const by = 520 + Math.sin(time * 2.2) * 4;
    ctx.lineJoin = 'round';

    // Gentle ink-wash water ripples beneath hull
    ctx.strokeStyle = 'rgba(43, 33, 24, 0.35)'; ctx.lineWidth = 2;
    const rip = Math.sin(time * 3) * 8;
    ctx.beginPath(); ctx.moveTo(-775 - rip, by + 38); ctx.lineTo(-505 + rip, by + 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-745 + rip, by + 45); ctx.lineTo(-535 - rip, by + 45); ctx.stroke();

    // Central mast
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-640, by + 2); ctx.lineTo(-640, by - 86); ctx.stroke();

    // Rear shaded origami jib sail
    ctx.fillStyle = '#e6d8be'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-643, by - 76); ctx.lineTo(-718, by - 6); ctx.lineTo(-643, by - 6); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Main crisp parchment origami sail
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.moveTo(-637, by - 82); ctx.lineTo(-552, by - 6); ctx.lineTo(-637, by - 6); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Fluttering crimson pennant flag at masthead
    const flagWave = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#b8332a';
    ctx.beginPath(); ctx.moveTo(-640, by - 86); ctx.lineTo(-610, by - 79 + flagWave); ctx.lineTo(-640, by - 71); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Two-tone folded origami boat hull with bow/stern peaks
    ctx.fillStyle = '#fffaf0'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-768, by - 4); ctx.lineTo(-640, by + 4); ctx.lineTo(-512, by - 4);
    ctx.lineTo(-552, by + 34); ctx.lineTo(-728, by + 34);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Lower hull origami crease shadow
    ctx.fillStyle = '#e6d8be';
    ctx.beginPath();
    ctx.moveTo(-640, by + 4); ctx.lineTo(-512, by - 4); ctx.lineTo(-552, by + 34); ctx.lineTo(-640, by + 34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    }

    // Secret 2: High Crimson Citadel Bonsai Pedestal (x = 9150, y = -820)
    if (9000 <= viewR && 9300 >= viewL) {
    ctx.save();
    ctx.fillStyle = '#2c2725'; ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2.2;
    ctx.fillRect(9030, -820, 240, 26); ctx.strokeRect(9030, -820, 240, 26);
    // Origami Bonsai Tree
    ctx.strokeStyle = '#5c3a21'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(9150, -820); ctx.quadraticCurveTo(9135, -855, 9160, -885); ctx.stroke();
    ctx.fillStyle = '#2b8a78'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 2;
    [[9160,-895,28],[9132,-872,22],[9182,-868,20]].forEach(([bx,by2,br]) => {
        ctx.beginPath(); ctx.moveTo(bx, by2 - br); ctx.lineTo(bx + br, by2 + br * 0.6); ctx.lineTo(bx - br, by2 + br * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    // Scroll Plaque with generous padding
    ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(9036, -858, 118, 28, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f1914'; ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('404: No Gravity', 9095, -840);
    ctx.restore();
    }

    if (unlockedCelestial && 11000 <= viewR && 13100 >= viewL) {
        const ix = 12050, hw = 1000, iy = -7800 + Math.sin(time * 1.4) * 6;
        ctx.save();
        // Wide floating folded origami paper island spanning the Celestial Realm
        ctx.fillStyle = '#fdf8ee'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(ix - hw, iy); ctx.lineTo(ix + hw, iy);
        ctx.lineTo(ix + hw - 180, iy + 48); ctx.lineTo(ix, iy + 96); ctx.lineTo(ix - hw + 180, iy + 48);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e6d8be';
        ctx.beginPath();
        ctx.moveTo(ix, iy); ctx.lineTo(ix + hw, iy); ctx.lineTo(ix + hw - 180, iy + 48); ctx.lineTo(ix, iy + 96);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f5b041';
        ctx.fillRect(ix - hw, iy, hw * 2, 8);
        ctx.strokeRect(ix - hw, iy, hw * 2, 8);

        // Angled sign post & tilted plaque reading "Stroyidah"
        ctx.translate(ix, iy);
        ctx.rotate(-0.14);
        ctx.fillStyle = '#5c3a21'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2.2;
        ctx.fillRect(-5, -58, 10, 58); ctx.strokeRect(-5, -58, 10, 58);
        ctx.rotate(0.06);
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-78, -94, 156, 44, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1f1914'; ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('Stroyidah', 0, -65);
        ctx.restore();
    }

    drawEnemiesAndBoss(time);
    for (const npc of npcs) if (npc.x >= viewL && npc.x <= viewR) drawOrigamiNPC(npc, time);
    if (unlockedCelestial && 11900 <= viewR && 12750 >= viewL) {
        const insideSecret = player.x >= 12018 && player.x <= 12700 && player.y >= -345 && player.y <= -170;
        ctx.save();
        if (insideSecret) {
            // Reveal the hidden Crimson Boss Rematch Chamber once player slips past the wall!
            ctx.fillStyle = '#241112';
            ctx.fillRect(12020, -335, 640, 155);
            ctx.strokeStyle = '#d49b35'; ctx.lineWidth = 2;
            ctx.strokeRect(12020, -335, 640, 155);

            // Crimson Shogun Rematch Altar at x=12520, y=-180
            const ax = 12520, ay = -180;
            const altarReady = boss.hp <= 0 && rematchCooldown <= 0;
            ctx.fillStyle = '#3b2b20'; ctx.fillRect(ax - 22, ay - 10, 44, 10);
            ctx.fillStyle = '#1f1914'; ctx.fillRect(ax - 6, ay - 52, 12, 42);
            ctx.save();
            ctx.translate(ax, ay - 62 + Math.sin(time * 2) * 3);
            if (altarReady) {
                ctx.fillStyle = 'rgba(184, 51, 42, 0.32)';
                ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = altarReady ? '#b8332a' : '#6e6259';
            ctx.strokeStyle = '#f5b041'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(16, 0); ctx.lineTo(0, 18); ctx.lineTo(-16, 0); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.restore();
        } else {
            // Cover the ENTIRE 680x420 block cleanly so zero internal floor/ceiling lines are visible!
            ctx.fillStyle = '#fdf8ee';
            ctx.fillRect(12020, -470, 680, 420);
            ctx.fillStyle = '#f5b041';
            ctx.fillRect(12020, -470, 680, 7);
            ctx.strokeStyle = '#3b3026'; ctx.lineWidth = 2.5;
            ctx.strokeRect(12020, -470, 680, 420);
        }
        ctx.restore();
    }

    if (typeof drawTutorialWorld === 'function') drawTutorialWorld(time);
    if (player.invuln === 0 || Math.floor(player.invuln / 4) % 2 === 0) drawPlayer(time);
    drawFlyingCranes();

    for (const pt of particles) {
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.rot); ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.moveTo(0, -pt.size); ctx.lineTo(pt.size, pt.size); ctx.lineTo(-pt.size, pt.size);
        ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    drawHudAndMinimap(w, h, inDepths, inCitadel);
    if (typeof drawTutorialAndActOverlays === "function") drawTutorialAndActOverlays(w, h);
}
