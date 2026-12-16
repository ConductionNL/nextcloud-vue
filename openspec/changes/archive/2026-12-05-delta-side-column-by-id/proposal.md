# Proposal: delta-side-column-by-id

A story's `manifest_delta` (pipelinq's kvk demo) needs to retitle one card of a detail page's side column: the call screen's Caller card reads Ondernemer on board kvk/PqContactMoment, its Client card Onderneming. `sideColumn` was not a keyed array, so a delta had to resend the whole column, and the story would stop inheriting later changes to the cards it did not touch.

`sideColumn` joins `KEYED_ARRAYS` (by `id`). Because a side-column entry may also be a bare widget id (a string), `mergeManifestDelta` now treats a delta array that holds an entry without its key as a whole-array replacement, which is exactly what `diffManifest` already emits for such arrays. Before, such a replacement was key-merged into the base, appending its id-less entries.
