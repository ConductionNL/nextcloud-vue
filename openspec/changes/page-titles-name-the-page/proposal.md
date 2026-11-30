---
kind: code
depends_on: []
chain: []
---

# Proposal: page-titles-name-the-page

## Why

pipelinq's WCAG-EM audit of 30 November 2026 (`platform-accessibility-statement`, pipelinq#4429) found that the
browser tab title is "Pipelinq - Nextcloud" on every page of the app. WCAG 2.1 criterion 2.4.2 Page titled (level A)
fails. A screen reader user who switches tabs or reads the history cannot tell the pages apart, and a detail page
does not name its record. Every app that renders its shell from a manifest has the same gap, because the manifest
renderer changes the page without changing the title.

## What changes

- `CnPageRenderer` puts the current page's translated `title` in front of the title Nextcloud rendered:
  "Residents and businesses - Pipelinq - Nextcloud".
- `CnDetailPage`, when it is the page the renderer shows, adds the record's display name in front of that:
  "Slagerij Van der Berg - Client - Pipelinq - Nextcloud".
- The environment prefix of `CnEnvironmentBanner` (`[DEV]`, `[TEST]`, `[ACC]`) stays in front of everything.
- Leaving the renderer restores the title it found.
