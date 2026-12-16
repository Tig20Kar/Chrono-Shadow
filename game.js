const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const mainMenuEl = document.getElementById("main-menu");
const gameScreenEl = document.getElementById("game-screen");
const btnPlay = document.getElementById("btn-play");
const btnToggleLevels = document.getElementById("btn-toggle-levels");
const btnToggleRules = document.getElementById("btn-toggle-rules");
const levelSelectPanel = document.getElementById("level-select-panel");
const rulesPanel = document.getElementById("rules-panel");
const levelButtonsContainer = document.getElementById("level-buttons");
const btnMenu = document.getElementById("btn-menu");

const levelDisplay = document.getElementById("level-display");
const movesDisplay = document.getElementById("moves-display");
const shadowsDisplay = document.getElementById("shadows-display");
const levelHint = document.getElementById("level-hint");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const overlayBtn = document.getElementById("overlay-btn");

const SHADOW_COLORS = ["#a855f7", "#f59e0b", "#ec4899"];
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

  wait() {
    this.playTone(190, "triangle", 0.09, 0.08, 170);
  }

  bump() {
    this.playTone(110, "sawtooth", 0.12, 0.1, 70);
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

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, "sine", 0.22, 0.13), i * 85);
    });
  }
}

const sfx = new SoundEngine();

const LEVELS = [
  {
    maxMoves: 12,
    maxShadows: 1,
    hint: "Կանգնիր կանաչ կոճակի վրա և սեղմիր Space (կամ ●) մի քանի անգամ, որպեսզի հաջորդ ցիկլում ստվերդ դուռը բաց պահի։",
    grid: [
      "#########",
      "#S..#..E#",
      "#...A...#",
      "#.a.#...#",
      "#########"
    ]
  },
  {
    maxMoves: 15,
    maxShadows: 2,
    hint: "Առաջին ստվերով բացիր առաջին դուռը, իսկ երկրորդ ստվերով անցիր ներս և սեղմիր երկրորդ կոճակը։",
    grid: [
      "###########",
      "#S..A..B.E#",
      "#.a.#..#..#",
      "#...#..b..#",
      "###########"
    ]
  },
  {
    maxMoves: 16,
    maxShadows: 2,
    hint: "Անդունդի վրայով անցնելու համար անհրաժեշտ է, որ ստվերդ պահի կամուրջը ակտիվ։",
    grid: [
      "##########",
      "#S...1..E#",
      "#....1...#",
      "#.a..#...#",
      "##########"
    ]
  },
  {
    maxMoves: 18,
    maxShadows: 3,
    hint: "Երեք ստվեր, երեք մեխանիզմ․ հաշվարկիր յուրաքանչյուր ստվերի սպասելու քայլերը։",
    grid: [
      "###########",
      "#S.A..2..E#",
      "#..#..2...#",
      "#a.#b...c.#",
      "#..#..C...#",
      "###########"
    ]
  },
  {
    maxMoves: 22,
    maxShadows: 3,
    hint: "Եզրափակիչ փորձություն․ համադրիր դռներն ու կամուրջները ճիշտ հերթականությամբ։",
    grid: [
      "############",
      "#S..A..B..E#",
      "#...#..#...#",
      "#.a.#.11.b.#",
      "#...#..#...#",
      "#.c....C...#",
      "############"
    ]
  },
  {
    maxMoves: 20,
    maxShadows: 2,
    hint: "Մակարդակ 6․ երկու կոճակով բացիր կրկնակի պատնեշը և անցիր կամրջի վրայով։",
    grid: [
      "############",
      "#S..#..1..E#",
      "#.a.#..#...#",
      "#...A..B...#",
      "#...#..b...#",
      "############"
    ]
  },
  {
    maxMoves: 22,
    maxShadows: 3,
    hint: "Մակարդակ 7․ ճշգրիտ հերթականությամբ ակտիվացրու կանաչ, նարնջագույն և կապույտ ալիքները։",
    grid: [
      "#############",
      "#S...A..2..E#",
      "#.a..#..2..C#",
      "#....#.....c#",
      "#..b.#..B...#",
      "#############"
    ]
  },
  {
    maxMoves: 24,
    maxShadows: 3,
    hint: "Մակարդակ 8․ շրջանցիկ միջանցք՝ երկար սպասման հատվածներով և երկու կամուրջով։",
    grid: [
      "#############",
      "#S..#..11..E#",
      "#.a.#..##...#",
      "#...A..22..B#",
      "#.b.#..##..c#",
      "#...#......C#",
      "#############"
    ]
  },
  {
    maxMoves: 26,
    maxShadows: 3,
    hint: "Մակարդակ 9․ ստվերների կրկնակի համաժամեցում՝ կենտրոնական կամուրջների միջով։",
    grid: [
      "##############",
      "#S..a..#..1..E#",
      "#......A..1..C#",
      "#..##..#.....c#",
      "#..bB..22..B..#",
      "#......#......#",
      "##############"
    ]
  },
  {
    maxMoves: 30,
    maxShadows: 3,
    hint: "Մակարդակ 10 (Վերջնական)․ բոլոր 3 ալիքները, դռներն ու կամուրջները մեկ համակարգում։",
    grid: [
      "###############",
      "#S..a..#..1..E#",
      "#......A..1..C#",
      "#..###.#.....c#",
      "#..bB..22..B..#",
      "#......#..33..#",
      "###############"
    ]
  }
];

let isInMenu = true;
let currentLevelIndex = 0;
let grid = [];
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
let particles = [];
let ripples = [];
let shakeTime = 0;

let boardScale = 1;
let boardAlpha = 1;
let levelRevealProgress = 0;

let stepCount = 0;
let levelCompleted = false;
let prevActive = { A: false, B: false, C: false };

function buildLevelButtons() {
  levelButtonsContainer.innerHTML = "";
  LEVELS.forEach((_, idx) => {
    const btn = document.createElement("button");
    btn.className = "level-choice-btn";
    btn.textContent = `${idx + 1}`;
    btn.addEventListener("click", () => {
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
}

function returnToMenu() {
  isInMenu = true;
  gameScreenEl.classList.add("hidden");
  mainMenuEl.classList.remove("hidden");
  overlay.classList.add("hidden");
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

function loadLevel(index) {
  currentLevelIndex = index;
  const lvl = LEVELS[index];
  grid = lvl.grid.map(row => row.split(""));
  rows = grid.length;
  cols = grid[0].length;

  tileSize = Math.min(56, Math.floor(580 / cols));
  canvas.width = cols * tileSize;
  canvas.height = rows * tileSize;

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
  particles = [];
  ripples = [];

  boardScale = 0.88;
  boardAlpha = 0;
  levelRevealProgress = 0;

  levelCompleted = false;
  overlay.classList.add("hidden");
  levelHint.textContent = lvl.hint;
  startCycle(false);
  spawnRipple(startPos.x, startPos.y, "#4f8cff", 1.3);
}

function startCycle(saveCurrentAsShadow) {
  const lvl = LEVELS[currentLevelIndex];

  if (saveCurrentAsShadow && currentPath.length > 1) {
    sfx.loop();
    spawnParticles(playerPos.x, playerPos.y, "#4f8cff", 20);
    spawnRipple(startPos.x, startPos.y, "#a855f7", 1.25);

    if (shadows.length >= lvl.maxShadows) {
      shadows.shift();
      visualShadows.shift();
    }
    shadows.push([...currentPath]);
    visualShadows.push({ x: startPos.x, y: startPos.y });
  }

  playerPos = { ...startPos };
  visualPlayer = { x: startPos.x, y: startPos.y };
  visualShadows.forEach(vs => {
    vs.x = startPos.x;
    vs.y = startPos.y;
  });

  currentPath = [{ ...startPos }];
  stepCount = 0;
  prevActive = getActiveChannels();
  updateHUD();
}

function getActiveChannels() {
  const active = { A: false, B: false, C: false };
  const entities = [playerPos];

  for (const shadowPath of shadows) {
    const pos = shadowPath[Math.min(stepCount, shadowPath.length - 1)];
    if (pos) entities.push(pos);
  }

  for (const ent of entities) {
    const cell = grid[ent.y][ent.x];
    if (cell === "a") active.A = true;
    if (cell === "b") active.B = true;
    if (cell === "c") active.C = true;
  }

  return active;
}

function isWalkable(x, y, activeChannels) {
  if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
  const cell = grid[y][x];

  if (cell === "#") return false;
  if (cell === "A" && !activeChannels.A) return false;
  if (cell === "B" && !activeChannels.B) return false;
  if (cell === "C" && !activeChannels.C) return false;

  if (cell === "1" && !activeChannels.A) return false;
  if (cell === "2" && !activeChannels.B) return false;
  if (cell === "3" && !activeChannels.C) return false;

  return true;
}

function handleAction(action) {
  if (isInMenu || levelCompleted) return;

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

  currentPath.push({ ...playerPos });

  const finalActive = getActiveChannels();
  ["A", "B", "C"].forEach(ch => {
    if (finalActive[ch] && !prevActive[ch]) {
      sfx.switchActivate();
      spawnRipple(playerPos.x, playerPos.y, CHANNEL_COLORS[ch], 1.15);
      spawnParticles(playerPos.x, playerPos.y, CHANNEL_COLORS[ch], 14);
    }
  });
  prevActive = finalActive;

  const currentCell = grid[playerPos.y][playerPos.x];
  if (
    (currentCell === "1" && !finalActive.A) ||
    (currentCell === "2" && !finalActive.B) ||
    (currentCell === "3" && !finalActive.C)
  ) {
    shakeTime = 12;
    startCycle(true);
    return;
  }

  if (playerPos.x === exitPos.x && playerPos.y === exitPos.y) {
    levelCompleted = true;
    sfx.win();
    spawnRipple(exitPos.x, exitPos.y, "#00e5a0", 1.8);
    spawnParticles(exitPos.x, exitPos.y, "#00e5a0", 34, 1.5, 4.5);
    updateHUD();
    setTimeout(showLevelComplete, 450);
    return;
  }

  if (stepCount >= lvl.maxMoves) {
    startCycle(true);
    return;
  }

  updateHUD();
}

function showLevelComplete() {
  overlay.classList.remove("hidden");
  if (currentLevelIndex < LEVELS.length - 1) {
    overlayTitle.textContent = "Մակարդակն անցած է";
    overlayText.textContent = `Դու օգտագործեցիր ${shadows.length} ստվեր և ${stepCount} քայլ։`;
    overlayBtn.textContent = "Հաջորդ մակարդակ";
  } else {
    overlayTitle.textContent = "Դեմոն ավարտված է";
    overlayText.textContent = "Շնորհավորում եմ․ դու հաջողությամբ անցար բոլոր 5 մակարդակները։";
    overlayBtn.textContent = "Խաղալ սկզբից";
  }
}

overlayBtn.addEventListener("click", () => {
  sfx.levelStart();
  if (currentLevelIndex < LEVELS.length - 1) {
    loadLevel(currentLevelIndex + 1);
  } else {
    loadLevel(0);
  }
});

function updateHUD() {
  const lvl = LEVELS[currentLevelIndex];
  levelDisplay.textContent = `${currentLevelIndex + 1} / ${LEVELS.length}`;
  movesDisplay.textContent = `${stepCount} / ${lvl.maxMoves}`;
  shadowsDisplay.textContent = `${shadows.length} / ${lvl.maxShadows}`;
}

function updateAnimations() {
  const lerpSpeed = 0.25;

  const dxPlayer = playerPos.x - visualPlayer.x;
  const dyPlayer = playerPos.y - visualPlayer.y;
  if (Math.hypot(dxPlayer, dyPlayer) > 0.08 && Math.random() < 0.65) {
    spawnTrailParticle(visualPlayer.x, visualPlayer.y, "#4f8cff", 3);
  }

  visualPlayer.x += dxPlayer * lerpSpeed;
  visualPlayer.y += dyPlayer * lerpSpeed;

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
  const pulse = (Math.sin(timestamp * 0.005) + 1) * 0.5;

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
      } else if (cell === "S") {
        ctx.strokeStyle = `rgba(79, 140, 255, ${0.35 + pulse * 0.25})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 8, y + 8, tileSize - 16, tileSize - 16);
      } else if (cell === "E") {
        ctx.fillStyle = `rgba(0, 229, 160, ${0.12 + pulse * 0.16})`;
        ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);
        ctx.strokeStyle = "#00e5a0";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 6, y + 6, tileSize - 12, tileSize - 12);
      } else if (cell === "a" || cell === "b" || cell === "c") {
        const ch = cell.toUpperCase();
        const isPressed = active[ch];
        ctx.fillStyle = CHANNEL_COLORS[ch];
        ctx.beginPath();
        ctx.arc(
          x + tileSize / 2,
          y + tileSize / 2,
          isPressed ? tileSize * 0.2 : tileSize * (0.26 + pulse * 0.03),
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
          ctx.strokeRect(x + 6, y + 6, tileSize - 12, tileSize - 12);
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = CHANNEL_COLORS[cell];
          ctx.globalAlpha *= 0.72 + pulse * 0.12;
          ctx.fillRect(x + 4, y + 4, tileSize - 8, tileSize - 8);
        }
      } else if (cell === "1" || cell === "2" || cell === "3") {
        const ch = cell === "1" ? "A" : cell === "2" ? "B" : "C";
        const isActive = active[ch];
        if (isActive) {
          ctx.fillStyle = CHANNEL_COLORS[ch];
          ctx.globalAlpha *= 0.3 + pulse * 0.12;
          ctx.fillRect(x + 3, y + 3, tileSize - 6, tileSize - 6);
        } else {
          ctx.fillStyle = "#090a10";
          ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
        }
      }

      ctx.restore();
    }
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
  });

  const playerAppear = Math.max(0, Math.min(1, (levelRevealProgress - (startPos.y + startPos.x) * 0.55) / 2.2));
  if (playerAppear > 0.05) {
    drawCharacter(visualPlayer.x, visualPlayer.y, "#4f8cff", playerAppear, "ԵՍ", pulse);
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

  ctx.restore();
  requestAnimationFrame(render);
}

function drawCharacter(gx, gy, color, alpha, label, pulse = 0.5) {
  const cx = gx * tileSize + tileSize / 2;
  const cy = gy * tileSize + tileSize / 2;
  const radius = tileSize * (0.31 + pulse * 0.015) * Math.min(1, 0.5 + alpha * 0.5);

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
  ctx.font = `bold ${Math.floor(tileSize * 0.22)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy);
  ctx.restore();
}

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
  } else if (key === "l") {
    startCycle(true);
  } else if (key === "r") {
    sfx.levelStart();
    loadLevel(currentLevelIndex);
  }
});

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

// Մեկնարկ
buildLevelButtons();
loadLevel(0);
requestAnimationFrame(render);
