function drawPlayer(time) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(player.flipScale * player.squashX, player.squashY);

    if (player.dashTimer > 0) {
        // Translucent Origami Gale-Dart afterimages & wind-slice streaks
        for (let t = 3; t >= 1; t--) {
            ctx.save();
            ctx.translate(-t * 15, 0);
            ctx.globalAlpha = 0.14 * (4 - t);
            ctx.fillStyle = player.goldenRobe ? "#f5b041" : "#d49b35";
            ctx.beginPath();
            ctx.moveTo(28, 0); ctx.lineTo(-18, -14); ctx.lineTo(-10, 0); ctx.lineTo(-18, 14);
            ctx.closePath(); ctx.fill();
            ctx.restore();
        }
        // Horizontal Gale-Dash speed lines
        ctx.strokeStyle = "rgba(255, 250, 240, 0.85)"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, -16); ctx.lineTo(-46, -16);
        ctx.moveTo(-18, 0); ctx.lineTo(-56, 0);
        ctx.moveTo(-12, 16); ctx.lineTo(-46, 16);
        ctx.stroke();

        // Sleek folded Origami Wind-Falcon / Gale-Dart body
        ctx.lineJoin = "round";
        // Swept upper parchment wing
        ctx.fillStyle = player.goldenRobe ? "#f9d976" : "#fffaf0";
        ctx.strokeStyle = "#1f1914"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(30, 0); ctx.lineTo(-18, -16); ctx.lineTo(-8, -3); ctx.lineTo(8, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Swept lower shaded wing
        ctx.fillStyle = "#e6d8be";
        ctx.beginPath();
        ctx.moveTo(30, 0); ctx.lineTo(-18, 16); ctx.lineTo(-8, 3); ctx.lineTo(8, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Crimson inner fold & golden gale tip
        ctx.fillStyle = "#b8332a";
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-14, -6); ctx.lineTo(-9, 0); ctx.lineTo(-14, 6);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        ctx.fillStyle = "#f5b041";
        ctx.beginPath();
        ctx.moveTo(32, 0); ctx.lineTo(14, -4); ctx.lineTo(17, 0); ctx.lineTo(14, 4);
        ctx.closePath(); ctx.fill();
    } else if (player.gliding) {
        // Multi-faceted Origami Paper Plane
        ctx.rotate(player.vy * 0.06);
        ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-22, -15); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e6d8be';
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-12, 0); ctx.lineTo(-22, 15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b8332a';
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-14, -4); ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
    } else if (player.slamming) {
        // Spinning 4-Point Origami Shuriken Meteor + Slipstream Air Blades
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.75)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-22, -10); ctx.lineTo(-22, -42); ctx.moveTo(22, -10); ctx.lineTo(22, -42); ctx.stroke();
        ctx.strokeStyle = '#b8332a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(-12, -52); ctx.moveTo(12, -18); ctx.lineTo(12, -52); ctx.stroke();

        ctx.rotate((performance.now() * 0.0094) % (Math.PI * 2));
        for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            // Shaded fold half
            ctx.fillStyle = '#e6d8be'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -28); ctx.lineTo(10, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
            // Crimson sharp blade half
            ctx.fillStyle = player.goldenRobe ? '#f5b041' : '#b8332a';
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -28); ctx.lineTo(-10, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // Center Origami Pin & Gold Core
        ctx.fillStyle = '#f5b041'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
        const bob = Math.abs(Math.sin(player.runCycle)) * 4;
        ctx.translate(0, -bob);

        // Fluttering Crimson Origami Scarf
        const wave = Math.sin(time * 6 + player.runCycle) * 5;
        ctx.fillStyle = '#b8332a'; ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-24, -10 + wave); ctx.lineTo(-18, -1 + wave * 0.5); ctx.lineTo(-25, 6 + wave); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Back Shaded Robe Facet
        ctx.fillStyle = '#e5d7be'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(-15, 20); ctx.lineTo(2, 20); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Front Crisp Parchment Robe Facet
        ctx.fillStyle = player.goldenRobe ? '#f9d976' : '#fffaf0';
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(15, 20); ctx.lineTo(-3, 20); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Folded Origami Samurai/Traveler Hood
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(15, -8); ctx.lineTo(0, -2); ctx.lineTo(-14, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d49b35';
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(5, -13); ctx.lineTo(0, -10); ctx.lineTo(-5, -13); ctx.closePath(); ctx.fill();

        // Expressive Eye
        ctx.fillStyle = '#1f1914';
        ctx.beginPath(); ctx.arc(7, -10, 2.3, 0, Math.PI * 2); ctx.fill();

        // Easter Egg: Authentic multi-facet origami crane perched on hood after 12s stillness
        if ((player.idleTimer || 0) >= 480) {
            const cb = Math.sin(performance.now() * 0.004) * 1.2;
            const wingFlap = Math.sin(performance.now() * 0.006) * 2.5;
            ctx.save();
            ctx.translate(0, -31 + cb);
            ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.35; ctx.lineJoin = 'round';

            // Back swept origami wing
            ctx.fillStyle = '#d95338';
            ctx.beginPath();
            ctx.moveTo(-2, 0); ctx.lineTo(-15, -10 + wingFlap * 0.6); ctx.lineTo(-6, -3); ctx.lineTo(2, 1);
            ctx.closePath(); ctx.fill(); ctx.stroke();

            // Tall slender pointed tail
            ctx.fillStyle = '#e86446';
            ctx.beginPath();
            ctx.moveTo(-3, 2); ctx.lineTo(-11, -15); ctx.lineTo(-7, 3);
            ctx.closePath(); ctx.fill(); ctx.stroke();

            // Folded central diamond body
            ctx.fillStyle = '#f26d4b';
            ctx.beginPath();
            ctx.moveTo(-7, 3); ctx.lineTo(0, -4); ctx.lineTo(7, 3); ctx.lineTo(0, 7);
            ctx.closePath(); ctx.fill(); ctx.stroke();

            // Long angled neck & sharp folded beak
            ctx.fillStyle = '#e86446';
            ctx.beginPath();
            ctx.moveTo(4, 2); ctx.lineTo(9, -11); ctx.lineTo(14, -8); ctx.lineTo(9, -8); ctx.lineTo(7, 3);
            ctx.closePath(); ctx.fill(); ctx.stroke();

            // Foreground swept origami wing with crease line
            ctx.fillStyle = '#ff7b59';
            ctx.beginPath();
            ctx.moveTo(-3, 0); ctx.lineTo(13, 6 - wingFlap); ctx.lineTo(4, 4); ctx.lineTo(-5, 3);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    }
    ctx.restore();
}

function drawOrigamiNPC(npc, time) {
    const bob = Math.sin(time * 2.5 + npc.x) * 3;
    ctx.save();
    ctx.translate(npc.x, npc.y - 22 + bob);
    ctx.scale(npc.dir, 1);

    if (npc.type === 'crane') {
        // Detailed Multi-Faceted Origami Crane (Tail, Body, Far Wing, Near Wing, Neck & Beak)
        ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8;
        // Far Wing
        ctx.fillStyle = '#e6d8be';
        ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-14, -22 + bob); ctx.lineTo(6, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Tail & Neck
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-22, -16); ctx.lineTo(-10, 10); ctx.lineTo(8, 10); ctx.lineTo(18, -14); ctx.lineTo(25, -10); ctx.lineTo(15, -4); ctx.lineTo(6, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Crimson Folded Body Diamond
        ctx.fillStyle = '#b8332a';
        ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(0, -5); ctx.lineTo(10, 4); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Near Wing
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-10, -18 - bob); ctx.lineTo(8, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
        // Detailed Folded Origami Frog
        ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.8;
        // Folded Hind Legs
        ctx.fillStyle = '#4e6e36';
        ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-20, 18); ctx.lineTo(-6, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Main Origami Diamond Body
        ctx.fillStyle = '#6b8e4e';
        ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(-6, -8); ctx.lineTo(12, -6); ctx.lineTo(18, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Origami Crease Lines
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(4, 14); ctx.lineTo(12, -6); ctx.stroke();
        // Eye
        ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(8, -6, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1f1914'; ctx.beginPath(); ctx.arc(9, -6, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    if (Math.hypot(player.x - npc.x, player.y - (npc.y - 25)) < 155) {
        const msg = I18N[currentLang].npcs[npc.key];
        ctx.save(); ctx.font = 'bold 14px system-ui, sans-serif';
        const lines = wrapText(ctx, msg, 250), boxW = 280, boxH = lines.length * 20 + 22;
        const bx = npc.x - boxW / 2, by = npc.y - 74 - boxH;
        ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 10); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(npc.x - 8, by + boxH); ctx.lineTo(npc.x, by + boxH + 10); ctx.lineTo(npc.x + 8, by + boxH); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2b2118'; ctx.textAlign = 'center';
        lines.forEach((line, idx) => ctx.fillText(line, npc.x, by + 22 + idx * 20));
        ctx.restore();
    }
}

function drawEnemiesAndBoss(time) {
    for (const en of enemies) {
        if (!en.alive && en.flatTimer <= 0) continue;
        ctx.save();
        ctx.translate(en.x, en.y);
        if (!en.alive) ctx.scale(1.6, 0.18);
        else ctx.scale(en.vx >= 0 ? 1 : -1, 1); // Faces movement direction!

        if (en.type === 'blot' || en.type === 'spiky') {
            ctx.fillStyle = '#1f1914'; ctx.strokeStyle = en.type === 'spiky' ? '#b8332a' : '#5c4b3b'; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(-16, -6); ctx.lineTo(0, -18); ctx.lineTo(16, -6); ctx.lineTo(20, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
            if (en.type === 'spiky') {
                // Folded Crimson Spikes on Top
                ctx.fillStyle = '#b8332a';
                for (let sx = -10; sx <= 10; sx += 10) {
                    ctx.beginPath(); ctx.moveTo(sx - 5, -12); ctx.lineTo(sx, -25); ctx.lineTo(sx + 5, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
                }
            }
            ctx.fillStyle = '#f5b041'; ctx.fillRect(2, -4, 5, 5); ctx.fillRect(-7, -4, 5, 5);
        } else {
            // Rotating Origami Paper Wasp
            const flap = Math.sin(time * 10) * 10;
            ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 2;
            // Back Wing
            ctx.fillStyle = '#e6d8be';
            ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(-14, -24 + flap * 0.7); ctx.lineTo(6, -18 + flap * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
            // Crimson Folded Wasp Body & Stinger
            ctx.fillStyle = '#b8332a';
            ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(4, -11); ctx.lineTo(-22, 0); ctx.lineTo(4, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#d49b35';
            ctx.beginPath(); ctx.moveTo(6, -9); ctx.lineTo(0, 0); ctx.lineTo(6, 9); ctx.stroke();
            // Front Wing
            ctx.fillStyle = '#fffaf0';
            ctx.beginPath(); ctx.moveTo(2, -3); ctx.lineTo(-10, -22 + flap); ctx.lineTo(10, -16 + flap); ctx.closePath(); ctx.fill(); ctx.stroke();
            // Eye
            ctx.fillStyle = '#f5b041'; ctx.beginPath(); ctx.arc(11, -2, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    // Draw Crimson Citadel Boss: THE INK SHOGUN
    if (boss.hp > 0) {
        ctx.save();
        ctx.translate(boss.x, boss.y);
        ctx.scale(boss.facing, 1);
        if (boss.hurtTimer > 0 && Math.floor(boss.hurtTimer / 3) % 2 === 0) ctx.globalAlpha = 0.5;

        // Towering Layered Origami Armor
        ctx.strokeStyle = '#1f0807'; ctx.lineWidth = 3;
        ctx.fillStyle = '#1f1914';
        ctx.beginPath(); ctx.moveTo(-42, 45); ctx.lineTo(-30, -25); ctx.lineTo(30, -25); ctx.lineTo(42, 45); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Crimson Shoulder Plates
        ctx.fillStyle = '#b8332a';
        ctx.beginPath(); ctx.moveTo(-48, -10); ctx.lineTo(-25, -32); ctx.lineTo(-15, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(48, -10); ctx.lineTo(25, -32); ctx.lineTo(15, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Folded Kabuto Samurai Helmet & Gold Crescent Crest
        ctx.fillStyle = '#2c2725';
        ctx.beginPath(); ctx.moveTo(-26, -24); ctx.lineTo(0, -52); ctx.lineTo(26, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f5b041';
        ctx.beginPath(); ctx.moveTo(-22, -46); ctx.lineTo(0, -34); ctx.lineTo(22, -46); ctx.lineTo(0, -26); ctx.closePath(); ctx.fill(); ctx.stroke();

        // Glowing Eyes
        ctx.fillStyle = '#f5b041';
        ctx.fillRect(6, -22, 8, 5); ctx.fillRect(-14, -22, 8, 5);
        ctx.restore();
    }
}

function drawFlyingCranes() {
    for (const fc of flyingCranes) {
        const alpha = Math.max(0, Math.min(1, (fc.maxAge - fc.age) / 35));
        const flap = Math.sin(fc.age * 0.42) * 11;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(fc.x, fc.y);
        ctx.scale(fc.dir, 1);
        ctx.rotate(-0.18 + Math.sin(fc.age * 0.15) * 0.08);
        ctx.strokeStyle = '#1f1914'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';

        // Back swept origami wing
        ctx.fillStyle = '#d95338';
        ctx.beginPath();
        ctx.moveTo(-2, 0); ctx.lineTo(-16, -14 + flap * 0.7); ctx.lineTo(-6, -3); ctx.lineTo(2, 1);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Tail
        ctx.fillStyle = '#e86446';
        ctx.beginPath();
        ctx.moveTo(-3, 2); ctx.lineTo(-13, -15); ctx.lineTo(-7, 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Diamond body
        ctx.fillStyle = '#f26d4b';
        ctx.beginPath();
        ctx.moveTo(-7, 3); ctx.lineTo(0, -4); ctx.lineTo(7, 3); ctx.lineTo(0, 7);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Neck & beak
        ctx.fillStyle = '#e86446';
        ctx.beginPath();
        ctx.moveTo(4, 2); ctx.lineTo(10, -11); ctx.lineTo(15, -8); ctx.lineTo(9, -8); ctx.lineTo(7, 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Foreground flapping wing
        ctx.fillStyle = '#ff7b59';
        ctx.beginPath();
        ctx.moveTo(-3, 0); ctx.lineTo(12, 8 - flap); ctx.lineTo(4, 4); ctx.lineTo(-5, 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
    }
}
