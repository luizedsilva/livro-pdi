# Livro de Processamento de Imagens

Este repositório contém o material do **livro de Processamento de Imagens**, desenvolvido utilizando **Quarto Book**. O projeto combina texto, figuras vetoriais e exemplos interativos para apoiar o ensino e a compreensão dos conceitos fundamentais da área.

O livro é publicado automaticamente através do **GitHub Pages**.

## Tecnologias utilizadas

O projeto utiliza os seguintes recursos:

-   **Quarto Book** — estrutura e geração do livro em HTML e PDF.
-   **p5.js** — exemplos interativos e visualizações gráficas em JavaScript.
-   **GeoGebra** — gráficos matemáticos interativos incorporados ao conteúdo.
-   **Excalidraw** — criação de diagramas e figuras didáticas.

## Quarto Book

O livro é estruturado utilizando o sistema **Quarto Book**, que permite escrever capítulos em arquivos `.qmd` e gerar automaticamente diferentes formatos de saída, como:

-   HTML (para visualização online)
-   PDF (via LaTeX)

Para compilar o livro localmente:

``` bash
quarto render
```

## Exemplos interativos com p5.js

Alguns capítulos incluem exemplos interativos desenvolvidos com **p5.js**. Esses exemplos permitem explorar conceitos de processamento de imagens e matemática de forma visual e dinâmica.

Os códigos podem ser executados diretamente no navegador ou através do editor online do p5.js.

## Gráficos com GeoGebra

O projeto utiliza **GeoGebra** para incorporar gráficos interativos que auxiliam na visualização de funções e conceitos matemáticos importantes para o processamento de imagens.

Esses gráficos são incorporados diretamente nas páginas do livro.

## Criação de diagramas com Excalidraw

As figuras e diagramas utilizados no livro são produzidos com **Excalidraw**.

Neste projeto o Excalidraw é executado **localmente via Docker**, permitindo criar e editar diagramas de forma rápida.

### Construir a imagem Docker

``` bash
docker build -t excalidraw/excalidraw .
```

### Executar o Excalidraw

``` bash
docker run --rm -dit --name excalidraw -p 5000:80 excalidraw/excalidraw:latest
```

Após iniciar o container, o editor estará disponível em:

```         
http://localhost:5000
```

## Estrutura do projeto

Uma estrutura do projeto é:

```         
livro-pdi/
│
├── _quarto.yml
├── index.qmd
├── chapters/
├── imgs/
├── referencias.bib
└── .github/workflows/
```

## Slides das aulas

A pasta `slides/` tem os slides das 12 aulas da disciplina, um arquivo por aula (`aula01-introducao.qmd` …
`aula12-opencv.qmd`), feitos a partir dos capítulos do livro. É um projeto Quarto separado, no formato
[reveal.js](https://quarto.org/docs/presentations/revealjs/) (HTML), com as mesmas aplicações interativas
em p5.js do livro.

| Arquivo | Conteúdo |
| --- | --- |
| `slides/_quarto.yml` | Configuração: tamanho do slide (1280×720), tema, rodapé e o filtro `../simulacao.lua`. |
| `slides/index.qmd` | Página inicial, com a lista das aulas e os links para os capítulos. |
| `slides/slides.scss` | Tema: cores da capa, títulos, figuras e aplicações interativas. |
| `slides/imgs`, `slides/imgs-CC`, `slides/imgs-cap` | Links para `imgs`, `imgs-CC` e `chapters/imgs`: os slides usam as figuras do livro. |

A morfologia matemática (capítulo 7) ocupa duas aulas: a 7 (binária) e a 8 (tons de cinza). Por isso,
da aula 9 em diante, o número da aula é o do capítulo mais um.

Para gerar, rode os comandos **na pasta do livro**, não dentro de `slides/`:

```bash
quarto render slides                         # todas as aulas em slides/_site/
quarto render slides/aula02-amostragem.qmd   # só uma aula
quarto preview slides                        # com atualização automática
```

Na apresentação, `F` põe em tela cheia, `S` abre as notas do apresentador e `M` abre o menu com a lista
dos slides. As aplicações p5.js entram como no livro, com `::: {.simulacao url="..." height="460"}`; nos
slides, a altura não deve passar de 500. Os slides de seção usam `# Título {background-color="#34244e"}`.

No GitHub, o workflow gera os slides depois do livro e os copia para `_book/slides`; por isso eles
ficam em `…/livro-pdi/slides/`.

## Publicação

O livro é publicado automaticamente através do **GitHub Actions** e disponibilizado via **GitHub Pages**.

## Licença

Este livro está licenciado sob a [Creative Commons Atribuição-NãoComercial-CompartilhaIgual 4.0 Internacional (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br). O uso comercial por terceiros, incluindo a venda do livro, não é permitido sem autorização do autor. Veja o arquivo [LICENSE](LICENSE).