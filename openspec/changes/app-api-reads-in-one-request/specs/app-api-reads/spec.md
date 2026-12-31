# App API reads

## ADDED Requirements

### Requirement: An app's API reads in one task go out as one request

When an app has opted in with `configureAppReadBatching({ app, endpoint })`, the library MUST send the GETs of that app's `/apps/<app>/api/` paths that start in the same task as ONE `POST <endpoint>` carrying every distinct path, and MUST give each caller the body of its own entry when that entry answered 2xx.

#### Scenario: Reads in one tick go out as one request

- GIVEN an app opted in with `configureAppReadBatching({ app, endpoint })`
- WHEN two or more widgets read `GET /apps/<app>/api/...` paths in the same task
- THEN one `POST <endpoint>` carries every path, and each caller gets its own body

### Requirement: A lone read or a failed batch falls back to its own GET

A read that is alone in its task, every read of a batch that fails or answers the wrong number of entries, and a read whose entry answered anything other than 2xx MUST be read by the caller with its own GET, as before.

#### Scenario: A lone read or a failed batch falls back

- GIVEN an app opted in
- WHEN a read is alone in its task, or the batch request fails or the endpoint is missing
- THEN each read goes out as its own GET, as before

### Requirement: An app that did not opt in reads as before

Without `configureAppReadBatching` for an app, every read of its API MUST be its own GET.

#### Scenario: An app that did not opt in is unchanged

- GIVEN no `configureAppReadBatching` call
- WHEN widgets read app API paths
- THEN every read is its own GET, exactly as today
