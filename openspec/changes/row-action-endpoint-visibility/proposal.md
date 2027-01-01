# A row action is hidden on an endpoint's answer

## Why
A row action's `visibleWhen` is decided per row, and only when the row can decide it. An endpoint or source condition left the action shown on every row, so an action that depends on an app setting (field filling switched on, a model configured) was offered where it cannot work. filinq's Intake page needs Fill fields from document hidden when field filling is off (ConductionNL/filinq#3437).

## What changes
- `splitRowVisibleWhen` splits a row action's condition into the part each row decides and the part the page asks once.
- `CnIndexPage` asks the page part of each declared row action once on load and again on refresh, and hides the action on every row until the answer holds; a failed request hides it.
- Row actions without such a condition are unchanged and make no request.

## Impact
`src/utils/visibleWhen.js`, `src/components/CnIndexPage/CnIndexPage.vue`, `docs/components/cn-index-page.md`. Story: ConductionNL/nextcloud-vue#3952.
