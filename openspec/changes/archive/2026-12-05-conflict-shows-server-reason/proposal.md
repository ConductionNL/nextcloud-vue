# Proposal: conflict-shows-server-reason

## Summary

`parseResponseError` shows the server's own sentence for a 409, and the "modified by another user" text only when the server gives none.

## Why

Found live in pipelinq (record-lock e2e, 30 November 2026): saving an edit to a locked (frozen) ticket showed "This ticket was modified by another user. Please reload." OpenRegister had answered 409 "Cannot write to this object: it was frozen by admin on ... Unfreeze it before changing it." A 409 is also OpenRegister's answer for a link that already exists and an unmet action precondition, so the race text misled the user every time.

## What changes

- A 409 body's `detail`, `message` or `error` (in that order, a sentence, not a slug) becomes the error message.
- Without one, the message stays "This <type> was modified by another user. Please reload."
