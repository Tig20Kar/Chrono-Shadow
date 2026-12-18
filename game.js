const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const fogCanvas = document.createElement("canvas");
const fctx = fogCanvas.getContext("2d");

const mainMenuEl = document.getElementById("main-menu");
const gameScreenEl = document.getElementById("game-screen");
const btnPlay = document.getElementById("btn-play");
const btnToggleLevels = document.getElementById("btn-toggle-levels");
const btnToggleRules = document.getElementById("btn-toggle-rules");
const levelSelectPanel = document.getElementById("level-select-panel");
const rulesPanel = document.getElementById("rules-panel");
const levelButtonsContainer = document.getElementById("level-buttons");
const btnMenu = document.getElementById("btn-menu");
const btnUndo = document.getElementById("btn-undo");
const btnLoop = document.getElementById("btn-loop");
const btnReset = document.getElementById("btn-reset");
const btnExtraHint = document.getElementById("btn-extra-hint");
const btnMute = document.getElementById("btn-mute");

const levelDisplay = document.getElementById("level-display");
const movesDisplay = document.getElementById("moves-display");
const shadowsDisplay = document.getElementById("shadows-display");
const parDisplay = document.getElementById("par-display");
const timelineMeta = document.getElementById("timeline-meta");
const timelineTrack = document.getElementById("timeline-track");
const timelineScale = document.getElementById("timeline-scale") || document.querySelector(".timeline-scale");
const shadowRosterEl = document.getElementById("shadow-roster") || document.querySelector(".shadow-roster");
const channelLedEls = {
  A: document.getElementById("channel-led-A") || document.querySelector('.channel-led[data-channel="A"]'),
  B: document.getElementById("channel-led-B") || document.querySelector('.channel-led[data-channel="B"]'),
  C: document.getElementById("channel-led-C") || document.querySelector('.channel-led[data-channel="C"]')
};
const levelHint = document.getElementById("level-hint");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayStars = document.getElementById("overlay-stars");
const overlayText = document.getElementById("overlay-text");
const overlayPar = document.getElementById("overlay-par");
const overlayBtn = document.getElementById("overlay-btn");

const STORAGE_KEY = "chrono_shadow_progress_v1";
const MUTE_STORAGE_KEY = "chrono_shadow_muted_v1";
const SHADOW_COLORS = ["#a855f7", "#f59e0b", "#ec4899"];
const REVERSE_COLOR = "#ff3b5c";
const LASER_COLOR = "#ff2a55";
const MINE_COLOR = "#ff7b00";
const CHANNEL_COLORS = {
  A: "#00e5a0",
  B: "#ff9f1c",
  C: "#38bdf8"
};
const BUTTON_CHARS = {
  A: "a",
  B: "b",
  C: "c"
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = this.loadMuteState();
    this.winTimers = [];
  }

  loadMuteState() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.clearWinTimers();
    }
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? "1" : "0");
    } catch {
      // Անտեսում ենք storage-ի սահմանափակումները
    }
    updateMuteButton();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  clearWinTimers() {
    this.winTimers.forEach(id => clearTimeout(id));
    this.winTimers = [];
  }

  init() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        const res = this.ctx.resume();
        if (res && typeof res.catch === "function") {
          res.catch(() => {});
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  playTone(freq, type, duration, vol = 0.12, slideTo = null) {
    if (this.muted) return;
    if (!this.init() || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Անտեսում ենք աուդիո սխալները սահմանափակ բրաուզերներում
    }
  }

  step() {
    this.playTone(260, "sine", 0.08, 0.1, 340);
  }

  undo() {
    this.playTone(320, "sine", 0.09, 0.1, 210);
  }

  wait() {
    this.playTone(190, "triangle", 0.09, 0.08, 170);
  }

  bump() {
    this.playTone(110, "sawtooth", 0.12, 0.1, 70);
  }

  fall() {
    this.playTone(360, "sawtooth", 0.42, 0.15, 55);
  }

  paradox() {
    this.playTone(240, "sawtooth", 0.24, 0.14, 95);
    this.playTone(480, "square", 0.14, 0.07, 160);
  }

  laser() {
    this.playTone(880, "sawtooth", 0.25, 0.14, 180);
    this.playTone(440, "square", 0.18, 0.08, 120);
  }

  mine() {
    this.playTone(180, "sawtooth", 0.14, 0.12, 85);
    setTimeout(() => {
      if (!this.muted) this.playTone(95, "square", 0.35, 0.16, 40);
    }, 180);
  }

  crack() {
    this.playTone(150, "square", 0.12, 0.11, 60);
  }

  switchActivate() {
    this.playTone(520, "sine", 0.14, 0.12, 780);
  }

  loop() {
    this.playTone(440, "triangle", 0.28, 0.14, 160);
  }

  levelStart() {
    this.playTone(300, "sine", 0.22, 0.1, 540);
  }

  portal() {
    this.playTone(620, "sine", 0.24, 0.13, 980);
  }

  win() {
    this.clearWinTimers();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      const id = setTimeout(() => {
        if (!this.muted) {
          this.playTone(n, "sine", 0.22, 0.13);
        }
      }, i * 85);
      this.winTimers.push(id);
    });
  }
}

const sfx = new SoundEngine();

function updateMuteButton() {
  if (!btnMute) return;
  btnMute.textContent = sfx.muted ? "🔇 Ձայն" : "🔊 Ձայն";
  btnMute.setAttribute("aria-pressed", String(sfx.muted));
  btnMute.title = sfx.muted ? "Միացնել ձայնը (M)" : "Անջատել ձայնը (M)";
}

let extraHintShown = false;
let overlayTimeoutId = null;
let hintNoticeTimeoutId = null;

function clearPendingOverlay() {
  if (overlayTimeoutId !== null) {
    clearTimeout(overlayTimeoutId);
    overlayTimeoutId = null;
  }
}

function clearHintNotice() {
  if (hintNoticeTimeoutId !== null) {
    clearTimeout(hintNoticeTimeoutId);
    hintNoticeTimeoutId = null;
  }
}

function renderLevelHint() {
  const lvl = LEVELS[currentLevelIndex];
  if (!lvl || !levelHint) return;
  const baseHint = lvl.paradox ? `⚡ Պարադոքս․ ${lvl.hint}` : lvl.hint;
  levelHint.textContent = extraHintShown ? `${baseHint} — ${buildExtraHint(lvl)}` : baseHint;
}

function flashHintNotice(message, duration = 2200) {
  if (!levelHint) return;
  clearHintNotice();
  levelHint.textContent = message;
  hintNoticeTimeoutId = setTimeout(() => {
    hintNoticeTimeoutId = null;
    if (!isInMenu) renderLevelHint();
  }, duration);
}

function buildExtraHint(lvl) {
  if (lvl.deepHint) return lvl.deepHint;

  const parts = [];
  if (lvl.maxShadows > 1) {
    parts.push(`օգտագործիր մինչև ${lvl.maxShadows} ստվեր՝ կոճակներն ու կամուրջները պահելու համար`);
  }
  if (Array.isArray(lvl.lasers) && lvl.lasers.length > 0) {
    parts.push("շրջանցիր կարմիր լազերները կամ օգտագործիր ստվերդ՝ դրանց ճառագայթը փակելու համար");
  }
  if (lvl.grid.some(r => r.includes("M"))) {
    parts.push("ուշադիր նայիր հատակին՝ թույլ նշված ականներից խուսափելու համար");
  }
  if (lvl.grid.some(r => r.includes("+"))) {
    parts.push("նախ վերցրու '+' բեկորը՝ +3 լրացուցիչ քայլ ստանալու համար");
  }
  if (lvl.grid.some(r => r.includes("P"))) {
    parts.push("օգտվիր 'P' պորտալից՝ անցումը կրճատելու կամ հակաստվերից խուսափելու համար");
  }
  if (lvl.grid.some(r => r.includes("X"))) {
    parts.push("փխրուն 'X' սալիկի վրայով անցիր միայն մեկ անգամ՝ հաջորդ քայլից այն փլվում է");
  }
  if (lvl.grid.some(r => r.includes("O") || r.includes("_"))) {
    parts.push("շրջանցիր 'O' փոսերը՝ մեկ սխալ քայլը ավարտում է փորձը");
  }
  if (lvl.reverseEcho) {
    parts.push("հաշվարկիր կարմիր հակաստվերի հակառակ շարժումը");
  }
  if (lvl.paradox) {
    parts.push("պարադոքս ռեժիմում մի՛ զբաղեցրու և մի՛ հատիր ստվերի ուղին");
  }
  if (lvl.fog) {
    parts.push("մութ շերտի տակ նախապես հիշիր դաշտի կառուցվածքն ու կոճակների դիրքը");
  }

  if (parts.length === 0) {
    return "Փորձիր քայլերը հաշվարկել այնպես, որ ստվերդ կանգնի կոճակին հենց այն պահին, երբ դու մոտենաս դռանը կամ կամրջին։";
  }
  if (parts.length === 1) {
    return `Տակտիկա․ ${parts[0]}։`;
  }
  if (parts.length === 2) {
    return `Տակտիկա․ ${parts[0]} և ${parts[1]}։`;
  }
  return `Տակտիկա․ ${parts.slice(0, -1).join(", ")} և ${parts[parts.length - 1]}։`;
}

if (btnExtraHint) {
  btnExtraHint.addEventListener("click", () => {
    if (isInMenu) return;
    clearHintNotice();
    extraHintShown = !extraHintShown;
    renderLevelHint();
    btnExtraHint.textContent = extraHintShown ? "💡 Թաքցնել" : "💡 Հուշում";
    if (extraHintShown) sfx.switchActivate();
    else sfx.undo();
  });
}

if (btnMute) {
  btnMute.addEventListener("click", () => {
    const muted = sfx.toggleMute();
    if (!isInMenu) {
      flashHintNotice(muted ? "🔇 Ձայնն անջատված է։" : "🔊 Ձայնը միացված է։", 1400);
    }
  });
  updateMuteButton();
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    const clean = {};
    Object.keys(parsed).forEach(key => {
      if (!/^\d+$/.test(key)) return;
      const idx = Number(key);
      if (!Number.isInteger(idx) || idx < 0 || idx >= LEVELS.length) return;
      const entry = parsed[key];
      if (!entry || typeof entry !== "object") return;

      const stars = Number.isFinite(Number(entry.stars))
        ? Math.max(0, Math.min(3, Math.floor(Number(entry.stars))))
        : 0;
      const bestMoves = entry.bestMoves != null && Number.isFinite(Number(entry.bestMoves)) && Number(entry.bestMoves) >= 0
        ? Math.floor(Number(entry.bestMoves))
        : null;
      const bestShadows = entry.bestShadows != null && Number.isFinite(Number(entry.bestShadows)) && Number(entry.bestShadows) >= 0
        ? Math.floor(Number(entry.bestShadows))
        : null;

      clean[idx] = { stars, bestMoves, bestShadows };
    });
    return clean;
  } catch {
    return {};
  }
}

let progressData = loadProgress();

function getUnlockedThrough() {
  const completedIndexes = Object.keys(progressData)
    .filter(key => /^\d+$/.test(key))
    .map(Number)
    .filter(idx => Number.isInteger(idx) && idx >= 0 && idx < LEVELS.length && (progressData[idx]?.stars || 0) > 0);
  const highestCompleted = completedIndexes.length ? Math.max(...completedIndexes) : -1;
  return Math.min(LEVELS.length - 1, highestCompleted + 1);
}

function getContinueLevelIndex() {
  const unlockedThrough = getUnlockedThrough();
  const hasAnyCompleted = Object.keys(progressData).some(k => (progressData[k]?.stars || 0) > 0);
  const allCompleted = hasAnyCompleted && (progressData[LEVELS.length - 1]?.stars || 0) > 0;
  if (!hasAnyCompleted || allCompleted) return 0;
  return unlockedThrough;
}

function updatePlayButton() {
  if (!btnPlay) return;
  const contIdx = getContinueLevelIndex();
  if (contIdx > 0) {
    btnPlay.textContent = `Շարունակել (մակարդակ ${contIdx + 1})`;
  } else {
    btnPlay.textContent = "Սկսել խաղը";
  }
}

function calculateStars(lvl, movesUsed, shadowsUsed) {
  const parMoves = lvl.parMoves ?? levelMaxMoves;
  const parShadows = lvl.parShadows ?? lvl.maxShadows;

  if (movesUsed <= parMoves && shadowsUsed <= parShadows) {
    return 3;
  }
  if (movesUsed <= parMoves + 5 && shadowsUsed <= parShadows + 1) {
    return 2;
  }
  return 1;
}

function saveLevelProgress(levelIndex, stars, movesUsed, shadowsUsed) {
  if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex >= LEVELS.length) return;
  const prev = progressData[levelIndex] || { stars: 0, bestMoves: null, bestShadows: null };
  progressData[levelIndex] = {
    stars: Math.max(prev.stars || 0, stars),
    bestMoves: prev.bestMoves == null ? movesUsed : Math.min(prev.bestMoves, movesUsed),
    bestShadows: prev.bestShadows == null ? shadowsUsed : Math.min(prev.bestShadows, shadowsUsed)
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progressData));
  } catch {
    // Անտեսում ենք storage-ի սահմանափակումները
  }
  buildLevelButtons();
}

function formatStars(count) {
  const safe = Math.max(0, Math.min(3, count));
  return "★".repeat(safe) + "☆".repeat(3 - safe);
}

let isInMenu = true;
let currentLevelIndex = 0;
let levelMaxMoves = 12;
let baseGrid = [];
let grid = [];
let crackedStepMap = {};
let rows = 0;
let cols = 0;
let tileSize = 54;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let startPos = { x: 0, y: 0 };
let exitPos = { x: 0, y: 0 };
let playerPos = { x: 0, y: 0 };
let visualPlayer = { x: 0, y: 0 };

let currentPath = [];
let stepHistory = [];
let shadows = [];
let visualShadows = [];
let visualReverseShadows = [];
let particles = [];
let ripples = [];
const MAX_PARTICLES = 140;
const MAX_RIPPLES = 24;
let renderFrameId = null;
let lastFrameTime = 0;
let lastFogRender = 0;
let forceFogRedraw = true;
let shakeTime = 0;

let boardScale = 1;
let boardAlpha = 1;
let levelRevealProgress = 0;
let playerFallScale = 1;

let stepCount = 0;
let levelCompleted = false;
let levelFailed = false;
let failType = null; // "pit" | "paradox" | "laser" | "mine" | null
let collapsingTiles = [];
let mineCollapseActive = false;
let prevActive = { A: false, B: false, C: false };

function computeTileSize() {
  if (!cols || !rows) return 54;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let horizontalOverhead = 44;

  // Հաշվարկ՝ համապատասխանեցված media.css-ի 3-սյունակ .game-stage և բջջային կոտրման կետերին
  if (vw > 1040) {
    horizontalOverhead = 240;
  } else if (vw > 820) {
    horizontalOverhead = 216;
  } else if (vw > 640) {
    horizontalOverhead = 64;
  } else if (vw > 400) {
    horizontalOverhead = 52;
  } else {
    horizontalOverhead = 40;
  }

  const verticalOverhead = vh <= 540 ? 220 : 345;
  const maxWidth = Math.max(160, Math.min(620, vw - horizontalOverhead));
  const maxHeight = Math.max(120, vh - verticalOverhead);
  const byWidth = Math.floor(maxWidth / cols);
  const byHeight = Math.floor(maxHeight / rows);
  return Math.max(12, Math.min(58, byWidth, byHeight));
}

function resizeCanvas() {
  if (!cols || !rows) return;
  const prevTile = tileSize;
  tileSize = computeTileSize();
  dpr = Math.min(window.devicePixelRatio || 1, 2);

  const logicalWidth = cols * tileSize;
  const logicalHeight = rows * tileSize;

  canvas.style.width = `${logicalWidth}px`;
  canvas.style.height = `${logicalHeight}px`;
  canvas.width = Math.round(logicalWidth * dpr);
  canvas.height = Math.round(logicalHeight * dpr);
  forceFogRedraw = true;
  lastFogRender = 0;

  if (prevTile > 0 && prevTile !== tileSize) {
    const ratio = tileSize / prevTile;
    particles.forEach(p => {
      p.x *= ratio;
      p.y *= ratio;
      p.vx *= ratio;
      p.vy *= ratio;
      p.size = Math.max(1.2, p.size * ratio);
    });
    ripples.forEach(r => {
      r.x *= ratio;
      r.y *= ratio;
      r.radius *= ratio;
      r.maxRadius *= ratio;
    });
  }
}

window.addEventListener("resize", resizeCanvas);

function buildLevelButtons() {
  if (!levelSelectPanel || !levelButtonsContainer) return;
  const existingSummary = levelSelectPanel.querySelector(".progress-summary");
  if (existingSummary) existingSummary.remove();

  let totalStars = 0;
  const maxStars = LEVELS.length * 3;
  for (let i = 0; i < LEVELS.length; i++) {
    totalStars += progressData[i]?.stars || 0;
  }

  const summaryEl = document.createElement("div");
  summaryEl.className = "progress-summary";
  summaryEl.textContent = `Ընդհանուր աստղեր․ ${totalStars} / ${maxStars} ★`;
  levelSelectPanel.insertBefore(summaryEl, levelButtonsContainer);

  levelButtonsContainer.innerHTML = "";
  const unlockedThrough = getUnlockedThrough();

  LEVELS.forEach((lvl, idx) => {
    const entry = progressData[idx];
    const earned = entry?.stars || 0;
    const locked = idx > unlockedThrough;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `level-choice-btn${earned > 0 ? " completed" : ""}${locked ? " locked" : ""}`;
    btn.disabled = locked;

    const paradoxTag = lvl.paradox ? " ⚡" : "";
    if (locked) {
      btn.setAttribute("aria-label", `Մակարդակ ${idx + 1}՝ փակ է`);
      btn.title = "Անցիր նախորդ մակարդակը՝ բացելու համար";
    } else if (earned > 0 && entry?.bestMoves != null) {
      btn.setAttribute("aria-label", `Բացել մակարդակ ${idx + 1}, լավագույն՝ ${entry.bestMoves} քայլ, ${entry.bestShadows} ստվեր`);
      btn.title = `Լավագույն․ ${entry.bestMoves} քայլ / ${entry.bestShadows} ստվեր`;
    } else {
      btn.setAttribute("aria-label", `Բացել մակարդակ ${idx + 1}`);
    }

    btn.innerHTML = `<span>${locked ? "🔒" : `${idx + 1}${paradoxTag}`}</span><span class="level-stars">${earned > 0 ? formatStars(earned) : (locked ? "Փակ" : "· · ·")}</span>`;
    if (!locked) {
      btn.addEventListener("click", () => {
        sfx.levelStart();
        openGameAtLevel(idx);
      });
    }
    levelButtonsContainer.appendChild(btn);
  });

  updatePlayButton();
}

function openGameAtLevel(index) {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  clearPendingOverlay();
  clearHintNotice();
  pressedKeys.clear();
  isInMenu = false;
  if (mainMenuEl) mainMenuEl.classList.add("hidden");
  if (gameScreenEl) gameScreenEl.classList.remove("hidden");
  loadLevel(safeIndex);
  resizeCanvas();
  startRenderLoop();
}

function returnToMenu() {
  clearPendingOverlay();
  clearHintNotice();
  pressedKeys.clear();
  sfx.clearWinTimers();
  isInMenu = true;
  stopRenderLoop();
  if (gameScreenEl) gameScreenEl.classList.add("hidden");
  if (mainMenuEl) mainMenuEl.classList.remove("hidden");
  if (overlay) overlay.classList.add("hidden");
  buildLevelButtons();
}

if (btnPlay) {
  btnPlay.addEventListener("click", () => {
    sfx.levelStart();
    openGameAtLevel(getContinueLevelIndex());
  });
}

if (btnToggleLevels && levelSelectPanel && rulesPanel) {
  btnToggleLevels.addEventListener("click", () => {
    levelSelectPanel.classList.toggle("hidden");
    rulesPanel.classList.add("hidden");
  });
}

if (btnToggleRules && rulesPanel && levelSelectPanel) {
  btnToggleRules.addEventListener("click", () => {
    rulesPanel.classList.toggle("hidden");
    levelSelectPanel.classList.add("hidden");
  });
}

if (btnMenu) btnMenu.addEventListener("click", returnToMenu);

function spawnParticles(gx, gy, color, count = 14, speedMin = 1.2, speedMax = 3.7) {
  count = Math.min(count, Math.max(0, MAX_PARTICLES - particles.length));
  const cx = gx * tileSize + tileSize / 2;
  const cy = gy * tileSize + tileSize / 2;
  const scale = Math.max(0.45, tileSize / 48);
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = (speedMin + Math.random() * (speedMax - speedMin)) * scale;
    particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.025 + Math.random() * 0.02,
      size: Math.max(1.4, (2.5 + Math.random() * 2.5) * scale),
      color
    });
  }
}

function spawnTrailParticle(vx, vy, color, size = 3.5) {
  if (particles.length >= MAX_PARTICLES) return;
  const cx = vx * tileSize + tileSize / 2;
  const cy = vy * tileSize + tileSize / 2;
  const scale = Math.max(0.45, tileSize / 48);
  particles.push({
    x: cx + (Math.random() - 0.5) * tileSize * 0.14,
    y: cy + (Math.random() - 0.5) * tileSize * 0.14,
    vx: (Math.random() - 0.5) * 0.6 * scale,
    vy: (Math.random() - 0.5) * 0.6 * scale,
    life: 0.65,
    decay: 0.045,
    size: Math.max(1.2, size * scale),
    color
  });
}

function spawnRipple(gx, gy, color, maxMult = 0.95) {
  if (ripples.length >= MAX_RIPPLES) ripples.shift();
  ripples.push({
    x: gx * tileSize + tileSize / 2,
    y: gy * tileSize + tileSize / 2,
    radius: tileSize * 0.18,
    maxRadius: tileSize * maxMult,
    alpha: 0.9,
    color
  });
}

function cloneBaseGrid() {
  return baseGrid.map(row => [...row]);
}

function loadLevel(index) {
  if (!Array.isArray(LEVELS) || LEVELS.length === 0) return;
  clearPendingOverlay();
  clearHintNotice();
  sfx.clearWinTimers();

  currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  lastFogRender = 0;
  forceFogRedraw = true;

  const lvl = LEVELS[currentLevelIndex];
  if (!lvl || !Array.isArray(lvl.grid) || lvl.grid.length === 0 || !lvl.grid[0]?.length) {
    console.warn(`[Chrono-Shadow] Մակարդակ ${currentLevelIndex + 1}-ը վնասված է կամ դատարկ։`);
    return;
  }

  levelMaxMoves = lvl.maxMoves;
  baseGrid = lvl.grid.map(row => row.split(""));
  grid = cloneBaseGrid();
  rows = grid.length;
  cols = grid[0].length;

  resizeCanvas();

  startPos = { x: 0, y: 0 };
  exitPos = { x: 0, y: 0 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "S") {
        startPos = { x: c, y: r };
      } else if (grid[r][c] === "E") {
        exitPos = { x: c, y: r };
      }
    }
  }

  shadows = [];
  visualShadows = [];
  visualReverseShadows = [];
  particles = [];
  ripples = [];
  stepHistory = [];

  boardScale = 0.88;
  boardAlpha = 0;
  levelRevealProgress = 0;
  playerFallScale = 1;
  shakeTime = 0;

  levelCompleted = false;
  levelFailed = false;
  failType = null;
  collapsingTiles = [];
  mineCollapseActive = false;
  extraHintShown = false;
  if (btnExtraHint) {
    btnExtraHint.textContent = "💡 Հուշում";
  }
  if (overlay) overlay.classList.add("hidden");
  if (overlayTitle) overlayTitle.style.color = "";
  if (overlayStars) overlayStars.style.color = "";

  renderLevelHint();
  startCycle(false);
  spawnRipple(startPos.x, startPos.y, "#4f8cff", 1.3);
}

function getReverseShadowPos(shadowPath, step) {
  const revIdx = Math.max(0, shadowPath.length - 1 - step);
  return shadowPath[revIdx];
}

function triggerManualLoop() {
  if (isInMenu || levelCompleted || levelFailed || mineCollapseActive) return;
  startCycle(true);
}

function startCycle(saveCurrentAsShadow, keepHintNotice = false) {
  clearPendingOverlay();
  if (!keepHintNotice) clearHintNotice();

  const lvl = LEVELS[currentLevelIndex];
  grid = cloneBaseGrid();
  crackedStepMap = {};
  stepHistory = [];
  levelMaxMoves = lvl.maxMoves;
  playerFallScale = 1;
  levelFailed = false;
  failType = null;
  collapsingTiles = [];
  mineCollapseActive = false;
  lastFogRender = 0;
  forceFogRedraw = true;

  if (saveCurrentAsShadow && currentPath.length > 1 && lvl.maxShadows > 0) {
    sfx.loop();
    spawnParticles(playerPos.x, playerPos.y, "#4f8cff", 20);
    spawnRipple(startPos.x, startPos.y, "#a855f7", 1.25);

    if (shadows.length >= lvl.maxShadows) {
      shadows.shift();
      visualShadows.shift();
      visualReverseShadows.shift();
    }
    shadows.push(currentPath.map(pt => ({ ...pt })));
    visualShadows.push({ x: startPos.x, y: startPos.y });

    const lastPt = currentPath[currentPath.length - 1];
    visualReverseShadows.push({ x: lastPt.x, y: lastPt.y });
  }

  playerPos = { ...startPos };
  visualPlayer = { x: startPos.x, y: startPos.y };
  visualShadows.forEach(vs => {
    vs.x = startPos.x;
    vs.y = startPos.y;
  });
  shadows.forEach((sp, idx) => {
    const endPt = sp[sp.length - 1];
    if (visualReverseShadows[idx] && endPt) {
      visualReverseShadows[idx].x = endPt.x;
      visualReverseShadows[idx].y = endPt.y;
    }
  });

  currentPath = [{ ...startPos }];
  stepCount = 0;
  prevActive = getActiveChannelsAt(stepCount, playerPos);
  updateHUD();
}

function undoStep() {
  if (isInMenu || levelCompleted || levelFailed || mineCollapseActive) return;
  if (stepCount <= 0 || currentPath.length <= 1 || stepHistory.length === 0) return;

  const snap = stepHistory.pop();
  currentPath.pop();
  stepCount = snap.prevStepCount;
  levelMaxMoves = snap.prevLevelMaxMoves;

  if (snap.collectedShard) {
    grid[snap.collectedShard.y][snap.collectedShard.x] = "+";
  }

  playerPos = { ...snap.prevPlayerPos };
  if (snap.usedPortal) {
    visualPlayer = { ...playerPos };
  }

  crackedStepMap = { ...snap.prevCrackedStepMap };
  prevActive = getActiveChannelsAt(stepCount, playerPos);
  lastFogRender = 0;
  forceFogRedraw = true;

  sfx.undo();
  spawnRipple(playerPos.x, playerPos.y, "#8b93b0", 0.75);
  updateHUD();
}

function getAllEntitiesAtStep(step, playerOverride = playerPos) {
  const lvl = LEVELS[currentLevelIndex];
  const entities = [playerOverride];

  for (const shadowPath of shadows) {
    const pos = shadowPath[Math.min(step, shadowPath.length - 1)];
    if (pos) entities.push(pos);

    if (lvl.reverseEcho) {
      const revPos = getReverseShadowPos(shadowPath, step);
      if (revPos) entities.push(revPos);
    }
  }
  return entities;
}

function getActiveChannelsAt(step, playerOverride = playerPos) {
  const active = { A: false, B: false, C: false };
  const entities = getAllEntitiesAtStep(step, playerOverride);

  for (const ent of entities) {
    const cell = grid[ent.y]?.[ent.x];
    if (cell === "a") active.A = true;
    if (cell === "b") active.B = true;
    if (cell === "c") active.C = true;
  }

  return active;
}

function getActiveChannels() {
  return getActiveChannelsAt(stepCount, playerPos);
}

function levelUsesChannel(ch) {
  const btn = BUTTON_CHARS[ch];
  const bridge = ch === "A" ? "1" : ch === "B" ? "2" : "3";
  return baseGrid.some(row => row.some(cell => cell === ch || cell === btn || cell === bridge));
}

function isCrackedBroken(x, y, atStep = stepCount) {
  const key = `${x},${y}`;
  return crackedStepMap[key] !== undefined && crackedStepMap[key] < atStep;
}

function isWalkable(x, y, activeChannels) {
  if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
  const cell = grid[y][x];

  if (cell === "#") return false;
  if (cell === "A" && !activeChannels.A) return false;
  if (cell === "B" && !activeChannels.B) return false;
  if (cell === "C" && !activeChannels.C) return false;

  return true;
}

function isPitCell(x, y, activeChannels) {
  const cell = grid[y]?.[x];
  if (cell === "O" || cell === "_") return true;
  if (cell === "1" && !activeChannels.A) return true;
  if (cell === "2" && !activeChannels.B) return true;
  if (cell === "3" && !activeChannels.C) return true;
  if (cell === "X" && isCrackedBroken(x, y, stepCount)) return true;
  return false;
}

function getLinkedPortal(x, y) {
  if (grid[y]?.[x] !== "P") return null;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "P" && (c !== x || r !== y)) {
        return { x: c, y: r };
      }
    }
  }
  return null;
}

function samePos(a, b) {
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}

function didCollideAtPosition(prevP, curP, entBefore, entNow, allowCross = true) {
  if (!entNow) return false;
  if (samePos(curP, entNow) || samePos(curP, entNow.portalEntry)) return true;
  if (allowCross && entBefore && prevP) {
    if (samePos(entBefore, curP) && (samePos(entNow, prevP) || samePos(entNow.portalEntry, prevP))) {
      return true;
    }
  }
  return false;
}

function isLaserActiveAtStep(laser, atStep, activeChannels) {
  if (laser.channel && activeChannels[laser.channel]) {
    return false;
  }
  if (laser.period && laser.period > 0) {
    const activeFor = laser.activeFor ?? Math.ceil(laser.period / 2);
    const phase = (atStep + (laser.offset || 0)) % laser.period;
    return phase < activeFor;
  }
  return true;
}

function getLaserBeamCells(laser, atStep, activeChannels) {
  const cells = [];
  if (!isLaserActiveAtStep(laser, atStep, activeChannels)) return cells;

  const dirMap = {
    UP: { dx: 0, dy: -1 },
    DOWN: { dx: 0, dy: 1 },
    LEFT: { dx: -1, dy: 0 },
    RIGHT: { dx: 1, dy: 0 }
  };
  const d = dirMap[laser.dir];
  if (!d) return cells;

  const lvl = LEVELS[currentLevelIndex];
  const blockers = [];
  for (const shadowPath of shadows) {
    const sPos = shadowPath[Math.min(atStep, shadowPath.length - 1)];
    if (sPos) blockers.push(sPos);
    if (lvl.reverseEcho) {
      const rPos = getReverseShadowPos(shadowPath, atStep);
      if (rPos) blockers.push(rPos);
    }
  }

  let cx = laser.x + d.dx;
  let cy = laser.y + d.dy;

  while (cx >= 0 && cy >= 0 && cx < cols && cy < rows) {
    const cell = grid[cy][cx];
    if (cell === "#") break;
    if (cell === "A" && !activeChannels.A) break;
    if (cell === "B" && !activeChannels.B) break;
    if (cell === "C" && !activeChannels.C) break;

    cells.push({ x: cx, y: cy });

    if (blockers.some(b => b.x === cx && b.y === cy)) {
      break;
    }

    cx += d.dx;
    cy += d.dy;
  }

  return cells;
}

function isPlayerHitByLaser(atStep, activeChannels, playerOverride = playerPos) {
  const lvl = LEVELS[currentLevelIndex];
  if (!lvl || !Array.isArray(lvl.lasers) || lvl.lasers.length === 0) return false;

  for (const laser of lvl.lasers) {
    const beamCells = getLaserBeamCells(laser, atStep, activeChannels);
    if (beamCells.some(pt => pt.x === playerOverride.x && pt.y === playerOverride.y)) {
      return true;
    }
  }
  return false;
}

function triggerMineCollapse(mx, my) {
  if (mineCollapseActive || levelFailed) return;
  mineCollapseActive = true;
  clearPendingOverlay();
  sfx.mine();
  shakeTime = 16;

  // 1. Շրջակա 8 վանդակները փլվում են առաջինը
  const offsets = [
    [-1, -1], [0, -1], [1, -1],
    [-1, 0],           [1, 0],
    [-1, 1],  [0, 1],  [1, 1]
  ];

  collapsingTiles = [];
  offsets.forEach(([dx, dy], idx) => {
    const nx = mx + dx;
    const ny = my + dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
    const cell = grid[ny][nx];
    if (cell === "#" || cell === "S" || cell === "E") return;

    collapsingTiles.push({
      x: nx,
      y: ny,
      delay: 120 + idx * 70,
      elapsed: 0,
      progress: 0,
      isCenter: false,
      broken: false
    });
  });

  // 2. Վերջում փլվում է հենց խաղացողի տակի հատակը
  collapsingTiles.push({
    x: mx,
    y: my,
    delay: 120 + offsets.length * 70 + 180,
    elapsed: 0,
    progress: 0,
    isCenter: true,
    broken: false
  });

  spawnRipple(mx, my, MINE_COLOR, 1.35);
  spawnParticles(mx, my, MINE_COLOR, 18, 0.8, 2.5);
}

function checkEntityCollisions(lvl, prevP, curP, atStep, allowCross = true) {
  const checkShadows = Boolean(lvl.paradox);
  const checkReverse = Boolean(lvl.reverseEcho);
  if (!checkShadows && !checkReverse) return null;

  for (const shadowPath of shadows) {
    if (checkShadows) {
      const shadowNow = shadowPath[Math.min(atStep, shadowPath.length - 1)];
      const shadowBefore = shadowPath[Math.min(Math.max(0, atStep - 1), shadowPath.length - 1)];
      if (didCollideAtPosition(prevP, curP, shadowBefore, shadowNow, allowCross)) {
        return "shadow";
      }
    }

    if (checkReverse) {
      const reverseNow = getReverseShadowPos(shadowPath, atStep);
      const reverseBefore = getReverseShadowPos(shadowPath, Math.max(0, atStep - 1));
      if (didCollideAtPosition(prevP, curP, reverseBefore, reverseNow, allowCross)) {
        return "reverse";
      }
    }
  }
  return null;
}

function triggerFailure(type, title, reasonText) {
  clearPendingOverlay();
  levelFailed = true;
  failType = type;

  if (type === "paradox") {
    sfx.paradox();
    shakeTime = 16;
    spawnRipple(playerPos.x, playerPos.y, REVERSE_COLOR, 1.55);
    spawnParticles(playerPos.x, playerPos.y, REVERSE_COLOR, 28, 1.1, 3.8);
  } else if (type === "laser") {
    sfx.laser();
    shakeTime = 18;
    spawnRipple(playerPos.x, playerPos.y, LASER_COLOR, 1.6);
    spawnParticles(playerPos.x, playerPos.y, LASER_COLOR, 30, 1.2, 4.0);
  } else if (type === "mine") {
    sfx.fall();
    shakeTime = 18;
    spawnRipple(playerPos.x, playerPos.y, MINE_COLOR, 1.6);
    spawnParticles(playerPos.x, playerPos.y, MINE_COLOR, 28, 1.0, 3.8);
  } else {
    sfx.fall();
    shakeTime = 14;
    spawnRipple(playerPos.x, playerPos.y, "#ff5c6c", 1.4);
    spawnParticles(playerPos.x, playerPos.y, "#ff5c6c", 26, 1.0, 3.6);
  }

  updateHUD();
  overlayTimeoutId = setTimeout(() => {
    overlayTimeoutId = null;
    if (!isInMenu && levelFailed) {
      showFailureOverlay(type, title, reasonText);
    }
  }, 420);
}

function triggerFallInPit(reasonText = "Անդունդի վրայով անցնելու համար անհրաժեշտ է ակտիվ կամուրջ կամ չկոտրված սալիկ։") {
  triggerFailure("pit", "Դու ընկար փոսը", reasonText);
}

function showFailureOverlay(type, title, reasonText) {
  if (!overlay) return;
  overlay.classList.remove("hidden");
  if (overlayTitle) overlayTitle.textContent = title;
  if (type === "paradox") {
    if (overlayTitle) overlayTitle.style.color = REVERSE_COLOR;
    if (overlayStars) {
      overlayStars.style.color = REVERSE_COLOR;
      overlayStars.textContent = "⚡ ✕ ⚡";
    }
  } else if (type === "laser") {
    if (overlayTitle) overlayTitle.style.color = LASER_COLOR;
    if (overlayStars) {
      overlayStars.style.color = LASER_COLOR;
      overlayStars.textContent = "✖ ⚡ ✖";
    }
  } else if (type === "mine") {
    if (overlayTitle) overlayTitle.style.color = MINE_COLOR;
    if (overlayStars) {
      overlayStars.style.color = MINE_COLOR;
      overlayStars.textContent = "✸ ✕ ✸";
    }
  } else {
    if (overlayTitle) overlayTitle.style.color = "#ff5c6c";
    if (overlayStars) {
      overlayStars.style.color = "#ff5c6c";
      overlayStars.textContent = "✕ ✕ ✕";
    }
  }
  if (overlayText) overlayText.textContent = reasonText;
  if (overlayPar) overlayPar.textContent = "Սեղմիր R կամ կոճակը՝ մակարդակը նորից սկսելու համար";
  if (overlayBtn) overlayBtn.textContent = "Սկսել նորից (R)";
}

function spawnChannelActivationFX(ch, entities) {
  const btnChar = BUTTON_CHARS[ch];
  const color = CHANNEL_COLORS[ch];
  const seen = new Set();

  entities.forEach(ent => {
    if (grid[ent.y]?.[ent.x] === btnChar) {
      const key = `${ent.x},${ent.y}`;
      if (!seen.has(key)) {
        seen.add(key);
        spawnRipple(ent.x, ent.y, color, 1.15);
        spawnParticles(ent.x, ent.y, color, 14);
      }
    }
  });
}

function handleAction(action) {
  if (isInMenu || levelCompleted || levelFailed || mineCollapseActive) return;

  const lvl = LEVELS[currentLevelIndex];
  let dx = 0;
  let dy = 0;

  if (action === "UP") dy = -1;
  else if (action === "DOWN") dy = 1;
  else if (action === "LEFT") dx = -1;
  else if (action === "RIGHT") dx = 1;
  else if (action !== "WAIT") return;

  const nextStep = stepCount + 1;
  const targetX = playerPos.x + dx;
  const targetY = playerPos.y + dy;

  if (action !== "WAIT") {
    const targetActive = getActiveChannelsAt(nextStep, { x: targetX, y: targetY });
    if (!isWalkable(targetX, targetY, targetActive)) {
      sfx.bump();
      shakeTime = 9;
      spawnParticles(playerPos.x + dx * 0.4, playerPos.y + dy * 0.4, "#ff5c6c", 8, 0.8, 2.2);
      return;
    }
  }

  const prevPlayerPos = { ...playerPos };
  const snapshot = {
    prevPlayerPos,
    prevLevelMaxMoves: levelMaxMoves,
    prevStepCount: stepCount,
    prevCrackedStepMap: { ...crackedStepMap },
    collectedShard: null,
    usedPortal: false
  };

  stepCount = nextStep;

  if (action === "WAIT") {
    sfx.wait();
    spawnRipple(playerPos.x, playerPos.y, "#4f8cff", 0.85);
    spawnParticles(playerPos.x, playerPos.y, "#4f8cff", 6, 0.5, 1.4);
  } else {
    playerPos = { x: targetX, y: targetY };
    sfx.step();
    spawnTrailParticle(visualPlayer.x, visualPlayer.y, "#4f8cff", 4);
  }

  const entitiesNow = getAllEntitiesAtStep(stepCount, playerPos);
  entitiesNow.forEach(ent => {
    if (grid[ent.y]?.[ent.x] === "X") {
      const key = `${ent.x},${ent.y}`;
      if (crackedStepMap[key] === undefined) {
        crackedStepMap[key] = stepCount;
        sfx.crack();
        spawnParticles(ent.x, ent.y, "#f97316", 10, 0.6, 2.0);
      }
    }
  });

  if (grid[playerPos.y]?.[playerPos.x] === "+") {
    grid[playerPos.y][playerPos.x] = ".";
    levelMaxMoves += 3;
    snapshot.collectedShard = { x: playerPos.x, y: playerPos.y };
    sfx.switchActivate();
    spawnRipple(playerPos.x, playerPos.y, "#38bdf8", 1.25);
    spawnParticles(playerPos.x, playerPos.y, "#38bdf8", 16);
  }

  const entryCollision = checkEntityCollisions(lvl, prevPlayerPos, playerPos, stepCount, true);
  if (entryCollision) {
    currentPath.push({ ...playerPos });
    if (lvl.paradox) {
      triggerFailure(
        "paradox",
        "Ժամանակային պարադոքս",
        "Պարադոքս․ խաղացողի և ստվերի ուղիները հատվեցին։ Փորձիր փոխել քայլերի հերթականությունը։"
      );
      return;
    }
    sfx.bump();
    shakeTime = 14;
    spawnRipple(playerPos.x, playerPos.y, REVERSE_COLOR, 1.35);
    spawnParticles(playerPos.x, playerPos.y, REVERSE_COLOR, 22);
    flashHintNotice("⚡ Հակաստվերի հետ բախում՝ ցիկլը վերագործարկվեց։");
    startCycle(true, true);
    return;
  }

  let pathEntry = { x: playerPos.x, y: playerPos.y };

  if (action !== "WAIT") {
    const linkedPortal = getLinkedPortal(playerPos.x, playerPos.y);
    if (linkedPortal) {
      const entryPos = { ...playerPos };
      const exitCollision = checkEntityCollisions(lvl, entryPos, linkedPortal, stepCount, false);

      if (exitCollision) {
        playerPos = { ...linkedPortal };
        visualPlayer = { ...linkedPortal };
        currentPath.push({ x: linkedPortal.x, y: linkedPortal.y, teleported: true, portalEntry: entryPos });
        if (lvl.paradox) {
          triggerFailure(
            "paradox",
            "Ժամանակային պարադոքս",
            "Պարադոքս․ պորտալի ելքում բախվեցիր ստվերի հետ։ Փորձիր փոխել ժամանակացույցը։"
          );
          return;
        }
        sfx.bump();
        shakeTime = 14;
        spawnRipple(linkedPortal.x, linkedPortal.y, REVERSE_COLOR, 1.35);
        spawnParticles(linkedPortal.x, linkedPortal.y, REVERSE_COLOR, 22);
        flashHintNotice("⚡ Պորտալի ելքում հակաստվերի հետ բախում՝ ցիկլը վերագործարկվեց։");
        startCycle(true, true);
        return;
      }

      sfx.portal();
      spawnRipple(entryPos.x, entryPos.y, "#22d3ee", 1.3);
      spawnParticles(entryPos.x, entryPos.y, "#22d3ee", 16);

      playerPos = { x: linkedPortal.x, y: linkedPortal.y };
      visualPlayer = { x: linkedPortal.x, y: linkedPortal.y };
      snapshot.usedPortal = true;
      pathEntry = { x: linkedPortal.x, y: linkedPortal.y, teleported: true, portalEntry: entryPos };

      spawnRipple(playerPos.x, playerPos.y, "#a855f7", 1.3);
      spawnParticles(playerPos.x, playerPos.y, "#a855f7", 16);
    }
  }

  stepHistory.push(snapshot);
  currentPath.push(pathEntry);

  const finalEntities = getAllEntitiesAtStep(stepCount, playerPos);
  const finalActive = getActiveChannelsAt(stepCount, playerPos);
  ["A", "B", "C"].forEach(ch => {
    if (finalActive[ch] && !prevActive[ch]) {
      sfx.switchActivate();
      spawnChannelActivationFX(ch, finalEntities);
    }
  });
  prevActive = finalActive;

  if (isPitCell(playerPos.x, playerPos.y, finalActive)) {
    triggerFallInPit();
    return;
  }

  if (isPlayerHitByLaser(stepCount, finalActive, playerPos)) {
    triggerFailure(
      "laser",
      "Քեզ խոցեց լազերը",
      "Լազերային ճառագայթից խուսափելու համար շրջանցիր այն, անջատիր կոճակով կամ փակիր քո ստվերով։"
    );
    return;
  }

  if (grid[playerPos.y]?.[playerPos.x] === "M") {
    triggerMineCollapse(playerPos.x, playerPos.y);
    return;
  }

  if (playerPos.x === exitPos.x && playerPos.y === exitPos.y) {
    levelCompleted = true;
    clearPendingOverlay();
    sfx.win();
    spawnRipple(exitPos.x, exitPos.y, "#00e5a0", 1.8);
    spawnParticles(exitPos.x, exitPos.y, "#00e5a0", 34, 1.5, 4.5);

    const earnedStars = calculateStars(lvl, stepCount, shadows.length);
    saveLevelProgress(currentLevelIndex, earnedStars, stepCount, shadows.length);

    updateHUD();
    overlayTimeoutId = setTimeout(() => {
      overlayTimeoutId = null;
      if (!isInMenu && levelCompleted) {
        showLevelComplete(earnedStars);
      }
    }, 450);
    return;
  }

  if (stepCount >= levelMaxMoves) {
    startCycle(true);
    return;
  }

  updateHUD();
}

function showLevelComplete(earnedStars = 3) {
  if (!overlay) return;
  const lvl = LEVELS[currentLevelIndex];
  const best = progressData[currentLevelIndex];
  overlay.classList.remove("hidden");
  if (overlayTitle) overlayTitle.style.color = "";
  if (overlayStars) {
    overlayStars.style.color = "";
    overlayStars.textContent = formatStars(earnedStars);
  }

  const bestText = best && best.bestMoves != null
    ? ` · Լավագույն․ ${best.bestMoves} քայլ / ${best.bestShadows} ստվեր`
    : "";
  if (overlayPar) {
    overlayPar.textContent = `Par․ ${lvl.parMoves} քայլ / ${lvl.parShadows} ստվեր${bestText}`;
  }

  if (currentLevelIndex < LEVELS.length - 1) {
    if (overlayTitle) overlayTitle.textContent = "Մակարդակն անցած է";
    if (overlayText) overlayText.textContent = `Ավարտեցիր ${shadows.length} ստվերով և ${stepCount} քայլով (${earnedStars}/3 ★)։`;
    if (overlayBtn) overlayBtn.textContent = "Հաջորդ մակարդակ";
  } else {
    if (overlayTitle) overlayTitle.textContent = `Բոլոր ${LEVELS.length} մակարդակներն անցած են`;
    if (overlayText) overlayText.textContent = `Շնորհավորում եմ․ ստացար ${earnedStars}/3 աստղ վերջին մակարդակում։`;
    if (overlayBtn) overlayBtn.textContent = "Խաղալ սկզբից";
  }
}

if (overlayBtn) {
  overlayBtn.addEventListener("click", () => {
    if (!overlay || overlay.classList.contains("hidden")) return;
    sfx.levelStart();
    if (levelFailed) {
      loadLevel(currentLevelIndex);
      return;
    }
    if (currentLevelIndex < LEVELS.length - 1) {
      loadLevel(currentLevelIndex + 1);
    } else {
      loadLevel(0);
    }
  });
}

function renderShadowRoster() {
  if (!shadowRosterEl) return;
  const lvl = LEVELS[currentLevelIndex];
  const maxShadows = Math.max(0, lvl?.maxShadows ?? 0);

  shadowRosterEl.innerHTML = "";
  for (let idx = 0; idx < maxShadows; idx++) {
    const isActive = idx < shadows.length;
    const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];
    const slot = document.createElement("div");
    slot.className = `shadow-slot${isActive ? " active" : " empty"}`;
    slot.dataset.shadowIndex = String(idx);
    slot.title = isActive
      ? (lvl.reverseEcho ? `Ստվեր S${idx + 1} և հակաստվեր R${idx + 1}` : `Ստվեր S${idx + 1} (ակտիվ)`)
      : `Ստվեր S${idx + 1} (դատարկ)`;
    slot.style.opacity = isActive ? "1" : "0.48";
    if (isActive) {
      slot.style.borderColor = color;
    }

    const dot = document.createElement("span");
    dot.className = "shadow-dot";
    dot.style.cssText = `display:inline-block;width:9px;height:9px;border-radius:50%;flex-shrink:0;background-color:${isActive ? color : "rgba(148,163,184,0.35)"};`;
    slot.appendChild(dot);

    const label = document.createElement("span");
    label.className = "shadow-label";
    label.textContent = lvl.reverseEcho && isActive ? `S${idx + 1}/R${idx + 1}` : `S${idx + 1}`;
    slot.appendChild(label);

    if (lvl.reverseEcho && isActive) {
      const revDot = document.createElement("span");
      revDot.className = "shadow-dot reverse-dot";
      revDot.style.cssText = `display:inline-block;width:7px;height:7px;border-radius:50%;flex-shrink:0;background-color:${REVERSE_COLOR};`;
      slot.appendChild(revDot);
    }

    shadowRosterEl.appendChild(slot);
  }
}

function renderChannelLEDs() {
  const active = getActiveChannels();
  ["A", "B", "C"].forEach(ch => {
    const led = channelLedEls[ch];
    if (!led) return;
    const isUsed = levelUsesChannel(ch);
    const isActive = Boolean(active[ch]);
    const color = CHANNEL_COLORS[ch];

    led.classList.toggle("active", isActive);
    led.classList.toggle("on", isActive);
    led.classList.toggle("unused", !isUsed);
    led.setAttribute("data-active", String(isActive));
    led.setAttribute(
      "aria-label",
      `Ալիք ${ch}՝ ${!isUsed ? "չի օգտագործվում" : (isActive ? "ակտիվ է" : "անջատված է")}`
    );
    led.style.backgroundColor = isActive
      ? color
      : (isUsed ? "rgba(100, 116, 139, 0.35)" : "rgba(51, 65, 85, 0.2)");
    led.style.borderColor = isActive
      ? color
      : (isUsed ? "rgba(197, 155, 79, 0.4)" : "rgba(148, 163, 184, 0.16)");

    const item = led.closest(".channel-item");
    if (item) {
      item.classList.toggle("active", isActive);
      item.classList.toggle("unused", !isUsed);
      item.style.opacity = isUsed ? "1" : "0.45";
    }
  });
}

function renderTimeline() {
  if (!timelineTrack) return;
  const lvl = LEVELS[currentLevelIndex];
  const maxSteps = Math.max(1, levelMaxMoves);
  const parMoves = lvl?.parMoves ?? maxSteps;

  if (timelineMeta) {
    timelineMeta.textContent = `Քայլ ${stepCount} / ${maxSteps} · Par ${parMoves}`;
  }

  timelineTrack.innerHTML = "";
  if (timelineScale) {
    timelineScale.innerHTML = "";
  }

  const labelStep = maxSteps <= 15 ? 1 : (maxSteps <= 26 ? 2 : 5);

  for (let s = 1; s <= maxSteps; s++) {
    const slot = document.createElement("div");
    slot.className = "timeline-slot";
    if (s < stepCount) slot.classList.add("past");
    else if (s === stepCount) slot.classList.add("current");
    if (s === parMoves) slot.classList.add("par");

    const pt = currentPath[s];
    if (pt) {
      const cell = grid[pt.y]?.[pt.x];
      if (cell === "a" || cell === "b" || cell === "c") {
        const dot = document.createElement("span");
        dot.className = "timeline-dot";
        dot.style.backgroundColor = CHANNEL_COLORS[cell.toUpperCase()];
        slot.appendChild(dot);
      }
    }

    timelineTrack.appendChild(slot);

    if (timelineScale) {
      const tick = document.createElement("span");
      tick.className = "timeline-tick";
      if (s < stepCount) tick.classList.add("past");
      else if (s === stepCount) tick.classList.add("current");
      if (s === parMoves) tick.classList.add("par");

      const showNumber =
        s === 1 ||
        s === maxSteps ||
        s === stepCount ||
        s === parMoves ||
        s % labelStep === 0;
      tick.textContent = showNumber ? String(s) : "";
      timelineScale.appendChild(tick);
    }
  }
}

function updateHUD() {
  const lvl = LEVELS[currentLevelIndex];
  if (levelDisplay) levelDisplay.textContent = `${currentLevelIndex + 1} / ${LEVELS.length}`;
  if (movesDisplay) movesDisplay.textContent = `${stepCount} / ${levelMaxMoves}`;
  if (shadowsDisplay) shadowsDisplay.textContent = `${shadows.length} / ${lvl.maxShadows}`;
  if (parDisplay) {
    parDisplay.textContent = `${lvl.parMoves ?? levelMaxMoves} / ${lvl.parShadows ?? lvl.maxShadows}`;
  }
  if (btnUndo) {
    btnUndo.disabled = stepCount <= 0 || stepHistory.length === 0 || levelCompleted || levelFailed || mineCollapseActive;
  }
  if (btnLoop) {
    btnLoop.disabled = levelCompleted || levelFailed || mineCollapseActive;
  }
  renderShadowRoster();
  renderChannelLEDs();
  renderTimeline();
}

function updateAnimations(dtFactor) {
  const smooth = (rate) => 1 - Math.pow(1 - rate, dtFactor);
  const trailProb = (p) => 1 - Math.pow(1 - p, dtFactor);
  const lvl = LEVELS[currentLevelIndex];
  const moveFactor = smooth(0.25);

  const dxPlayer = playerPos.x - visualPlayer.x;
  const dyPlayer = playerPos.y - visualPlayer.y;
  const distPlayer = Math.hypot(dxPlayer, dyPlayer);
  if (distPlayer > 1.5) {
    visualPlayer.x = playerPos.x;
    visualPlayer.y = playerPos.y;
  } else {
    if (distPlayer > 0.08 && Math.random() < trailProb(0.65) && !levelFailed) {
      spawnTrailParticle(visualPlayer.x, visualPlayer.y, "#4f8cff", 3);
    }
    visualPlayer.x += dxPlayer * moveFactor;
    visualPlayer.y += dyPlayer * moveFactor;
  }

  if (levelFailed && (failType === "pit" || failType === "mine")) {
    playerFallScale += (0 - playerFallScale) * smooth(0.16);
  }

  if (collapsingTiles.length > 0) {
    const dtMs = dtFactor * 16.6667;
    collapsingTiles.forEach(tile => {
      tile.elapsed += dtMs;
      if (tile.elapsed < tile.delay) return;

      tile.progress = Math.min(1, (tile.elapsed - tile.delay) / 280);
      if (tile.progress >= 1 && !tile.broken) {
        tile.broken = true;
        grid[tile.y][tile.x] = "O";
        sfx.crack();
        spawnParticles(tile.x, tile.y, "#f97316", 12, 0.8, 2.6);
        shakeTime = Math.max(shakeTime, 6);

        if (tile.isCenter) {
          mineCollapseActive = false;
          triggerFailure(
            "mine",
            "Ականը փլեց հատակը",
            "Թաքնված ականի վրա կանգնելիս սկզբում փլվում է շրջակայքը, ապա՝ քո տակի հատակը։ Ուշադիր նայիր սալիկների թույլ նշաններին։"
          );
        }
      }
    });
  }

  shadows.forEach((shadowPath, idx) => {
    const target = shadowPath[Math.min(stepCount, shadowPath.length - 1)];
    if (target && visualShadows[idx]) {
      const dxS = target.x - visualShadows[idx].x;
      const dyS = target.y - visualShadows[idx].y;
      const distS = Math.hypot(dxS, dyS);
      if (distS > 1.5) {
        visualShadows[idx].x = target.x;
        visualShadows[idx].y = target.y;
      } else {
        const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];
        if (distS > 0.08 && Math.random() < trailProb(0.45)) {
          spawnTrailParticle(visualShadows[idx].x, visualShadows[idx].y, color, 2.5);
        }
        visualShadows[idx].x += dxS * moveFactor;
        visualShadows[idx].y += dyS * moveFactor;
      }
    }

    if (lvl && lvl.reverseEcho && visualReverseShadows[idx]) {
      const revTarget = getReverseShadowPos(shadowPath, stepCount);
      if (revTarget) {
        const dxR = revTarget.x - visualReverseShadows[idx].x;
        const dyR = revTarget.y - visualReverseShadows[idx].y;
        const distR = Math.hypot(dxR, dyR);
        if (distR > 1.5) {
          visualReverseShadows[idx].x = revTarget.x;
          visualReverseShadows[idx].y = revTarget.y;
        } else {
          if (distR > 0.08 && Math.random() < trailProb(0.45)) {
            spawnTrailParticle(visualReverseShadows[idx].x, visualReverseShadows[idx].y, REVERSE_COLOR, 2.5);
          }
          visualReverseShadows[idx].x += dxR * moveFactor;
          visualReverseShadows[idx].y += dyR * moveFactor;
        }
      }
    }
  });

  const revealSmooth = smooth(0.14);
  boardScale += (1 - boardScale) * revealSmooth;
  boardAlpha += (1 - boardAlpha) * revealSmooth;
  if (levelRevealProgress < rows + cols + 4) {
    levelRevealProgress += 0.65 * dtFactor;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dtFactor;
    p.y += p.vy * dtFactor;
    p.life -= p.decay * dtFactor;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.radius += (r.maxRadius - r.radius) * revealSmooth;
    r.alpha -= 0.032 * dtFactor;
    if (r.alpha <= 0) ripples.splice(i, 1);
  }

  if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dtFactor);
}

function drawPitCell(x, y, size) {
  const outer = Math.max(1, size * 0.04);
  const lipH = Math.max(3, Math.round(size * 0.18));
  const innerX = x + outer;
  const innerY = y + outer;
  const innerW = Math.max(1, size - outer * 2);
  const innerH = Math.max(1, size - outer * 2);

  ctx.fillStyle = "#06070c";
  ctx.fillRect(innerX, innerY, innerW, innerH);

  ctx.fillStyle = "#171c2e";
  ctx.fillRect(innerX, innerY, innerW, Math.min(lipH, innerH));

  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fillRect(innerX, innerY + Math.min(lipH, innerH), innerW, Math.max(2, Math.round(size * 0.08)));

  const inset = Math.max(1.5, size * 0.08);
  ctx.strokeStyle = "rgba(255, 92, 108, 0.35)";
  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.strokeRect(x + inset, y + inset, Math.max(1, size - inset * 2), Math.max(1, size - inset * 2));
}

function startRenderLoop() {
  if (renderFrameId === null && !isInMenu) {
    lastFrameTime = 0;
    renderFrameId = requestAnimationFrame(render);
  }
}

function stopRenderLoop() {
  if (renderFrameId !== null) {
    cancelAnimationFrame(renderFrameId);
    renderFrameId = null;
  }
  lastFrameTime = 0;
}

function render(timestamp = 0) {
  renderFrameId = null;
  if (isInMenu) return;

  const dtMs = lastFrameTime ? Math.min(50, Math.max(0, timestamp - lastFrameTime)) : 16.6667;
  lastFrameTime = timestamp;
  const dtFactor = dtMs / 16.6667;

  updateAnimations(dtFactor);

  if (!cols || !rows) {
    renderFrameId = requestAnimationFrame(render);
    return;
  }

  const logicalWidth = cols * tileSize;
  const logicalHeight = rows * tileSize;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.clearRect(0, 0, logicalWidth, logicalHeight);
  ctx.globalAlpha = Math.max(0, Math.min(1, boardAlpha));

  const cxCenter = logicalWidth / 2;
  const cyCenter = logicalHeight / 2;
  const shakeAmp = Math.max(2, tileSize * 0.11);
  ctx.translate(cxCenter, cyCenter);
  ctx.scale(boardScale, boardScale);
  if (shakeTime > 0) {
    const dx = (Math.random() - 0.5) * shakeAmp;
    const dy = (Math.random() - 0.5) * shakeAmp;
    ctx.translate(dx, dy);
  }
  ctx.translate(-cxCenter, -cyCenter);

  const active = getActiveChannels();
  const lvl = LEVELS[currentLevelIndex];
  const pulse = (Math.sin(timestamp * 0.005) + 1) * 0.5;
  const wave = Math.sin(timestamp * 0.007);

  const padSmall = Math.max(1.5, tileSize * 0.08);
  const padMed = Math.max(2, tileSize * 0.12);
  const lwBase = Math.max(1, tileSize * 0.036);
  const lwBold = Math.max(1.2, tileSize * 0.046);

  const drawWithTileReveal = (r, c, drawFn) => {
    const tileFactor = Math.max(0, Math.min(1, (levelRevealProgress - (r + c) * 0.55) / 2.2));
    if (tileFactor <= 0.01) return;

    const x = c * tileSize;
    const y = r * tileSize;
    const tcx = x + tileSize / 2;
    const tcy = y + tileSize / 2;

    ctx.save();
    ctx.globalAlpha *= tileFactor;
    ctx.translate(tcx, tcy);
    ctx.scale(0.65 + 0.35 * tileFactor, 0.65 + 0.35 * tileFactor);
    ctx.translate(-tcx, -tcy);
    drawFn(x, y, tcx, tcy);
    ctx.restore();
  };

  // 1. Ռեալիստիկ քարե/մետաղական 2.5D հատակի սալիկներ և պատեր
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      drawWithTileReveal(r, c, (x, y, tcx, tcy) => {
        const isEven = (r + c) % 2 === 0;
        const floorGrad = ctx.createLinearGradient(x, y, x + tileSize, y + tileSize);
        if (isEven) {
          floorGrad.addColorStop(0, "#1d2438");
          floorGrad.addColorStop(1, "#141928");
        } else {
          floorGrad.addColorStop(0, "#212940");
          floorGrad.addColorStop(1, "#171d2e");
        }
        ctx.fillStyle = floorGrad;
        ctx.fillRect(x, y, tileSize, tileSize);

        // Սալիկի վերին/ձախի լուսավոր եզր (bevel)
        ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
        ctx.lineWidth = Math.max(1, tileSize * 0.02);
        ctx.beginPath();
        ctx.moveTo(x + 1, y + tileSize - 1);
        ctx.lineTo(x + 1, y + 1);
        ctx.lineTo(x + tileSize - 1, y + 1);
        ctx.stroke();

        // Սալիկի ներքևի/աջի մուգ կար
        ctx.strokeStyle = "rgba(5, 7, 14, 0.65)";
        ctx.beginPath();
        ctx.moveTo(x + tileSize - 0.5, y + 1);
        ctx.lineTo(x + tileSize - 0.5, y + tileSize - 0.5);
        ctx.lineTo(x + 1, y + tileSize - 0.5);
        ctx.stroke();

        // Մանր քարե ճաքեր (կայուն՝ կախված կոորդինատից)
        const tileHash = ((r * 73 + c * 137) % 19);
        if (cell !== "#" && tileHash < 5) {
          ctx.strokeStyle = "rgba(8, 11, 20, 0.45)";
          ctx.lineWidth = Math.max(0.8, tileSize * 0.018);
          ctx.beginPath();
          if (tileHash === 0) {
            ctx.moveTo(x + tileSize * 0.2, y + tileSize * 0.15);
            ctx.lineTo(x + tileSize * 0.36, y + tileSize * 0.32);
            ctx.lineTo(x + tileSize * 0.28, y + tileSize * 0.46);
          } else if (tileHash === 2) {
            ctx.moveTo(x + tileSize * 0.78, y + tileSize * 0.62);
            ctx.lineTo(x + tileSize * 0.62, y + tileSize * 0.74);
            ctx.lineTo(x + tileSize * 0.52, y + tileSize * 0.9);
          } else {
            ctx.moveTo(x + tileSize * 0.14, y + tileSize * 0.78);
            ctx.lineTo(x + tileSize * 0.32, y + tileSize * 0.68);
          }
          ctx.stroke();
        }

        // Պատի հարթ 2.5D ստվերը անմիջապես տակի հատակի վրա
        if (cell !== "#" && cell !== "O" && cell !== "_" && grid[r - 1]?.[c] === "#") {
          const shGrad = ctx.createLinearGradient(x, y, x, y + Math.max(4, tileSize * 0.26));
          shGrad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
          shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = shGrad;
          ctx.fillRect(x, y, tileSize, Math.max(4, tileSize * 0.26));
        }

        if (cell === "#") {
          const hasWallBelow = grid[r + 1]?.[c] === "#";
          const hasWallAbove = grid[r - 1]?.[c] === "#";
          const sideH = Math.max(4, Math.round(tileSize * 0.24));
          const topH = hasWallBelow ? tileSize : tileSize - sideH;

          // Պատի վերին մակերես՝ քարե/մետաղական գրադիենտով
          const wallTopGrad = ctx.createLinearGradient(x, y, x, y + topH);
          wallTopGrad.addColorStop(0, "#465273");
          wallTopGrad.addColorStop(1, "#2d364f");
          ctx.fillStyle = wallTopGrad;
          ctx.fillRect(x, y, tileSize, topH);

          // Վերին քարե սալերի բաժանման կարեր
          ctx.strokeStyle = "rgba(12, 16, 28, 0.5)";
          ctx.lineWidth = Math.max(1, tileSize * 0.025);
          ctx.beginPath();
          ctx.moveTo(x, y + topH * 0.52);
          ctx.lineTo(x + tileSize, y + topH * 0.52);
          const jointX = (r + c) % 2 === 0 ? x + tileSize * 0.5 : x + tileSize * 0.35;
          ctx.moveTo(jointX, y);
          ctx.lineTo(jointX, y + topH * 0.52);
          ctx.moveTo(x + tileSize - (jointX - x), y + topH * 0.52);
          ctx.lineTo(x + tileSize - (jointX - x), y + topH);
          ctx.stroke();

          // Եզրային մետաղական փոքր շեշտ (եթե վերևում պատ չկա)
          if (!hasWallAbove) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
            ctx.fillRect(x, y, tileSize, Math.max(1.5, Math.round(tileSize * 0.055)));
          }

          // Պատի 2.5D առջևի կողային պատը (եթե ներքևում պատ չկա)
          if (!hasWallBelow) {
            const wallSideGrad = ctx.createLinearGradient(x, y + topH, x, y + tileSize);
            wallSideGrad.addColorStop(0, "#232b40");
            wallSideGrad.addColorStop(1, "#121724");
            ctx.fillStyle = wallSideGrad;
            ctx.fillRect(x, y + topH, tileSize, sideH);

            // Կողային քարե բաժանում
            ctx.strokeStyle = "rgba(5, 7, 14, 0.6)";
            ctx.lineWidth = Math.max(1, tileSize * 0.025);
            ctx.beginPath();
            ctx.moveTo(x + tileSize * 0.5, y + topH);
            ctx.lineTo(x + tileSize * 0.5, y + tileSize);
            ctx.stroke();

            // Անկյունային բարակ ընդգծում (topH եզր)
            ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
            ctx.fillRect(x, y + topH, tileSize, 1);

            // Հատակին կպչող մուգ գիծ
            ctx.fillStyle = "#090c14";
            ctx.fillRect(x, y + tileSize - 1, tileSize, 1);
          }
        } else if (cell === "O" || cell === "_") {
          drawPitCell(x, y, tileSize);
        } else if (cell === "M") {
          // Քիչ երևացող ական՝ շատ թույլ եզրագիծ և աղոտ կենտրոնական կետ
          const mInset = tileSize * 0.28;
          ctx.strokeStyle = "rgba(255, 123, 0, 0.16)";
          ctx.lineWidth = Math.max(0.8, tileSize * 0.02);
          ctx.strokeRect(x + mInset, y + mInset, Math.max(1, tileSize - mInset * 2), Math.max(1, tileSize - mInset * 2));

          ctx.fillStyle = "rgba(255, 92, 108, 0.22)";
          ctx.beginPath();
          ctx.arc(tcx, tcy, Math.max(1.2, tileSize * 0.055), 0, Math.PI * 2);
          ctx.fill();
        } else if (cell === "X") {
          const broken = isCrackedBroken(c, r, stepCount);
          const crackedOnce = crackedStepMap[`${c},${r}`] !== undefined;
          if (broken) {
            drawPitCell(x, y, tileSize);
          } else {
            ctx.fillStyle = crackedOnce ? "rgba(249, 115, 22, 0.25)" : "rgba(249, 115, 22, 0.12)";
            const xPad = padSmall * 0.8;
            ctx.fillRect(x + xPad, y + xPad, Math.max(1, tileSize - xPad * 2), Math.max(1, tileSize - xPad * 2));
            ctx.strokeStyle = "#f97316";
            ctx.lineWidth = lwBase;
            const jitter = wave * tileSize * 0.025;
            ctx.beginPath();
            ctx.moveTo(x + tileSize * 0.16, y + tileSize * 0.16);
            ctx.lineTo(tcx + jitter, tcy - jitter * 0.5);
            ctx.lineTo(x + tileSize * 0.84, y + tileSize * 0.22);
            ctx.moveTo(tcx + jitter, tcy - jitter * 0.5);
            ctx.lineTo(x + tileSize * 0.24, y + tileSize * 0.84);
            ctx.stroke();
          }
        } else if (cell === "S") {
          // 2.5D Մուտքի մետաղական հարթակ (Start Pad)
          const pad = Math.max(2, tileSize * 0.1);
          const innerSize = Math.max(1, tileSize - pad * 2);

          // Մուգ ներքին փոս/շրջանակ
          ctx.fillStyle = "#111624";
          ctx.fillRect(x + pad, y + pad, innerSize, innerSize);

          // Թեթև ուռուցիկ կապտավուն մետաղական սալիկ
          const sGrad = ctx.createLinearGradient(x + pad, y + pad, x + tileSize - pad, y + tileSize - pad);
          sGrad.addColorStop(0, "#293a59");
          sGrad.addColorStop(1, "#182236");
          ctx.fillStyle = sGrad;
          const platePad = pad + tileSize * 0.05;
          const plateSize = Math.max(1, tileSize - platePad * 2);
          ctx.fillRect(x + platePad, y + platePad, plateSize, plateSize);

          // 4 անկյունների փոքր գամեր
          const rOff = pad + tileSize * 0.11;
          ctx.fillStyle = "#6c84b3";
          [
            [x + rOff, y + rOff],
            [x + tileSize - rOff, y + rOff],
            [x + rOff, y + tileSize - rOff],
            [x + tileSize - rOff, y + tileSize - rOff]
          ].forEach(([rx, ry]) => {
            ctx.beginPath();
            ctx.arc(rx, ry, Math.max(1, tileSize * 0.022), 0, Math.PI * 2);
            ctx.fill();
          });

          // Կենտրոնական մեղմ իմպուլսող կապույտ օղակ
          const ringR = tileSize * (0.2 + pulse * 0.025);
          ctx.strokeStyle = "rgba(79, 140, 255, 0.75)";
          ctx.lineWidth = Math.max(1.2, tileSize * 0.036);
          ctx.beginPath();
          ctx.arc(tcx, tcy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Ներքին խաչաձև/սլաքային նշան (տելեպորտի հիմք)
          ctx.fillStyle = "rgba(79, 140, 255, 0.45)";
          ctx.beginPath();
          ctx.arc(tcx, tcy, Math.max(1.2, tileSize * 0.06), 0, Math.PI * 2);
          ctx.fill();

        } else if (cell === "E") {
          // 2.5D Ելքի զրահապատ պորտալ-հարթակ (Exit Gate)
          const pad = Math.max(2, tileSize * 0.08);
          const innerSize = Math.max(1, tileSize - pad * 2);

          // Մետաղական արտաքին շրջանակ
          const eBaseGrad = ctx.createLinearGradient(x, y + pad, x, y + tileSize - pad);
          eBaseGrad.addColorStop(0, "#1c3833");
          eBaseGrad.addColorStop(1, "#0e1d1c");
          ctx.fillStyle = eBaseGrad;
          ctx.fillRect(x + pad, y + pad, innerSize, innerSize);

          ctx.strokeStyle = "#2b6355";
          ctx.lineWidth = Math.max(1, tileSize * 0.032);
          ctx.strokeRect(x + pad, y + pad, innerSize, innerSize);

          // 4 անկյունների ոսկեգույն/զմրուխտ գամեր
          const rOff = pad + tileSize * 0.09;
          ctx.fillStyle = "#5ee6b8";
          [
            [x + rOff, y + rOff],
            [x + tileSize - rOff, y + rOff],
            [x + rOff, y + tileSize - rOff],
            [x + tileSize - rOff, y + tileSize - rOff]
          ].forEach(([rx, ry]) => {
            ctx.beginPath();
            ctx.arc(rx, ry, Math.max(1, tileSize * 0.024), 0, Math.PI * 2);
            ctx.fill();
          });

          // Խորացված մուգ կենտրոն
          const pitPad = pad + tileSize * 0.1;
          const pitSize = Math.max(1, tileSize - pitPad * 2);
          ctx.fillStyle = "#081211";
          ctx.fillRect(x + pitPad, y + pitPad, pitSize, pitSize);

          // Կենտրոնական անիմացվող զմրուխտ շրջանակներ
          ctx.strokeStyle = "#00e5a0";
          ctx.lineWidth = Math.max(1.4, tileSize * 0.04);
          ctx.beginPath();
          ctx.arc(tcx, tcy, tileSize * (0.21 + pulse * 0.03), 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "rgba(0, 229, 160, 0.55)";
          ctx.lineWidth = Math.max(1, tileSize * 0.028);
          const sqSize = tileSize * (0.16 + (1 - pulse) * 0.04);
          ctx.strokeRect(tcx - sqSize / 2, tcy - sqSize / 2, sqSize, sqSize);

          // Կենտրոնական կորիզ
          ctx.fillStyle = "#00e5a0";
          ctx.beginPath();
          ctx.arc(tcx, tcy, Math.max(1.5, tileSize * (0.065 + pulse * 0.02)), 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
  }

  // 2. Էներգետիկ կապերի գծեր (a->A/1, b->B/2, c->C/3)
  ["a", "b", "c"].forEach(btnChar => {
    const ch = btnChar.toUpperCase();
    const bridgeChar = ch === "A" ? "1" : ch === "B" ? "2" : "3";
    const isActive = active[ch];
    const lineColor = CHANNEL_COLORS[ch];

    const sources = [];
    const targets = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        const cx = c * tileSize + tileSize / 2;
        const cy = r * tileSize + tileSize / 2;
        if (cell === btnChar) sources.push({ x: cx, y: cy });
        if (cell === ch || cell === bridgeChar) targets.push({ x: cx, y: cy });
      }
    }

    if (sources.length > 0 && targets.length > 0) {
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.globalAlpha *= isActive ? 0.55 + pulse * 0.12 : 0.16;
      ctx.lineWidth = isActive ? Math.max(1.2, tileSize * 0.042) : Math.max(0.8, tileSize * 0.025);
      ctx.setLineDash(isActive ? [] : [Math.max(2, tileSize * 0.09), Math.max(2, tileSize * 0.09)]);
      if (!isActive) {
        ctx.lineDashOffset = -timestamp * 0.015;
      }

      sources.forEach(src => {
        targets.forEach(tgt => {
          ctx.beginPath();
          ctx.moveTo(src.x, src.y);
          ctx.lineTo(tgt.x, src.y);
          ctx.lineTo(tgt.x, tgt.y);
          ctx.stroke();
        });
      });

      ctx.restore();
    }
  });

  // 3. Պորտալների միջև կապի գիծ (P <-> P)
  const portals = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === "P") {
        portals.push({ x: c * tileSize + tileSize / 2, y: r * tileSize + tileSize / 2 });
      }
    }
  }
  if (portals.length === 2) {
    ctx.save();
    ctx.strokeStyle = "#22d3ee";
    ctx.globalAlpha *= 0.25 + pulse * 0.1;
    ctx.lineWidth = Math.max(1, tileSize * 0.028);
    ctx.setLineDash([Math.max(2, tileSize * 0.06), Math.max(3, tileSize * 0.11)]);
    ctx.lineDashOffset = -timestamp * 0.02;
    ctx.beginPath();
    ctx.moveTo(portals[0].x, portals[0].y);
    ctx.lineTo(portals[1].x, portals[1].y);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Ստվերների ուղու գծերը
  shadows.forEach((shadowPath, idx) => {
    const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha *= 0.25;
    ctx.lineWidth = Math.max(1.2, tileSize * 0.055);
    ctx.beginPath();
    shadowPath.forEach((pt, i) => {
      const px = pt.x * tileSize + tileSize / 2;
      const py = pt.y * tileSize + tileSize / 2;
      const prevPt = i > 0 ? shadowPath[i - 1] : null;
      const isJump = !prevPt || pt.teleported || Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) > 1.5;
      if (isJump) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  });

  // 5. Կոճակներ, դռներ (ռեալիստիկ 2.5D), կամուրջներ, բեկորներ և պորտալներ
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (
        cell !== "+" && cell !== "P" &&
        cell !== "a" && cell !== "b" && cell !== "c" &&
        cell !== "A" && cell !== "B" && cell !== "C" &&
        cell !== "1" && cell !== "2" && cell !== "3"
      ) {
        continue;
      }

      drawWithTileReveal(r, c, (x, y, tcx, tcy) => {
        if (cell === "+") {
          ctx.fillStyle = "#38bdf8";
          ctx.beginPath();
          const sr = tileSize * (0.19 + pulse * 0.04);
          ctx.moveTo(tcx, tcy - sr);
          ctx.lineTo(tcx + sr, tcy);
          ctx.lineTo(tcx, tcy + sr);
          ctx.lineTo(tcx - sr, tcy);
          ctx.closePath();
          ctx.fill();
        } else if (cell === "P") {
          ctx.strokeStyle = "#22d3ee";
          ctx.lineWidth = lwBold;
          ctx.beginPath();
          ctx.arc(tcx, tcy, tileSize * (0.28 + pulse * 0.04), 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "#a855f7";
          ctx.lineWidth = lwBase;
          ctx.beginPath();
          ctx.arc(tcx, tcy, tileSize * (0.16 + (1 - pulse) * 0.045), 0, Math.PI * 2);
          ctx.stroke();
        } else if (cell === "a" || cell === "b" || cell === "c") {
          const ch = cell.toUpperCase();
          const isPressed = active[ch];
          const color = CHANNEL_COLORS[ch];

          // Քարե/մետաղական քառակուսի հիմք (սալիկ)
          const basePad = tileSize * 0.14;
          ctx.fillStyle = "#161b29";
          ctx.fillRect(x + basePad, y + basePad, tileSize - basePad * 2, tileSize - basePad * 2);
          ctx.strokeStyle = "#2c354f";
          ctx.lineWidth = Math.max(1, tileSize * 0.03);
          ctx.strokeRect(x + basePad, y + basePad, tileSize - basePad * 2, tileSize - basePad * 2);

          // Հիմքի 4 անկյունների փոքր պտուտակներ (գամեր)
          const rOff = tileSize * 0.21;
          ctx.fillStyle = "#4b556e";
          [
            [x + rOff, y + rOff],
            [x + tileSize - rOff, y + rOff],
            [x + rOff, y + tileSize - rOff],
            [x + tileSize - rOff, y + tileSize - rOff]
          ].forEach(([rx, ry]) => {
            ctx.beginPath();
            ctx.arc(rx, ry, Math.max(1, tileSize * 0.025), 0, Math.PI * 2);
            ctx.fill();
          });

          // Կոճակի ստվերը (սեղմված ժամանակ գրեթե անհետանում է)
          const capRadius = isPressed ? tileSize * 0.2 : tileSize * 0.23;
          const capY = isPressed ? tcy + tileSize * 0.02 : tcy - tileSize * 0.04;

          if (!isPressed) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
            ctx.beginPath();
            ctx.arc(tcx, tcy + tileSize * 0.05, capRadius * 1.02, 0, Math.PI * 2);
            ctx.fill();
          }

          // Կոճակի գլխարկը՝ ծավալուն գրադիենտով
          const btnGrad = ctx.createRadialGradient(
            tcx - capRadius * 0.3,
            capY - capRadius * 0.3,
            capRadius * 0.1,
            tcx,
            capY,
            capRadius
          );
          btnGrad.addColorStop(0, "#ffffff");
          btnGrad.addColorStop(0.22, color);
          btnGrad.addColorStop(1, "#0f1420");

          ctx.fillStyle = btnGrad;
          ctx.beginPath();
          ctx.arc(tcx, capY, capRadius, 0, Math.PI * 2);
          ctx.fill();

          // Ալիքի նշանը (A: ○, B: △, C: □)
          ctx.strokeStyle = "rgba(10, 14, 24, 0.65)";
          ctx.lineWidth = Math.max(1, tileSize * 0.032);
          const symR = tileSize * 0.08;
          ctx.beginPath();
          if (ch === "A") {
            ctx.arc(tcx, capY, symR, 0, Math.PI * 2);
          } else if (ch === "B") {
            ctx.moveTo(tcx, capY - symR);
            ctx.lineTo(tcx + symR, capY + symR * 0.8);
            ctx.lineTo(tcx - symR, capY + symR * 0.8);
            ctx.closePath();
          } else {
            ctx.rect(tcx - symR * 0.85, capY - symR * 0.85, symR * 1.7, symR * 1.7);
          }
          ctx.stroke();
        } else if (cell === "A" || cell === "B" || cell === "C") {
          const isOpen = active[cell];
          const color = CHANNEL_COLORS[cell];

          if (isOpen) {
            // Բաց դուռ՝ հատակին մնում են երկու կողային մետաղական ուղղորդիչներ (ռելսեր)
            const railW = Math.max(2, tileSize * 0.12);
            ctx.fillStyle = "#22293d";
            ctx.fillRect(x, y + tileSize * 0.08, railW, tileSize * 0.84);
            ctx.fillRect(x + tileSize - railW, y + tileSize * 0.08, railW, tileSize * 0.84);

            ctx.strokeStyle = color;
            ctx.globalAlpha *= 0.45;
            ctx.lineWidth = Math.max(1, tileSize * 0.03);
            ctx.setLineDash([Math.max(2, tileSize * 0.08), Math.max(2, tileSize * 0.08)]);
            ctx.strokeRect(x + padMed, y + padMed, Math.max(1, tileSize - padMed * 2), Math.max(1, tileSize - padMed * 2));
            ctx.setLineDash([]);
          } else {
            // Փակ ռեալիստիկ զրահադուռ՝ մետաղական շրջանակով, կարերով և գամերով
            const pad = Math.max(1, tileSize * 0.05);
            const sideH = Math.max(4, Math.round(tileSize * 0.18));
            const doorW = tileSize - pad * 2;
            const doorH = tileSize - pad * 2 - sideH;

            // 2.5D ստորին հաստ եզր (դռան հաստությունը)
            ctx.fillStyle = "#101420";
            ctx.fillRect(x + pad, y + pad, doorW, tileSize - pad * 2);

            // Դռան առջևի մետաղական մակերես՝ գրադիենտով
            const doorGrad = ctx.createLinearGradient(x, y + pad, x, y + pad + doorH);
            doorGrad.addColorStop(0, "#4b5575");
            doorGrad.addColorStop(0.5, "#2b334b");
            doorGrad.addColorStop(1, "#181e2e");
            ctx.fillStyle = doorGrad;
            ctx.fillRect(x + pad, y + pad, doorW, doorH);

            // Մեջտեղի ուղղահայաց կար (երկփեղկ զրահադռան էֆեկտ)
            ctx.strokeStyle = "rgba(10, 14, 24, 0.7)";
            ctx.lineWidth = Math.max(1, tileSize * 0.035);
            ctx.beginPath();
            ctx.moveTo(tcx, y + pad);
            ctx.lineTo(tcx, y + pad + doorH);
            ctx.stroke();

            // Վերևի լուսավոր եզր
            ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
            ctx.fillRect(x + pad, y + pad, doorW, Math.max(1.5, tileSize * 0.04));

            // 4 անկյունների մետաղական գամեր
            const bOff = pad + tileSize * 0.11;
            ctx.fillStyle = "#8a95b5";
            [
              [x + bOff, y + bOff],
              [x + tileSize - bOff, y + bOff],
              [x + bOff, y + pad + doorH - tileSize * 0.11],
              [x + tileSize - bOff, y + pad + doorH - tileSize * 0.11]
            ].forEach(([bx, by]) => {
              ctx.beginPath();
              ctx.arc(bx, by, Math.max(1.1, tileSize * 0.03), 0, Math.PI * 2);
              ctx.fill();
            });

            // Կենտրոնական գունավոր կողպեք / էներգետիկ կնիք
            const lockY = y + pad + doorH * 0.5;
            ctx.fillStyle = "#0f1320";
            ctx.beginPath();
            ctx.arc(tcx, lockY, tileSize * 0.16, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.5, tileSize * 0.045);
            ctx.beginPath();
            ctx.arc(tcx, lockY, tileSize * 0.14, 0, Math.PI * 2);
            ctx.stroke();

            // Կողպեքի անցքը ներսում
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(tcx, lockY - tileSize * 0.025, Math.max(1.4, tileSize * 0.045), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(tcx - tileSize * 0.02, lockY - tileSize * 0.01, tileSize * 0.04, tileSize * 0.08);
          }
        } else if (cell === "1" || cell === "2" || cell === "3") {
          const ch = cell === "1" ? "A" : cell === "2" ? "B" : "C";
          const isActive = active[ch];
          if (isActive) {
            ctx.fillStyle = CHANNEL_COLORS[ch];
            ctx.globalAlpha *= 0.3 + pulse * 0.1;
            const bPad = padSmall * 0.8;
            ctx.fillRect(x + bPad, y + bPad, Math.max(1, tileSize - bPad * 2), Math.max(1, tileSize - bPad * 2));
          } else {
            drawPitCell(x, y, tileSize);
          }
        }
      });
    }
  }

  // 5.5 Լազերային ճառագայթներ և ճառագայթարձակներ
  if (lvl && Array.isArray(lvl.lasers) && lvl.lasers.length > 0) {
    lvl.lasers.forEach(laser => {
      const activeLaser = isLaserActiveAtStep(laser, stepCount, active);
      const beamCells = getLaserBeamCells(laser, stepCount, active);
      const sx = laser.x * tileSize + tileSize / 2;
      const sy = laser.y * tileSize + tileSize / 2;

      if (activeLaser && beamCells.length > 0) {
        const lastCell = beamCells[beamCells.length - 1];
        const ex = lastCell.x * tileSize + tileSize / 2;
        const ey = lastCell.y * tileSize + tileSize / 2;

        ctx.save();
        ctx.strokeStyle = LASER_COLOR;
        ctx.lineWidth = Math.max(2, tileSize * (0.1 + pulse * 0.03));
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = "#ffe5ea";
        ctx.lineWidth = Math.max(1, tileSize * 0.032);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = "#1a2030";
      ctx.strokeStyle = laser.channel ? CHANNEL_COLORS[laser.channel] : LASER_COLOR;
      ctx.lineWidth = Math.max(1.2, tileSize * 0.04);
      ctx.beginPath();
      ctx.arc(sx, sy, tileSize * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = activeLaser ? LASER_COLOR : "#475569";
      ctx.beginPath();
      ctx.arc(sx, sy, tileSize * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  // 5.6 Փլուզվող սալիկների անիմացիա (ականի շղթայական փլուզում)
  if (collapsingTiles.length > 0) {
    collapsingTiles.forEach(tile => {
      if (tile.broken) return;
      const tx = tile.x * tileSize;
      const ty = tile.y * tileSize;
      const cx = tx + tileSize / 2;
      const cy = ty + tileSize / 2;
      const p = tile.progress;

      ctx.save();
      if (p <= 0) {
        ctx.fillStyle = tile.isCenter
          ? "rgba(255, 42, 85, 0.28)"
          : "rgba(255, 123, 0, 0.18)";
        ctx.fillRect(tx, ty, tileSize, tileSize);
      } else {
        const scale = Math.max(0.05, 1 - p * 0.85);
        ctx.globalAlpha *= 1 - p * 0.8;
        ctx.translate(cx, cy + p * tileSize * 0.18);
        ctx.scale(scale, scale);
        ctx.fillStyle = tile.isCenter ? "#4a1d28" : "#2e2438";
        ctx.fillRect(-tileSize / 2, -tileSize / 2, tileSize, tileSize);
        ctx.strokeStyle = tile.isCenter ? LASER_COLOR : MINE_COLOR;
        ctx.lineWidth = Math.max(1, tileSize * 0.04);
        ctx.strokeRect(-tileSize / 2, -tileSize / 2, tileSize, tileSize);
      }
      ctx.restore();
    });
  }

  // 6. Ալիքների էֆեկտներ
  ripples.forEach(r => {
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha *= Math.max(0, r.alpha);
    ctx.lineWidth = Math.max(1.2, tileSize * 0.046);
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // 7. 2.5D ստվերներ, հակաստվերներ և խաղացող՝ առանց ավելորդ փայլի
  shadows.forEach((_, idx) => {
    const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];
    const vs = visualShadows[idx];
    if (vs) {
      drawCharacter(vs.x, vs.y, color, 1, `S${idx + 1}`);
    }
  });

  if (lvl && lvl.reverseEcho) {
    shadows.forEach((_, idx) => {
      const vrs = visualReverseShadows[idx];
      if (vrs) {
        drawCharacter(vrs.x, vrs.y, REVERSE_COLOR, 1, `R${idx + 1}`);
      }
    });
  }

  const playerAppear = Math.max(0, Math.min(1, (levelRevealProgress - (startPos.y + startPos.x) * 0.55) / 2.2));
  if (playerAppear > 0.05 && playerFallScale > 0.04) {
    const playerColor = levelFailed
      ? (failType === "paradox" ? REVERSE_COLOR : (failType === "laser" ? LASER_COLOR : (failType === "mine" ? MINE_COLOR : "#ff5c6c")))
      : "#4f8cff";
    drawCharacter(
      visualPlayer.x,
      visualPlayer.y,
      playerColor,
      playerAppear * playerFallScale,
      "ԵՍ",
      playerFallScale
    );
  }

  // 8. Մասնիկներ
  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha *= Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 9. Մթության շերտ (միայն fog մակարդակների համար)
  if (lvl && lvl.fog && logicalWidth > 0 && logicalHeight > 0) {
    let resizedFog = false;
    if (fogCanvas.width !== logicalWidth || fogCanvas.height !== logicalHeight) {
      fogCanvas.width = logicalWidth;
      fogCanvas.height = logicalHeight;
      resizedFog = true;
    }

    if (forceFogRedraw || resizedFog || timestamp - lastFogRender >= 33) {
      fctx.globalCompositeOperation = "source-over";
      fctx.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
      fctx.fillStyle = "rgba(7, 9, 18, 0.94)";
      fctx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
      fctx.globalCompositeOperation = "destination-out";
      const revealLight = (gx, gy, radius) => {
        const x = gx * tileSize + tileSize / 2;
        const y = gy * tileSize + tileSize / 2;
        const gradient = fctx.createRadialGradient(x, y, tileSize * 0.25, x, y, radius);
        gradient.addColorStop(0, "rgba(0,0,0,1)");
        gradient.addColorStop(0.72, "rgba(0,0,0,0.82)");
        gradient.addColorStop(1, "rgba(0,0,0,0)");
        fctx.fillStyle = gradient;
        fctx.beginPath();
        fctx.arc(x, y, radius, 0, Math.PI * 2);
        fctx.fill();
      };
      revealLight(visualPlayer.x, visualPlayer.y, tileSize * 3.1);
      visualShadows.forEach(pos => revealLight(pos.x, pos.y, tileSize * 2.7));
      visualReverseShadows.forEach(pos => revealLight(pos.x, pos.y, tileSize * 2.1));
      lastFogRender = timestamp;
      forceFogRedraw = false;
    }
    ctx.drawImage(fogCanvas, 0, 0, logicalWidth, logicalHeight);
  }

  ctx.restore();
  renderFrameId = requestAnimationFrame(render);
}

function drawCharacter(gx, gy, color, alpha, label, scaleMult = 1) {
  const cx = gx * tileSize + tileSize / 2;
  const cy = gy * tileSize + tileSize / 2;
  const radius = Math.max(3.5, tileSize * 0.32 * Math.min(1, 0.5 + alpha * 0.5) * scaleMult);
  const bodyY = cy - tileSize * 0.06 * scaleMult;
  const shadowY = cy + tileSize * 0.14 * scaleMult;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // 1. Խիտ 2.5D ստվեր հատակի վրա
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.beginPath();
  ctx.ellipse(cx, shadowY, radius * 0.95, radius * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Արտաքին մետաղական շրջանակ (բռնող հիմք)
  ctx.fillStyle = "#161b29";
  ctx.beginPath();
  ctx.arc(cx, bodyY, radius * 1.04, 0, Math.PI * 2);
  ctx.fill();

  // 3. Գունավոր ծավալուն կորիզ (3D գրադիենտ՝ առանց արտաքին փայլի)
  const coreGrad = ctx.createRadialGradient(
    cx - radius * 0.32,
    bodyY - radius * 0.32,
    radius * 0.1,
    cx,
    bodyY,
    radius
  );
  coreGrad.addColorStop(0, "#ffffff");
  coreGrad.addColorStop(0.28, color);
  coreGrad.addColorStop(1, "#0d111d");

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, bodyY, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // 4. Ներքին բարակ մետաղական օղակ
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = Math.max(1, tileSize * 0.025 * scaleMult);
  ctx.beginPath();
  ctx.arc(cx, bodyY, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Կենտրոնական մուգ տառի/նշանի հիմք + տեքստ
  if (tileSize >= 19) {
    ctx.fillStyle = "rgba(10, 14, 24, 0.45)";
    ctx.beginPath();
    ctx.arc(cx, bodyY, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f4f6fb";
    ctx.font = `bold ${Math.max(7, Math.floor(tileSize * 0.22 * scaleMult))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, bodyY + 0.5);
  }

  ctx.restore();
}

let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;
let lastTapTime = 0;

canvas.addEventListener("touchstart", (e) => {
  if (isInMenu || !e.touches.length) return;
  e.preventDefault();
  touchActive = true;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: false });

canvas.addEventListener("touchcancel", () => {
  touchActive = false;
});

canvas.addEventListener("touchend", (e) => {
  if (!touchActive || isInMenu || !e.changedTouches.length) {
    touchActive = false;
    return;
  }
  touchActive = false;
  e.preventDefault();
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  const threshold = 24;

  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
    const now = Date.now();
    if (now - lastTapTime < 280) {
      handleAction("WAIT");
      lastTapTime = 0;
    } else {
      lastTapTime = now;
    }
    return;
  }

  if (Math.abs(dx) > Math.abs(dy)) {
    handleAction(dx > 0 ? "RIGHT" : "LEFT");
  } else {
    handleAction(dy > 0 ? "DOWN" : "UP");
  }
}, { passive: false });

const pressedKeys = new Set();

window.addEventListener("keydown", (e) => {
  if (isInMenu) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const target = e.target;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
    return;
  }

  const code = e.code;

  if (code === "Enter" && e.repeat && target?.closest?.(".pad-btn")) {
    e.preventDefault();
    return;
  }

  const isGameKey =
    code === "ArrowUp" || code === "KeyW" ||
    code === "ArrowDown" || code === "KeyS" ||
    code === "ArrowLeft" || code === "KeyA" ||
    code === "ArrowRight" || code === "KeyD" ||
    code === "Space" || code === "KeyZ" ||
    code === "KeyL" || code === "KeyR" || code === "KeyM";

  if (!isGameKey) return;
  e.preventDefault();

  if (e.repeat || pressedKeys.has(code)) return;
  pressedKeys.add(code);

  if (code === "ArrowUp" || code === "KeyW") {
    handleAction("UP");
  } else if (code === "ArrowDown" || code === "KeyS") {
    handleAction("DOWN");
  } else if (code === "ArrowLeft" || code === "KeyA") {
    handleAction("LEFT");
  } else if (code === "ArrowRight" || code === "KeyD") {
    handleAction("RIGHT");
  } else if (code === "Space") {
    handleAction("WAIT");
  } else if (code === "KeyZ") {
    undoStep();
  } else if (code === "KeyL") {
    triggerManualLoop();
  } else if (code === "KeyR") {
    sfx.levelStart();
    loadLevel(currentLevelIndex);
  } else if (code === "KeyM") {
    const muted = sfx.toggleMute();
    flashHintNotice(muted ? "🔇 Ձայնն անջատված է։" : "🔊 Ձայնը միացված է։", 1400);
  }
});

window.addEventListener("keyup", (e) => {
  pressedKeys.delete(e.code);
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
});

if (btnUndo) btnUndo.addEventListener("click", undoStep);
if (btnLoop) btnLoop.addEventListener("click", triggerManualLoop);
if (btnReset) {
  btnReset.addEventListener("click", () => {
    sfx.levelStart();
    loadLevel(currentLevelIndex);
  });
}

document.querySelectorAll(".pad-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    handleAction(btn.dataset.action);
  });
});

const VALID_CELLS = new Set(["#", ".", "S", "E", "a", "b", "c", "A", "B", "C", "1", "2", "3", "+", "X", "O", "_", "P", "M"]);

function validateAllLevels() {
  const issues = [];

  if (!Array.isArray(LEVELS) || LEVELS.length === 0) {
    console.warn("[Chrono-Shadow] LEVELS զանգվածը դատարկ է կամ սխալ է։");
    return ["LEVELS զանգվածը դատարկ է կամ սխալ է։"];
  }

  LEVELS.forEach((lvl, idx) => {
    const num = idx + 1;
    if (!lvl || !Array.isArray(lvl.grid) || lvl.grid.length === 0) {
      issues.push(`Մակարդակ ${num}․ grid-ը դատարկ է կամ սխալ ձևաչափով է։`);
      return;
    }

    const rowLen = lvl.grid[0].length;
    const h = lvl.grid.length;
    let sCount = 0;
    let eCount = 0;
    let pCount = 0;
    let start = null;
    let exit = null;
    const portalCoords = [];

    const buttonCounts = { A: 0, B: 0, C: 0 };
    const buttonCoords = { A: [], B: [], C: [] };
    const gates = { A: false, B: false, C: false };

    if (!Number.isFinite(lvl.maxMoves) || lvl.maxMoves <= 0) {
      issues.push(`Մակարդակ ${num}․ անվավեր maxMoves (${lvl.maxMoves})։`);
    }
    if (!Number.isFinite(lvl.maxShadows) || lvl.maxShadows <= 0) {
      issues.push(`Մակարդակ ${num}․ անվավեր maxShadows (${lvl.maxShadows})։`);
    }
    if (typeof lvl.parShadows === "number" && lvl.parShadows > lvl.maxShadows) {
      issues.push(`Մակարդակ ${num}․ parShadows (${lvl.parShadows}) > maxShadows (${lvl.maxShadows})։`);
    }

    lvl.grid.forEach((row, r) => {
      if (row.length !== rowLen) {
        issues.push(`Մակարդակ ${num}, տող ${r + 1}․ երկարությունը ${row.length} է (սպասվում էր ${rowLen})։`);
      }

      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (!VALID_CELLS.has(ch)) {
          issues.push(`Մակարդակ ${num} (${r},${c})․ անհայտ նշան '${ch}'։`);
        }
        if ((r === 0 || r === h - 1 || c === 0 || c === row.length - 1) && ch !== "#") {
          issues.push(`Մակարդակ ${num} (${r},${c})․ արտաքին եզրի պատը բաց է ('${ch}')։`);
        }
        if (ch === "S") {
          sCount++;
          start = { x: c, y: r };
        } else if (ch === "E") {
          eCount++;
          exit = { x: c, y: r };
        } else if (ch === "P") {
          pCount++;
          portalCoords.push({ x: c, y: r });
        } else if (ch === "a" || ch === "b" || ch === "c") {
          const upper = ch.toUpperCase();
          buttonCounts[upper]++;
          buttonCoords[upper].push({ x: c, y: r });
        } else if (ch === "A" || ch === "1") {
          gates.A = true;
        } else if (ch === "B" || ch === "2") {
          gates.B = true;
        } else if (ch === "C" || ch === "3") {
          gates.C = true;
        }
      }
    });

    if (sCount !== 1) issues.push(`Մակարդակ ${num}․ 'S' նշանների քանակը ${sCount} է (պետք է լինի 1)։`);
    if (eCount !== 1) issues.push(`Մակարդակ ${num}․ 'E' նշանների քանակը ${eCount} է (պետք է լինի 1)։`);
    if (pCount !== 0 && pCount !== 2) {
      issues.push(`Մակարդակ ${num}․ 'P' պորտալների քանակը ${pCount} է (պետք է լինի 0 կամ 2)։`);
    }

    ["A", "B", "C"].forEach(ch => {
      if (gates[ch] && buttonCounts[ch] === 0) {
        issues.push(`Մակարդակ ${num}․ կա '${ch}' դուռ/կամուրջ, բայց չկա '${ch.toLowerCase()}' կոճակ։`);
      }
      if (buttonCounts[ch] > 1) {
        issues.push(`Մակարդակ ${num}․ կրկնվող '${ch.toLowerCase()}' կոճակներ (${buttonCounts[ch]} հատ)։`);
      }
    });

    if (start && exit) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const isCellPassable = (cell, unlocked) => {
        if (cell === "#" || cell === "O" || cell === "_") return false;
        if (cell === "A" || cell === "1") return unlocked.A;
        if (cell === "B" || cell === "2") return unlocked.B;
        if (cell === "C" || cell === "3") return unlocked.C;
        return true;
      };

      const expandReachable = (unlocked) => {
        const visited = new Set([`${start.x},${start.y}`]);
        const queue = [start];
        let head = 0;

        while (head < queue.length) {
          const cur = queue[head++];
          for (const [dx, dy] of dirs) {
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (ny < 0 || ny >= h || nx < 0 || nx >= lvl.grid[ny].length) continue;
            const cell = lvl.grid[ny][nx];
            if (!isCellPassable(cell, unlocked)) continue;

            const key = `${nx},${ny}`;
            if (!visited.has(key)) {
              visited.add(key);
              queue.push({ x: nx, y: ny });
            }

            if (cell === "P" && portalCoords.length === 2) {
              const other = portalCoords.find(p => p.x !== nx || p.y !== ny);
              if (other) {
                const oKey = `${other.x},${other.y}`;
                if (!visited.has(oKey)) {
                  visited.add(oKey);
                  queue.push({ x: other.x, y: other.y });
                }
              }
            }
          }
        }
        return visited;
      };

      const noButtonsVisited = expandReachable({ A: false, B: false, C: false });
      const hasAnyGate = gates.A || gates.B || gates.C;
      if (hasAnyGate && noButtonsVisited.has(`${exit.x},${exit.y}`)) {
        issues.push(`Մակարդակ ${num}․ դռները/կամուրջները շրջանցվում են (հնարավոր է անցնել 0 կոճակով)։`);
      }

      const unlocked = { A: false, B: false, C: false };
      let reachable = new Set();
      let changed = true;
      while (changed) {
        changed = false;
        reachable = expandReachable(unlocked);
        ["A", "B", "C"].forEach(ch => {
          if (!unlocked[ch] && buttonCoords[ch].some(b => reachable.has(`${b.x},${b.y}`))) {
            unlocked[ch] = true;
            changed = true;
          }
        });
      }

      if (!reachable.has(`${exit.x},${exit.y}`)) {
        issues.push(`Մակարդակ ${num}․ S-ից E իրական ուղի չկա (փակված է պատերով, փոսերով կամ անհասանելի դռներով)։`);
      } else {
        ["A", "B", "C"].forEach(ch => {
          buttonCoords[ch].forEach(b => {
            if (!reachable.has(`${b.x},${b.y}`)) {
              issues.push(`Մակարդակ ${num}․ '${ch.toLowerCase()}' կոճակը (${b.y},${b.x}) անհասանելի է։`);
            }
          });
        });

        let reachableShards = 0;
        reachable.forEach(k => {
          const [cx, cy] = k.split(",").map(Number);
          if (lvl.grid[cy]?.[cx] === "+") reachableShards++;
        });

        const distMap = new Map([[`${start.x},${start.y}`, 0]]);
        const q = [{ x: start.x, y: start.y, d: 0 }];
        let head = 0;
        let minDist = Infinity;
        while (head < q.length) {
          const cur = q[head++];
          if (cur.x === exit.x && cur.y === exit.y) {
            minDist = cur.d;
            break;
          }
          for (const [dx, dy] of dirs) {
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (ny < 0 || ny >= h || nx < 0 || nx >= lvl.grid[ny].length) continue;
            const cell = lvl.grid[ny][nx];
            if (!isCellPassable(cell, unlocked)) continue;

            const target = (cell === "P" && portalCoords.length === 2)
              ? portalCoords.find(p => p.x !== nx || p.y !== ny)
              : { x: nx, y: ny };
            const tKey = `${target.x},${target.y}`;
            if (!distMap.has(tKey)) {
              distMap.set(tKey, cur.d + 1);
              q.push({ x: target.x, y: target.y, d: cur.d + 1 });
            }
          }
        }

        const maxPossibleMoves = lvl.maxMoves + reachableShards * 3;
        if (typeof lvl.parMoves === "number" && lvl.parMoves > maxPossibleMoves) {
          issues.push(`Մակարդակ ${num}․ parMoves (${lvl.parMoves}) > առավելագույն հասանելի քայլեր (${maxPossibleMoves})։`);
        }
        if (Number.isFinite(minDist) && minDist > maxPossibleMoves) {
          issues.push(`Մակարդակ ${num}․ ամենակարճ ուղին (${minDist} քայլ) գերազանցում է հասանելի առավելագույնը (${maxPossibleMoves})։`);
        }
      }
    }
  });

  if (issues.length === 0) {
    console.log(`%c[Chrono-Shadow] Բոլոր ${LEVELS.length} մակարդակները հաջողությամբ անցան ավտոմատ ստուգումը։`, "color: #00e5a0; font-weight: bold;");
  } else {
    console.warn(`[Chrono-Shadow] Գտնվել է ${issues.length} խնդիր մակարդակներում.`);
    issues.forEach(msg => console.warn(" - " + msg));
  }
  return issues;
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pressedKeys.clear();
    stopRenderLoop();
  } else if (!isInMenu) {
    startRenderLoop();
  }
});

validateAllLevels();
buildLevelButtons();
loadLevel(getContinueLevelIndex());
