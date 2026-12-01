# kb-search-suggestions Delta: kb-suggest-on-subjects

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [kb-suggest-on-subjects](../../)

## Purpose

Knowledge base suggestions driven by a record's subjects.

## ADDED Requirements

### Requirement: Suggestions can come from several subjects

When `suggestFrom` is a list, the `kb-search` widget SHALL search the knowledge base for the text of every source that
has one, and SHALL show the matches merged one subject at a time, each article once, at most `suggestLimit`. A
`suggestCaption` SHALL show above the suggestions, through the host app's translate.

#### Scenario: Two subjects

- GIVEN a contact moment with subject `Deregistration letter` and second subject `Shield home address`
- AND `suggestFrom: ["@object.subject", "@object.secondSubject"]`, `suggestLimit: 3`
- WHEN the page opens
- THEN the widget searches for both texts and shows the first match of each, then the second match of the first

#### Scenario: One subject is empty

- GIVEN a contact moment without a second subject
- WHEN the page opens
- THEN the widget searches only for the first subject

### Requirement: Suggestions follow the record's subjects

The widget SHALL suggest again when a value read by an `@object.<path>` source changes.

#### Scenario: The agent fills in the subject

- GIVEN a contact moment without a subject and no suggestions
- WHEN the subject is saved as `Deregistration letter`
- THEN the widget searches for `Deregistration letter`
