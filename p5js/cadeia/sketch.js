let w = 16,
  h = 16;
let cellSize = 25;

let grid = [];
let contour = [];
let chainCode = [];

/* estado do algoritmo (como na listagem do livro):
   b = pixel atual do contorno
   c = vizinho de fundo de b de onde começa a varredura
   k = direção de c a partir de b (índice em N) */
let b0 = null, b1 = null, b = null, c = null;
let k = 0;

let started = false;
let finished = false;

/* animação da varredura */
let anim = null;      // { b, c, kStart, probes: [{i,j,dir,obj}], shown, found }
let animDelay = 250;  // ms entre um vizinho e o próximo
let lastTick = 0;

let play = false;
let interval = 300;   // pausa entre passos no modo Play
let lastTime = 0;

let mensagem = "Clique em Step para encontrar o ponto inicial b0.";

let azul = [153, 233, 242];
let amarelo = [255, 236, 153];
let roxo = [80, 150, 255];
let laranja = [255, 150, 0];

/* vizinhos em sentido horário, começando a oeste */
let N = [
  { i: 0, j: -1 },  // 0 oeste
  { i: -1, j: -1 }, // 1 noroeste
  { i: -1, j: 0 },  // 2 norte
  { i: -1, j: 1 },  // 3 nordeste
  { i: 0, j: 1 },   // 4 leste
  { i: 1, j: 1 },   // 5 sudeste
  { i: 1, j: 0 },   // 6 sul
  { i: 1, j: -1 },  // 7 sudoeste
];

/* direção, a partir do novo pixel, do último vizinho de fundo
   testado antes de encontrá-lo (será o novo c) */
let anterior = [6, 6, 0, 0, 2, 2, 4, 4];

function setup() {
  createCanvas(w * cellSize + 150, h * cellSize + 90);
  initImage();

  createButton("Step").mousePressed(step);
  createButton("Play").mousePressed(() => (play = true));
  createButton("Pause").mousePressed(() => (play = false));
  createButton("Reset").mousePressed(resetSim);
}

function initImage() {
  grid = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ];
}

function draw() {
  background(240);

  updateAnim();

  drawGrid();
  drawInfo();
  drawGridLines(); // grade por cima
  drawSweep();
  drawChainCodePanel();

  if (play && !anim && !finished && millis() - lastTime > interval) {
    step();
    lastTime = millis();
  }
}

function getChainCode(di, dj) {
  if (di === 0 && dj === 1) return 0;
  if (di === -1 && dj === 1) return 1;
  if (di === -1 && dj === 0) return 2;
  if (di === -1 && dj === -1) return 3;
  if (di === 0 && dj === -1) return 4;
  if (di === 1 && dj === -1) return 5;
  if (di === 1 && dj === 0) return 6;
  if (di === 1 && dj === 1) return 7;

  return -1; // erro
}

function drawChainCodePanel() {
  let offsetX = w * cellSize + 20;
  let offsetY = 40;
  let size = 30;

  let pos = [
    [2, 1], // 0
    [2, 0], // 1
    [1, 0], // 2
    [0, 0], // 3
    [0, 1], // 4
    [0, 2], // 5
    [1, 2], // 6
    [2, 2], // 7
  ];

  /* durante a varredura destaca a direção sendo testada;
     fora dela, o último código gerado */
  let currentCode = chainCode.length > 0 ? chainCode[chainCode.length - 1] : -1;
  let testando = false;
  if (anim && anim.shown > 0) {
    let p = anim.probes[anim.shown - 1];
    currentCode = getChainCode(N[p.dir].i, N[p.dir].j);
    testando = true;
  }

  push();
  noStroke();
  textSize(14);
  fill(0);
  text("Chain Code", offsetX, offsetY - 10);

  for (let code = 0; code < 8; code++) {
    let px = offsetX + pos[code][0] * size;
    let py = offsetY + pos[code][1] * size;

    if (code === currentCode) {
      if (testando) fill(255, 230, 150);
      else fill(255, 200, 200);
      rect(px, py, size, size);
    }

    stroke(0);
    noFill();
    rect(px, py, size, size);

    noStroke();
    fill(0);
    textAlign(CENTER, CENTER);
    text(code, px + size / 2, py + size / 2);
  }

  /* centro */
  fill(200);
  rect(offsetX + size, offsetY + size, size, size);

  /* legenda */
  let ly = offsetY + 3 * size + 30;
  textAlign(LEFT, CENTER);
  textSize(12);
  fill(0, 150, 255);
  rect(offsetX, ly, 14, 14);
  fill(0);
  text("b: pixel atual", offsetX + 20, ly + 7);
  fill(...laranja);
  rect(offsetX, ly + 22, 14, 14);
  fill(0);
  text("c: início da", offsetX + 20, ly + 29);
  text("varredura", offsetX + 20, ly + 43);
  fill(...roxo);
  rect(offsetX, ly + 58, 14, 14);
  fill(0);
  text("contorno", offsetX + 20, ly + 65);

  pop();
}

function drawGridLines() {
  stroke(50);
  strokeWeight(1);
  noFill();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      rect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }
}

function drawGrid() {
  push();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x]) fill(...azul);
      else fill(255);
      rect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }

  /* contorno */
  fill(...roxo);
  for (let p of contour)
    rect(p.j * cellSize, p.i * cellSize, cellSize, cellSize);

  /* durante a animação, b e c são os do passo em andamento */
  let bb = anim ? anim.b : b;
  let cc = anim ? anim.c : c;

  if (bb) {
    fill(0, 150, 255);
    rect(bb.j * cellSize, bb.i * cellSize, cellSize, cellSize);
  }
  if (cc && valid(cc.i, cc.j)) {
    fill(...laranja);
    rect(cc.j * cellSize, cc.i * cellSize, cellSize, cellSize);
  }

  fill(0);
  textAlign(CENTER, CENTER);
  if (bb)
    text("b", bb.j * cellSize + cellSize / 2, bb.i * cellSize + cellSize / 2);
  if (cc && valid(cc.i, cc.j))
    text("c", cc.j * cellSize + cellSize / 2, cc.i * cellSize + cellSize / 2);
  pop();
}

/* ========================= */
/* desenho da varredura em torno de b */
function drawSweep() {
  if (!anim) return;

  push();
  let bx = anim.b.j * cellSize + cellSize / 2;
  let by = anim.b.i * cellSize + cellSize / 2;

  for (let n = 0; n < anim.shown; n++) {
    let p = anim.probes[n];
    let px = p.j * cellSize;
    let py = p.i * cellSize;
    let atual = n === anim.shown - 1;

    if (p.obj) {
      /* encontrado: próximo pixel do contorno */
      noStroke();
      fill(0, 200, 0, 150);
      rect(px, py, cellSize, cellSize);
      stroke(0, 160, 0);
      strokeWeight(3);
      noFill();
      rect(px + 1, py + 1, cellSize - 2, cellSize - 2);
    } else {
      /* testado e é fundo */
      stroke(220, 0, 0);
      strokeWeight(atual ? 3 : 1.5);
      line(px + 6, py + 6, px + cellSize - 6, py + cellSize - 6);
      line(px + 6, py + cellSize - 6, px + cellSize - 6, py + 6);
      if (atual) {
        noFill();
        rect(px + 1, py + 1, cellSize - 2, cellSize - 2);
      }
    }

    /* ponteiro de b até o vizinho testado agora */
    if (atual) {
      stroke(p.obj ? color(0, 160, 0) : color(220, 0, 0));
      strokeWeight(2);
      line(bx, by, px + cellSize / 2, py + cellSize / 2);
    }
  }

  pop();
}

/* painel inferior */
function drawInfo() {
  fill(0);
  noStroke();
  textSize(14);
  textAlign(LEFT, BASELINE);

  let kInfo = anim && anim.shown > 0 ? anim.probes[anim.shown - 1].dir : k;
  text("k (direção): " + kInfo + "    " + mensagem, 10, h * cellSize + 20);

  text("Chain Code:", 10, h * cellSize + 40);

  let codeStr = chainCode.join(" ");
  textAlign(LEFT, TOP);
  text(codeStr, 10, h * cellSize + 46, width - 20);
}

/* ========================= */
/* Step: inicia a varredura em torno de b (ou conclui a atual) */
function step() {
  if (!started) {
    findB0();
    started = true;
    return;
  }

  if (finished) return;

  /* clique durante a animação: conclui o passo imediatamente */
  if (anim) {
    commitStep();
    return;
  }

  /* varredura em sentido horário começando depois de c */
  let probes = [];
  let found = -1;
  for (let m = 1; m <= 8; m++) {
    let dir = (k + m) % 8;
    let pi = b.i + N[dir].i;
    let pj = b.j + N[dir].j;
    let obj = valid(pi, pj) && grid[pi][pj] == 1;
    probes.push({ i: pi, j: pj, dir, obj });
    if (obj) {
      found = probes.length - 1;
      break;
    }
  }

  anim = {
    b: { i: b.i, j: b.j },
    c: { i: c.i, j: c.j },
    probes,
    found,
    shown: 0,
  };
  lastTick = millis() - animDelay; // primeiro vizinho aparece já
  mensagem = "varrendo os vizinhos de b...";
}

/* avança a animação no tempo */
function updateAnim() {
  if (!anim) return;
  if (millis() - lastTick < animDelay) return;
  lastTick = millis();

  if (anim.shown < anim.probes.length) {
    anim.shown++;
  } else {
    /* mantém o resultado visível por um intervalo e conclui */
    commitStep();
  }
}

/* aplica o resultado da varredura */
function commitStep() {
  if (!anim) return;
  let a = anim;
  anim = null;
  lastTime = millis();

  if (a.found < 0) {
    /* pixel isolado: não há vizinhos no objeto */
    finished = true;
    mensagem = "pixel isolado: fim.";
    return;
  }

  let p = a.probes[a.found];
  let next = { i: p.i, j: p.j };

  /* critério de parada: b = b0 e o próximo seria b1 */
  if (b1 && same(b, b0) && same(next, b1)) {
    finished = true;
    play = false;
    mensagem = "b = b0 e o próximo é b1: fim!";
    return;
  }

  if (!b1) b1 = next;

  chainCode.push(getChainCode(next.i - b.i, next.j - b.j));

  b = next;
  k = anterior[p.dir];
  c = { i: b.i + N[k].i, j: b.j + N[k].j };

  contour.push({ i: b.i, j: b.j });
  mensagem = "";
}

/* ========================= */
function findB0() {
  for (let idx = 0; idx < w * h; idx++) {
    let y = Math.floor(idx / w);
    let x = idx % w;

    if (grid[y][x] == 1) {
      b0 = { i: y, j: x };
      break;
    }
  }

  contour.push(b0);

  /* b = b0 e c = c0 (vizinho a oeste, sempre fundo) */
  b = { i: b0.i, j: b0.j };
  k = 0;
  c = { i: b0.i + N[k].i, j: b0.j + N[k].j };
  mensagem = "b0 encontrado; c0 = vizinho a oeste.";
}

/* ========================= */
function same(p, q) {
  return p && q && p.i === q.i && p.j === q.j;
}

function valid(i, j) {
  return i >= 0 && i < h && j >= 0 && j < w;
}

/* ========================= */
function resetSim() {
  contour = [];
  chainCode = [];

  b0 = null;
  b1 = null;
  b = null;
  c = null;
  anim = null;

  k = 0;

  started = false;
  finished = false;
  play = false;
  mensagem = "Clique em Step para encontrar o ponto inicial b0.";

  initImage();
}
