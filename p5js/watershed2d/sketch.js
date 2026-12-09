// Watershed por marcadores 2D (versão rápida)
// Estruturas em arrays tipados com índice linear (k = y*W + x)

let img;
let W, H;

let gray;   // Uint8Array (W*H)
let label;  // Int8Array  (W*H)

// fila hierárquica: um vetor de índices por nível de cinza
let Q = [];
let qIndex = new Int32Array(256);

let currentLevel = 0;
const maxLevel = 255;

let speedSlider;

// 🎮 CONTROLE
let running = false;

let btnPlay, btnStep, btnFinish, btnReset;

const NONE = 0;
const QUEUE = -2;
const WSHED = -1;

const seeds = [
  { x: 170, y: 370 },
  { x: 410, y: 200 },
  { x: 60, y: 260 },
  { x: 250, y: 250 },
  { x: 300, y: 450 },
];

let nextLabel = 1;

const regionColor = [
  [],
  [153, 233, 242], // azul
  [208, 191, 255], // roxo
  [255, 236, 153], // amarelo
  [178, 242, 187], // verde
  [252, 194, 215], // rosa
];

function preload() {
  img = loadImage("relevo2.png");
}

function setup() {
  createCanvas(500, 500);
  img.resize(500, 0);
  pixelDensity(1); // 🔥 evita duplicação

  W = width;
  H = height;

  speedSlider = createSlider(100, 20000, 5000, 100);
  speedSlider.position(10, height + 10);

  // 🎮 BOTÕES
  btnPlay = createButton("▶ Play");
  btnPlay.position(10, height + 40);
  btnPlay.mousePressed(togglePlay);

  btnStep = createButton("⏭ Step");
  btnStep.position(80, height + 40);
  btnStep.mousePressed(stepOnce);

  btnFinish = createButton("⏩ Final");
  btnFinish.position(150, height + 40);
  btnFinish.mousePressed(finish);

  btnReset = createButton("🔄 Reset");
  btnReset.position(225, height + 40);
  btnReset.mousePressed(resetSimulation);

  initAll();
}

// ============================
// LOOP PRINCIPAL
// ============================
function draw() {
  if (running) {
    if (!runSteps(speedSlider.value())) stop();
  }

  drawImage();
}

// ============================
// CONTROLES
// ============================
function togglePlay() {
  running = !running;
  btnPlay.html(running ? "⏸ Pause" : "▶ Play");
}

function stop() {
  running = false;
  btnPlay.html("▶ Play");
}

function stepOnce() {
  runSteps(2000); // 🔥 passos por clique
}

function finish() {
  runSteps(Infinity); // executa até o fim de uma vez
  stop();
}

function resetSimulation() {
  stop();
  initAll();
}

// ============================
// INICIALIZAÇÃO COMPLETA
// ============================
function initAll() {
  currentLevel = 0;
  nextLabel = 1;

  for (let i = 0; i <= 255; i++) Q[i] = [];
  qIndex.fill(0);

  gray = new Uint8Array(W * H);
  label = new Int8Array(W * H);

  img.loadPixels();
  const iw = img.width;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * iw + x) * 4;
      gray[y * W + x] = (img.pixels[i] + img.pixels[i + 1] + img.pixels[i + 2]) / 3;
    }
  }

  initSeeds();
  initQueue();
}

// ============================
// MARCADORES
// ============================
function initSeeds() {
  for (let s of seeds) {
    if (s.x < 0 || s.x >= W || s.y < 0 || s.y >= H) continue;
    label[s.y * W + s.x] = nextLabel++;
  }
}

// ============================
// FILA INICIAL
// ============================
function initQueue() {
  const off = [1, -1, W, -W];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      if (label[k] !== NONE) continue;
      for (let d = 0; d < 4; d++) {
        if (label[k + off[d]] > 0) {
          label[k] = QUEUE;
          Q[gray[k]].push(k);
          break;
        }
      }
    }
  }
}

// ============================
// EXECUTA ATÉ n PASSOS DO ALGORITMO
// retorna false quando a inundação termina
// ============================
function runSteps(n) {
  // referências locais deixam o laço bem mais rápido
  const lb = label, g = gray, w = W, h = H;
  let level = currentLevel;

  for (let s = 0; s < n; s++) {
    while (level <= maxLevel && qIndex[level] >= Q[level].length) level++;
    if (level > maxLevel) {
      currentLevel = level;
      return false;
    }

    const k = Q[level][qIndex[level]++];
    const x = k % w, y = (k - x) / w;

    let foundLabel = NONE;
    let conflict = false;

    // vizinhança-4 (com teste de limites)
    for (let d = 0; d < 4; d++) {
      let n2;
      if (d === 0) { if (x + 1 >= w) continue; n2 = k + 1; }
      else if (d === 1) { if (x === 0) continue; n2 = k - 1; }
      else if (d === 2) { if (y + 1 >= h) continue; n2 = k + w; }
      else { if (y === 0) continue; n2 = k - w; }

      const l = lb[n2];
      if (l > 0) {
        if (foundLabel === NONE) foundLabel = l;
        else if (foundLabel !== l) conflict = true;
      }
    }

    if (conflict) {
      lb[k] = WSHED;
      continue;
    }

    if (foundLabel > 0) {
      lb[k] = foundLabel;

      for (let d = 0; d < 4; d++) {
        let n2;
        if (d === 0) { if (x + 1 >= w) continue; n2 = k + 1; }
        else if (d === 1) { if (x === 0) continue; n2 = k - 1; }
        else if (d === 2) { if (y + 1 >= h) continue; n2 = k + w; }
        else { if (y === 0) continue; n2 = k - w; }

        if (lb[n2] === NONE) {
          lb[n2] = QUEUE;
          const p = g[n2];
          Q[p > level ? p : level].push(n2);
        }
      }
    }
  }

  currentLevel = level;
  return true;
}

// ============================
// DESENHO
// ============================
function drawImage() {
  loadPixels();

  const alpha = 0.5; // 🔥 transparência (0 = só cinza, 1 = só cor)
  const N = W * H;

  for (let k = 0, i = 0; k < N; k++, i += 4) {
    const l = label[k];
    const v = gray[k]; // base (relevo)

    if (l === WSHED) {
      // 🔴 watershed (vermelho puro)
      pixels[i] = 255;
      pixels[i + 1] = 0;
      pixels[i + 2] = 0;
    } else if (l > 0) {
      const c = regionColor[l];
      // 🔥 mistura (blend)
      pixels[i] = alpha * c[0] + (1 - alpha) * v;
      pixels[i + 1] = alpha * c[1] + (1 - alpha) * v;
      pixels[i + 2] = alpha * c[2] + (1 - alpha) * v;
    } else {
      // apenas cinza
      pixels[i] = v;
      pixels[i + 1] = v;
      pixels[i + 2] = v;
    }

    pixels[i + 3] = 255; // opaco (sempre)
  }

  updatePixels();

  // HUD
  fill(100);
  noStroke();
  textSize(14);
  text("Nível: " + min(currentLevel, maxLevel), 10, 20);
}
