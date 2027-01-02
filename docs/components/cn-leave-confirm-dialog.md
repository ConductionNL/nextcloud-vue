# CnLeaveConfirmDialog

The shared unsaved-changes question: "You have unsaved changes. Leave without saving them?" with Stay and Leave buttons. `CnDetailPage` and `CnToolPage` mount it when a dirty tab or a dirty tool component is about to be left, so no page draws its own.

You rarely mount it yourself. A page that wants the same guard uses the `leaveGuard` mixin, which provides `cnLeaveGuard` to its descendants, and renders the dialog while `leaveConfirmOpen` is true:

```vue
<CnLeaveConfirmDialog v-if="leaveConfirmOpen" @answer="answerLeave" />
```

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `answer` | `boolean` | `true` when the user chose Leave, `false` for Stay or closing the dialog. |
