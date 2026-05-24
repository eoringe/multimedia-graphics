// ============================================================
// Solar Voyager — HTML5 Canvas Graphics Pipeline Demo
// Demonstrates: Application, Geometry, and Rasterization stages
// ============================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// ============================================================
// APPLICATION STAGE — Game state, input handling, physics, logic
// This stage handles all game data BEFORE any drawing occurs.
// ============================================================

// --- Game State ---
let score = 0, lives = 3, level = 1, paused = false, gameOver = false, gameStarted = false;
let keys = {};
let frameCount = 0;

// --- Input Handling (Application Stage) ---
document.addEventListener("keydown", e => { keys[e.code] = true; if (e.code === "Space") e.preventDefault(); });
document.addEventListener("keyup", e => { keys[e.code] = false; });
canvas.addEventListener("click", () => { if (!gameStarted) { gameStarted = true; } else if (gameOver) { resetGame(); } });

// --- Object Definitions (Application Stage — world-space data) ---

// OBJECT 1: Player Spaceship
const ship = {
    x: canvas.width / 2, y: canvas.height / 2,
    angle: -Math.PI / 2, speed: 0,
    thrust: 0.12, friction: 0.985, rotSpeed: 0.05, maxSpeed: 5,
    radius: 16, invincible: 0,
    // Ship vertices defined in LOCAL/MODEL space (centered at origin)
    vertices: [ [20, 0], [-14, -12], [-8, 0], [-14, 12] ]
};

// OBJECT 2+: Stars to collect
let stars = [];
function spawnStar() {
    stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: 6 + Math.random() * 4,
        pulse: Math.random() * Math.PI * 2,
        collected: false
    });
}

// OBJECT 3+: Asteroids to dodge
let asteroids = [];
function spawnAsteroid(size) {
    let edge = Math.floor(Math.random() * 4);
    let x, y;
    if (edge === 0) { x = -40; y = Math.random() * canvas.height; }
    else if (edge === 1) { x = canvas.width + 40; y = Math.random() * canvas.height; }
    else if (edge === 2) { x = Math.random() * canvas.width; y = -40; }
    else { x = Math.random() * canvas.width; y = canvas.height + 40; }

    let angle = Math.atan2(canvas.height / 2 - y, canvas.width / 2 - x) + (Math.random() - 0.5);
    let sp = 1 + Math.random() * (1 + level * 0.3);
    let r = size || (18 + Math.random() * 22);

    // Generate irregular polygon vertices in LOCAL space for this asteroid
    let verts = [];
    let numVerts = 7 + Math.floor(Math.random() * 5);
    for (let i = 0; i < numVerts; i++) {
        let a = (i / numVerts) * Math.PI * 2;
        let dist = r * (0.7 + Math.random() * 0.3);
        verts.push([Math.cos(a) * dist, Math.sin(a) * dist]);
    }

    asteroids.push({
        x, y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp,
        radius: r, rotation: 0, rotSpeed: (Math.random() - 0.5) * 0.03,
        vertices: verts
    });
}

// Bullets
let bullets = [];
let shootCooldown = 0;

// Particles (explosion/thrust effects)
let particles = [];
function spawnParticles(x, y, count, color, speedMult) {
    for (let i = 0; i < count; i++) {
        let a = Math.random() * Math.PI * 2;
        let sp = Math.random() * 3 * (speedMult || 1);
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 30 + Math.random() * 20, maxLife: 50, radius: 1 + Math.random() * 2.5, color });
    }
}

// Background stars (static decoration)
let bgStars = [];
for (let i = 0; i < 200; i++) {
    bgStars.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: Math.random() * 1.5, brightness: 0.3 + Math.random() * 0.7, twinkleSpeed: 0.02 + Math.random() * 0.03, phase: Math.random() * Math.PI * 2 });
}

// Nebula blobs
let nebulae = [];
for (let i = 0; i < 5; i++) {
    nebulae.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 80 + Math.random() * 150, hue: Math.random() * 360, alpha: 0.02 + Math.random() * 0.03 });
}

// --- APPLICATION STAGE: Physics & Collision Detection ---
function updateApplication() {
    if (paused || gameOver || !gameStarted) return;
    frameCount++;

    // Highlight the Application stage in the UI
    highlightStage("app");

    // Player input -> update ship state
    if (keys["ArrowLeft"] || keys["KeyA"]) ship.angle -= ship.rotSpeed;
    if (keys["ArrowRight"] || keys["KeyD"]) ship.angle += ship.rotSpeed;
    if (keys["ArrowUp"] || keys["KeyW"]) {
        ship.speed = Math.min(ship.speed + ship.thrust, ship.maxSpeed);
        // Thrust particles
        let ex = ship.x - Math.cos(ship.angle) * 18;
        let ey = ship.y - Math.sin(ship.angle) * 18;
        spawnParticles(ex, ey, 2, "rgba(255,150,50,", 1.5);
    }
    if (keys["KeyP"]) { keys["KeyP"] = false; paused = !paused; }

    // Shooting
    if (keys["Space"] && shootCooldown <= 0) {
        bullets.push({ x: ship.x + Math.cos(ship.angle) * 20, y: ship.y + Math.sin(ship.angle) * 20, vx: Math.cos(ship.angle) * 7, vy: Math.sin(ship.angle) * 7, life: 60 });
        shootCooldown = 12;
    }
    if (shootCooldown > 0) shootCooldown--;

    // Ship physics (velocity + friction)
    ship.x += Math.cos(ship.angle) * ship.speed;
    ship.y += Math.sin(ship.angle) * ship.speed;
    ship.speed *= ship.friction;

    // Wrap around screen edges
    if (ship.x < -20) ship.x = canvas.width + 20;
    if (ship.x > canvas.width + 20) ship.x = -20;
    if (ship.y < -20) ship.y = canvas.height + 20;
    if (ship.y > canvas.height + 20) ship.y = -20;

    if (ship.invincible > 0) ship.invincible--;

    // Update bullets
    bullets.forEach(b => { b.x += b.vx; b.y += b.vy; b.life--; });
    bullets = bullets.filter(b => b.life > 0 && b.x > -10 && b.x < canvas.width + 10 && b.y > -10 && b.y < canvas.height + 10);

    // Update asteroids (position + rotation)
    asteroids.forEach(a => { a.x += a.vx; a.y += a.vy; a.rotation += a.rotSpeed; });
    // Wrap asteroids
    asteroids.forEach(a => {
        if (a.x < -80) a.x = canvas.width + 60;
        if (a.x > canvas.width + 80) a.x = -60;
        if (a.y < -80) a.y = canvas.height + 60;
        if (a.y > canvas.height + 80) a.y = -60;
    });

    // Update particles
    particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.life--; p.vx *= 0.97; p.vy *= 0.97; });
    particles = particles.filter(p => p.life > 0);

    // Pulse stars
    stars.forEach(s => { s.pulse += 0.06; });

    // --- COLLISION DETECTION (Application Stage) ---

    // Bullet vs Asteroid
    bullets.forEach(b => {
        asteroids.forEach(a => {
            let dx = b.x - a.x, dy = b.y - a.y;
            if (Math.sqrt(dx * dx + dy * dy) < a.radius) {
                b.life = 0;
                spawnParticles(a.x, a.y, 15, "rgba(200,200,255,", 2);
                score += Math.floor(50 / (a.radius / 20));
                // Split large asteroids
                if (a.radius > 18) {
                    for (let i = 0; i < 2; i++) spawnAsteroid(a.radius * 0.55);
                    // nudge children near parent
                    let children = asteroids.slice(-2);
                    children.forEach(c => { c.x = a.x + (Math.random() - 0.5) * 20; c.y = a.y + (Math.random() - 0.5) * 20; });
                }
                a.radius = 0; // mark for removal
            }
        });
    });
    asteroids = asteroids.filter(a => a.radius > 0);

    // Ship vs Star (collect)
    stars.forEach(s => {
        if (s.collected) return;
        let dx = ship.x - s.x, dy = ship.y - s.y;
        if (Math.sqrt(dx * dx + dy * dy) < ship.radius + s.radius) {
            s.collected = true;
            score += 100;
            spawnParticles(s.x, s.y, 12, "rgba(255,255,100,", 1.5);
        }
    });
    stars = stars.filter(s => !s.collected);

    // Ship vs Asteroid (damage)
    if (ship.invincible <= 0) {
        asteroids.forEach(a => {
            let dx = ship.x - a.x, dy = ship.y - a.y;
            if (Math.sqrt(dx * dx + dy * dy) < ship.radius + a.radius * 0.7) {
                lives--;
                ship.invincible = 90;
                spawnParticles(ship.x, ship.y, 25, "rgba(255,80,80,", 2);
                if (lives <= 0) gameOver = true;
            }
        });
    }

    // Spawn logic
    if (stars.length < 3 + level) spawnStar();
    if (asteroids.length < 3 + level * 2 && frameCount % 60 === 0) spawnAsteroid();

    // Level up
    if (score >= level * 500) { level++; }

    // Update HUD
    document.getElementById("scoreDisplay").textContent = score;
    document.getElementById("livesDisplay").textContent = lives;
    document.getElementById("levelDisplay").textContent = level;
}


// ============================================================
// GEOMETRY STAGE — Transform model-space vertices to screen-space
// Applies rotation, translation, and scaling matrices.
// ============================================================

/**
 * GEOMETRY STAGE: Transform local/model-space vertices to world/screen-space.
 * This function applies a 2D transformation matrix:
 *   [cos(θ) -sin(θ)] [vx]   [tx]
 *   [sin(θ)  cos(θ)] [vy] + [ty]
 * 
 * @param {Array} vertices - Array of [x, y] in model space
 * @param {number} tx - Translation X (world position)
 * @param {number} ty - Translation Y (world position)
 * @param {number} angle - Rotation in radians
 * @param {number} scale - Uniform scale factor
 * @returns {Array} Transformed [x, y] pairs in screen space
 */
function transformVertices(vertices, tx, ty, angle, scale) {
    // GEOMETRY STAGE: Build rotation + scale matrix components
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;

    return vertices.map(([vx, vy]) => {
        // GEOMETRY STAGE: Apply rotation matrix then translate to world position
        return [
            vx * cos - vy * sin + tx,  // screen X
            vx * sin + vy * cos + ty   // screen Y
        ];
    });
}

/**
 * GEOMETRY STAGE: Compute the transformed vertices for the player ship.
 * Converts ship's local-space polygon to screen-space coordinates.
 */
function getShipScreenVertices() {
    highlightStage("geo");
    // GEOMETRY STAGE: Transform ship vertices from model space to world/screen space
    return transformVertices(ship.vertices, ship.x, ship.y, ship.angle, 1.0);
}

/**
 * GEOMETRY STAGE: Compute transformed vertices for an asteroid.
 * Each asteroid has its own rotation and position.
 */
function getAsteroidScreenVertices(asteroid) {
    // GEOMETRY STAGE: Transform asteroid local vertices using its rotation + position
    return transformVertices(asteroid.vertices, asteroid.x, asteroid.y, asteroid.rotation, 1.0);
}


// ============================================================
// RASTERIZATION STAGE — Convert geometry into pixels on the canvas
// Fills polygons, draws gradients, applies colors to the framebuffer.
// ============================================================

/** RASTERIZATION STAGE: Draw the deep space background */
function rasterizeBackground() {
    // RASTERIZATION: Clear the framebuffer
    ctx.fillStyle = "#05051a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // RASTERIZATION: Draw nebula blobs with radial gradients
    nebulae.forEach(n => {
        let grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
        grad.addColorStop(0, `hsla(${n.hue}, 70%, 40%, ${n.alpha})`);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    });

    // RASTERIZATION: Draw twinkling background stars as filled circles
    bgStars.forEach(s => {
        let alpha = s.brightness * (0.6 + 0.4 * Math.sin(frameCount * s.twinkleSpeed + s.phase));
        ctx.fillStyle = `rgba(220, 220, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });
}

/** RASTERIZATION STAGE: Rasterize a polygon from transformed screen-space vertices */
function rasterizePolygon(screenVerts, fillStyle, strokeStyle, lineWidth) {
    // RASTERIZATION: Convert vertex list into filled pixel region
    ctx.beginPath();
    ctx.moveTo(screenVerts[0][0], screenVerts[0][1]);
    for (let i = 1; i < screenVerts.length; i++) {
        ctx.lineTo(screenVerts[i][0], screenVerts[i][1]);
    }
    ctx.closePath();

    // RASTERIZATION: Fill the polygon pixels with color
    if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
    // RASTERIZATION: Stroke the polygon outline
    if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth || 2; ctx.stroke(); }
}

/** RASTERIZATION STAGE: Draw the player ship */
function rasterizeShip() {
    highlightStage("rast");

    // Get screen-space vertices from Geometry Stage
    let verts = getShipScreenVertices();

    // RASTERIZATION: Apply invincibility blink effect
    if (ship.invincible > 0 && Math.floor(ship.invincible / 4) % 2 === 0) return;

    // RASTERIZATION: Create gradient fill for the ship body
    let grad = ctx.createLinearGradient(verts[0][0], verts[0][1], verts[2][0], verts[2][1]);
    grad.addColorStop(0, "#00d4ff");
    grad.addColorStop(1, "#a855f7");

    // RASTERIZATION: Fill the ship polygon with gradient pixels
    rasterizePolygon(verts, grad, "#00d4ff", 1.5);

    // RASTERIZATION: Draw engine glow (radial gradient circle behind ship)
    if (keys["ArrowUp"] || keys["KeyW"]) {
        let ex = ship.x - Math.cos(ship.angle) * 20;
        let ey = ship.y - Math.sin(ship.angle) * 20;
        let glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14);
        glow.addColorStop(0, "rgba(255, 160, 50, 0.7)");
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ex, ey, 14, 0, Math.PI * 2);
        ctx.fill();
    }
}

/** RASTERIZATION STAGE: Draw all asteroids */
function rasterizeAsteroids() {
    asteroids.forEach(a => {
        // Get screen-space vertices from Geometry Stage
        let verts = getAsteroidScreenVertices(a);

        // RASTERIZATION: Fill asteroid polygon with rocky gradient
        let grad = ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, a.radius);
        grad.addColorStop(0, "#6a6a7a");
        grad.addColorStop(1, "#3a3a4a");

        rasterizePolygon(verts, grad, "#8888aa", 1.5);
    });
}

/** RASTERIZATION STAGE: Draw collectible stars */
function rasterizeStars() {
    stars.forEach(s => {
        let pulse = 0.7 + 0.3 * Math.sin(s.pulse);
        let r = s.radius * pulse;

        // RASTERIZATION: Draw star glow (radial gradient)
        let glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 3);
        glow.addColorStop(0, "rgba(255, 255, 100, 0.3)");
        glow.addColorStop(1, "transparent");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 3, 0, Math.PI * 2);
        ctx.fill();

        // RASTERIZATION: Draw star shape using line-to operations
        ctx.fillStyle = `rgba(255, 255, 80, ${0.8 + 0.2 * Math.sin(s.pulse)})`;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            // GEOMETRY STAGE (inline): Compute star point positions via rotation
            let outerAngle = (i * 2 * Math.PI / 5) - Math.PI / 2;
            let innerAngle = outerAngle + Math.PI / 5;
            if (i === 0) ctx.moveTo(s.x + Math.cos(outerAngle) * r, s.y + Math.sin(outerAngle) * r);
            else ctx.lineTo(s.x + Math.cos(outerAngle) * r, s.y + Math.sin(outerAngle) * r);
            ctx.lineTo(s.x + Math.cos(innerAngle) * r * 0.4, s.y + Math.sin(innerAngle) * r * 0.4);
        }
        ctx.closePath();
        ctx.fill();
    });
}

/** RASTERIZATION STAGE: Draw bullets */
function rasterizeBullets() {
    bullets.forEach(b => {
        // RASTERIZATION: Draw bullet as a glowing circle with gradient
        let grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 4);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.5, "#00d4ff");
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
    });
}

/** RASTERIZATION STAGE: Draw particles */
function rasterizeParticles() {
    particles.forEach(p => {
        let alpha = p.life / p.maxLife;
        // RASTERIZATION: Each particle is a filled circle with fading alpha
        ctx.fillStyle = p.color + alpha + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * alpha, 0, Math.PI * 2);
        ctx.fill();
    });
}

/** RASTERIZATION STAGE: Draw overlays (start screen, game over, pause) */
function rasterizeOverlay() {
    if (!gameStarted) {
        // RASTERIZATION: Semi-transparent overlay
        ctx.fillStyle = "rgba(5, 5, 26, 0.85)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#00d4ff";
        ctx.font = "bold 36px Orbitron, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SOLAR VOYAGER", canvas.width / 2, canvas.height / 2 - 50);
        ctx.fillStyle = "#a855f7";
        ctx.font = "18px 'Exo 2', sans-serif";
        ctx.fillText("Navigate • Collect Stars • Destroy Asteroids", canvas.width / 2, canvas.height / 2);
        ctx.fillStyle = "#8888bb";
        ctx.font = "14px 'Exo 2', sans-serif";
        ctx.fillText("Click to Start", canvas.width / 2, canvas.height / 2 + 40);
        ctx.textAlign = "start";
    } else if (gameOver) {
        ctx.fillStyle = "rgba(5, 5, 26, 0.85)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#ff6bcb";
        ctx.font = "bold 42px Orbitron, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 40);
        ctx.fillStyle = "#00d4ff";
        ctx.font = "22px 'Exo 2', sans-serif";
        ctx.fillText("Score: " + score, canvas.width / 2, canvas.height / 2 + 10);
        ctx.fillStyle = "#8888bb";
        ctx.font = "14px 'Exo 2', sans-serif";
        ctx.fillText("Click to Restart", canvas.width / 2, canvas.height / 2 + 50);
        ctx.textAlign = "start";
    } else if (paused) {
        ctx.fillStyle = "rgba(5, 5, 26, 0.7)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#a855f7";
        ctx.font = "bold 32px Orbitron, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
        ctx.textAlign = "start";
    }
}


// ============================================================
// PIPELINE STAGE INDICATOR — Highlights which stage is active
// ============================================================
function highlightStage(stage) {
    document.getElementById("stage-app").classList.toggle("active", stage === "app");
    document.getElementById("stage-geo").classList.toggle("active", stage === "geo");
    document.getElementById("stage-rast").classList.toggle("active", stage === "rast");
}


// ============================================================
// MAIN GAME LOOP — Executes the full pipeline each frame
// ============================================================
function resetGame() {
    score = 0; lives = 3; level = 1; gameOver = false;
    ship.x = canvas.width / 2; ship.y = canvas.height / 2;
    ship.angle = -Math.PI / 2; ship.speed = 0; ship.invincible = 90;
    asteroids = []; stars = []; bullets = []; particles = [];
    gameStarted = true;
}

function gameLoop() {
    // --- STAGE 1: APPLICATION ---
    // Process input, update physics, detect collisions, manage game state
    updateApplication();

    // --- STAGE 2 & 3: GEOMETRY + RASTERIZATION ---
    // Geometry transforms are called inside each rasterize function
    // (transformVertices converts model-space → screen-space)
    // Then rasterization fills the actual pixels on the canvas

    rasterizeBackground();   // RASTERIZATION: Clear & draw background
    rasterizeStars();        // GEOMETRY → RASTERIZATION: Star shapes
    rasterizeAsteroids();    // GEOMETRY → RASTERIZATION: Transform & draw asteroid polygons
    rasterizeBullets();      // RASTERIZATION: Draw bullet circles
    rasterizeParticles();    // RASTERIZATION: Draw particle effects
    rasterizeShip();         // GEOMETRY → RASTERIZATION: Transform & draw ship polygon
    rasterizeOverlay();      // RASTERIZATION: UI overlays

    requestAnimationFrame(gameLoop);
}

// Initialize and start
for (let i = 0; i < 5; i++) spawnAsteroid();
for (let i = 0; i < 3; i++) spawnStar();
gameLoop();
