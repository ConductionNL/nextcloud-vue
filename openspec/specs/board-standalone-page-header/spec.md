# board-standalone-page-header Specification

## Purpose

TBD - created by archiving change board-standalone-header-rhythm. Update Purpose after archive.

## Requirements

### Requirement: A standalone board page header keeps the page header rhythm

In the board look, a CnPageHeader that no page primitive styles SHALL set its description 13px below the title, and its labelled buttons SHALL stand at the board control height (40px). Menu toggles and icon-only buttons keep their size.

#### Scenario: The weekly review header
- GIVEN pipelinq's Weekly review view in the board look
- WHEN it renders its CnPageHeader with "Opnieuw samenstellen"
- THEN the line under "Weekoverzicht" sits 13px below the title and "Opnieuw samenstellen" is 40px tall

### Requirement: A standalone board page header takes the board title

In the board look, a CnPageHeader that no page primitive styles SHALL draw its title at 28px, weight 700, on a 1.2 line. Its description SHALL be 15px on a normal line, set 13px below the title (see board-standalone-header-rhythm).

#### Scenario: a custom view's header
- GIVEN pipelinq's Forecast view in the board look
- WHEN it renders its CnPageHeader
- THEN "Prognose" reads 28px/700 and the line under it sits 13px below
