# chart-bar-list-norm Specification

## Purpose

TBD - created by archiving change chart-bar-norm-fill-visible. Update Purpose after archive.

## Requirements

### Requirement: A bar past the norm is drawn in a visible tone colour
A bar list row past its norm SHALL fill its bar with the theme's ELEMENT tone colour (`--color-element-warning`, or
`--color-element-error` for the error tone), falling back to `--color-warning` / `--color-error` only where the element
colours are not defined, so the bar meets WCAG 1.4.11 non-text contrast against its track.

#### Scenario: over the norm on Nextcloud 34
- GIVEN a bar list with `barNorm: { value: 5 }` and a row of 6,5
- WHEN it renders on Nextcloud 34 with the default theme
- THEN that row's bar fill is `--color-element-warning`, not the pale #FFEEC5
