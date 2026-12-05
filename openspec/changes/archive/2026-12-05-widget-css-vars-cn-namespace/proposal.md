# A placement's cssVars reach the widget inside the wrapper

## Why
`styleConfig.cssVars` only passed `--cn-widget-*` names. The hooks a widget renderer reads for its own parts live under
other `--cn-*` names (`--cn-links-widget-badge-background`, `--cn-people-avatars-bg`, ...), so a placement that set
them was silently ignored: the kvk start page's "nieuw" pill stayed in `--color-warning` and the team avatars kept
their defaults, although the launchpad seed set both (compdiff kvk-LpStart, report 20261202-1038).

## What changes
`widgetCssVars` accepts every `--cn-[a-z0-9-]+` name: the library's own namespace, scoped to the one widget element.
Names outside it (Nextcloud's `--color-*`, anything else) and values that load a resource or break out of the
declaration stay dropped. Nothing changes for a placement without such names.
