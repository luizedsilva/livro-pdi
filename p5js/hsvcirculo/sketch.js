
// A roda de cores e o triângulo são calculados uma única vez (ou quando a
// matiz muda) e guardados em imagens; o desenho só é refeito quando o
// usuário clica ou arrasta no anel (noLoop + redraw).

let hueAngle = 0;

let wheelImg;      // roda de cores, desenhada uma vez
let triImg;        // triângulo HSV da matiz atual
let triWeights;    // coordenadas baricêntricas de cada pixel do triângulo

const R_TRI = 110;   // raio do triângulo
const D_WHEEL = 320; // diâmetro externo do anel
const D_HOLE = 240;  // diâmetro interno do anel

function setup() {
  createCanvas(600, 420);
  colorMode(HSB, 360, 100, 100);
  imageMode(CENTER);

  wheelImg = buildWheel();
  triWeights = buildTriangleWeights();
  triImg = createImage(2 * R_TRI, 2 * R_TRI);
  updateTriangle();

  noLoop();
}

function draw() {
  background(200);
  translate(width / 2, height / 2);

  image(wheelImg, 0, 0);
  drawHueIndicator();
  drawTriangle();
  // drawRGBCube();
}

// --------------------
// RODA DE CORES
// --------------------
function buildWheel() {
  let g = createGraphics(D_WHEEL + 4, D_WHEEL + 4);
  g.colorMode(HSB, 360, 100, 100);
  g.translate(g.width / 2, g.height / 2);
  g.noStroke();

  for (let i = 0; i < 360; i++) {
    g.fill(i, 100, 100);
    // um pouco mais largo que 1°, para não sobrar fresta entre os arcos
    g.arc(0, 0, D_WHEEL, D_WHEEL,
          radians(i - 90),
          radians(i + 1.5 - 90));
  }

  g.fill(200);
  g.circle(0, 0, D_HOLE);
  return g;
}

// --------------------
// TRIÂNGULO HSV
// --------------------

// Os pesos baricêntricos só dependem da geometria do triângulo:
// são calculados uma vez, para cada pixel do quadrado 2r x 2r.
function buildTriangleWeights() {
  let r = R_TRI;
  let a = { x: 0, y: -r };                                // vértice da matiz
  let b = { x: -r * cos(PI / 6), y: r * sin(PI / 6) };    // branco
  let c = { x: r * cos(PI / 6), y: r * sin(PI / 6) };     // preto

  let n = 2 * r;
  let w = new Float32Array(n * n * 2).fill(-1);
  let det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);

  for (let j = 0; j < n; j++) {
    let y = j - r;
    for (let i = 0; i < n; i++) {
      let x = i - r;
      let wHue = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / det;
      let wWhite = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / det;
      let wBlack = 1 - wHue - wWhite;
      if (wHue >= 0 && wWhite >= 0 && wBlack >= 0) {
        let k = 2 * (j * n + i);
        w[k] = wHue;
        w[k + 1] = wWhite;
      }
    }
  }
  return w;
}

// Recalcula as cores do triângulo para a matiz atual
function updateTriangle() {
  let h = degrees(hueAngle) % 360;
  if (h < 0) h += 360;

  let n = triImg.width;
  triImg.loadPixels();
  let px = triImg.pixels;
  for (let k = 0, p = 0; k < n * n; k++, p += 4) {
    let wHue = triWeights[2 * k];
    if (wHue < 0) {        // fora do triângulo: transparente
      px[p + 3] = 0;
      continue;
    }
    let wWhite = triWeights[2 * k + 1];
    let sat = wHue;
    let val = wHue + wWhite;
    hsvToRgb(h, sat, val, px, p);
    px[p + 3] = 255;
  }
  triImg.updatePixels();
}

function drawTriangle() {
  push();
  rotate(hueAngle);
  image(triImg, 0, 0);
  pop();
}

// HSV (h em graus, s e v entre 0 e 1) para RGB, gravado em out[p..p+2]
function hsvToRgb(h, s, v, out, p) {
  let c = v * s;
  let hp = h / 60;
  let x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1)      { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else             { r = c; b = x; }
  let m = v - c;
  out[p] = (r + m) * 255;
  out[p + 1] = (g + m) * 255;
  out[p + 2] = (b + m) * 255;
}

// --------------------
// INDICADOR DE MATIZ
// --------------------
function drawHueIndicator() {
  let rOuter = 160;
  let rInner = 120;

  push();
  rotate(hueAngle);

  stroke(255);
  strokeWeight(3);
  line(0, -rInner, 0, -rOuter);

  pop();
}

// --------------------
// CLIQUE OU ARRASTE NO ANEL → DEFINE MATIZ
// --------------------
function mousePressed() {
  setHueFromMouse();
}

function mouseDragged() {
  setHueFromMouse();
}

function setHueFromMouse() {
  let dx = mouseX - width / 2;
  let dy = mouseY - height / 2;
  let d = sqrt(dx * dx + dy * dy);

  // só aceita clique no anel
  if (d > D_HOLE / 2 && d < D_WHEEL / 2) {
    hueAngle = atan2(dy, dx) + HALF_PI;
    updateTriangle();
    redraw();
  }
}

// --------------------
// DESENHAR CUBO RGB
// --------------------
function drawRGBCube() {
  push();

  // primeiro escala, depois posiciona
  scale(100);
  translate(2.5, 1.5); // posição ajustada

  stroke(255);
  strokeWeight(0.02);
  noFill();

  function proj(x, y, z) {
    return createVector(
      x - z * 0.5,
      y - z * 0.5
    );
  }

  let pts = [
    [0,0,0],[1,0,0],[1,1,0],[0,1,0],
    [0,0,1],[1,0,1],[1,1,1],[0,1,1]
  ].map(p => proj(p[0], p[1], p[2]));

  let edges = [
    [0,1],[1,2],[2,3],[3,0],
    [4,5],[5,6],[6,7],[7,4],
    [0,4],[1,5],[2,6],[3,7]
  ];

  for (let e of edges) {
    let a = pts[e[0]];
    let b = pts[e[1]];
    line(a.x, a.y, b.x, b.y);
  }

  // ---------------- TRIÂNGULO ----------------

  let h = degrees(hueAngle);
  if (h < 0) h += 360;

  let c = color(h, 100, 100);

  let r = red(c) / 255;
  let g = green(c) / 255;
  let b = blue(c) / 255;

  let pBlack = proj(0,0,0);
  let pWhite = proj(1,1,1);
  let pHue   = proj(r,g,b);

  fill(red(c), green(c), blue(c), 150);
  stroke(255);

  beginShape();
  vertex(pBlack.x, pBlack.y);
  vertex(pWhite.x, pWhite.y);
  vertex(pHue.x, pHue.y);
  endShape(CLOSE);

  pop();
}



