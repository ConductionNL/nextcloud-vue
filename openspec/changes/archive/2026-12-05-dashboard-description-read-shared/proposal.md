# Proposal: dashboard-description-read-shared

## Why
pipelinq's contact-centre dashboard reads `GET /apps/pipelinq/api/kcc-werkplek/state` twice per load: once for the header description (`descriptionSource`) and once in the availability toggle in the header (`WerkplekHeaderActions`). Both want the same answer. PERF-HANDOFF line on pipelinq Sales (perf-K1, 30 Nov 2026 01:52Z) lists this as the duplicate read still left.

## What changes
CnDashboardPage reads its `descriptionSource` once per load and provides that read to its components as `cnDescriptionSourceRead(url)`: a component asking the same url gets the same Promise; another url, or a page without a source, gets null and reads on its own. A description refresh (`cn:dashboard:description-refresh`) reads again.

## Impact
No behaviour change for pages without a component that asks. Additive provide; an app built against an older release keeps its own read.
