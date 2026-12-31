# A runAs declaration can be taken over from the editor and the flow list

## Why
A schedule trigger runs as the account its `runAs` names, and OpenRegister keeps who declared that as `runAsDeclaredBy`. When the declarer loses their grant, the flow stops running. OpenRegister can now move a declaration to the caller with `POST /api/flows/redeclare` (ConductionNL/openregister#17243). An administrator should be able to do that from the screens, one flow or many, without the API. Story: ConductionNL/openregister#17199.

## What changes
- The step editor offers "Take over declaration" under the `runAs` picker when someone else declared it. On success it shows the new declarer, or no declarer when the caller is the runAs account. On refusal it shows the server's reason.
- The flow list lets you select flows and choose "Take over declaration" on the selection strip. A dialog then lists each flow as taken over or refused, with the reason. Copy and delete are not offered on that strip: a flow is not an OpenRegister object.
- `useFlowStore().redeclareRunAs(flowIds, caller)` makes the call. The open flow and the list rows follow each flow the server took over.

## Builds on
`openspec/changes/flow-runas-declarer` (the declarer line in the editor, nextcloud-vue#3688).
