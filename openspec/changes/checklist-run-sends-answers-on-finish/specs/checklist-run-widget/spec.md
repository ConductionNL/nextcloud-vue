# checklist-run-widget

## ADDED Requirements

### Requirement: A run can hold its answers and send them all when it finishes

With `answersOnFinish: true` the checklist-run widget SHALL write nothing while the run is open: no answer record, no update of the open record and no `saveAction`, and it SHALL offer no photos. When the run finishes it SHALL dispatch `finishAction` once with every answer given, each as `{ questionId, value, note }` (plus `location` when `captureLocation` is set). An `api-call` finish SHALL carry the answers in its payload under `answersField` (default `answers`) and, when `recordIdField` is set, the id of the record the run picked under that key; any other action SHALL receive the answers as its last argument. The finish's `@objectId` and `@object.<field>` tokens SHALL read the page's own object, not the picked record. In any mode, a `record.filter` SHALL also resolve `@context.<name>.<path>` from the records the detail page reads beside its object. (REQ-CRS-AOF-001)

#### Scenario: An inspection is sent as one whole

- **GIVEN** a case page whose run picks the case type's active template and finishes with an `api-call` to the case's checklist-results address, `recordIdField: checklistId`
- **WHEN** the inspector answers both questions and finishes
- **THEN** nothing SHALL have been written before the finish
- **AND** one call SHALL carry `checklistId` (the template) and `answers` with both answers, to the case's address

@e2e exclude Asserted at the component edge in tests/components/CnChecklistRunWidgetAnswersOnFinish.spec.js; dossiq's case page drives it live (inspection-checklists-onto-task step 5).

### Requirement: A refused finish keeps the run open

When the finish action answers a failure, the widget SHALL keep the run open with its answers, SHALL NOT emit `finished`, and SHALL say "The checklist could not be sent. Try again."; finishing again SHALL send the answers again. (REQ-CRS-AOF-002)

#### Scenario: The server refuses a run with a missing photo

- **GIVEN** a held run whose finish answers 422
- **WHEN** the inspector finishes again after the cause is fixed
- **THEN** the second call SHALL carry the same answers and the run SHALL finish once

@e2e exclude Asserted at the component edge in tests/components/CnChecklistRunWidgetAnswersOnFinish.spec.js.

### Requirement: A held run survives a reload and a lost connection

With `answersOnFinish` and `keepOffline`, the held answers SHALL be kept on the device under a key that names the page's object, so a reload restores them as answers (not as saves still owed) and another page object on the same template starts empty. A finish that fails for want of a connection SHALL say the answers are kept on the device and SHALL be sent when the connection returns; once a finish is taken the device SHALL forget the answers. (REQ-CRS-AOF-003)

#### Scenario: Finished in a cellar without signal

- **GIVEN** an inspector who answered every question and finished without a connection
- **WHEN** the connection returns
- **THEN** the finish SHALL be sent once with every answer and the device SHALL keep nothing for that case

@e2e exclude Asserted at the component edge in tests/components/CnChecklistRunWidgetAnswersOnFinish.spec.js.
