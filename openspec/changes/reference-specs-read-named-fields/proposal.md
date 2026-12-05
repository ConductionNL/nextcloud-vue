# Proposal: reference-specs-read-named-fields

## Why

dossiq Cases (perf lane, 4 Dec 2026, sandbox reference stack, admin, dossiq demo seed, unminified-build CPU profile):
`CnIndexPage` builds the whole field list of the page schema with `fieldsFromSchema` in `refLabelSpecs`,
`refLookSpecs` and `activeFilterRefSpecs`, only to read the `reference` of the few keys a column, pill or filter names.
On the dossiq case schema (236 properties) each build costs ~8.6 ms of main thread, twice per warm load (17.2 ms).

## What changes

The three look-ups build the fields of the keys they read only (`fieldsFromSchema`'s `include` whitelist, top-level keys,
read-only fields included as before). Their results are unchanged: a field is built from its own property alone, and a
dotted key never had a field in the full list either.
