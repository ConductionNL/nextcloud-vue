# Proposal: instance-page-action-links

## Summary

A `navigate` action whose target is a page of the instance outside the app (`/index.php/...`, such as a download endpoint) renders as a plain link to that path, in the same tab.

## Why

filinq live run, 30 November 2026: the "Print separators for this box" row action on the digitisation project page linked to `/index.php/apps/filinq/index.php/apps/filinq/api/digitisation/projects/<id>/separators?box=117`. `dispatchAction` already loads a `/index.php/` target as a page, but `actionLink`, which turns a navigate action into a link, resolved it through the app's router, and the router put its own base in front.

## What changes

- `actionLink` answers a `/index.php/` target with `{ href: target, to: null, external: true, pageLoad: true }` (new helper `isInstancePageTarget`, which the dispatcher reuses).
- `CnObjectListWidget`, `CnRecordListWidget` and `CnActionButtons` render such a link without `target="_blank"`, so the page loads in the same tab as a dispatched navigate does.
