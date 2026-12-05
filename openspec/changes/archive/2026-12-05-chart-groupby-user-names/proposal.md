# Proposal: a grouped chart can draw user ids as display names

## Why
A workload chart groups open cases by `assignee`, a Nextcloud user id. CnChartWidget draws the raw key, so the bar list
reads `iris.brouwer`, `yusuf.demir` where board kvk/LpTeamLead draws "Iris Brouwer", "Yusuf Demir". `groupBy.reference`
resolves object uuids and `groupBy.labels` maps fixed values; neither covers people.

## What changes
`dataSource.groupBy.users: true` resolves every group key through `resolveNextcloudUser` (core autocomplete, open to
every signed-in user, shared and remembered per tab) and draws the display name; an id that does not resolve keeps its
key. The raw keys stay for drilldown and selection. Opt-in: without it nothing changes.

## Impact
CnChartWidget only. Any app that groups by an assignee, owner or author uses it from its widget config.
