# Tasks: manifest-failure-verdict-remembered

## 1. Verdict store

- [x] 1.1 `src/utils/manifestVerdict.js`: `rememberFailure`, `failedBefore`,
      `hasRememberedVerdict`, `forgetFailure`; `rememberPass` drops a
      remembered failure, `rememberFailure` drops a remembered pass.

## 2. useAppManifest

- [x] 2.1 A remembered failure of the same fingerprint reports its errors and
      keeps the bundled manifest without loading or running the validator.
- [x] 2.2 The validator chunk is not preloaded when any verdict is remembered.
- [x] 2.3 jest: `tests/composables/useAppManifestVerdictMemo.spec.js` (same
      failure validated once; changed delta validated again; pass replaces
      the failure; remembered verdict reported).

## 3. Docs

- [x] 3.1 `docs/utilities/composables/use-app-manifest.md`.
