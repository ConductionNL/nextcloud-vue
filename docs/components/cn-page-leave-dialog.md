# CnPageLeaveDialog

The question when someone leaves edit mode with unsaved changes (hydra change `shared-page-editor-kit`, board LpEdit):
Do not save, Keep editing or Save. With `mode="cancel"` (the edit bar's Cancel) it asks Discard changes? with Discard
and Keep editing. [`CnPageEditor`](./cn-page-editor.md) asks it; an app with its own edit flow can
use it alone.

## Import

```js
import { CnPageLeaveDialog } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnPageLeaveDialog :open="leaving" :page-name="dashboard.name" :changes="3" @choose="onChoice" />
<CnPageLeaveDialog :open="cancelling" mode="cancel" :changes="3" :note="t('myapp', 'This cannot be undone.')" @choose="onChoice" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the question is shown. |
| `pageName` | `string` | `''` | The page being edited, shown above the title. |
| `changes` | `number` | `0` | How many changes are not saved yet, named in the sentence. |
| `mode` | `'leave' \| 'cancel'` | `'leave'` | `leave` asks Save changes? (Do not save, Keep editing, Save); `cancel` asks Discard changes? (Discard, Keep editing). |
| `note` | `string` | `''` | An optional second line under the sentence, in the host's words (for example what Discard undoes). |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `choose` | `'discard' \| 'keep' \| 'save'` | The answer. Closing the dialog is `keep`. |
