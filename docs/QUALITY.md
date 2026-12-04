# Quality observations

Initial source release, measured locally on 4 December 2026.

## Automated coverage

`npm run check` runs ESLint, Stylelint, Node tests for the native blocks, runtime metadata, registry dependency validation, CLI installation safety, site generation, and development serving; then it builds the documentation and runs Chromium interaction and axe checks.

Representative accessibility pages are checked in both light and dark modes. Browser journeys cover keyboard search, filtering, preview/source controls, tabs, dialogs, mobile navigation, persisted preferences, theme export, sandboxed HTML editing, and complete generated starter sites.

## Lab performance

Lighthouse 13.7.0 against the static production build on localhost, Chromium 159 headless, default simulated mobile settings:

| Metric | Observation |
|---|---|
| Performance | 100 |
| Accessibility | 100 |
| Best practices | 100 |
| SEO | 100 |
| Largest Contentful Paint | 1.2 seconds |
| Cumulative Layout Shift | 0 |
| Total Blocking Time | 40 milliseconds |

These are a single local lab run, not field data or a guarantee. GitHub Pages network behavior, hardware, and browser versions affect results. INP at the 75th percentile requires real-user field data. Lighthouse reported cache/compression and request-chain opportunities on the minimal local test server; production hosting controls those headers.

## Boundaries

Human screen-reader testing, Firefox/Safari interactive verification, and live AEM integration testing remain outstanding. Automated accessibility checks do not prove full WCAG 2.2 AA conformance.
