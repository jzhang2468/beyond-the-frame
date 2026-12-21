# Artwork recognition tests

[Open the Cleveland scanner](https://jzhang2468.github.io/beyond-the-frame/#scan) or browse the [scanner source and four-work catalogue](../../source/cma-scanner/).

## Cleveland Museum of Art

The browser prototype compares a captured or uploaded image with four Gallery 222 collection works. The checks passed 26 recognition cases, including 13 matches and 13 rejections, plus a guard that rejects a low-confidence result when only one candidate remains. Inputs include catalogue images, print and simulated gallery views, a separate photograph of Monet’s *The Red Kerchief*, visually similar works outside the catalogue, and a blank wall. The fixtures are scoped to this prototype’s catalogue.

The browser check covers an offline sample, upload of all four collection works, the separate gallery photograph, unsupported and invalid images, the scanner link and focus behavior, camera capture and cleanup, denied permission, and the mobile layout. The camera test uses a fixture video with Chrome’s simulated camera at a 390 × 844 viewport. [Desktop browser result](evidence/cleveland-desktop-match.png) · [Mobile browser result](evidence/cleveland-mobile-match.png)

Run the recognition check from the repository root with Node.js 22.18+ and Python 3 with Pillow available. Set `CMA_PYTHON` to use a different Python executable.

```sh
node research/scanning-tests/verify-recognition.mjs
```

Run the browser check from the repository root with Playwright and Chromium.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node research/scanning-tests/verify-browser.cjs
```

Set `PLAYWRIGHT_CHANNEL=chrome` to run the browser check with an installed Google Chrome instead. Both suites were rerun against this repository on December 22, 2026.

## Earlier MoMA prototype on a physical iPhone

The earlier MoMA prototype recognized Van Gogh’s *The Olive Trees* when an iPhone camera was pointed at the artwork image on MoMA’s website. The result showed the work’s metadata and a link to the museum record. [Camera input](../../presentation/assets/test-camera.webp) · [Recognition result](../../presentation/assets/test-result.webp) · [Presentation scene](https://jzhang2468.github.io/beyond-the-frame/presentation/#test)
