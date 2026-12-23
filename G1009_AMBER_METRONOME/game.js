const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GROUND_Y = 515;

let lastTime = 0;
let elapsedTime = 0;
let staticCavernCanvas = null;

// Input state
const keys = {
    left: false,
    right: false,
    jump: false,
    slideA: false,
    slideB: false
};

// Player physics & animation state
const GRAVITY = 1500;
const MOVE_SPEED = 260;
const JUMP_FORCE = -580;
const CAVERN_LEFT_BOUND = 118;
const CAVERN_RIGHT_BOUND = WIDTH - 118;

const player = {
    x: WIDTH * 0.5,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    width: 24,
    height: 46,
    facing: 1,
    onGround: true,
    state: 'idle', // 'idle' | 'walk' | 'jump' | 'fall'
    animTime: 0
};

// Solid platforms (x, y, width, height)
const platforms = [
    { x: 170, y: 410, width: 130, height: 18 },
    { x: 490, y: 380, width: 140, height: 18 },
    { x: 325, y: 295, width: 150, height: 18 }
];

// Solid obstacles on the ground / ledges (x, y, width, height, type)
const obstacles = [
    { x: 255, y: GROUND_Y - 42, width: 38, height: 42, type: 'pillar' },
    { x: 540, y: GROUND_Y - 56, width: 44, height: 56, type: 'crystal' }
];

// Two-node amber metronome
const MIN_BPM = 50;  // Slowest (weight at Node B, weightPos = 1)
const MAX_BPM = 160; // Fastest (weight at Node A, weightPos = 0)

const metronome = {
    pivotX: WIDTH * 0.5,
    pivotY: 135,
    armLength: 135,
    angle: 0,
    maxAngle: 0.52,
    bpm: MAX_BPM,
    beatInterval: 60 / MAX_BPM, // seconds per beat
    speed: (MAX_BPM / 60) * Math.PI,
    phase: 0,
    lastBeatIndex: 0,
    beatPulse: 0,
    // Weight slides between node 0 (top/fast) and node 1 (bottom/slow)
    targetNode: 0,
    weightPos: 0, // 0 = Node A, 1 = Node B
    slideSpeed: 3.5,
    isDragging: false,
    nodes: [
        { label: 'A', offset: 0.28 },
        { label: 'B', offset: 0.82 }
    ]
};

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

    setupInput();
    requestAnimationFrame(gameLoop);
}

function setupInput() {
    window.addEventListener('keydown', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
        if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
            keys.jump = true;
            e.preventDefault();
        }
        if (e.code === 'KeyE') {
            metronome.targetNode = metronome.targetNode < 0.5 ? 1 : 0;
        }
        if (e.code === 'KeyQ' || e.code === 'Digit1') keys.slideA = true;
        if (e.code === 'KeyR' || e.code === 'Digit2') keys.slideB = true;
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
            keys.jump = false;
        }
        if (e.code === 'KeyQ' || e.code === 'Digit1') keys.slideA = false;
        if (e.code === 'KeyR' || e.code === 'Digit2') keys.slideB = false;
    });

    // Mouse controls for sliding the pendulum weight along the track
    canvas.addEventListener('mousedown', (e) => {
        const { x, y } = getCanvasCoords(e);
        const trackPos = getTrackPosFromPoint(x, y);
        if (trackPos !== null) {
            metronome.isDragging = true;
            metronome.targetNode = trackPos;
            metronome.weightPos = trackPos;
            canvas.style.cursor = 'grabbing';
        }
    });

    window.addEventListener('mousemove', (e) => {
        const { x, y } = getCanvasCoords(e);
        if (metronome.isDragging) {
            const trackPos = getTrackPosFromPoint(x, y, true);
            metronome.targetNode = trackPos;
            metronome.weightPos = trackPos;
        } else {
            const overTrack = getTrackPosFromPoint(x, y) !== null;
            canvas.style.cursor = overTrack ? 'grab' : 'default';
        }
    });

    window.addEventListener('mouseup', () => {
        if (metronome.isDragging) {
            metronome.isDragging = false;
            canvas.style.cursor = 'default';
        }
    });
}

function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: ((e.clientX - rect.left) / rect.width) * WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * HEIGHT
    };
}

function getTrackPosFromPoint(mx, my, ignoreBounds = false) {
    const dx = mx - metronome.pivotX;
    const dy = my - metronome.pivotY;

    // Rotate into metronome arm's local space
    const cos = Math.cos(-metronome.angle);
    const sin = Math.sin(-metronome.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const minY = metronome.armLength * metronome.nodes[0].offset;
    const maxY = metronome.armLength * metronome.nodes[1].offset;

    if (!ignoreBounds && (Math.abs(localX) > 26 || localY < minY - 20 || localY > maxY + 20)) {
        return null;
    }

    const t = (localY - minY) / (maxY - minY);
    return Math.max(0, Math.min(1, t));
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

function getPlayerBounds() {
    return {
        x: player.x - player.width / 2,
        y: player.y - player.height,
        width: player.width,
        height: player.height
    };
}

function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function getSolidObjects() {
    return [...platforms, ...obstacles];
}

function updatePlayer(deltaTime) {
    // Horizontal movement
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    player.vx = moveDir * MOVE_SPEED;
    if (moveDir !== 0) {
        player.facing = moveDir;
    }

    // Jump
    if (keys.jump && player.onGround) {
        player.vy = JUMP_FORCE;
        player.onGround = false;
    }

    // Gravity
    player.vy += GRAVITY * deltaTime;

    const solids = getSolidObjects();

    // --- X-axis movement & collision ---
    player.x += player.vx * deltaTime;

    // Cavern wall bounds
    const halfW = player.width / 2;
    if (player.x - halfW < CAVERN_LEFT_BOUND) {
        player.x = CAVERN_LEFT_BOUND + halfW;
        player.vx = 0;
    }
    if (player.x + halfW > CAVERN_RIGHT_BOUND) {
        player.x = CAVERN_RIGHT_BOUND - halfW;
        player.vx = 0;
    }

    let pBounds = getPlayerBounds();
    for (const solid of solids) {
        if (rectsOverlap(pBounds, solid)) {
            if (player.vx > 0) {
                player.x = solid.x - halfW;
            } else if (player.vx < 0) {
                player.x = solid.x + solid.width + halfW;
            }
            player.vx = 0;
            pBounds = getPlayerBounds();
        }
    }

    // --- Y-axis movement & collision ---
    player.y += player.vy * deltaTime;
    player.onGround = false;

    // Ground collision
    if (player.y >= GROUND_Y) {
        player.y = GROUND_Y;
        player.vy = 0;
        player.onGround = true;
    }

    pBounds = getPlayerBounds();
    for (const solid of solids) {
        if (rectsOverlap(pBounds, solid)) {
            if (player.vy >= 0) {
                // Landing on top of platform/obstacle
                player.y = solid.y;
                player.vy = 0;
                player.onGround = true;
            } else if (player.vy < 0) {
                // Hitting underside of platform/obstacle
                player.y = solid.y + solid.height + player.height;
                player.vy = 0;
            }
            pBounds = getPlayerBounds();
        }
    }

    // Animation state
    if (!player.onGround) {
        player.state = player.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(player.vx) > 5) {
        player.state = 'walk';
    } else {
        player.state = 'idle';
    }

    player.animTime += deltaTime;
}

function drawPlayer(c) {
    c.save();
    c.translate(player.x, player.y);

    // Subtle ground shadow
    const heightAboveGround = Math.max(0, GROUND_Y - player.y);
    const shadowScale = Math.max(0.35, 1 - heightAboveGround / 220);
    c.fillStyle = `rgba(0, 0, 0, ${0.4 * shadowScale})`;
    c.beginPath();
    c.ellipse(0, heightAboveGround + 2, 16 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
    c.fill();

    // Flip horizontally based on facing direction
    c.scale(player.facing, 1);

    // Compute per-state animation offsets
    let bodyBob = 0;
    let bodyTilt = 0;
    let leftLegAngle = 0;
    let rightLegAngle = 0;
    let leftArmAngle = 0;
    let rightArmAngle = 0;
    let scarfFlutter = Math.sin(player.animTime * 4) * 2;

    if (player.state === 'idle') {
        bodyBob = Math.sin(player.animTime * 3) * 1.5;
        leftArmAngle = Math.sin(player.animTime * 3) * 0.06;
        rightArmAngle = -Math.sin(player.animTime * 3) * 0.06;
    } else if (player.state === 'walk') {
        const walkCycle = player.animTime * 11;
        bodyBob = -Math.abs(Math.sin(walkCycle)) * 3.5;
        bodyTilt = 0.08;
        leftLegAngle = Math.sin(walkCycle) * 0.55;
        rightLegAngle = -Math.sin(walkCycle) * 0.55;
        leftArmAngle = -Math.sin(walkCycle) * 0.45;
        rightArmAngle = Math.sin(walkCycle) * 0.45;
        scarfFlutter = Math.sin(walkCycle * 1.2) * 4 - 4;
    } else if (player.state === 'jump') {
        bodyTilt = -0.06;
        leftLegAngle = -0.35;
        rightLegAngle = 0.45;
        leftArmAngle = -0.85;
        rightArmAngle = -0.65;
        scarfFlutter = 6;
    } else if (player.state === 'fall') {
        bodyTilt = 0.05;
        leftLegAngle = 0.25;
        rightLegAngle = -0.2;
        leftArmAngle = -1.2;
        rightArmAngle = -1.0;
        scarfFlutter = -7;
    }

    // Warm amber aura around player
    const aura = c.createRadialGradient(0, -26 + bodyBob, 4, 0, -26 + bodyBob, 48);
    aura.addColorStop(0, 'rgba(255, 185, 60, 0.18)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = aura;
    c.beginPath();
    c.arc(0, -26 + bodyBob, 48, 0, Math.PI * 2);
    c.fill();

    c.translate(0, bodyBob);
    c.rotate(bodyTilt);

    // Back arm
    drawLimb(c, -2, -30, 5, 14, leftArmAngle, '#8c5327');

    // Back leg
    drawLimb(c, -3, -15, 6, 15, leftLegAngle, '#3d2414');

    // Fluttering amber scarf
    c.fillStyle = '#d48806';
    c.beginPath();
    c.moveTo(-4, -33);
    c.quadraticCurveTo(-14, -32 + scarfFlutter * 0.5, -20, -27 + scarfFlutter);
    c.lineTo(-17, -23 + scarfFlutter);
    c.quadraticCurveTo(-11, -28 + scarfFlutter * 0.4, -3, -29);
    c.closePath();
    c.fill();

    // Torso / explorer coat
    c.fillStyle = '#6e3f1d';
    c.beginPath();
    c.roundRect(-8, -33, 16, 20, 4);
    c.fill();

    // Belt
    c.fillStyle = '#2b180c';
    c.fillRect(-8, -19, 16, 3);
    c.fillStyle = '#f5b041';
    c.fillRect(1, -19.5, 4, 4);

    // Front leg
    drawLimb(c, 3, -15, 6, 15, rightLegAngle, '#52311b');

    // Head
    c.fillStyle = '#e8c39e';
    c.beginPath();
    c.arc(0, -40, 8.5, 0, Math.PI * 2);
    c.fill();

    // Explorer hood / helmet
    c.fillStyle = '#4a2b13';
    c.beginPath();
    c.arc(-1, -41, 9.5, Math.PI * 0.85, Math.PI * 2.05);
    c.lineTo(9, -39);
    c.lineTo(-9, -37);
    c.closePath();
    c.fill();

    // Glowing amber visor / headlamp
    c.fillStyle = '#ffe082';
    c.beginPath();
    c.roundRect(4, -43, 6, 4, 1.5);
    c.fill();

    // Front arm
    drawLimb(c, 2, -30, 5, 14, rightArmAngle, '#a66533');

    c.restore();
}

function drawLimb(c, x, y, width, length, angle, color) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(-width / 2, 0, width, length, 2.5);
    c.fill();
    c.restore();
}

function updateMetronome(deltaTime) {
    // Keyboard continuous sliding (Q/1 toward A, R/2 toward B)
    if (!metronome.isDragging) {
        if (keys.slideA) {
            metronome.targetNode = Math.max(0, metronome.targetNode - 1.4 * deltaTime);
        }
        if (keys.slideB) {
            metronome.targetNode = Math.min(1, metronome.targetNode + 1.4 * deltaTime);
        }
    }

    // Smoothly slide weight between Node A (0) and Node B (1)
    const diff = metronome.targetNode - metronome.weightPos;
    if (Math.abs(diff) > 0.001) {
        metronome.weightPos += Math.sign(diff) * Math.min(Math.abs(diff), metronome.slideSpeed * deltaTime);
    } else {
        metronome.weightPos = metronome.targetNode;
    }

    // Calculate BPM & timing interval from weight position (0 = fast, 1 = slow)
    metronome.bpm = Math.round(MAX_BPM - (MAX_BPM - MIN_BPM) * metronome.weightPos);
    metronome.beatInterval = 60 / metronome.bpm;
    // One beat per half-swing (PI radians of phase)
    metronome.speed = Math.PI / metronome.beatInterval;

    metronome.phase += metronome.speed * deltaTime;
    metronome.angle = Math.sin(metronome.phase) * metronome.maxAngle;

    // Detect beat at each swing extreme (every PI radians)
    const currentBeatIndex = Math.floor((metronome.phase + Math.PI * 0.5) / Math.PI);
    if (currentBeatIndex !== metronome.lastBeatIndex) {
        metronome.lastBeatIndex = currentBeatIndex;
        metronome.beatPulse = 1.0;
    }

    metronome.beatPulse = Math.max(0, metronome.beatPulse - deltaTime * 4.5);
}

function drawMetronome(c) {
    const { pivotX, pivotY, armLength, angle, weightPos, nodes } = metronome;

    c.save();

    // Pivot mount
    c.fillStyle = '#3b2312';
    c.beginPath();
    c.arc(pivotX, pivotY, 12, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#d48806';
    c.lineWidth = 2;
    c.stroke();

    // Rotate around pivot for the pendulum arm
    c.translate(pivotX, pivotY);
    c.rotate(angle);

    // Metronome arm
    c.strokeStyle = '#b87333';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, armLength);
    c.stroke();

    // Inner track groove
    c.strokeStyle = '#3b2312';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, armLength * nodes[0].offset);
    c.lineTo(0, armLength * nodes[1].offset);
    c.stroke();

    // Draw the two control nodes (A & B)
    nodes.forEach((node, idx) => {
        const ny = armLength * node.offset;
        const isActive = metronome.targetNode === idx;

        c.fillStyle = isActive ? '#ffe082' : '#5e3819';
        c.beginPath();
        c.arc(0, ny, 7, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = '#f5b041';
        c.lineWidth = isActive ? 2.5 : 1.5;
        c.stroke();
    });

    // Draw movable amber pendulum weight sliding between Node A and Node B
    const weightOffset = nodes[0].offset + (nodes[1].offset - nodes[0].offset) * weightPos;
    const wy = armLength * weightOffset;

    // Weight glow (expands on beat)
    const pulseBoost = metronome.beatPulse * 18;
    const wGlow = c.createRadialGradient(0, wy, 2, 0, wy, 32 + pulseBoost);
    wGlow.addColorStop(0, `rgba(255, 210, 90, ${0.5 + metronome.beatPulse * 0.35})`);
    wGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = wGlow;
    c.beginPath();
    c.arc(0, wy, 32 + pulseBoost, 0, Math.PI * 2);
    c.fill();

    // Beat pulse ring
    if (metronome.beatPulse > 0.05) {
        c.strokeStyle = `rgba(255, 224, 130, ${metronome.beatPulse * 0.7})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, wy, 14 + (1 - metronome.beatPulse) * 26, 0, Math.PI * 2);
        c.stroke();
    }

    // Faceted amber weight
    const wGrad = c.createLinearGradient(-12, wy - 12, 12, wy + 12);
    wGrad.addColorStop(0, '#ffe082');
    wGrad.addColorStop(0.5, '#ffb300');
    wGrad.addColorStop(1, '#9e4700');
    c.fillStyle = wGrad;
    c.beginPath();
    c.moveTo(0, wy - 14);
    c.lineTo(13, wy);
    c.lineTo(0, wy + 14);
    c.lineTo(-13, wy);
    c.closePath();
    c.fill();

    c.strokeStyle = '#fff3c4';
    c.lineWidth = 1.5;
    c.stroke();

    c.restore();

    // Small HUD hint with live BPM & timing interval
    c.fillStyle = 'rgba(245, 176, 65, 0.85)';
    c.font = '13px system-ui, sans-serif';
    c.textAlign = 'center';
    const intervalMs = Math.round(metronome.beatInterval * 1000);
    c.fillText(
        `Tempo: ${metronome.bpm} BPM (${intervalMs} ms)  |  [Drag weight, Q/R slide, E toggle]`,
        WIDTH * 0.5,
        28
    );
}

function update(deltaTime) {
    elapsedTime += deltaTime;
    updatePlayer(deltaTime);
    updateMetronome(deltaTime);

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

function drawPlatformsAndObstacles(c) {
    // Draw platforms
    for (const p of platforms) {
        const grad = c.createLinearGradient(0, p.y, 0, p.y + p.height);
        grad.addColorStop(0, '#4a2e18');
        grad.addColorStop(1, '#241409');

        c.fillStyle = grad;
        c.beginPath();
        c.roundRect(p.x, p.y, p.width, p.height, 4);
        c.fill();

        // Warm amber top rim
        c.strokeStyle = 'rgba(245, 176, 65, 0.45)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x + 3, p.y + 1);
        c.lineTo(p.x + p.width - 3, p.y + 1);
        c.stroke();
    }

    // Draw obstacles
    for (const obs of obstacles) {
        if (obs.type === 'pillar') {
            const grad = c.createLinearGradient(obs.x, 0, obs.x + obs.width, 0);
            grad.addColorStop(0, '#3b2312');
            grad.addColorStop(0.5, '#4f3019');
            grad.addColorStop(1, '#211208');
            c.fillStyle = grad;
            c.beginPath();
            c.roundRect(obs.x, obs.y, obs.width, obs.height, 3);
            c.fill();

            c.strokeStyle = 'rgba(212, 136, 6, 0.35)';
            c.lineWidth = 1.5;
            c.strokeRect(obs.x + 0.5, obs.y + 0.5, obs.width - 1, obs.height - 1);
        } else {
            // Solid amber crystal block
            const grad = c.createLinearGradient(0, obs.y, 0, obs.y + obs.height);
            grad.addColorStop(0, '#ffd54f');
            grad.addColorStop(0.4, '#e68a00');
            grad.addColorStop(1, '#6e2c00');
            c.fillStyle = grad;
            c.beginPath();
            c.moveTo(obs.x + obs.width * 0.5, obs.y);
            c.lineTo(obs.x + obs.width, obs.y + obs.height * 0.3);
            c.lineTo(obs.x + obs.width * 0.9, obs.y + obs.height);
            c.lineTo(obs.x + obs.width * 0.1, obs.y + obs.height);
            c.lineTo(obs.x, obs.y + obs.height * 0.3);
            c.closePath();
            c.fill();
        }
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

    drawPlatformsAndObstacles(ctx);

    drawMetronome(ctx);

    drawPlayer(ctx);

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
