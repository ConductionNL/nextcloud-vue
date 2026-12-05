# Proposal: header-widget-figures

## Summary

The greeting header widget (`CnHeaderWidget`) can carry figures: stat tiles at the right of the band, beside the greeting.

## Why

A role start page opens with a greeting band that holds the user's own numbers (cases on my name, deadlines this week, overdue, questions waiting) as small tiles beside the greeting. Today a page needs a full-width header plus a separate row of four stat widgets, which is a second row and a different look. Measured on the KvK registratie start page board (1 Dec 2026), but any role page uses the same band.

## What changes

- `content.figures`: a list of stat widget contents, rendered with `CnStatWidget` (stacked: value above caption) in a row at the right of the band, bottom-aligned, wrapping under the greeting when narrow.
- Tile look through CSS variables (`--cn-header-figure-*`), Nextcloud variables by default. No change without the key.
