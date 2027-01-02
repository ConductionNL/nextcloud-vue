## ADDED Requirements

### Requirement: A moved bar keeps the shape of its stored dates

#### Scenario: A datetime without an offset keeps its day
- GIVEN a bar whose start is stored as `2026-01-05T09:30` with no offset
- WHEN the chart places the bar and the user moves it one day
- THEN the bar sits on 5 January, whatever the browser's time zone
- AND the saved value is `2026-01-06T09:30`, still without an offset

#### Scenario: A datetime keeps its fractional seconds
- GIVEN a bar whose start is `2026-01-05T09:30:15.250`
- WHEN it is moved one day
- THEN the saved value is `2026-01-06T09:30:15.250`

### Requirement: A cancelled touch drag puts the bar back

#### Scenario: The browser cancels a drag
- GIVEN a bar is being dragged and the browser cancels the pointer (`pointercancel`)
- WHEN the drag ends
- THEN nothing is saved and the bar is drawn where it was
