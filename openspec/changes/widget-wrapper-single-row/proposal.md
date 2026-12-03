# CnWidgetWrapper: a card can lay out as one row

## Why
Board kvk/LpStart ends with a team strip that is one row: title, presence line, a row of initials, and at the far end
"Ruud Hofstede is teamleider · weekstart om 09:30 in kamer 3.08". A widget card always stacks its header above its body,
so the initials land on a second row.

## What changes
New prop `singleRow` (Boolean, default `false`). When set, the card lays out as one wrapping row: the header's left
group (icon, title, title-meta), then the body, then the header's actions (header link, slot, menu) pushed to the end.
The header band (its padding and rule) gives way to one card padding. Default off: every existing card is unchanged.
