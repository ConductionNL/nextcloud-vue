# CnWidgetWrapper: a single-row card can let its actions take the free space

## Why
Board kvk/LpStart's team strip reads: title, presence line, then the initials right after it, and the teamleider line at
the far end. In a `singleRow` card the title group keeps its `flex: 1 1 auto`, so it takes the free space and the
initials land next to the actions instead (measured: first badge at x 548, board 496).

## What changes
New theme hook `--cn-widget-single-row-title-grow` (default `1`, today's behaviour). At `0` the title group keeps its
own width, the body follows it, and the actions (already `margin-inline-start: auto`) take the free space. Default
unchanged: every existing single-row card renders as before.
