# Design

- The sentence is one translated template, not a list of parts, so a language can reorder it. Verb
  agreement ("staat er 1 zaak" / "staan er 7 zaken") lives in the per-count `one` / `other` forms.
- Only counts (no other metrics): the sentence names how many items need the reader, and a list count
  is what every source in the fleet can answer. Other metrics stay with `figures`.
- No guessed numbers: until every count is read, or when one fails, the line is absent rather than
  showing a zero or a dash.
- It renders as a subtitle line (`cn-header-widget__subtitle cn-header-widget__summary`), so a token
  set that styles the subtitle styles the sentence too.
