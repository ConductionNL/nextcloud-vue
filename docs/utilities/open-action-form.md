# openActionForm

Open the dialog of an `open-form` action from code, outside any page, and wait for what it saves. An app uses it to show its own create form on another app's page, such as Nextcloud Mail, without drawing a button there.

## Import

```js
import { openActionForm } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function openActionForm(
    action: object,
    options?: { setup?: (app: App) => void },
): Promise<object | null>
```

| Name | Type | Description |
|------|------|-------------|
| `action` | `object` | The `open-form` action, as a manifest declares it (`register`, `schema`, `formTitle`, `includeFields`, `fieldOverrides`, `props`, `createOverride`, `successMessage`, ...). |
| `options.setup` | `function` | Receives the Vue app before it mounts. Install pinia and provide what `CnAppRoot` provides on the app's own pages: `cnManifest`, `cnRegistry`, `cnTranslate`, `cnLook`. |

The dialog is the one [`CnActionButtons`](../components/cn-action-buttons.md) shows for the action, so the fields, seeds, overrides and the success toast behave as on the app's own pages. Its button bar is not shown.

The promise resolves with the created object, or with `null` when the dialog closes without saving or the form cannot open (its schema cannot be read). Everything it mounted is removed before it resolves.

## Usage

The Mail panel of OpenRegister calls an app's offered dialog with the mail's values; the app opens its own form with them:

```js
import { openActionForm } from '@conduction/nextcloud-vue'
import { translate as t } from '@nextcloud/l10n'
import manifest from '../manifest.json'
import pinia from '../pinia.js'
import registry from '../registry.js'

export function openNewTicket(context) {
	return openActionForm({
		id: 'new-ticket-from-mail',
		type: 'open-form',
		register: 'pipelinq',
		schema: 'ticket',
		formTitle: 'New ticket from this mail',
		props: { ...context.initialData, ticketType: 'request', channel: 'email' },
	}, {
		setup: (app) => {
			app.use(pinia)
			app.provide('cnManifest', manifest)
			app.provide('cnRegistry', registry)
			app.provide('cnTranslate', (key) => t('pipelinq', key))
			app.provide('cnLook', manifest.look || 'nextcloud')
		},
	})
}
```

Load this from a lazy chunk: a script on another app's page that imports the library barrel directly pulls in the app's shared library chunk, which that page does not load.
