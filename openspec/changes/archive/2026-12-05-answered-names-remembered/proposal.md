# Proposal: answered-names-remembered

## Why

dossiq Cases (perf lane, 4 Dec 2026, sandbox reference stack, admin, dossiq demo seed): every warm load still ends on a
last wave of two `core/autocomplete/get` reads, ~170 ms after the list renders, although display-names-remembered-per-tab
keeps names in the tab for five minutes. The two ids are the ones a lookup answers with the id itself: the team group
`dossiq-sociaal-domein`, whose display name IS its id, and the seeded assignee `rbac-editor`, which is no Nextcloud user
(the autocomplete answers `[]`). `rememberName` skips a label equal to the id, so both are asked again on every load.

## What changes

A lookup's option is marked as answered when the server gave it: a match from the autocomplete (or the provisioning
fallback), and, for the user lookup that sends its request at once (`primeNextcloudUser`), also a successful answer that
names nobody. `rememberName` keeps a label equal to the id when it is such an answer. A lookup whose request failed still
keeps nothing, and the lookups whose search helpers turn a failure into `[]` (`searchNextcloudUsers`,
`searchNextcloudGroups`) keep an id only when they matched it.
