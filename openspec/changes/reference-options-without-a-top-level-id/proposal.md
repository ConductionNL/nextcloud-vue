# Reference options for objects without a top-level id

## Why

A reference picker in `CnFormDialog` kept only the objects that carry `id` at the top level. A schema with no `id` property, such as a GEMMA element, returns its id only in `@self`, so every option was dropped and the picker read "No results" although the search answered with rows (stackiq#3432).

## What changes

`CnFormDialog` takes the id of a referenced object from `id`, else from `@self.id`, when it builds the options, caches a created object's label and resolves a stored reference's label. No prop, event or slot changes.
