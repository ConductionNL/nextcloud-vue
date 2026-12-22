# useBulkJob

Follows one OpenRegister bulk action job from preview to outcome. A bulk act on a selection is one job on the server, never a loop of saves in the browser: the job is created as a preview that writes nothing and reports per row what would happen, and only a separate commit writes.

`CnIndexPage` uses it for its built-in **Change a field** and **Run a step** actions (`bulkEdit`, `bulkTransitions`), and `CnBulkJobOutcome` renders the envelope it returns. A page or widget can use it directly for its own bulk action.

## Signature

```js
import { useBulkJob } from '@conduction/nextcloud-vue'

const job = useBulkJob()
```

| Member | What it does |
| --- | --- |
| `actions()` | Reads `GET /apps/openregister/api/bulk-actions` once per session: `{ results, ceiling, undoCeiling }`. An instance without bulk jobs answers an empty list. |
| `actionIds()` | The ids of the actions this instance can run, as a `Set`. |
| `preview({ action, parameters, selection, register, schema, justification? })` | `POST /api/bulk-jobs`. Writes nothing. Resolves with the previewed job; rejects with a `BulkJobRefusal` (`reason`, `details`) when the ceiling or a guard refuses it. |
| `commit(justification?)` | Commits the previewed job. Refused, without a request, before a preview. |
| `cancel()` | Cancels the job. |
| `poll({ intervalMs, maxPolls, onProgress })` | Reads the job until it is no longer running. |
| `members({ outcome, limit, offset })` | The job's rows with their `outcome` (`applied`, `skipped`, `refused`, `failed`) and `reason`. |
| `current()` | The last envelope. |

The selection is `{ ids: [...] }` or `{ query: {...} }`. For a query selection, pass the list request through `querySelectionOf(listQuery)`, which drops the paging keys so the job selects what the user saw counted.

## Example

```js
import { useBulkJob } from '@conduction/nextcloud-vue'

const job = useBulkJob()
const ids = await job.actionIds()
if (ids.has('openregister:set-properties')) {
	const preview = await job.preview({
		action: 'openregister:set-properties',
		parameters: { properties: { theme: 'wonen' } },
		selection: { ids: selectedIds },
		register: 3,
		schema: 12,
	})
	// preview.counts → { applied: 38, skipped: 2, refused: 0, failed: 0 }
	await job.commit()
	const done = await job.poll({ onProgress: (envelope) => { progress = envelope.processed } })
}
```
