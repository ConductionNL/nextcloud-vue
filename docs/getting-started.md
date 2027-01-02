---
sidebar_position: 1
---

# Getting Started

`@conduction/nextcloud-vue` gives you a full schema-driven CRUD interface for your Nextcloud app in minutes — sortable tables, faceted filters, pagination, dialogs, settings pages, and a unified object store, all wired together from a single JSON schema.

![Full list page showing left navigation, data table with sortable columns, and right sidebar with search and filters](/img/screenshots/cn-index-page.png)

## Current Status & Scope

:::info OpenRegister-first development
This library is currently developed and tested primarily against **[OpenRegister](https://github.com/ConductionNL/openregister)** — an open-source Nextcloud app that provides a schema-driven object store with registers, schemas, and JSON-based objects.

**The goal is broader applicability.** The components are designed around standard JSON Schema and generic REST conventions, not OpenRegister internals. Future work will make the store layer configurable so apps can target any backend that follows the same schema/object model.

What this means today:
- The object store (`createObjectStore`) calls OpenRegister's API paths (`/apps/openregister/api/...`)
- Schema objects follow the OpenRegister schema format (title, description, properties, icon, required)
- Apps that use OpenRegister get the full feature set out of the box
- Apps targeting a different backend can still use all UI components directly — they just wire up their own data fetching
:::

## Prerequisites

- Nextcloud development environment (Docker recommended)
- Node.js 18+
- [OpenRegister](https://github.com/ConductionNL/openregister) app installed and enabled (for the full store integration)
- A Nextcloud app scaffold (see [Nextcloud App Development](https://docs.nextcloud.com/server/stable/developer_manual/app_development/index.html))

## Install the Library

```bash
npm install @conduction/nextcloud-vue
```

### Peer dependencies you must install

Five packages are deliberately **not** bundled into the library. Each of them
must be a single copy in your app, so the library imports them by bare
specifier and your bundler resolves them from your own `node_modules`:

| package | range | npm installs it for you? |
|---|---|---|
| `@vueuse/core` | `^11.0.0 \|\| ^14.0.0` | yes — required peer |
| `gridstack` | `^12.0.0 \|\| ^13.0.0` | yes — required peer |
| `dexie` | `^4.0.8` | yes — required peer |
| `dompurify` | `^3.0.0` | **no — optional peer** |
| `marked` | `^12.0.0` | **no — optional peer** |

The three required peers are installed automatically by npm 7 and later. **The
two optional ones are not**: npm installs nothing for an optional peer, so if
your app renders markdown or sanitises HTML, add them yourself:

```bash
npm install dompurify marked
```

Leaving one out fails the build with an unresolved bare specifier
(`Can't resolve 'marked'`) pointing into `node_modules/@conduction/nextcloud-vue`,
which gives no hint that the cause is a missing peer in your own manifest.

Stay inside the ranges above. They are not advisory: a version outside them is
a version the library has not been built against, and `marked` in particular
has had breaking changes across majors.

The Nextcloud packages the library shares with your app (`@nextcloud/l10n`, `@nextcloud/auth`, `@nextcloud/router`) are peers too. `@nextcloud/l10n` is supported at `^2.0.0 || ^3.0.0 || ^4.0.0`. Version 4 is ESM only and drops `detectLocale`, the `loadTranslations` callback and the number-plus-placeholders form of `t()`; the library uses none of them.

#### Why these five and not others

They are all singletons — a database layer, a sanitizer, a composable store,
and a grid whose JS must agree with the CSS you import separately. Two copies
of one of these in a page is not a slightly larger bundle, it is a bug:

- `dexie` refuses to initialise twice. It claims a page-global
  (`globalThis[Symbol.for("Dexie")]`) and throws before your app mounts —
  `Two different versions of Dexie loaded in the same app: 4.4.5 and 4.4.4` —
  so the bundle loads and nothing renders. The library loads Dexie only when
  the offline database is first opened (`openDb()`), never at import time, so
  a page that does not use offline collection never evaluates it and cannot
  hit this. A page that does still needs every copy on it at one version.
- `dompurify` is the XSS sanitizer. A second copy means the one you patched is
  not necessarily the one sanitising.
- `@vueuse/core` composables stop sharing state across the copies: two
  `useLocalStorage` refs for one key, one `createGlobalState` per copy.
- `gridstack` JS from one version under CSS from another rendered every grid
  item at 0px width.

This is the same class of problem as the deduplication aliases in the webpack
section below, which is why both live here. If you alias the library to `src/`
for local development, these five must be resolvable from your app either way.

## Webpack Configuration

The library uses source aliasing for local development. Your `webpack.config.js` needs:

1. **Library alias** — resolve `@conduction/nextcloud-vue` to the source
2. **Deduplication aliases** — prevent dual-instance bugs (Vue, Pinia, @nextcloud/vue)
3. **VueLoaderPlugin replacement** — replace (not push) the plugin

```js
const { VueLoaderPlugin } = require('vue-loader')
const path = require('path')
const webpackConfig = require('@nextcloud/webpack-vue-config')

// 1. Library alias
webpackConfig.resolve.alias['@conduction/nextcloud-vue'] = path.resolve(
  __dirname, '../nextcloud-vue/src'
)

// 2. Deduplication — prevent dual Vue/Pinia/NcVue instances
webpackConfig.resolve.alias.vue = path.resolve(__dirname, 'node_modules/vue')
webpackConfig.resolve.alias.pinia = path.resolve(__dirname, 'node_modules/pinia')
webpackConfig.resolve.alias['@nextcloud/vue'] = path.resolve(
  __dirname, 'node_modules/@nextcloud/vue'
)

// 3. Replace VueLoaderPlugin (don't push — duplicates break templates)
webpackConfig.plugins = [new VueLoaderPlugin()]

module.exports = webpackConfig
```

:::warning Why deduplication matters
Without deduplication aliases, webpack resolves the library's own `node_modules/vue` and `node_modules/pinia` alongside your app's copies. This causes:
- **Dual Pinia** — `_s` errors because two Pinia instances don't share state
- **Dual Vue** — blank pages because reactivity breaks across instances
:::

Also ensure your `package.json` has `"sideEffects": true`:

```json
{
  "sideEffects": true
}
```

This prevents webpack from tree-shaking the library's CSS barrel imports.

## Register Icons

The library uses an extensible icon registry. Import `registerIcons` and register the MDI icons your schemas use:

```js
// main.js
import { registerIcons } from '@conduction/nextcloud-vue'
import '@conduction/nextcloud-vue/css/index.css'

import AccountGroupOutline from 'vue-material-design-icons/AccountGroupOutline.vue'
import FileDocumentOutline from 'vue-material-design-icons/FileDocumentOutline.vue'
import Cog from 'vue-material-design-icons/Cog.vue'

registerIcons({
  AccountGroupOutline,
  FileDocumentOutline,
  Cog,
})
```

Icons are resolved by PascalCase name. If a schema references `icon: "AccountGroupOutline"`, it renders the registered component. Unregistered icons fall back to `HelpCircleOutline`.

## Register Library Translations (required)

The library ships its own translation bundles (currently English + Dutch) and registers them under the `nextcloud-vue` namespace at runtime. Call `registerTranslations()` **once** during bootstrap in `main.js`, before mounting your root Vue instance:

```js
// main.js
import Vue from 'vue'
import { registerIcons, registerTranslations } from '@conduction/nextcloud-vue'
import '@conduction/nextcloud-vue/css/index.css'

registerIcons({ /* ...your icons */ })

// Pass your app id; mount once the strings are registered.
Promise.resolve(registerTranslations({ appId: 'myapp' })).then(() => {
	new Vue({ /* ...router, pinia, etc. */ }).$mount('#content')
})
```

`registerTranslations()` returns `null` when it registered the strings at once, and a promise while the reader's catalogue is still on its way. That happens for an app whose build did not merge the library's strings into its own `l10n/<lang>.js`: the library then fetches only the reader's language, as its own chunk, in place of shipping every catalogue in your bundle. `t()` is not reactive, so a page mounted before the promise settles keeps the English strings it drew. Wait for it as above. `mountCnApp()` already does.

To skip the fetch, merge the library's strings into your browser catalogue at build time: `scripts/library-l10n-entries.js` gives `libraryEntries(lang)` for your `scripts/build-l10n-js.js` to add to `l10n/<lang>.js` (never to the PHP `l10n/<lang>.json`). With the `appId` passed, `registerTranslations()` then reads them from the catalogue Nextcloud already loaded.

:::danger This is not optional
Without `registerTranslations()`, **every library-rendered string stays in English** — even when the user's Nextcloud language is Dutch. Labels like "Delete", "Cancel", "Items per page:", etc. will *not* pick up translations automatically, because Nextcloud's server-side l10n discovery only scans each app's own `l10n/` directory and cannot see an npm package's bundles.
:::

See [Internationalisation (i18n)](./integrations/i18n.md) for details on overriding individual strings via props, and how to contribute a new language to the library bundles.

## The library stylesheet on a shared page

Importing anything from `@conduction/nextcloud-vue` also installs the library stylesheet. It is installed ONCE per page as `<style data-cn-library="<build time>">`, and when several apps' builds of the library meet on one page (the Nextcloud dashboard and launchpad load every app's widgets; some apps load a script on every page), the newest build's stylesheet is the one that stays. Component styles are scoped by each component's path and source, so an older build of a changed component cannot restyle a newer one.

Keep the explicit `import '@conduction/nextcloud-vue/css/index.css'` above: webpack drops the entry's bare import of that installer (the file is not in the package's `sideEffects`), so in a webpack app this import is where the library's rules come from. It carries every rule except the board look's, which [`enableBoardLookStyle`](./utilities/enable-board-look-style.md) adds when a component uses the board look.

## Create the Object Store

Use `createObjectStore` with plugins for your data needs:

```js
// store/modules/object.js
import { createObjectStore } from '@conduction/nextcloud-vue'
import {
  filesPlugin,
  auditTrailsPlugin,
  relationsPlugin,
  registerMappingPlugin,
} from '@conduction/nextcloud-vue'

export const useObjectStore = createObjectStore('myapp-objects', {
  plugins: [filesPlugin, auditTrailsPlugin, relationsPlugin, registerMappingPlugin],
})
```

## Create a Settings Store

Fetch your app's settings and register object types:

```js
// store/modules/settings.js
import { defineStore } from 'pinia'

export const useSettingsStore = defineStore('myapp-settings', {
  state: () => ({
    settings: null,
    loading: false,
  }),
  actions: {
    async fetchSettings() {
      this.loading = true
      const response = await fetch('/apps/myapp/api/settings')
      this.settings = await response.json()
      this.loading = false
    },
  },
})
```

## Initialize Stores at Boot

```js
// store/store.js
import { useObjectStore } from './modules/object.js'
import { useSettingsStore } from './modules/settings.js'

export async function initializeStores() {
  const settingsStore = useSettingsStore()
  const objectStore = useObjectStore()

  await settingsStore.fetchSettings()

  // Register each entity type from settings (schemaId, registerId)
  for (const [type, config] of Object.entries(settingsStore.settings.objectTypes)) {
    objectStore.registerObjectType(type, config.schema, config.register)
  }
}
```

## Set Up Vue Router

```js
// router/index.js
import VueRouter from 'vue-router'
import Vue from 'vue'

Vue.use(VueRouter)

export default new VueRouter({
  mode: 'hash',
  routes: [
    { path: '/', name: 'Dashboard', component: () => import('../views/DashboardIndex.vue') },
    { path: '/contacts', name: 'ContactList', component: () => import('../views/ContactList.vue') },
    { path: '/contacts/:contactId', name: 'ContactDetail', component: () => import('../views/ContactDetail.vue'), props: true },
    // Add routes for each entity type...
  ],
})
```

## Build Your First List Page

```vue
<template>
  <CnIndexPage
    :title="schema?.title || 'Contacts'"
    :schema="schema"
    :objects="objectStore.getCollection('contact')"
    :pagination="objectStore.getPagination('contact')"
    :loading="objectStore.isLoading('contact')"
    @row-click="onRowClick"
    @create="onCreate"
    @delete="onDelete"
    @refresh="onRefresh"
    @page-changed="onPageChanged"
    @sort="onSort" />
</template>

<script>
import { CnIndexPage } from '@conduction/nextcloud-vue'
import { useObjectStore } from '../../store/modules/object.js'

export default {
  name: 'ContactList',
  components: { CnIndexPage },
  setup() {
    const objectStore = useObjectStore()
    return { objectStore }
  },
  computed: {
    schema() {
      return this.objectStore.getSchema('contact')
    },
  },
  mounted() {
    this.objectStore.fetchCollection('contact')
  },
  methods: {
    onRowClick(row) {
      this.$router.push({ name: 'ContactDetail', params: { contactId: row.id } })
    },
    onCreate(formData) {
      this.objectStore.saveObject('contact', formData)
    },
    onDelete(id) {
      this.objectStore.deleteObject('contact', id)
    },
    onRefresh() {
      this.objectStore.fetchCollection('contact')
    },
    onPageChanged(page) {
      this.objectStore.fetchCollection('contact', { _page: page })
    },
    onSort({ key, order }) {
      this.objectStore.fetchCollection('contact', { _sort: key, _order: order })
    },
  },
}
</script>
```

That's it — you have a working list page with sorting, pagination, faceted filtering, and CRUD dialogs, all driven by your OpenRegister schema.

## Design principles

The four ideas every `Cn*` component is built on:

- **Nextcloud-native** — components consume Nextcloud CSS variables (`var(--color-primary-element)`, `var(--color-border)`, etc.) and integrate with the Nextcloud shell without any custom theming. No `--cn-*` tokens, no hardcoded colors. See [Design tokens](/docs/design-tokens) for the full variable reference.
- **Slot-first** — every component exposes named slots. Dialogs in particular support three override levels: full replacement (`#form`), form-content override (`#form-fields`), and per-field override (`#field-{key}`).
- **Backwards compatible** — props, events, and slots are deprecated with a `console.warn` and at least one minor release before removal. Minor bumps never break existing consumers.
- **Schema-driven** — `columnsFromSchema`, `filtersFromSchema`, and `fieldsFromSchema` generate UI directly from JSON Schema so you describe your data model once and reuse it for tables, filters, and forms.

## Consumer apps

`@conduction/nextcloud-vue` is used in production by **OpenRegister**, **OpenCatalogi**, **Dossiq**, **Pipelinq**, and **Launchpad**. Changes to the library affect all of them — the [JSDoc completeness ratchet](https://github.com/ConductionNL/nextcloud-vue/blob/beta/CLAUDE.md#documenting-components-enforced) and the auto-generated component reference (see every `Cn*` page) are the safety nets that make per-app upgrades predictable.

## Next Steps

- [Layouts](/docs/layouts) — how the List, Detail, and Settings page layouts work
- [Component Reference](/docs/components) — browse all Cn* components
- [Design tokens](/docs/design-tokens) — Nextcloud CSS variables every component consumes
- [OpenRegister Integration](./integrations/openregister.md) — deep dive into the backend connection
- [Architecture Overview](./architecture/overview.md) — understand the three-layer design
