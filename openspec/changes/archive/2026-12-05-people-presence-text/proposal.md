# CnPeopleWidget: the presence line can be worded by the placement

## Why
Board kvk/LpStart's team strip says "11 collega's, 9 aanwezig"; the widget can only say "9 of 11 present" (translated
"9 van 11 aanwezig").

## What changes
`content.presenceSummaryText`: a text with `{present}` and `{total}` that words the presence line, in the list and in
the header note. Unset or blank keeps today's "{present} of {total} present".
