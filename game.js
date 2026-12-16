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
const btnExtraHint = document.getElementById("btn-extra-hint");

const levelDisplay = document.getElementById("level-display");
const movesDisplay = document.getElementById("moves-display");
const shadowsDisplay = document.getElementById("shadows-display");
const levelHint = document.getElementById("level-hint");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayStars = document.getElementById("overlay-stars");
const overlayText = document.getElementById("overlay-text");
const overlayPar = document.getElementById("overlay-par");
const overlayBtn = document.getElementById("overlay-btn");

const STORAGE_KEY = "chrono_shadow_progress_v1";
const SHADOW_COLORS = ["#a855f7", "#f59e0b", "#ec4899"];
const REVERSE_COLOR = "#ff3b5c";
const CHANNEL_COLORS = {
  A: "#00e5a0",
  B: "#ff9f1c",
  C: "#38bdf8"
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playTone(freq, type, duration, vol = 0.12, slideTo = null) {
    if (this.muted) return;
    this.init();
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
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, "sine", 0.22, 0.13), i * 85);
    });
  }
}

const sfx = new SoundEngine();
let extraHintShown = false;

function buildExtraHint(lvl) {
  if (lvl.deepHint) return lvl.deepHint;

  const parts = [];
  if (lvl.maxShadows > 1) {
    parts.push(`Օգտագործիր մինչև ${lvl.maxShadows} ստվեր՝ կոճակներն ու կամուրջները պահելու համար`);
  }
  if (lvl.grid.some(r => r.includes("+"))) {
    parts.push("նախ վերցրու '+' բեկորը՝ լրացուցիչ քայլեր ստանալու համար");
  }
  if (lvl.grid.some(r => r.includes("P"))) {
    parts.push("օգտվիր 'P' պորտալից՝ անցումը կրճատելու կամ հակաստվերից խուսափելու համար");
  }
  if (lvl.reverseEcho) {
    parts.push("հաշվարկիր կարմիր հակաստվերի հակառակ շարժումը");
  }
  if (lvl.fog) {
    parts.push("մութ շերտի տակ նախապես հիշիր դաշտի կառուցվածքն ու կոճակների դիրքը");
  }
  if (parts.length === 0) {
    return "Փորձիր քայլերը հաշվարկել այնպես, որ ստվերդ կանգնի կոճակին հենց այն պահին, երբ դու մոտենաս դռանը/կամրջին։";
  }
  return "Տակտիկա․ " + parts.join(" և ") + "։";
}

if (btnExtraHint) {
  btnExtraHint.addEventListener("click", () => {
    if (isInMenu) return;
    const lvl = LEVELS[currentLevelIndex];
    if (!extraHintShown) {
      extraHintShown = true;
      levelHint.textContent = `${lvl.hint} — ${buildExtraHint(lvl)}`;
      btnExtraHint.textContent = "💡 Թաքցնել";
      sfx.switchActivate();
    } else {
      extraHintShown = false;
      levelHint.textContent = lvl.hint;
      btnExtraHint.textContent = "💡 Հուշում";
      sfx.undo();
    }
  });
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

let progressData = loadProgress();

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
  const filled = "★".repeat(count);
  const empty = "☆".repeat(Math.max(0, 3 - count));
  return filled + empty;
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

let startPos = { x: 0, y: 0 };
let exitPos = { x: 0, y: 0 };
let playerPos = { x: 0, y: 0 };
let visualPlayer = { x: 0, y: 0 };

let currentPath = [];
let shadows = [];
let visualShadows = [];
let visualReverseShadows = [];
let particles = [];
let ripples = [];
let shakeTime = 0;

let boardScale = 1;
let boardAlpha = 1;
let levelRevealProgress = 0;
let playerFallScale = 1;

let stepCount = 0;
let levelCompleted = false;
let playerFallen = false;
let prevActive = { A: false, B: false, C: false };

function computeTileSize() {
  if (!cols || !rows) return 54;
  const maxWidth = Math.max(160, Math.min(580, window.innerWidth - 40));
  const maxHeight = Math.max(120, window.innerHeight - 300);
  const byWidth = Math.floor(maxWidth / cols);
  const byHeight = Math.floor(maxHeight / rows);
  return Math.max(12, Math.min(56, byWidth, byHeight));
}

function resizeCanvas() {
  if (!cols || !rows) return;
  const prevTile = tileSize;
  tileSize = computeTileSize();
  canvas.width = cols * tileSize;
  canvas.height = rows * tileSize;

  if (prevTile > 0 && prevTile !== tileSize) {
    const ratio = tileSize / prevTile;
    particles.forEach(p => {
      p.x *= ratio;
      p.y *= ratio;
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
  const completedIndexes = Object.keys(progressData).map(Number).filter(i => (progressData[i]?.stars || 0) > 0);
  const highestCompleted = completedIndexes.length ? Math.max(...completedIndexes) : -1;
  const unlockedThrough = Math.min(LEVELS.length - 1, highestCompleted + 1);
  LEVELS.forEach((_, idx) => {
    const earned = progressData[idx]?.stars || 0;
    const locked = idx > unlockedThrough;
    const btn = document.createElement("button");
    btn.className = `level-choice-btn${earned > 0 ? " completed" : ""}${locked ? " locked" : ""}`;
    btn.disabled = locked;
    btn.setAttribute("aria-label", locked ? `Մակարդակ ${idx + 1}՝ փակ է` : `Բացել մակարդակ ${idx + 1}`);
    btn.innerHTML = `<span>${locked ? "🔒" : idx + 1}</span><span class="level-stars">${earned > 0 ? formatStars(earned) : (locked ? "Փակ" : "· · ·")}</span>`;
    if (!locked) btn.addEventListener("click", () => {
      sfx.levelStart();
      openGameAtLevel(idx);
    });
    levelButtonsContainer.appendChild(btn);
  });
}

function openGameAtLevel(index) {
  isInMenu = false;
  mainMenuEl.classList.add("hidden");
  gameScreenEl.classList.remove("hidden");
  loadLevel(index);
  resizeCanvas();
}

function returnToMenu() {
  isInMenu = true;
  gameScreenEl.classList.add("hidden");
  mainMenuEl.classList.remove("hidden");
  overlay.classList.add("hidden");
  buildLevelButtons();
}

btnPlay.addEventListener("click", () => {
  sfx.levelStart();
  openGameAtLevel(0);
});

btnToggleLevels.addEventListener("click", () => {
  levelSelectPanel.classList.toggle("hidden");
  rulesPanel.classList.add("hidden");
});

btnToggleRules.addEventListener("click", () => {
  rulesPanel.classList.toggle("hidden");
  levelSelectPanel.classList.add("hidden");
});

btnMenu.addEventListener("click", returnToMenu);

function spawnParticles(gx, gy, color, count = 14, speedMin = 1.2, speedMax = 3.7) {
  const cx = gx * tileSize + tileSize / 2;
  const cy = gy * tileSize + tileSize / 2;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 0.025 + Math.random() * 0.02,
      size: 2.5 + Math.random() * 2.5,
      color
    });
  }
}

function spawnTrailParticle(vx, vy, color, size = 3.5) {
  const cx = vx * tileSize + tileSize / 2;
  const cy = vy * tileSize + tileSize / 2;
  particles.push({
    x: cx + (Math.random() - 0.5) * 6,
    y: cy + (Math.random() - 0.5) * 6,
    vx: (Math.random() - 0.5) * 0.6,
    vy: (Math.random() - 0.5) * 0.6,
    life: 0.65,
    decay: 0.045,
    size,
    color
  });
}

function spawnRipple(gx, gy, color, maxMult = 0.95) {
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
  currentLevelIndex = index;
  const lvl = LEVELS[index];
  levelMaxMoves = lvl.maxMoves;
  baseGrid = lvl.grid.map(row => row.split(""));
  grid = cloneBaseGrid();
  rows = grid.length;
  cols = grid[0].length;

  resizeCanvas();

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

  boardScale = 0.88;
  boardAlpha = 0;
  levelRevealProgress = 0;
  playerFallScale = 1;

  levelCompleted = false;
  playerFallen = false;
  extraHintShown = false;
  if (btnExtraHint) {
    btnExtraHint.textContent = "💡 Հուշում";
  }
  overlay.classList.add("hidden");
  levelHint.textContent = lvl.hint;
  startCycle(false);
  spawnRipple(startPos.x, startPos.y, "#4f8cff", 1.3);
}

function getReverseShadowPos(shadowPath, step) {
  const revIdx = Math.max(0, shadowPath.length - 1 - step);
  return shadowPath[revIdx];
}

function startCycle(saveCurrentAsShadow) {
  const lvl = LEVELS[currentLevelIndex];

  grid = cloneBaseGrid();
  crackedStepMap = {};
  levelMaxMoves = lvl.maxMoves;
  playerFallScale = 1;
  playerFallen = false;

  if (saveCurrentAsShadow && currentPath.length > 1) {
    sfx.loop();
    spawnParticles(playerPos.x, playerPos.y, "#4f8cff", 20);
    spawnRipple(startPos.x, startPos.y, "#a855f7", 1.25);

    if (shadows.length >= lvl.maxShadows) {
      shadows.shift();
      visualShadows.shift();
      visualReverseShadows.shift();
    }
    shadows.push([...currentPath]);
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
  prevActive = getActiveChannels();
  updateHUD();
}

function rebuildCrackedTilesUpToStep(targetStep) {
  crackedStepMap = {};
  const lvl = LEVELS[currentLevelIndex];

  for (let s = 1; s <= targetStep; s++) {
    const entities = [];
    if (currentPath[s]) entities.push(currentPath[s]);

    shadows.forEach(sp => {
      const pos = sp[Math.min(s, sp.length - 1)];
      if (pos) entities.push(pos);
      if (lvl.reverseEcho) {
        const rpos = getReverseShadowPos(sp, s);
        if (rpos) entities.push(rpos);
      }
    });

    entities.forEach(ent => {
      if (grid[ent.y]?.[ent.x] === "X") {
        const key = `${ent.x},${ent.y}`;
        if (crackedStepMap[key] === undefined) {
          crackedStepMap[key] = s;
        }
      }
    });
  }
}

function undoStep() {
  if (isInMenu || levelCompleted || playerFallen) return;
  if (stepCount <= 0 || currentPath.length <= 1) return;

  currentPath.pop();
  stepCount--;

  const previousPos = currentPath[currentPath.length - 1];
  playerPos = { ...previousPos };
  rebuildCrackedTilesUpToStep(stepCount);
  prevActive = getActiveChannels();

  sfx.undo();
  spawnRipple(playerPos.x, playerPos.y, "#8b93b0", 0.75);
  updateHUD();
}

function getAllEntitiesAtStep(step) {
  const lvl = LEVELS[currentLevelIndex];
  const entities = [playerPos];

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

function getActiveChannels() {
  const active = { A: false, B: false, C: false };
  const entities = getAllEntitiesAtStep(stepCount);

  for (const ent of entities) {
    const cell = grid[ent.y]?.[ent.x];
    if (cell === "a") active.A = true;
    if (cell === "b") active.B = true;
    if (cell === "c") active.C = true;
  }

  return active;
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
  const cell = grid[y][x];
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

function triggerFallInPit(reasonText = "Անդունդի վրայով անցնելու համար անհրաժեշտ է ակտիվ կամուրջ կամ չկոտրված սալիկ։") {
  playerFallen = true;
  sfx.fall();
  shakeTime = 14;
  spawnRipple(playerPos.x, playerPos.y, "#ff5c6c", 1.4);
  spawnParticles(playerPos.x, playerPos.y, "#ff5c6c", 26, 1.0, 3.6);
  updateHUD();
  setTimeout(() => showFallOverlay(reasonText), 420);
}

function showFallOverlay(reasonText) {
  overlay.classList.remove("hidden");
  overlayTitle.textContent = "Դու ընկար փոսը";
  overlayStars.textContent = "✕ ✕ ✕";
  overlayText.textContent = reasonText;
  overlayPar.textContent = "Սեղմիր R կամ կոճակը՝ մակարդակը նորից սկսելու համար";
  overlayBtn.textContent = "Սկսել նորից (R)";
}

function handleAction(action) {
  if (isInMenu || levelCompleted || playerFallen) return;

  const lvl = LEVELS[currentLevelIndex];
  let dx = 0;
  let dy = 0;

  if (action === "UP") dy = -1;
  if (action === "DOWN") dy = 1;
  if (action === "LEFT") dx = -1;
  if (action === "RIGHT") dx = 1;

  stepCount++;
  const nextActive = getActiveChannels();
  const targetX = playerPos.x + dx;
  const targetY = playerPos.y + dy;

  if (action === "WAIT") {
    sfx.wait();
    spawnRipple(playerPos.x, playerPos.y, "#4f8cff", 0.85);
    spawnParticles(playerPos.x, playerPos.y, "#4f8cff", 6, 0.5, 1.4);
  } else if (isWalkable(targetX, targetY, nextActive)) {
    playerPos = { x: targetX, y: targetY };
    sfx.step();
    spawnTrailParticle(visualPlayer.x, visualPlayer.y, "#4f8cff", 4);
  } else {
    sfx.bump();
    shakeTime = 9;
    spawnParticles(playerPos.x + dx * 0.4, playerPos.y + dy * 0.4, "#ff5c6c", 8, 0.8, 2.2);
  }

  const entitiesNow = getAllEntitiesAtStep(stepCount);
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

  if (grid[playerPos.y][playerPos.x] === "+") {
    grid[playerPos.y][playerPos.x] = ".";
    levelMaxMoves += 3;
    sfx.switchActivate();
    spawnRipple(playerPos.x, playerPos.y, "#38bdf8", 1.25);
    spawnParticles(playerPos.x, playerPos.y, "#38bdf8", 16);
  }

  const linkedPortal = getLinkedPortal(playerPos.x, playerPos.y);
  if (linkedPortal) {
    sfx.portal();
    spawnRipple(playerPos.x, playerPos.y, "#22d3ee", 1.3);
    spawnParticles(playerPos.x, playerPos.y, "#22d3ee", 16);

    playerPos = { x: linkedPortal.x, y: linkedPortal.y };
    visualPlayer = { x: linkedPortal.x, y: linkedPortal.y };

    spawnRipple(playerPos.x, playerPos.y, "#a855f7", 1.3);
    spawnParticles(playerPos.x, playerPos.y, "#a855f7", 16);
  }

  currentPath.push({ ...playerPos });

  // Պարադոքս ռեժիմ․ խաղացողը չի կարող զբաղեցնել կամ հատել ստվերի նույն վանդակը։
  if (lvl.paradox) {
    const previousPlayer = currentPath.length > 1 ? currentPath[currentPath.length - 2] : startPos;
    for (const shadowPath of shadows) {
      const shadowNow = shadowPath[Math.min(stepCount, shadowPath.length - 1)];
      const shadowBefore = shadowPath[Math.min(Math.max(0, stepCount - 1), shadowPath.length - 1)];
      const sameTile = shadowNow && shadowNow.x === playerPos.x && shadowNow.y === playerPos.y;
      const crossed = shadowNow && shadowBefore && previousPlayer &&
        shadowBefore.x === playerPos.x && shadowBefore.y === playerPos.y &&
        shadowNow.x === previousPlayer.x && shadowNow.y === previousPlayer.y;
      const reverseNow = lvl.reverseEcho ? getReverseShadowPos(shadowPath, stepCount) : null;
      const reverseBefore = lvl.reverseEcho ? getReverseShadowPos(shadowPath, Math.max(0, stepCount - 1)) : null;
      const reverseSame = reverseNow && reverseNow.x === playerPos.x && reverseNow.y === playerPos.y;
      const reverseCrossed = reverseNow && reverseBefore && previousPlayer &&
        reverseBefore.x === playerPos.x && reverseBefore.y === playerPos.y &&
        reverseNow.x === previousPlayer.x && reverseNow.y === previousPlayer.y;
      if (sameTile || crossed || reverseSame || reverseCrossed) {
        triggerFallInPit("Պարադոքս․ խաղացողի և ստվերի ուղիները հատվեցին։ Փորձիր փոխել քայլերի հերթականությունը։");
        return;
      }
    }
  }

  if (lvl.reverseEcho) {
    for (const shadowPath of shadows) {
      const revPos = getReverseShadowPos(shadowPath, stepCount);
      if (revPos && revPos.x === playerPos.x && revPos.y === playerPos.y) {
        sfx.bump();
        shakeTime = 14;
        spawnRipple(playerPos.x, playerPos.y, REVERSE_COLOR, 1.35);
        spawnParticles(playerPos.x, playerPos.y, REVERSE_COLOR, 22);
        startCycle(true);
        return;
      }
    }
  }

  const finalActive = getActiveChannels();
  ["A", "B", "C"].forEach(ch => {
    if (finalActive[ch] && !prevActive[ch]) {
      sfx.switchActivate();
      spawnRipple(playerPos.x, playerPos.y, CHANNEL_COLORS[ch], 1.15);
      spawnParticles(playerPos.x, playerPos.y, CHANNEL_COLORS[ch], 14);
    }
  });
  prevActive = finalActive;

  if (isPitCell(playerPos.x, playerPos.y, finalActive)) {
    triggerFallInPit();
    return;
  }

  if (playerPos.x === exitPos.x && playerPos.y === exitPos.y) {
    levelCompleted = true;
    sfx.win();
    spawnRipple(exitPos.x, exitPos.y, "#00e5a0", 1.8);
    spawnParticles(exitPos.x, exitPos.y, "#00e5a0", 34, 1.5, 4.5);

    const earnedStars = calculateStars(lvl, stepCount, shadows.length);
    saveLevelProgress(currentLevelIndex, earnedStars, stepCount, shadows.length);

    updateHUD();
    setTimeout(() => showLevelComplete(earnedStars), 450);
    return;
  }

  if (stepCount >= levelMaxMoves) {
    startCycle(true);
    return;
  }

  updateHUD();
}

function showLevelComplete(earnedStars = 3) {
  const lvl = LEVELS[currentLevelIndex];
  overlay.classList.remove("hidden");
  overlayStars.textContent = formatStars(earnedStars);
  overlayPar.textContent = `Par․ ${lvl.parMoves} քայլ / ${lvl.parShadows} ստվեր`;

  if (currentLevelIndex < LEVELS.length - 1) {
    overlayTitle.textContent = "Մակարդակն անցած է";
    overlayText.textContent = `Ավարտեցիր ${shadows.length} ստվերով և ${stepCount} քայլով (${earnedStars}/3 ★)։`;
    overlayBtn.textContent = "Հաջորդ մակարդակ";
  } else {
    overlayTitle.textContent = `Բոլոր ${LEVELS.length} մակարդակներն անցած են`;
    overlayText.textContent = `Շնորհավորում եմ․ ստացար ${earnedStars}/3 աստղ վերջին մակարդակում։`;
    overlayBtn.textContent = "Խաղալ սկզբից";
  }
}

overlayBtn.addEventListener("click", () => {
  sfx.levelStart();
  if (playerFallen) {
    loadLevel(currentLevelIndex);
    return;
  }
  if (currentLevelIndex < LEVELS.length - 1) {
    loadLevel(currentLevelIndex + 1);
  } else {
    loadLevel(0);
  }
});

function updateHUD() {
  const lvl = LEVELS[currentLevelIndex];
  levelDisplay.textContent = `${currentLevelIndex + 1} / ${LEVELS.length}`;
  movesDisplay.textContent = `${stepCount} / ${levelMaxMoves}`;
  shadowsDisplay.textContent = `${shadows.length} / ${lvl.maxShadows}`;
  if (btnUndo) {
    btnUndo.disabled = stepCount <= 0 || levelCompleted || playerFallen;
  }
}

function updateAnimations() {
  const lerpSpeed = 0.25;
  const lvl = LEVELS[currentLevelIndex];

  const dxPlayer = playerPos.x - visualPlayer.x;
  const dyPlayer = playerPos.y - visualPlayer.y;
  if (Math.hypot(dxPlayer, dyPlayer) > 0.08 && Math.random() < 0.65 && !playerFallen) {
    spawnTrailParticle(visualPlayer.x, visualPlayer.y, "#4f8cff", 3);
  }

  visualPlayer.x += dxPlayer * lerpSpeed;
  visualPlayer.y += dyPlayer * lerpSpeed;

  if (playerFallen) {
    playerFallScale += (0 - playerFallScale) * 0.16;
  }

  shadows.forEach((shadowPath, idx) => {
    const target = shadowPath[Math.min(stepCount, shadowPath.length - 1)];
    if (target && visualShadows[idx]) {
      const dxS = target.x - visualShadows[idx].x;
      const dyS = target.y - visualShadows[idx].y;
      const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];

      if (Math.hypot(dxS, dyS) > 0.08 && Math.random() < 0.45) {
        spawnTrailParticle(visualShadows[idx].x, visualShadows[idx].y, color, 2.5);
      }

      visualShadows[idx].x += dxS * lerpSpeed;
      visualShadows[idx].y += dyS * lerpSpeed;
    }

    if (lvl && lvl.reverseEcho && visualReverseShadows[idx]) {
      const revTarget = getReverseShadowPos(shadowPath, stepCount);
      if (revTarget) {
        const dxR = revTarget.x - visualReverseShadows[idx].x;
        const dyR = revTarget.y - visualReverseShadows[idx].y;
        if (Math.hypot(dxR, dyR) > 0.08 && Math.random() < 0.45) {
          spawnTrailParticle(visualReverseShadows[idx].x, visualReverseShadows[idx].y, REVERSE_COLOR, 2.5);
        }
        visualReverseShadows[idx].x += dxR * lerpSpeed;
        visualReverseShadows[idx].y += dyR * lerpSpeed;
      }
    }
  });

  boardScale += (1 - boardScale) * 0.14;
  boardAlpha += (1 - boardAlpha) * 0.14;
  if (levelRevealProgress < rows + cols + 4) {
    levelRevealProgress += 0.65;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= p.decay;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.radius += (r.maxRadius - r.radius) * 0.14;
    r.alpha -= 0.032;
    if (r.alpha <= 0) ripples.splice(i, 1);
  }

  if (shakeTime > 0) shakeTime--;
}

function drawPitCell(x, y, tileSize) {
  ctx.fillStyle = "#07080d";
  ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
  ctx.strokeStyle = "rgba(255, 92, 108, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 4, y + 4, tileSize - 8, tileSize - 8);
}

function render(timestamp = 0) {
  updateAnimations();
  if (isInMenu) {
    requestAnimationFrame(render);
    return;
  }

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = Math.min(1, boardAlpha);

  const cxCenter = canvas.width / 2;
  const cyCenter = canvas.height / 2;
  ctx.translate(cxCenter, cyCenter);
  ctx.scale(boardScale, boardScale);
  if (shakeTime > 0) {
    const dx = (Math.random() - 0.5) * 6;
    const dy = (Math.random() - 0.5) * 6;
    ctx.translate(dx, dy);
  }
  ctx.translate(-cxCenter, -cyCenter);

  const active = getActiveChannels();
  const lvl = LEVELS[currentLevelIndex];
  const pulse = (Math.sin(timestamp * 0.005) + 1) * 0.5;
  const wave = Math.sin(timestamp * 0.007);

  // Բոլոր առարկաների անիմացիաները՝ առանց լույսի արտացոլման (shadowBlur չկա առարկաների վրա)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tileFactor = Math.max(0, Math.min(1, (levelRevealProgress - (r + c) * 0.55) / 2.2));
      if (tileFactor <= 0.01) continue;

      const cell = grid[r][c];
      const x = c * tileSize;
      const y = r * tileSize;
      const tcx = x + tileSize / 2;
      const tcy = y + tileSize / 2;

      ctx.save();
      ctx.globalAlpha *= tileFactor;
      ctx.translate(tcx, tcy);
      ctx.scale(0.65 + 0.35 * tileFactor, 0.65 + 0.35 * tileFactor);
      ctx.translate(-tcx, -tcy);

      ctx.fillStyle = "#181c2b";
      ctx.fillRect(x, y, tileSize, tileSize);
      ctx.strokeStyle = "#22273b";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, tileSize, tileSize);

      if (cell === "#") {
        ctx.fillStyle = "#2c334d";
        ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      } else if (cell === "O" || cell === "_") {
        drawPitCell(x, y, tileSize);
      } else if (cell === "X") {
        const broken = isCrackedBroken(c, r, stepCount);
        const crackedOnce = crackedStepMap[`${c},${r}`] !== undefined;
        if (broken) {
          drawPitCell(x, y, tileSize);
        } else {
          ctx.fillStyle = crackedOnce ? "rgba(249, 115, 22, 0.25)" : "rgba(249, 115, 22, 0.12)";
          ctx.fillRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
          ctx.strokeStyle = "#f97316";
          ctx.lineWidth = 1.6;
          const jitter = wave * 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 8);
          ctx.lineTo(tcx + jitter, tcy - jitter * 0.5);
          ctx.lineTo(x + tileSize - 8, y + 10);
          ctx.moveTo(tcx + jitter, tcy - jitter * 0.5);
          ctx.lineTo(x + 12, y + tileSize - 8);
          ctx.stroke();
        }
      } else if (cell === "S") {
        const sInset = 8 + pulse * 1.5;
        ctx.strokeStyle = "rgba(79, 140, 255, 0.55)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + sInset, y + sInset, tileSize - sInset * 2, tileSize - sInset * 2);
      } else if (cell === "E") {
        ctx.fillStyle = "rgba(0, 229, 160, 0.15)";
        ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);

        ctx.strokeStyle = "#00e5a0";
        ctx.lineWidth = 2.4;
        ctx.strokeRect(x + 6, y + 6, tileSize - 12, tileSize - 12);

        const inset = tileSize * (0.24 + pulse * 0.045);
        ctx.strokeStyle = "rgba(0, 229, 160, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + inset, y + inset, tileSize - inset * 2, tileSize - inset * 2);

        ctx.fillStyle = "rgba(0, 229, 160, 0.85)";
        ctx.beginPath();
        ctx.arc(tcx, tcy, tileSize * (0.06 + pulse * 0.025), 0, Math.PI * 2);
        ctx.fill();
      } else if (cell === "+") {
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
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tcx, tcy, tileSize * (0.28 + pulse * 0.04), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#a855f7";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(tcx, tcy, tileSize * (0.16 + (1 - pulse) * 0.045), 0, Math.PI * 2);
        ctx.stroke();
      } else if (cell === "a" || cell === "b" || cell === "c") {
        const ch = cell.toUpperCase();
        const isPressed = active[ch];
        ctx.fillStyle = CHANNEL_COLORS[ch];
        ctx.beginPath();
        ctx.arc(
          tcx,
          tcy,
          isPressed ? tileSize * (0.19 + pulse * 0.02) : tileSize * (0.25 + pulse * 0.035),
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else if (cell === "A" || cell === "B" || cell === "C") {
        const isOpen = active[cell];
        ctx.strokeStyle = CHANNEL_COLORS[cell];
        ctx.lineWidth = 2;
        if (isOpen) {
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -timestamp * 0.015;
          ctx.strokeRect(x + 6, y + 6, tileSize - 12, tileSize - 12);
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = CHANNEL_COLORS[cell];
          ctx.globalAlpha *= 0.74 + pulse * 0.08;
          ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);
        }
      } else if (cell === "1" || cell === "2" || cell === "3") {
        const ch = cell === "1" ? "A" : cell === "2" ? "B" : "C";
        const isActive = active[ch];
        if (isActive) {
          ctx.fillStyle = CHANNEL_COLORS[ch];
          ctx.globalAlpha *= 0.3 + pulse * 0.1;
          ctx.fillRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
        } else {
          drawPitCell(x, y, tileSize);
        }
      }

      ctx.restore();
    }
  }

  // Էներգետիկ կապերի գծեր (a->A/1, b->B/2, c->C/3) — անիմացիայով, առանց լույսի արտացոլման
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
      ctx.globalAlpha = isActive ? 0.55 + pulse * 0.12 : 0.16;
      ctx.lineWidth = isActive ? 2.2 : 1.3;
      ctx.setLineDash(isActive ? [] : [5, 5]);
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

  // Պորտալների միջև կապի գիծ (P <-> P)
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
    ctx.globalAlpha = 0.25 + pulse * 0.1;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 6]);
    ctx.lineDashOffset = -timestamp * 0.02;
    ctx.beginPath();
    ctx.moveTo(portals[0].x, portals[0].y);
    ctx.lineTo(portals[1].x, portals[1].y);
    ctx.stroke();
    ctx.restore();
  }

  ripples.forEach(r => {
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  shadows.forEach((shadowPath, idx) => {
    const color = SHADOW_COLORS[idx % SHADOW_COLORS.length];

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 3;
    ctx.beginPath();
    shadowPath.forEach((pt, i) => {
      const px = pt.x * tileSize + tileSize / 2;
      const py = pt.y * tileSize + tileSize / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;

    const vs = visualShadows[idx];
    if (vs) {
      drawCharacter(vs.x, vs.y, color, 0.78, `S${idx + 1}`, pulse);
    }

    if (lvl && lvl.reverseEcho && visualReverseShadows[idx]) {
      const vrs = visualReverseShadows[idx];
      drawCharacter(vrs.x, vrs.y, REVERSE_COLOR, 0.85, `R${idx + 1}`, pulse);
    }
  });

  const playerAppear = Math.max(0, Math.min(1, (levelRevealProgress - (startPos.y + startPos.x) * 0.55) / 2.2));
  if (playerAppear > 0.05 && playerFallScale > 0.04) {
    drawCharacter(
      visualPlayer.x,
      visualPlayer.y,
      playerFallen ? "#ff5c6c" : "#4f8cff",
      playerAppear * playerFallScale,
      "ԵՍ",
      pulse,
      playerFallScale
    );
  }

  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Մթության շերտ․ խաղացողն ու բոլոր ստվերները լուսավորում են իրենց շրջակայքը։
  if (lvl && lvl.fog && canvas.width > 0 && canvas.height > 0) {
    if (fogCanvas.width !== canvas.width || fogCanvas.height !== canvas.height) {
      fogCanvas.width = canvas.width;
      fogCanvas.height = canvas.height;
    }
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
    ctx.drawImage(fogCanvas, 0, 0);
  }

  ctx.restore();
  requestAnimationFrame(render);
}

function drawCharacter(gx, gy, color, alpha, label, pulse = 0.5, scaleMult = 1) {
  const cx = gx * tileSize + tileSize / 2;
  const cy = gy * tileSize + tileSize / 2;
  const radius = tileSize * (0.31 + pulse * 0.015) * Math.min(1, 0.5 + alpha * 0.5) * scaleMult;

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.shadowColor = color;
  ctx.shadowBlur = 12;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.floor(tileSize * 0.22 * scaleMult)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy);
  ctx.restore();
}

let touchStartX = 0;
let touchStartY = 0;
let lastTapTime = 0;

canvas.addEventListener("touchstart", (e) => {
  if (isInMenu || !e.touches.length) return;
  e.preventDefault();
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  if (isInMenu || !e.changedTouches.length) return;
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

window.addEventListener("keydown", (e) => {
  if (isInMenu) return;

  const key = e.key.toLowerCase();
  if (["arrowup", "w"].includes(key)) {
    e.preventDefault();
    handleAction("UP");
  } else if (["arrowdown", "s"].includes(key)) {
    e.preventDefault();
    handleAction("DOWN");
  } else if (["arrowleft", "a"].includes(key)) {
    e.preventDefault();
    handleAction("LEFT");
  } else if (["arrowright", "d"].includes(key)) {
    e.preventDefault();
    handleAction("RIGHT");
  } else if (e.code === "Space") {
    e.preventDefault();
    handleAction("WAIT");
  } else if (key === "z") {
    e.preventDefault();
    undoStep();
  } else if (key === "l") {
    startCycle(true);
  } else if (key === "r") {
    sfx.levelStart();
    loadLevel(currentLevelIndex);
  }
});

btnUndo.addEventListener("click", undoStep);
document.getElementById("btn-loop").addEventListener("click", () => startCycle(true));
document.getElementById("btn-reset").addEventListener("click", () => {
  sfx.levelStart();
  loadLevel(currentLevelIndex);
});

document.querySelectorAll(".pad-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    handleAction(btn.dataset.action);
  });
});

const VALID_CELLS = new Set(["#", ".", "S", "E", "a", "b", "c", "A", "B", "C", "1", "2", "3", "+", "X", "O", "_", "P"]);

function validateAllLevels() {
  const issues = [];

  LEVELS.forEach((lvl, idx) => {
    const num = idx + 1;
    if (!Array.isArray(lvl.grid) || lvl.grid.length === 0) {
      issues.push(`Մակարդակ ${num}․ grid-ը դատարկ է կամ սխալ ձևաչափով է։`);
      return;
    }

    const rowLen = lvl.grid[0].length;
    let sCount = 0;
    let eCount = 0;
    let pCount = 0;
    let start = null;
    let exit = null;
    const portalCoords = [];

    const buttons = { A: false, B: false, C: false };
    const gates = { A: false, B: false, C: false };

    lvl.grid.forEach((row, r) => {
      if (row.length !== rowLen) {
        issues.push(`Մակարդակ ${num}, տող ${r + 1}․ երկարությունը ${row.length} է (սպասվում էր ${rowLen})։`);
      }

      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (!VALID_CELLS.has(ch)) {
          issues.push(`Մակարդակ ${num} (${r},${c})․ անհայտ նշան '${ch}'։`);
        }
        if (ch === "S") {
          sCount++;
          start = { x: c, y: r };
        }
        if (ch === "E") {
          eCount++;
          exit = { x: c, y: r };
        }
        if (ch === "P") {
          pCount++;
          portalCoords.push({ x: c, y: r });
        }
        if (ch === "a") buttons.A = true;
        if (ch === "b") buttons.B = true;
        if (ch === "c") buttons.C = true;
        if (ch === "A" || ch === "1") gates.A = true;
        if (ch === "B" || ch === "2") gates.B = true;
        if (ch === "C" || ch === "3") gates.C = true;
      }
    });

    if (sCount !== 1) issues.push(`Մակարդակ ${num}․ 'S' նշանների քանակը ${sCount} է (պետք է լինի 1)։`);
    if (eCount !== 1) issues.push(`Մակարդակ ${num}․ 'E' նշանների քանակը ${eCount} է (պետք է լինի 1)։`);
    if (pCount !== 0 && pCount !== 2) {
      issues.push(`Մակարդակ ${num}․ 'P' պորտալների քանակը ${pCount} է (պետք է լինի 0 կամ 2)։`);
    }

    ["A", "B", "C"].forEach(ch => {
      if (gates[ch] && !buttons[ch]) {
        issues.push(`Մակարդակ ${num}․ կա '${ch}' դուռ/կամուրջ, բայց չկա համապատասխան '${ch.toLowerCase()}' կոճակ։`);
      }
    });

    if (start && exit) {
      const visited = new Set([`${start.x},${start.y}`]);
      const queue = [start];
      let reached = false;

      while (queue.length > 0) {
        const cur = queue.shift();
        if (cur.x === exit.x && cur.y === exit.y) {
          reached = true;
          break;
        }
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dy] of dirs) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const key = `${nx},${ny}`;
          if (ny < 0 || ny >= lvl.grid.length || nx < 0 || nx >= lvl.grid[ny].length) continue;
          if (visited.has(key)) continue;

          const cell = lvl.grid[ny][nx];
          if (cell === "#" || cell === "O" || cell === "_") continue;

          visited.add(key);
          queue.push({ x: nx, y: ny });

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

      if (!reached) {
        issues.push(`Մակարդակ ${num}․ S-ից E տեսական ուղի չկա (ամբողջությամբ փակված է պատերով կամ փոսերով)։`);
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

// Մեկնարկ
validateAllLevels();
buildLevelButtons();
loadLevel(0);
requestAnimationFrame(render);
