# Design: kb-suggest-on-subjects

- A single source keeps today's behaviour exactly (one search, best `suggestLimit`).
- Several sources: the texts are read in parallel, empty and duplicate texts dropped, each searched with the same
  provider options; a failing search contributes nothing. The merge takes rank 0 of every subject, then rank 1, and so
  on, skipping an article already taken (keyed by id, url, else title), until `suggestLimit`. That way a second subject
  is not drowned by the first one's long result list.
- Re-suggesting watches one key built from the values the `@object.<path>` sources read, so a record refresh that does
  not touch a subject searches nothing.
