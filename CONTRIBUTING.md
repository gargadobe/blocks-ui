# Contributing

Open an issue before a substantial feature. Keep source implementations in `blocks/` or `components/`; do not hand-edit `dist/`.

1. Install with `npm ci`.
2. Add semantic authored HTML, scoped token-based CSS, and a default decorate export for behavioral blocks.
3. Index metadata in `registry/catalog.js` and register new block names in the runtime.
4. Cover new behavior with focused tests. Check multiple instances, repeat decoration, malformed content, keyboard navigation, narrow layouts, light/dark themes, and reduced motion.
5. Run `npm run check` (install Chromium using `npx playwright install chromium` first).
6. Submit a pull request describing behavior, screenshots for visual changes, and compatibility limits.

Avoid runtime dependencies unless necessary. Never inject untrusted HTML, silently overwrite user source, or claim AEM verification without evidence.

Licensing approval is pending. Do not submit third-party code or assume your contribution can be redistributed until the project records its license and contribution terms.
