# board-saved-views-panel-rows Specification

## Purpose

TBD - created by archiving change board-saved-views-panel-rows. Update Purpose after archive.

## Requirements

### Requirement: the saved-views panel is drawn as the boards draw it in the board look

In the board look, the saved-views panel MUST draw "Save view" as a 40px primary button. Its rows MUST be padded 2px 4px 2px 10px with 8px between their parts, the names MUST be set at 14px/600 with 6px above and below, and each row's manage menu MUST be a 34px round button. The Nextcloud look MUST be unchanged.

#### Scenario: the case list's saved views
- GIVEN the side panel's Views tab in the board look
- THEN "Weergave opslaan" is a 40px primary button and each view's "Beheer" menu is a 34px round button
