const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_Y = 515;

let lastTime = 0;
let elapsedTime = 0;
let staticCavernCanvas = null;

// Glowing amber crystal clusters (x, y, scale, angle, phase)
const crystals = [
    { x: 95, y: 155, scale: 1.0, angle: 2.4, phase: 0.0 },
    { x: 220, y: 92, scale: 0.75, angle: 2.9, phase: 1.2 },
    { x: 640, y: 105, scale: 0.85, angle: -2.7, phase: 2.4 },
    { x: 725, y: 215, scale: 1.1, angle: -2.1, phase: 0.7 },
    { x: 72, y: 470, scale: 0.9, angle: 0.35, phase: 1.9 },
    { x: 145, y: 518, scale: 0.65, angle: 0.15, phase: 3.1 },
    { x: 675, y: 516, scale: 0.95, angle: -0.25, phase: 0.4 },
    { x: 748, y: 465, scale: 0.8, angle: -0.5, phase: 2.2 },
    { x: 400, y: 522, scale: 0.6, angle: 0.05, phase: 1.5 }
];

// Floating amber dust motes
const dustMotes = Array.from({ length: 38 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * GROUND_Y,
    radius: 0.8 + Math.random() * 1.8,
    speedY: -6 - Math.random() * 10,
    speedX: (Math.random() - 0.5) * 8,
    alpha: 0.25 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2
}));

function init() {
    staticCavernCanvas = document.createElement('canvas');
    staticCavernCanvas.width = WIDTH;
    staticCavernCanvas.height = HEIGHT;
    const sCtx = staticCavernCanvas.getContext('2d');

    drawBackdrop(sCtx);
    drawFarWalls(sCtx);
    drawFossilTextures(sCtx);
    drawNearWallsAndCeiling(sCtx);
    drawGround(sCtx);

    requestAnimationFrame(gameLoop);
}

function drawBackdrop(c) {
    const grad = c.createLinearGradient(0, 0, 0, HEIGHT);
    grad.addColorStop(0, '#0d0704');
    grad.addColorStop(0.45, '#1d1109');
    grad.addColorStop(0.85, '#26160b');
    grad.addColorStop(1, '#120a05');
    c.fillStyle = grad;
    c.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle warm central cavern depth glow
    const depthGlow = c.createRadialGradient(
        WIDTH * 0.5, HEIGHT * 0.45, 30,
        WIDTH * 0.5, HEIGHT * 0.45, 420
    );
    depthGlow.addColorStop(0, 'rgba(180, 95, 20, 0.14)');
    depthGlow.addColorStop(0.6, 'rgba(90, 42, 10, 0.06)');
    depthGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = depthGlow;
    c.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawFarWalls(c) {
    c.fillStyle = '#180e08';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(WIDTH, 0);
    c.lineTo(WIDTH, 300);
    c.lineTo(700, 260);
    c.lineTo(590, 180);
    c.lineTo(470, 215);
    c.lineTo(350, 165);
    c.lineTo(230, 220);
    c.lineTo(110, 265);
    c.lineTo(0, 310);
    c.closePath();
    c.fill();

    // Distant rock ridges
    c.strokeStyle = 'rgba(120, 68, 28, 0.18)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(120, 265);
    c.lineTo(190, 330);
    c.moveTo(590, 180);
    c.lineTo(540, 290);
    c.moveTo(350, 165);
    c.lineTo(370, 275);
    c.stroke();
}

function drawFossilTextures(c) {
    c.save();
    // Ammonite spiral fossils embedded in stone
    drawAmmonite(c, 185, 345, 26, 0.3, 0.28);
    drawAmmonite(c, 585, 315, 20, -0.5, 0.24);
    drawAmmonite(c, 455, 420, 16, 1.1, 0.22);
    drawAmmonite(c, 260, 558, 18, -0.2, 0.32);

    // Fossilized fern / leaf imprints
    drawFernFossil(c, 310, 360, 34, -0.4, 0.22);
    drawFernFossil(c, 515, 555, 28, 0.25, 0.28);

    // Subtle stone strata & crack lines
    c.strokeStyle = 'rgba(75, 48, 26, 0.22)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
        const y = 260 + i * 32;
        c.beginPath();
        c.moveTo(80 + (i % 3) * 40, y);
        c.quadraticCurveTo(WIDTH * 0.5, y + (i % 2 === 0 ? 12 : -10), WIDTH - 90, y + 6);
        c.stroke();
    }
    c.restore();
}

function drawAmmonite(c, x, y, radius, rotation, alpha) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.strokeStyle = `rgba(145, 98, 52, ${alpha})`;
    c.lineWidth = 2;

    c.beginPath();
    const turns = 2.6;
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * turns * Math.PI * 2;
        const r = (i / steps) * radius;
        const px = Math.cos(t) * r;
        const py = Math.sin(t) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
    }
    c.stroke();

    // Ribbed segments
    c.lineWidth = 1;
    for (let i = 6; i < steps; i += 4) {
        const t = (i / steps) * turns * Math.PI * 2;
        const r = (i / steps) * radius;
        c.beginPath();
        c.moveTo(Math.cos(t) * (r * 0.72), Math.sin(t) * (r * 0.72));
        c.lineTo(Math.cos(t) * r, Math.sin(t) * r);
        c.stroke();
    }
    c.restore();
}

function drawFernFossil(c, x, y, length, rotation, alpha) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.strokeStyle = `rgba(138, 92, 48, ${alpha})`;
    c.lineWidth = 1.6;

    c.beginPath();
    c.moveTo(-length * 0.5, 0);
    c.lineTo(length * 0.5, 0);
    c.stroke();

    const pairs = 7;
    for (let i = 1; i < pairs; i++) {
        const px = -length * 0.5 + (i / pairs) * length;
        const leafLen = (1 - Math.abs(i / pairs - 0.5) * 1.4) * 11;
        c.beginPath();
        c.moveTo(px, 0);
        c.lineTo(px + 4, -leafLen);
        c.moveTo(px, 0);
        c.lineTo(px + 4, leafLen);
        c.stroke();
    }
    c.restore();
}

function drawNearWallsAndCeiling(c) {
    // Ceiling & stalactites
    c.fillStyle = '#120a05';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(WIDTH, 0);
    c.lineTo(WIDTH, 130);
    c.lineTo(725, 110);
    c.lineTo(665, 148);
    c.lineTo(605, 88);
    c.lineTo(525, 132);
    c.lineTo(445, 76);
    c.lineTo(360, 128);
    c.lineTo(285, 72);
    c.lineTo(205, 118);
    c.lineTo(135, 80);
    c.lineTo(75, 135);
    c.lineTo(0, 120);
    c.closePath();
    c.fill();

    // Left cave wall
    c.fillStyle = '#140b06';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(115, 0);
    c.lineTo(92, 145);
    c.lineTo(125, 235);
    c.lineTo(78, 340);
    c.lineTo(105, 440);
    c.lineTo(75, GROUND_Y + 10);
    c.lineTo(0, GROUND_Y + 10);
    c.closePath();
    c.fill();

    // Right cave wall
    c.beginPath();
    c.moveTo(WIDTH, 0);
    c.lineTo(WIDTH - 120, 0);
    c.lineTo(WIDTH - 88, 150);
    c.lineTo(WIDTH - 122, 260);
    c.lineTo(WIDTH - 76, 365);
    c.lineTo(WIDTH - 102, 455);
    c.lineTo(WIDTH - 70, GROUND_Y + 10);
    c.lineTo(WIDTH, GROUND_Y + 10);
    c.closePath();
    c.fill();

    // Warm rim highlights on inner wall edges
    c.strokeStyle = 'rgba(212, 136, 6, 0.22)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(92, 145);
    c.lineTo(125, 235);
    c.lineTo(78, 340);
    c.lineTo(105, 440);
    c.moveTo(WIDTH - 88, 150);
    c.lineTo(WIDTH - 122, 260);
    c.lineTo(WIDTH - 76, 365);
    c.lineTo(WIDTH - 102, 455);
    c.stroke();
}

function drawGround(c) {
    const groundGrad = c.createLinearGradient(0, GROUND_Y, 0, HEIGHT);
    groundGrad.addColorStop(0, '#2c1a0e');
    groundGrad.addColorStop(0.25, '#1d1109');
    groundGrad.addColorStop(1, '#0d0704');

    c.fillStyle = groundGrad;
    c.beginPath();
    c.moveTo(0, GROUND_Y);
    c.lineTo(120, GROUND_Y - 6);
    c.lineTo(260, GROUND_Y + 4);
    c.lineTo(410, GROUND_Y - 4);
    c.lineTo(560, GROUND_Y + 5);
    c.lineTo(690, GROUND_Y - 5);
    c.lineTo(WIDTH, GROUND_Y);
    c.lineTo(WIDTH, HEIGHT);
    c.lineTo(0, HEIGHT);
    c.closePath();
    c.fill();

    // Top rim light on ground
    c.strokeStyle = 'rgba(245, 176, 65, 0.3)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, GROUND_Y);
    c.lineTo(120, GROUND_Y - 6);
    c.lineTo(260, GROUND_Y + 4);
    c.lineTo(410, GROUND_Y - 4);
    c.lineTo(560, GROUND_Y + 5);
    c.lineTo(690, GROUND_Y - 5);
    c.lineTo(WIDTH, GROUND_Y);
    c.stroke();

    // Scattered stones & pebbles
    c.fillStyle = '#3b2414';
    const pebbles = [
        [165, 535, 10, 4], [295, 548, 14, 5], [445, 532, 9, 3.5],
        [610, 542, 12, 4.5], [705, 560, 15, 5], [95, 562, 11, 4]
    ];
    for (const [px, py, rx, ry] of pebbles) {
        c.beginPath();
        c.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
    }
}

function drawAmberCrystalCluster(c, crystal, time) {
    const pulse = 0.85 + 0.15 * Math.sin(time * 2.2 + crystal.phase);

    c.save();
    c.translate(crystal.x, crystal.y);

    // Atmospheric radial glow
    const glowRadius = 85 * crystal.scale * pulse;
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, glowRadius);
    glow.addColorStop(0, `rgba(255, 179, 36, ${0.32 * pulse})`);
    glow.addColorStop(0.45, `rgba(212, 110, 10, ${0.14 * pulse})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, glowRadius, 0, Math.PI * 2);
    c.fill();

    c.rotate(crystal.angle);
    c.scale(crystal.scale, crystal.scale);

    // Side shards
    drawSingleShard(c, -10, 4, 10, 28, -0.35, pulse);
    drawSingleShard(c, 10, 4, 9, 25, 0.35, pulse);
    // Main center shard
    drawSingleShard(c, 0, 0, 14, 42, 0, pulse);

    c.restore();
}

function drawSingleShard(c, ox, oy, width, height, tilt, pulse) {
    c.save();
    c.translate(ox, oy);
    c.rotate(tilt);

    const grad = c.createLinearGradient(0, -height, 0, 0);
    grad.addColorStop(0, '#ffe082');
    grad.addColorStop(0.35, '#ffb300');
    grad.addColorStop(0.8, '#c96408');
    grad.addColorStop(1, '#5e2704');

    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, -height);
    c.lineTo(width * 0.5, -height * 0.65);
    c.lineTo(width * 0.42, 0);
    c.lineTo(-width * 0.42, 0);
    c.lineTo(-width * 0.5, -height * 0.65);
    c.closePath();
    c.fill();

    // Inner facet highlight
    c.fillStyle = `rgba(255, 243, 196, ${0.35 * pulse})`;
    c.beginPath();
    c.moveTo(0, -height);
    c.lineTo(width * 0.16, -height * 0.55);
    c.lineTo(0, -height * 0.1);
    c.lineTo(-width * 0.18, -height * 0.6);
    c.closePath();
    c.fill();

    c.restore();
}

function drawAtmosphericLighting(c, time) {
    // Soft volumetric light shafts from upper cavern crevices
    c.save();
    const shaftAlpha = 0.045 + 0.015 * Math.sin(time * 0.8);
    const shafts = [
        [240, 0, 160, GROUND_Y, 95],
        [520, 0, 460, GROUND_Y, 120]
    ];

    for (const [x1, y1, x2, y2, w] of shafts) {
        const grad = c.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, `rgba(255, 190, 80, ${shaftAlpha * 1.4})`);
        grad.addColorStop(0.7, `rgba(245, 150, 40, ${shaftAlpha * 0.6})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(x1 - w * 0.3, y1);
        c.lineTo(x1 + w * 0.3, y1);
        c.lineTo(x2 + w, y2);
        c.lineTo(x2 - w, y2);
        c.closePath();
        c.fill();
    }
    c.restore();
}

function drawDustMotes(c, time) {
    c.save();
    for (const mote of dustMotes) {
        const flicker = 0.65 + 0.35 * Math.sin(time * 2.5 + mote.phase);
        c.fillStyle = `rgba(255, 200, 100, ${mote.alpha * flicker})`;
        c.beginPath();
        c.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        c.fill();
    }
    c.restore();
}

function update(deltaTime) {
    elapsedTime += deltaTime;

    for (const mote of dustMotes) {
        mote.y += mote.speedY * deltaTime;
        mote.x += (mote.speedX + Math.sin(elapsedTime + mote.phase) * 4) * deltaTime;

        if (mote.y < 20) {
            mote.y = GROUND_Y - 10;
            mote.x = Math.random() * WIDTH;
        }
        if (mote.x < 0) mote.x = WIDTH;
        if (mote.x > WIDTH) mote.x = 0;
    }
}

function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    if (staticCavernCanvas) {
        ctx.drawImage(staticCavernCanvas, 0, 0);
    }

    drawAtmosphericLighting(ctx, elapsedTime);

    for (const crystal of crystals) {
        drawAmberCrystalCluster(ctx, crystal, elapsedTime);
    }

    drawDustMotes(ctx, elapsedTime);
}

function gameLoop(timestamp) {
    const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.1);
    lastTime = timestamp;

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);
