# An endpoint source may fill its url from the page address

## Why

filinq's versions page (story ConductionNL/filinq#3432) is a hand-written view
because its rows come from `GET /apps/filinq/api/documents/{fileId}/versions`:
the file id sits in the path, and the `endpoint` index source can only send
keys as query parameters. Any app route that takes an id in its path has the
same gap.

## What changes

- `sourceConfig.queryParams` names keys of the page's address the endpoint
  source reads, as a registered source's `queryParams` already does.
- A `{key}` in `sourceConfig.url` is filled from the request's keys and left out
  of the query, by the path-token filling #3809 added (index-endpoint-path-tokens).
  With `queryParams` those keys can come from the page's address. A url that names
  a key the request does not hold is not read.
