## ADDED Requirements

### Requirement: An empty agenda names its window in words
A calendar widget in agenda view that finds no events SHALL say "No events today" for `daysAhead: 0`, "No events today
or tomorrow" for `daysAhead: 1`, and "No events in the next {n} days" for 2 or more, so no reader sees "the next 1 days".

#### Scenario: one day ahead
- GIVEN an agenda with `daysAhead: 1` and no events today or tomorrow
- WHEN it renders in Dutch
- THEN it reads "Geen afspraken vandaag of morgen"
