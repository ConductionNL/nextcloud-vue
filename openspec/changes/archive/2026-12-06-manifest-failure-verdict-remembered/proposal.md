# A failing manifest verdict is remembered like a passing one

## Why

`useAppManifest` remembers, per app, that a resolved manifest passed schema
validation (`cn-manifest-valid:<appId>`, a fingerprint of the manifest and of
the library build), so the next load of the same manifest neither loads the
validator chunk nor validates. A failure was never remembered.

An app whose manifest uses a field the installed library's schema does not
know yet fails on every load. dossiq did on 5 Dec 2026: its supervision plan
page uses the year filter's `ahead` and a description-line header link, which
the schema learned in #2887 after the last published release. Every dossiq page
then fetched and evaluated the 1.6 MB `cn-manifest-validator` chunk and spent
~55 ms validating the 720 KB manifest (CPU profile, reference stack), on the
critical path before the page settles, only to reach the same verdict.

Validation is a pure function of the resolved manifest and the library build,
and the fingerprint covers both, so the same fingerprint fails the same way.

## What changes

- A failure is remembered as `cn-manifest-invalid:<appId>` with the
  fingerprint and up to 50 error lines. The next load of the same manifest
  keeps the bundled manifest, sets `validationErrors` and warns, as before,
  without loading or running the validator.
- A remembered failure, like a remembered pass, keeps the validator chunk from
  loading before the fingerprint is known.
- A pass drops a remembered failure and a failure drops a remembered pass.
  Any change to the manifest, the delta, a substituted value or the library
  build is a fresh check.

Nothing changes for an app whose manifest passes.
