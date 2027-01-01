## ADDED Requirements

### Requirement: A checklist widget can tick items through manifest actions

A `checklist` widget whose content names both `checkAction` and `uncheckAction` SHALL be writable and SHALL run `checkAction` to tick and `uncheckAction` to untick an item, through the page's action dispatcher, with `@item.<field>` filled from that item. Naming only one of them SHALL leave the widget as it would be without them.

#### Scenario: A tick runs the check action
- **GIVEN** a checklist widget with `checkAction` and `uncheckAction` whose url reads `@item.id`
- **WHEN** the reader ticks item `b`
- **THEN** the page dispatches `checkAction` with `b` in its url

#### Scenario: An untick runs the uncheck action
- **GIVEN** the same widget
- **WHEN** the reader unticks item `a`
- **THEN** the page dispatches `uncheckAction` with `a` in its url

#### Scenario: One action alone does not make the list writable
- **GIVEN** a checklist widget with only `checkAction` and no record source
- **WHEN** it renders
- **THEN** the list is read-only

#### Scenario: The add form posts its values
- **GIVEN** a writable checklist widget with `addAction` and `addFields` for `category` and `description`
- **WHEN** the reader fills both in and adds the item
- **THEN** the page dispatches `addAction` with `category` and `description` in its payload, next to the payload the action declares
- **AND** the form is cleared

#### Scenario: A read-only list has no add form
- **GIVEN** a checklist widget with `addAction` and `addFields` but no way to write
- **WHEN** it renders
- **THEN** no add form shows
