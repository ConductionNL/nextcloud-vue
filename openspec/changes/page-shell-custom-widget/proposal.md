# A page shell around one registered component

## Why

383 pages across 20 apps are `type: "custom"`. Most of them are an editor or a tool that draws its own header, tabs and cards because the shared detail page cannot host one registered component as a whole tab or a whole page. Story ConductionNL/nextcloud-vue#3771 closes that gap so those pages can become manifest configuration.

## What changes

- A tab of a `tabs` widget can name a registered component directly (`{ "widget": "<type>", "fill": true }`). It fills the panel's full width and height and receives the record, its id and the route params.
- A page can put its tabs in the path (`"tabRoutes": true`, `path` per tab), keeping `?_tab=` links working.
- A record-less page (`"type": "tool"`) draws the shared header, breadcrumbs and header actions above one registered component.
- `"bleed": true` lets a tool or tab use the whole content area while the app navigation stays.
- A registered component that emits `dirty` is guarded by the shared unsaved-changes prompt.

## Impact

- `CnTabsWidget`, `CnDetailPage`, the manifest schemas, `validateManifest`, `src/types/manifest.d.ts` and the component docs.
- Additive only: every new key has a default that keeps today's behaviour.
