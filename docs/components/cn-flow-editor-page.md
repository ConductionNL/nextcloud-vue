# CnFlowEditorPage

The flow canvas — manifest page type `flow-detail`.

Mounts the shared [`CnFlowDetail`](cn-flow-detail.md) node/edge canvas over OpenRegister's one native flow store (ADR-065, ADR-098), scoped to the owning app. Pair it with a [`CnFlowsPage`](cn-flows-page.md) at `/flows`; this one takes `/flows/:id`.

## Manifest usage

```json
{
  "id": "FlowDetail",
  "route": "/flows/:id",
  "type": "flow-detail",
  "title": "Flow",
  "config": { "app": "dossiq" },
  "sidebarComponent": "FlowDetailSidebar"
}
```

Controls belong in Nextcloud's app sidebar so the canvas keeps the full width — declare `sidebarComponent`, or mount `CnFlowSidebar` yourself. Canvas and sidebar share `useFlowStore`, which is why neither needs props from the other.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `app` | `String` | `null` | The owning app id, stamped on a flow created here so the app-scoped list finds it again. Omit only on the fleet-wide surface. |
| `id` | `String` | `''` | The flow id to open. Defaults to the `id` route param, which is the normal case; pass it explicitly only when mounting outside a route. The literal `new` opens an unsaved flow. |
| `detailRoute` | `String` | `'/flows'` | Route path the editor lives under, used to swap the URL once a new flow gets its server-assigned id. |
| `run` | `String` | `''` | The run to show. Defaults to the `run` query parameter (`/flows/:id?run=:uuid`), which opens the run view. |
| `look` | `String` | `''` | `board` or `nextcloud`, overriding the app's look for this page (`config.look`). |
| `palette` | `String` | `'picker'` | Board look: `column` draws the step palette as a card left of the canvas, grouped by the app that provides each step (each group named by the app's display name from Nextcloud's navigation, its id when it has none, and the app that owns the flow first); `picker` keeps "Add a step" in the canvas toolbar (`config.palette`). |
| `paletteFootnote` | `String` | `''` | Board look: a line under the palette (`config.paletteFootnote`, translated). |
| `paletteGroups` | `Array` | `[]` | Board look: the palette as the page curates it, `[{ app?, label?, pill?, tone?, entries: [{ type, label?, short? }] }]`: only these groups and steps, in this order, under these labels (translated); a step the catalogue lacks is left out, and every other step stays behind "More steps". with `nodeLook: card` a step's pill reads the group's `pill` (else its label) and the step's `short`, in the group's `tone` (`config.paletteGroups`). |
| `nodeLook` | `String` | `'type'` | Board look: `card` draws each step as a 200px card with its name and the pill of the app that does it ("dossiq · persoon vragen"), "Start" on a start step, plain grey lines while editing; `type` keeps the type line over the name (`config.nodeLook`). |
| `saveAsVersion` | `Boolean` | `false` | Board look: a published flow stays editable on the page, and Save drafts it, writes the edits onto the draft and publishes them as the next version; runs already started keep their version. A retired flow stays locked (`config.saveAsVersion`). |
| `metaParts` | `Array` | `['trigger', 'steps', 'version']` | Board look: which of the trigger, the step count and the version the path names after the flow (`config.metaParts`); `saved` adds when the version was saved. |
| `metaNote` | `String` | `''` | Board look: a closing note after the path's meta, "changes apply to new cases" (`config.metaNote`, translated). |
| `flowDirection` | `String` | `'right'` | Board look: `down` lays the steps out top to bottom and opens them at their own size (`config.flowDirection`, DqFlow); `right` left to right, fitted. |
| `testSubject` | `Object` | `null` | Board look: `{ register, schema, labelField?, label? }` (`config.testSubject`). Draws a header button ("Testen met een zaak") that opens a picker on that register and schema and tries the saved flow with the picked record through OpenRegister's dry-run (`POST /api/flows/{id}/dry-run`): steps without side effects run, every other step says what it would do, and nothing is changed or sent. The per-step result (CnFlowDryRunResult) shows beside the canvas. `label` is translated; without it the button reads "Test with a record". |
| `testPayload` | `Boolean\|String` | `false` | Board look: test the flow on an example payload (`config.testPayload`): `true` opens an empty JSON field in the test dialog, text opens it with that example. The result shows as the test run card with Test again. Needs OpenRegister's dry-run with `payload`. |
| `notice` | `String` | `''` | Board look: an info notice under the path (`config.notice`, translated); `{name}` is the flow's name. |
| `pill` | `String` | `''` | Board look: the pill at the start of the path row, such as "Case type flow" (`config.pill`, translated). Empty shows Draft or Retired for a flow in that state. |
| `pillVariant` | `String` | `'default'` | Board look: the tone of `pill`, a CnStatusBadge variant such as `teal` (DqFlow; `config.pillVariant`). A Draft or Retired pill stays neutral. |
| `listLabel` | `String` | `''` | Board look: the list's name at the start of the path, such as "Settings / Flows" (`config.listLabel`, translated). Empty reads "Flows". |
| `breadcrumb` | `Array` | `[]` | Board look: the levels before the flow, each its own link (`config.breadcrumb`, `[{ label, href? }]`, labels translated): `[{ "label": "Settings", "href": "/index.php/settings/admin/dossiq" }, { "label": "Flows" }]` reads "Settings / Flows / the flow". A crumb without an href links to the flow list. Wins over `listLabel`. |
| `layout` | `String` | `'cards'` | Board look: `canvas` lays the page out as boards PqFlow and PqFlowRun draw it (see below); `full` lets the canvas fill the page (see "The full canvas" below); `cards` keeps the DqFlow grid (`config.layout`). |
| `toggleLabel` | `String` | `'state'` | Board look: `state` names the Active switch Active or Paused after the flow; `fixed` always names it Active and the switch shows the state (DqFlow, `config.toggleLabel`). |
| `edgeConditions` | `Boolean` | `false` | Write a line's condition on the line when it has no name of its own ("amount is more than 1000", "Otherwise" on the else), in both looks. The JSONLogic stays where the engine reads it, on the node's exit. Manifest key `config.edgeConditions`. |
| `listMode` | `Boolean` | `false` | Offer the list view beside the canvas, with the Canvas / List switch, in both looks: the trigger, then the steps in run order with the conditions of a branch as text ([`CnFlowStepList`](./cn-flow-step-list.md)). Same flow in the same store, so what changes in one view is there in the other. Manifest key `config.listMode`. |
| `noticeLevel` | `String` | `'info'` | Board look: the look of `notice`: `info`, `warning` or `error` (`config.noticeLevel`). |
| `adminSteps` | `Array` | `[]` | Board look: steps only an admin may change, by node id or step type (`config.adminSteps`). Anyone else reads them: no buttons in the list view, a note and disabled fields in the step panel. The screen's side only, the server decides what is saved. |
| `view` | `String` | `''` | The view on arrival when `listMode` is on: `canvas` or `list`. Defaults to the `view` query parameter (`/flows/{id}?view=list`). Manifest key `config.view`. |

## The board look

In the board look the page draws the flow as boards PqFlow, PqFlowRun and DqFlow do: a header with the flow's name, a pill, Active, Check, Run (for a flow with a manual start) and Save; a path line ("Flows / name · trigger · steps · version"); the canvas in a dotted card with a validity bar under it ("The flow is valid" after Check); and an inspector card on the right. With no step selected the inspector says to select one, with Show runs to open the flow's runs (Run opens them too, and selecting a step returns to it); with a step selected it names the step, lists its settings as the step's owner labels them in the catalogue's `configForm` (a select's option label, Yes or No for a switch), opens its editor, lists its recent log lines from the flow's last runs and offers Delete step and Done.

With `?run=` the same page is the run view: each step's outcome on the canvas with a legend, and in the inspector a run card (outcome, start, duration, what started it, steps run of total, Run again, Back to the flow) above two tabs, This step and Logs of the whole run. A step that wrote its own lines (`report.lines` in the run log) shows them; any other step reads as one line from its status, duration and error. Leave `sidebarComponent` off a board-look flow page: the inspector replaces the app sidebar.

With `layout: "canvas"` (PqFlow, PqFlowRun) the actions stand on a row under the title, Check and Run with their icons. The canvas fills the page on the page ground without a frame; the validity is a pill in the canvas toolbar ("Flow is valid", "Not checked yet") beside a side panel toggle. The inspector floats over the canvas on the right with a close button, and is drawn only while a step is selected, a test result or the runs are shown, or the toggle opened it. In a run the header carries the run's status pill and "1 step with a warning" when steps warned, the run card stands over the canvas, the toolbar and legend move to its foot, and the side panel holds the two log tabs. In every board flow page a run shows no Add a step, Arrange or Undo and none of the editor's lock or version notices.

The canvas layout also draws a More menu in the header (Show runs and Open the last run on the canvas in the editor; Play on the canvas and Back to the flow in a run, where buildiq and More stay beside the title), the newest run as the first pill on the path line ("Last run today 08:41 done"), and the canvas corner controls as outlined buttons. Add `saved` to `config.metaParts` for "version 1, saved yesterday". A selected step's inspector names its kind and type over its name ("Action · Send an e-mail"), has a Step name field, shows a setting's `description` from the catalogue's `configForm` under it (an on/off setting with a description as a grey card), lists the step's recent log lines open, and ends with a red Delete step and a primary Done. In a run the legend is one card at the canvas foot ("Outcome per step", the outcome pills, Taken route, Not taken, the zoom and the side panel toggle), the run card's buttons carry icons, and the This step tab heads the step with its outcome and timing, says when it failed while the run went on, and offers Edit this step and Play on the canvas.

## The route swap on first save

A newly created flow gets its id from the server. Without the swap the URL stays on `new`, and a reload lands back on an empty canvas having lost the flow that was just saved.

## The full canvas (`layout: "full"`)

Boards OrFlow, OrFlowAddStep, OrFlowDragStep, OrFlowRun and OrFlowTriggerWebhook. The canvas fills the content area and everything else floats over it:

- **Top left:** the breadcrumb, the title, the state badge, the Active switch next to the title, and one meta line.
- **Top right:** the Canvas / List switch (with `listMode`), Save, and a More menu with Check, Test, Versions (version and lifecycle in the inspector), Copy (opens the copy), Export as JSON (`GET /api/flows/export`), Share (the share panel in the inspector), Delete (after a confirmation, back to the list) and the runs.
- **Bottom right:** one cluster with undo, redo, arrange, zoom and fit; in a run, the outcome legend.
- **Bottom left:** the canvas messages as toasts. The page notice is a toast at the foot of the canvas.
- **Right:** the inspector, only while a step, a test result, the runs or the share panel are open. An issued webhook key is shown in its trigger's panel, and that trigger is selected when the key is issued. A step's settings keep their help lines behind an info toggle, and its recent log lines fold into a `<details>`.

There is no palette column. A step is added where it goes: the "+" on a line or after a step nothing follows yet, the empty-canvas card ("Begin with a trigger"), or by dragging a card out of the docked step picker onto a line, a "+" or an empty spot. The picker opens beside the canvas, says where the step will go, and places the clicked card there; Enter in its search places the first open match and Esc closes it. Every placement is one undoable change, and redo takes back an undo until the next edit.

In a run the summary is a compact strip under the heading and the run-step details float on the right.

```json
{ "id": "flowDetail", "type": "flow-detail", "config": { "look": "board", "layout": "full", "listMode": true } }
```
