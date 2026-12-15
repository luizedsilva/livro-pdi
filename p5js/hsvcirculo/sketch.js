
// A roda de cores e o triângulo são calculados uma única vez (ou quando a
// matiz muda) e guardados em imagens; o desenho só é refeito quando o
// usuário clica ou arrasta (noLoop + redraw).
//
// A matiz H é um ângulo medido como na trigonometria: 0° (vermelho) à
// direita, crescendo no sentido anti-horário: 120° verde, 240° azul.
// Como o eixo y da tela aponta para baixo, o ângulo na tela é -H.
//
// No triângulo, um ponto com pesos baricêntricos (wMatiz, wBranco, wPreto)
// tem V = wMatiz + wBranco e S = wMatiz / V: as retas que saem do vértice
// preto têm S constante e as paralelas ao lado matiz–branco têm V constante.

let hue = 0;         // matiz atual, em graus
let sat = 1;         // saturação atual, entre 0 e 1
let val = 1;         // valor atual, entre 0 e 1
let dragging = null; // o que o mouse está arrastando: "anel" ou "triangulo"

let wheelImg;      // roda de cores, desenhada uma vez
let triImg;        // triângulo HSV da matiz atual
let triWeights;    // coordenadas baricêntricas de cada pixel do triângulo

const R_TRI = 110;   // raio do triângulo
const D_WHEEL = 320; // diâmetro externo do anel
const D_HOLE = 240;  // diâmetro interno do anel

// Vértices do triângulo com matiz 0°: o da matiz aponta para a direita
const TRI = {
  a: { x: R_TRI, y: 0 },                                   // matiz
  b: { x: -R_TRI * Math.sin(Math.PI / 6), y: -R_TRI * Math.cos(Math.PI / 6) }, // branco
  c: { x: -R_TRI * Math.sin(Math.PI / 6), y: R_TRI * Math.cos(Math.PI / 6) },  // preto
};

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
  drawAngleLabels();
  drawHueIndicator();
  drawTriangle();
  drawSelection();
  drawValues();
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
    // a matiz i ocupa os ângulos de tela de -(i + 1) a -i;
    // um pouco mais largo que 1°, para não sobrar fresta entre os arcos
    g.arc(0, 0, D_WHEEL, D_WHEEL,
          radians(-i - 1.5),
          radians(-i));
  }

  g.fill(200);
  g.circle(0, 0, D_HOLE);
  return g;
}

// --------------------
// TRIÂNGULO HSV
// --------------------

// Pesos baricêntricos (matiz, branco, preto) do ponto (x, y), no
// referencial do triângulo com matiz 0°
function barycentric(x, y) {
  let { a, b, c } = TRI;
  let det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  let wHue = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / det;
  let wWhite = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / det;
  return [wHue, wWhite, 1 - wHue - wWhite];
}

// Os pesos baricêntricos só dependem da geometria do triângulo:
// são calculados uma vez, para cada pixel do quadrado 2r x 2r.
function buildTriangleWeights() {
  let r = R_TRI;
  let n = 2 * r;
  let w = new Float32Array(n * n * 2).fill(-1);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      let [wHue, wWhite, wBlack] = barycentric(i - r, j - r);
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
    let v = wHue + wWhite;
    let s = v > 0 ? wHue / v : 0;
    hsvToRgb(hue, s, v, px, p);
    px[p + 3] = 255;
  }
  triImg.updatePixels();
}

function drawTriangle() {
  push();
  rotate(-radians(hue));
  image(triImg, 0, 0);
  pop();
}

// Círculo no ponto do triângulo que corresponde a (S, V)
function drawSelection() {
  let { a, b, c } = TRI;
  let wHue = val * sat, wWhite = val * (1 - sat), wBlack = 1 - val;
  let x = wHue * a.x + wWhite * b.x + wBlack * c.x;
  let y = wHue * a.y + wWhite * b.y + wBlack * c.y;

  push();
  rotate(-radians(hue));
  noFill();
  strokeWeight(2);
  stroke(0, 0, val > 0.6 && sat < 0.5 ? 0 : 100); // contrasta com o fundo
  circle(x, y, 12);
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
  rotate(-radians(hue));

  stroke(255);
  strokeWeight(3);
  line(rInner, 0, rOuter, 0);

  pop();
}

// Marcas de 0° a 300° fora do anel
function drawAngleLabels() {
  let rText = D_WHEEL / 2 + 18;
  noStroke();
  fill(0, 0, 25);
  textAlign(CENTER, CENTER);
  textSize(14);
  for (let a of [0, 60, 120, 180, 240, 300]) {
    let t = radians(-a);
    text(a + "°", rText * cos(t), rText * sin(t));
  }
}

// Valores de H, S e V, a cor escolhida e o seu RGB, no canto
function drawValues() {
  let x0 = -width / 2 + 12, y0 = -height / 2 + 12;

  noStroke();
  fill(0, 0, 15);
  textAlign(LEFT, TOP);
  textSize(16);
  text("H = " + round(hue) + "°", x0, y0);
  text("S = " + round(sat * 100), x0, y0 + 22);
  text("V = " + round(val * 100), x0, y0 + 44);

  // amostra da cor escolhida
  stroke(0, 0, 40);
  strokeWeight(1);
  fill(hue, sat * 100, val * 100);
  rect(x0, y0 + 72, 56, 40);

  let rgb = [0, 0, 0];
  hsvToRgb(hue, sat, val, rgb, 0);
  noStroke();
  fill(0, 0, 15);
  textSize(13);
  text("RGB = (" + rgb.map(round).join(", ") + ")", x0, y0 + 120);
}

// --------------------
// MOUSE: ANEL → MATIZ; TRIÂNGULO → SATURAÇÃO E VALOR
// --------------------
function mousePressed() {
  let dx = mouseX - width / 2;
  let dy = mouseY - height / 2;
  let d = sqrt(dx * dx + dy * dy);

  if (d > D_HOLE / 2 && d < D_WHEEL / 2) {
    dragging = "anel";
    setHueFromMouse(dx, dy);
  } else if (setSVFromMouse(dx, dy, false)) {
    dragging = "triangulo";
  }
}

function mouseDragged() {
  let dx = mouseX - width / 2;
  let dy = mouseY - height / 2;
  if (dragging === "anel") setHueFromMouse(dx, dy);
  else if (dragging === "triangulo") setSVFromMouse(dx, dy, true);
}

function mouseReleased() {
  dragging = null;
}

function setHueFromMouse(dx, dy) {
  hue = (degrees(-atan2(dy, dx)) + 360) % 360;
  updateTriangle();
  redraw();
}

// Converte o ponto do mouse em S e V. Fora do triângulo, só é aceito ao
// arrastar (clamp = true), e o ponto é trazido para a borda mais próxima.
// Devolve true se mudou S e V.
function setSVFromMouse(dx, dy, clamp) {
  // desfaz a rotação do triângulo: volta ao referencial com matiz 0°
  let t = radians(hue);
  let x = dx * cos(t) - dy * sin(t);
  let y = dx * sin(t) + dy * cos(t);

  let [wHue, wWhite, wBlack] = barycentric(x, y);
  let inside = wHue >= 0 && wWhite >= 0 && wBlack >= 0;
  if (!inside && !clamp) return false;

  if (!inside) {
    wHue = max(wHue, 0);
    wWhite = max(wWhite, 0);
    wBlack = max(wBlack, 0);
    let sum = wHue + wWhite + wBlack;
    wHue /= sum;
    wWhite /= sum;
  }

  val = constrain(wHue + wWhite, 0, 1);
  sat = val > 0 ? constrain(wHue / val, 0, 1) : 0;
  redraw();
  return true;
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

  let h = hue;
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



