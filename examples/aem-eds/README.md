# AEM EDS integration

From your existing AEM project, run the source CLI by absolute path:

```sh
node /path/to/blocks-ui/packages/cli/index.js init --target aem
node /path/to/blocks-ui/packages/cli/index.js add accordion --target aem --registry /path/to/blocks-ui/dist/r
```

`init` copies canonical blocks, components, and shared styles. It does not install the standalone runtime. Existing files are protected; inspect changes before opting into `--force`.

Use the authored rows and cells in `index.html` in your existing EDS content workflow. Keep your project's normal `/scripts/scripts.js` loader and its standard block lifecycle. Import the shared tokens and base CSS from your project's stylesheet if needed.

The checked-in example deliberately includes no loader: viewed directly, it demonstrates the unenhanced content fallback. Do not run both an EDS loader and the standalone loader.
