# Tasks: registry-lazy-loader-descriptors

- [x] 1. `src/utils/lazyLoader.js` (marker, getters, materializer) and `lazyComponent.js` installs itself; `sideEffects` lists it.
- [x] 2. Built-in and leaf descriptors use `lazyLoader`; notes and tasks adapters in their own modules; `LIB_INTEGRATION_COMPONENTS` maps leaf-only ids; `useIntegrationRegistry` materialises stored markers; the parity script reads wrapped descriptors.
- [x] 3. Tests: `tests/utils/lazyLoader.spec.js` (registering every built-in and leaf evaluates no Vue; same wrapper per marker; pass-through), adapter tests load the adapter through the wrapper.
- [ ] 4. OpenRegister: `src/integrations/builtin/externalRegister.js` uses `lazyLoader` and `import('vue')` inside `mount`; bump the library; production build of the global compilation before/after; tick PERF-HANDOFF "OR every-page global script after #16557".
