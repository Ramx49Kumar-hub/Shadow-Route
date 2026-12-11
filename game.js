(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudElements = {
    level: document.getElementById("hud-level"),
    stealth: document.getElementById("hud-stealth"),
    time: document.getElementById("hud-time"),
  };

  const gameOverOverlay = document.getElementById("game-over-overlay");
  const gameOverTitle = document.getElementById("game-over-title");
  const gameOverSubtitle = document.getElementById("game-over-subtitle");
  const restartBtn = document.getElementById("restart-btn");

  // --- Input Manager ---
  const keys = new Set();

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    keys.add(key);
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
  });

  // --- Level Definitions (Levels 1 - 3) ---
  const outerWalls = [
    { x: 0, y: 0, w: 960, h: 20 },
    { x: 0, y: 520, w: 960, h: 20 },
    { x: 0, y: 0, w: 20, h: 540 },
    { x: 940, y: 0, w: 20, h: 540 },
  ];

  const levels = [
    {
      name: "First Shadow",
      spawn: { x: 85, y: 450 },
      exit: { x: 860, y: 100, r: 22 },
      walls: [
        { x: 260, y: 180, w: 36, h: 220 },
        { x: 520, y: 120, w: 36, h: 220 },
      ],
      shadowZones: [
        { x: 140, y: 370, w: 100, h: 110 },
        { x: 350, y: 210, w: 130, h: 120 },
        { x: 650, y: 110, w: 120, h: 110 },
      ],
      guards: [
        {
          x: 420,
          y: 120,
          radius: 12,
          speed: 55,
          angle: Math.PI / 2,
          visionRange: 175,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 420, y: 120 },
            { x: 420, y: 400 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Guard Patrol",
      spawn: { x: 80, y: 270 },
      exit: { x: 870, y: 270, r: 22 },
      walls: [
        { x: 220, y: 100, w: 34, h: 150 },
        { x: 220, y: 310, w: 34, h: 150 },
        { x: 480, y: 180, w: 34, h: 180 },
        { x: 700, y: 90, w: 34, h: 140 },
        { x: 700, y: 310, w: 34, h: 140 },
      ],
      shadowZones: [
        { x: 110, y: 110, w: 90, h: 100 },
        { x: 310, y: 360, w: 120, h: 100 },
        { x: 560, y: 100, w: 110, h: 100 },
        { x: 760, y: 360, w: 110, h: 100 },
      ],
      guards: [
        {
          x: 350,
          y: 120,
          radius: 12,
          speed: 90,
          angle: Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 350, y: 110 },
            { x: 350, y: 420 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 610,
          y: 410,
          radius: 12,
          speed: 95,
          angle: -Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 610, y: 420 },
            { x: 610, y: 120 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Dark Corridor",
      spawn: { x: 75, y: 460 },
      exit: { x: 875, y: 80, r: 22 },
      walls: [
        { x: 180, y: 120, w: 34, h: 320 },
        { x: 340, y: 20, w: 34, h: 340 },
        { x: 510, y: 180, w: 34, h: 340 },
        { x: 690, y: 20, w: 34, h: 340 },
        { x: 780, y: 380, w: 120, h: 32 },
      ],
      shadowZones: [
        { x: 70, y: 220, w: 90, h: 100 },
        { x: 230, y: 380, w: 90, h: 100 },
        { x: 230, y: 80, w: 90, h: 100 },
        { x: 400, y: 240, w: 90, h: 110 },
        { x: 570, y: 380, w: 95, h: 100 },
        { x: 570, y: 90, w: 95, h: 100 },
        { x: 760, y: 220, w: 110, h: 100 },
      ],
      guards: [
        {
          x: 270,
          y: 110,
          radius: 12,
          speed: 105,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 270, y: 90 },
            { x: 270, y: 450 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 440,
          y: 440,
          radius: 12,
          speed: 110,
          angle: -Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 440, y: 440 },
            { x: 440, y: 90 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 615,
          y: 100,
          radius: 12,
          speed: 115,
          angle: Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 615, y: 100 },
            { x: 615, y: 450 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
  ];

  let currentLevelIndex = 0;
  let walls = [];
  let shadowZones = [];
  let exitZone = { x: 860, y: 440, r: 22 };
  let guards = [];

  // --- Player State ---
  const player = {
    x: 90,
    y: 450,
    vx: 0,
    vy: 0,
    radius: 13,
    baseSpeed: 210,
    sneakSpeed: 115,
    accel: 14,
    angle: 0,
    inShadow: false,
    state: "idle", // "idle" | "walking"
    animTime: 0,
  };

  let elapsedSeconds = 0;
  let lastTimestamp = 0;
  let gameOver = false;
  let levelComplete = false;

  function loadLevel(index) {
    currentLevelIndex = index;
    const level = levels[currentLevelIndex];
    walls = [...outerWalls, ...level.walls];
    shadowZones = level.shadowZones;
    exitZone = { ...level.exit };
    guards = level.guards.map((g) => ({
      ...g,
      waypoints: g.waypoints.map((wp) => ({ ...wp })),
      animTime: 0,
      alerted: false,
    }));

    player.x = level.spawn.x;
    player.y = level.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.angle = 0;
    player.state = "idle";
    player.inShadow = false;

    elapsedSeconds = 0;
    gameOver = false;
    levelComplete = false;
    gameOverOverlay.classList.add("hidden");

    const levelNum = String(currentLevelIndex + 1).padStart(2, "0");
    hudElements.level.textContent = `${levelNum} / 20`;
  }

  function resetGame() {
    loadLevel(currentLevelIndex);
  }

  function triggerGameOver(title, subtitle) {
    gameOver = true;
    levelComplete = false;
    gameOverTitle.textContent = title;
    gameOverTitle.style.color = "#f87171";
    gameOverSubtitle.textContent = subtitle;
    restartBtn.textContent = "Restart Mission";
    gameOverOverlay.classList.remove("hidden");
  }

  function triggerLevelComplete() {
    gameOver = true;
    levelComplete = true;
    const isLastAvailable = currentLevelIndex >= levels.length - 1;
    gameOverTitle.textContent = isLastAvailable ? "ALL 3 LEVELS COMPLETE!" : "LEVEL COMPLETE!";
    gameOverTitle.style.color = "#34d399";
    gameOverSubtitle.textContent = isLastAvailable
      ? `Cleared ${levels[currentLevelIndex].name}. Ready to replay from Level 1.`
      : `Cleared ${levels[currentLevelIndex].name}. Proceed to Level ${currentLevelIndex + 2}.`;
    restartBtn.textContent = isLastAvailable ? "Play Again" : "Next Level";
    gameOverOverlay.classList.remove("hidden");
  }

  restartBtn.addEventListener("click", () => {
    if (levelComplete) {
      const nextIndex = currentLevelIndex >= levels.length - 1 ? 0 : currentLevelIndex + 1;
      loadLevel(nextIndex);
    } else {
      resetGame();
    }
  });

  window.addEventListener("keydown", (event) => {
    if (gameOver && event.key.toLowerCase() === "r") {
      resetGame();
    }
  });

  // --- Collision Helpers ---
  function circleRectCollides(cx, cy, cr, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function isPointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    const steps = 16;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (isPointInRect(px, py, rect)) return true;
    }
    return false;
  }

  function getGuardBeamAngle(guard) {
    const sweep = Math.sin((guard.animTime || 0) * 0.45) * 0.14;
    return guard.angle + sweep;
  }

  function canGuardSeePlayer(guard) {
    if (player.inShadow) return false;

    const dx = player.x - guard.x;
    const dy = player.y - guard.y;
    const dist = Math.hypot(dx, dy);
    if (dist > guard.visionRange) return false;

    const beamAngle = getGuardBeamAngle(guard);
    const angleToPlayer = Math.atan2(dy, dx);
    let angleDiff = angleToPlayer - beamAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > guard.visionHalfAngle) return false;

    return !walls.some((wall) => segmentIntersectsRect(guard.x, guard.y, player.x, player.y, wall));
  }

  function updateGuards(dt) {
    let anyAlerted = false;
    for (const guard of guards) {
      const target = guard.waypoints[guard.targetIndex];
      const dx = target.x - guard.x;
      const dy = target.y - guard.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        guard.targetIndex = (guard.targetIndex + 1) % guard.waypoints.length;
      } else {
        const targetAngle = Math.atan2(dy, dx);
        guard.angle = lerpAngle(guard.angle, targetAngle, Math.min(1, 8 * dt));
        guard.x += (dx / dist) * guard.speed * dt;
        guard.y += (dy / dist) * guard.speed * dt;
      }

      guard.animTime = (guard.animTime || 0) + dt * 7;
      guard.alerted = canGuardSeePlayer(guard);
      if (guard.alerted) anyAlerted = true;
    }
    return anyAlerted;
  }

  function lerpAngle(current, target, t) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * t;
  }

  // --- Update ---
  function update(dt) {
    if (gameOver) return;
    elapsedSeconds += dt;

    let moveX = 0;
    let moveY = 0;

    if (keys.has("w") || keys.has("arrowup")) moveY -= 1;
    if (keys.has("s") || keys.has("arrowdown")) moveY += 1;
    if (keys.has("a") || keys.has("arrowleft")) moveX -= 1;
    if (keys.has("d") || keys.has("arrowright")) moveX += 1;

    const hasInput = moveX !== 0 || moveY !== 0;
    if (hasInput) {
      const length = Math.hypot(moveX, moveY);
      moveX /= length;
      moveY /= length;
      const targetAngle = Math.atan2(moveY, moveX);
      player.angle = lerpAngle(player.angle, targetAngle, Math.min(1, 14 * dt));
    }

    const isSneaking = keys.has("shift");
    const speed = isSneaking ? player.sneakSpeed : player.baseSpeed;
    const targetVx = moveX * speed;
    const targetVy = moveY * speed;
    const blend = Math.min(1, player.accel * dt);

    player.vx += (targetVx - player.vx) * blend;
    player.vy += (targetVy - player.vy) * blend;

    if (Math.hypot(player.vx, player.vy) < 2 && !hasInput) {
      player.vx = 0;
      player.vy = 0;
    }

    player.state = Math.hypot(player.vx, player.vy) > 8 ? "walking" : "idle";
    player.animTime += dt * (player.state === "walking" ? (isSneaking ? 6 : 10) : 2.5);

    // Move X and resolve wall & boundary collisions
    const nextX = Math.max(
      player.radius,
      Math.min(canvas.width - player.radius, player.x + player.vx * dt)
    );
    if (!walls.some((wall) => circleRectCollides(nextX, player.y, player.radius, wall))) {
      player.x = nextX;
    } else {
      player.vx = 0;
    }

    // Move Y and resolve wall & boundary collisions
    const nextY = Math.max(
      player.radius,
      Math.min(canvas.height - player.radius, player.y + player.vy * dt)
    );
    if (!walls.some((wall) => circleRectCollides(player.x, nextY, player.radius, wall))) {
      player.y = nextY;
    } else {
      player.vy = 0;
    }

    player.inShadow = shadowZones.some((zone) => isPointInRect(player.x, player.y, zone));
    const isDetected = updateGuards(dt);
    const touchedGuard = guards.some((guard) => {
      const hit = Math.hypot(player.x - guard.x, player.y - guard.y) < player.radius + guard.radius;
      if (hit) guard.alerted = true;
      return hit;
    });

    if (touchedGuard) {
      triggerGameOver("CAUGHT!", "You collided with a security guard.");
    } else if (isDetected) {
      triggerGameOver("DETECTED!", "You were spotted in a guard's flashlight beam.");
    } else if (
      Math.hypot(player.x - exitZone.x, player.y - exitZone.y) <
      player.radius + exitZone.r * 0.85
    ) {
      triggerLevelComplete();
    }

    updateHud(isDetected || touchedGuard);
  }

  function updateHud(isDetected) {
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsedSeconds % 60)).padStart(2, "0");
    hudElements.time.textContent = `${mins}:${secs}`;

    if (player.inShadow) {
      hudElements.stealth.textContent = "SAFE";
      hudElements.stealth.className = "hud-value status-safe";
    } else if (isDetected) {
      hudElements.stealth.textContent = "EXPOSED";
      hudElements.stealth.className = "hud-value status-exposed";
    } else {
      hudElements.stealth.textContent = "EXPOSED";
      hudElements.stealth.className = "hud-value status-exposed";
    }
  }

  // --- Render ---
  function drawGrid() {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
    ctx.lineWidth = 1;
    const step = 40;

    for (let x = step; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    for (let y = step; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }

  function drawShadowZones() {
    const glowPulse = 0.75 + 0.25 * Math.sin(elapsedSeconds * 2.5);

    for (const zone of shadowZones) {
      ctx.save();
      // Deep shadow fill
      ctx.fillStyle = "rgba(4, 12, 28, 0.78)";
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h);

      // Glowing blue inner aura
      ctx.shadowColor = "rgba(56, 189, 248, 0.75)";
      ctx.shadowBlur = 16 * glowPulse;
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 * glowPulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);

      // Subtle dashed inner border
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(zone.x + 4, zone.y + 4, zone.w - 8, zone.h - 8);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function castVisionRay(ox, oy, angle, maxDist) {
    const step = 6;
    for (let d = step; d <= maxDist; d += step) {
      const px = ox + Math.cos(angle) * d;
      const py = oy + Math.sin(angle) * d;
      if (walls.some((wall) => isPointInRect(px, py, wall))) {
        return { x: px, y: py };
      }
    }
    return { x: ox + Math.cos(angle) * maxDist, y: oy + Math.sin(angle) * maxDist };
  }

  function drawGuards() {
    for (const guard of guards) {
      ctx.save();
      const beamAngle = getGuardBeamAngle(guard);
      const rays = 32;
      const startAngle = beamAngle - guard.visionHalfAngle;
      const endAngle = beamAngle + guard.visionHalfAngle;

      // Smooth radial lighting for the flashlight beam
      const beamGrad = ctx.createRadialGradient(
        guard.x,
        guard.y,
        6,
        guard.x,
        guard.y,
        guard.visionRange
      );
      if (guard.alerted) {
        beamGrad.addColorStop(0, "rgba(248, 113, 113, 0.55)");
        beamGrad.addColorStop(0.6, "rgba(239, 68, 68, 0.25)");
        beamGrad.addColorStop(1, "rgba(239, 68, 68, 0.02)");
      } else {
        beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.42)");
        beamGrad.addColorStop(0.55, "rgba(250, 204, 21, 0.16)");
        beamGrad.addColorStop(1, "rgba(250, 204, 21, 0.01)");
      }

      ctx.beginPath();
      ctx.moveTo(guard.x, guard.y);
      for (let i = 0; i <= rays; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / rays;
        const hit = castVisionRay(guard.x, guard.y, a, guard.visionRange);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();
      ctx.fillStyle = beamGrad;
      ctx.fill();

      // Animated guard body
      const stride = Math.sin(guard.animTime || 0) * 1.4;
      ctx.translate(guard.x, guard.y);
      ctx.save();
      ctx.rotate(beamAngle);
      ctx.translate(0, stride);

      ctx.beginPath();
      ctx.arc(0, 0, guard.radius, 0, Math.PI * 2);
      ctx.fillStyle = guard.alerted ? "#ef4444" : "#f59e0b";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fef3c7";
      ctx.stroke();

      // Flashlight lens glow
      ctx.beginPath();
      ctx.arc(guard.radius * 0.55, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = guard.alerted ? "#fecaca" : "#fef08a";
      ctx.fill();
      ctx.restore();

      // Alert indicator (!)
      if (guard.alerted) {
        ctx.fillStyle = "#ef4444";
        ctx.font = "700 16px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", 0, -guard.radius - 8);
      }

      ctx.restore();
    }
  }

  function drawExitZone() {
    const pulse = 0.65 + 0.35 * Math.sin(elapsedSeconds * 3);
    ctx.save();
    ctx.beginPath();
    ctx.arc(exitZone.x, exitZone.y, exitZone.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(52, 211, 153, ${0.14 * pulse})`;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.7 * pulse})`;
    ctx.stroke();

    ctx.fillStyle = "#34d399";
    ctx.font = "600 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", exitZone.x, exitZone.y + 3.5);
    ctx.restore();
  }

  function drawWalls() {
    for (const wall of walls) {
      ctx.fillStyle = "#16202e";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle idle breathing or walking stride animation
    const isWalking = player.state === "walking";
    const pulseScale = isWalking
      ? 1 + Math.sin(player.animTime) * 0.04
      : 1 + Math.sin(player.animTime) * 0.025;
    const strideOffset = isWalking ? Math.sin(player.animTime) * 1.6 : 0;

    // Subtle stealth aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, player.radius * 2.5);
    aura.addColorStop(0, player.inShadow ? "rgba(56, 189, 248, 0.22)" : "rgba(56, 189, 248, 0.35)");
    aura.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Facing indicator & animated body
    ctx.rotate(player.angle);
    ctx.scale(pulseScale, 2 - pulseScale);
    ctx.translate(0, strideOffset);

    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = player.inShadow ? "#1e3a5f" : "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e0f2fe";
    ctx.stroke();

    // Direction visor
    ctx.beginPath();
    ctx.arc(player.radius * 0.45, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#082f49";
    ctx.fill();

    ctx.restore();
  }

  function drawGameOver() {
    if (!gameOver) return;
    ctx.save();
    ctx.fillStyle = "rgba(5, 7, 10, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f87171";
    ctx.font = "700 32px Segoe UI, sans-serif";
    ctx.fillText("DETECTED! CAUGHT BY GUARD", canvas.width / 2, canvas.height / 2 - 12);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 15px Segoe UI, sans-serif";
    ctx.fillText("Press R to Restart", canvas.width / 2, canvas.height / 2 + 22);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawShadowZones();
    drawExitZone();
    drawGuards();
    drawWalls();
    drawPlayer();
  }

  // --- Main Loop ---
  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  loadLevel(0);
  requestAnimationFrame(gameLoop);
})();
