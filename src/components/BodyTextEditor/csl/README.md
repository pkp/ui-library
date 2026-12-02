# CSL styles and locales

The citation styles the body-text editor offers (`styles/`) and the terms of each language that the styles use (`locales/`). The editor's citation processor, citeproc-js, comes with neither.

The files are unchanged copies from the Citation Style Language project:

- https://github.com/citation-style-language/styles
- https://github.com/citation-style-language/locales

They are licensed under the [Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/) license; each file names its authors.

The application copies both folders to `js/build` (see its `vite.config.js`), where the editor fetches the style and the locales in use (see `../citationStyleLoader.js`).

## Updating

Do not edit the files. `update.mjs` holds the release of each repository the files are taken from. To take a newer release, or after changing the list of styles in `../citationStyles.js`, set the versions there and run in `lib/ui-library`:

```
node src/components/BodyTextEditor/csl/update.mjs
```
