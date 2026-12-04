# Multi-page example

This directory contains original page content, shared fragments, and configuration, not duplicate block implementations.

Build these pages directly from this checkout:

```sh
cd examples/multi-page
node ../../packages/site/index.js
```

Serve the repository root over HTTP, then open `/examples/multi-page/dist/`. The layout uses a document base and relative imports of the canonical repository assets so nested routes work without duplicating their implementations.

For a portable self-contained project, run `node /path/to/blocks-ui/packages/cli/index.js create my-site --template saas`. You can copy these example pages into its `pages/` directory. Keep the scaffold's own layout and asset configuration. Run `npm install`, then `npm run dev` or `npm run build`.

In the portable project, set `base` to a deployment path such as `/my-site/`, and `site.url` to your public HTTP(S) origin for absolute canonical and sitemap URLs.
