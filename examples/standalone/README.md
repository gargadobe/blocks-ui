# Standalone blocks

Serve this repository root over HTTP and open `/examples/standalone/`. The page uses relative imports of the canonical runtime, styles, and blocks; no component source is duplicated here.

For a self-contained website, run the source CLI:

```sh
node /path/to/blocks-ui/packages/cli/index.js create my-site --template saas
cd my-site
npm install
npm run dev
npm run build
```

Node 22 or newer is required for tooling, not for production hosting. Deploy `dist/` to a static host. These commands use the source checkout, not a purported published npm package.
