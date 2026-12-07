# Nicholas Gwee — Product Design Portfolio

Product design leadership, platform strategy, and hands-on interface design across Agoda, GovTech, OCBC Bank, and Lucasfilm.

[Live portfolio](https://nicgpk.github.io/portfolio/) · [Download résumé](files/NicholasGwee_Resume.pdf) · [ATS-friendly résumé](files/ats-resume.html)

![Desktop preview of Nicholas Gwee’s portfolio](docs/portfolio-preview.jpg)

## Selected work & projects

- **[Partner Growth Programs](partner-growth-programs.html)** — Unified hub, four shared tenets, interactive comparison switcher, and seven lifecycle patterns for Agoda’s eight growth programs.
- **[Discounting 2.0](discounting.html)** — Transparent promotion stacking with an interactive net-rate simulator, nightly breakdown, and stacking guide.
- **[Developer Portal & Deployment](dev-portal.html)** — Task-based service creation and staged private-cloud deployment, with an interactive three-region topology and walkthrough.
- **[Flow Atlas](flow-atlas.html)** — Open-source (MIT) design and QA tool for recording, comparing, and sharing interactive app flows offline.

## Architecture

- **Zero-dependency static site:** Vanilla HTML, CSS, and ES modules with locally hosted fonts, icons, and vendored libraries. No build step is required to serve the checked-in site.
- **Motion & progressive enhancement:** Content remains readable without JavaScript; WebGL waves run in an `OffscreenCanvas` worker with static fallbacks, and all animations pause offscreen, on hidden tabs, or under `prefers-reduced-motion`.
- **Design tokens & bundles:** Shared tokens live in `css/design-tokens.css` (see [DESIGN.md](DESIGN.md) and [PRODUCT.md](PRODUCT.md)). `scripts/build-css-bundles.mjs` compiles source stylesheets into `css/bundle-*.css` and updates versioned asset URLs.

## Local development

Requires **Node.js 22+** (no packages to install).

```sh
npm run preview      # Serve locally at http://localhost:4184
npm run build:css    # Rebuild CSS bundles and refresh versioned asset URLs
npm test             # Verify bundles, design tokens, and unit tests
```

## Structure

```text
index.html                      Homepage, editorial plates, experience & film reel
partner-growth-programs.html    Partner Growth Programs case study
discounting.html                Discounting 2.0 case study
dev-portal.html                 Developer Portal & Deployment case study
flow-atlas.html                 Flow Atlas open-source project overview
resume.html                     Browser-friendly résumé
css/                            Source stylesheets, design tokens, and generated bundles
js/                             Interactive demos, motion, and wave worker modules
images/                         Editorial plates, product icons, and film posters
scripts/                        Preview server, CSS bundler, and token checker
tests/                          Dependency-free Node.js test suite
```

## Credits

- **Paper Shaders 0.0.81** (Apache-2.0) and **D3 Shape 3.2.0** are vendored under [js/vendor/](js/vendor/README.md).
- Fonts, icons, and film-poster artwork retain their respective licenses and copyright (details in `fonts/` and `images/film-posters/`).
