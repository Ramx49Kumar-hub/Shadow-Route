(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudElements = {
    level: document.getElementById("hud-level"),
    stealth: document.getElementById("hud-stealth"),
    time: document.getElementById("hud-time"),
  };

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

  // --- Level Geometry (Foundation Room) ---
  const walls = [
    // Outer boundary
    { x: 0, y: 0, w: 960, h: 20 },
    { x: 0, y: 520, w: 960, h: 20 },
    { x: 0, y: 0, w: 20, h: 540 },
    { x: 940, y: 0, w: 20, h: 540 },
    // Interior stealth cover
    { x: 180, y: 110, w: 36, h: 180 },
    { x: 350, y: 240, w: 200, h: 32 },
    { x: 640, y: 100, w: 36, h: 220 },
    { x: 640, y: 380, w: 180, h: 32 },
  ];

  const shadowZones = [
    { x: 60, y: 60, w: 110, h: 130 },
    { x: 240, y: 320, w: 140, h: 120 },
    { x: 480, y: 70, w: 130, h: 110 },
    { x: 730, y: 210, w: 150, h: 130 },
  ];

  const exitZone = { x: 860, y: 440, r: 22 };

  // --- Player State ---
  const player = {
    x: 90,
    y: 450,
    radius: 13,
    baseSpeed: 210,
    sneakSpeed: 115,
    angle: 0,
    inShadow: false,
  };

  let elapsedSeconds = 0;
  let lastTimestamp = 0;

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

  // --- Update ---
  function update(dt) {
    elapsedSeconds += dt;

    let moveX = 0;
    let moveY = 0;

    if (keys.has("w") || keys.has("arrowup")) moveY -= 1;
    if (keys.has("s") || keys.has("arrowdown")) moveY += 1;
    if (keys.has("a") || keys.has("arrowleft")) moveX -= 1;
    if (keys.has("d") || keys.has("arrowright")) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const length = Math.hypot(moveX, moveY);
      moveX /= length;
      moveY /= length;
      player.angle = Math.atan2(moveY, moveX);
    }

    const isSneaking = keys.has("shift");
    const speed = isSneaking ? player.sneakSpeed : player.baseSpeed;

    // Move X and resolve wall collisions
    const nextX = player.x + moveX * speed * dt;
    if (!walls.some((wall) => circleRectCollides(nextX, player.y, player.radius, wall))) {
      player.x = nextX;
    }

    // Move Y and resolve wall collisions
    const nextY = player.y + moveY * speed * dt;
    if (!walls.some((wall) => circleRectCollides(player.x, nextY, player.radius, wall))) {
      player.y = nextY;
    }

    player.inShadow = shadowZones.some((zone) => isPointInRect(player.x, player.y, zone));

    updateHud(isSneaking);
  }

  function updateHud(isSneaking) {
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsedSeconds % 60)).padStart(2, "0");
    hudElements.time.textContent = `${mins}:${secs}`;

    if (player.inShadow) {
      hudElements.stealth.textContent = "SHADOWED";
    } else if (isSneaking) {
      hudElements.stealth.textContent = "SNEAKING";
    } else {
      hudElements.stealth.textContent = "HIDDEN";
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
    for (const zone of shadowZones) {
      ctx.fillStyle = "rgba(2, 6, 14, 0.65)";
      ctx.fillRect(zone.x, zone.y, zone.w, zone.h);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);
      ctx.setLineDash([]);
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

    // Subtle stealth aura
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, player.radius * 2.5);
    aura.addColorStop(0, player.inShadow ? "rgba(56, 189, 248, 0.22)" : "rgba(56, 189, 248, 0.35)");
    aura.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Facing indicator
    ctx.rotate(player.angle);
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

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawShadowZones();
    drawExitZone();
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

  requestAnimationFrame(gameLoop);
})();
