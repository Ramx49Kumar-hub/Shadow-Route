(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const hudElements = {
    level: document.getElementById("hud-level"),
    stealth: document.getElementById("hud-stealth"),
    energy: document.getElementById("hud-energy"),
    score: document.getElementById("hud-score"),
    best: document.getElementById("hud-best"),
    time: document.getElementById("hud-time"),
  };

  const gameOverOverlay = document.getElementById("game-over-overlay");
  const gameOverTitle = document.getElementById("game-over-title");
  const gameOverSubtitle = document.getElementById("game-over-subtitle");
  const restartBtn = document.getElementById("restart-btn");
  const muteBtn = document.getElementById("mute-btn");
  const pauseBtn = document.getElementById("pause-btn");

  const mainMenuOverlay = document.getElementById("main-menu-overlay");
  const levelSelectOverlay = document.getElementById("level-select-overlay");
  const settingsOverlay = document.getElementById("settings-overlay");
  const howtoOverlay = document.getElementById("howto-overlay");
  const pauseOverlay = document.getElementById("pause-overlay");
  const levelGrid = document.getElementById("level-grid");

  const btnPlay = document.getElementById("btn-play");
  const btnLevels = document.getElementById("btn-levels");
  const btnSettings = document.getElementById("btn-settings");
  const btnHowto = document.getElementById("btn-howto");
  const btnLevelsBack = document.getElementById("btn-levels-back");
  const btnSettingsMusic = document.getElementById("btn-settings-music");
  const btnSettingsSfx = document.getElementById("btn-settings-sfx");
  const btnSettingsMotion = document.getElementById("btn-settings-motion");
  const musicVolumeSlider = document.getElementById("music-volume");
  const sfxVolumeSlider = document.getElementById("sfx-volume");
  const btnResetProgress = document.getElementById("btn-reset-progress");
  const btnSettingsBack = document.getElementById("btn-settings-back");
  const btnHowtoBack = document.getElementById("btn-howto-back");
  const btnResume = document.getElementById("btn-resume");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  // --- Lightweight Web Audio Engine ---
  const AUDIO_KEY = "shadowRouteAudio";
  let audioCtx = null;
  let bgmInterval = null;
  let stepSoundTimer = 0;

  function loadAudioPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore malformed storage
    }
    return {
      isMuted: false,
      musicEnabled: true,
      sfxEnabled: true,
      musicVolume: 0.7,
      sfxVolume: 0.8,
    };
  }

  const audioPrefs = loadAudioPrefs();
  let isMuted = Boolean(audioPrefs.isMuted);
  let musicEnabled = audioPrefs.musicEnabled !== false;
  let sfxEnabled = audioPrefs.sfxEnabled !== false;
  let musicVolume = typeof audioPrefs.musicVolume === "number" ? audioPrefs.musicVolume : 0.7;
  let sfxVolume = typeof audioPrefs.sfxVolume === "number" ? audioPrefs.sfxVolume : 0.8;

  function saveAudioPrefs() {
    localStorage.setItem(
      AUDIO_KEY,
      JSON.stringify({ isMuted, musicEnabled, sfxEnabled, musicVolume, sfxVolume })
    );
  }

  let reducedMotion =
    localStorage.getItem("shadowRouteReducedMotion") === "true" ||
    (localStorage.getItem("shadowRouteReducedMotion") === null &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function syncAudioUI() {
    muteBtn.textContent = isMuted ? "🔇" : "🔊";
    btnSettingsMusic.textContent = musicEnabled ? "ON" : "OFF";
    btnSettingsSfx.textContent = sfxEnabled ? "ON" : "OFF";
    btnSettingsMotion.textContent = reducedMotion ? "ON" : "OFF";
    musicVolumeSlider.value = String(Math.round(musicVolume * 100));
    sfxVolumeSlider.value = String(Math.round(sfxVolume * 100));
  }
  syncAudioUI();

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (audioCtx && !bgmInterval) {
      startBackgroundMusic();
    }
  }

  function playTone(freq, duration, type = "sine", volume = 0.08, delay = 0, isMusic = false) {
    if (isMuted || !audioCtx) return;
    if (isMusic && (!musicEnabled || musicVolume <= 0)) return;
    if (!isMusic && (!sfxEnabled || sfxVolume <= 0)) return;

    const scaledVol = volume * (isMusic ? musicVolume : sfxVolume);
    if (scaledVol <= 0.001) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(scaledVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function startBackgroundMusic() {
    const gameplayNotes = [110, 110, 130.81, 98];
    const menuNotes = [98, 110, 123.47, 110];
    let step = 0;
    bgmInterval = setInterval(() => {
      if (document.hidden || isMuted || !musicEnabled || !audioCtx) return;
      const inMenuOrPause = inMenu || isPaused || gameOver;
      const notes = inMenuOrPause ? menuNotes : gameplayNotes;
      const vol = inMenuOrPause ? 0.022 : 0.04;
      playTone(notes[step % notes.length], 0.5, "triangle", vol, 0, true);
      step++;
    }, 650);
  }

  function playUiClickSfx() {
    playTone(420, 0.04, "sine", 0.04);
  }

  function playStepSfx(isSneaking) {
    playTone(isSneaking ? 140 : 190, 0.05, "sine", isSneaking ? 0.02 : 0.035);
  }

  function playDetectSfx() {
    playTone(540, 0.12, "sawtooth", 0.07);
  }

  function playLevelCompleteSfx() {
    playTone(523.25, 0.14, "sine", 0.08, 0);
    playTone(659.25, 0.14, "sine", 0.08, 0.09);
    playTone(783.99, 0.18, "sine", 0.08, 0.18);
    playTone(1046.5, 0.28, "sine", 0.09, 0.27);
  }

  function playGameOverSfx() {
    playTone(220, 0.18, "sawtooth", 0.08, 0);
    playTone(164.81, 0.3, "sawtooth", 0.08, 0.15);
  }

  muteBtn.addEventListener("click", () => {
    ensureAudio();
    isMuted = !isMuted;
    saveAudioPrefs();
    syncAudioUI();
  });

  // --- Input Manager ---
  const keys = new Set();

  window.addEventListener("keydown", (event) => {
    ensureAudio();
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
    {
      name: "Moving Lights",
      spawn: { x: 80, y: 450 },
      exit: { x: 870, y: 95, r: 22 },
      walls: [
        { x: 240, y: 120, w: 36, h: 190 },
        { x: 480, y: 220, w: 36, h: 200 },
        { x: 700, y: 100, w: 36, h: 180 },
      ],
      shadowZones: [
        { x: 110, y: 340, w: 100, h: 110 },
        { x: 320, y: 140, w: 110, h: 110 },
        { x: 560, y: 340, w: 110, h: 110 },
        { x: 760, y: 180, w: 110, h: 110 },
      ],
      spotlights: [
        { x: 300, y: 310, angle: 0, angularSpeed: 1.15, range: 210, halfAngle: Math.PI / 7 },
        { x: 540, y: 140, angle: Math.PI, angularSpeed: -1.35, range: 220, halfAngle: Math.PI / 7 },
        { x: 760, y: 390, angle: -Math.PI / 2, angularSpeed: 1.25, range: 200, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 420,
          y: 420,
          radius: 12,
          speed: 85,
          angle: 0,
          visionRange: 170,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 350, y: 420 },
            { x: 620, y: 420 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Silent Steps",
      useEnergy: true,
      spawn: { x: 80, y: 270 },
      exit: { x: 875, y: 270, r: 22 },
      walls: [
        { x: 210, y: 80, w: 34, h: 170 },
        { x: 210, y: 310, w: 34, h: 150 },
        { x: 460, y: 140, w: 34, h: 260 },
        { x: 710, y: 70, w: 34, h: 160 },
        { x: 710, y: 310, w: 34, h: 160 },
      ],
      shadowZones: [
        { x: 100, y: 90, w: 90, h: 100 },
        { x: 300, y: 220, w: 110, h: 110 },
        { x: 540, y: 90, w: 110, h: 100 },
        { x: 540, y: 350, w: 110, h: 100 },
        { x: 770, y: 100, w: 100, h: 100 },
      ],
      guards: [
        {
          x: 340,
          y: 110,
          radius: 12,
          speed: 95,
          angle: Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 340, y: 100 },
            { x: 340, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 610,
          y: 430,
          radius: 12,
          speed: 100,
          angle: -Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 610, y: 430 },
            { x: 610, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Double Trouble",
      spawn: { x: 80, y: 455 },
      exit: { x: 870, y: 85, r: 22 },
      walls: [
        { x: 200, y: 140, w: 34, h: 240 },
        { x: 380, y: 80, w: 180, h: 32 },
        { x: 380, y: 380, w: 180, h: 32 },
        { x: 680, y: 140, w: 34, h: 260 },
      ],
      shadowZones: [
        { x: 80, y: 190, w: 95, h: 110 },
        { x: 280, y: 410, w: 100, h: 90 },
        { x: 420, y: 210, w: 110, h: 110 },
        { x: 580, y: 90, w: 90, h: 100 },
        { x: 760, y: 320, w: 110, h: 110 },
      ],
      guards: [
        {
          x: 280,
          y: 140,
          radius: 12,
          speed: 105,
          angle: 0,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 280, y: 140 },
            { x: 610, y: 140 },
            { x: 610, y: 330 },
            { x: 280, y: 330 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 780,
          y: 130,
          radius: 12,
          speed: 115,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 780, y: 130 },
            { x: 780, y: 440 },
            { x: 540, y: 440 },
            { x: 780, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Broken Shadows",
      spawn: { x: 80, y: 455 },
      exit: { x: 870, y: 90, r: 22 },
      walls: [
        { x: 240, y: 120, w: 34, h: 240 },
        { x: 480, y: 160, w: 34, h: 260 },
        { x: 700, y: 90, w: 34, h: 240 },
      ],
      shadowZones: [
        { x: 100, y: 310, w: 100, h: 110, flickerPeriod: 4.5, phase: 0 },
        { x: 310, y: 140, w: 110, h: 110, flickerPeriod: 4.0, phase: 1.5 },
        { x: 310, y: 360, w: 110, h: 100, flickerPeriod: 4.0, phase: 3.0 },
        { x: 550, y: 200, w: 110, h: 110, flickerPeriod: 3.8, phase: 0.8 },
        { x: 760, y: 220, w: 110, h: 110, flickerPeriod: 4.2, phase: 2.2 },
      ],
      guards: [
        {
          x: 360,
          y: 110,
          radius: 12,
          speed: 95,
          angle: Math.PI / 2,
          visionRange: 190,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 360, y: 100 },
            { x: 360, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 600,
          y: 430,
          radius: 12,
          speed: 105,
          angle: -Math.PI / 2,
          visionRange: 190,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 600, y: 430 },
            { x: 600, y: 110 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Security Room",
      spawn: { x: 80, y: 270 },
      exit: { x: 875, y: 270, r: 22 },
      walls: [
        { x: 220, y: 120, w: 34, h: 120 },
        { x: 220, y: 300, w: 34, h: 120 },
        { x: 470, y: 80, w: 34, h: 160 },
        { x: 470, y: 300, w: 34, h: 160 },
        { x: 710, y: 140, w: 34, h: 260 },
      ],
      shadowZones: [
        { x: 110, y: 110, w: 90, h: 90 },
        { x: 310, y: 220, w: 105, h: 105 },
        { x: 560, y: 100, w: 105, h: 100 },
        { x: 560, y: 340, w: 105, h: 100 },
      ],
      cameras: [
        { x: 254, y: 130, baseAngle: 0.3, sweepAmp: 0.75, speed: 1.4, range: 210, halfAngle: Math.PI / 7 },
        { x: 504, y: 440, baseAngle: -0.4, sweepAmp: 0.85, speed: 1.6, range: 220, halfAngle: Math.PI / 7 },
        { x: 744, y: 150, baseAngle: 0.35, sweepAmp: 0.8, speed: 1.5, range: 205, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 360,
          y: 110,
          radius: 12,
          speed: 95,
          angle: Math.PI / 2,
          visionRange: 180,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 360, y: 100 },
            { x: 360, y: 430 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "The Maze",
      spawn: { x: 70, y: 465 },
      exit: { x: 880, y: 75, r: 22 },
      walls: [
        { x: 160, y: 100, w: 30, h: 340 },
        { x: 160, y: 100, w: 180, h: 30 },
        { x: 310, y: 100, w: 30, h: 250 },
        { x: 310, y: 420, w: 220, h: 30 },
        { x: 460, y: 180, w: 30, h: 240 },
        { x: 460, y: 180, w: 180, h: 30 },
        { x: 610, y: 20, w: 30, h: 160 },
        { x: 640, y: 310, w: 180, h: 30 },
        { x: 790, y: 120, w: 30, h: 220 },
      ],
      shadowZones: [
        { x: 70, y: 210, w: 75, h: 90 },
        { x: 215, y: 350, w: 80, h: 85 },
        { x: 215, y: 160, w: 80, h: 85 },
        { x: 365, y: 250, w: 80, h: 90 },
        { x: 515, y: 350, w: 85, h: 85 },
        { x: 520, y: 70, w: 80, h: 85 },
        { x: 685, y: 180, w: 85, h: 95 },
      ],
      guards: [
        {
          x: 245,
          y: 140,
          radius: 12,
          speed: 105,
          angle: Math.PI / 2,
          visionRange: 175,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 245, y: 140 },
            { x: 245, y: 460 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 390,
          y: 380,
          radius: 12,
          speed: 110,
          angle: -Math.PI / 2,
          visionRange: 180,
          visionHalfAngle: Math.PI / 5,
          waypoints: [
            { x: 390, y: 380 },
            { x: 390, y: 90 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 700,
          y: 440,
          radius: 12,
          speed: 115,
          angle: -Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 700, y: 440 },
            { x: 700, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Night Escape",
      spawn: { x: 70, y: 465 },
      exit: { x: 885, y: 75, r: 22 },
      walls: [
        // Dark city blocks & alleyways
        { x: 160, y: 300, w: 120, h: 120 },
        { x: 180, y: 90, w: 100, h: 120 },
        { x: 370, y: 200, w: 130, h: 140 },
        { x: 380, y: 20, w: 30, h: 110 },
        { x: 580, y: 360, w: 130, h: 110 },
        { x: 600, y: 110, w: 110, h: 130 },
        { x: 790, y: 210, w: 40, h: 180 },
      ],
      shadowZones: [
        { x: 65, y: 230, w: 75, h: 85 },
        { x: 200, y: 225, w: 85, h: 65 },
        { x: 300, y: 405, w: 90, h: 85 },
        { x: 390, y: 365, w: 95, h: 85 },
        { x: 515, y: 150, w: 75, h: 90 },
        { x: 620, y: 260, w: 90, h: 85 },
        { x: 735, y: 110, w: 85, h: 85 },
      ],
      spotlights: [
        { x: 335, y: 150, angle: 0.4, angularSpeed: 1.4, range: 205, halfAngle: Math.PI / 7.5 },
        { x: 745, y: 420, angle: -Math.PI / 2, angularSpeed: -1.45, range: 210, halfAngle: Math.PI / 7.5 },
      ],
      cameras: [
        { x: 280, y: 150, baseAngle: 0.2, sweepAmp: 0.8, speed: 1.6, range: 200, halfAngle: Math.PI / 7 },
        { x: 710, y: 175, baseAngle: 0.35, sweepAmp: 0.85, speed: 1.7, range: 205, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 325,
          y: 380,
          radius: 12,
          speed: 115,
          angle: -Math.PI / 2,
          visionRange: 190,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 325, y: 380 },
            { x: 325, y: 85 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 540,
          y: 95,
          radius: 12,
          speed: 120,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 540, y: 95 },
            { x: 540, y: 455 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 855,
          y: 440,
          radius: 12,
          speed: 125,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 855, y: 440 },
            { x: 855, y: 160 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Laser Shadows",
      spawn: { x: 75, y: 460 },
      exit: { x: 880, y: 80, r: 22 },
      walls: [
        { x: 200, y: 120, w: 34, h: 280 },
        { x: 430, y: 80, w: 34, h: 300 },
        { x: 670, y: 150, w: 34, h: 290 },
      ],
      shadowZones: [
        { x: 85, y: 210, w: 90, h: 100 },
        { x: 260, y: 360, w: 110, h: 100 },
        { x: 270, y: 100, w: 110, h: 100 },
        { x: 500, y: 230, w: 115, h: 105 },
        { x: 740, y: 340, w: 110, h: 100 },
      ],
      lasers: [
        { baseX: 234, baseY: 160, length: 196, axis: "x", moveAxis: "y", amp: 110, speed: 1.8, phase: 0 },
        { baseX: 464, baseY: 260, length: 206, axis: "x", moveAxis: "y", amp: 130, speed: 2.1, phase: 1.4 },
        { baseX: 704, baseY: 220, length: 236, axis: "x", moveAxis: "y", amp: 120, speed: 2.2, phase: 0.7 },
      ],
      guards: [
        {
          x: 330,
          y: 120,
          radius: 12,
          speed: 115,
          angle: Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 330, y: 110 },
            { x: 330, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 565,
          y: 440,
          radius: 12,
          speed: 120,
          angle: -Math.PI / 2,
          visionRange: 190,
          visionHalfAngle: Math.PI / 4.8,
          waypoints: [
            { x: 565, y: 440 },
            { x: 565, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Power Failure",
      powerFailurePeriod: 5.0,
      spawn: { x: 75, y: 270 },
      exit: { x: 880, y: 270, r: 22 },
      walls: [
        { x: 210, y: 90, w: 34, h: 150 },
        { x: 210, y: 310, w: 34, h: 150 },
        { x: 470, y: 150, w: 34, h: 240 },
        { x: 720, y: 80, w: 34, h: 150 },
        { x: 720, y: 310, w: 34, h: 150 },
      ],
      shadowZones: [
        { x: 95, y: 100, w: 95, h: 100, powerLinked: true },
        { x: 300, y: 360, w: 120, h: 105, powerLinked: true },
        { x: 300, y: 80, w: 120, h: 105, powerLinked: true },
        { x: 550, y: 210, w: 120, h: 120, powerLinked: true },
        { x: 775, y: 100, w: 105, h: 100, powerLinked: true },
      ],
      cameras: [
        { x: 244, y: 110, baseAngle: 0.3, sweepAmp: 0.85, speed: 1.7, range: 215, halfAngle: Math.PI / 7 },
        { x: 504, y: 370, baseAngle: -0.35, sweepAmp: 0.85, speed: 1.8, range: 215, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 360,
          y: 100,
          radius: 12,
          speed: 120,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 360, y: 95 },
            { x: 360, y: 445 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 615,
          y: 440,
          radius: 12,
          speed: 125,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 615, y: 440 },
            { x: 615, y: 95 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Frozen Patrol",
      spawn: { x: 70, y: 460 },
      exit: { x: 880, y: 80, r: 22 },
      walls: [
        { x: 190, y: 120, w: 30, h: 280 },
        { x: 380, y: 40, w: 30, h: 220 },
        { x: 380, y: 340, w: 30, h: 160 },
        { x: 600, y: 110, w: 30, h: 290 },
        { x: 770, y: 210, w: 30, h: 250 },
      ],
      shadowZones: [
        { x: 85, y: 210, w: 60, h: 110 },
        { x: 255, y: 410, w: 95, h: 55 },
        { x: 260, y: 90, w: 60, h: 120 },
        { x: 450, y: 250, w: 110, h: 55 },
        { x: 665, y: 380, w: 60, h: 100 },
        { x: 665, y: 110, w: 60, h: 105 },
      ],
      guards: [
        {
          x: 280,
          y: 160,
          radius: 12,
          speed: 135,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 280, y: 150 },
            { x: 280, y: 370 },
            { x: 345, y: 260 },
            { x: 250, y: 260 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 500,
          y: 110,
          radius: 12,
          speed: 140,
          angle: Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 500, y: 110 },
            { x: 500, y: 430 },
            { x: 440, y: 310 },
            { x: 560, y: 180 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 840,
          y: 440,
          radius: 12,
          speed: 145,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 840, y: 440 },
            { x: 840, y: 160 },
            { x: 700, y: 160 },
            { x: 840, y: 280 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "The Warehouse",
      spawn: { x: 70, y: 270 },
      exit: { x: 885, y: 270, r: 22 },
      walls: [
        // Warehouse storage crates
        { x: 170, y: 80, w: 70, h: 70 },
        { x: 170, y: 390, w: 70, h: 70 },
        { x: 430, y: 70, w: 80, h: 70 },
        { x: 430, y: 400, w: 80, h: 70 },
        { x: 690, y: 80, w: 70, h: 70 },
        { x: 690, y: 390, w: 70, h: 70 },
      ],
      movingObstacles: [
        { baseX: 310, baseY: 230, w: 48, h: 80, axis: "y", amp: 120, speed: 1.5, phase: 0 },
        { baseX: 575, baseY: 230, w: 48, h: 80, axis: "y", amp: 120, speed: 1.7, phase: 2.0 },
      ],
      shadowZones: [
        // Connected shadow corridors
        { x: 85, y: 165, w: 75, h: 90 },
        { x: 155, y: 165, w: 110, h: 75 },
        { x: 375, y: 310, w: 110, h: 75 },
        { x: 485, y: 240, w: 80, h: 110 },
        { x: 650, y: 165, w: 120, h: 75 },
        { x: 765, y: 165, w: 85, h: 95 },
      ],
      cameras: [
        { x: 240, y: 115, baseAngle: 0.4, sweepAmp: 0.85, speed: 1.7, range: 215, halfAngle: Math.PI / 7 },
        { x: 690, y: 425, baseAngle: -2.6, sweepAmp: 0.85, speed: 1.8, range: 220, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 265,
          y: 435,
          radius: 12,
          speed: 125,
          angle: 0,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 265, y: 435 },
            { x: 265, y: 110 },
            { x: 395, y: 110 },
            { x: 395, y: 435 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 640,
          y: 110,
          radius: 12,
          speed: 130,
          angle: Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 640, y: 110 },
            { x: 640, y: 435 },
            { x: 825, y: 435 },
            { x: 825, y: 110 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Double Agent",
      spawn: { x: 75, y: 460 },
      exit: { x: 880, y: 80, r: 22 },
      walls: [
        { x: 190, y: 100, w: 30, h: 250 },
        { x: 350, y: 200, w: 30, h: 240 },
        { x: 520, y: 80, w: 30, h: 240 },
        { x: 690, y: 190, w: 30, h: 250 },
        { x: 260, y: 90, w: 160, h: 28 },
        { x: 580, y: 420, w: 140, h: 28 },
      ],
      shadowZones: [
        // Interconnected shadow routes
        { x: 75, y: 210, w: 85, h: 95 },
        { x: 150, y: 365, w: 120, h: 65 },
        { x: 255, y: 260, w: 75, h: 120 },
        { x: 320, y: 135, w: 135, h: 60 },
        { x: 425, y: 260, w: 75, h: 115 },
        { x: 565, y: 295, w: 105, h: 65 },
        { x: 615, y: 110, w: 115, h: 70 },
        { x: 755, y: 210, w: 95, h: 105 },
      ],
      guards: [
        {
          x: 260,
          y: 150,
          radius: 12,
          speed: 130,
          angle: 0,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 260, y: 150 },
            { x: 460, y: 150 },
            { x: 460, y: 320 },
            { x: 260, y: 320 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 130,
          y: 80,
          radius: 12,
          speed: 125,
          angle: Math.PI / 2,
          visionRange: 185,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 130, y: 80 },
            { x: 130, y: 350 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 610,
          y: 400,
          radius: 12,
          speed: 135,
          angle: -Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 610, y: 400 },
            { x: 610, y: 110 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 840,
          y: 440,
          radius: 12,
          speed: 140,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 840, y: 440 },
            { x: 745, y: 440 },
            { x: 745, y: 170 },
            { x: 840, y: 170 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Blackout",
      blackout: true,
      spawn: { x: 75, y: 270 },
      exit: { x: 880, y: 270, r: 22 },
      walls: [
        { x: 210, y: 90, w: 32, h: 150 },
        { x: 210, y: 310, w: 32, h: 150 },
        { x: 450, y: 140, w: 32, h: 260 },
        { x: 690, y: 80, w: 32, h: 160 },
        { x: 690, y: 310, w: 32, h: 160 },
      ],
      shadowZones: [
        { x: 100, y: 105, w: 85, h: 90 },
        { x: 295, y: 365, w: 100, h: 85 },
        { x: 300, y: 95, w: 100, h: 85 },
        { x: 530, y: 220, w: 105, h: 100 },
        { x: 765, y: 105, w: 95, h: 95 },
      ],
      emergencyLights: [
        { x: 160, y: 270, radius: 135, speed: 2.8, phase: 0 },
        { x: 465, y: 95, radius: 140, speed: 2.8, phase: 1.5 },
        { x: 705, y: 270, radius: 145, speed: 2.8, phase: 0.8 },
      ],
      cameras: [
        { x: 242, y: 110, baseAngle: 0.35, sweepAmp: 0.85, speed: 1.8, range: 215, halfAngle: Math.PI / 7 },
        { x: 482, y: 380, baseAngle: -0.35, sweepAmp: 0.85, speed: 1.9, range: 215, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 345,
          y: 110,
          radius: 12,
          speed: 135,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 345, y: 100 },
            { x: 345, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 590,
          y: 435,
          radius: 12,
          speed: 140,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 590, y: 435 },
            { x: 590, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Shadow Trap",
      spawn: { x: 75, y: 460 },
      exit: { x: 880, y: 80, r: 22 },
      walls: [
        { x: 200, y: 120, w: 30, h: 270 },
        { x: 410, y: 150, w: 30, h: 270 },
        { x: 640, y: 100, w: 30, h: 280 },
      ],
      shadowZones: [
        { x: 95, y: 230, w: 80, h: 90, flickerPeriod: 3.4, phase: 0 },
        { x: 265, y: 375, w: 95, h: 85, flickerPeriod: 3.2, phase: 1.1 },
        { x: 265, y: 105, w: 95, h: 85, flickerPeriod: 3.2, phase: 2.3 },
        { x: 475, y: 240, w: 100, h: 90, flickerPeriod: 3.0, phase: 0.6 },
        { x: 710, y: 350, w: 100, h: 90, flickerPeriod: 3.2, phase: 1.9 },
        { x: 710, y: 120, w: 100, h: 85, flickerPeriod: 3.0, phase: 2.8 },
      ],
      lasers: [
        { baseX: 230, baseY: 260, length: 180, axis: "x", moveAxis: "y", amp: 120, speed: 2.0, phase: 0.4 },
        { baseX: 670, baseY: 250, length: 210, axis: "x", moveAxis: "y", amp: 130, speed: 2.2, phase: 1.6 },
      ],
      guards: [
        {
          x: 320,
          y: 120,
          radius: 12,
          speed: 135,
          angle: Math.PI / 2,
          visionRange: 195,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 320, y: 110 },
            { x: 320, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 535,
          y: 440,
          radius: 12,
          speed: 140,
          angle: -Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 535, y: 440 },
            { x: 535, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Last Corridor",
      spawn: { x: 65, y: 270 },
      exit: { x: 890, y: 270, r: 22 },
      walls: [
        { x: 170, y: 90, w: 30, h: 140 },
        { x: 170, y: 310, w: 30, h: 140 },
        { x: 370, y: 150, w: 30, h: 240 },
        { x: 570, y: 70, w: 30, h: 150 },
        { x: 570, y: 320, w: 30, h: 150 },
        { x: 770, y: 150, w: 30, h: 240 },
      ],
      movingObstacles: [
        { baseX: 270, baseY: 225, w: 38, h: 75, axis: "y", amp: 115, speed: 1.8, phase: 0 },
        { baseX: 665, baseY: 225, w: 38, h: 75, axis: "y", amp: 115, speed: 2.0, phase: 1.7 },
      ],
      shadowZones: [
        // Connected shadow paths
        { x: 80, y: 185, w: 75, h: 75 },
        { x: 150, y: 235, w: 95, h: 70 },
        { x: 245, y: 110, w: 100, h: 75 },
        { x: 425, y: 365, w: 110, h: 75 },
        { x: 500, y: 235, w: 100, h: 70 },
        { x: 635, y: 105, w: 105, h: 75 },
        { x: 750, y: 370, w: 105, h: 75 },
      ],
      spotlights: [
        { x: 315, y: 425, angle: -Math.PI / 2, angularSpeed: 1.55, range: 215, halfAngle: Math.PI / 7.5 },
        { x: 705, y: 105, angle: Math.PI / 2, angularSpeed: -1.6, range: 215, halfAngle: Math.PI / 7.5 },
      ],
      cameras: [
        { x: 200, y: 110, baseAngle: 0.35, sweepAmp: 0.85, speed: 1.85, range: 215, halfAngle: Math.PI / 7 },
        { x: 600, y: 430, baseAngle: -0.35, sweepAmp: 0.85, speed: 1.9, range: 215, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 470,
          y: 100,
          radius: 12,
          speed: 140,
          angle: Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 470, y: 100 },
            { x: 470, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 840,
          y: 435,
          radius: 12,
          speed: 145,
          angle: -Math.PI / 2,
          visionRange: 205,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 840, y: 435 },
            { x: 840, y: 100 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Ultimate Escape",
      spawn: { x: 65, y: 465 },
      exit: { x: 885, y: 75, r: 22 },
      walls: [
        { x: 170, y: 120, w: 30, h: 280 },
        { x: 350, y: 70, w: 30, h: 240 },
        { x: 350, y: 370, w: 30, h: 120 },
        { x: 540, y: 140, w: 30, h: 270 },
        { x: 730, y: 70, w: 30, h: 250 },
        { x: 730, y: 380, w: 30, h: 110 },
      ],
      shadowZones: [
        { x: 75, y: 220, w: 75, h: 85, flickerPeriod: 3.6, phase: 0 },
        { x: 230, y: 390, w: 90, h: 75, flickerPeriod: 3.4, phase: 1.2 },
        { x: 230, y: 110, w: 90, h: 75, flickerPeriod: 3.4, phase: 2.4 },
        { x: 415, y: 240, w: 95, h: 85, flickerPeriod: 3.2, phase: 0.7 },
        { x: 605, y: 380, w: 95, h: 80, flickerPeriod: 3.3, phase: 1.8 },
        { x: 605, y: 110, w: 95, h: 80, flickerPeriod: 3.3, phase: 2.9 },
        { x: 790, y: 220, w: 95, h: 85, flickerPeriod: 3.2, phase: 0.4 },
      ],
      lasers: [
        { baseX: 200, baseY: 255, length: 150, axis: "x", moveAxis: "y", amp: 115, speed: 2.1, phase: 0.5 },
      ],
      spotlights: [
        { x: 455, y: 100, angle: Math.PI / 2, angularSpeed: 1.65, range: 215, halfAngle: Math.PI / 7.5 },
      ],
      cameras: [
        { x: 200, y: 140, baseAngle: 0.35, sweepAmp: 0.85, speed: 1.9, range: 210, halfAngle: Math.PI / 7 },
        { x: 570, y: 390, baseAngle: -0.35, sweepAmp: 0.85, speed: 1.95, range: 215, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 275,
          y: 120,
          radius: 12,
          speed: 140,
          angle: Math.PI / 2,
          visionRange: 200,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 275, y: 110 },
            { x: 275, y: 440 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 465,
          y: 440,
          radius: 12,
          speed: 145,
          angle: -Math.PI / 2,
          visionRange: 205,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 465, y: 440 },
            { x: 465, y: 110 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 840,
          y: 445,
          radius: 12,
          speed: 150,
          angle: -Math.PI / 2,
          visionRange: 205,
          visionHalfAngle: Math.PI / 4.5,
          waypoints: [
            { x: 840, y: 445 },
            { x: 840, y: 150 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
    {
      name: "Final Shadow",
      spawn: { x: 70, y: 270 },
      exit: { x: 890, y: 270, r: 24 },
      walls: [
        { x: 165, y: 80, w: 30, h: 150 },
        { x: 165, y: 310, w: 30, h: 150 },
        { x: 350, y: 140, w: 30, h: 260 },
        { x: 540, y: 70, w: 30, h: 155 },
        { x: 540, y: 315, w: 30, h: 155 },
        { x: 730, y: 140, w: 30, h: 260 },
      ],
      movingObstacles: [
        { baseX: 255, baseY: 225, w: 36, h: 75, axis: "y", amp: 120, speed: 2.0, phase: 0 },
        { baseX: 635, baseY: 225, w: 36, h: 75, axis: "y", amp: 120, speed: 2.1, phase: 1.5 },
      ],
      shadowZones: [
        { x: 80, y: 170, w: 70, h: 75, flickerPeriod: 3.4, phase: 0 },
        { x: 220, y: 380, w: 95, h: 75, flickerPeriod: 3.2, phase: 1.0 },
        { x: 220, y: 85, w: 95, h: 75, flickerPeriod: 3.2, phase: 2.1 },
        { x: 410, y: 230, w: 95, h: 85, flickerPeriod: 3.0, phase: 0.5 },
        { x: 595, y: 380, w: 95, h: 75, flickerPeriod: 3.2, phase: 1.6 },
        { x: 595, y: 85, w: 95, h: 75, flickerPeriod: 3.2, phase: 2.7 },
        { x: 790, y: 225, w: 75, h: 90, flickerPeriod: 3.0, phase: 0.9 },
      ],
      spotlights: [
        { x: 310, y: 425, angle: -Math.PI / 2, angularSpeed: 1.7, range: 220, halfAngle: Math.PI / 7.5 },
        { x: 690, y: 110, angle: Math.PI / 2, angularSpeed: -1.75, range: 220, halfAngle: Math.PI / 7.5 },
      ],
      cameras: [
        { x: 195, y: 105, baseAngle: 0.35, sweepAmp: 0.9, speed: 2.0, range: 220, halfAngle: Math.PI / 7 },
        { x: 570, y: 430, baseAngle: -0.35, sweepAmp: 0.9, speed: 2.0, range: 220, halfAngle: Math.PI / 7 },
      ],
      guards: [
        {
          x: 270,
          y: 115,
          radius: 12,
          speed: 145,
          angle: Math.PI / 2,
          visionRange: 205,
          visionHalfAngle: Math.PI / 4.4,
          waypoints: [
            { x: 270, y: 115 },
            { x: 270, y: 430 },
            { x: 320, y: 270 },
            { x: 230, y: 270 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 460,
          y: 435,
          radius: 12,
          speed: 150,
          angle: -Math.PI / 2,
          visionRange: 205,
          visionHalfAngle: Math.PI / 4.4,
          waypoints: [
            { x: 460, y: 435 },
            { x: 460, y: 100 },
            { x: 510, y: 265 },
            { x: 405, y: 265 },
          ],
          targetIndex: 1,
          alerted: false,
        },
        {
          x: 840,
          y: 110,
          radius: 12,
          speed: 155,
          angle: Math.PI / 2,
          visionRange: 210,
          visionHalfAngle: Math.PI / 4.4,
          waypoints: [
            { x: 840, y: 110 },
            { x: 840, y: 435 },
          ],
          targetIndex: 1,
          alerted: false,
        },
      ],
    },
  ];

  let currentLevelIndex = 0;
  let walls = [];
  let movingObstacles = [];
  let shadowZones = [];
  let spotlights = [];
  let cameras = [];
  let lasers = [];
  let emergencyLights = [];
  let isBlackout = false;
  let powerFailurePeriod = 0;
  let lightsOn = true;
  let powerLightAlpha = 0;
  let useEnergy = false;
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
    energy: 100,
  };

  let elapsedSeconds = 0;
  let lastTimestamp = 0;
  let gameOver = false;
  let levelComplete = false;
  let isPaused = true;
  let inMenu = true;
  const SAVE_KEY = "shadowRouteSave";

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          highestUnlocked: Math.max(1, Math.min(20, Number(parsed.highestUnlocked) || 1)),
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
          bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
          bestTimes: parsed.bestTimes && typeof parsed.bestTimes === "object" ? parsed.bestTimes : {},
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return {
      highestUnlocked: Math.max(1, Number(localStorage.getItem("shadowRouteUnlocked") || 1)),
      completedLevels: [],
      bestScores: {},
      bestTimes: {},
    };
  }

  function saveProgress() {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ highestUnlocked, completedLevels, bestScores, bestTimes })
    );
    localStorage.setItem("shadowRouteUnlocked", String(highestUnlocked));
  }

  function getTotalScore() {
    return Object.values(bestScores).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }

  function formatTime(seconds) {
    const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
    const secs = String(Math.floor(seconds % 60)).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  const saved = loadProgress();
  let highestUnlocked = saved.highestUnlocked;
  let completedLevels = saved.completedLevels;
  let bestScores = saved.bestScores;
  let bestTimes = saved.bestTimes;
  let transitionAlpha = 0;
  let particles = [];

  function loadLevel(index) {
    currentLevelIndex = index;
    const level = levels[currentLevelIndex];
    walls = [...outerWalls, ...level.walls];
    movingObstacles = (level.movingObstacles || []).map((o) => ({
      ...o,
      x: o.baseX,
      y: o.baseY,
    }));
    shadowZones = level.shadowZones.map((z) => ({ ...z, active: true }));
    spotlights = (level.spotlights || []).map((s) => ({ ...s, alerted: false }));
    cameras = (level.cameras || []).map((c) => ({ ...c, angle: c.baseAngle, alerted: false }));
    lasers = (level.lasers || []).map((l) => ({ ...l, x1: l.baseX, y1: l.baseY, x2: l.baseX + l.length, y2: l.baseY }));
    emergencyLights = (level.emergencyLights || []).map((e) => ({ ...e }));
    isBlackout = Boolean(level.blackout);
    powerFailurePeriod = level.powerFailurePeriod || 0;
    lightsOn = true;
    powerLightAlpha = 0;
    useEnergy = Boolean(level.useEnergy);
    exitZone = { ...level.exit };
    guards = level.guards.map((g) => ({
      ...g,
      waypoints: g.waypoints.map((wp) => ({ ...wp })),
      animTime: 0,
      alerted: false,
      aiState: "patrol", // "patrol" | "search"
      detectMeter: 0,
      searchTimer: 0,
      lastSeen: null,
    }));

    player.x = level.spawn.x;
    player.y = level.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.angle = 0;
    player.state = "idle";
    player.inShadow = false;
    player.energy = 100;

    elapsedSeconds = 0;
    gameOver = false;
    levelComplete = false;
    transitionAlpha = reducedMotion ? 0 : 1;
    particles = [];
    gameOverOverlay.classList.add("hidden");

    const levelNum = String(currentLevelIndex + 1).padStart(2, "0");
    hudElements.level.textContent = `${levelNum} / 20`;
    hudElements.score.textContent = String(getTotalScore());
    const bestTime = bestTimes[currentLevelIndex + 1];
    hudElements.best.textContent = bestTime !== undefined ? formatTime(bestTime) : "--:--";
  }

  function resetGame() {
    loadLevel(currentLevelIndex);
  }

  function triggerGameOver(title, subtitle) {
    gameOver = true;
    levelComplete = false;
    playGameOverSfx();
    gameOverTitle.textContent = title;
    gameOverTitle.style.color = "#f87171";
    gameOverSubtitle.textContent = subtitle;
    restartBtn.textContent = "Restart Mission";
    gameOverOverlay.classList.remove("hidden");
  }

  function spawnCompletionParticles(x, y) {
    particles = [];
    if (reducedMotion) return;
    for (let i = 0; i < 22; i++) {
      const angle = (Math.PI * 2 * i) / 22 + Math.random() * 0.25;
      const speed = 60 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.9 + Math.random() * 0.4,
        maxLife: 1.3,
        size: 2 + Math.random() * 2.5,
        color: i % 2 === 0 ? "#34d399" : "#38bdf8",
      });
    }
  }

  function triggerLevelComplete() {
    gameOver = true;
    levelComplete = true;
    const completedNum = currentLevelIndex + 1;
    const score = Math.max(100, Math.round(1000 - elapsedSeconds * 15)) + completedNum * 100;

    if (!completedLevels.includes(completedNum)) {
      completedLevels.push(completedNum);
    }
    if (completedNum + 1 > highestUnlocked && completedNum + 1 <= levels.length) {
      highestUnlocked = completedNum + 1;
    }
    if (!bestScores[completedNum] || score > bestScores[completedNum]) {
      bestScores[completedNum] = score;
    }
    if (bestTimes[completedNum] === undefined || elapsedSeconds < bestTimes[completedNum]) {
      bestTimes[completedNum] = elapsedSeconds;
    }
    saveProgress();
    hudElements.score.textContent = String(getTotalScore());
    hudElements.best.textContent = formatTime(bestTimes[completedNum]);

    playLevelCompleteSfx();
    spawnCompletionParticles(exitZone.x, exitZone.y);
    const isLastAvailable = currentLevelIndex >= levels.length - 1;

    gameOverTitle.textContent = isLastAvailable
      ? `VICTORY! ALL ${levels.length} LEVELS COMPLETE!`
      : "LEVEL COMPLETE!";
    gameOverTitle.style.color = "#34d399";
    gameOverSubtitle.textContent = `${levels[currentLevelIndex].name} — Score: ${score} (Best: ${bestScores[completedNum]}) | Time: ${formatTime(elapsedSeconds)} (Best: ${formatTime(bestTimes[completedNum])}) | Total: ${getTotalScore()}`;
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

  function hideAllMenus() {
    mainMenuOverlay.classList.add("hidden");
    levelSelectOverlay.classList.add("hidden");
    settingsOverlay.classList.add("hidden");
    howtoOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
  }

  function renderLevelGrid() {
    levelGrid.innerHTML = "";
    for (let i = 0; i < levels.length; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-tile";
      const unlocked = i + 1 <= highestUnlocked;
      const completed = completedLevels.includes(i + 1);
      btn.disabled = !unlocked;
      btn.textContent = !unlocked ? `🔒 ${i + 1}` : completed ? `✓ Lv ${i + 1}` : `Lv ${i + 1}`;
      btn.title = levels[i].name;
      if (unlocked) {
        btn.addEventListener("click", () => {
          ensureAudio();
          hideAllMenus();
          inMenu = false;
          isPaused = false;
          loadLevel(i);
        });
      }
      levelGrid.appendChild(btn);
    }
  }

  function togglePause() {
    if (inMenu || gameOver) return;
    isPaused = !isPaused;
    pauseOverlay.classList.toggle("hidden", !isPaused);
  }

  btnPlay.addEventListener("click", () => {
    ensureAudio();
    hideAllMenus();
    inMenu = false;
    isPaused = false;
    loadLevel(Math.min(highestUnlocked - 1, levels.length - 1));
  });

  btnLevels.addEventListener("click", () => {
    ensureAudio();
    renderLevelGrid();
    hideAllMenus();
    levelSelectOverlay.classList.remove("hidden");
  });

  btnSettings.addEventListener("click", () => {
    ensureAudio();
    playUiClickSfx();
    syncAudioUI();
    hideAllMenus();
    settingsOverlay.classList.remove("hidden");
  });

  btnSettingsMusic.addEventListener("click", () => {
    ensureAudio();
    musicEnabled = !musicEnabled;
    saveAudioPrefs();
    syncAudioUI();
    playUiClickSfx();
  });

  btnSettingsSfx.addEventListener("click", () => {
    ensureAudio();
    sfxEnabled = !sfxEnabled;
    saveAudioPrefs();
    syncAudioUI();
    playUiClickSfx();
  });

  btnSettingsMotion.addEventListener("click", () => {
    reducedMotion = !reducedMotion;
    localStorage.setItem("shadowRouteReducedMotion", String(reducedMotion));
    syncAudioUI();
    playUiClickSfx();
  });

  musicVolumeSlider.addEventListener("input", () => {
    ensureAudio();
    musicVolume = Number(musicVolumeSlider.value) / 100;
    saveAudioPrefs();
  });

  sfxVolumeSlider.addEventListener("input", () => {
    ensureAudio();
    sfxVolume = Number(sfxVolumeSlider.value) / 100;
    saveAudioPrefs();
  });

  btnHowto.addEventListener("click", () => {
    ensureAudio();
    hideAllMenus();
    howtoOverlay.classList.remove("hidden");
  });

  btnLevelsBack.addEventListener("click", () => {
    playUiClickSfx();
    hideAllMenus();
    mainMenuOverlay.classList.remove("hidden");
  });

  btnResetProgress.addEventListener("click", () => {
    if (window.confirm("Reset all unlocked and completed level progress?")) {
      highestUnlocked = 1;
      completedLevels = [];
      bestScores = {};
      bestTimes = {};
      saveProgress();
      loadLevel(0);
    }
  });

  btnSettingsBack.addEventListener("click", () => {
    hideAllMenus();
    mainMenuOverlay.classList.remove("hidden");
  });

  btnHowtoBack.addEventListener("click", () => {
    hideAllMenus();
    mainMenuOverlay.classList.remove("hidden");
  });

  pauseBtn.addEventListener("click", togglePause);

  btnResume.addEventListener("click", () => {
    isPaused = false;
    pauseOverlay.classList.add("hidden");
  });

  btnPauseRestart.addEventListener("click", () => {
    isPaused = false;
    pauseOverlay.classList.add("hidden");
    resetGame();
  });

  btnPauseMenu.addEventListener("click", () => {
    isPaused = true;
    inMenu = true;
    hideAllMenus();
    gameOverOverlay.classList.add("hidden");
    mainMenuOverlay.classList.remove("hidden");
  });

  window.addEventListener("keydown", (event) => {
    if ((event.key === "Escape" || event.key.toLowerCase() === "p") && !inMenu && !gameOver) {
      togglePause();
    }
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
    let anyCaught = false;
    for (const guard of guards) {
      const seesPlayer = canGuardSeePlayer(guard);

      if (seesPlayer) {
        const wasBelowAlert = guard.detectMeter <= 0.35;
        guard.lastSeen = { x: player.x, y: player.y };
        guard.detectMeter = Math.min(1, guard.detectMeter + 1.85 * dt);
        if (wasBelowAlert && guard.detectMeter > 0.35) {
          playDetectSfx();
        }
        guard.aiState = "search";
        guard.searchTimer = 3.5;
        if (guard.detectMeter >= 1) {
          guard.alerted = true;
          anyCaught = true;
        }
      } else {
        guard.detectMeter = Math.max(0, guard.detectMeter - 0.65 * dt);
        guard.alerted = false;
      }

      if (guard.aiState === "search" && guard.lastSeen) {
        const dx = guard.lastSeen.x - guard.x;
        const dy = guard.lastSeen.y - guard.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 8) {
          const targetAngle = Math.atan2(dy, dx);
          guard.angle = lerpAngle(guard.angle, targetAngle, Math.min(1, 9 * dt));
          const stepX = (dx / dist) * (guard.speed * 1.1) * dt;
          const stepY = (dy / dist) * (guard.speed * 1.1) * dt;
          let moved = false;
          if (!walls.some((w) => circleRectCollides(guard.x + stepX, guard.y, guard.radius, w))) {
            guard.x += stepX;
            moved = true;
          }
          if (!walls.some((w) => circleRectCollides(guard.x, guard.y + stepY, guard.radius, w))) {
            guard.y += stepY;
            moved = true;
          }
          if (!moved && !seesPlayer) {
            guard.searchTimer -= dt * 2;
          }
        } else {
          // Look around at last known position
          guard.angle += Math.sin(elapsedSeconds * 3.5) * 1.6 * dt;
        }

        if (!seesPlayer) {
          guard.searchTimer -= dt;
          if (guard.searchTimer <= 0) {
            guard.aiState = "patrol";
            guard.lastSeen = null;
          }
        }
      } else {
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
      }

      guard.animTime = (guard.animTime || 0) + dt * 7;
    }
    return anyCaught;
  }

  function lerpAngle(current, target, t) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * t;
  }

  // --- Update ---
  function update(dt) {
    if (transitionAlpha > 0) {
      transitionAlpha = Math.max(0, transitionAlpha - dt * 2.8);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (gameOver || isPaused || inMenu) return;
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
    const hasEnergy = !useEnergy || player.energy > 0;
    const speed = !hasEnergy ? 0 : isSneaking ? player.sneakSpeed : player.baseSpeed;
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

    if (player.state === "walking") {
      stepSoundTimer -= dt;
      if (stepSoundTimer <= 0) {
        playStepSfx(isSneaking);
        stepSoundTimer = isSneaking ? 0.42 : 0.28;
      }
    } else {
      stepSoundTimer = 0;
    }

    if (useEnergy) {
      if (player.inShadow) {
        player.energy = Math.min(100, player.energy + 38 * dt);
      } else if (player.state === "walking") {
        const drainRate = isSneaking ? 14 : 26;
        player.energy = Math.max(0, player.energy - drainRate * dt);
      } else {
        player.energy = Math.min(100, player.energy + 12 * dt);
      }
    }

    // Update moving obstacles
    for (const obs of movingObstacles) {
      const offset = Math.sin(elapsedSeconds * obs.speed + obs.phase) * obs.amp;
      obs.x = obs.axis === "x" ? obs.baseX + offset : obs.baseX;
      obs.y = obs.axis === "y" ? obs.baseY + offset : obs.baseY;
    }

    const allSolids = movingObstacles.length > 0 ? [...walls, ...movingObstacles] : walls;

    // Move X and resolve wall & boundary collisions
    const nextX = Math.max(
      player.radius,
      Math.min(canvas.width - player.radius, player.x + player.vx * dt)
    );
    if (!allSolids.some((wall) => circleRectCollides(nextX, player.y, player.radius, wall))) {
      player.x = nextX;
    } else {
      player.vx = 0;
    }

    // Move Y and resolve wall & boundary collisions
    const nextY = Math.max(
      player.radius,
      Math.min(canvas.height - player.radius, player.y + player.vy * dt)
    );
    if (!allSolids.some((wall) => circleRectCollides(player.x, nextY, player.radius, wall))) {
      player.y = nextY;
    } else {
      player.vy = 0;
    }

    if (powerFailurePeriod > 0) {
      const cycle = elapsedSeconds % powerFailurePeriod;
      lightsOn = cycle < powerFailurePeriod * 0.45;
      const targetAlpha = lightsOn ? 0.06 : 0;
      powerLightAlpha += (targetAlpha - powerLightAlpha) * Math.min(1, 6 * dt);
    } else {
      lightsOn = true;
      powerLightAlpha = 0;
    }

    for (const zone of shadowZones) {
      if (zone.powerLinked) {
        zone.active = !lightsOn;
      } else if (zone.flickerPeriod) {
        const cycle = (elapsedSeconds + (zone.phase || 0)) % zone.flickerPeriod;
        zone.active = cycle < zone.flickerPeriod * 0.65;
      } else {
        zone.active = true;
      }
    }

    player.inShadow = shadowZones.some(
      (zone) => zone.active && isPointInRect(player.x, player.y, zone)
    );
    const isDetectedByGuard = updateGuards(dt);
    let isDetectedBySpotlight = false;
    for (const spot of spotlights) {
      spot.angle += spot.angularSpeed * dt;
      const dx = player.x - spot.x;
      const dy = player.y - spot.y;
      const dist = Math.hypot(dx, dy);
      let seen = false;
      if (!player.inShadow && dist <= spot.range) {
        let diff = Math.atan2(dy, dx) - spot.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= spot.halfAngle) {
          seen = !walls.some((wall) => segmentIntersectsRect(spot.x, spot.y, player.x, player.y, wall));
        }
      }
      spot.alerted = seen;
      if (seen) isDetectedBySpotlight = true;
    }

    let isDetectedByCamera = false;
    for (const cam of cameras) {
      cam.angle = cam.baseAngle + Math.sin(elapsedSeconds * cam.speed) * cam.sweepAmp;
      const dx = player.x - cam.x;
      const dy = player.y - cam.y;
      const dist = Math.hypot(dx, dy);
      let seen = false;
      if (!player.inShadow && dist <= cam.range) {
        let diff = Math.atan2(dy, dx) - cam.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= cam.halfAngle) {
          seen = !walls.some((wall) => segmentIntersectsRect(cam.x, cam.y, player.x, player.y, wall));
        }
      }
      cam.alerted = seen;
      if (seen) isDetectedByCamera = true;
    }

    const isDetected = isDetectedByGuard || isDetectedBySpotlight || isDetectedByCamera;
    const touchedGuard = guards.some((guard) => {
      const hit = Math.hypot(player.x - guard.x, player.y - guard.y) < player.radius + guard.radius;
      if (hit) guard.alerted = true;
      return hit;
    });

    let hitLaser = false;
    for (const l of lasers) {
      const offset = Math.sin(elapsedSeconds * l.speed + l.phase) * l.amp;
      l.x1 = l.baseX;
      l.y1 = l.baseY + offset;
      l.x2 = l.baseX + l.length;
      l.y2 = l.baseY + offset;
      if (
        player.x + player.radius > l.x1 &&
        player.x - player.radius < l.x2 &&
        Math.abs(player.y - l.y1) < player.radius + 3
      ) {
        hitLaser = true;
      }
    }

    if (touchedGuard) {
      triggerGameOver("CAUGHT!", "You collided with a security guard.");
    } else if (hitLaser) {
      triggerGameOver("LASER TRIPPED!", "You touched a moving security laser.");
    } else if (isDetectedByCamera) {
      triggerGameOver("DETECTED!", "You were spotted by a security camera.");
    } else if (isDetectedBySpotlight) {
      triggerGameOver("DETECTED!", "You were caught in a rotating spotlight.");
    } else if (isDetectedByGuard) {
      triggerGameOver("DETECTED!", "You were spotted in a guard's flashlight beam.");
    } else if (
      Math.hypot(player.x - exitZone.x, player.y - exitZone.y) <
      player.radius + exitZone.r * 0.85
    ) {
      triggerLevelComplete();
    }

    updateHud(isDetected || touchedGuard);
  }

  let lastHudTime = "";
  let lastHudStealth = "";
  let lastHudEnergy = "";

  function updateHud(isDetected) {
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const secs = String(Math.floor(elapsedSeconds % 60)).padStart(2, "0");
    const timeText = `${mins}:${secs}`;
    if (timeText !== lastHudTime) {
      lastHudTime = timeText;
      hudElements.time.textContent = timeText;
    }

    const energyText = useEnergy ? `${Math.round(player.energy)}%` : "FULL";
    if (energyText !== lastHudEnergy) {
      lastHudEnergy = energyText;
      hudElements.energy.textContent = energyText;
    }

    const stealthText = player.inShadow ? "SAFE" : "EXPOSED";
    if (stealthText !== lastHudStealth) {
      lastHudStealth = stealthText;
      hudElements.stealth.textContent = stealthText;
      hudElements.stealth.className = player.inShadow
        ? "hud-value status-safe"
        : "hud-value status-exposed";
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
      if (zone.active) {
        // Deep atmospheric shadow pool
        const cx = zone.x + zone.w / 2;
        const cy = zone.y + zone.h / 2;
        const r = Math.max(zone.w, zone.h) * 0.7;
        const poolGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
        poolGrad.addColorStop(0, "rgba(2, 8, 20, 0.9)");
        poolGrad.addColorStop(1, "rgba(4, 14, 34, 0.72)");
        ctx.fillStyle = poolGrad;
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);

        // Glowing blue inner aura
        ctx.shadowColor = "rgba(56, 189, 248, 0.8)";
        ctx.shadowBlur = 18 * glowPulse;
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.48 * glowPulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);

        // Subtle dashed inner border
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(zone.x + 4, zone.y + 4, zone.w - 8, zone.h - 8);
        ctx.setLineDash([]);
      } else {
        // Inactive / broken shadow zone
        ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(zone.x, zone.y, zone.w, zone.h);
        ctx.setLineDash([]);
      }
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
      const stride = reducedMotion ? 0 : Math.sin(guard.animTime || 0) * 1.4;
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

      // Alert / Search indicator (! or ?)
      if (guard.alerted || guard.detectMeter > 0.35) {
        ctx.fillStyle = "#ef4444";
        ctx.font = "700 16px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", 0, -guard.radius - 8);
      } else if (guard.aiState === "search") {
        ctx.fillStyle = "#fbbf24";
        ctx.font = "700 16px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("?", 0, -guard.radius - 8);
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
    for (const obs of movingObstacles) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle idle breathing or walking stride animation
    const isWalking = player.state === "walking";
    const pulseScale = reducedMotion
      ? 1
      : isWalking
      ? 1 + Math.sin(player.animTime) * 0.04
      : 1 + Math.sin(player.animTime) * 0.025;
    const strideOffset = reducedMotion || !isWalking ? 0 : Math.sin(player.animTime) * 1.6;

    // Soft environmental player light
    const outerLight = ctx.createRadialGradient(0, 0, 6, 0, 0, player.radius * 4.2);
    outerLight.addColorStop(
      0,
      player.inShadow ? "rgba(56, 189, 248, 0.14)" : "rgba(56, 189, 248, 0.26)"
    );
    outerLight.addColorStop(0.5, "rgba(56, 189, 248, 0.06)");
    outerLight.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = outerLight;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 4.2, 0, Math.PI * 2);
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

  function drawSpotlights() {
    for (const spot of spotlights) {
      ctx.save();
      const rays = 28;
      const startAngle = spot.angle - spot.halfAngle;
      const endAngle = spot.angle + spot.halfAngle;

      const grad = ctx.createRadialGradient(spot.x, spot.y, 4, spot.x, spot.y, spot.range);
      if (spot.alerted) {
        grad.addColorStop(0, "rgba(248, 113, 113, 0.5)");
        grad.addColorStop(1, "rgba(239, 68, 68, 0.02)");
      } else {
        grad.addColorStop(0, "rgba(253, 224, 71, 0.36)");
        grad.addColorStop(1, "rgba(250, 204, 21, 0.02)");
      }

      ctx.beginPath();
      ctx.moveTo(spot.x, spot.y);
      for (let i = 0; i <= rays; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / rays;
        const hit = castVisionRay(spot.x, spot.y, a, spot.range);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Spotlight emitter node
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = spot.alerted ? "#ef4444" : "#fde047";
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCameras() {
    for (const cam of cameras) {
      ctx.save();
      const rays = 24;
      const startAngle = cam.angle - cam.halfAngle;
      const endAngle = cam.angle + cam.halfAngle;

      const grad = ctx.createRadialGradient(cam.x, cam.y, 4, cam.x, cam.y, cam.range);
      if (cam.alerted) {
        grad.addColorStop(0, "rgba(248, 113, 113, 0.55)");
        grad.addColorStop(1, "rgba(239, 68, 68, 0.03)");
      } else {
        grad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0.02)");
      }

      ctx.beginPath();
      ctx.moveTo(cam.x, cam.y);
      for (let i = 0; i <= rays; i++) {
        const a = startAngle + ((endAngle - startAngle) * i) / rays;
        const hit = castVisionRay(cam.x, cam.y, a, cam.range);
        ctx.lineTo(hit.x, hit.y);
      }
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Camera housing
      ctx.translate(cam.x, cam.y);
      ctx.rotate(cam.angle);
      ctx.fillStyle = cam.alerted ? "#ef4444" : "#94a3b8";
      ctx.fillRect(-6, -5, 14, 10);
      ctx.restore();
    }
  }

  function drawLasers() {
    for (const l of lasers) {
      ctx.save();
      ctx.shadowColor = "rgba(248, 113, 113, 0.9)";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fca5a5";
      ctx.beginPath();
      ctx.arc(l.x1, l.y1, 4, 0, Math.PI * 2);
      ctx.arc(l.x2, l.y2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBlackoutOverlay() {
    if (!isBlackout) return;
    ctx.save();
    // Near-dark ambient overlay
    ctx.fillStyle = "rgba(2, 4, 10, 0.84)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cutout visibility around player
    ctx.globalCompositeOperation = "destination-out";
    const playerVis = ctx.createRadialGradient(player.x, player.y, 20, player.x, player.y, 155);
    playerVis.addColorStop(0, "rgba(0, 0, 0, 1)");
    playerVis.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = playerVis;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 155, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing emergency lights cutouts
    for (const light of emergencyLights) {
      const pulse = 0.55 + 0.45 * Math.sin(elapsedSeconds * light.speed + light.phase);
      const r = light.radius * pulse;
      const eGrad = ctx.createRadialGradient(light.x, light.y, 8, light.x, light.y, r);
      eGrad.addColorStop(0, "rgba(0, 0, 0, 0.9)");
      eGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(light.x, light.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Red emergency light tint
    ctx.globalCompositeOperation = "source-over";
    for (const light of emergencyLights) {
      const pulse = 0.55 + 0.45 * Math.sin(elapsedSeconds * light.speed + light.phase);
      const tint = ctx.createRadialGradient(light.x, light.y, 4, light.x, light.y, light.radius * 0.8);
      tint.addColorStop(0, `rgba(239, 68, 68, ${0.22 * pulse})`);
      tint.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (powerLightAlpha > 0.002) {
      ctx.fillStyle = `rgba(253, 224, 71, ${powerLightAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawGrid();
    drawShadowZones();
    drawExitZone();
    drawLasers();
    drawSpotlights();
    drawCameras();
    drawGuards();
    drawWalls();
    drawPlayer();
    drawParticles();
    drawBlackoutOverlay();
    if (transitionAlpha > 0) {
      ctx.fillStyle = `rgba(5, 7, 10, ${transitionAlpha})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      lastTimestamp = 0;
    }
  });

  // --- Main Loop ---
  function gameLoop(timestamp) {
    if (!document.hidden) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
      lastTimestamp = timestamp;

      update(dt);
      render();
    }
    requestAnimationFrame(gameLoop);
  }

  loadLevel(0);
  requestAnimationFrame(gameLoop);
})();
