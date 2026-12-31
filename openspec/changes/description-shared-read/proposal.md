## Why

A dashboard whose header sentence and a widget come from one endpoint sent two requests, because the description read the url with its own axios call instead of the shared endpoint cache the widgets use.

## What changes

- `CnDashboardPage` reads `descriptionSource` through `fetchSharedResponse`, so a widget on the same url (tokens resolved) shares the request. This code arrived on development first through #3719 (change `description-source-shared-cache`, story #3718); this change keeps that implementation.
- This change adds the scenarios #3719 did not cover: a workspace token in the description url is filled and read again when the scope changes, and an unreadable answer keeps the manifest description.
- `sharedDescriptionRead(url)` keeps working for header components. The `descriptionSource` shape `{url, path?}` is unchanged.
