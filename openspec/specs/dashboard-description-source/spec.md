# dashboard-description-source Specification

## Purpose

TBD - created by archiving change dashboard-description-follows-the-workspace. Update Purpose after archive.

## Requirements

### Requirement: A description source follows the page's workspace

A dashboard's `descriptionSource.url` MAY name the page's tokens (`@workspace.<key>`, `@config.<key>`, `@objectId`). The page MUST read the url with those tokens filled from the page context, as a widget's `endpointSource` is filled. When a page control changes a value the url names, the page MUST read the description again for the new url. When that read fails, the page MUST show the manifest `description` rather than the line read for the previous value. While a workspace value the url names (without `?`) is still empty, the page MUST NOT read the url; it MUST read it once the value is set. A url without tokens MUST be read once per load, as before.

#### Scenario: The supervision plan's line names the chosen year's plan
- GIVEN a dashboard with a year control writing `@workspace.year` (starting on 2026) and `descriptionSource` `/apps/dossiq/api/supervision-plans/year/@workspace.year/progress` with `path` `description`
- WHEN the page opens
- THEN it reads `/apps/dossiq/api/supervision-plans/year/2026/progress` and shows that answer's `description`

#### Scenario: Another year reads its own line
- GIVEN that page showing the 2026 line
- WHEN the reader picks 2025
- THEN the page reads `.../year/2025/progress` and shows its line, or the manifest description when 2025 has no plan

#### Scenario: A year control that sets its value after the page opens
- GIVEN that page, whose year control writes `@workspace.year` only once it has mounted
- WHEN the page is created with the year still empty
- THEN no `.../year//progress` is requested, and the description is read once the year is set

### Requirement: A component on the page reuses the description's read

A dashboard with `descriptionSource` MUST read that url once per load and MUST give a component on the page that asks for the same url (an app path, with or without `/index.php`) that same read, so the endpoint is requested once. For another url, or on a page without `descriptionSource`, it MUST answer null so the component reads on its own. A description refresh MUST read the source again.

#### Scenario: The availability toggle shares the header's read
- GIVEN the contact-centre dashboard with `descriptionSource` `/apps/pipelinq/api/kcc-werkplek/state` and a header component that needs the agent's availability from the same endpoint
- WHEN the page opens
- THEN the endpoint is requested once, the description shows its `availabilityLine` and the component reads `agentProfile` from the same answer

#### Scenario: Another url reads on its own
- GIVEN a dashboard whose `descriptionSource` is `/apps/pipelinq/api/worklist/summary`
- WHEN a component asks for `/apps/pipelinq/api/kcc-werkplek/state`
- THEN it gets null and reads that endpoint itself

### Requirement: A dashboard's description can come from an endpoint

With `descriptionSource: { url, path? }`, the dashboard MUST show the endpoint's text in place of `description`, after the greeting or date when the page has one. When the read fails, it MUST keep `description`.

#### Scenario: My work names what is with the reader
- GIVEN My work with `greeting: "date"` and a `descriptionSource` answering "9 items liggen bij jou"
- WHEN the page opens
- THEN the subtitle reads "Dinsdag 7 oktober 2026 · 9 items liggen bij jou"
