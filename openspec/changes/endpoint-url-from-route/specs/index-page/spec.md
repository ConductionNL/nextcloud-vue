## ADDED Requirements

### Requirement: An endpoint source may fill its url from the page address

The `endpoint` index source MAY take `queryParams`, a list of keys of the page's
address it reads. Each such key SHALL be sent with the request. A `{key}` in the
source's `url` SHALL be filled with that key's value, URL-encoded, and the key
SHALL then not also be sent as a query parameter. While the url names a key the
request does not hold, the source SHALL NOT send a request and SHALL show no
rows, and its count SHALL be unknown.

#### Scenario: A versions list read by file id
@e2e exclude covered by tests/components/endpointSourceUrlFromRoute.spec.js
- GIVEN an endpoint source with url `/apps/filinq/api/documents/{fileId}/versions` and `queryParams: ["fileId"]`
- WHEN the page is opened with `?fileId=42`
- THEN the source reads `/apps/filinq/api/documents/42/versions` without a `fileId` query parameter

#### Scenario: No file id, no request
@e2e exclude covered by tests/components/endpointSourceUrlFromRoute.spec.js
- GIVEN the same source
- WHEN the page is opened without `fileId`
- THEN no request is sent and the list is empty
