---
kind: code
---

# Proposal: endpoint-quiet-refusal

## Summary

A role start page shows figures that not every reader may see. When the
endpoint refuses the read (401/403), CnEndpointNotice shows the server's own
sentence in a warning card, often in English. A page can now give its own
sentence for that case: `refusedText` on CnEndpointNotice, set through
`endpointSource.refusedLabel` on CnChartWidget (through the app's translate).
It renders as a quiet muted line instead of a warning card. Without it nothing
changes.

## Why

Coordinator note (KvK team lead page, 1 Dec 2026): the lead time chart showed
the English permission warning. The data fix gives the team lead the role; this
gives every page a quiet, translated state for a reader who still lacks it.
