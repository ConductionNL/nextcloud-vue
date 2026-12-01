# Proposal: links-widget-badge-translatable

## Why
The `text-card` badge of CnLinksWidget (#2637) was not a translatable path. A host that stores widget texts per language (launchpad demo:load writes `{ nl, en }` for `sections[].links[].badge`) got the raw map rendered: kvk-demo compdiff showed the pill `{ "nl": "nieuw", "en": "new" }` on kvk/LpStart. The form also dropped `badge` on save.

## What changes
- `links` registry entry: `sections[].links[].badge` is translatable, so the page resolves it to the reader language like label and description.
- CnLinksWidgetForm edits the badge with the shared translatable field and keeps it on save (only when the link has one).
- nl string "Badge (optional)".
