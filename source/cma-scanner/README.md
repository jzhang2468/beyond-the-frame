# Cleveland artwork scanner source

The [scanner demo](https://jzhang2468.github.io/beyond-the-frame/#scan) uses camera capture, an uploaded image, or a sample image to match four Cleveland Museum of Art works. Matching runs in the browser against the catalogue and precomputed descriptors in this folder.

- `scanner.html`, `scanner.css`, and `scanner.js` supply the dialog integrated into the [presentation](../../index.html).
- `collection-matcher.js` computes descriptors and returns a match only when the image meets its distance and confidence criteria.
- `catalogue.json`, `descriptors.bin`, and `artworks/` hold the index and reference JPEGs from [CMA Open Access](https://openaccess-api.clevelandart.org/).
- `build-index.mjs` regenerates those files with Node.js 22 or later and Python with Pillow.

[Scanning tests and evidence](../../research/scanning-tests/)
