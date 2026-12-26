# The flow editor shows who declared a trigger's runAs

## Why
A schedule trigger runs as the user its `runAs` names. OpenRegister records who declared that, as `runAsDeclaredBy`, when the flow is saved. The editor showed that value as a text field the author could edit, and the server ignores whatever the author types there. An administrator fixing a flow could not see who had declared the identity. Story: ConductionNL/openregister#17199.

## What changes
- Under the `runAs` picker, the step editor shows "Runs as {user}, declared by {declarer}" when the server recorded a declarer.
- `runAsDeclaredBy` is no longer offered as a field of its own.

## Not in this change
Taking the declaration over from the editor and the flow list. That needs OpenRegister's `POST /api/flows/redeclare` (ConductionNL/openregister#17243) and follows in its own change.
