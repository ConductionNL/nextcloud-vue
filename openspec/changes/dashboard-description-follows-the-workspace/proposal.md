# Proposal: dashboard-description-follows-the-workspace

## Why
dossiq's supervision plan (board DqSupervisionPlan) opens on a year a page control picks (`@workspace.year`), and its header line names that year's plan: "Jaarplan voor toezicht: 150 inspecties over horeca, bouw en milieu · stand van oktober 2026". `descriptionSource` reads its url once and fills no token, so the line cannot come from the plan of the chosen year (dossiq supervision-plan-page task 4, "the description line").

## What changes
CnDashboardPage fills the page's tokens (`@workspace.<key>`, `@config.<key>`, `@objectId`) in `descriptionSource.url`, as a widget's `endpointSource` does, and reads the description again when a page control changes the filled url. A read for another value that fails shows the manifest description, not the previous value's line. The shared read (`sharedDescriptionRead`) answers a component asking either the declared or the filled url.

## Impact
A url without tokens reads exactly as before, once per load. Additive; no prop, event or slot changes.
