#!/usr/bin/env python3
"""Gera a capa: capa.html (fontes embutidas), PDF de impressão e PNGs.
Uso:  python3 gerar.py                 # capa para gráfica (170 x 240 mm)
      python3 gerar.py kdp <páginas>   # capa para o Amazon KDP (6,69" x 9,61")
      python3 gerar.py kdp largura=14.213
                                       # capa com a largura total (pol) que o
                                       # KDP informa no pré-visualizador
Mesma estrutura das capas dos livros Programação Lógica com Prolog,
Algoritmos e Teoria de Linguagens e Compiladores: verso, lombada e frente lado
a lado; a frente tem um painel escuro com uma ilustração, aqui uma imagem em
tons de cinza, pixel a pixel, e o filtro da média aplicado a uma vizinhança.
A lombada é calculada para papel branco com miolo preto e branco; se a
gráfica ou o KDP pedirem outra largura, ajuste LOMBADA ou informe largura=...
"""
import base64, math, pathlib, subprocess, html, sys, tempfile, re

AQUI = pathlib.Path(__file__).resolve().parent
OUT = AQUI / "exportacao"
OUT.mkdir(exist_ok=True)

LARG, ALT = 170, 240  # mm, tamanho do livro (frente)
LOMBADA = 16          # mm, para a gráfica (280 p. em offset 75 g): confirme com ela

# ---------------- Fontes embutidas ----------------
FONTES = [
    ("EB Garamond", "normal", "/usr/share/fonts/woff/ebgaramond/EBGaramond12-Regular.woff", "woff"),
    ("EB Garamond", "italic", "/usr/share/fonts/woff/ebgaramond/EBGaramond12-Italic.woff", "woff"),
    ("EB Garamond SC", "normal", "/usr/share/fonts/woff/ebgaramond/EBGaramondSC12-Regular.woff", "woff"),
    ("DejaVu Sans Mono", "normal", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "truetype"),
]
css = []
for fam, estilo, arq, fmt in FONTES:
    b64 = base64.b64encode(pathlib.Path(arq).read_bytes()).decode()
    mime = "font/woff" if fmt == "woff" else "font/ttf"
    css.append(f'@font-face{{font-family:"{fam}";font-style:{estilo};font-weight:400;'
               f'src:url(data:{mime};base64,{b64}) format("{fmt}");}}')

# ---------------- Imagem e filtro ----------------
FUNDO, FUNDO2 = "#34244e", "#45325f"
CREME, OURO, CINZA = "#f3eee3", "#b8924a", "#ab9fc2"
ESCURO = (0x1c, 0x12, 0x2c)   # tom 0 da imagem
CLARO = (0xf3, 0xee, 0xe3)    # tom 255

svg = [f'<defs><marker id="seta" viewBox="0 0 6 6" refX="5.4" refY="3" markerWidth="5" '
       f'markerHeight="5" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="{CINZA}"/></marker></defs>']


def mono(x, y, t, cor=CREME, tam=3.6, anc="middle"):
    return (f'<text x="{x:.2f}" y="{y + tam * 0.36:.2f}" text-anchor="{anc}" font-family="DejaVu Sans Mono" '
            f'font-size="{tam}" fill="{cor}" xml:space="preserve">{html.escape(t)}</text>')


def rotulo(x, y, t, anc="middle", cor=OURO):
    return (f'<text x="{x:.2f}" y="{y:.2f}" text-anchor="{anc}" font-family="EB Garamond" font-style="italic" '
            f'font-size="4.2" fill="{cor}">{html.escape(t)}</text>')


def tom(v):
    """Cor de um pixel de valor v (0 a 255)."""
    t = v / 255
    return "#" + "".join(f"{round(a + (b - a) * t):02x}" for a, b in zip(ESCURO, CLARO))


def seta(pontos):
    d = " ".join(f"{'M' if i == 0 else 'L'}{x:.2f},{y:.2f}" for i, (x, y) in enumerate(pontos))
    return f'<path d="{d}" fill="none" stroke="{CINZA}" stroke-width=".35" marker-end="url(#seta)"/>'


# imagem 10 x 10: um disco claro, com borda suave, sobre fundo escuro
N, LADO, X0, Y0 = 10, 8.2, 14, 40
img = [[round(12 + 238 * math.exp(-((c - 4.6) ** 2 + (r - 4.4) ** 2) / 10)) for c in range(N)]
       for r in range(N)]
for r in range(N):
    for c in range(N):
        svg.append(f'<rect x="{X0 + c * LADO:.2f}" y="{Y0 + r * LADO:.2f}" width="{LADO:.2f}" '
                   f'height="{LADO:.2f}" fill="{tom(img[r][c])}" stroke="{FUNDO}" stroke-width=".3"/>')
# vizinhança 3 x 3 em destaque, com os valores dos pixels
JR, JC = 3, 7
for r in range(JR, JR + 3):
    for c in range(JC, JC + 3):
        v = img[r][c]
        svg.append(mono(X0 + (c + .5) * LADO, Y0 + (r + .5) * LADO, str(v),
                        FUNDO if v > 130 else CREME, 2.6))
svg.append(f'<rect x="{X0 + JC * LADO:.2f}" y="{Y0 + JR * LADO:.2f}" width="{3 * LADO:.2f}" '
           f'height="{3 * LADO:.2f}" fill="none" stroke="{OURO}" stroke-width=".7"/>')
# máscara do filtro da média
K, KX, KY = 10, 117, 51
yc = Y0 + (JR + 1.5) * LADO
svg.append(seta([(X0 + N * LADO + 1.5, yc), (KX - 1.5, yc)]))
svg.append(rotulo(KX + 1.5 * K, KY - 4, "filtro da média"))
for r in range(3):
    for c in range(3):
        svg.append(f'<rect x="{KX + c * K}" y="{KY + r * K}" width="{K}" height="{K}" fill="{FUNDO2}" '
                   f'stroke="{OURO}" stroke-width=".35"/>')
        svg.append(mono(KX + (c + .5) * K, KY + (r + .5) * K, "1"))
svg.append(mono(KX + 1.5 * K, KY + 3 * K + 5, "× 1/9", CINZA, 3.4))
# resultado: o novo valor do pixel central
media = round(sum(img[r][c] for r in range(JR, JR + 3) for c in range(JC, JC + 3)) / 9)
SY = KY + 3 * K + 15
svg.append(seta([(KX + 1.5 * K, KY + 3 * K + 8.5), (KX + 1.5 * K, SY - 1.5)]))
svg.append(f'<rect x="{KX + K}" y="{SY}" width="{K}" height="{K}" fill="{tom(media)}" '
           f'stroke="{OURO}" stroke-width=".7"/>')
svg.append(mono(KX + 1.5 * K, SY + K / 2, str(media), FUNDO if media > 130 else CREME, 3.2))
svg.append(rotulo(KX + 1.5 * K, SY + K + 6, "novo valor", cor=CINZA))

modelo = (AQUI / "capa-modelo.html").read_text()
pagina = (modelo.replace("/*FONTES*/", "\n".join(css))
                .replace("<!--ILUSTRACAO-->", "\n        ".join(svg)))

# ---------------- Capa para o Amazon KDP ----------------
if len(sys.argv) > 1 and sys.argv[1] == "kdp":
    largura_kdp = None
    args = sys.argv[2:]
    for a in list(args):
        if a.startswith("largura="):
            largura_kdp = float(a.split("=", 1)[1])
            args.remove(a)
    if not args and not largura_kdp:
        sys.exit("Informe o número de páginas: python3 gerar.py kdp <páginas>")
    paginas = int(args[0]) if args else 0
    POL = 25.4
    larg_mm, alt_mm = 6.69 * POL, 9.61 * POL     # tamanho do livro no KDP
    sangria_mm = 0.125 * POL
    lombada_mm = paginas * 0.002252 * POL        # papel branco, miolo preto e branco
    if largura_kdp:                              # largura total dada pelo KDP
        lombada_mm = (largura_kdp - 2 * 6.69 - 2 * 0.125) * POL
    # O desenho foi feito para LARG mm de largura: amplia tudo na mesma escala.
    k = larg_mm / LARG
    total_w = 2 * larg_mm + lombada_mm + 2 * sangria_mm
    total_h = alt_mm + 2 * sangria_mm
    extra = f"""
:root {{ --altura: {alt_mm / k:.3f}mm; --lombada: {lombada_mm / k:.3f}mm; --sangria: {sangria_mm / k:.3f}mm; }}
@page {{ size: {total_w:.3f}mm {total_h:.3f}mm; margin: 0; }}
.capa {{ transform: scale({k:.6f}); transform-origin: 0 0; }}
/* o KDP imprime o código de barras do ISBN no canto inferior direito do verso */
.verso .isbn {{ display: none; }}
"""
    pagina_kdp = re.sub(r"@page \{ size: [^;]*;", "@page {", pagina).replace("</style>", extra + "</style>")
    with tempfile.TemporaryDirectory() as tmp:
        arq = pathlib.Path(tmp) / "capa-kdp.html"
        arq.write_text(pagina_kdp)
        pdf = OUT / "kdp-capa-completa.pdf"
        subprocess.run(["google-chrome", "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                        f"--print-to-pdf={pdf}", arq.as_uri()], check=True, capture_output=True)
    # O Chrome arredonda o tamanho da página a 1/96"; o KDP confere a medida
    # exata, então a página é reescalada para o tamanho calculado.
    from pypdf import PdfReader, PdfWriter
    leitor = PdfReader(pdf)
    escritor = PdfWriter()
    for pg in leitor.pages:
        pg.scale_to(total_w / POL * 72, total_h / POL * 72)
        escritor.add_page(pg)
    with open(pdf, "wb") as f:
        escritor.write(f)
    print(f"{paginas} páginas, lombada {lombada_mm:.2f} mm; "
          f"capa {total_w / POL:.3f} x {total_h / POL:.3f} pol -> {pdf.name}")
    sys.exit()

(AQUI / "capa.html").write_text(pagina)

# ---------------- PDF de impressão (capa completa, com sangria) ----------------
pdf = OUT / "capa-completa-impressao.pdf"
subprocess.run(["google-chrome", "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                f"--print-to-pdf={pdf}", (AQUI / "capa.html").as_uri()],
               check=True, capture_output=True)

# ---------------- PNGs ----------------
DPI = 300
mm = lambda v: round(v / 25.4 * DPI)
# capa completa 300 dpi
subprocess.run(["pdftoppm", "-png", "-r", str(DPI), "-singlefile", str(pdf),
                str(OUT / "capa-completa-300dpi")], check=True)
# frente sem sangria (para e-book e divulgação): começa depois do verso e da lombada
x0 = 3 + LARG + LOMBADA
subprocess.run(["pdftoppm", "-png", "-r", str(DPI), "-singlefile",
                "-x", str(mm(x0)), "-y", str(mm(3)), "-W", str(mm(LARG)), "-H", str(mm(ALT)),
                str(pdf), str(OUT / "frente-300dpi")], check=True)
alt_ebook = round(1600 * ALT / LARG)
subprocess.run(["magick", str(OUT / "frente-300dpi.png"), "-resize", f"1600x{alt_ebook}!",
                "-quality", "92", str(OUT / f"ebook-capa-1600x{alt_ebook}.jpg")], check=True)
# capa.png do livro: capa do site (HTML) e do EPUB, em _quarto.yml
subprocess.run(["magick", str(OUT / "frente-300dpi.png"), "-resize", "1600x",
                str(AQUI.parent / "capa.png")], check=True)
print("ok")
