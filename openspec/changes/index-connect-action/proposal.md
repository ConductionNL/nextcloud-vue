# An index row action starts a hosted sign-in and the page finishes it on return

## Why

Connecting an account to a network (pipelinq's SocialAccounts page, pipelinq#6994) is a conversation of three calls. The app says what to connect, the browser posts that to OpenRegister's connect endpoint with the reader's session, and the network's consent screen sends the browser back to the page's own path, where the credential is attached. The authorization code and token never pass through the app.

The library's `api-call` action calls one URL. It cannot post one answer to a second endpoint and follow the URL that endpoint answers. So today this page has to be a custom view.

## What changes

- A `connect` action type: `prepare` (the app endpoint that answers what to connect), `start` (the endpoint that answer is posted to) and `followField` (the dot-path in the start answer that holds the consent URL, default `url`). The calls run in order, and the browser follows only an http(s) URL or a server-relative path. A failed call, an unresolved URL token or an answer without a safe address shows the error and does nothing more.
- An index page's `returnAction`: an endpoint called with the route's `:id` when the page is opened with `connected=ok` in the query. It is called once, the list reloads and a success note shows. Any other `connected` value shows an error note and calls nothing.
- A route param on an index page's path (`/social-accounts/:id?`) reaches the hook.
- Row-action `visibleWhen` (already supported) hides the action on rows that do not meet it.
- The manifest schema (2.297.0), the validator, the types and the docs describe the new keys.

## Out of scope

- The OAuth exchange itself. It stays in OpenRegister's connect endpoint.
