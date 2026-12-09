//--------------------------------------------------------------------
// Fourier Filters (Ideal, Gaussian, Butterworth) Visualization
//
// Código original: Luiz Eduardo da Silva
//
// Adaptação e modificações: Luiz Eduardo da Silva
// - Ajustes para uso didático
// - Integração ao livro de Processamento de Imagens
//--------------------------------------------------------------------

const size = 256;      // M = N = 256 (domínio da frequência)
const res = 96;        // resolução da malha 3D (res x res quadrados)
const zScale = 120;    // altura da superfície para H = 1

let filterTypeSelect, cutoffSlider, orderSlider;
let wireframeCheck, invertCheck;
let cutoffLabel, orderLabel;
let radial, formula;

let myFont;

let surface = null;    // malha 3D (p5.Geometry) do filtro atual
let wire = null;       // malha de arame (p5.Geometry só com arestas)
let paramKey = "";     // parâmetros com que a malha foi construída
let formulaType = "";  // filtro cuja fórmula está renderizada
let geomCount = 0;

let topView, profile, topImg;  // painéis 2D (vista de cima e perfil radial)

// ---- rotação da cena com o mouse (estilo "mesa giratória") ----
let azim = -Math.PI / 8;   // giro em torno do eixo H(u,v)
let elev = Math.PI / 3;    // inclinação (0 = vista de cima)
const ELEV_MIN = 0.05, ELEV_MAX = Math.PI / 2 - 0.08;
let velAzim = 0, velElev = 0;  // velocidade (inércia)
let arrastando = false;
let ultX = 0, ultY = 0;         // última posição do mouse durante o arrasto

function preload() {
  myFont = loadFont("Roboto-Regular.ttf");
}

function setup() {
  createCanvas(650, 600, WEBGL);
  textFont(myFont);
  textSize(14);

  // ---------------- Interface ----------------
  filterTypeSelect = createSelect();
  filterTypeSelect.position(20, 20);
  filterTypeSelect.option("Ideal");
  filterTypeSelect.option("Gaussiano");
  filterTypeSelect.option("Butterworth");
  filterTypeSelect.selected("Gaussiano");

  cutoffSlider = createSlider(5, 120, 40, 1);
  cutoffSlider.position(20, 52);
  cutoffLabel = createSpan("").position(160, 52);

  orderSlider = createSlider(1, 10, 2, 1);
  orderSlider.position(20, 82);
  orderLabel = createSpan("").position(160, 82);

  invertCheck = createCheckbox("Passa-alta (1 − H)", false);
  invertCheck.position(20, 112);

  wireframeCheck = createCheckbox("Wireframe", false);
  wireframeCheck.position(20, 137);

  for (let e of [cutoffLabel, orderLabel, invertCheck, wireframeCheck])
    e.style("font-family", "sans-serif").style("font-size", "14px");

  radial = createDiv("").position(290, 12);
  katex.render(
    "D(u,v) = \\sqrt{(u-\\tfrac{M}{2})^2 + (v-\\tfrac{N}{2})^2}",
    radial.elt
  );
  formula = createDiv("").position(290, 62);

  // ---------------- Painéis 2D ----------------
  topView = createGraphics(130, 150);
  topImg = createImage(128, 128);
  topView.position(10, 440);
  topView.show();

  profile = createGraphics(220, 150);
  profile.position(420, 440);
  profile.show();
}

// --------------------------------------------------------------------
// Resposta do filtro em função da distância D ao centro
// --------------------------------------------------------------------
function filterH(D, type, D0, n, inv) {
  let H;
  if (type === "Ideal") H = D <= D0 ? 1 : 0;
  else if (type === "Gaussiano") H = Math.exp(-(D * D) / (2 * D0 * D0));
  else H = 1 / (1 + Math.pow(D / D0, 2 * n));
  return inv ? 1 - H : H;
}

/* mapa de cores: azul escuro (0) → azul → verde-água → amarelo (1) */
function colormap(t) {
  const stops = [
    [0.0, 30, 40, 110],
    [0.35, 40, 110, 200],
    [0.7, 60, 190, 160],
    [1.0, 250, 230, 90],
  ];
  for (let s = 1; s < stops.length; s++) {
    if (t <= stops[s][0]) {
      const a = stops[s - 1], b = stops[s];
      const f = (t - a[0]) / (b[0] - a[0]);
      return [
        a[1] + f * (b[1] - a[1]),
        a[2] + f * (b[2] - a[2]),
        a[3] + f * (b[3] - a[3]),
      ];
    }
  }
  return stops[stops.length - 1].slice(1);
}

// --------------------------------------------------------------------
// Constrói a superfície 3D (só quando algum parâmetro muda)
// --------------------------------------------------------------------
function buildSurface(type, D0, n, inv) {
  if (surface) freeGeometry(surface);
  if (wire) freeGeometry(wire);

  const g = new p5.Geometry(1, 1);
  g.gid = "filtro-" + geomCount;
  const wg = new p5.Geometry(1, 1);
  wg.gid = "arame-" + geomCount++;

  const half = size / 2;
  const cell = size / res;

  for (let r = 0; r <= res; r++) {
    for (let q = 0; q <= res; q++) {
      const u = q * cell - half;
      const v = r * cell - half;
      const H = filterH(Math.hypot(u, v), type, D0, n, inv);
      const p = createVector(u, v, H * zScale);
      g.vertices.push(p);
      wg.vertices.push(p);
      const c = colormap(H);
      g.vertexColors.push(c[0] / 255, c[1] / 255, c[2] / 255, 1);
    }
  }

  const idx = (r, q) => r * (res + 1) + q;
  for (let r = 0; r < res; r++) {
    for (let q = 0; q < res; q++) {
      g.faces.push([idx(r, q), idx(r, q + 1), idx(r + 1, q + 1)]);
      g.faces.push([idx(r, q), idx(r + 1, q + 1), idx(r + 1, q)]);
    }
  }
  g.computeNormals();

  // arame: uma linha a cada 4 vértices, nas duas direções
  const passo = 4;
  for (let r = 0; r <= res; r += passo)
    for (let q = 0; q < res; q++) wg.edges.push([idx(r, q), idx(r, q + 1)]);
  for (let q = 0; q <= res; q += passo)
    for (let r = 0; r < res; r++) wg.edges.push([idx(r, q), idx(r + 1, q)]);

  surface = g;
  wire = wg;
}

// --------------------------------------------------------------------
function draw() {
  background(240);

  const type = filterTypeSelect.value();
  const D0 = cutoffSlider.value();
  const n = orderSlider.value();
  const inv = invertCheck.checked();

  // ordem só faz sentido no Butterworth
  if (type === "Butterworth") {
    orderSlider.removeAttribute("disabled");
    orderLabel.style("color", "#000");
  } else {
    orderSlider.attribute("disabled", "");
    orderLabel.style("color", "#999");
  }

  cutoffLabel.html("D<sub>0</sub> (corte): " + D0);
  orderLabel.html("Ordem (n): " + n);

  // fórmula: só re-renderiza quando o filtro muda
  const fKey = type + inv;
  if (fKey !== formulaType) {
    formulaType = fKey;
    let tex;
    if (type === "Ideal")
      tex = "\\begin{cases} 1, & D(u,v) \\le D_0 \\\\ 0, & D(u,v) > D_0 \\end{cases}";
    else if (type === "Gaussiano") tex = "e^{-\\frac{D(u,v)^2}{2D_0^2}}";
    else tex = "\\frac{1}{1 + \\left(\\frac{D(u,v)}{D_0}\\right)^{2n}}";
    katex.render(
      inv ? "H_{PA}(u,v) = 1 - " + (type === "Ideal" ? tex : "\\left(" + tex + "\\right)")
          : "H(u,v) = " + tex,
      formula.elt
    );
  }

  // malha: só reconstrói quando um parâmetro muda
  const key = [type, D0, type === "Butterworth" ? n : 0, inv].join("|");
  if (key !== paramKey) {
    paramKey = key;
    buildSurface(type, D0, n, inv);
    drawTopView(type, D0, n, inv);
    drawProfile(type, D0, n, inv);
  }

  // ---------------- Cena 3D ----------------
  atualizaRotacao();

  translate(0, 40, 0);
  rotateX(elev);
  rotateZ(azim);
  scale(1.05);

  // superfície
  if (wireframeCheck.checked()) {
    push();
    stroke(40, 70, 140);
    strokeWeight(0.8);
    noFill();
    model(wire);
    pop();
  } else {
    push();
    noStroke();
    ambientLight(130);
    directionalLight(160, 160, 160, 0.3, 0.5, -1);
    model(surface);
    pop();
  }

  drawCutoffRing(type, D0, n, inv);
  drawAxes();
}

// círculo D(u,v) = D0 desenhado sobre a superfície, na altura H(D0)
function drawCutoffRing(type, D0, n, inv) {
  const z = filterH(D0, type, D0, n, inv) * zScale + 1;
  push();
  noFill();
  stroke(230, 90, 0);
  strokeWeight(2.5);
  beginShape();
  for (let a = 0; a <= TWO_PI + 0.01; a += TWO_PI / 90)
    vertex(D0 * cos(a), D0 * sin(a), z);
  endShape();
  drawLabel("D0", D0 * cos(PI / 4) + 12, D0 * sin(PI / 4) + 12, z + 6, [210, 70, 0]);
  pop();
}

// eixos a partir do centro do espectro (u = M/2, v = N/2)
function drawAxes() {
  const L = size / 2 + 25;
  strokeWeight(2);

  stroke(220, 0, 0);
  line(0, 0, 0, L, 0, 0);
  push();
  noStroke();
  fill(220, 0, 0);
  translate(L, 0, 0);
  rotateZ(-HALF_PI);
  cone(4, 10);
  pop();
  drawLabel("u", L + 14, 0, 0, [200, 0, 0]);

  stroke(0, 160, 0);
  line(0, 0, 0, 0, L, 0);
  push();
  noStroke();
  fill(0, 160, 0);
  translate(0, L, 0);
  cone(4, 10);
  pop();
  drawLabel("v", 0, L + 14, 0, [0, 140, 0]);

  const Lz = zScale + 30;
  stroke(0, 0, 220);
  line(0, 0, 0, 0, 0, Lz);
  push();
  noStroke();
  fill(0, 0, 220);
  translate(0, 0, Lz);
  rotateX(-HALF_PI);
  cone(4, 10);
  pop();
  drawLabel("H(u,v)", 28, 0, Lz + 4, [0, 0, 200]);

  noStroke();
}

// texto sempre de frente para a câmera
function drawLabel(txt, x, y, z, col) {
  push();
  translate(x, y, z);
  rotateZ(-azim);
  rotateX(-elev);
  noStroke();
  fill(...(col || [0, 0, 0]));
  textSize(14);
  textAlign(CENTER, CENTER);
  text(txt, 0, 0);
  pop();
}

// --------------------------------------------------------------------
// Painel: vista de cima de H(u,v) (como imagem)
// --------------------------------------------------------------------
function drawTopView(type, D0, n, inv) {
  const g = topView;
  const S = 128;
  g.background(255);

  // imagem S x S de H(u,v) (independe da densidade de pixels da tela)
  topImg.loadPixels();
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) * (size / S) - size / 2;
      const v = (y + 0.5) * (size / S) - size / 2;
      const H = filterH(Math.hypot(u, v), type, D0, n, inv);
      const c = colormap(H);
      const i = (y * S + x) * 4;
      topImg.pixels[i] = c[0];
      topImg.pixels[i + 1] = c[1];
      topImg.pixels[i + 2] = c[2];
      topImg.pixels[i + 3] = 255;
    }
  }
  topImg.updatePixels();
  g.image(topImg, 1, 21, S, S);

  // círculo D0 e moldura
  g.noFill();
  g.stroke(230, 90, 0);
  g.strokeWeight(1.5);
  g.circle(1 + S / 2, 21 + S / 2, (2 * D0 * S) / size);
  g.stroke(120);
  g.strokeWeight(1);
  g.rect(0.5, 20.5, S + 1, S + 1);

  g.noStroke();
  g.fill(0);
  g.textFont("sans-serif");
  g.textSize(12);
  g.textAlign(LEFT, TOP);
  g.text("Vista de cima: H(u,v)", 1, 3);
}

// --------------------------------------------------------------------
// Painel: perfil radial H(D)
// --------------------------------------------------------------------
function drawProfile(type, D0, n, inv) {
  const g = profile;
  const x0 = 30, x1 = g.width - 10;
  const y0 = 128, y1 = 28;   // H = 0 em y0, H = 1 em y1
  const Dmax = size / 2;
  const px = (D) => x0 + (D / Dmax) * (x1 - x0);
  const py = (H) => y0 + H * (y1 - y0);

  g.clear();
  g.background(255);
  g.stroke(120);
  g.strokeWeight(1);
  g.noFill();
  g.rect(0.5, 0.5, g.width - 1, g.height - 1);

  // eixos
  g.stroke(0);
  g.line(x0, y0, x1, y0);
  g.line(x0, y0, x0, y1 - 6);

  g.noStroke();
  g.fill(0);
  g.textFont("sans-serif");
  g.textSize(12);
  g.textAlign(LEFT, TOP);
  g.text("Perfil: H em função de D", 6, 4);
  g.textSize(10);
  g.textAlign(RIGHT, CENTER);
  g.text("1", x0 - 4, py(1));
  g.text("0", x0 - 4, py(0));
  g.textAlign(CENTER, TOP);
  g.text("D", x1 - 4, y0 + 4);

  // D0
  const HD0 = filterH(D0, type, D0, n, inv);
  g.stroke(230, 90, 0);
  g.strokeWeight(1);
  g.drawingContext.setLineDash([3, 3]);
  g.line(px(D0), y0, px(D0), y1);
  g.line(x0, py(HD0), px(D0), py(HD0));
  g.drawingContext.setLineDash([]);
  g.noStroke();
  g.fill(230, 90, 0);
  g.textAlign(CENTER, TOP);
  g.text("D₀", px(D0), y0 + 4);
  g.textAlign(LEFT, HD0 > 0.85 ? TOP : BOTTOM);
  g.text("H(D₀) = " + nf(HD0, 1, 2), px(D0) + 4, py(HD0) + (HD0 > 0.85 ? 3 : -2));

  // curva
  g.noFill();
  g.stroke(40, 110, 200);
  g.strokeWeight(2);
  g.beginShape();
  for (let D = 0; D <= Dmax; D += 0.5) g.vertex(px(D), py(filterH(D, type, D0, n, inv)));
  g.endShape();
}

// --------------------------------------------------------------------
// Interação com o mouse
// --------------------------------------------------------------------

// só inicia o arrasto sobre a cena (fora dos controles e dos painéis)
function sobreCena(x, y) {
  if (x < 0 || x > width || y < 0 || y > height) return false;
  if (x < 270 && y < 165) return false;             // controles
  if (y > 435 && (x < 145 || x > 415)) return false; // painéis 2D
  return true;
}

function mousePressed() {
  arrastando = sobreCena(mouseX, mouseY);
  if (arrastando) {
    velAzim = velElev = 0;
    ultX = mouseX;
    ultY = mouseY;
  }
}

function mouseReleased() {
  arrastando = false;
}

function touchStarted() {
  mousePressed();
}

function touchEnded() {
  mouseReleased();
}

function atualizaRotacao() {
  if (arrastando) {
    // arrastar para a direita gira a superfície para a direita;
    // arrastar para baixo inclina em direção à vista de cima
    // usa a posição guardada (e não pmouseX) para não "saltar" no início
    velAzim = -(mouseX - ultX) * 0.01;
    velElev = -(mouseY - ultY) * 0.01;
    ultX = mouseX;
    ultY = mouseY;
  } else {
    // inércia: o giro desacelera suavemente após soltar
    velAzim *= 0.9;
    velElev *= 0.9;
    if (abs(velAzim) < 1e-4) velAzim = 0;
    if (abs(velElev) < 1e-4) velElev = 0;
  }
  azim += velAzim;
  elev = constrain(elev + velElev, ELEV_MIN, ELEV_MAX);
}
