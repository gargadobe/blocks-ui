# Architecture

The canonical implementations live in `blocks/` and `components/`. Documentation previews read these files at build time; generated `dist/` copies are not maintained independently.

## Block contract

An EDS-style block has a registered name, optional variant classes, authored rows, and columns. Its JavaScript exports `default function decorate(block)` (which may be async). It can return a cleanup function. The decorator should preserve meaningful content and support multiple instances. Primitives compose inside blocks, not as nested authorable blocks.

## Runtime

`runtime/loader.js` discovers only known names, deduplicates resources, and records initialized/loading/loaded/error states. `loadEager`, `loadLazy`, and `loadDelayed` respectively handle critical, near-viewport, and dynamically inserted content. `destroyBlock` invokes registered cleanup. Lazy and mutation observers return disconnect functions. Errors emit `block:error` and preserve authored content.

## Distribution

`registry/catalog.js` indexes metadata; `registry/build-registry.js` reads canonical source and emits shadcn-schema items with explicit paths, targets, source contents, and foundation dependencies. Custom metadata stays under `meta`. The local CLI validates target paths and resolves registry dependencies before writing. Registries are trusted executable-source boundaries, not safe arbitrary data.

## Websites

`packages/site/` builds file-based routes, metadata, layouts, fragments, and trusted Markdown into complete static documents. No client router or application server is needed in production. Templates reference canonical blocks, which are copied only during installation or generation.

## Documentation

`scripts/build.js` generates static documentation and isolated same-origin canonical previews. Source highlighting is build-time only. The search index is fetched on demand. The playground runs sanitized authored markup and canonical decorators inside an opaque-origin sandbox without top navigation or form submission permissions.

## Visual system

Semantic variables in `styles/tokens.css` control color, typography, radius, spacing, motion, and layers. Interactive corners use the shared radius; compact controls reduce it proportionally; badges are pill-shaped. Layers: navigation 10, transient notification 20, native dialogs in the browser top layer. The full page follows one system/light/dark choice; no section theme inversion.

## Verification boundaries

Automated checks cover source formatting, block semantics, tool paths, generated routes, key interactions, and representative axe accessibility checks. These are not a substitute for human screen-reader testing, field performance data, or live AEM integration testing.
