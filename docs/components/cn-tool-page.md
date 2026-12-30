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

See the generated reference below for every prop, event and slot.
