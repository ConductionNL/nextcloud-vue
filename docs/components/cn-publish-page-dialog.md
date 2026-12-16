# CnPublishPageDialog

The question before a page's draft goes live, in every Conduction widget builder (hydra change
`shared-page-editor-kit`, shared dialogs; from portaliq's page-public-on-purpose). A public page says that anyone can
read it without signing in, and where; an internal page says who sees the new version.

## Import

```js
import { CnPublishPageDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPublishPageDialog :open="asking" :page-name="page.title" public :address="pageUrl" @close="onPublishAnswer" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the question is shown. |
| `pageName` | `string` | `''` | The page, shown above the title. |
| `public` | `boolean` | `false` | Whether the published page is readable without signing in. |
| `address` | `string` | `''` | The address the page is served at; shown as a link. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `close` | `boolean` | `true` publishes, `false` (Cancel, Escape) leaves the page as it is. |
