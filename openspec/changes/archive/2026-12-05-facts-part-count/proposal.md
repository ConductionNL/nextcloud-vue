# Proposal: facts-part-count

## Why

Board DqTender's "Eigen verklaringen (UEA)" card reads "Ontvangen: 5 van 5 inschrijvers, ondertekend": two counts of
two lists in one row. A facts entry could count one list (`countFrom`), and only as the whole value of its row.

## What changes

A part of a row or line takes `countFrom: { register, schema, filter? }` (with `phrase`, `{n}` filled, as any part)
and shows that list's total in its place. Every list is counted once per card, with the entries' and the link's. A
line holding a count that is not read yet stays empty, so a half sentence ("van inschrijvers") never shows.

## Reach

Opt in per part. No schema change (the facts content is not schema-checked); docs in `cn-facts-widget.md`.
