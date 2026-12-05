## ADDED Requirements

### Requirement: A header action can take its label from the record

A detail page header action that declares `labelFrom` SHALL show, as its label, the value at that path in the record's
context, a string or a language map read in the user's language. When the path answers nothing it SHALL keep its
declared `label`.

#### Scenario: A complaint names its session act
- **GIVEN** a header action `{ id: plan-session, label: Plan a session, labelFrom: @context.caseType.sessions.0.actionLabel }`
- **AND** a complaint whose case type's first session has `actionLabel` `{ nl: Hoorgesprek plannen, en: Schedule hearing }`
- **WHEN** an English reader opens the complaint
- **THEN** the action SHALL read "Schedule hearing"

#### Scenario: Nothing at the path
- **WHEN** the path answers nothing
- **THEN** the action SHALL read its declared label
