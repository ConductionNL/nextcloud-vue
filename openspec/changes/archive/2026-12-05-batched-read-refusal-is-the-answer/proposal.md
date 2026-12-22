# Proposal: batched-read-refusal-is-the-answer

## Why

launchpad Today for a reader whose board shows a list from an app that is not installed (frankendesk-boards seed, ines,
decidiq absent; perf lane, 4 Dec 2026): the list read goes out in the shared `POST /api/objects/reads` batch, OpenRegister
answers that entry 404 (register not found), and the library then sends the same read as its own GET, which answers
404 again. That GET leaves only after the batch has answered, so it is the page's last request (~1394 -> ~1462 ms).

## What changes

OpenRegister answers each batched read through `index()` as the same caller, with its middlewares, so a refusal that
does not depend on how the request travelled IS the GET's answer. The batch now keeps such a refusal (400, 403, 404,
410, not marked `batchable: false`), and the batching adapter answers the caller with it: the error axios would reject
the GET with (same message, `code`, `isAxiosError`, `response` with status, data and headers), or a response when the
caller's `validateStatus` accepts the status. A read marked `batchable: false`, an authentication, request-token or
rate-limit answer, a server error, and every read of a failed batch still go out as their own GET.
