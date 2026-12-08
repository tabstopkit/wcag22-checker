# WCAG 2.2 quick checker (bookmarklet)

A free, dependency-free bookmarklet that flags possible issues for four WCAG 2.2 success criteria that automated tools often miss:

| Criterion | What it flags |
|---|---|
| **2.5.8 Target size (minimum)**, AA | Interactive elements smaller than 24 × 24 CSS px, with an approximate check of the spacing and inline exceptions |
| **2.4.11 Focus not obscured (minimum)**, AA | Fixed and sticky elements (sticky headers, cookie banners), plus a "Tab-scan" that moves focus through the page and reports elements entirely covered when focused |
| **3.3.8 Accessible authentication (minimum)**, AA | Password fields with `autocomplete="off"` or paste blocking, and CAPTCHA iframes to check for an alternative |
| **2.5.7 Dragging movements**, AA | `draggable` elements, range inputs and common slider/sortable widgets to check for a single-pointer alternative |

Results open in an accessible panel (Shadow DOM dialog, keyboard operable, Escape closes, focus returns), with "Copy results" for your audit notes.

**These are automated hints, not a conformance result.** Every item needs a manual check against the full success criterion.

## Use it

- **Bookmarklet:** drag the button from https://tabstopkit.github.io/wcag-2-2-checker.html to your bookmarks bar, open any page and click it.
- **Console** (when a site's Content Security Policy blocks injected scripts, paste the file's contents instead):
  ```js
  var s=document.createElement('script');s.src='https://tabstopkit.github.io/tools/wcag22-checker.js';document.body.appendChild(s);
  ```
- **Self-host:** `wcag22-checker.js` is a single file with no dependencies.

## Privacy

The script makes no network requests, stores nothing and sends no data. It only reads the page it runs on.

## Limits

- Spacing and inline exceptions for 2.5.8 are approximations. Disabled controls are skipped.
- The Tab-scan follows document order (positive `tabindex` is ignored), samples nine points per element and only counts fixed or sticky elements as covering.
- Paste-blocking detection uses a synthetic paste event and can miss some implementations.
- Dragging detection by class name is a heuristic.
- It does not look inside iframes or closed shadow roots.

## Related free resources

- [WCAG 2.2 AA checklist (Markdown + CSV)](https://github.com/tabstopkit/wcag-2-2-checklist)
- [WCAG 2.1 vs 2.2: the 9 new criteria and what changes for audits](https://tabstopkit.github.io/wcag-2-1-vs-2-2-differences.html)
- [EN 301 549 V4.1.1: what changed for web accessibility audits](https://tabstopkit.github.io/en-301-549-v4-1-1.html)

Made by Tabstop Kit, accessibility audit templates: https://tabstopkit.github.io/

## License

MIT, see `LICENSE`.
