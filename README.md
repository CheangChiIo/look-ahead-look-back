# Look Ahead to Look Back

Project website for **Selective Context Acquisition from Human Videos for World-Action Models**.

[Open the project page](https://cheangchiio.github.io/look-ahead-look-back/)

## Editing the page

This is a static website. No build step or web framework is required.

- Edit `index.html` for authors, text, captions, links, and section content.
- Edit `styles.css` for layout, colors, and responsive styling. Page text and chart labels use Arial/Helvetica; body text and controls use relative font sizes.
- Edit `app.js` for video behavior, tabs, image enlargement, and data tables.
- Section entrances play once, with short transitions for tabs, controls, and figure enlargement. Motion follows the system's reduced-motion preference; content stays visible without animation.
- Replace a demo recording and its matching JPEG poster together in the site root. The method section shares the annotated banana demonstration with the task gallery.
- When result values change, update `results.json`, regenerate both desktop and mobile figures with `generate_results.py` (requires Matplotlib), and update the headline metrics, task badges, effect-size prose, and figure alt text in `index.html` together.

You can edit text files directly in GitHub's web editor. Commit changes to the `main` branch. GitHub Pages publishes from the repository root and updates the website automatically.

For local preview, run `python -m http.server 8765` in this directory and open `http://localhost:8765`.

## Media and results

The opening bottle comparison plays three muted videos at their recorded speeds. The shorter videos hold their final frames until all three restart together. The shared playback button pauses or resumes the comparison.

The Demos gallery groups click-to-play recordings by task and initial configuration. Each task shares one annotated 4:3 human demonstration across its configurations. A similar layout has one square robot recording. Changed configurations pair a baseline with our full model (*Ours*). *Baseline* refers to Zero-WAM or SimpleICL, both of which use a human demonstration video. Each MP4 uses a JPEG poster with the same filename stem.

Reported success rates and evaluation conditions are included alongside the figures and in `results.json`.

## Authors

Ziyao Zheng, Ziyu Gong, Qi Lu, Pengfei Ning, Haotian Xiong, Tianjun Shi, Jiawei Xu, Cheng-zhong Xu, and Li Li.

Ziyao Zheng and Ziyu Gong contributed equally.

University of Macau.
