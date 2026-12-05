## ADDED Requirements

### Requirement: A notice can put its explanation under its title

A record list with `presentation: notice` and `leadAfter: true` SHALL draw its rows' titles first, in bold, and its
`lead` on its own line under them. Without `leadAfter` it SHALL draw the lead first and the titles after it, as before.

#### Scenario: A missing consent reads title first
- **GIVEN** a notice with `lead` "The consultation goes on and is logged as without recorded consent." and `leadAfter: true`
- **AND** one row titled "No consent for sharing data with Scholengemeenschap De Linde."
- **WHEN** it is drawn
- **THEN** the title SHALL come first, in bold, and the lead SHALL follow on its own line
