# visible-when-reader-groups delta

## ADDED Requirements

### Requirement: A visibleWhen condition can be negated

A `visibleWhen` condition MAY be `{ not: <condition> }`. The guarded element MUST show only when the
inner condition is decided false. While the inner condition is pending, and when it fails or cannot
be decided, the element MUST stay hidden. `not` MUST compose with `all` and `any` in both directions
and MAY nest.

#### Scenario: A notice for readers outside a group
- **GIVEN** an index page whose `notice.visibleWhen` is `{ not: { readerGroups: ["admin"] } }`
- **WHEN** an administrator opens it
- **THEN** the notice is hidden, and it shows for every other reader

#### Scenario: A negated action, Add button or widget
- **GIVEN** the same negated condition on a header action, the Add button or a widget
- **WHEN** the reader is in the group
- **THEN** the element is hidden

#### Scenario: A negated condition that is pending or fails
- **GIVEN** a negated condition whose request fails or is pending
- **WHEN** the page renders
- **THEN** the element stays hidden, as for any other `visibleWhen`
