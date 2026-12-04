# seedSettingsReads

Hands over settings answers the page already has, so [`sharedSettingsRead`](./shared-settings-read.md) (and every [`CnSettingsFieldsSection`](../components/cn-settings-fields-section.md) reading through it) sends no GET for them at load.

An admin page whose PHP form already put the settings answers in its initial state can hand them over before it mounts, so the first load sends no GET for them:

```js
import { loadState } from '@nextcloud/initial-state'
import { seedSettingsReads } from '@conduction/nextcloud-vue'

// { '/apps/myapp/api/settings': { config: { ... } }, ... }: the bodies those GETs would answer.
seedSettingsReads(loadState('myapp', 'settingsReads', {}))
```

```ts
function seedSettingsReads(answers: Record<string, unknown>): void
```

Keys are app paths as a section names its `url`; they are prefixed like every section read. The first non-`fresh` read of a seeded URL resolves with `{ data: <body> }` without calling `request`, and every read that joins it while it is in flight gets the same answer. A seed is used once: a later read asks the server again, and a `fresh` read drops an unused seed, so a reload after a save never shows a boot answer. `undefined` and `null` values are ignored.
