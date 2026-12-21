# Beyond the Frame

**Jennifer Zhang · Capstone project**

Beyond the Frame is a museum companion designed around a visit to the Cleveland Museum of Art. It explores how visitors can choose what to see, find a work in the galleries, look closely at its details, and use discoveries from one visit to plan the next.

[Open the interactive Cleveland presentation](https://jzhang2468.github.io/beyond-the-frame/) · [Open the Figma prototype](https://www.figma.com/proto/w4woWw8sT2SQZU9wNToYKv/Beyond-the-Frame?page-id=0%3A1&node-id=5-33&starting-point-node-id=5%3A33) · [Project downloads](https://github.com/jzhang2468/beyond-the-frame/releases/tag/project-archive)

[![Beyond the Frame project cover featuring Monet’s Water Lilies (Agapanthus)](design/project-cover.png)](https://jzhang2468.github.io/beyond-the-frame/)

## Demos and test files

| Material | Try it | Files and evidence |
| --- | --- | --- |
| **Artwork scanning** | [Open the scanner](https://jzhang2468.github.io/beyond-the-frame/#scan) | [Scanning tests](research/scanning-tests/) · [Cleveland scanner source](source/cma-scanner/) |
| **LLM dialogue about Monet** | [Ask the guide in the presentation](https://jzhang2468.github.io/beyond-the-frame/#monet-guide) | [Test cases and evidence](research/llm-dialogue-tests/) · [Download the test ZIP](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-LLM-Dialogue-Test-Package.zip) |
| **Figma design** | [Editable Figma original](https://www.figma.com/design/w4woWw8sT2SQZU9wNToYKv/Beyond-the-Frame-%E2%80%94-Cleveland-Museum-of-Art-Companion?node-id=0-1) | [Download editable .fig](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-Cleveland.fig) · [Screen exports and prototype map](design/) |
| **Gallery 222 wayfinding** | [Preview the route](https://jzhang2468.github.io/beyond-the-frame/#wayfinding) | [Browse the web implementation](index.html) |

The Cleveland scanner processes images on-device and supports four paintings in its reference set. The guide offers source-note answers and labels model-backed answers when a model is available. The gallery route simulates movement to Gallery 222 using the museum’s real Level 2 floor plan. Voice planning, gallery AR, and Friends are prototype flows.

## Presentation and poster

- [Five-minute motion presentation](https://jzhang2468.github.io/beyond-the-frame/presentation/) · [Offline HTML](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-Offline-Presentation.html) · [20-second launch film](presentation/assets/beyond-the-frame-film.mp4)
- Review 2 [PDF](presentation/review-2.pdf) · [PowerPoint](presentation/review-2.pptx) · [Google Slides](https://docs.google.com/presentation/d/10vaH1tfpXsz5eLjNwpCzO1-jsTvoC49axEvwq483oq8/edit)
- Review 3 [PDF](presentation/review-3.pdf) · [PowerPoint](presentation/review-3.pptx) · [Google Slides](https://docs.google.com/presentation/d/16Bp8baldPUwGDa0g53cmy84tbPytwHwajruP8kXYK1E/edit)
- 24 × 36 inch poster [Preview](presentation/print-poster-preview.png) · [Print PDF](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-Print-Poster.pdf) · [Editable Illustrator layout](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-Poster-Illustrator.ai)

## Research and development

- [Art Institute of Chicago field observations](https://jzhang2468.github.io/beyond-the-frame/#field-observation) and [visitor research](https://jzhang2468.github.io/beyond-the-frame/#evidence) inform the design for repeat visits and family visits.
- [Museum visit storyboard](research/museum-visit-storyboard.png), [Friends storyboard](research/friends-storyboard.png), and [story architecture](research/story-architecture.png) show how the experience developed across the visit.
- [Proposed technical architecture](design/Beyond-the-Frame-Technical-Architecture.png) maps the artwork, AR, audio, and social systems for a future Unity implementation. [Editable SVG](design/Beyond-the-Frame-Technical-Architecture.svg)
- [Early MoMA prototype and small-scale tests](archive/) document the earlier design direction and experiments.
- [Next-semester plan](https://jzhang2468.github.io/beyond-the-frame/#step-27) covers close-looking activities for children and families, custom VR for selected works, on-site setup and comfort, and user testing.

## Run the website locally

Clone this repository and serve its root with a static HTTP server. Open [localhost:8000](http://localhost:8000/) for the Cleveland presentation or [localhost:8000/presentation/](http://localhost:8000/presentation/) for the motion presentation.

```sh
python3 -m http.server 8000
```

The root [HTML](index.html) and [page media](pages-media/) are the deployed website source. The [Monet viewer](viewer/) supplies the interactive artwork readings and guide. See the [LLM test instructions](research/llm-dialogue-tests/) to run its dialogue tests and local API preview.

## Sources

Artwork records and reference images use [Cleveland Museum of Art Open Access](https://openaccess-api.clevelandart.org/). The Monet readings cite the museum’s [collection entry](https://www.clevelandart.org/art/1960.81) and [conservation research](https://www.clevelandart.org/articles/agapanthus-exposed). The visitor research uses the [2025 COVES Aggregate Report](https://understandingvisitors.org/images/downloads/Reports/coves_aggregate_report_cy25.pdf). Additional credits appear beside the relevant views in the presentation and in the [artwork citation registry](viewer/artwork-sources.mjs).
