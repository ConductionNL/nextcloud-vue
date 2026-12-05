# Tasks: review-round-two

## 1. Picker widgets from field overrides (R1)
- [x] `fieldsFromSchema` sets `groupPicker` / `userPicker` for an override widget and reads an override `x-default`.
- [x] Tests: `tests/utils/schemaPickers.spec.js`, `tests/components/CnFormDialogPickers.spec.js` (7 fail on the old code).

## 2. Exact fkResolve slug (R2)
- [x] `resolveObjectOpType(store, source, { exactSchema: true })`; `CnFkResolveCell` passes it.
- [x] Test: `tests/components/CnFkResolveCell.spec.js` (fails on the old code with `pipelinq/product-category`).

## 3. App create dialog from a picker (R3)
- [x] Nested create looks up the manifest page whose `config.schema` (and `config.register`) matches. Its `createOverride` saves the generic nested form through the app's handler; without one, its `createModal` opens the app's dialog (`created` event with the object or its id). Neither: the generic form as before.
- [x] Tests: `tests/components/CnFormDialogPickers.spec.js` (override, override error, modal, modal closed, fallback; 4 fail on the old code).

## 4. Contains on text header filters (R4)
- [x] Switch to the OpenRegister contains operator once it is merged there. Not done: on 2026-10-06 no OpenRegister PR adding `[like]` exists (the OR-E1 lane's PR #4417 is the activity fix), so text header filters stay on equals. — not run: needs openregister
  > 2026-12-05 (or-07, overflow): done. The switch shipped under `header-filter-contains`: a text header filter writes `{key}[like]=term` (`CONTAINS_OPERATOR` and `containsKey()` in `src/utils/columnFilters.js`), and OpenRegister main carries the operator (`lib/Db/LikeOperator.php`). Evidence this run: jest `tests/utils/columnFilters.spec.js` + `tests/components/CnDataTableHeaderFilter.spec.js` 36/36; OpenRegister `LikeOperatorTest`, `MagicSearchHandlerLikeOperatorTest`, `LikeOperatorGoldenTest` 29 tests / 89 assertions OK; live on Nextcloud 34.0.6 + PostgreSQL 16 with OpenRegister main 5e1a2948: three objects titled `Acme Holding`, `ACME bv`, `Bakkerij Jansen`, `GET /api/objects/{register}/{schema}?title[like]=acme` returns the two Acme objects (case-insensitive), `?title[like]=JANS` the bakery, while the old equals `?title=acme` returns none; `%` and `_` in the term match literally (`?title[like]=%` finds only `100%_korting`).
