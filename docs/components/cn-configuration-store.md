# CnConfigurationStore

The person's own settings for OpenRegister's federated configuration store, as
one section of a user settings dialog. It renders its own
`NcAppSettingsSection`, so an app drops it into its `#user-settings` content:

```vue
<template>
	<CnNotificationPreferences />
	<CnConfigurationStore />
</template>

<script>
import { CnConfigurationStore, CnNotificationPreferences } from '@conduction/nextcloud-vue'
</script>
```

## What it shows

1. **GitHub credential.** Which of the person's GitHub credentials the store
   publishes and searches with. The list is the person's own credentials
   (`GET /api/credentials?scope=personal`) whose provider is GitHub, plus a
   "no credential" choice. The choice is stored as the user preference
   `federated-config-credential` (`PUT /api/preferences/federated-config-credential`),
   which OpenRegister's `FederatedConfigController` reads. The engine never takes
   a credential from a request, so publishing without a choice is refused there.
   A stored id that is no longer in the list is shown as "a credential that is
   no longer available", not silently as none.
2. **Signing key of this instance.** The public key every published bundle is
   signed with (`GET /api/federated-config/public-key`), with a copy button for
   another organisation's trust list. The button says Copied only when the
   clipboard accepted the key.
3. **Find shared configuration.** A select of the shareable types installed
   apps registered (`GET /api/federated-config/types`), and the GitHub
   repositories published under the chosen type's topic
   (`GET /api/federated-config/discover?topic=`), each a link to the
   repository. Browsing only: installing stays on the app's own surface,
   because a discovered repository does not say which file is the bundle.

Each part fails soft on its own: an error from one endpoint shows a short note
in that part and leaves the others working.

## Props

| Prop        | Type     | Default                   | Description |
| ----------- | -------- | ------------------------- | ----------- |
| `apiBase`   | `String` | `'/apps/openregister/api'` | Base path of the OpenRegister API, before `generateUrl`. |
| `sectionId` | `String` | `'configuration-store'`   | The `id` of the settings section, for the dialog's navigation. |

## Events

| Event               | Payload  | Description |
| ------------------- | -------- | ----------- |
| `credential-change` | `string` | Emitted after the store credential was saved; `''` for none. |

## Slots

None.
