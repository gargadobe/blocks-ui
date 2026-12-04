# Offroute sample website

A complete fictional slow-travel publication built using Blocks UI, hosted at:

**https://gargadobe.github.io/blocks-ui/sample/**

## What works

- Ten complete content pages plus a custom 404: home, destination collection, four destination guides, journal, article, about, and saved shortlist.
- Search and landscape filters with shareable query parameters.
- Local saved destinations, cross-tab updates, and downloadable plain-text shortlist.
- Persistent light/dark/system preference, independent of the documentation website.
- Responsive navigation, keyboard tabs, native accordions, and no-JavaScript-readable content.

No bookings, account system, email collection, or live availability service is implied. GitHub Pages uses the repository-level 404 for unknown paths; the sample also includes its own 404 document.

## Use of Blocks UI

The site uses the **canonical** header, footer, hero, cards, columns, accordion, tabs, CTA, and feature-grid blocks through `runtime/loader.js`. Shared foundation CSS and block assets come from the parent website; this folder does not duplicate their implementations.

`pages/` holds authored HTML, `layouts/` the document shell, and `fragments/` shared navigation, destination cards, and CTA content. `styles/site.css` is the sample's theme and layout layer. `scripts/site.js` adds travel-specific filtering and saving.

`build.js` uses `packages/site/index.js` to generate the sample as part of the repository build. Run `npm run dev` or `npm run build` at repository root; the sample route follows the configured repository base path.

## Design and assets

Sans-serif type, forest-green accents, 8px control corners and 12px image corners. Both light and dark modes preserve the same page theme. Navigation uses the shared layering token; notifications use the shared toast token.

Landscape photographs are illustrative, **not verified destination images**. Original Unsplash sources and license information appear on the About page. Optimized WebP copies are served locally. Destination copy is general inspiration, not current travel or safety advice.
