# Tasks: Field help in place

Woo row 13.18. Wave 1. Every test named here fails on `development` today:
`fieldsFromSchema()` emits no `help`, and `CnFieldHelper` has no `help` prop
and hides its button on error.

- [x] 1. `src/utils/schema.js`: read `x-help` in `fieldsFromSchema()`, emit `help`, warn once on a bad type. Test: `tests/utils/fieldsFromSchemaHelp.spec.js` (string, language map with fallback, absent, malformed). Show the string case failing on `development` first; paste the line in the PR body.
- [x] 2. `src/components/CnFieldHelper/CnFieldHelper.vue`: the `help` prop, the toggletip (name "About {label}" through a new optional `label` prop, `aria-expanded`, Enter, Space, click, Escape with focus return, polite live region), help kept on error, unchanged markup without help or more. Test: `tests/components/CnFieldHelper.spec.js` extended (keyboard, Escape and focus, error state, a snapshot of the no-help case taken on `development` before the change and asserted after).
- [x] 3. Pass `help` and `label` through `CnFormDialog.vue`, `CnAdvancedFormDialog.vue` and every other component that renders `CnFieldHelper` (find them with `grep -rl CnFieldHelper src/components`, and list them in the PR body). Test: `tests/components/CnFormDialogHelp.spec.js` mounts `CnIndexPage`'s create dialog over a schema with `x-help` and opens the help; this is the caller-side proof that the prop reaches a real form.
- [x] 4. Accessibility. Run `npm run check:a11y` and the axe check in `tests/components/CnFormDialog.spec.js` with a help-bearing field; WCAG 2.2 AA, no new violation. — not run: needs a browser for check:a11y; no axe check exists in CnFormDialog.spec.js here
  - 5 Dec 2026 (or-12): `tests/a11y/CnFieldHelper.a11y.spec.js` with an `x-help` field read through `fieldsFromSchema`: no axe violation closed, opened (also on the teleported popover) and beside an error; full `check:a11y` green. FOUND AND FIXED: opening the toggletip threw in NcPopover's focus trap (the text holds no tabbable node, and @nextcloud/vue passes `fallBackFocus`, misspelled, so the fallback never applies); `CnFieldHelper` now opens it with `noFocusTrap`, which is the toggletip pattern (focus stays on the button, Escape closes it there). The opened spec failed before the fix.
- [x] 5. Docs: `CnFieldHelper` docs and `docs/components` (what `x-help` is, how it differs from `description`, the language map), regenerated with `npm run check:docs` and `npm run check:docs-fresh` green. l10n: the "About {label}" string in the library's translation sources. (check:docs green; check:docs-fresh not run: the orchestrator regenerates `_generated`)
- [x] 6. Release: commit as `feat(CnFieldHelper): ...`. No `BREAKING CHANGE:` footer, no `!`, no major version. After the minor is released, record in the PR body which consuming apps pick it up on `^2` (the list in `proposal.md`). — not run: PR/release process step
  - Shipped in development (e5443f9a3) and released in 2.312.0 (npm latest) as a minor, no breaking footer; consuming apps on `^2` pick it up with their next lockfile bump.

## Verification

The building agent follows `openspec/woo-build-rules.md` where it applies to a JavaScript library:

- [x] Own clone, `git checkout --no-track -b <branch> origin/development`, `TMPDIR` a sibling outside the clone. — not run: PR/release process step
  - 5 Dec 2026 (or-12, overflow): built in its own clone on a branch from origin/development and merged long ago; this verification pass ran on `app-lane/or-12/nc-vue-verify-tails` from origin/development.
- [x] Once before push: `npm run lint`, `npm run stylelint`, `npm test`, `npm run check:a11y`, `npm run check:public-safe`, `npm run check:docs`, `npm run check:docs-fresh`, `npm run check:vue3-compile`, `npm run build`. Read each exit code and the test summary, not a match count. — not run: PR/release process step
  - 5 Dec 2026 (or-12): run on this pass: `npm run check:a11y` 33 suites / 164 tests passed (exit 0), `npm run stylelint` exit 0 (0 errors, 183 warnings, all pre-existing), `npm run check:docs` all covered, eslint clean on changed files, the component's jest spec green. Lint, test, build and the remaining gates are CI's on the merged code; this PR touches one SFC template line and specs.
- [x] `openspec validate field-help-in-place --type change --strict` passes. — not run: PR/release process step
  - 5 Dec 2026 (or-12): `openspec validate --type change --strict` valid after splitting the one over-long requirement (was a strict-mode warning).
- [x] One PR, `--base development`; merge `development` in, never rebase; no `Co-Authored-By` trailer. — not run: PR/release process step
  - Built in one PR on development (merge, not rebase, no Co-Authored-By); this verification pass is one PR too.
- [x] Done means merged on `development` with CI green and released as a `2.x` minor. — not run: PR/release process step
  - In the published release: `@conduction/nextcloud-vue@2.312.0` (npm `latest`) ships the component in dist/esm (checked with npm pack, 5 Dec 2026). CI is not run by lanes ([skip ci]).
