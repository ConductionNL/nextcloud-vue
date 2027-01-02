# A board drop runs a declared call, and a board can follow a parent record

## Why

On a manifest board a drop writes the object field (or runs a named handler from the app's registry). Six pages in decidiq, opencatalogi, pipelinq, planninq and stackiq need the drop to call an endpoint or a transition instead, or need the columns to follow a parent record such as the chosen pipeline. They stay custom Vue pages until the board can do this from configuration.

## What changes

- A board view, or one of its column fields, may declare `onDrop: { type: "api-call", url, method?, payload? }`. A drop or a Move menu pick then sends that call in place of the PATCH. `@row.<field>`, `@column` and `@columnKey` resolve in the address and the body. A refused call puts the card back with the server's message. A named `moveHandler` still wins.
- A drop may open a form first; its answers go along with the call.
- A board's reference columns may be narrowed to a parent record picked in a `narrow` select (`narrowBy`), and a board may draw swimlanes by `swimlaneField`.
- A second drop cancels a drop form that is still open, and a payload token that resolves to nothing stops the call.
- The Move menu, which already offers every column without dragging, keeps doing so for these boards.

## Out of scope

- A third board component: `CnBoardView` and `CnObjectKanban` are extended.
- Converting the six pages; each has its own story.

Story: ConductionNL/nextcloud-vue#3774
