## ADDED Requirements

### Requirement: A default view names itself, not its filters

While a view the page ships (`defaultSavedViews`) is applied, the Active line SHALL NOT show a chip for a filter value the view sets itself or locks (`overrides.lockedFilters`). A filter the reader adds keeps its chip.

#### Scenario: Kamervragen
- **GIVEN** the default view `parliamentary-questions` (filters caseTypeIdentifier kamervragen, isDraft false; locked statusHiddenInLists false) is applied
- **THEN** the Active line SHALL show no "Zaaktype", "Concept" or "Status verborgen in lijsten" chip

#### Scenario: A filter on top
- **GIVEN** that view is applied and the reader filters on a behandelaar
- **THEN** the Active line SHALL show the behandelaar chip only
