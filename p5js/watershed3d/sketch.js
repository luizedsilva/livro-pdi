// Watershed por marcadores 3D (versão rápida)
// Estruturas em arrays tipados com índice linear (k = y*IW + x)

let img;
let IW, IH;

let gray;   // Uint8Array (IW*IH)
let label;  // Int8Array  (IW*IH)

let currentLevel = 0;
const maxLevel = 255;

let nextLabel = 1;

// 🔥 BUCKET QUEUE (um vetor de índices por nível)
let Q = [];
let qStart = new Int32Array(256);

let watershedPoints = []; // índices lineares dos pixels de watershed

let speedSlider;
let running = false;

let btnPlay, btnStep, btnFinish, btnReset;

const NONE = 0;
const QUEUE = -2;
const WSHED = -1;

const regionColor = [
  [],
  [153, 233, 242],
  [252, 194, 215],
  [255, 236, 153],
  [178, 242, 187],
  [208, 191, 255],
];

const seeds = [
  { x: 240, y: 170 },
  { x: 390, y: 70 },
  { x: 60, y: 260 },
  { x: 300, y: 300 },
  { x: 490, y: 320 },
];

let angleX = Math.PI + Math.PI / 9;
let angleY = 2 * Math.PI;

// ============================
function preload() {
  img = loadImage("relevo.png");
}

// ============================
function setup() {
  createCanvas(500, 500, WEBGL);
  noStroke();

  // posição da câmera (ajuste fino aqui)
  camera(0, 200, 800, 0, 0, 0, 0, 1, 0);
  scale(0.6);

  let controls = select("#ui");

  speedSlider = createSlider(100, 20000, 5000, 100);
  speedSlider.parent(controls);

  btnPlay = createButton("▶ Play");
  btnPlay.mousePressed(togglePlay);
  btnPlay.parent(controls);

  btnStep = createButton("⏭ Step");
  btnStep.mousePressed(stepOnce);
  btnStep.parent(controls);

  btnFinish = createButton("⏩ Final");
  btnFinish.mousePressed(finish);
  btnFinish.parent(controls);

  btnReset = createButton("🔄 Reset");
  btnReset.mousePressed(resetSimulation);
  btnReset.parent(controls);

  initAll();

  // pré-monta e envia à GPU as duas malhas do terreno (passo 6 e 10),
  // evitando travadas no primeiro clique/arrasto
  for (const st of [10, 6]) {
    const t = getTerrain(st);
    push();
    scale(0);
    texture(t.tex);
    model(t.geom);
    pop();
  }
}

// ============================
function draw() {
  background(0);

  orbitControl(1, 1, 0.2);
  if (running) {
    let maxSteps = int(map(speedSlider.value(), 100, 20000, 100, 5000));
    if (!runSteps(maxSteps)) stop();
  }
  rotateX(angleX);
  rotateY(angleY);
  scale(0.6);

  drawTerrain();
  drawWater();
  drawWatershed();
}

// ============================
// 🌄 TERRENO
// A malha de caixas é montada UMA vez (p5.Geometry) e desenhada
// numa única chamada. As cores vêm de uma textura pequena com um
// texel por caixa, atualizada a cada quadro conforme os rótulos.
// ============================
let terrains = {}; // stepSize -> { geom, tex, cols, rows }

function getTerrain(stepSize) {
  if (terrains[stepSize]) return terrains[stepSize];

  const cols = ceil(IW / stepSize);
  const rows = ceil(IH / stepSize);
  const hw = IW / 2, hh = IH / 2, hs = stepSize / 2;

  const geom = new p5.Geometry(1, 1);
  geom.gid = "terreno-" + stepSize; // id único no cache de buffers do p5
  const V = geom.vertices, N = geom.vertexNormals, UV = geom.uvs, F = geom.faces;

  // adiciona uma face (4 vértices) com normal n e coordenada de textura (u,v)
  function quad(a, b, c, d, n, u, v) {
    const i = V.length;
    V.push(a, b, c, d);
    N.push(n, n, n, n);
    UV.push(u, v, u, v, u, v, u, v);
    F.push([i, i + 1, i + 2], [i, i + 2, i + 3]);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * stepSize, y = r * stepSize;
      const z = gray[y * IW + x];

      // centro do texel: todos os vértices da caixa têm a mesma cor
      const u = (c + 0.5) / cols, v = (r + 0.5) / rows;

      const x0 = x - hw - hs, x1 = x - hw + hs;
      const y0 = y - hh - hs, y1 = y - hh + hs;
      const zt = -z, zb = 0; // caixa vai de 0 (base) até -z (topo)

      // topo
      quad(createVector(x0, y0, zt), createVector(x1, y0, zt),
           createVector(x1, y1, zt), createVector(x0, y1, zt),
           createVector(0, 0, -1), u, v);
      // base
      quad(createVector(x0, y0, zb), createVector(x0, y1, zb),
           createVector(x1, y1, zb), createVector(x1, y0, zb),
           createVector(0, 0, 1), u, v);

      if (z > 0) {
        // laterais
        quad(createVector(x0, y0, zb), createVector(x1, y0, zb),
             createVector(x1, y0, zt), createVector(x0, y0, zt),
             createVector(0, -1, 0), u, v);
        quad(createVector(x1, y1, zb), createVector(x0, y1, zb),
             createVector(x0, y1, zt), createVector(x1, y1, zt),
             createVector(0, 1, 0), u, v);
        quad(createVector(x0, y1, zb), createVector(x0, y0, zb),
             createVector(x0, y0, zt), createVector(x0, y1, zt),
             createVector(-1, 0, 0), u, v);
        quad(createVector(x1, y0, zb), createVector(x1, y1, zb),
             createVector(x1, y1, zt), createVector(x1, y0, zt),
             createVector(1, 0, 0), u, v);
      }
    }
  }

  const tex = createImage(cols, rows);
  tex.loadPixels(); // aloca tex.pixels uma única vez (evita getImageData a cada quadro)
  terrains[stepSize] = { geom, tex, cols, rows };
  return terrains[stepSize];
}

function drawTerrain() {
  const stepSize = mouseIsPressed ? 10 : 6;
  const t = getTerrain(stepSize);

  // atualiza a textura com a cor de cada caixa
  const tex = t.tex;
  const px = tex.pixels;
  for (let r = 0, i = 0; r < t.rows; r++) {
    for (let c = 0; c < t.cols; c++, i += 4) {
      const k = r * stepSize * IW + c * stepSize;
      const z = gray[k];
      const l = label[k];

      if (l > 0) {
        const col = regionColor[l];
        const f = 0.3 + (0.7 * z) / 255;
        px[i] = col[0] * f;
        px[i + 1] = col[1] * f;
        px[i + 2] = col[2] * f;
      } else {
        px[i] = px[i + 1] = px[i + 2] = z;
      }
      px[i + 3] = 255;
    }
  }
  tex.updatePixels();

  push();
  textureMode(NORMAL);
  texture(tex);
  model(t.geom);
  pop();
}

// ============================
function drawWater() {
  push();
  fill(0, 100, 255, 80);
  translate(0, 0, -min(currentLevel, maxLevel + 1));
  plane(IW, IH);
  pop();
}

// ============================
// 🔴 WATERSHED VISÍVEL
// A geometria das linhas só é reconstruída quando o nível da água
// ou a quantidade de pontos muda; senão reaproveita a anterior.
// ============================
let wsGeom = null;
let wsKey = "";

function drawWatershed() {
  if (watershedPoints.length === 0) return;

  const level = min(currentLevel, maxLevel + 1);
  const key = level + ":" + watershedPoints.length;

  if (key !== wsKey) {
    if (wsGeom) freeGeometry(wsGeom);
    wsKey = key;

    const z = -level; // 🔥 nível da água
    const hw = IW / 2, hh = IH / 2;

    wsGeom = buildGeometry(() => {
      noFill();
      stroke(255, 0, 0);
      strokeWeight(2);
      beginShape(LINES);
      for (const k of watershedPoints) {
        // 🔥 só aparece quando a água alcança
        if (level < gray[k]) continue;

        const px = k % IW;
        const x = px - hw;
        const y = (k - px) / IW - hh;

        // pequena altura para dar volume visual
        vertex(x, y, z);
        vertex(x, y, z - 6);
      }
      endShape();
    });
  }

  push();
  noFill();
  stroke(255, 0, 0);
  strokeWeight(2);
  model(wsGeom);
  pop();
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
  runSteps(300);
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
// INIT
// ============================
function initAll() {
  currentLevel = 0;
  nextLabel = 1;
  watershedPoints = [];

  // 🔥 inicializa buckets
  for (let i = 0; i <= 255; i++) Q[i] = [];
  qStart.fill(0);

  img.loadPixels();
  IW = img.width;
  IH = img.height;

  gray = new Uint8Array(IW * IH);
  label = new Int8Array(IW * IH);

  for (let k = 0, i = 0; k < IW * IH; k++, i += 4) {
    gray[k] = (img.pixels[i] + img.pixels[i + 1] + img.pixels[i + 2]) / 3;
  }

  initSeeds();
  initQueue();
}

// ============================
function initSeeds() {
  for (let s of seeds) {
    if (s.x < 0 || s.x >= IW || s.y < 0 || s.y >= IH) continue;
    label[s.y * IW + s.x] = nextLabel++;
  }
}

// ============================
// FILA INICIAL
// ============================
function initQueue() {
  const off = [1, -1, IW, -IW];
  for (let y = 1; y < IH - 1; y++) {
    for (let x = 1; x < IW - 1; x++) {
      const k = y * IW + x;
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
  const lb = label, g = gray, w = IW, h = IH, ws = watershedPoints;
  let level = currentLevel;

  for (let s = 0; s < n; s++) {
    while (level <= maxLevel && qStart[level] >= Q[level].length) level++;
    if (level > maxLevel) {
      currentLevel = level;
      return false;
    }

    const k = Q[level][qStart[level]++];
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
      if (ws.length < 50000) ws.push(k);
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
