# Design
The `text-card` description rule gains `line-height: var(--cn-links-widget-text-card-description-line-height, 1.4)`.
The fallback equals the generic description rule's value, so the computed line height is unchanged when the variable is
unset. A separate variable (not the text-card line-height one) keeps today's behaviour for placements that already set
`--cn-links-widget-text-card-line-height` for the label only.
