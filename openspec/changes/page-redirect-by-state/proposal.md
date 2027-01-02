# Page redirect by state

## Why
A landing dashboard is a `type: "custom"` page because the manifest cannot say "open the teaching dashboard for a teacher and the learner dashboard for a learner". Learniq's `Dashboard` page (learniq#4154) is the one case left: it only reads a role from initial state and shows a per-role page that is already declared.

## What changes
- A page may declare `redirectByState: { state: { app, key }, routes: { <value>: <page id> }, default?: <page id> }`.
- `buildManifestRoutes` gives that page's route a `beforeEnter` guard that replaces it with the mapped page's route. An unmapped value goes to `default`; without one the page renders as usual and shows its own not-found state.
- The validator reports a `routes` value or `default` that names a page that does not exist, or the page itself.
- Manifest schema 2.288.0 with its hash ledger entry.

## Out of scope
Redirects on values other than initial state, and redirects that carry route params.
