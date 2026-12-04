# Blocks UI

**Beautiful blocks. Native web standards. Your code.**

Accessible, copy-and-own website blocks built with HTML, CSS, and JavaScript ES modules. No framework, no CMS, and no production build requirement for individual blocks.

[Documentation](https://gargadobe.github.io/blocks-ui/) | [Blocks](https://gargadobe.github.io/blocks-ui/blocks/) | [Getting started](https://gargadobe.github.io/blocks-ui/docs/getting-started/)

## Your first website

Follow the [Hello World tutorial](https://gargadobe.github.io/blocks-ui/docs/hello-world/) to create a site, edit a page, add an accordion and a second route, and publish on GitHub Pages. It includes a minimal `hello-world` CLI starter and a [working finished example](https://gargadobe.github.io/blocks-ui/examples/hello-world/).

## Complete sample website

[Offroute](https://gargadobe.github.io/blocks-ui/sample/) is a complete fictional travel publication built using the canonical library. Ten content pages include destination guides, search and landscape filters, a locally saved shortlist with text export, and light/dark/system themes. Source and build notes: [`sample/`](sample/).

## Develop

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev
```

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

`npm run check` runs all four checks. The production docs use `/blocks-ui/`; `BASE_PATH=/ npm run build` builds for a root-domain host.

## Use a block

Copy HTML, CSS, and JavaScript from a block page or use the local source CLI:

```bash
node packages/cli/index.js create my-website --template saas
node packages/cli/index.js add accordion --registry ./dist/r --dry-run
```

The CLI is **not published to npm**. From another working directory, invoke the CLI using its absolute checkout path.

For manual installation, include `styles/tokens.css`, `styles/base.css`, and the block CSS, then call its default decorator on the authored HTML. Alternatively use `runtime/loader.js`:

```javascript
import { loadEager, loadLazy } from './runtime/loader.js';
await loadEager(document);
loadLazy(document);
```

The loader only discovers registered block names. Mark critical blocks `data-loading="eager"`. AEM projects should use their existing EDS loader instead.

## AEM CLI Studio integration

The local-content-Studio hackathon checkout of
[`gargadobe/helix-cli`](https://github.com/gargadobe/helix-cli) can reuse this
library through **Blocks → Blocks UI → Insert**. It uses the published registry
by default. To use your current local component source, run `npm run registry`
here, then start Studio from your AEM site directory:

```bash
AEM_BLOCKS_UI_PATH=/absolute/path/to/blocks-ui \
  node /absolute/path/to/helix-cli/index.js up --local --studio \
  --open '/.aem/cli/studio?path=/'
```

This installs copy-and-own snapshots of 13 content blocks, calls their original
decorators through the existing AEM loader, and isolates foundation CSS in shadow
roots. Existing same-name blocks are never overwritten. Header/footer remain AEM
fragments, and contact-form is excluded because Studio strips authored forms.
Installed code and samples can be reused offline; sample photos may need network.
The pending-license notice is preserved, not replaced with an Apache grant.
This integration is in the hackathon checkout, not the published AEM CLI release.

## Included

- 16 canonical blocks: header, footer, hero, cards, columns, accordion, tabs, carousel, CTA, pricing, testimonials, contact form, feature grid, gallery, logo cloud, breadcrumb.
- 8 primitives: button, badge, input, separator, card, checkbox, dialog, dropdown.
- Theme tokens, standalone runtime, shadcn-schema source registry, local CLI, HTML/Markdown site toolkit.
- Hello World, SaaS, portfolio, blog, and documentation starters.
- Static documentation, searchable reference, isolated source previews, theme exporter, and sandboxed HTML playground.

## Scope and compatibility

This is the initial source release, not every future feature in the [PRD](prd.txt). The supplied PRD ends mid-section 21.5. EDS row-and-column markup and the default decorator contract are preserved. The local AEM CLI adapter has been exercised with 13 blocks in Chromium, Firefox, and WebKit; published EDS deployments and Universal Editor support are not verified. Forms need your own backend. No backend auth, built-in visual website builder, or npm publication is included.

The registry reuses the [shadcn registry schema](https://ui.shadcn.com/docs/registry/registry-item-json). Its `meta` field carries native-web metadata; the small CLI avoids imposing React/Tailwind project assumptions.

Supports current Chrome, Edge, Firefox, and Safari. Native details, dialog, grid, ES modules, color-scheme, and reduced-motion behavior are used. Gallery and logo examples reference third-party image hosts and need network access.

## Deployment

GitHub Actions validates changes, builds static pages, and deploys `dist/` to GitHub Pages. Nested routes are real directory indexes. Registry files are under `r/`. The same static output can be hosted on other providers.

## License status

The PRD proposes Apache 2.0 **subject to approval**. This checkout does not grant a distribution license until that approval is recorded. Do not treat public source visibility as a license grant. Third-party dependencies retain their respective licenses. No upstream Adobe or shadcn implementation code is vendored.
