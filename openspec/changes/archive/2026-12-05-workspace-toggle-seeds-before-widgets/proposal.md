# Proposal: workspace-toggle-seeds-before-widgets

## Why

pipelinq My Work (perf lane, 4 Dec 2026, sandbox reference stack, admin): its three worklist groups are each shown
only when their bucket holds an item (`visibleWhen` reading the same URL as the list, so the list is not read twice).
The URL carries `done=@workspace.showDone`, written by the page's "Show completed" switch. workspace-defaults-before-widgets
seeds plain choices before the widgets read, but skips switches, so the conditions read `done=` (empty) and the lists,
after the switch had written its off value, `done=false`: every bucket was read twice, three extra requests a load.

## What changes

`workspaceDefaults` seeds a switch (`style: "toggle"`) with exactly what CnWorkspaceFilterWidget writes when it is
created: the address value under its `urlKey` when that is its on or off value, else its scalar `default`, else its off
value (`offValue`, `false` by default). A switch gated by `visibleWhen` follows the existing rule (seeds only with
`seedDefault: true`). The switch then finds its value in the workspace and writes nothing.
