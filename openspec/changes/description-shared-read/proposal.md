## Why

A dashboard whose header sentence and a widget come from one endpoint sent two requests, because the description read the url with its own axios call instead of the shared endpoint cache the widgets use.

## What changes

- `CnDashboardPage` reads `descriptionSource` through `resolveEndpointRequest` and `fetchSharedResponse`, so a widget on the same url (tokens resolved) shares the request.
- A changed url (a workspace token) is read through the cache; a refresh event reads fresh.
- `sharedDescriptionRead(url)` keeps working for header components. The `descriptionSource` shape `{url, path?}` is unchanged.
