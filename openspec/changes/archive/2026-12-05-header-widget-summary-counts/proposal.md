# A greeting header can say a sentence with live counts

## Why
Dashboard boards put a sentence under the greeting that names the reader's own figures, as
"Vandaag staan er 7 zaken op jouw naam, 1 afspraak aan de balie en 2 termijnen lopen deze week af."
`CnHeaderWidget` can draw figures as tiles (`content.figures`) but cannot say them in a sentence.

## What changes
- `CnHeaderWidget` reads `content.summary`: `{ text, counts: { <name>: { register, schema, filter?, one?, other? } } }`.
- Each `{name}` in `text` becomes that count: its `one` form for 1, else its `other` form (`{n}` is the
  number), else the bare number. Text and forms go through the host translate function.
- Counts are read with the shared list count (`sharedListTotal`), so they join the page's count batch;
  filter tokens (`@me`, `@today+7d`) resolve as in every other widget.
- The sentence shows only once every count is read; a failed or missing count leaves it out.

## Impact
Additive and opt-in: a header without `summary` renders exactly as before.
