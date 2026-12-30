# manifest-actions Specification

## Purpose

Quick actions that create something in another app, checked against the reader's rights before they write.

## Requirements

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

### Requirement: A confirmation can name what the act touches

A `confirm: true` action with `confirmCounts` SHALL count each declared source when the confirmation opens (an
OpenRegister list `{ register, schema, filter }`, read by its `total`, or an endpoint `{ url, params }`, read by its
`total` or its rows), with filter and params resolved by the action token grammar, and SHALL fill `{count.<key>}` and
`{object.<path>}` in the translated `confirmMessage`. When a count or a field cannot be known the confirmation SHALL
show `confirmMessageWithoutCounts` instead, so the reader never sees a raw token or a guessed number.

#### Scenario: Delete a contact that cases hang on

- GIVEN a contact named Sanne de Vries that 8 cases and 4 tickets reference, and an action whose message reads
  `{object.fullName} is on {count.cases} cases and {count.tickets} tickets.`
- WHEN the reader presses it
- THEN the confirmation reads `Sanne de Vries is on 8 cases and 4 tickets.`

#### Scenario: A count cannot be read

- GIVEN the tickets endpoint answers 503
- WHEN the reader presses the action
- THEN the confirmation shows `confirmMessageWithoutCounts`

### Requirement: An api-call that ends the page's record leaves the page

An `api-call` action with `onSuccessRoute` SHALL navigate to that route after a successful call instead of
refreshing the page, so a DELETE of the page's own record does not reload a record that is gone.

#### Scenario: Delete a contact from its page

- GIVEN a contact page with a `DELETE` action whose `onSuccessRoute` is `Contacts`
- WHEN the delete succeeds
- THEN the reader lands on the contacts list and the deleted contact's page does not reload

### Requirement: An action can name a looked-up record

An `api-call` or `navigate` action with `resolve: { register, schema, filter }` SHALL look up the first OpenRegister
object of that register and schema matching the filter (its values resolved by the action token grammar) when the
action renders and again when it runs, and SHALL expose it as `@resolved.<path>` in `url`, `target` and `payload`.
Without a match the action SHALL render disabled with `reason` as its title, or not render with
`unresolved: "hide"`, and a dispatch SHALL not call and SHALL show `reason` as an error.

#### Scenario: Close the open cycle

- GIVEN a programme with an open cycle `c-7` and an action resolving `{ programme: "@objectId", status: "open" }`
- WHEN the reader presses it
- THEN the action posts to `/apps/pipelinq/api/cycles/c-7/close`

#### Scenario: No open cycle

- GIVEN a programme without an open cycle
- WHEN the actions render
- THEN the button is disabled with the reason as its title
