# Design: the full flow canvas

## Decisions

- **`full` builds on `canvas`.** `canvasLayout` is true for both, so the canvas page's floating inspector, run card and legend carry over; `fullLayout` adds the floating heading, the More menu, no palette and no panel toggle. One code path for the run view.
- **A step is placed by aim, not by position.** `stepTarget` says where the next step goes (`edge`, `after`, `canvas`, or none). The "+", the empty card and a drop all set it; the picker only chooses the type. `insertStep` makes the node and the wiring in one undo entry.
- **A split keeps the first half.** The exit, label and condition belong to the decision the source makes, so they stay on the line that leaves the source. On a join the new step takes the source's place, so the join still waits for all its paths.
- **Line ids are read, never written.** A drop on a line reads Vue Flow's `data-id` on the edge group (verified against @vue-flow/core 1.48.2: the group carries `data-id` = the edge id) and resolves it through `store.canvasEdges`.
- **The webhook key goes to its trigger.** On a full canvas there is no notice column, so issuing a key selects the trigger and its panel shows the address and the key once.
- **Export uses the export API.** `GET /api/flows/export?ids=<uuid>` returns the portable document; the board saves it as `<flow-name>.json`.

## Not in this change

Versions, Copy and Delete in the More menu need host handlers and follow with the OpenRegister page change. The OrFlowTriggerWebhook panel (address, key once, signature block, "Uitvoeren als") lives in OpenRegister.
