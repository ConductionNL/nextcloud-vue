# Tasks: visible-when-reads-shared-in-flight

- [x] 1. `inFlightRead` in `src/utils/visibleWhen.js`: one GET per url while it runs; forgotten when it settles, refused or not.
  - jest `tests/utils/visibleWhenInFlightShare.spec.js`.
- [ ] 2. Raise `@conduction/nextcloud-vue` in dossiq and count the case page's requests before and after (live).
