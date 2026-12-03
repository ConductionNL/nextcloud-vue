## ADDED Requirements

### Requirement: A description source follows the page's workspace

A dashboard's `descriptionSource.url` MAY name the page's tokens (`@workspace.<key>`, `@config.<key>`, `@objectId`). The page MUST read the url with those tokens filled from the page context, as a widget's `endpointSource` is filled. When a page control changes a value the url names, the page MUST read the description again for the new url. When that read fails, the page MUST show the manifest `description` rather than the line read for the previous value. A url without tokens MUST be read once per load, as before.

#### Scenario: The supervision plan's line names the chosen year's plan
- GIVEN a dashboard with a year control writing `@workspace.year` (starting on 2026) and `descriptionSource` `/apps/dossiq/api/supervision-plans/year/@workspace.year/progress` with `path` `description`
- WHEN the page opens
- THEN it reads `/apps/dossiq/api/supervision-plans/year/2026/progress` and shows that answer's `description`

#### Scenario: Another year reads its own line
- GIVEN that page showing the 2026 line
- WHEN the reader picks 2025
- THEN the page reads `.../year/2025/progress` and shows its line, or the manifest description when 2025 has no plan
