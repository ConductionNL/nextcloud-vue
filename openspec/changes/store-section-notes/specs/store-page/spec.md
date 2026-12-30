## ADDED Requirements

### Requirement: A store section shows the notes its answer asks for

A section MAY declare `notes`, each `{ when, equals?, unless?, text, type? }`. After a successful read whose answer is an object, the section MUST draw, above its cards and in declared order, every note whose `when` path in the answer is truthy (or, when `equals` is given, holds exactly that value) and whose `unless` path, when given, is not. The text MUST go through the app's translate function. The section MUST NOT draw a note while it loads, after a failed read, or when its route answers with a bare list.

#### Scenario: a rate-limited search says so

- GIVEN the section "Apps on GitHub" with a note "GitHub is rate-limiting anonymous browsing right now." on `rateLimited`
- WHEN its route answers with `rateLimited: true`
- THEN the note is drawn above the cards

#### Scenario: the credential hint is left out for a reader who has one

- GIVEN the same section with a second note "Add a GitHub credential to raise the rate limit." on `rateLimited`, unless `credentialUsed`
- WHEN its route answers with `rateLimited: true` and `credentialUsed: true`
- THEN only the first note is drawn

#### Scenario: no note without a reason

- GIVEN the same section
- WHEN its route answers with `rateLimited: false`, fails, or answers with a bare list
- THEN no note is drawn

#### Scenario: a note on one value of a path

- GIVEN the same section with a note "GitHub could not be reached right now." on `outcome` equal to `unreachable`
- WHEN its route answers with `outcome: "unreachable"`
- THEN that note is drawn, and it is not drawn when the route answers with `outcome: "ok"`
