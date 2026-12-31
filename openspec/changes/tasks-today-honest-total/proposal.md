# The today tasks card counts every task due by today

The tasks card with `content.dueWithin: "today"` filtered the page it had read, which the `limit` caps, so its count and its "+N more" line stopped at the limit. It also read a bare `YYYY-MM-DD` deadline as UTC midnight, which is yesterday for a reader behind UTC.

The card now asks the flow-tasks read for the tasks due before the start of tomorrow (`dueBefore`, already supported), so the server's total is the honest count, and it reads a date-only deadline as a local date.

Story: ConductionNL/nextcloud-vue#3683.
