# A register and schema picker page starts from the session's pick

## Why

Moving between register and schema picker pages through the menu loses the reader's choice: each `CnIndexSourcePage` starts empty unless its address names a pick (nextcloud-vue#3988, decided on ConductionNL/openregister#21763). An app page that is not a `CnIndexSourcePage`, such as OpenRegister's Data quality view, has no way to share the pick either.

## What changes

- `useSessionSourcePick.js` reads and writes `{ register, schema }` in `sessionStorage`, wrapped in try/catch, and is exported (`readSessionSourcePick`, `writeSessionSourcePick`, `useSessionSourcePick`).
- `CnIndexSourcePage` starts from the remembered pick when the address and the `register` / `schema` props name none, writes it into its address, and remembers every pick (picker changes and a pick named by the address).
- No manifest change: every `config.sourcePicker: true` page gets this.

## Impact

- `src/composables/useSessionSourcePick.js`, `src/composables/index.js`, `src/index.js`, `src/components/CnIndexSourcePage/CnIndexSourcePage.vue`, docs for the component and the helpers.
- Backwards compatible: without session storage, or without an earlier pick, the page behaves as before.
