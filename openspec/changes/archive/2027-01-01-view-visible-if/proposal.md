# A page view can be offered by the reader's role without a request

## Why

A page view that only some readers get (a "School today" view for the heads of a school) can today only be gated by `visibleWhen`, an endpoint read. The view and every widget in it wait for that read. On the learniq Dashboard that is `today/counts` (127 to 136 ms behind nginx and php-fpm), after which its five lists start as a second wave of about 130 ms (learniq#3613). The reader's role is already known on the client: the menu tests it with `visibleIf` against the manifest runtime.

## What changes

- A view may carry `visibleIf`, the same test a menu entry takes, against `cnManifest.runtime`. It is decided without a request, so the view and its widgets load in the first wave.
- Without runtime data a role-gated view is not offered (fail-safe, as in the menu).
- A view with both keys is offered only when both hold, and its `visibleWhen` is not read when `visibleIf` fails.
- The v2 manifest schema accepts `visibleIf` on a view.

## Impact

`src/mixins/pageViews.js` (CnDashboardPage, CnDetailPage), `src/schemas/app-manifest-v2.schema.json`. Views without `visibleIf` behave as before.

Story: ConductionNL/nextcloud-vue#3922
