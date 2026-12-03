# Proposal: notice-lead-after

## Why

Board DqSocialDomain draws a missing consent as a warning whose title comes first ("No consent for sharing data with
Scholengemeenschap De Linde") and its explanation under it ("The consultation goes on and is logged as without recorded
consent..."). CnRecordListWidget's notice draws `lead` first and the rows after it, in one paragraph.

## What changes

- `content.leadAfter: true` on a `notice` list draws the rows' titles first, in bold, and the `lead` on its own line
  under them. Without it the notice reads as before.
