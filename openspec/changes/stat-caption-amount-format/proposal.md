# A stat caption count can be written as an amount

## Why
`captionSource` can sum a field (an overdue invoice amount) and `captionFigure` draws that number beside the tile's own, but the figure is always a plain locale number. "Openstaande facturen" needs the total and, beside it, the overdue amount as money: "€ 12.400 / € 3.100", the second one in red when above zero (board conduction/LpCommercial, story #3698).

## What changes
- A stat tile accepts `content.captionFormat`, the same shape as `content.format`. It formats the caption's own count: the figure of `captionFigure` and the `{count}` token. Without it nothing changes.
- A share (`captionSource.kind: "ratio"`) ignores it.

## Impact
One optional content option on `CnStatWidget`; docs and tests. The launchpad `commercieel` template uses it in a follow-up PR in launchpad.
