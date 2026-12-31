# Delta for manifest-actions

## ADDED Requirements

### Requirement: An api-call row action confirms before it calls

A row action of `type: "api-call"` with `confirm: true` SHALL open the shared confirm dialog, and the call SHALL be sent only after the user confirms. A toast SHALL report the outcome and the list SHALL be read again.

#### Scenario: A row is approved after confirming

- GIVEN an index page, with an OpenRegister or endpoint source, and a row action `{ "type": "api-call", "url": "/apps/x/api/items/@row.id/approve", "confirm": true }`
- WHEN the user runs it on a row
- THEN the shared confirm dialog opens, the POST is sent after confirming, a toast reports the outcome and the list refreshes

### Requirement: An api-call bulk action runs over the selected rows

A bulk action of `type: "api-call"` SHALL run once per selected row, or once with every selected id when it declares `bulk: "batch"`, and SHALL report how many calls succeeded and how many failed.

#### Scenario: Selected rows are approved together

- GIVEN the same action declared as a bulk action
- WHEN the user selects rows and runs it
- THEN it runs once per selected row, or once with all ids when `bulk: "batch"`, and reports how many succeeded and failed

### Requirement: An api-call action can ask for a reason

An `api-call` action with `reason: { label, required, field }` SHALL show a reason field in its confirm dialog and SHALL send the entered text in the request body under `field`. When `required` is true, Confirm SHALL stay disabled while the field is empty.

#### Scenario: A rejection carries its reason

- GIVEN an action with `"reason": { "label": "Reason", "required": true, "field": "comment" }`
- WHEN the user rejects a row
- THEN the confirm dialog asks for the reason and sends it in the body as `comment`, and confirming without one is not possible

### Requirement: An api-call action can show a preview before it commits

An `api-call` action with `preview: { url }` SHALL call the preview url first and show its answer in the dialog. Only Commit SHALL send the real call.

#### Scenario: The preview comes before the commit

- GIVEN an action with `"preview": { "url": "...?dryRun=1" }`
- WHEN the user runs it
- THEN the preview answer is shown in the dialog first, and only Commit sends the real call

### Requirement: A row action is offered only where its condition holds

A row action with `visibleWhen` on a row field SHALL NOT be offered on rows that do not match it.

#### Scenario: Approve is not offered on an approved row

- GIVEN a row action with `visibleWhen` on the row field `status`
- WHEN rows in other states render
- THEN the action is not offered on them

### Requirement: A detail page shows its lifecycle api-call actions as one ribbon

A detail page whose lifecycle `actions` include `api-call` actions SHALL show them as one header ribbon with the record's status pill beside it.

#### Scenario: The ribbon sits beside the status pill

- GIVEN a detail page with lifecycle `actions` of type `api-call`
- WHEN the page renders
- THEN the actions appear as one header ribbon with the record's status pill next to it
