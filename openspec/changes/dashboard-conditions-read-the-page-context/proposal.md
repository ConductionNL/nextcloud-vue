# Proposal: dashboard-conditions-read-the-page-context

## Why

`CnDashboardPage` read every widget's `visibleWhen` endpoint without a token context, so `@workspace.<key>` resolved to
an empty string. pipelinq My work gates its three work groups on
`/api/worklist/items?bucket=...&scope=@workspace.scope&member=@workspace.member`: the condition asked `scope=&member=`
while the page's seeded scope is `mine`, so the group's visibility was decided on another list than the one it shows,
and the widget then read its own `endpointSource` url after the condition answered: three more GETs and one more
serial request wave at the end of every load. A page control the condition names (scope, member) never read it again.

## What changes

- A dashboard condition is read with the page's token context (`workspace`, `config`, the integration context), the
  same values a widget it gates reads with. A gated widget whose `endpointSource` names the same url is then served the
  condition's answer (`rememberEndpointResponse`, change condition-reads-shared-with-endpoint-sources).
- A condition is read again when it, or a page value it names, changes, and only that condition; an older read of a
  condition never overwrites a newer one, and the page settles once every condition's newest read is in.
- A `toggle` workspace filter seeds the value it starts with (address, `default`, else off) like the other filters,
  so `done=@workspace.showDone` reads `done=false` the first time instead of `done=` and again once the switch mounts.
