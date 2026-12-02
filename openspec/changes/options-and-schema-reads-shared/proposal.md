---
kind: code
---

# Proposal: options-and-schema-reads-shared

## Summary

pipelinq's Sales dashboard sent three reads twice in one load: `objects/pipelinq/client?_limit=20` (two reference selects, each `fetchCollectionForOptions` from `created`), `schemas/ticket?register=pipelinq` (CnObjectListWidget's own axios read, and CnInteractionFormWidget's read through the store), and the app's `kcc-werkplek/state` (app code, not this library). The second copies finished at ~1.5 s in the boot burst on the sandbox reference stack.

- `fetchCollectionForOptions` now shares a read in flight with the same type config (base URL, register, schema, schema fallback) and the same params. Each caller gets its own copy of the rows. Nothing is kept once the read settles.
- `readSchemaShared(register, schema, read)` (exported from the store module) joins the store's shared schema reads. CnObjectListWidget reads its schema through it, so a list and a form on one page read a schema once. The list keeps its old contract: in-flight sharing only, and its read's own answer or rejection. The store sees null for a failed read, which is not kept.

## Scope

- `src/store/useObjectStore.js`: `readSchemaShared`, `fetchCollectionForOptions` sharing, `_readCollectionForOptions`.
- `src/components/CnObjectListWidget/CnObjectListWidget.vue`: `fetchSchema` through `readSchemaShared`.
- No schema change and no manifest change.
