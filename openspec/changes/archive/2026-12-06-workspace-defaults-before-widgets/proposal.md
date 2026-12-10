# Proposal: workspace-defaults-before-widgets

## Why

A workspace filter writes its `default` (or its address value) into the page's workspace when it is created. It is a
lazy component, and a filter gated by `visibleWhen` mounts only when its condition holds. The widgets that read the
key mount first, fetch with the key empty, and fetch again once the filter writes it. On pipelinq My work the
worklists (three buckets), the week figures and the team read go out twice per load: the second wave starts ~500 ms
in and is the page's last.

## What changes

`CnDashboardPage` starts its workspace with the values its filters will hold (`workspaceDefaults(widgets, query)`):
each plain-choice filter's `default`, or the address value under its `urlKey` when that names one of its configured
options. A bar seeds each of its controls. A filter gated by `visibleWhen` seeds only with `seedDefault: true`,
because while it is hidden its key otherwise stays empty and only the app knows whether its default is right then.
The filter then finds its value in the workspace and does not write it again.

Not seeded: inputs, switches, multiple choices, a default of `previous`, and an address value the page cannot check
(options read from a source); the filter decides those as before.
