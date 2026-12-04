import { helloWorldGuide } from './hello-world.js';

export const guides = [
  ['introduction', 'Introduction', 'A simpler foundation for the web.', `
Blocks UI is an open collection of accessible components and content-driven website blocks. Built with HTML, CSS, and JavaScript. Designed to be copied into your project.

## The web is the platform
You do not need a component framework, a CMS, or a compilation pipeline to build a great website. Start with meaningful HTML. Add scoped styles and progressively enhance the interactions.

## Your code, your decisions
The registry distributes source files, not a closed runtime. Install only what you need, customize every line, and host the result anywhere that serves static files.

## One implementation
The documentation previews, standalone examples, and EDS integration all use the canonical files in \`blocks/\`. There is no separate demonstration implementation.

## What's included
16 website blocks, 8 UI primitives, light and dark tokens, a standalone runtime, static JSON registry, local CLI, and a multi-page site toolkit. The current source release is 0.1.0.

## Project status
This is the initial source release. The CLI runs from a repository checkout; no npm package is published. Blocks preserve EDS markup conventions, but a live AEM deployment has not been verified. The PRD proposes Apache 2.0 subject to approval; a distribution license has not yet been granted.
`],
  ['getting-started', 'Getting started', 'From an empty folder to your first block.', `
New to Blocks UI? Follow the [Hello World tutorial](../hello-world/) for a complete walkthrough, including a working example and GitHub Pages publishing.

## Clone the source
\`\`\`bash
git clone https://github.com/gargadobe/blocks-ui.git
cd blocks-ui
npm ci
\`\`\`

## Create a website
Use the source CLI from your checkout. The command creates a minimal project with a shared layout, fragments, and canonical blocks.
\`\`\`bash
node packages/cli/index.js create my-website --template hello-world
cd my-website
npm install
npm run dev
\`\`\`

## Or start with plain HTML
Copy a block's HTML, CSS, and JavaScript from its documentation page. Include the shared token and base styles, then import the block directly.
\`\`\`html
<link rel="stylesheet" href="./styles/tokens.css">
<link rel="stylesheet" href="./styles/base.css">
<link rel="stylesheet" href="./blocks/accordion/accordion.css">
<div class="accordion">
  <div><div>Do I need a framework?</div><div>No. Just the web.</div></div>
</div>
<script type="module">
  import decorate from './blocks/accordion/accordion.js';
  document.querySelectorAll('.accordion').forEach(decorate);
</script>
\`\`\`

## Build and deploy
Run \`npm run build\` inside the generated website and deploy its \`dist/\` directory. No Node.js server is needed in production.
`],
  helloWorldGuide,
  ['installation', 'Installation', 'Copy the source. Own the result.', `
## Manual installation
Open any block page, switch to Code, and copy its HTML, CSS, and JavaScript. Copy \`styles/tokens.css\` and \`styles/base.css\` once per project. Import the block's decorate function or use the standalone loader.

## Source CLI
The CLI is available from a repository checkout, not from npm. Run the following in the Blocks UI checkout, then use an absolute path to the CLI when working in another project.
\`\`\`bash
node packages/cli/index.js init
node packages/cli/index.js add accordion --dry-run
node packages/cli/index.js add accordion
\`\`\`

## Custom registries
\`\`\`bash
node /path/to/blocks-ui/packages/cli/index.js add tabs --registry ./local-registry
node /path/to/blocks-ui/packages/cli/index.js add hero --registry https://gargadobe.github.io/blocks-ui/r
\`\`\`
Only use registries you trust. Installed JavaScript is executable source code. Review it before running. The CLI validates paths, resolves dependencies, detects cycles, and refuses to overwrite existing files unless explicitly requested with \`--force\`.

## No package manager
Manual installation needs no npm or build process. Serve the HTML using a local HTTP server so browser ES module imports work.
`],
  ['project-structure', 'Project structure', 'Small files. Predictable places.', `
## Repository
\`\`\`text
blocks/          Canonical website blocks
components/      Native UI primitives
runtime/         Optional standalone loader
styles/          Tokens and shared foundation
registry/        Catalog and registry generator
packages/cli/    Copy-and-own installation
packages/site/   Multi-page development toolkit
templates/       Complete website starters
docs/            Documentation content and assets
examples/        Standalone and EDS examples
tests/           Unit and browser checks
\`\`\`

## A block
Each block lives in a folder named after it. HTML is the authored example, CSS is scoped to the block class, and JavaScript exports a default decorate function. Metadata is indexed in \`registry/catalog.js\`.

## A website
Generated projects use \`pages/\`, \`layouts/\`, \`fragments/\`, and \`assets/\`. Source blocks stay editable in \`blocks/\`. The production output goes into \`dist/\`.
`],
  ['block-architecture', 'Block architecture', 'Content first. Behavior second.', `
## The HTML contract
EDS-compatible blocks use rows and columns. The first class identifies the registered block. Additional classes select supported variants.
\`\`\`html
<div class="accordion bordered">
  <div>
    <div>A question</div>
    <div>A meaningful answer, visible without JavaScript.</div>
  </div>
</div>
\`\`\`

## Progressive enhancement
Every block exports \`default function decorate(block)\`. The accordion moves existing content into native details and summary elements. Tabs add ARIA relationships, roving focus, and arrow-key support. No block imports the standalone runtime.

## Runtime lifecycle
\`\`\`javascript
import { configure, loadEager, loadLazy, loadDelayed } from './runtime/loader.js';
configure({ base: './' });
await loadEager(document);
const stopLazy = loadLazy(document);
const stopWatching = loadDelayed(document);
// For applications that remove the page:
// stopLazy?.(); stopWatching();
\`\`\`
Mark above-the-fold blocks with \`data-loading="eager"\`. The loader deduplicates modules and styles, tracks \`data-block-status\`, and emits \`block:loaded\` or \`block:error\`. Authored content remains on errors. Only registered names are discovered.

## Cleanup
Decorators can return a cleanup function. The runtime exposes \`destroyBlock(block)\` to remove registered listeners. Call it before removing a dynamically mounted block.
`],
  ['creating-blocks', 'Creating blocks', 'Keep the contract. Make it yours.', `
## Start with content
Create \`blocks/my-block/my-block.html\` with useful authored content. Without JavaScript, the user should still get the information.

## Add a decorator
\`\`\`javascript
export default function decorate(block) {
  block.querySelectorAll('a').forEach((link) => {
    link.classList.add('button');
  });
}
\`\`\`

## Scope your styles
\`\`\`css
.my-block {
  padding: 2rem;
  color: var(--foreground);
  background: var(--muted);
  border-radius: var(--radius);
}
\`\`\`

## Register it
Add the name, title, description, category, variants, and folder to \`registry/catalog.js\`, and add the name to the standalone runtime configuration. Run the registry build to generate distributable JSON. Never edit generated registry source contents.

## Before contributing
Check multiple instances, malformed rows, repeat decoration, keyboard access, narrow viewports, dark mode, and reduced motion. Add focused tests and a clear authoring example.
`],
  ['building-websites', 'Building websites', 'Compose pages, not framework layers.', `
## Create a project
\`\`\`bash
node packages/cli/index.js create my-website --template saas
\`\`\`
Choose \`hello-world\`, \`saas\`, \`portfolio\`, \`blog\`, or \`documentation\`. Start with the [Hello World tutorial](../hello-world/) if this is your first website.

## Add a page
Inside the generated project, run the source CLI:
\`\`\`bash
node /path/to/blocks-ui/packages/cli/index.js page create products/enterprise
\`\`\`

## Author content
Pages support HTML or Markdown with front matter. Keep presentation in layouts, repeated content in fragments, and authored content in pages.

## Develop
\`npm run dev\` starts the local server with file watching and live reload. \`npm run build\` creates a deployable static directory.

## Build programmatically
\`\`\`javascript
import { buildSite } from './packages/site/index.js';
await buildSite({
  root: './my-site',
  outDir: './my-site/dist',
  base: '/my-site/',
  site: { url: 'https://example.com' }
});
\`\`\`
The build is a trusted-content boundary: only build source you control. User-supplied Markdown and HTML must be sanitized before being added to a website.
`],
  ['routing', 'Routing', 'Real pages. Normal browser navigation.', `
## File-based routes
The toolkit generates directory indexes for static hosting. \`pages/index.html\` becomes \`/\`, \`pages/about.html\` becomes \`/about/\`, and \`pages/products/item.html\` becomes \`/products/item/\`. Markdown follows the same convention.

## No client router
Links use standard browser navigation. Nested URLs work directly on GitHub Pages because each route has its own HTML document.

## Base paths
Set \`base\` in \`blocks.config.json\` for repository deployments. Use \`{{ base }}\` in layouts and fragments. Asset and navigation links must retain the configured prefix.

## Missing pages
The build emits \`404.html\`. GitHub Pages serves this document for unknown routes.
`],
  ['layouts', 'Layouts', 'One shell. Many pages.', `
## Shared structure
Layouts hold the document structure, shared styles, scripts, and content insertion point. A page chooses its layout in front matter.
\`\`\`html
---
title: About us
description: A little about our team.
layout: default
---
<h1>Small team. Thoughtful work.</h1>
\`\`\`

## Content insertion
\`\`\`html
<main>{{ content }}</main>
\`\`\`
The builder substitutes page content and metadata. Use \`{{ title }}\`, \`{{ description }}\`, and \`{{ base }}\` for shared values.

## Custom layouts
Create another HTML file in \`layouts/\` and reference its basename in page front matter. Layout names are constrained to the layout directory.
`],
  ['fragments', 'Fragments', 'Change once. Update everywhere.', `
## Shared content
Put reusable navigation, footers, and announcements in \`fragments/\`. Include them from your layout.
\`\`\`html
{% include "nav.html" %}
<main>{{ content }}</main>
{% include "footer.html" %}
\`\`\`

## Build-time composition
Fragments are expanded into production HTML. There is no runtime fetch and no extra network request for shared navigation.

## Keep fragments focused
Use blocks for behavior and fragments for repeated content. Fragment paths remain inside the project fragment directory; recursive include cycles are rejected.
`],
  ['theming', 'Theming', 'A shared language, not a fixed look.', `
## Semantic tokens
Every block consumes CSS custom properties. Override them in your project to change the whole library.
\`\`\`css
:root {
  --background: #fdfdfc;
  --foreground: #20201e;
  --primary: #36513b;
  --primary-foreground: #fdfdfc;
  --radius: 0.6rem;
  --font-sans: "Helvetica Neue", sans-serif;
}
\`\`\`

## Light, dark, and system
The default follows \`prefers-color-scheme\`. Set \`data-theme="light"\` or \`data-theme="dark"\` on the root element for a manual override. Remove the attribute to follow the system again. The documentation persists your choice locally when storage is available.

## Make a theme
Open the Themes page to change the accent, corner radius, and spacing. Export the CSS tokens and add the file after the foundation styles.

## Accessibility
Recheck text and control contrast after changing colors. Semantic token names do not guarantee accessible combinations.
`],
  ['registry', 'Registry', 'Source code with a machine-readable map.', `
## Static endpoints
The website publishes \`r/registry.json\` and individual item files such as \`r/accordion.json\`. These are static files generated from canonical source, not a server API.

## Schema
Items use the shadcn registry schema: \`registry:block\`, \`registry:ui\`, \`registry:style\`, and \`registry:file\`. Additional Blocks UI information lives under \`meta\`, rather than introducing incompatible top-level types. Files include explicit installation targets and contents.

## Dependencies
Blocks depend on the \`foundation\` registry item for shared tokens and base styles. The generator rejects missing and circular registry dependencies.

## Generate
\`\`\`bash
npm run registry
\`\`\`
The normal documentation build generates the registry automatically. The source CLI supports plain HTML/CSS/JS targets without requiring a React/Tailwind-oriented project setup.

## Trust boundary
Registry code is executable. Inspect sources and use registries you trust. Installation path validation is not a substitute for source review.
`],
  ['cli', 'CLI', 'Copy-and-own, from your terminal.', `
## Source checkout only
The package is not published to npm. Use \`node packages/cli/index.js\` from the repository, or an absolute path from another working directory. Do not run \`npx blocks-ui\` expecting this project.

## Commands
\`\`\`bash
node packages/cli/index.js init
node packages/cli/index.js create my-site --template saas
node packages/cli/index.js add accordion
node packages/cli/index.js add hero --dry-run
node packages/cli/index.js add tabs --registry ./dist/r
node packages/cli/index.js page create about
\`\`\`

## Existing files
The CLI refuses overwrites by default. Review \`--dry-run\` before using \`--force\`. Dependency and path validation happens before file writes.

## AEM target
Use \`--target aem\` for an existing EDS project. Install canonical block files and let the existing AEM loader manage them. Do not start a second standalone loader.

## Why a small CLI?
The registry reuses shadcn's schema, but a plain web project should not need React, Tailwind, or component aliases. The local CLI handles native file targets and website scaffolding without those assumptions.
`],
  ['aem-integration', 'AEM integration', 'EDS conventions. No CMS requirement.', `
## Existing Edge Delivery Services projects
Copy the canonical block JavaScript and CSS into the corresponding \`blocks/<name>/\` folder. Include the shared design tokens. Keep using the project's existing EDS block loader.

## Authored rows and columns
Use the same HTML structure shown on each block page. The default \`decorate(block)\` export preserves the EDS contract. No block imports mandatory standalone helpers or AEM-specific dependencies.

## Document authoring
Create a table with the block name in the first row. Each following row represents an authored content row; columns map to nested cells. The accordion uses a question column and an answer column.

## Compatibility, honestly
Current levels: standalone verified and EDS markup compatible. This release has not been tested inside a deployed EDS boilerplate or live AEM environment. Universal Editor models and filters are not included.

## References
See the [official tutorial](https://www.aem.live/developer/tutorial), [block collection](https://www.aem.live/developer/block-collection), and [AEM boilerplate](https://github.com/adobe/aem-boilerplate). This implementation is original and does not vendor upstream AEM source.
`],
  ['deployment', 'Deployment', 'Static output. Anywhere you like.', `
## Build
\`\`\`bash
npm run build
\`\`\`
Deploy the contents of \`dist/\`. The generated site needs no Node.js runtime.

## GitHub Pages
The repository includes a GitHub Actions workflow that runs lint, tests, and a production build before deploying Pages. Set repository Pages source to GitHub Actions. The docs default base is \`/blocks-ui/\`.

## Other hosts
For a root-domain deployment, build the documentation with \`BASE_PATH=/ npm run build\`. Netlify, Cloudflare Pages, and any static file host can serve the result.

## Metadata
Production output includes page titles, descriptions, canonical URLs, Open Graph metadata, sitemap.xml, robots.txt, and a custom 404 document.

## Performance and support
The library targets current Chrome, Edge, Firefox, and Safari. Native details, dialog, grid, and ES modules are used without polyfills. Color scheme and reduced motion follow user preferences. External images in the gallery example require network access.
`],
];
