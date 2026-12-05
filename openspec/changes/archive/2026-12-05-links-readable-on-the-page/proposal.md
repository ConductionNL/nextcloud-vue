---
kind: code
depends_on: []
chain: []
---

# Proposal: links-readable-on-the-page

## Why

pipelinq's WCAG-EM audit of 30 November 2026 (pipelinq#4425) measured the links of `CnRelatedObjectsWidget` at
1.17:1 on a white page (#ededed on #ffffff). WCAG 2.1 criterion 1.4.3 Contrast (minimum) asks for 4.5:1. The links
take `--color-primary-element-text-dark`, which Nextcloud defines as text ON a primary fill, not text on the page
background. The settings section footer link uses the same token.

## What changes

The related-objects links (both looks) and the settings section footer link take
`--color-primary-element-light-text`, Nextcloud's readable primary-tinted text colour, with `--color-main-text` as
the fallback.
