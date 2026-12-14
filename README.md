# shellfin.app

The website of [Shellfin](https://github.com/shellfin-app/shellfin), served by GitHub Pages at <https://shellfin.app>.

Plain HTML, CSS and a small JavaScript module, no build step: what is in this repository is what gets served.

## Releases and changelog

The download buttons and the changelog are filled in by the visitor's browser from the GitHub REST API
(`assets/js/releases.js`), so a new Shellfin release shows up on the site without changing or redeploying it.

- Download links resolve to the files of the latest stable release by name pattern (`_x64-setup.exe`,
  `_aarch64.dmg`, `_amd64.AppImage`, …). If the release workflow renames its files, update `ASSETS` in
  `releases.js`.
- The changelog shows the latest stable releases (`vX.Y.Z`, no pre-releases or drafts) with the notes GitHub
  renders for them.
- If the API cannot be reached (it allows 60 requests per hour per visitor IP), the links fall back to the
  "latest release" page on GitHub and the changelog links to GitHub Releases.

## Local preview

```sh
python3 -m http.server 5201
```

Then open <http://localhost:5201>. Paths are root-relative, so serve the repository root.

## Caching

GitHub Pages lets browsers cache files for 10 minutes. The pages therefore load CSS and JS with a content hash
(`site.css?v=…`), so a deploy never pairs new HTML with an old stylesheet. After changing anything in
`assets/css` or `assets/js`, run:

```sh
python3 tools/version-assets.py
```

The `Check` workflow fails on a push where this was forgotten.

## Screenshots

`tools/screenshots` takes the screenshots from the app's frontend running against its in-memory mock backend,
with an English interface:

```sh
# in the shellfin repository
npm run dev -- --port 5199 --strictPort
# here
cd tools/screenshots && npm install && npx playwright install chromium && npm run shoot
```

They are written to `assets/img/screenshots/` as WebP.

## Fonts

Inter and JetBrains Mono (latin subset) are served from `assets/fonts/` under the SIL Open Font License 1.1;
the license texts are next to them.
