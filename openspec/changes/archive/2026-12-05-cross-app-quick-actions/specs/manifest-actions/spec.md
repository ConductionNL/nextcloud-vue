# manifest-actions Delta: cross-app-quick-actions

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [cross-app-quick-actions](../../)

## Purpose

Quick actions that create something in another app, checked against the reader's rights before they write.

## ADDED Requirements

### Requirement: An action can require a permission before it writes

An action with `requires` SHALL ask OpenRegister's effective-scope endpoint whether the reader holds the action
(`create` by default) on the named register and schema (`requires: true` takes the action's own `register` and
`schema`). While the reader does not, the action SHALL render disabled with `requiresReason` (else a default reason) as
its title, or not render with `whenDenied: "hide"`. When pressed, the action SHALL ask again without the cache, and on a
refusal SHALL show the reason and neither open a form nor call an endpoint. A failed permission read SHALL count as a
refusal.

#### Scenario: The reader may create

- GIVEN an action requiring `create` on `case-register/note` and a reader whose scopes list `create` there
- WHEN the actions render
- THEN the action is enabled

#### Scenario: The reader may not create

- GIVEN the same action and a reader whose scopes for that pair lack `create`
- WHEN the actions render
- THEN the action is disabled with the reason as its title

#### Scenario: The right was withdrawn after the page drew

- GIVEN an enabled action whose right is withdrawn on the server
- WHEN the reader presses it
- THEN an error with the reason shows and no form opens

#### Scenario: The scopes cannot be read

- GIVEN the scope endpoint answers an error
- WHEN the actions render
- THEN the action is disabled

### Requirement: A create form can be seeded from a looked-up record

An `open-form` action with `resolve` SHALL look its record up as an `api-call` does, and SHALL resolve `@resolved.<path>`
in its `props` against that record when the form opens, looking it up again at that moment.

#### Scenario: A note on the running case

- GIVEN a ticket whose client has an open case `c-1` and an `open-form` on `note` with `props: { case: "@resolved.id" }`
- WHEN the reader presses it
- THEN the form opens with `case` set to `c-1`

### Requirement: An action label can name the looked-up record

`{resolved.<path>}` in the label of an action with `resolve` SHALL be filled from the looked-up record after the label
is translated. Without a record the token SHALL be left out.

#### Scenario: The case reference in the label

- GIVEN an action labelled `Note on case {resolved.reference}` resolving a case with reference `HR-2026-0388`
- WHEN the actions render
- THEN the button reads `Note on case HR-2026-0388`
