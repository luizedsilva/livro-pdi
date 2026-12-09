// Watershed por marcadores (versão rápida)
// Ao clicar, o algoritmo é executado por completo e a
// linha de watershed é exibida imediatamente.

let img;
let W = 500, H = 500;

let gray;   // Uint8Array  (W*H)
let grad;   // Uint8Array  (W*H)
let mark;   // Int8Array   (W*H)

const NONE = 0;
const QUEUE = -2;
const WSHED = -1;
const MARK1 = 1;
const MARK2 = 2;

let fileInput;

// ============================
function preload() {
  img = loadImage("food2.jpg");
}

// ============================
function setup() {
  createCanvas(W, H);
  pixelDensity(1);

  fileInput = createFileInput(handleFile);
  fileInput.position(10, 10);

  prepareImage();
  noLoop();          // só redesenha quando algo muda
  redraw();
}

function prepareImage() {
  img.resize(W, H);
  img.loadPixels();
  computeGray();
  computeGradient();
  mark = new Int8Array(W * H);   // sem marcação
}

function handleFile(file) {
  if (file.type === 'image') {
    loadImage(file.data, function (newImg) {
      img = newImg;
      prepareImage();
      redraw();
    });
  }
}

// ============================
// clique = marcador
// ============================
function mousePressed() {
  if (!img) return;
  if (mouseX < 0 || mouseX >= W || mouseY < 0 || mouseY >= H) return;
  watershed(floor(mouseX), floor(mouseY));
  redraw();
}

// ============================
function draw() {
  drawResult();
}

// ============================
// tons de cinza
// ============================
function computeGray() {
  gray = new Uint8Array(W * H);
  const p = img.pixels;
  for (let k = 0, i = 0; k < W * H; k++, i += 4) {
    gray[k] = (p[i] + p[i + 1] + p[i + 2]) / 3;
  }
}

// ============================
// gradiente morfológico (max - min em 3x3)
// ============================
function computeGradient() {
  grad = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let mn = 255, mx = 0;
      for (let j = -1; j <= 1; j++) {
        const ny = y + j;
        if (ny < 0 || ny >= H) continue;
        for (let i = -1; i <= 1; i++) {
          const nx = x + i;
          if (nx < 0 || nx >= W) continue;
          const v = gray[ny * W + nx];
          if (v < mn) mn = v;
          if (v > mx) mx = v;
        }
      }
      grad[y * W + x] = mx - mn;
    }
  }
}

// ============================
// watershed completo (fila hierárquica)
// ============================
function watershed(cx, cy) {
  const N = W * H;
  const mk = new Int8Array(N);   // referências locais: laço mais rápido
  const g = grad;
  const w = W, h = H;
  mark = mk;

  // fila hierárquica: um vetor de índices por nível de cinza
  const Q = [];
  const qIndex = new Int32Array(256);
  for (let i = 0; i < 256; i++) Q[i] = [];

  // MARK1 (região em volta do clique)
  const raio = 10;
  for (let j = -raio; j <= raio; j++) {
    for (let i = -raio; i <= raio; i++) {
      const nx = cx + i, ny = cy + j;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && abs(i) + abs(j) <= raio) {
        mk[ny * W + nx] = MARK1;
      }
    }
  }

  // MARK2 (borda da imagem)
  for (let x = 0; x < W; x++) {
    mk[x] = MARK2;
    mk[(H - 1) * W + x] = MARK2;
  }
  for (let y = 0; y < H; y++) {
    mk[y * W] = MARK2;
    mk[y * W + W - 1] = MARK2;
  }

  // vizinhança-4 em índice linear
  const o0 = 1, o1 = -1, o2 = w, o3 = -w;
  const off = [o0, o1, o2, o3];

  // inicializa fila com pixels adjacentes aos marcadores
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      if (mk[k] !== NONE) continue;
      for (let d = 0; d < 4; d++) {
        const m = mk[k + off[d]];
        if (m === MARK1 || m === MARK2) {
          mk[k] = QUEUE;
          Q[g[k]].push(k);
          break;
        }
      }
    }
  }

  // inundação
  let maxPrior = 0;
  while (true) {
    while (maxPrior < 256 && qIndex[maxPrior] >= Q[maxPrior].length) maxPrior++;
    if (maxPrior === 256) break;

    const k = Q[maxPrior][qIndex[maxPrior]++];

    let m = NONE;
    let isWshed = false;
    for (let d = 0; d < 4; d++) {
      const mAdj = mk[k + off[d]];
      if (mAdj === MARK1 || mAdj === MARK2) {
        if (m === NONE) m = mAdj;
        else if (m !== mAdj) isWshed = true;
      }
    }

    if (isWshed) {
      mk[k] = WSHED;
    } else {
      mk[k] = m;
      for (let d = 0; d < 4; d++) {
        const n = k + off[d];
        if (mk[n] === NONE) {
          mk[n] = QUEUE;
          const px = g[n];
          Q[px < maxPrior ? maxPrior : px].push(n);
        }
      }
    }
  }
}

// ============================
// desenho
// ============================
function drawResult() {
  loadPixels();
  const p = img.pixels;
  for (let k = 0, i = 0; k < W * H; k++, i += 4) {
    if (mark[k] === WSHED) {
      pixels[i] = 255;
      pixels[i + 1] = 0;
      pixels[i + 2] = 0;
      pixels[i + 3] = 255;
    } else {
      pixels[i] = p[i];
      pixels[i + 1] = p[i + 1];
      pixels[i + 2] = p[i + 2];
      pixels[i + 3] = 150;
    }
  }
  updatePixels();
}
