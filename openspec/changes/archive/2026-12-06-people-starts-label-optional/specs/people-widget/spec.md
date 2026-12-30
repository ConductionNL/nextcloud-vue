## ADDED Requirements

### Requirement: A people placement can leave out the start label
A people placement whose `content.showFields` sets `starts` to `false` MUST NOT show the start label ("Starts
Monday") of a new colleague who has not started yet, neither on its own line nor in the line joined by
`fieldsOnOneLine`. When `showFields` is absent or has no `starts` key, the start label MUST show as before.

#### Scenario: The start label is switched off
- GIVEN a New colleagues placement with `showFields: {role: true, organisation: true, starts: false}`
- AND Yasmina starts next Thursday
- WHEN the widget renders
- THEN her row shows her role and team and no "Starts Thursday"

#### Scenario: A placement that does not mention it keeps the label
- GIVEN a New colleagues placement with `showFields: {role: true, organisation: true}`
- AND Yasmina starts next Thursday
- WHEN the widget renders
- THEN her row shows "Starts Thursday"
