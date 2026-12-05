# Design
Two CSS variables in the existing `--cn-links-widget-tile-*` family, set on the label itself (not inherited) so a theme
that colours links with `!important` on the anchor does not reach it, as `--cn-links-widget-text-card-label-color` does.
