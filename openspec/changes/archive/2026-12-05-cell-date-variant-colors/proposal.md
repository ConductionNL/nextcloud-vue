# Proposal: cell-date-variant-colors

## Why
A date cell that matched a `variantWhen` rule is coloured in Nextcloud's text colour for that variant. A board that
draws, for example, its upcoming deadlines in a brand orange instead of Nextcloud's dark warning text has no way to say
so: `styleConfig.cssVars` passes only `--cn-*` names, so redefining `--color-text-warning` is not possible from a widget.

## What changes
`.cn-cell-renderer__date--{success,warning,error}` read `--cn-cell-date-<variant>-color` first and fall back to the
Nextcloud text colour they use today. Unset changes nothing.
