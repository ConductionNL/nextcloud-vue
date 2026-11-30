# sharedSettingsRead

Shares one settings GET per URL while it is in flight. [`CnSettingsFieldsSection`](../components/cn-settings-fields-section.md) reads through it, so an admin page with several sections on the same target (`/apps/<app>/api/settings`) sends one request instead of one per section. An app's own admin root that reads the same target can join that read too.

Only the pending request is shared. A read that starts after the first one answered sends a new request, so nobody sees a value that is no longer stored.

## Import

```js
import { sharedSettingsRead } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function sharedSettingsRead(url: string, request: () => Promise<unknown>, options?: { fresh?: boolean }): Promise<unknown>
```

| Name | Type | Description |
|------|------|-------------|
| `url` | `string` | The URL as it is requested (already prefixed); the share key. |
| `request` | `() => Promise<unknown>` | Sends the GET. Only called when no read of `url` is in flight, or with `fresh`. |
| `options.fresh` | `boolean` | Send a new request even when one is in flight, for example a reload right after a save. Later readers join this one. |

It resolves with the response of the shared request, or rejects with its error for every caller that joined it. When it settles, the URL is forgotten.

## Usage

```js
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import { sharedSettingsRead } from '@conduction/nextcloud-vue'

const url = generateUrl('/apps/myapp/api/settings')
const { data } = await sharedSettingsRead(url, () => axios.get(url))
```


A page that already has the answers (from its initial state) can hand them over first with [`seedSettingsReads`](./seed-settings-reads.md).

`CnRegisterMapping` reads OpenRegister's register list and a mapped register's schemas through it as well, so those paths can be seeded too.
