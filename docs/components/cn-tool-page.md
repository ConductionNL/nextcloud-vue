# CnToolPage

A page without a record. It draws the shared header, breadcrumb and header actions, and mounts one registered component under them. It is the manifest page type `tool`. Use it for an editor or a tool that used to own its own header: a canvas, a lesson player, an import wizard.

The component fills the content area. Set `bleed` and it may use all of it while the app navigation stays.

## From the manifest

```json
{
  "id": "player",
  "route": "/player/:id",
  "type": "tool",
  "title": "Lesson player",
  "config": {
    "component": "LessonPlayer",
    "bleed": true,
    "breadcrumb": [{ "label": "Lessons", "route": "lessons" }],
    "headerActions": [{ "id": "publish", "label": "Publish", "primary": true }]
  }
}
```

`component` is a name in the app's custom-component registry. The component receives `routeParams` and everything in `componentProps`.

## Unsaved changes

When the component emits `dirty` (`true` or `false`), the page asks before the user leaves: a dialog with Stay and Leave. The same check is provided to descendants as `cnLeaveGuard`, a function that resolves `true` when leaving is allowed.

## Props

| Prop | Description |
| --- | --- |
| `title` | The page heading. Run through your app's translate function. |
| `description` | One line under the heading. |
| `icon` | An MDI icon name drawn by the header. |
| `breadcrumb` | One crumb or a list of `{ label, route?, href? }`. |
| `component` | The registered component to mount: its registry name, or the component. |
| `componentProps` | Props passed on to the component. |
| `headerActions` | Header buttons as `{ id, label, primary? }`. A click emits `action` with the id. |
| `bleed` | Lets the component use the whole content area. |
| `routeParams` | The route params, forwarded to the component. |

The page emits `action` when a header action is clicked.
