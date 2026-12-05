# Proposal: withheld-count-settles-the-tile

## Why

launchpad Today board for a reader whose deployment lacks one of the board's source apps (pieter, zuiddrecht-boards seed
without dossiq, perf lane 4 Dec 2026): the two `hideWhenUnavailable` stat tiles on dossiq cases go out in the shared
count batch, OpenRegister answers `count: null` for both (it withholds a pair it cannot resolve for the reader), and each
tile then asks again with its own `aggregations/dossiq/case/value` GET, which answers 404 for the same reason. Those two
reads leave only after the batch answers, so they are the page's last wave (~100-160 ms after it) and hold the load open.

## What changes

`batchedListCount` rejects a count the batch answers with `count: null` (`Error('count withheld')`) instead of handing
it back to its caller to read again. OpenRegister's batch endpoint withholds a pair exactly when the list read of that
pair would refuse it (same resolver and scoping), so the second read could only fail. Every caller already treats a
rejected read as a failed one: CnStatWidget shows its error dash (and leaves a caption, limit or ratio part out), and
`sharedListTotal` callers (CnHeaderWidget summary, CnWorkspaceFilterWidget option counts) drop the figure. A count that
is alone, a result without a `count` key and every count of a failed batch are still read their own way.
