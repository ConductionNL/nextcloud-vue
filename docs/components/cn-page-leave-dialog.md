# CnPageLeaveDialog

The question when someone leaves edit mode with unsaved changes (hydra change `shared-page-editor-kit`, board LpEdit):
Do not save, Keep editing or Save. [`CnPageEditor`](./cn-page-editor.md) asks it; an app with its own edit flow can
use it alone.

## Import

```js
import { CnPageLeaveDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPageLeaveDialog :open="leaving" :page-name="dashboard.name" :changes="3" @choose="onChoice" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the question is shown. |
| `pageName` | `string` | `''` | The page being edited, shown above the title. |
| `changes` | `number` | `0` | How many changes are not saved yet, named in the sentence. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `choose` | `'discard' \| 'keep' \| 'save'` | The answer. Closing the dialog is `keep`. |
