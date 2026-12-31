## ADDED Requirements

### Requirement: The description reads through the shared endpoint cache

A dashboard's `descriptionSource` MUST be read through the shared endpoint cache. When a widget's `endpointSource.url` equals the description url once tokens are resolved, the page MUST send one request, the description reading its text at `path` and the widget its own field. A refresh MUST read the endpoint again, not the cached answer. An unreadable answer MUST keep the manifest description.

#### Scenario: The description shares a widget's read
- GIVEN a dashboard whose `descriptionSource.url` equals a widget's `endpointSource.url` once tokens are resolved
- WHEN the page loads
- THEN one request is sent, the description reads its text at `path`, and the widget reads its own field

#### Scenario: Workspace tokens in the description url
- GIVEN `descriptionSource.url` containing `@workspace.scope`
- WHEN the workspace scope is `team`
- THEN the description is read from the url with `scope=team`, and read again when the scope changes

#### Scenario: Unchanged without tokens
- GIVEN a `descriptionSource` without tokens and no widget on the same url
- WHEN the page loads
- THEN the description is read once, and an unreadable answer keeps the manifest description
