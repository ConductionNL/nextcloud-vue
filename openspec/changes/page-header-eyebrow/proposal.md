# Proposal: page-header-eyebrow

## Why

The board conduction/Shell draws Dossiq's case list with a short line over the title, "Dossiq · Dienstverlening": the
app and the team the list belongs to. A detail page has such a line (its type eyebrow); a list page had no way to draw
one, so the title sat where the eyebrow should be and every row under it moved up.

## What changes

- CnPageHeader takes `eyebrow`: a short line over the `<h1>`, run through the host translate function. Empty draws
  nothing, so every header that does not set it is unchanged. It is not drawn in the visually-hidden mode.
- The line looks like the detail page's type eyebrow by default (12px, 600, uppercase, muted). A theme sets its own face
  through `--cn-page-header-eyebrow-font-family`, `-font-size`, `-font-weight`, `-letter-spacing`, `-text-transform`
  and `-color`.
- CnIndexPage takes `eyebrow` from manifest `config.eyebrow` (and from a scope's presentation, like `breadcrumb`).
- Manifest schema 2.220.0: `config.eyebrow` (string).
