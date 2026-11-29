# Tasks: ref-labels-batched-per-tick

- [x] 1. `createRefLabelResolver` in `src/composables/useRefLabels.js`: one read per store and object type per tick, the union of the ids and fields of the calls made in it.
  - jest `tests/composables/useRefLabels.spec.js`.
- [ ] 2. Count the requests of a dossiq case page live after the next raise (status label + colour: 2 -> 1).
